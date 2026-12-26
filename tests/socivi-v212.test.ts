/**
 * SOCIVI V2.12.0-rc.1 — Internal Production Ready Regression Tests (MP171–MP180).
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";
import { SOCIVI_BRAND } from "../src/config/brand";
import {
  CONTENT_LIFECYCLE_STATES,
  PLATFORM_PUBLISH_LIMITS,
  V212_API_VERSION_MATRIX,
  V212_PRODUCT_ROLES,
  V212_PROMPT_LIBRARY,
  V212_VERSION,
  buildPublishIdempotencyKey,
  canTransitionContentLifecycle,
  createOAuthStateToken,
  createPkcePair,
  deleteBinaryMediaAsset,
  evaluateProductionSecurityGuards,
  getEightPlatformOAuthMatrix,
  maskPiiField,
  readBinaryMediaFile,
  resolveConfinedMediaPath,
  scoreCrmLead,
  updateBinaryMediaMetadata,
  validateAndSaveBinaryMedia,
  validatePublishPayloadForPlatform,
  validateRoleTransition,
  verifyBinaryMediaIntegrity,
  verifyOAuthStateToken,
} from "../server/services/sociviV212Service";
import { sociviV212Router } from "../server/routes/sociviV212Routes";
import {
  countActiveSessionsForMember,
  loginMember,
  registerPublicMember,
  revokeAllSessionsForMember,
} from "../server/memberAuth";

// Minimal valid 1x1 PNG binary
const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

test("MP171: Version sync, API versioning matrix, and content lifecycle transitions", () => {
  assert.equal(V212_VERSION, "2.12.0-rc.1");
  assert.equal(SOCIVI_BRAND.version, "2.12.0-rc.1");
  assert.equal(SOCIVI_BRAND.apiAliases.sociviV212, "/api/socivi/v212");
  assert.ok(V212_API_VERSION_MATRIX.some((r) => r.prefix === "/api/socivi/v212"));
  assert.equal(CONTENT_LIFECYCLE_STATES.length, 8);
  assert.equal(canTransitionContentLifecycle("draft", "in_review"), true);
  assert.equal(canTransitionContentLifecycle("approved", "scheduled"), true);
  assert.equal(canTransitionContentLifecycle("published", "draft"), false);
});

test("MP172: Real binary media upload, path confinement, script rejection, rename, verify & delete", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "socivi-v212-media-"));
  const prevDir = process.env.SOCIVI_LOCAL_MEDIA_DIR;
  process.env.SOCIVI_LOCAL_MEDIA_DIR = tmpDir;
  try {
    // Reject path traversal & dangerous extensions
    const trav = validateAndSaveBinaryMedia({
      workspaceId: "roar-coffee-pilot",
      filename: "../evil.png",
      mimeType: "image/png",
      base64Data: TINY_PNG_BASE64,
    });
    assert.equal(trav.ok, false);
    if (!trav.ok) assert.equal(trav.code, "INVALID_FILENAME");

    const svgBlock = validateAndSaveBinaryMedia({
      workspaceId: "roar-coffee-pilot",
      filename: "xss.svg",
      mimeType: "image/png",
      base64Data: Buffer.from("<svg onload=alert(1)>").toString("base64"),
    });
    assert.equal(svgBlock.ok, false);

    // Reject script inside fake PNG
    const scriptBlock = validateAndSaveBinaryMedia({
      workspaceId: "roar-coffee-pilot",
      filename: "fake.png",
      mimeType: "image/png",
      base64Data: Buffer.from("<script>alert(1)</script>").toString("base64"),
    });
    assert.equal(scriptBlock.ok, false);
    if (!scriptBlock.ok) assert.equal(scriptBlock.code, "MALICIOUS_PAYLOAD");

    // Path confinement guard
    const safePath = resolveConfinedMediaPath("roar-coffee-pilot", "asset_1", ".png");
    assert.ok(safePath && safePath.startsWith(path.resolve(tmpDir) + path.sep));

    // Real PNG save -> read -> verify -> rename -> delete
    const saved = validateAndSaveBinaryMedia({
      workspaceId: "roar-coffee-pilot",
      filename: "roar-card.png",
      mimeType: "image/png",
      base64Data: TINY_PNG_BASE64,
      folder: "Designs",
      tags: ["pilot"],
    });
    assert.equal(saved.ok, true);
    if (!saved.ok) return;
    assert.equal(saved.record.durableCloud, false);
    assert.equal(saved.record.storageBackend, "local_disk_demo");
    assert.equal(saved.record.checksumSha256.length, 64);

    const read = readBinaryMediaFile("roar-coffee-pilot", saved.record.assetId);
    assert.equal(read.ok, true);
    if (read.ok) {
      assert.equal(read.checksumSha256, saved.record.checksumSha256);
    }

    const integrity = verifyBinaryMediaIntegrity("roar-coffee-pilot", saved.record.assetId);
    assert.equal(integrity.ok, true);
    assert.equal(integrity.status, "verified");

    const renamed = updateBinaryMediaMetadata("roar-coffee-pilot", saved.record.assetId, {
      filename: "roar-card-v2.png",
      folder: "Campaigns",
    });
    assert.equal(renamed?.filename, "roar-card-v2.png");
    assert.equal(renamed?.folder, "Campaigns");

    const deleted = deleteBinaryMediaAsset("roar-coffee-pilot", saved.record.assetId);
    assert.equal(deleted.ok, true);
    if (deleted.ok) assert.equal(deleted.binaryDeleted, true);
  } finally {
    if (prevDir === undefined) delete process.env.SOCIVI_LOCAL_MEDIA_DIR;
    else process.env.SOCIVI_LOCAL_MEDIA_DIR = prevDir;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("MP173: Publishing payload limits & deterministic idempotency keys", () => {
  assert.equal(Object.keys(PLATFORM_PUBLISH_LIMITS).length, 8);
  const xFail = validatePublishPayloadForPlatform({
    platformId: "x_twitter",
    caption: "a".repeat(300),
  });
  assert.equal(xFail.valid, false);
  const ytFail = validatePublishPayloadForPlatform({
    platformId: "youtube",
    caption: "Launch video",
    hasMedia: false,
  });
  assert.equal(ytFail.valid, false);
  const okFb = validatePublishPayloadForPlatform({
    platformId: "facebook_pages",
    caption: "Hello SOCIVI",
    imageCount: 2,
  });
  assert.equal(okFb.valid, true);
  const k1 = buildPublishIdempotencyKey("ws1", "c1", "facebook_pages", "2026-12-26T09:00:00Z");
  const k2 = buildPublishIdempotencyKey("ws1", "c1", "facebook_pages", "2026-12-26T09:00:00Z");
  assert.equal(k1, k2);
});

test("MP174: 8-platform 6-state OAuth matrix, PKCE S256 & single-use CSRF state", async () => {
  const matrix = await getEightPlatformOAuthMatrix("roar-coffee-pilot", {});
  assert.equal(matrix.length, 8);
  for (const row of matrix) {
    assert.equal(row.status, "NOT_CONFIGURED");
    assert.ok(row.minimalScopes.length > 0);
  }
  const pkce = createPkcePair();
  assert.equal(pkce.method, "S256");
  assert.ok(pkce.codeVerifier.length >= 43);
  assert.ok(pkce.codeChallenge.length >= 43);

  const state = createOAuthStateToken("roar-coffee-pilot", "tiktok");
  assert.equal(verifyOAuthStateToken(state, "roar-coffee-pilot", "tiktok").ok, true);
  // Single-use replay rejected
  assert.equal(verifyOAuthStateToken(state, "roar-coffee-pilot", "tiktok").ok, false);
});

test("MP175: 8-role RBAC, self-escalation prevention, PII masking & logout-all revocation", () => {
  assert.equal(V212_PRODUCT_ROLES.length, 8);
  const selfEsc = validateRoleTransition({
    actorId: "u1",
    actorRole: "editor",
    targetUserId: "u1",
    currentTargetRole: "editor",
    nextTargetRole: "admin",
  });
  assert.equal(selfEsc.allowed, false);
  assert.equal(selfEsc.code, "SELF_ESCALATION_BLOCKED");

  const ownerProt = validateRoleTransition({
    actorId: "u2",
    actorRole: "admin",
    targetUserId: "u1",
    currentTargetRole: "owner",
    nextTargetRole: "viewer",
  });
  assert.equal(ownerProt.allowed, false);

  const validPromote = validateRoleTransition({
    actorId: "u1",
    actorRole: "owner",
    targetUserId: "u3",
    currentTargetRole: "viewer",
    nextTargetRole: "editor",
  });
  assert.equal(validPromote.allowed, true);

  assert.equal(maskPiiField("minh@example.com", "email"), "mi***@example.com");
  assert.equal(maskPiiField("0901234567", "phone"), "******4567");

  const guards = evaluateProductionSecurityGuards({ NODE_ENV: "production" });
  assert.equal(guards.readyForProduction, false);

  // Logout-all revokes multiple sessions for same user
  const uName = `v212test_${Date.now()}`;
  const reg = registerPublicMember({
    displayName: "V212 Tester",
    username: uName,
    email: `${uName}@example.com`,
    password: "StrongPassword!123",
  });
  assert.equal(reg.ok, true);
  if (reg.ok) {
    const login2 = loginMember({ identifier: uName, password: "StrongPassword!123" });
    assert.equal(login2.ok, true);
    assert.ok(countActiveSessionsForMember(reg.member.id) >= 2);
    const removed = revokeAllSessionsForMember(reg.member.id);
    assert.ok(removed >= 2);
    assert.equal(countActiveSessionsForMember(reg.member.id), 0);
  }
});

test("MP176 & MP177 & MP178: Prompt library, CRM scoring, and V2.12 HTTP router smoke", async () => {
  assert.ok(V212_PROMPT_LIBRARY.length >= 6);
  const hot = scoreCrmLead({
    hasPhone: true,
    hasEmail: true,
    consentGranted: true,
    interactionCount: 4,
    pipelineStage: "qualified",
    hasFollowUpDate: true,
  });
  assert.equal(hot.score, 100);
  assert.equal(hot.tier, "high");

  const app = express();
  app.use(express.json());
  app.use("/api/socivi/v212", sociviV212Router);
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  try {
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    const base = `http://127.0.0.1:${port}/api/socivi/v212`;

    const metaRes = await fetch(`${base}/meta`);
    assert.equal(metaRes.status, 200);
    const meta = (await metaRes.json()) as { version: string; billingEnabled: boolean };
    assert.equal(meta.version, "2.12.0-rc.1");
    assert.equal(meta.billingEnabled, false);

    const oauthRes = await fetch(`${base}/oauth/matrix?workspaceId=roar-coffee-pilot`);
    assert.equal(oauthRes.status, 200);
    const oauthJson = (await oauthRes.json()) as { platforms: unknown[]; tokenPolicy: string };
    assert.equal(oauthJson.platforms.length, 8);
    assert.equal(oauthJson.tokenPolicy, "ZERO_TOKENS_ON_FRONTEND");

    const attrRes = await fetch(`${base}/analytics/attribution?workspaceId=roar-coffee-pilot`);
    assert.equal(attrRes.status, 200);
    const attrJson = (await attrRes.json()) as { providerMetrics: { reach: null; impressions: null; roi: null } };
    assert.equal(attrJson.providerMetrics.reach, null);
    assert.equal(attrJson.providerMetrics.impressions, null);
    assert.equal(attrJson.providerMetrics.roi, null);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
