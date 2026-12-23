/**
 * SOCIVI V2.9.0-rc.1 — Enterprise Operations & Production Reliability Test Suite (MP101–MP115).
 * Covers: restart persistence, concurrent worker fencing tokens, duplicate prevention,
 * workspace isolation, OAuth callback security, token encryption & key rotation,
 * queue cancel/reschedule consistency, stale worker rejection, uncertain provider outcome,
 * import rollback, durable workflow restart recovery, inbox HMAC + dedupe, RBAC, and HTTP E2E.
 */
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import express from "express";
import { V29DurableEnterpriseStore, redactRecordSecrets } from "../server/persistence/v29DurableStore";
import { defaultPlatformStore } from "../server/persistence/workspacePlatformStore";
import {
  acquireV29Lease,
  bulkApproveWorkspaceContent,
  cancelV29ContentAndJobs,
  confirmV29PublishSuccess,
  consumeV29OAuthCallbackState,
  decryptCredentialVersioned,
  encryptCredentialVersioned,
  enqueueV29PublishJob,
  generateV29AiContent,
  listV29Connections,
  recordV29AttemptFailure,
  registerV29MediaAsset,
  rescheduleV29ContentAndJobs,
  revokeAndDisconnectV29Account,
  rollbackV29SyncBatch,
  rotateWorkspaceCredentialKeys,
  saveVerifiedSocialAccount,
  startV29OAuthSession,
  syncV29MasterDataWithRollback,
  upsertV29BrandDna,
  type V29PublishJobRecord,
} from "../server/services/sociviV29EnterpriseService";
import {
  buildRedactedLogEntry,
  buildV29OperationalReport,
  getV29LivePilots,
  hasV29Permission,
  ingestV29InboxWebhook,
  resumeV29WorkflowAfterApproval,
  startV29WorkflowRun,
} from "../server/services/sociviV29WorkflowAndAgencyService";
import { sociviV29Router } from "../server/routes/sociviV29Routes";

function makeTempStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "socivi-v29-test-"));
  const store = new V29DurableEnterpriseStore({ preferredBackend: "local_json", localJsonDir: dir });
  return { dir, store, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test("MP101: Restart persistence survives fresh store instance & strict prod rejects silent RAM fallback", async () => {
  const { dir, store, cleanup } = makeTempStore();
  try {
    await store.put("ws-a", "brandDna", { id: "roar", workspaceId: "ws-a", name: "ROAR Coffee" });
    // Simulate process restart by instantiating a brand-new store against the same directory
    const restarted = new V29DurableEnterpriseStore({ preferredBackend: "local_json", localJsonDir: dir });
    const loaded = await restarted.get("ws-a", "brandDna", "roar");
    assert.equal(loaded?.name, "ROAR Coffee");

    // Cross-workspace read blocked
    const cross = await restarted.get("ws-b", "brandDna", "roar");
    assert.equal(cross, null);

    // Explicit firestore request without credentials must throw, never silently fall back
    assert.throws(
      () => new V29DurableEnterpriseStore({ preferredBackend: "firestore", env: {} as NodeJS.ProcessEnv }),
      /DURABLE_PERSISTENCE_REQUIRED/,
    );

    // Redacted backup strips secret fields
    await restarted.put("ws-a", "encryptedCredentials", {
      id: "acc1",
      workspaceId: "ws-a",
      accessEnvelope: "v1:k1:secret-data",
    });
    const backup = await restarted.createBackup("ws-a", true);
    assert.ok(backup.redactedSecretCount >= 1);
    const credDump = backup.collections.encryptedCredentials?.[0] as Record<string, unknown>;
    assert.equal(credDump.accessEnvelope, "[REDACTED]");
  } finally {
    cleanup();
  }
});

test("MP102: Concurrent worker leases, fencing tokens, stale worker rejection, duplicate prevention & uncertain outcome", async () => {
  const { store, cleanup } = makeTempStore();
  const ws = "v29-pub-ws";
  try {
    const bucket = defaultPlatformStore.ensureWorkspace(ws);
    bucket.contentItems = [
      {
        id: "cnt-102",
        workspaceId: ws,
        brandId: "roar",
        contentCode: "CJ-901",
        campaign: "pilot",
        series: "CJ",
        pillar: "Origin",
        title: "Single Origin Launch",
        captionVi: "Cà phê rang mộc",
        captionEn: "Artisan roast",
        otherLanguages: {},
        imagePrompt: "",
        videoPrompt: "",
        mediaFilenames: [],
        matchedMediaIds: [],
        targetChannels: ["facebook_pages"],
        scheduledAt: null,
        timezone: "Asia/Ho_Chi_Minh",
        approvalStatus: "approved",
        publishStatus: "unscheduled",
        externalPostIds: {},
        metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
        tags: [],
        version: 1,
        versionHistory: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const j1 = await enqueueV29PublishJob(
      { workspaceId: ws, contentId: "cnt-102", accountId: "fb-1", providerId: "facebook_pages", scheduledAt: "2027-04-01T02:00:00Z", maxAttempts: 2 },
      store,
    );
    assert.equal(j1.ok, true);
    assert.equal(j1.deduplicated, false);

    // Duplicate scoped by workspace+account+content
    const dup = await enqueueV29PublishJob(
      { workspaceId: ws, contentId: "cnt-102", accountId: "fb-1", providerId: "facebook_pages", scheduledAt: "2027-04-01T03:00:00Z" },
      store,
    );
    assert.equal(dup.ok, true);
    assert.equal(dup.deduplicated, true);

    // Concurrent lease race — exactly one winner
    const [w1, w2] = await Promise.all([
      acquireV29Lease(ws, j1.job.jobId, "worker-1", 60_000, 1000, store),
      acquireV29Lease(ws, j1.job.jobId, "worker-2", 60_000, 1000, store),
    ]);
    const winners = [w1, w2].filter((r) => r.ok);
    assert.equal(winners.length, 1);
    const active = winners[0] as Extract<typeof w1, { ok: true }>;

    // Stale worker / wrong fencing token rejected
    const staleFail = await recordV29AttemptFailure(
      { workspaceId: ws, jobId: j1.job.jobId, workerId: "ghost-worker", fencingToken: active.fencingToken, errorMessage: "late" },
      store,
    );
    assert.equal(staleFail.ok, false);

    // Uncertain provider outcome halts retries until reconciled
    const uncertain = await recordV29AttemptFailure(
      { workspaceId: ws, jobId: j1.job.jobId, workerId: active.job.leaseOwner!, fencingToken: active.fencingToken, errorMessage: "timeout after POST", uncertainOutcome: true },
      store,
    );
    assert.equal(uncertain.ok, true);
    assert.equal(uncertain.job.state, "confirmation_pending");

    const blockedLease = await acquireV29Lease(ws, j1.job.jobId, "worker-3", 60_000, 999_999, store);
    assert.equal(blockedLease.ok, false);

    // Unverified publish confirmation rejected
    const fakeConfirm = await confirmV29PublishSuccess(
      { workspaceId: ws, jobId: j1.job.jobId, externalPostId: "", verifiedByProvider: false, authorizedReconciler: true },
      store,
    );
    assert.equal(fakeConfirm.ok, false);

    // Authorized reconciliation marks published
    const okConfirm = await confirmV29PublishSuccess(
      { workspaceId: ws, jobId: j1.job.jobId, externalPostId: "fb_ext_777", verifiedByProvider: true, authorizedReconciler: true },
      store,
    );
    assert.equal(okConfirm.ok, true);

    // Published item cannot be reset or rescheduled
    const cantCancel = await cancelV29ContentAndJobs(ws, "cnt-102", store);
    assert.equal(cantCancel.ok, false);
    const cantResched = await rescheduleV29ContentAndJobs(
      { workspaceId: ws, contentId: "cnt-102", scheduledAt: "2027-04-02T02:00:00Z" },
      store,
    );
    assert.equal(cantResched.ok, false);
  } finally {
    cleanup();
  }
});

test("MP102: Reschedule & Cancel update both content and durable publishing jobs consistently", async () => {
  const { store, cleanup } = makeTempStore();
  const ws = "v29-rc-ws";
  try {
    const bucket = defaultPlatformStore.ensureWorkspace(ws);
    bucket.contentItems = [
      {
        id: "cnt-rc",
        workspaceId: ws,
        brandId: "roar",
        contentCode: "RWM-101",
        campaign: "pilot",
        series: "RWM",
        pillar: "Menu",
        title: "World Menu Drop",
        captionVi: "Thử món mới",
        captionEn: "Try new drink",
        otherLanguages: {},
        imagePrompt: "",
        videoPrompt: "",
        mediaFilenames: [],
        matchedMediaIds: [],
        targetChannels: ["facebook_pages"],
        scheduledAt: null,
        timezone: "Asia/Ho_Chi_Minh",
        approvalStatus: "approved",
        publishStatus: "unscheduled",
        externalPostIds: {},
        metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
        tags: [],
        version: 1,
        versionHistory: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];
    await enqueueV29PublishJob(
      { workspaceId: ws, contentId: "cnt-rc", accountId: "fb-1", providerId: "facebook_pages", scheduledAt: "2027-05-01T02:00:00Z" },
      store,
    );
    const resched = await rescheduleV29ContentAndJobs(
      { workspaceId: ws, contentId: "cnt-rc", scheduledAt: "2027-05-03T04:00:00Z", timezone: "Asia/Ho_Chi_Minh" },
      store,
    );
    assert.equal(resched.ok, true);
    assert.equal(resched.jobsUpdated, 1);

    const cancelled = await cancelV29ContentAndJobs(ws, "cnt-rc", store);
    assert.equal(cancelled.ok, true);
    assert.equal(cancelled.jobsCancelled, 1);
    const jobs = await store.list<V29PublishJobRecord>(ws, "publishingJobs");
    assert.equal(jobs[0].state, "cancelled");
  } finally {
    cleanup();
  }
});

test("MP103: OAuth PKCE S256, replay/expiry rejection, versioned encryption & key rotation", async () => {
  const { store, cleanup } = makeTempStore();
  const ws = "v29-oauth-ws";
  const envV1 = {
    X_CLIENT_ID: "cid",
    X_CLIENT_SECRET: "csec",
    SOCIVI_TOKEN_ENCRYPTION_KEY_ID: "k1",
    SOCIVI_TOKEN_ENCRYPTION_KEY: "111111111111111111111111111111111111",
  } as NodeJS.ProcessEnv;
  const envV2 = {
    X_CLIENT_ID: "cid",
    X_CLIENT_SECRET: "csec",
    SOCIVI_TOKEN_ENCRYPTION_KEY_ID: "k2",
    SOCIVI_TOKEN_ENCRYPTION_KEY: "222222222222222222222222222222222222",
    SOCIVI_PREVIOUS_ENCRYPTION_KEYS: "k1:111111111111111111111111111111111111",
  } as NodeJS.ProcessEnv;

  try {
    const start = await startV29OAuthSession({ workspaceId: ws, providerId: "x_twitter", redirectUri: "https://socivi.vercel.app/cb" }, store, envV1);
    assert.equal(start.ok, true);
    assert.equal(start.pkceEnabled, true);

    const first = await consumeV29OAuthCallbackState({ workspaceId: ws, state: start.state }, store);
    assert.equal(first.ok, true);
    const replay = await consumeV29OAuthCallbackState({ workspaceId: ws, state: start.state }, store);
    assert.equal(replay.ok, false);

    // Encrypt under k1, decrypt and rotate under k2
    const envEnc = encryptCredentialVersioned("tok_abc", envV1);
    assert.ok(envEnc.envelope.startsWith("v1:k1:"));
    assert.equal(decryptCredentialVersioned(envEnc.envelope, envV2), "tok_abc");

    await saveVerifiedSocialAccount(
      {
        workspaceId: ws,
        brandId: "roar",
        providerId: "x_twitter",
        externalAccountId: "ext-x-1",
        displayName: "ROAR X",
        grantedScopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
        accessToken: "live_tok",
        verifiedByProvider: true,
      },
      store,
      envV1,
    );

    const rotated = await rotateWorkspaceCredentialKeys(ws, store, envV2);
    assert.equal(rotated.rotatedCount, 1);
    assert.equal(rotated.activeKeyId, "k2");

    const conn = await listV29Connections(ws, store, envV2);
    assert.equal(conn.connectedTotal, 1);

    const revoked = await revokeAndDisconnectV29Account(ws, conn.accounts[0].accountId, store);
    assert.equal(revoked.ok, true);
    assert.equal(revoked.account.status, "DISCONNECTED");
  } finally {
    cleanup();
  }
});

test("MP104–MP108: Media validation, AI honesty, Brand DNA & durable Master Sync rollback", async () => {
  const { store, cleanup } = makeTempStore();
  const ws = "v29-ops-ws";
  try {
    const pngBuf = Buffer.alloc(24);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(pngBuf, 0);
    pngBuf.write("IHDR", 12, "ascii");
    pngBuf.writeUInt32BE(1080, 16);
    pngBuf.writeUInt32BE(1350, 20);
    const med = await registerV29MediaAsset(
      { workspaceId: ws, brandId: "roar", filename: "cj01.png", declaredMime: "image/png", base64Data: pngBuf.toString("base64") },
      store,
    );
    assert.equal(med.ok, true);
    assert.equal(med.asset.durableCloudStored, false);

    await upsertV29BrandDna(
      ws,
      {
        brandId: "roar",
        name: "ROAR Coffee",
        tagline: "Khơi bản lĩnh. Đậm chất riêng.",
        logoAssetId: null,
        colors: ["#101C35", "#2DD4BF"],
        toneOfVoice: "bold and grounded",
        targetAudiences: ["Baristas"],
        productsServices: ["Specialty Beans"],
        contentPillars: ["Coffee Journey"],
        approvedHashtags: ["#ROARCoffee"],
        prohibitedClaims: ["medical cure"],
        languagePreferences: ["vi", "en"],
        postingGuidelines: ["Approval required"],
        approvalRequired: true,
      },
      store,
    );

    const ai = await generateV29AiContent(ws, { topic: "Robusta harvest" }, store, {} as NodeJS.ProcessEnv);
    assert.equal(ai.ok, true);
    assert.equal(ai.source, "AI_CONFIGURATION_REQUIRED");
    assert.equal(ai.status, "draft");

    // Durable sync & rollback
    defaultPlatformStore.ensureWorkspace(ws).contentItems = [];
    const synced = await syncV29MasterDataWithRollback(
      { workspaceId: ws, brandId: "roar", rows: [{ contentCode: "CJ-1", title: "Day 1" }, { contentCode: "CJ-2", title: "Day 2" }], dryRun: false },
      store,
    );
    assert.equal(synced.createdCount, 2);
    assert.ok(synced.batchId);
    const approved = bulkApproveWorkspaceContent(ws, [defaultPlatformStore.ensureWorkspace(ws).contentItems[0].id], "owner");
    assert.equal(approved.approved, 1);

    const rolled = await rollbackV29SyncBatch(ws, synced.batchId!, store);
    assert.equal(rolled.ok, true);
    assert.equal(rolled.removedCount, 2);
  } finally {
    cleanup();
  }
});

test("MP109–MP115: Workflow restart recovery, Inbox HMAC + dedupe, RBAC, Pilots & Redacted Logs", async () => {
  const { dir, store, cleanup } = makeTempStore();
  const ws = "v29-wf-ws";
  try {
    const started = await startV29WorkflowRun(
      { workspaceId: ws, workflowName: "Pilot Flow", nodes: ["TRIGGER", "AI_GENERATE", "APPROVAL", "PUBLISH"], dryRun: true },
      store,
    );
    assert.equal(started.ok, true);
    assert.equal(started.run.status, "WAITING_APPROVAL");

    // Simulate process restart before human approval
    const restarted = new V29DurableEnterpriseStore({ preferredBackend: "local_json", localJsonDir: dir });
    const resumed = await resumeV29WorkflowAfterApproval(ws, started.run.runId, "approver-1", restarted);
    assert.equal(resumed.ok, true);
    assert.equal(resumed.run.status, "COMPLETED");

    // Inbox HMAC signature verification & deduplication
    const body = JSON.stringify({ eventId: "evt-1", text: "Hello" });
    const secret = "webhook-secret-xyz";
    const sig = crypto.createHmac("sha256", secret).update(body).digest("hex");
    const bad = await ingestV29InboxWebhook(
      { workspaceId: ws, rawBody: body, signatureHeader: "bad", eventId: "evt-1", providerId: "facebook_pages", kind: "comment", authorName: "An", text: "Hello", secret },
      restarted,
    );
    assert.equal(bad.ok, false);

    const good1 = await ingestV29InboxWebhook(
      { workspaceId: ws, rawBody: body, signatureHeader: `sha256=${sig}`, eventId: "evt-1", providerId: "facebook_pages", kind: "comment", authorName: "An", text: "Hello", secret },
      restarted,
    );
    assert.equal(good1.ok, true);
    assert.equal(good1.deduplicated, false);
    const good2 = await ingestV29InboxWebhook(
      { workspaceId: ws, rawBody: body, signatureHeader: sig, eventId: "evt-1", providerId: "facebook_pages", kind: "comment", authorName: "An", text: "Hello", secret },
      restarted,
    );
    assert.equal(good2.ok, true);
    assert.equal(good2.deduplicated, true);

    // RBAC, Report, Pilots & Redaction
    assert.equal(hasV29Permission("APPROVER", "content.approve"), true);
    assert.equal(hasV29Permission("CLIENT_VIEWER", "publish.execute"), false);
    const report = await buildV29OperationalReport(ws, restarted);
    assert.equal(report.billingEnabled, false);
    const pilots = getV29LivePilots();
    assert.equal(pilots.roar.taglineVi, "Khơi bản lĩnh. Đậm chất riêng.");
    assert.equal(pilots.roar.series.length, 6);
    const log = buildRedactedLogEntry({ correlationId: "corr_12345678", level: "info", module: "oauth", event: "check", meta: { accessToken: "secret123" } });
    assert.equal(log.meta.accessToken, "[REDACTED]");
    assert.equal(redactRecordSecrets({ apiKey: "abc" }).redactedCount, 1);
  } finally {
    cleanup();
  }
});

test("HTTP E2E: /api/socivi/v29 enforces workspace isolation, correlation ID, and honest health on port 3096", async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/socivi/v29", sociviV29Router);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(3096, resolve));

  try {
    const h = await fetch("http://127.0.0.1:3096/api/socivi/v29/health");
    assert.equal(h.status, 200);
    assert.ok(h.headers.get("x-correlation-id"));
    const hj = (await h.json()) as { billingEnabled: boolean; version: string };
    assert.equal(hj.billingEnabled, false);

    const denied = await fetch("http://127.0.0.1:3096/api/socivi/v29/connections", {
      headers: { "x-workspace-id": "unauthorized-tenant-v29" },
    });
    assert.equal(denied.status, 403);

    const okConn = await fetch("http://127.0.0.1:3096/api/socivi/v29/connections", {
      headers: { "x-workspace-id": "demo" },
    });
    assert.equal(okConn.status, 200);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
