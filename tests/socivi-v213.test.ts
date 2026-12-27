/**
 * SOCIVI V2.13.0-rc.1 — Production Integration & Go Live Regression Suite (MP186–MP192).
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";
import { SOCIVI_BRAND } from "../src/config/brand";
import { V29DurableEnterpriseStore } from "../server/persistence/v29DurableStore";
import { defaultPlatformStore } from "../server/persistence/workspacePlatformStore";
import {
  CUSTOMER_ZERO_VERSION,
  batchApproveAndScheduleRoar,
  computeNextMidnightInTimezoneUtc,
  consumeRenderQuotaAttempt,
  evaluateServerAuthoritativePreflight,
  getRenderQuotaStatus,
  getRoarCustomerZeroSummary,
  getVerifiedMultiplatformMatrix,
  resetCustomerZeroReplayCacheForTest,
  sha256Hex,
  validateOrderedMediaManifest,
  verifyWorkspaceBackupAndRestore,
} from "../server/services/customerZeroService";
import {
  completeGoogleOAuthCallback,
  createGoogleOAuthSession,
  enqueueSheetWritebackOnly,
  getGoogleOAuthConnectionStatus,
  getStoredGoogleAccessToken,
  refreshGoogleWorkspaceToken,
  retryPendingSheetWritebacks,
  upsertSheetRowByContentCode,
} from "../server/services/googleWorkspaceSyncService";
import { customerZeroRouter } from "../server/routes/customerZeroRoutes";
import { sociviRouter } from "../server/routes/sociviRoutes";

function makeTempV29Store() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "socivi-v213-"));
  const store = new V29DurableEnterpriseStore({ preferredBackend: "local_json", localJsonDir: dir });
  return {
    dir,
    store,
    reload: () => new V29DurableEnterpriseStore({ preferredBackend: "local_json", localJsonDir: dir }),
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

async function withServer(router: express.Router, basePath: string, fn: (baseUrl: string) => Promise<void>) {
  const app = express();
  app.use(express.json());
  app.use(basePath, router);
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  try {
    await fn(`http://127.0.0.1:${port}${basePath}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test("V2.13 MP192: Unified version 2.13.0-rc.1 across brand and Customer Zero", () => {
  assert.equal(SOCIVI_BRAND.version, "2.13.0-rc.1");
  assert.equal(CUSTOMER_ZERO_VERSION, "2.13.0-rc.1");
});

test("V2.13 MP188: Asia/Ho_Chi_Minh midnight reset (17:00:00.000Z) & concurrent 200-request quota cap (150/day)", async () => {
  // 2026-12-27T10:00:00Z is 2026-12-27 17:00 Asia/Ho_Chi_Minh -> next midnight VN is 2026-12-27T17:00:00.000Z
  const nowMs = Date.parse("2026-12-27T10:00:00.000Z");
  const resetIso = computeNextMidnightInTimezoneUtc(nowMs, "Asia/Ho_Chi_Minh");
  assert.equal(resetIso, "2026-12-27T17:00:00.000Z");

  // After 17:00Z (already 2026-12-28 00:30 VN) -> next midnight VN is 2026-12-28T17:00:00.000Z
  const afterMidnightMs = Date.parse("2026-12-27T17:30:00.000Z");
  assert.equal(computeNextMidnightInTimezoneUtc(afterMidnightMs, "Asia/Ho_Chi_Minh"), "2026-12-28T17:00:00.000Z");

  const tmp = makeTempV29Store();
  try {
    const ws = "roar-coffee-pilot";
    const results = await Promise.all(
      Array.from({ length: 200 }, (_, i) =>
        consumeRenderQuotaAttempt(ws, { attempts: 1, isRetry: i % 5 === 0, nowMs }, tmp.store),
      ),
    );
    const allowedCount = results.filter((r) => r.allowed).length;
    const deniedCount = results.filter((r) => !r.allowed).length;
    assert.equal(allowedCount, 150);
    assert.equal(deniedCount, 50);

    // Cold-start reload persistence check
    const reloaded = tmp.reload();
    const status = await getRenderQuotaStatus(ws, { store: reloaded, nowMs });
    assert.equal(status.attemptsUsed, 150);
    assert.equal(status.pausedUntilReset, true);
    assert.equal(status.resetAtUtc, "2026-12-27T17:00:00.000Z");
  } finally {
    tmp.cleanup();
  }
});

test("V2.13 MP187: Durable Google OAuth PKCE/state/nonce, replay rejection, encrypted vault, refresh & idempotent Sheet upsert", async () => {
  const tmp = makeTempV29Store();
  try {
    const ws = "roar-coffee-pilot";
    const env: NodeJS.ProcessEnv = {
      GOOGLE_CLIENT_ID: "test-google-client-id",
      GOOGLE_CLIENT_SECRET: "test-google-client-secret",
      GOOGLE_REDIRECT_URI: "https://socivi.vercel.app/api/oauth/google/callback",
      SOCIVI_TOKEN_ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      SOCIVI_TOKEN_ENCRYPTION_KEY_ID: "k-v213",
    };

    const started = await createGoogleOAuthSession(
      { workspaceId: ws, actorEmail: "owner@socivi.test" },
      tmp.store,
      env,
    );
    assert.equal(started.ok, true);
    assert.ok(started.authUrl?.includes("code_challenge_method=S256"));
    assert.ok(started.authUrl?.includes("access_type=offline"));

    // Nonce mismatch must be rejected
    const badNonce = await completeGoogleOAuthCallback(
      { workspaceId: ws, state: started.state, code: "auth-code-1", nonce: "wrong-nonce" },
      tmp.store,
      env,
    );
    assert.equal(badNonce.ok, false);
    if (!badNonce.ok) assert.equal(badNonce.code, "INVALID_OAUTH_NONCE");

    // Cold-start reload before valid callback
    const reloaded = tmp.reload();
    let capturedVerifier = "";
    const fakeTokenFetch = async (_url: string | URL | Request, init?: RequestInit) => {
      const bodyStr = String(init?.body || "");
      const params = new URLSearchParams(bodyStr);
      if (params.get("grant_type") === "authorization_code") {
        capturedVerifier = params.get("code_verifier") || "";
        return new Response(
          JSON.stringify({
            access_token: "ya29.initial-access-token",
            refresh_token: "1//initial-refresh-token",
            expires_in: 3600,
            scope: "https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.readonly",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (params.get("grant_type") === "refresh_token") {
        return new Response(
          JSON.stringify({ access_token: "ya29.refreshed-access-token", expires_in: 3600 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("{}", { status: 400 });
    };

    const done = await completeGoogleOAuthCallback(
      { workspaceId: ws, state: started.state, code: "auth-code-1", nonce: started.nonce, fetchFn: fakeTokenFetch },
      reloaded,
      env,
    );
    assert.equal(done.ok, true);
    assert.ok(capturedVerifier.length >= 32);

    // State replay must be rejected
    const replayed = await completeGoogleOAuthCallback(
      { workspaceId: ws, state: started.state, code: "auth-code-1", nonce: started.nonce, fetchFn: fakeTokenFetch },
      reloaded,
      env,
    );
    assert.equal(replayed.ok, false);
    if (!replayed.ok) assert.equal(replayed.code, "OAUTH_STATE_REPLAYED");

    // Verify encrypted vault does NOT store raw tokens in plaintext
    const rawJson = fs.readFileSync(path.join(tmp.dir, "encryptedCredentials.json"), "utf8");
    assert.equal(rawJson.includes("ya29.initial-access-token"), false);
    assert.equal(rawJson.includes("1//initial-refresh-token"), false);

    // Status reports CONNECTED honestly without leaking tokens
    const status = await getGoogleOAuthConnectionStatus(ws, reloaded, env);
    assert.equal(status.status, "CONNECTED");
    assert.equal(status.hasRefreshToken, true);
    assert.equal("accessToken" in status, false);

    // Refresh updates encrypted access token
    const refreshed = await refreshGoogleWorkspaceToken({ workspaceId: ws, fetchFn: fakeTokenFetch }, reloaded, env);
    assert.equal(refreshed.ok, true);
    const activeToken = await getStoredGoogleAccessToken({ workspaceId: ws, fetchFn: fakeTokenFetch }, reloaded, env);
    assert.equal(activeToken, "ya29.refreshed-access-token");

    // Exact row upsert by unique contentCode (NO :append!)
    const calls: Array<{ method: string; url: string; body?: string }> = [];
    const sheetRows: string[][] = [
      ["contentCode", "status", "postId", "permalink", "publishedAt"],
      ["RWA001", "PENDING", "", "", ""],
    ];
    const fakeSheetsFetch = async (url: string | URL | Request, init?: RequestInit) => {
      const urlStr = String(url);
      const method = init?.method || "GET";
      calls.push({ method, url: urlStr, body: typeof init?.body === "string" ? init.body : undefined });
      assert.equal(urlStr.includes(":append"), false, "Must NEVER blind-append duplicate Sheet rows");
      if (method === "GET") {
        return new Response(JSON.stringify({ values: sheetRows }), { status: 200 });
      }
      if (method === "PUT") {
        const parsed = JSON.parse(String(init?.body || "{}")) as { values?: string[][] };
        const m = decodeURIComponent(urlStr).match(/!A(\d+):/);
        if (m && parsed.values?.[0]) sheetRows[Number(m[1]) - 1] = parsed.values[0];
        return new Response(JSON.stringify({ updatedRows: 1 }), { status: 200 });
      }
      return new Response("{}", { status: 400 });
    };

    const upExisting = await upsertSheetRowByContentCode({
      sheetId: "demo_sheet_123456",
      sheetRange: "MasterData!A:E",
      contentCode: "RWA001",
      values: ["RWA001", "PUBLISHED_VERIFIED", "123_456", "https://fb.example/1", "2026-12-27T01:00:00Z"],
      accessToken: "ya29.refreshed-access-token",
      fetchFn: fakeSheetsFetch,
    });
    assert.equal(upExisting.ok, true);
    assert.equal(upExisting.mode, "updated");
    assert.equal(upExisting.rowNumber, 2);
    assert.equal(sheetRows.length, 2); // No duplicate row added!

    const upNew = await upsertSheetRowByContentCode({
      sheetId: "demo_sheet_123456",
      sheetRange: "MasterData!A:E",
      contentCode: "RWA002",
      values: ["RWA002", "READY", "", "", ""],
      accessToken: "ya29.refreshed-access-token",
      fetchFn: fakeSheetsFetch,
    });
    assert.equal(upNew.ok, true);
    assert.equal(upNew.mode, "inserted");
    assert.equal(upNew.rowNumber, 3);
    assert.equal(sheetRows.length, 3);

    // Write-back-only retry uses upsert and reports repostedCount === 0
    await enqueueSheetWritebackOnly(
      {
        workspaceId: ws,
        jobId: "job_wb_1",
        contentCode: "RWA001",
        sheetId: "demo_sheet_123456",
        sheetRange: "MasterData!A:E",
        externalPostId: "123_999",
        permalink: "https://fb.example/999",
        actualPublishedAt: "2026-12-27T02:00:00Z",
      },
      reloaded,
    );
    const wbRes = await retryPendingSheetWritebacks(
      { workspaceId: ws, accessToken: "ya29.refreshed-access-token", fetchFn: fakeSheetsFetch },
      reloaded,
    );
    assert.equal(wbRes.attempted, 1);
    assert.equal(wbRes.synced, 1);
    assert.equal(wbRes.repostedCount, 0);
    assert.equal(sheetRows[1][2], "123_999");
  } finally {
    tmp.cleanup();
  }
});

test("V2.13 MP188: Server-authoritative preflight & isolated backup/restore parity + secret redaction", async () => {
  const tmp = makeTempV29Store();
  try {
    const ws = "roar-coffee-pilot";
    const manifest = validateOrderedMediaManifest({
      workspaceId: ws,
      format: "rwa_three_image",
      assets: [1, 2, 3].map((slot) => ({
        assetId: `a_${slot}`,
        workspaceId: ws,
        driveFileId: `drv_${slot}`,
        folderId: "f1",
        filename: `RWA001-0${slot}.png`,
        orderIndex: slot,
        mediaKind: "image",
        sha256: sha256Hex(`img-${slot}`),
        sizeBytes: 12000,
        mimeType: "image/png",
        mimeMagicVerified: true,
        aspectRatio: slot === 1 ? "4:5" : "1:1",
        rightsConfirmed: true,
        cipVersion: "v1.0",
        verifiedAt: new Date().toISOString(),
      })),
    });

    // Server has NO live token, NO live flag enabled -> preflight MUST fail closed regardless of caller
    const gate = await evaluateServerAuthoritativePreflight({
      workspaceId: ws,
      manifestValidation: manifest,
      store: tmp.store,
      env: { SOCIVI_AUTO_LIVE_PUBLISH: "false" },
    });
    assert.equal(gate.allowed, false);
    assert.equal(gate.authority, "server_state");
    assert.equal(gate.clientFlagsIgnored, true);
    assert.ok(gate.blockers.some((b) => b.code === "LIVE_FLAG_DISABLED"));
    assert.ok(gate.blockers.some((b) => b.code === "TOKEN_MISSING"));

    // Seed records including a fake secret to verify redaction + restore parity + cross-tenant denial
    await tmp.store.put(ws, "auditEvents", {
      id: "ev_secret_check",
      workspaceId: ws,
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      note: "clean",
      accessToken: "EAAG1234567890ABCDEFGHIJKLMN",
    } as never);

    const bkp = await verifyWorkspaceBackupAndRestore(ws, tmp.store);
    assert.equal(bkp.ok, true);
    assert.equal(bkp.exportedCount, bkp.restoredCount);
    assert.equal(bkp.rawSecretsDetected, 0);
    assert.equal(bkp.redactedSecretCount >= 1, true);
    assert.equal(bkp.crossTenantDeniedVerified, true);
  } finally {
    tmp.cleanup();
  }
});

test("V2.13 MP186, MP188, MP189, MP190: Honest cloud upload readiness, legacy RBAC, 8-platform matrix & ROAR batch dry-run", async () => {
  resetCustomerZeroReplayCacheForTest();
  const ws = "roar-coffee-pilot";

  // Seed one bilingual item and one monolingual item in workspacePlatformStore
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const nowIso = new Date().toISOString();
  bucket.contentItems = [
    {
      id: "roar_bi_1",
      contentCode: "RWA101",
      workspaceId: ws,
      brandId: "roar-coffee",
      campaign: "pilot",
      series: "RWA",
      pillar: "education",
      title: "Specialty Roast",
      captionVi: "Rang mộc chuẩn vị.",
      captionEn: "Clean specialty roast.",
      otherLanguages: {},
      imagePrompt: "",
      videoPrompt: "",
      mediaFilenames: ["RWA101-01.png", "RWA101-02.png", "RWA101-03.png"],
      matchedMediaIds: ["m1", "m2", "m3"],
      targetChannels: ["facebook_pages"],
      scheduledAt: null,
      timezone: "Asia/Ho_Chi_Minh",
      approvalStatus: "pending_approval",
      publishStatus: "unscheduled",
      externalPostIds: {},
      metrics: { reach: 0, impressions: 0, engagement: 0, clicks: 0, conversions: 0 },
      tags: [],
      version: 1,
      versionHistory: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "roar_mono_1",
      contentCode: "RWA102",
      workspaceId: ws,
      brandId: "roar-coffee",
      campaign: "pilot",
      series: "RWA",
      pillar: "education",
      title: "Missing EN",
      captionVi: "Chỉ có tiếng Việt.",
      captionEn: "",
      otherLanguages: {},
      imagePrompt: "",
      videoPrompt: "",
      mediaFilenames: [],
      matchedMediaIds: [],
      targetChannels: ["facebook_pages"],
      scheduledAt: null,
      timezone: "Asia/Ho_Chi_Minh",
      approvalStatus: "pending_approval",
      publishStatus: "unscheduled",
      externalPostIds: {},
      metrics: { reach: 0, impressions: 0, engagement: 0, clicks: 0, conversions: 0 },
      tags: [],
      version: 1,
      versionHistory: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  // ROAR summary & batch dry-run
  const summary = await getRoarCustomerZeroSummary(ws);
  assert.equal(summary.counts.bilingualComplete, 1);
  assert.equal(summary.cadencePolicy.imageOrderRule, "4:5 -> 1:1 -> 1:1 (01 -> 02 -> 03)");
  assert.equal(summary.ecosystemIntegrations.mrDot.dailyQuotaCap, 150);
  assert.equal(summary.ecosystemIntegrations.timTechHub.autoLivePublish, false);

  const dry = await batchApproveAndScheduleRoar({
    workspaceId: ws,
    postsPerDay: 2,
    videosPerDay: 2,
    dryRun: true,
    actor: { id: "u1", email: "owner@socivi.test", role: "workspace_owner" },
  });
  assert.equal(dry.ok, true);
  assert.equal(dry.eligibleCount, 1);
  assert.equal(dry.rejectedCount, 1);
  assert.equal(dry.appliedCount, 0);
  assert.equal(dry.autoPublished, false);

  // 8-platform matrix stays honest when unconfigured
  const matrix = await getVerifiedMultiplatformMatrix(ws, undefined, {});
  assert.equal(matrix.platforms.length, 8);
  assert.equal(matrix.connectedCount, 0);
  assert.equal(matrix.verifiedLiveCount, 0);

  // HTTP checks: media adapters honest readiness & legacy scheduler pause RBAC
  await withServer(customerZeroRouter, "/api/socivi/customer-zero", async (baseUrl) => {
    const res = await fetch(`${baseUrl}/media/adapters`, { headers: { "x-workspace-id": ws } });
    assert.equal(res.status, 200);
    const data = (await res.json()) as { localDiskProductionForbidden?: boolean; status?: string };
    assert.equal(data.localDiskProductionForbidden, true);
    assert.ok(data.status === "READY" || data.status === "CONFIGURATION_REQUIRED");

    const unauthUpload = await fetch(`${baseUrl}/media/upload-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": ws },
      body: JSON.stringify({
        filename: "test.png",
        mimeType: "image/png",
        sizeBytes: 123,
        checksumSha256: sha256Hex("test"),
      }),
    });
    assert.equal(unauthUpload.status, 401);
  });

  await withServer(sociviRouter, "/api/socivi", async (baseUrl) => {
    const pauseRes = await fetch(`${baseUrl}/scheduler/pause`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": ws },
      body: JSON.stringify({ reason: "unauth test" }),
    });
    assert.equal(pauseRes.status, 401);
  });
});
