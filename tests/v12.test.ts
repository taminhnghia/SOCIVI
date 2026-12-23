import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyDeliveryError,
  computeBackoffDelayMs,
  isValidJobTransition,
  parseRetryAfterMs,
  parseScheduledAtToUtcMs,
  summarizeJobStatuses,
} from "../src/types/automation";
import {
  claimJobForWorker,
  confirmJobPublished,
  dispatchJobById,
  dispatchShippingOrder,
  dispatchSingleJob,
  getAutonomousRuntimeStatus,
  recordBankPaymentEvent,
  recordShippingStatusWebhook,
  registerSafeUrlValidator,
  resetAutonomousRuntimeForTest,
  runCronSweep,
  syncCronQueue,
  verifyCronSecret,
  verifyInboundWebhookSecret,
} from "../server/autonomousRuntime";
import {
  canAccessWorkspace,
  mapToCanonicalRole,
} from "../server/middleware/authMiddleware";
import {
  calculateServerOrderTotals,
  isOutOfOrderShippingEvent,
  isValidOrderTransition,
  isValidPaymentTransition,
} from "../server/utils/orderReliability";
import {
  attachAiMetadataHeaders,
  buildAiRequestKey,
  runDeduplicatedRequest,
  safeParseAiJson,
} from "../src/utils/aiProvider";
import {
  clearStructuredLogsForTest,
  getRecentStructuredLogs,
  logStructured,
} from "../server/utils/structuredLogger";

const allowHttpsExample = (url: string) => url.startsWith("https://example.com/");

test("timezone parsing parses Asia/Ho_Chi_Minh without 7-hour drift", () => {
  const utcMs = parseScheduledAtToUtcMs("2026-12-20 08:30", "Asia/Ho_Chi_Minh");
  assert.ok(utcMs !== null);
  assert.equal(new Date(utcMs).toISOString(), "2026-12-20T01:30:00.000Z");
});

test("job state machine enforces valid transitions and blocks fake jumps", () => {
  assert.equal(isValidJobTransition("queued", "processing"), true);
  assert.equal(isValidJobTransition("processing", "dispatched"), true);
  assert.equal(isValidJobTransition("dispatched", "published"), true);
  assert.equal(isValidJobTransition("queued", "published"), false);
  assert.equal(isValidJobTransition("published", "failed"), false);
});

test("retry backoff follows 1m/3m/10m/30m schedule and honors Retry-After", () => {
  const d1 = computeBackoffDelayMs({ attempt: 1, jitterRatio: 0 });
  const d2 = computeBackoffDelayMs({ attempt: 2, jitterRatio: 0 });
  const d3 = computeBackoffDelayMs({ attempt: 3, jitterRatio: 0 });
  const d4 = computeBackoffDelayMs({ attempt: 4, jitterRatio: 0 });
  assert.equal(d1, 60_000);
  assert.equal(d2, 180_000);
  assert.equal(d3, 600_000);
  assert.equal(d4, 1_800_000);

  const retryAfter = parseRetryAfterMs("120");
  assert.equal(retryAfter, 120_000);
  assert.equal(computeBackoffDelayMs({ attempt: 1, retryAfterHeader: "120", jitterRatio: 0 }), 120_000);
});

test("error classifier categorizes auth, rate limit, server, and timeout errors", () => {
  assert.equal(classifyDeliveryError({ httpStatus: 401 }), "authentication");
  assert.equal(classifyDeliveryError({ httpStatus: 429 }), "rate_limited");
  assert.equal(classifyDeliveryError({ httpStatus: 503 }), "temporary");
  assert.equal(classifyDeliveryError({ httpStatus: 0, timedOut: true }), "unknown_delivery");
});

test("cron sweep skips future jobs and simulates due jobs in demo mode (never published)", async () => {
  resetAutonomousRuntimeForTest({ executionMode: "demo" });
  registerSafeUrlValidator(allowHttpsExample);

  const pastIso = new Date(Date.now() - 120_000).toISOString();
  const futureIso = new Date(Date.now() + 3_600_000).toISOString();
  syncCronQueue({
    posts: [
      {
        id: "job-due",
        title: "Due Post",
        content: "Body",
        targetPage: "Page A",
        platform: "facebook",
        scheduledAt: pastIso,
        status: "scheduled",
      },
      {
        id: "job-future",
        title: "Future Post",
        content: "Body",
        targetPage: "Page A",
        platform: "facebook",
        scheduledAt: futureIso,
        status: "scheduled",
      },
    ],
  });

  const sweep = await runCronSweep();
  assert.deepEqual(sweep.simulatedIds, ["job-due"]);
  assert.deepEqual(sweep.dispatchedIds, []);

  const status = getAutonomousRuntimeStatus();
  const due = status.jobs.find((j) => j.id === "job-due");
  const future = status.jobs.find((j) => j.id === "job-future");
  assert.equal(due?.status, "simulated");
  assert.equal(future?.status, "queued");
  assert.equal(status.totalPublished, 0);
  assert.equal(status.totalSimulated, 1);
  assert.equal(summarizeJobStatuses(status.jobs).simulated, 1);
});

test("atomic lease prevents duplicate claim and recovers expired lease", () => {
  resetAutonomousRuntimeForTest({ executionMode: "demo" });
  syncCronQueue({
    posts: [
      {
        id: "job-lease",
        title: "Lease Test",
        content: "Body",
        targetPage: "Page A",
        platform: "facebook",
        scheduledAt: new Date().toISOString(),
        status: "scheduled",
      },
    ],
  });
  const job = getAutonomousRuntimeStatus().jobs[0];
  const t0 = Date.now();
  assert.equal(claimJobForWorker(job, "worker-1", t0, 30_000), true);
  assert.equal(claimJobForWorker(job, "worker-2", t0 + 5_000, 30_000), false);
  assert.equal(claimJobForWorker(job, "worker-2", t0 + 35_000, 30_000), true);
  assert.equal(job.workerId, "worker-2");
});

test("live mode returns configuration_required without webhook, never published", async () => {
  resetAutonomousRuntimeForTest({ executionMode: "live" });
  registerSafeUrlValidator(allowHttpsExample);
  syncCronQueue({
    outboundWebhookUrl: "",
    posts: [
      {
        id: "job-live-noconfig",
        title: "No Webhook",
        content: "Body",
        targetPage: "Page A",
        platform: "facebook",
        scheduledAt: new Date(Date.now() - 60_000).toISOString(),
        status: "scheduled",
      },
    ],
  });
  const sweep = await runCronSweep();
  assert.deepEqual(sweep.configRequiredIds, ["job-live-noconfig"]);
  const status = getAutonomousRuntimeStatus();
  assert.equal(status.jobs[0].status, "configuration_required");
  assert.equal(status.totalPublished, 0);
});

test("live webhook HTTP 2xx marks dispatched; explicit confirm transitions to published", async () => {
  resetAutonomousRuntimeForTest({ executionMode: "live" });
  registerSafeUrlValidator(allowHttpsExample);
  syncCronQueue({
    outboundWebhookUrl: "https://example.com/hook",
    posts: [
      {
        id: "job-live-dispatch",
        title: "Dispatch Post",
        content: "Body",
        targetPage: "Page A",
        platform: "facebook",
        scheduledAt: new Date(Date.now() - 60_000).toISOString(),
        status: "scheduled",
      },
    ],
  });

  const dispatched = await dispatchJobById("job-live-dispatch", {
    fetcher: async () => ({
      ok: true,
      status: 202,
      retryAfterHeader: null,
      body: { accepted: true },
      timedOut: false,
    }),
  });
  assert.equal(dispatched?.status, "dispatched");

  // Confirm via explicit provider post ID
  const confirmed = confirmJobPublished("job-live-dispatch", {
    externalPostId: "fb_123456789",
    externalPostUrl: "https://facebook.com/posts/123456789",
  });
  assert.ok(confirmed);
  assert.equal(confirmed.status, "published");
  assert.equal(confirmed.externalPostId, "fb_123456789");
});

test("live timeout marks confirmation_pending instead of blind retry", async () => {
  resetAutonomousRuntimeForTest({ executionMode: "live" });
  registerSafeUrlValidator(allowHttpsExample);
  syncCronQueue({
    outboundWebhookUrl: "https://example.com/hook",
    posts: [
      {
        id: "job-timeout",
        title: "Timeout Post",
        content: "Body",
        targetPage: "Page A",
        platform: "facebook",
        scheduledAt: new Date(Date.now() - 60_000).toISOString(),
        status: "scheduled",
      },
    ],
  });
  const job = getAutonomousRuntimeStatus().jobs[0];
  await dispatchSingleJob(job, {
    fetcher: async () => ({
      ok: false,
      status: 0,
      retryAfterHeader: null,
      body: null,
      timedOut: true,
      networkError: "AbortError",
    }),
  });
  assert.equal(job.status, "confirmation_pending");
});

test("live retryable error enters retry_wait and exhausts into failed", async () => {
  resetAutonomousRuntimeForTest({ executionMode: "live" });
  registerSafeUrlValidator(allowHttpsExample);
  syncCronQueue({
    outboundWebhookUrl: "https://example.com/hook",
    posts: [
      {
        id: "job-retry",
        title: "Retry Post",
        content: "Body",
        targetPage: "Page A",
        platform: "facebook",
        scheduledAt: new Date(Date.now() - 60_000).toISOString(),
        status: "scheduled",
      },
    ],
  });
  const job = getAutonomousRuntimeStatus().jobs[0];
  const failingFetch = async () => ({
    ok: false,
    status: 503,
    retryAfterHeader: "60",
    body: null,
    timedOut: false,
  });
  await dispatchSingleJob(job, { fetcher: failingFetch });
  assert.equal(job.status, "retry_wait");
  job.attempts = job.maxAttempts - 1;
  await dispatchSingleJob(job, { fetcher: failingFetch });
  assert.equal(job.status, "failed");
});

test("RBAC role mapping, workspace isolation, and secret verification", () => {
  const baseProfile = {
    authType: "member" as const,
    status: "active" as const,
    twoFactorEnabled: false,
    assignedPages: 1,
    lastActive: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  const adminMember = {
    ...baseProfile,
    id: "u-admin",
    displayName: "Admin",
    username: "admin",
    email: "taminhnghia.vn@gmail.com",
    role: "admin" as const,
  };
  const ownerMember = {
    ...baseProfile,
    id: "u-owner",
    displayName: "Owner",
    username: "owner",
    email: "owner@example.com",
    role: "admin" as const,
  };
  const viewerMember = {
    ...baseProfile,
    id: "u-viewer",
    displayName: "Viewer",
    username: "viewer",
    email: "viewer@example.com",
    role: "viewer" as const,
  };

  assert.equal(mapToCanonicalRole(adminMember), "super_admin");
  assert.equal(mapToCanonicalRole(ownerMember), "workspace_owner");
  assert.equal(mapToCanonicalRole(viewerMember), "viewer");

  const viewerCtx = {
    member: viewerMember,
    canonicalRole: "viewer" as const,
    workspaceId: "ws-a",
    organizationId: "org-default",
    authorizedWorkspaceIds: ["ws-a"],
  };
  assert.equal(canAccessWorkspace(viewerCtx, "ws-a"), true);
  assert.equal(canAccessWorkspace(viewerCtx, "ws-b"), false);

  const prevCron = process.env.CRON_SECRET;
  const prevReqCron = process.env.REQUIRE_CRON_SECRET;
  process.env.CRON_SECRET = "";
  process.env.REQUIRE_CRON_SECRET = "true";
  assert.equal(verifyCronSecret(undefined), false);
  process.env.CRON_SECRET = "secret-123";
  assert.equal(verifyCronSecret("Bearer secret-123"), true);
  assert.equal(verifyCronSecret("Bearer wrong"), false);
  process.env.CRON_SECRET = prevCron;
  process.env.REQUIRE_CRON_SECRET = prevReqCron;

  const prevHook = process.env.INBOUND_WEBHOOK_SECRET;
  const prevReqHook = process.env.REQUIRE_WEBHOOK_SECRET;
  process.env.INBOUND_WEBHOOK_SECRET = "";
  process.env.REQUIRE_WEBHOOK_SECRET = "true";
  assert.equal(verifyInboundWebhookSecret(undefined), false);
  process.env.INBOUND_WEBHOOK_SECRET = "hook-xyz";
  assert.equal(verifyInboundWebhookSecret("hook-xyz"), true);
  assert.equal(verifyInboundWebhookSecret("bad"), false);
  process.env.INBOUND_WEBHOOK_SECRET = prevHook;
  process.env.REQUIRE_WEBHOOK_SECRET = prevReqHook;
});

test("order reliability: server integer VNĐ totals, transitions, shipping out-of-order guard, and idempotency", async () => {
  const totals = calculateServerOrderTotals({
    items: [{ sku: "ROAR-ESP-500", unitPriceVnd: 150_000, qty: 2 }],
    discountVnd: 20_000,
    shippingFeeVnd: 30_000,
  });
  assert.equal(totals.subtotalVnd, 300_000);
  assert.equal(totals.discountVnd, 20_000);
  assert.equal(totals.shippingFeeVnd, 30_000);
  assert.equal(totals.totalVnd, 310_000);
  assert.equal(totals.itemCount, 2);

  assert.equal(isValidOrderTransition("pending", "confirmed"), true);
  assert.equal(isValidOrderTransition("delivered", "pending"), false);
  assert.equal(isValidPaymentTransition("unpaid", "paid"), true);
  assert.equal(isValidPaymentTransition("refunded", "paid"), false);
  assert.equal(isOutOfOrderShippingEvent("delivered", "shipping"), true);
  assert.equal(isOutOfOrderShippingEvent("processing", "shipping"), false);

  resetAutonomousRuntimeForTest({ executionMode: "live" });
  const bank1 = recordBankPaymentEvent({
    bankRef: "FT99887766",
    amountVnd: 332_400,
    content: "Thanh toan DH-ROAR-101-AB",
  });
  const bank2 = recordBankPaymentEvent({
    bankRef: "FT99887766",
    amountVnd: 332_400,
    content: "Thanh toan DH-ROAR-101-AB",
  });
  assert.equal(Boolean(bank1.duplicate), false);
  assert.equal(bank2.duplicate, true);
  assert.equal(bank2.id, bank1.id);

  const ship1 = recordShippingStatusWebhook({
    carrier: "GHTK",
    trackingCode: "S123",
    orderCode: "DH-ROAR-101-AB",
    status: "completed",
  });
  const ship2 = recordShippingStatusWebhook({
    carrier: "GHTK",
    trackingCode: "S123",
    orderCode: "DH-ROAR-101-AB",
    status: "completed",
  });
  assert.equal(Boolean(ship1.duplicate), false);
  assert.equal(ship2.duplicate, true);

  const dispatchRes = await dispatchShippingOrder({
    orderCode: "DH-ROAR-101-AB",
    carrier: "GHTK",
    customerName: "Nguyen Van A",
    phone: "0900000000",
    shippingAddress: "HCM",
    codAmountVnd: 0,
    weightGrams: 500,
  });
  assert.equal(dispatchRes.status, "configuration_required");
  assert.equal(dispatchRes.trackingCode, null);
});

test("AI provider helpers: JSON guard, deduplication, and attribution headers", async () => {
  const isObj = (v: unknown): v is { ok: boolean } =>
    Boolean(v && typeof v === "object" && "ok" in v && typeof (v as { ok: unknown }).ok === "boolean");
  const parsed = safeParseAiJson("```json\n{\"ok\":true}\n```", isObj, { ok: false });
  assert.equal(parsed.ok, true);
  assert.equal(parsed.recovered, true);
  assert.equal(parsed.data.ok, true);

  const fallback = safeParseAiJson("not json", isObj, { ok: false });
  assert.equal(fallback.ok, false);
  assert.equal(fallback.data.ok, false);

  let executions = 0;
  const key = buildAiRequestKey("/api/ai/campaign", { topic: "coffee" });
  const run = () =>
    runDeduplicatedRequest(key, async () => {
      executions += 1;
      await new Promise((r) => setTimeout(r, 20));
      return new Response(JSON.stringify({ n: executions }), {
        headers: { "Content-Type": "application/json" },
      });
    });
  const [r1, r2] = await Promise.all([run(), run()]);
  assert.equal(executions, 1);
  assert.deepEqual(await r1.json(), await r2.json());

  const decorated = attachAiMetadataHeaders(new Response("{}", { status: 200 }), {
    requestedMode: "auto",
    actualEngineUsed: "local",
    fellBackToLocal: true,
    durationMs: 12,
  });
  assert.equal(decorated.headers.get("X-AI-Engine-Requested"), "auto");
  assert.equal(decorated.headers.get("X-AI-Engine-Used"), "local");
  assert.equal(decorated.headers.get("X-AI-Fallback"), "true");
});

test("structured logger redacts sensitive secrets", () => {
  clearStructuredLogsForTest();
  logStructured({
    level: "info",
    module: "test",
    action: "redact_check",
    workspaceId: "test-ws",
    result: "ok",
    message: "Bearer abcdefghijklmnop token=secretvalue123 api_key=mykey123456",
  });
  const logs = getRecentStructuredLogs({ limit: 5 });
  assert.equal(logs.length, 1);
  assert.equal(logs[0].message.includes("abcdefghijklmnop"), false);
  assert.equal(logs[0].message.includes("secretvalue123"), false);
  assert.equal(logs[0].message.includes("mykey123456"), false);
});

test("DurableQueueStore persists queue across instance restart and reports memory-ephemeral on Vercel", async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const { DurableQueueStore } = await import("../server/persistence/jobQueueStore");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sf-queue-test-"));
  const filePath = path.join(tmpDir, "runtime.json");
  try {
    const store1 = new DurableQueueStore<{ mode: string; jobs: string[] }>({ filePath });
    assert.equal(store1.getStatus().backend, "file-atomic");
    assert.equal(store1.save({ mode: "live", jobs: ["j1", "j2"] }), true);

    const store2 = new DurableQueueStore<{ mode: string; jobs: string[] }>({ filePath });
    const loaded = store2.load();
    assert.deepEqual(loaded, { mode: "live", jobs: ["j1", "j2"] });

    const prevVercel = process.env.VERCEL;
    process.env.VERCEL = "1";
    const serverlessStore = new DurableQueueStore<{ mode: string }>({ filePath });
    assert.equal(serverlessStore.getStatus().backend, "memory-ephemeral");
    assert.equal(serverlessStore.getStatus().durable, false);
    assert.equal(serverlessStore.save({ mode: "demo" }), false);
    process.env.VERCEL = prevVercel;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// =====================================================================
// V1.2.1 CRITICAL STABILITY PATCH — REGRESSION TESTS (P0.2 / P0.3 / P0.4)
// =====================================================================

test("V1.2.1 P0.2-1: Workspace A creates job-A and Workspace B creates job-B; both remain intact", () => {
  resetAutonomousRuntimeForTest({ executionMode: "demo" });
  const nowIso = new Date().toISOString();

  syncCronQueue({
    workspaceId: "ws-alpha",
    posts: [
      {
        id: "job-A",
        title: "Alpha Post",
        content: "Alpha body",
        targetPage: "Alpha Page",
        platform: "facebook",
        scheduledAt: nowIso,
        status: "scheduled",
      },
    ],
  });

  syncCronQueue({
    workspaceId: "ws-beta",
    posts: [
      {
        id: "job-B",
        title: "Beta Post",
        content: "Beta body",
        targetPage: "Beta Page",
        platform: "tiktok",
        scheduledAt: nowIso,
        status: "scheduled",
      },
    ],
  });

  const wsA = getAutonomousRuntimeStatus("ws-alpha");
  const wsB = getAutonomousRuntimeStatus("ws-beta");
  assert.deepEqual(wsA.jobs.map((j) => j.id), ["job-A"]);
  assert.deepEqual(wsB.jobs.map((j) => j.id), ["job-B"]);
  assert.equal(wsA.jobs[0].workspaceId, "ws-alpha");
  assert.equal(wsB.jobs[0].workspaceId, "ws-beta");
});

test("V1.2.1 P0.2-2: Workspace A and B can reuse the exact same jobId independently", async () => {
  resetAutonomousRuntimeForTest({ executionMode: "demo" });
  const pastIso = new Date(Date.now() - 60_000).toISOString();

  syncCronQueue({
    workspaceId: "ws-a",
    posts: [
      {
        id: "shared-id-1",
        title: "Title For A",
        content: "Body A",
        targetPage: "Page A",
        platform: "facebook",
        scheduledAt: pastIso,
        status: "scheduled",
      },
    ],
  });

  syncCronQueue({
    workspaceId: "ws-b",
    posts: [
      {
        id: "shared-id-1",
        title: "Title For B",
        content: "Body B",
        targetPage: "Page B",
        platform: "zalo",
        scheduledAt: pastIso,
        status: "scheduled",
      },
    ],
  });

  // Sweep only workspace A; workspace B's identically named job must stay queued.
  await runCronSweep({ workspaceId: "ws-a" });
  const aJob = getAutonomousRuntimeStatus("ws-a").jobs.find((j) => j.id === "shared-id-1");
  const bJob = getAutonomousRuntimeStatus("ws-b").jobs.find((j) => j.id === "shared-id-1");
  assert.equal(aJob?.title, "Title For A");
  assert.equal(aJob?.status, "simulated");
  assert.equal(bJob?.title, "Title For B");
  assert.equal(bJob?.status, "queued");
});

test("V1.2.1 P0.2-3: Workspace A syncing empty list does not delete Workspace B or protected jobs", async () => {
  resetAutonomousRuntimeForTest({ executionMode: "live" });
  registerSafeUrlValidator(allowHttpsExample);
  const pastIso = new Date(Date.now() - 60_000).toISOString();

  syncCronQueue({
    workspaceId: "ws-a",
    executionMode: "live",
    outboundWebhookUrl: "https://example.com/hook-a",
    posts: [
      {
        id: "job-a-protected",
        title: "Protected Job A",
        content: "Body",
        targetPage: "Page A",
        platform: "facebook",
        scheduledAt: pastIso,
        status: "scheduled",
      },
    ],
  });
  await dispatchJobById("job-a-protected", {
    workspaceId: "ws-a",
    fetcher: async () => ({
      ok: true,
      status: 202,
      retryAfterHeader: null,
      body: { accepted: true },
      timedOut: false,
    }),
  });

  syncCronQueue({
    workspaceId: "ws-b",
    posts: [
      {
        id: "job-b-keep",
        title: "Keep Me",
        content: "Body",
        targetPage: "Page B",
        platform: "facebook",
        scheduledAt: pastIso,
        status: "scheduled",
      },
    ],
  });

  // Workspace A sends empty posts array
  syncCronQueue({ workspaceId: "ws-a", posts: [] });

  assert.equal(getAutonomousRuntimeStatus("ws-b").jobs.length, 1);
  assert.equal(getAutonomousRuntimeStatus("ws-b").jobs[0].id, "job-b-keep");
  assert.equal(getAutonomousRuntimeStatus("ws-a").jobs.length, 1);
  assert.equal(getAutonomousRuntimeStatus("ws-a").jobs[0].status, "dispatched");
});

test("V1.2.1 P0.2-4: Changing settings in Workspace A does not affect Workspace B", async () => {
  resetAutonomousRuntimeForTest({ executionMode: "demo" });
  registerSafeUrlValidator(allowHttpsExample);
  const { setExecutionMode } = await import("../server/autonomousRuntime");

  syncCronQueue({
    workspaceId: "ws-a",
    cronEnabled: false,
    outboundWebhookUrl: "https://example.com/only-a",
    posts: [],
  });
  setExecutionMode("live", "ws-a");

  const statusA = getAutonomousRuntimeStatus("ws-a");
  const statusB = getAutonomousRuntimeStatus("ws-beta-fresh");
  assert.equal(statusA.executionMode, "live");
  assert.equal(statusA.cronEnabled, false);
  assert.equal(statusA.outboundWebhookUrl, "https://example.com/only-a");

  assert.equal(statusB.executionMode, "demo");
  assert.equal(statusB.cronEnabled, true);
  assert.equal(statusB.outboundWebhookUrl, "");
});

test("V1.2.1 P0.2-5: Parallel sweep across multiple workspaces preserves strict isolation", async () => {
  resetAutonomousRuntimeForTest({ executionMode: "demo" });
  const pastIso = new Date(Date.now() - 60_000).toISOString();

  syncCronQueue({
    workspaceId: "ws-p1",
    executionMode: "demo",
    posts: [
      {
        id: "p-job",
        title: "P1 Job",
        content: "Body",
        targetPage: "Page 1",
        platform: "facebook",
        scheduledAt: pastIso,
        status: "scheduled",
      },
    ],
  });
  syncCronQueue({
    workspaceId: "ws-p2",
    executionMode: "live",
    outboundWebhookUrl: "",
    posts: [
      {
        id: "p-job",
        title: "P2 Job",
        content: "Body",
        targetPage: "Page 2",
        platform: "facebook",
        scheduledAt: pastIso,
        status: "scheduled",
      },
    ],
  });

  await Promise.all([
    runCronSweep({ workspaceId: "ws-p1" }),
    runCronSweep({ workspaceId: "ws-p2" }),
  ]);

  const p1 = getAutonomousRuntimeStatus("ws-p1");
  const p2 = getAutonomousRuntimeStatus("ws-p2");
  assert.equal(p1.jobs[0].status, "simulated");
  assert.equal(p1.totalSimulated, 1);
  assert.equal(p2.jobs[0].status, "configuration_required");
  assert.equal(p2.totalSimulated, 0);
});

test("V1.2.1 P0.2-6: Worker restart via FileQueueRepository reloads all workspaces & migrates legacy v2 snapshot", async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const { FileQueueRepository } = await import("../server/persistence/queueRepository");
  const { configureQueueRepository } = await import("../server/autonomousRuntime");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sf-v121-ws-"));
  const filePath = path.join(tmpDir, "runtime-v3.json");
  try {
    const repo1 = new FileQueueRepository<import("../server/autonomousRuntime").PersistedMultiWorkspaceSnapshot>({
      filePath,
    });
    resetAutonomousRuntimeForTest({ repository: repo1 });
    const nowIso = new Date().toISOString();

    syncCronQueue({
      workspaceId: "ws-one",
      executionMode: "live",
      posts: [
        {
          id: "j-one",
          title: "WS One Job",
          content: "Body",
          targetPage: "Page One",
          platform: "facebook",
          scheduledAt: nowIso,
          status: "scheduled",
        },
      ],
    });
    syncCronQueue({
      workspaceId: "ws-two",
      executionMode: "demo",
      posts: [
        {
          id: "j-two",
          title: "WS Two Job",
          content: "Body",
          targetPage: "Page Two",
          platform: "zalo",
          scheduledAt: nowIso,
          status: "scheduled",
        },
      ],
    });

    // Simulate process restart with a fresh FileQueueRepository pointing at the same file
    const repo2 = new FileQueueRepository<import("../server/autonomousRuntime").PersistedMultiWorkspaceSnapshot>({
      filePath,
    });
    configureQueueRepository(repo2);

    const r1 = getAutonomousRuntimeStatus("ws-one");
    const r2 = getAutonomousRuntimeStatus("ws-two");
    assert.equal(r1.executionMode, "live");
    assert.equal(r1.jobs[0].id, "j-one");
    assert.equal(r2.executionMode, "demo");
    assert.equal(r2.jobs[0].id, "j-two");

    // Verify legacy schemaVersion 2 migration into schemaVersion 3
    const legacyPath = path.join(tmpDir, "legacy-v2.json");
    fs.writeFileSync(
      legacyPath,
      JSON.stringify({
        schemaVersion: 2,
        executionMode: "demo",
        workspaceTimezone: "Asia/Ho_Chi_Minh",
        cronEnabled: true,
        jobs: [
          {
            id: "legacy-job-1",
            jobId: "legacy-job-1",
            workspaceId: "legacy-ws",
            ownerId: "u1",
            title: "Legacy Job",
            content: "Body",
            targetPage: "Legacy Page",
            platform: "facebook",
            scheduledAt: nowIso,
            status: "queued",
            executionMode: "demo",
            attempts: 0,
            retryCount: 0,
            maxAttempts: 4,
            idempotencyKey: "legacy:1",
            correlationId: "corr-1",
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        ],
      }),
      "utf8",
    );
    const legacyRepo = new FileQueueRepository<import("../server/autonomousRuntime").PersistedMultiWorkspaceSnapshot>({
      filePath: legacyPath,
    });
    configureQueueRepository(legacyRepo);
    const migrated = getAutonomousRuntimeStatus("legacy-ws");
    assert.equal(migrated.jobs.length, 1);
    assert.equal(migrated.jobs[0].id, "legacy-job-1");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    resetAutonomousRuntimeForTest({ executionMode: "demo" });
  }
});

test("V1.2.1 P0.3: FirestoreQueueRepository refuses silent RAM fallback and enforces atomic dual-worker claims", async () => {
  const {
    FirestoreQueueRepository,
    resolveDefaultQueueRepository,
  } = await import("../server/persistence/queueRepository");

  // 1. Unconfigured client MUST report configuration_required, never durable RAM
  const unconfigured = new FirestoreQueueRepository(null);
  assert.equal(unconfigured.getStatus().backend, "configuration_required");
  assert.equal(unconfigured.getStatus().durable, false);
  assert.equal(unconfigured.getStatus().configurationRequired, true);
  assert.equal(unconfigured.saveAll({}), false);

  const prevNodeEnv = process.env.NODE_ENV;
  const prevReqDurable = process.env.REQUIRE_DURABLE_QUEUE;
  process.env.NODE_ENV = "production";
  process.env.REQUIRE_DURABLE_QUEUE = "true";
  const resolved = resolveDefaultQueueRepository();
  assert.equal(resolved.getStatus().backend, "configuration_required");
  assert.equal(resolved.getStatus().durable, false);
  process.env.NODE_ENV = prevNodeEnv;
  process.env.REQUIRE_DURABLE_QUEUE = prevReqDurable;

  // 2. Dual-worker transactional claim contract test (shared mock transactional Firestore store)
  const store = new Map<string, Record<string, unknown>>();
  let txChain = Promise.resolve();
  const mockClient: import("../server/persistence/queueRepository").FirestoreTransactionClient = {
    async runTransaction(fn) {
      const run = txChain.then(async () => {
        const staging = new Map<string, Record<string, unknown>>();
        const tx: import("../server/persistence/queueRepository").FirestoreTransactionHandle = {
          async get(docPath) {
            const val = staging.get(docPath) ?? store.get(docPath);
            return val ? (JSON.parse(JSON.stringify(val)) as Record<string, unknown>) : null;
          },
          set(docPath, data) {
            staging.set(docPath, JSON.parse(JSON.stringify(data)) as Record<string, unknown>);
          },
        };
        const out = await fn(tx);
        for (const [k, v] of staging.entries()) {
          store.set(k, v);
        }
        return out;
      });
      txChain = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
    async getDoc(docPath) {
      const val = store.get(docPath);
      return val ? (JSON.parse(JSON.stringify(val)) as Record<string, unknown>) : null;
    },
    async setDoc(docPath, data) {
      store.set(docPath, JSON.parse(JSON.stringify(data)) as Record<string, unknown>);
    },
    async listDocs(collectionPath) {
      const out: Array<{ id: string; data: Record<string, unknown> }> = [];
      for (const [k, v] of store.entries()) {
        if (k.startsWith(`${collectionPath}/`)) {
          out.push({ id: k.slice(collectionPath.length + 1), data: v });
        }
      }
      return out;
    },
  };

  const workerA = new FirestoreQueueRepository(mockClient);
  const workerB = new FirestoreQueueRepository(mockClient);
  assert.equal(workerA.getStatus().backend, "firestore");
  assert.equal(workerA.getStatus().durable, true);

  await workerA.saveJob("ws-1", {
    id: "j-tx",
    jobId: "j-tx",
    workspaceId: "ws-1",
    status: "queued",
    updatedAt: new Date().toISOString(),
  });

  const t0 = Date.now();
  const [claimA, claimB] = await Promise.all([
    workerA.claimJobAtomic({ workspaceId: "ws-1", jobId: "j-tx", workerId: "wA", nowMs: t0, leaseMs: 30_000 }),
    workerB.claimJobAtomic({ workspaceId: "ws-1", jobId: "j-tx", workerId: "wB", nowMs: t0, leaseMs: 30_000 }),
  ]);
  const winners = [claimA, claimB].filter((c) => c.claimed);
  assert.equal(winners.length, 1);

  // Expired lease recovery
  const recovered = await workerB.claimJobAtomic({
    workspaceId: "ws-1",
    jobId: "j-tx",
    workerId: "wB-recovery",
    nowMs: t0 + 45_000,
    leaseMs: 30_000,
  });
  assert.equal(recovered.claimed, true);
  assert.equal(recovered.job?.workerId, "wB-recovery");

  // Cold-start instance reads persisted state cleanly
  const workerCold = new FirestoreQueueRepository(mockClient);
  const persisted = await workerCold.getJob("ws-1", "j-tx");
  assert.equal(persisted?.workerId, "wB-recovery");
  assert.equal(persisted?.workspaceId, "ws-1");
});

test("V1.2.1 P0.4: Scheduler health tracks overdue jobs, delay, and Vercel daily cron warning", async () => {
  const { getSchedulerHealth } = await import("../server/autonomousRuntime");
  resetAutonomousRuntimeForTest({ executionMode: "demo" });

  const tenMinAgoMs = Date.now() - 10 * 60_000;
  syncCronQueue({
    workspaceId: "ws-health",
    posts: [
      {
        id: "overdue-1",
        title: "Overdue Post",
        content: "Body",
        targetPage: "Page",
        platform: "facebook",
        scheduledAt: new Date(tenMinAgoMs).toISOString(),
        status: "scheduled",
      },
    ],
  });

  const health = getSchedulerHealth({ workspaceId: "ws-health", nowMs: tenMinAgoMs + 10 * 60_000 });
  assert.equal(health.overdueJobs, 1);
  assert.ok(health.schedulerDelayMs !== null && health.schedulerDelayMs >= 9 * 60_000);
  assert.equal(health.workerHealth, "degraded");
  assert.ok(health.nextExpectedExecution !== null);

  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  const vercelHealth = getSchedulerHealth({ workspaceId: "ws-health" });
  assert.equal(vercelHealth.schedulerMode, "vercel-cron-daily");
  assert.equal(vercelHealth.workerHealth, "degraded");
  assert.ok(vercelHealth.warning?.includes("0 1 * * *"));
  process.env.VERCEL = prevVercel;
});

