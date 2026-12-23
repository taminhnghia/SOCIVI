/**
 * SOCIVI V2.10.0-rc.1 — Internal Live Pilot & Trust Boundary Regression Tests (MP116–MP130).
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import crypto from "node:crypto";
import express from "express";
import { V29DurableEnterpriseStore } from "../server/persistence/v29DurableStore";
import { defaultPlatformStore } from "../server/persistence/workspacePlatformStore";
import {
  resetWorkerNonceCacheForTest,
  verifyInternalWorkerAuth,
} from "../server/middleware/workerAuth";
import {
  enqueueV29PublishJob,
  saveVerifiedSocialAccount,
} from "../server/services/sociviV29EnterpriseService";
import {
  V210_ONBOARDING_STEPS,
  V210_RUNBOOKS,
  V210_UX_MODES,
  buildV210AnalyticsReport,
  buildV210ReadinessDashboard,
  createV210SignedUploadTicket,
  detectV210AccountConflicts,
  getLivePublishKillSwitch,
  getV210ConnectionCenter,
  getV210Pilots,
  runV210SchedulerTick,
  scheduleLivePublishV210,
  setLivePublishKillSwitch,
  verifyV210UploadedMedia,
} from "../server/services/sociviV210Service";
import { sociviV29Router } from "../server/routes/sociviV29Routes";
import { sociviV210Router } from "../server/routes/sociviV210Routes";

function makeTempStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "socivi-v210-"));
  const store = new V29DurableEnterpriseStore({ preferredBackend: "local_json", localJsonDir: dir });
  return { dir, store, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test("MP116: Internal worker auth fails closed, rejects wrong token, expired timestamp & replay nonce", () => {
  resetWorkerNonceCacheForTest();
  const env = { SOCIVI_WORKER_SECRET: "super-secret-worker-key-v210" } as unknown as NodeJS.ProcessEnv;

  // Fail closed when secret unset
  const noSecret = verifyInternalWorkerAuth({ authorizationHeader: "Bearer anything" }, {} as NodeJS.ProcessEnv);
  assert.equal(noSecret.ok, false);
  if (!noSecret.ok) assert.equal(noSecret.code, "WORKER_SECRET_NOT_CONFIGURED");

  // Missing replay headers rejected when required
  const missingReplay = verifyInternalWorkerAuth(
    { authorizationHeader: "Bearer super-secret-worker-key-v210", requireReplayHeaders: true },
    env,
  );
  assert.equal(missingReplay.ok, false);

  // Wrong token rejected
  const badToken = verifyInternalWorkerAuth(
    {
      authorizationHeader: "Bearer wrong-token",
      timestampHeader: String(Date.now()),
      nonceHeader: "nonce_unique_0001",
      requireReplayHeaders: true,
    },
    env,
  );
  assert.equal(badToken.ok, false);

  // Expired timestamp rejected
  const expired = verifyInternalWorkerAuth(
    {
      authorizationHeader: "Bearer super-secret-worker-key-v210",
      timestampHeader: String(Date.now() - 10 * 60_000),
      nonceHeader: "nonce_unique_0002",
      requireReplayHeaders: true,
    },
    env,
  );
  assert.equal(expired.ok, false);

  // Valid request succeeds once; replay with identical nonce is rejected
  const ts = String(Date.now());
  const ok1 = verifyInternalWorkerAuth(
    {
      authorizationHeader: "Bearer super-secret-worker-key-v210",
      timestampHeader: ts,
      nonceHeader: "nonce_unique_0003",
      workerIdHeader: "worker-alpha",
      requireReplayHeaders: true,
    },
    env,
  );
  assert.equal(ok1.ok, true);
  if (ok1.ok) assert.equal(ok1.workerPrincipal, "worker-alpha");

  const replay = verifyInternalWorkerAuth(
    {
      authorizationHeader: "Bearer super-secret-worker-key-v210",
      timestampHeader: ts,
      nonceHeader: "nonce_unique_0003",
      requireReplayHeaders: true,
    },
    env,
  );
  assert.equal(replay.ok, false);
  if (!replay.ok) assert.equal(replay.code, "WORKER_REPLAY_DETECTED");
});

test("MP116/MP119/MP130: Kill switch halts live publish; approval & verified account enforced unconditionally", async () => {
  const { store, cleanup } = makeTempStore();
  const ws = "demo";
  try {
    const bucket = defaultPlatformStore.ensureWorkspace(ws);
    bucket.contentItems = [
      {
        id: "cnt-unapproved",
        workspaceId: ws,
        contentCode: "ROAR-01",
        brandId: "roar",
        title: "Unapproved Draft",
        captionVi: "Draft",
        status: "draft",
        approvalStatus: "pending",
        publishStatus: "unscheduled",
        targetChannels: ["facebook_pages"],
        mediaAssets: [],
        hashtags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as never,
      {
        id: "cnt-approved",
        workspaceId: ws,
        contentCode: "ROAR-02",
        brandId: "roar",
        title: "Approved Post",
        captionVi: "Ready",
        status: "approved",
        approvalStatus: "approved",
        publishStatus: "unscheduled",
        targetChannels: ["facebook_pages"],
        mediaAssets: [],
        hashtags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as never,
    ];

    const { account } = await saveVerifiedSocialAccount(
      {
        workspaceId: ws,
        brandId: "roar",
        providerId: "facebook_pages",
        externalAccountId: "fb-page-100",
        displayName: "ROAR Test Page",
        grantedScopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
        accessToken: "tok_secret_never_exposed",
        verifiedByProvider: true,
      },
      store,
      { SOCIVI_TOKEN_ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef" } as unknown as NodeJS.ProcessEnv,
    );

    // Connection center never exposes access token
    const cc = await getV210ConnectionCenter(ws, store);
    assert.equal(JSON.stringify(cc).includes("tok_secret_never_exposed"), false);
    assert.equal(cc.providers[0].providerId, "facebook_pages");
    assert.equal(cc.providers[0].priority, 1);

    // Unapproved item rejected
    const deniedUnapproved = await scheduleLivePublishV210(
      {
        workspaceId: ws,
        contentId: "cnt-unapproved",
        accountId: account.accountId,
        providerId: "facebook_pages",
        scheduledAt: new Date(Date.now() + 60_000).toISOString(),
        actor: "editor@roar.vn",
      },
      store,
    );
    assert.equal(deniedUnapproved.ok, false);

    // Kill switch blocks approved item too
    await setLivePublishKillSwitch(
      { workspaceId: ws, enabled: true, reason: "Maintenance hold", updatedBy: "admin@roar.vn" },
      store,
    );
    assert.equal((await getLivePublishKillSwitch(ws, store)).enabled, true);
    const halted = await scheduleLivePublishV210(
      {
        workspaceId: ws,
        contentId: "cnt-approved",
        accountId: account.accountId,
        providerId: "facebook_pages",
        scheduledAt: new Date(Date.now() + 60_000).toISOString(),
        actor: "admin@roar.vn",
      },
      store,
    );
    assert.equal(halted.ok, false);
    if (!halted.ok) assert.equal("code" in halted ? halted.code : undefined, "KILL_SWITCH_ACTIVE");

    // Releasing kill switch allows scheduling approved item on verified account
    await setLivePublishKillSwitch(
      { workspaceId: ws, enabled: false, reason: "Released", updatedBy: "admin@roar.vn" },
      store,
    );
    const scheduled = await scheduleLivePublishV210(
      {
        workspaceId: ws,
        contentId: "cnt-approved",
        accountId: account.accountId,
        providerId: "facebook_pages",
        scheduledAt: new Date(Date.now() - 5_000).toISOString(),
        actor: "admin@roar.vn",
      },
      store,
    );
    assert.equal(scheduled.ok, true);

    // MP123: Conflict detection catches nearby post on same account
    const conflicts = await detectV210AccountConflicts(
      {
        workspaceId: ws,
        accountId: account.accountId,
        scheduledAt: new Date(Date.now() + 10_000).toISOString(),
        windowMinutes: 30,
      },
      store,
    );
    assert.equal(conflicts.ok, true);
    if (conflicts.ok) assert.equal(conflicts.conflictCount, 1);

    // MP120: Scheduler tick publishes via injected trusted provider response & records heartbeat
    const tick = await runV210SchedulerTick(
      {
        workspaceId: ws,
        workerId: "worker-test-1",
        providerPublisher: async () => ({ outcome: "published", externalPostId: "fb_real_999" }),
      },
      store,
    );
    assert.equal(tick.publishedCount, 1);
    assert.equal(tick.heartbeat.runtimeVerified, true);
  } finally {
    cleanup();
  }
});

test("MP120: Uncertain outcome halts in confirmation_pending without blind retry", async () => {
  const { store, cleanup } = makeTempStore();
  const ws = "demo";
  try {
    const bucket = defaultPlatformStore.ensureWorkspace(ws);
    bucket.contentItems = [
      {
        id: "cnt-uncertain",
        workspaceId: ws,
        contentCode: "ROAR-03",
        brandId: "roar",
        title: "Uncertain Post",
        captionVi: "Hi",
        status: "approved",
        approvalStatus: "approved",
        publishStatus: "unscheduled",
        targetChannels: ["facebook_pages"],
        mediaAssets: [],
        hashtags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as never,
    ];
    const enq = await enqueueV29PublishJob(
      {
        workspaceId: ws,
        contentId: "cnt-uncertain",
        accountId: "acc-1",
        providerId: "facebook_pages",
        scheduledAt: new Date(Date.now() - 10_000).toISOString(),
      },
      store,
    );
    assert.equal(enq.ok, true);

    const tick = await runV210SchedulerTick(
      {
        workspaceId: ws,
        workerId: "worker-uncertain",
        providerPublisher: async () => ({ outcome: "uncertain", error: "Network reset after POST" }),
      },
      store,
    );
    assert.equal(tick.confirmationPendingCount, 1);
    assert.equal(tick.publishedCount, 0);
  } finally {
    cleanup();
  }
});

test("MP121: Signed upload ticket enforces transactional quota, dedupe & honest durableCloudStored=false", async () => {
  const { store, cleanup } = makeTempStore();
  const ws = "v210-media-ws";
  try {
    const hashA = crypto.createHash("sha256").update("asset-a").digest("hex");
    const hashB = crypto.createHash("sha256").update("asset-b").digest("hex");

    const t1 = await createV210SignedUploadTicket(
      { workspaceId: ws, filename: "roar.png", mimeType: "image/png", sizeBytes: 600, sha256: hashA, workspaceQuotaBytes: 1000 },
      store,
    );
    assert.equal(t1.ok, true);
    if (t1.ok && !t1.deduplicated) {
      assert.equal(t1.ticket.durableCloudStored, false);
      const checkUnverified = await verifyV210UploadedMedia(
        { workspaceId: ws, ticketId: t1.ticket.ticketId, remoteObjectVerified: false },
        store,
      );
      assert.equal(checkUnverified.ok, false);
    }

    // Quota overflow rejected cleanly
    const t2 = await createV210SignedUploadTicket(
      { workspaceId: ws, filename: "huge.png", mimeType: "image/png", sizeBytes: 600, sha256: hashB, workspaceQuotaBytes: 1000 },
      store,
    );
    assert.equal(t2.ok, false);
    if (!t2.ok) assert.equal("code" in t2 ? t2.code : undefined, "STORAGE_QUOTA_EXCEEDED");
  } finally {
    cleanup();
  }
});

test("MP127–MP130: Honest analytics separation, UX modes, 6-step onboarding, ROAR 8 streams & readiness", async () => {
  const { store, cleanup } = makeTempStore();
  try {
    const report = await buildV210AnalyticsReport("roar-coffee-pilot", "weekly", store);
    assert.equal(report.billingEnabled, false);
    assert.equal(report.sources.providerReported.reach, null);
    assert.equal(report.sources.providerReported.status, "CONFIGURATION_REQUIRED");

    assert.equal(V210_UX_MODES.SIMPLE.length, 6);
    assert.equal(V210_ONBOARDING_STEPS.length, 6);
    assert.equal(V210_RUNBOOKS.length, 9);

    const pilots = getV210Pilots();
    assert.equal(pilots.roar.streams.length, 8);
    assert.ok(pilots.roar.streams.includes("Coffee Lab"));
    assert.ok(pilots.roar.streams.includes("World Atlas"));
    assert.equal(pilots.officialScheduleLoaded, false);
    assert.equal(pilots.autoPublishDemoContent, false);

    const readiness = await buildV210ReadinessDashboard("roar-coffee-pilot", store, {} as NodeJS.ProcessEnv);
    assert.equal(readiness.billingEnabled, false);
    assert.equal(readiness.checks.length, 11);
  } finally {
    cleanup();
  }
});

test("HTTP E2E (port 3097): V2.9 hardened confirm & V2.10 worker isolation reject unauthenticated calls", async () => {
  const prevSecret = process.env.SOCIVI_WORKER_SECRET;
  process.env.SOCIVI_WORKER_SECRET = "http-e2e-worker-secret-210";
  const prevVerify = process.env.INBOX_WEBHOOK_VERIFY_TOKEN;
  process.env.INBOX_WEBHOOK_VERIFY_TOKEN = "meta-verify-token-210";

  const app = express();
  app.use(express.json());
  app.use("/api/socivi/v29", sociviV29Router);
  app.use("/api/socivi/v210", sociviV210Router);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(3097, resolve));

  try {
    // Forged user call to V2.9 confirm endpoint MUST be rejected with 401
    const forgedConfirm = await fetch("http://127.0.0.1:3097/api/socivi/v29/queue/job_fake/confirm", {
      method: "POST",
      headers: { "content-type": "application/json", "x-workspace-id": "demo" },
      body: JSON.stringify({ externalPostId: "fake_1", verifiedByProvider: true, authorizedReconciler: true }),
    });
    assert.equal(forgedConfirm.status, 401);

    // Unauthenticated call to V2.10 worker tick MUST be rejected with 401
    const unauthTick = await fetch("http://127.0.0.1:3097/api/socivi/v210/worker/tick", {
      method: "POST",
      headers: { "content-type": "application/json", "x-workspace-id": "demo" },
      body: JSON.stringify({}),
    });
    assert.equal(unauthTick.status, 401);

    // Authenticated user kill-switch toggle requires auth (403 without session/worker)
    const deniedKs = await fetch("http://127.0.0.1:3097/api/socivi/v210/controls/kill-switch", {
      method: "POST",
      headers: { "content-type": "application/json", "x-workspace-id": "demo" },
      body: JSON.stringify({ enabled: true }),
    });
    assert.equal(deniedKs.status, 403);

    // Webhook verification challenge succeeds with matching token
    const challengeOk = await fetch(
      "http://127.0.0.1:3097/api/socivi/v210/inbox/webhook?hub.mode=subscribe&hub.verify_token=meta-verify-token-210&hub.challenge=abc123",
    );
    assert.equal(challengeOk.status, 200);
    assert.equal(await challengeOk.text(), "abc123");

    // Webhook verification challenge fails with wrong token
    const challengeBad = await fetch(
      "http://127.0.0.1:3097/api/socivi/v210/inbox/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=abc123",
    );
    assert.equal(challengeBad.status, 403);

    // Cross-tenant access denied
    const crossDenied = await fetch("http://127.0.0.1:3097/api/socivi/v210/readiness", {
      headers: { "x-workspace-id": "arbitrary-unauthorized-ws" },
    });
    assert.equal(crossDenied.status, 403);
  } finally {
    if (prevSecret === undefined) delete process.env.SOCIVI_WORKER_SECRET;
    else process.env.SOCIVI_WORKER_SECRET = prevSecret;
    if (prevVerify === undefined) delete process.env.INBOX_WEBHOOK_VERIFY_TOKEN;
    else process.env.INBOX_WEBHOOK_VERIFY_TOKEN = prevVerify;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
