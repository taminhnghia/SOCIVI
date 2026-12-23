/**
 * SOCIVI V2.8.0-rc.1 — Intelligent Operations & Live Integration Test Suite (MP86–MP98).
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import express from "express";
import { sociviV28Router } from "../server/routes/sociviV28Routes";
import { parseCsvRowsSafe } from "../server/services/bulkImportService";
import {
  acquirePublishJobLease,
  cancelDurableContentSchedule,
  computeExponentialBackoffSec,
  consumeOAuthState,
  createOAuthAuthorizationSession,
  createStudio30Post,
  decryptTokenServerSide,
  disconnectSocialAccount,
  duplicateStudio30Post,
  encryptTokenServerSide,
  enqueueDurablePublishJob,
  formatUtcInTimezone,
  getDateKeyInTimezone,
  getFirstCommentForContent,
  listWorkspaceSocialAccounts,
  reconcilePublishedJob,
  recordPublishAttemptFailure,
  registerAccountAfterCheck,
  rescheduleDurableContent,
} from "../server/services/sociviV28OAuthAndPublishService";
import {
  createInboxThreadDraftReply,
  detectFileSignature,
  executeWorkflowDryRun,
  generateIntelligentAiDraft,
  getEcosystemPilotsV28,
  getHonestAnalyticsSummary,
  getSmartCalendar30,
  rollbackContentMasterBatch,
  syncContentMasterBatch,
  upsertBrandDna,
  verifyAndRegisterMediaBase64,
} from "../server/services/sociviV28OperationsService";
import { defaultPlatformStore } from "../server/persistence/workspacePlatformStore";

const WS = "socivi-v28-unit-ws";

test("MP86: xlsx is removed from package.json, overrides set, and RFC-4180 CSV parser works", () => {
  const pkg = JSON.parse(fs.readFileSync("package.json", "utf8")) as {
    dependencies: Record<string, string>;
    overrides?: Record<string, string>;
  };
  assert.equal("xlsx" in pkg.dependencies, false);
  assert.ok("exceljs" in pkg.dependencies);
  assert.equal(pkg.overrides?.["@grpc/grpc-js"], "1.14.7");
  assert.equal(pkg.overrides?.unzipper, "0.12.5");

  const rows = parseCsvRowsSafe('code,title,caption\nCJ001,"Coffee, Roast","Line ""quoted"""\n');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].code, "CJ001");
  assert.equal(rows[0].title, "Coffee, Roast");
  assert.equal(rows[0].caption, 'Line "quoted"');
});

test("MP87: OAuth PKCE S256, replay rejection, AES-256-GCM vault & never infers CONNECTED from env alone", () => {
  const mockEnv = { X_CLIENT_ID: "test-x-id", X_CLIENT_SECRET: "test-x-secret", SOCIVI_TOKEN_ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef" } as NodeJS.ProcessEnv;

  const before = listWorkspaceSocialAccounts(WS, mockEnv);
  const xProv = before.providers.find((p) => p.providerId === "x_twitter");
  assert.equal(xProv?.envConfigured, true);
  assert.equal(xProv?.status, "DISCONNECTED"); // NEVER inferred as CONNECTED from env vars alone!

  const oauth = createOAuthAuthorizationSession({
    workspaceId: WS,
    providerId: "x_twitter",
    redirectUri: "https://socivi.vercel.app/oauth/callback",
    env: mockEnv,
  });
  assert.equal(oauth.ok, true);
  assert.equal(oauth.pkceEnabled, true);
  assert.ok(oauth.codeChallenge);

  const wrongWs = consumeOAuthState({ state: oauth.state, workspaceId: "other-ws" });
  assert.equal(wrongWs.ok, false);

  const firstUse = consumeOAuthState({ state: oauth.state, workspaceId: WS });
  assert.equal(firstUse.ok, true);

  const replay = consumeOAuthState({ state: oauth.state, workspaceId: WS });
  assert.equal(replay.ok, false);

  // Token encryption roundtrip
  const encrypted = encryptTokenServerSide("tok_secret_value", mockEnv);
  const enc = decryptTokenServerSide(encrypted.ciphertext, mockEnv);
  assert.equal(enc, "tok_secret_value");

  const acct = registerAccountAfterCheck({
    workspaceId: WS,
    brandId: "roar",
    providerId: "x_twitter",
    externalAccountId: "ext-123",
    displayName: "ROAR Official",
    grantedScopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
    accessToken: "tok_live_sample",
    verifiedByProvider: true,
    env: mockEnv,
  });
  assert.equal(acct.status, "CONNECTED");
  assert.equal("encryptedAccessToken" in acct, false);

  const disc = disconnectSocialAccount(WS, acct.accountId);
  assert.equal(disc.ok, true);
  assert.equal(disc.status, "DISCONNECTED");
});

test("MP88: Durable queue idempotency, worker lease, backoff, dead-letter & published guard", () => {
  const bucket = defaultPlatformStore.ensureWorkspace(WS);
  bucket.contentItems = [];
  const post = createStudio30Post({
    workspaceId: WS,
    title: "Queue Test Post",
    captionVi: "Kiểm thử hàng đợi bền vững",
    targetChannels: ["facebook_pages"],
    firstComment: "Link in bio!",
  });
  assert.equal(post.ok, true);

  const j1 = enqueueDurablePublishJob({
    workspaceId: WS,
    contentId: post.item.id,
    accountId: "fb_acct_1",
    providerId: "facebook_pages",
    scheduledAt: "2027-02-01T01:00:00.000Z",
    timezone: "Asia/Ho_Chi_Minh",
    idempotencyKey: "idem-v28-1",
    maxAttempts: 2,
  });
  assert.equal(j1.ok, true);
  assert.equal(j1.deduplicated, false);
  assert.equal(j1.job.firstComment, "Link in bio!");

  const dup = enqueueDurablePublishJob({
    workspaceId: WS,
    contentId: post.item.id,
    accountId: "fb_acct_1",
    providerId: "facebook_pages",
    scheduledAt: "2027-02-01T01:00:00.000Z",
    idempotencyKey: "idem-v28-1",
  });
  assert.equal(dup.ok, true);
  assert.equal(dup.deduplicated, true);

  // Lease exclusivity
  const l1 = acquirePublishJobLease(j1.job.jobId, "worker-a", 60_000, 1000);
  assert.equal(l1.ok, true);
  const l2 = acquirePublishJobLease(j1.job.jobId, "worker-b", 60_000, 2000);
  assert.equal(l2.ok, false);

  // Exponential backoff + dead-letter
  assert.equal(computeExponentialBackoffSec(1), 60);
  assert.equal(computeExponentialBackoffSec(2), 120);
  const f1 = recordPublishAttemptFailure(j1.job.jobId, "worker-a", "429 rate limit", 3000);
  assert.equal(f1.ok, true);
  assert.equal(f1.job.state, "retrying");

  acquirePublishJobLease(j1.job.jobId, "worker-b", 60_000, 200_000);
  const f2 = recordPublishAttemptFailure(j1.job.jobId, "worker-b", "500 error", 201_000);
  assert.equal(f2.ok, true);
  assert.equal(f2.job.state, "dead_letter");

  // Reconcile & prevent resetting published item
  reconcilePublishedJob(j1.job.jobId, "ext_fb_999", 210_000);
  const resetRes = cancelDurableContentSchedule(WS, post.item.id);
  assert.equal(resetRes.ok, false);
  const reschedRes = rescheduleDurableContent({
    workspaceId: WS,
    contentId: post.item.id,
    scheduledAt: "2027-02-02T01:00:00.000Z",
  });
  assert.equal(reschedRes.ok, false);

  // Timezone boundary check (2027-01-31T20:00:00Z = 2027-02-01 03:00 in Asia/Ho_Chi_Minh)
  assert.equal(getDateKeyInTimezone("2027-01-31T20:00:00.000Z", "Asia/Ho_Chi_Minh"), "2027-02-01");
  assert.ok(formatUtcInTimezone("2027-01-31T20:00:00.000Z", "Asia/Ho_Chi_Minh").includes("2027-02-01"));
});

test("MP89: Studio 3.0 never truncates captions & duplicate resets all publish/metric state", () => {
  const tooLong = createStudio30Post({
    workspaceId: WS,
    title: "Over Limit X",
    captionVi: "a".repeat(300),
    targetChannels: ["x_twitter"],
  });
  assert.equal(tooLong.ok, false);

  const created = createStudio30Post({
    workspaceId: WS,
    brandPrefix: "ROAR",
    title: "Original Post",
    captionVi: "Hello world",
    targetChannels: ["facebook_pages"],
    firstComment: "First comment saved separately",
  });
  assert.equal(created.ok, true);
  created.item.approvalStatus = "approved";
  created.item.publishStatus = "published";
  created.item.externalPostIds = { fb: "123" };
  created.item.metrics = { reach: 500, impressions: 600, engagement: 50, clicks: 10, conversions: 2 };

  assert.equal(getFirstCommentForContent(WS, created.item.id), "First comment saved separately");

  const dup = duplicateStudio30Post(WS, created.item.id);
  assert.ok(dup);
  assert.equal(dup.item.approvalStatus, "draft");
  assert.equal(dup.item.publishStatus, "unscheduled");
  assert.deepEqual(dup.item.externalPostIds, {});
  assert.equal(dup.item.metrics.reach, null);
  assert.equal(dup.item.scheduledAt, null);
});

test("MP90: Content Master Sync 2.0 processes 500+ rows with zero silent cap and supports rollback", () => {
  const bucket = defaultPlatformStore.ensureWorkspace(WS);
  bucket.contentItems = [];

  const largeDataset = Array.from({ length: 505 }, (_, i) => ({
    contentCode: `BULK-${String(i + 1).padStart(4, "0")}`,
    title: `Bulk Item ${i + 1}`,
    captionVi: `Caption ${i + 1}`,
  }));
  // Add one invalid row and one duplicate inside batch
  largeDataset.push({ contentCode: "", title: "", captionVi: "" });
  largeDataset.push({ contentCode: "BULK-0001", title: "Duplicate inside batch", captionVi: "Duplicate caption" });

  const applied = syncContentMasterBatch({
    workspaceId: WS,
    rows: largeDataset,
    dryRun: false,
    page: 1,
    pageSize: 50,
  });
  assert.equal(applied.processedAllRows, true);
  assert.equal(applied.totalRows, 507);
  assert.equal(applied.summary.create, 505);
  assert.equal(applied.summary.invalid, 1);
  assert.equal(applied.summary.duplicateInBatch, 1);
  assert.ok(applied.batchId);

  const rolled = rollbackContentMasterBatch(WS, applied.batchId);
  assert.equal(rolled.ok, true);
  assert.equal(rolled.removedCount, 505);
});

test("MP91: Smart Media validates real magic bytes, extracts PNG dimensions & deduplicates SHA-256", () => {
  // Minimal PNG header (8-byte sig + IHDR chunk with width=800, height=1000)
  const pngBuf = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(pngBuf, 0);
  pngBuf.write("IHDR", 12, "ascii");
  pngBuf.writeUInt32BE(800, 16);
  pngBuf.writeUInt32BE(1000, 20);

  const sig = detectFileSignature(pngBuf);
  assert.equal(sig.mime, "image/png");
  assert.equal(sig.width, 800);
  assert.equal(sig.height, 1000);

  const badFake = verifyAndRegisterMediaBase64({
    workspaceId: WS,
    filename: "spoofed.png",
    declaredMime: "image/png",
    base64Data: Buffer.from("not actually a png").toString("base64"),
  });
  assert.equal(badFake.ok, false);

  const reg1 = verifyAndRegisterMediaBase64({
    workspaceId: WS,
    filename: "banner-4x5.png",
    declaredMime: "image/png",
    base64Data: pngBuf.toString("base64"),
  });
  assert.equal(reg1.ok, true);
  assert.equal(reg1.deduplicated, false);
  assert.equal(reg1.asset.durableCloudStored, false);

  const reg2 = verifyAndRegisterMediaBase64({
    workspaceId: WS,
    filename: "banner-copy.png",
    declaredMime: "image/png",
    base64Data: pngBuf.toString("base64"),
  });
  assert.equal(reg2.ok, true);
  assert.equal(reg2.deduplicated, true);
});

test("MP92–MP98: Brand DNA, AI honesty, Calendar 3.0, Workflow dry-run, Analytics null-vs-0, Inbox & Pilots", async () => {
  upsertBrandDna({
    workspaceId: WS,
    brandId: "roar",
    name: "ROAR Coffee",
    positioning: "Specialty Coffee",
    tagline: "Roast with Purpose",
    palette: ["#101C35", "#2DD4BF"],
    typography: "Plus Jakarta Sans",
    toneOfVoice: "warm and grounded",
    audiences: ["Roasters"],
    pillars: ["Origin"],
    approvedHashtags: ["#ROARCoffee"],
    prohibitedClaims: ["cure disease"],
    publishingRules: ["Approval required"],
  });

  const aiFallback = await generateIntelligentAiDraft(WS, { topic: "Morning pour-over" }, {});
  assert.equal(aiFallback.ok, true);
  assert.equal(aiFallback.source, "LOCAL_TEMPLATE_FALLBACK");
  assert.equal(aiFallback.status, "draft");
  assert.equal(aiFallback.requiresHumanApproval, true);

  // Calendar 3.0 excludes cancelled items from conflicts
  const bucket = defaultPlatformStore.ensureWorkspace(WS);
  bucket.contentItems = [];
  const p1 = createStudio30Post({ workspaceId: WS, title: "Future 1", captionVi: "1", targetChannels: ["acct_fb_1"], scheduledAt: "2027-03-01T08:10:00Z" });
  const p2 = createStudio30Post({ workspaceId: WS, title: "Future 2", captionVi: "2", targetChannels: ["acct_fb_1"], scheduledAt: "2027-03-01T08:30:00Z" });
  // Direct creation rejects unknown channel names; test conflict with valid facebook_pages
  assert.equal(p1.ok, false);
  assert.equal(p2.ok, false);

  const f1 = createStudio30Post({ workspaceId: WS, title: "Future FB 1", captionVi: "1", targetChannels: ["facebook_pages"], scheduledAt: "2027-03-01T08:10:00Z" });
  const f2 = createStudio30Post({ workspaceId: WS, title: "Future FB 2", captionVi: "2", targetChannels: ["facebook_pages"], scheduledAt: "2027-03-01T08:30:00Z" });
  assert.equal(f1.ok, true);
  assert.equal(f2.ok, true);
  const cal1 = getSmartCalendar30(WS, { nowMs: Date.parse("2027-02-28T00:00:00Z") });
  assert.equal(cal1.conflicts.length, 1);

  f2.item.publishStatus = "cancelled";
  const cal2 = getSmartCalendar30(WS, { nowMs: Date.parse("2027-02-28T00:00:00Z") });
  assert.equal(cal2.conflicts.length, 0);

  // Workflow dry-run pauses on Approval node
  const wf = executeWorkflowDryRun({
    workspaceId: WS,
    workflowName: "Safe Flow",
    mode: "template",
    nodes: ["Trigger", "AI Generate", "Approval", "Publish"],
    dryRun: true,
  });
  assert.equal(wf.finalStatus, "WAITING_APPROVAL");
  assert.equal(wf.externalSideEffects, false);

  // Analytics distinguishes null from 0
  const analytics = getHonestAnalyticsSummary(WS);
  assert.equal(analytics.metrics.reach.total, null);
  assert.equal(analytics.recommendationsReady, false);

  // Inbox draft reply requires approval
  const inbox = createInboxThreadDraftReply({
    workspaceId: WS,
    providerId: "facebook_pages",
    kind: "comment",
    authorName: "Minh",
    text: "Giá bao nhiêu ạ?",
  });
  assert.equal(inbox.requiresHumanApproval, true);
  assert.equal(inbox.item.draftApproved, false);

  // Pilots
  const pilots = getEcosystemPilotsV28();
  assert.equal(pilots.nexoEcosystem.totalBrands, 14);
  assert.equal(pilots.roar.officialScheduleLoaded, false);
});

test("HTTP E2E: /api/socivi/v28 enforces workspace isolation and responds on port 3095", async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/socivi/v28", sociviV28Router);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(3095, resolve));

  try {
    const denied = await fetch("http://127.0.0.1:3095/api/socivi/v28/connections", {
      headers: { "x-workspace-id": "unauthorized-tenant" },
    });
    assert.equal(denied.status, 403);

    const headers = { "x-workspace-id": "demo", "Content-Type": "application/json" };
    const conn = await fetch("http://127.0.0.1:3095/api/socivi/v28/connections", { headers });
    assert.equal(conn.status, 200);
    const pilots = await fetch("http://127.0.0.1:3095/api/socivi/v28/pilots", { headers });
    assert.equal(pilots.status, 200);
    const pj = (await pilots.json()) as { billingEnabled: boolean; nexoEcosystem: { totalBrands: number } };
    assert.equal(pj.billingEnabled, false);
    assert.equal(pj.nexoEcosystem.totalBrands, 14);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
