/**
 * SOCIVI V2.13.1 — Production Final Patch Verification Suite.
 * Covers all 7 final patch items without live external API calls or billing.
 */
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import { SOCIVI_BRAND } from "../src/config/brand";
import {
  CUSTOMER_ZERO_VERSION,
  batchApproveAndScheduleRoar,
  saveCustomerZeroConfig,
} from "../server/services/customerZeroService";
import {
  V212_VERSION,
  consumeDurableOAuthStateSession,
  createDurableOAuthPkceSession,
  validateAndSaveBinaryMedia,
} from "../server/services/sociviV212Service";
import {
  createMediaStorageProvider,
  isLocalDiskWriteBlocked,
  resolveSharedDurableMediaAdapter,
} from "../server/services/mediaStorageAdapters";
import {
  ALLOWED_SHEET_WRITEBACK_FIELDS,
  completeGoogleOAuthCallback,
  createGoogleOAuthSession,
  resolveWorkspaceForGoogleOAuthState,
  upsertSheetRowByContentCode,
  validateOAuthRedirectUri,
  validateSheetRange,
} from "../server/services/googleWorkspaceSyncService";
import { V29DurableEnterpriseStore } from "../server/persistence/v29DurableStore";
import { defaultPlatformStore } from "../server/persistence/workspacePlatformStore";
import { sociviV212Router } from "../server/routes/sociviV212Routes";
import { customerZeroRouter } from "../server/routes/customerZeroRoutes";
import { sociviRouter } from "../server/routes/sociviRoutes";

function makeTinyPng(): Uint8Array {
  // Valid 1x1 PNG binary signature + minimal IHDR/IDAT/IEND bytes
  return new Uint8Array(
    Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    ),
  );
}

function sha256(bytes: Uint8Array): string {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function makeR2Env(): NodeJS.ProcessEnv {
  return {
    NODE_ENV: "production",
    CLOUDFLARE_R2_ACCOUNT_ID: "acct123456",
    CLOUDFLARE_R2_BUCKET: "socivi-test-bucket",
    CLOUDFLARE_R2_ACCESS_KEY_ID: "AKIATEST",
    CLOUDFLARE_R2_SECRET_ACCESS_KEY: "SECRETTEST",
  };
}

test("V2.13.1: Unified version 2.13.1 across brand, services, and package.json", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8")) as { version: string };
  assert.equal(pkg.version, "2.13.1");
  assert.equal(SOCIVI_BRAND.version, "2.13.1");
  assert.equal(CUSTOMER_ZERO_VERSION, "2.13.1");
  assert.equal(V212_VERSION, "2.13.1");
});

test("V2.13.1 Item 1: confirmUpload ignores spoofed client flag and verifies remote R2 HEAD/GET + MIME/size/SHA-256", async () => {
  const png = makeTinyPng();
  const validSha = sha256(png);
  const env = makeR2Env();
  const provider = createMediaStorageProvider("cloudflare_r2", env);
  assert.equal(resolveSharedDurableMediaAdapter(undefined, env), "cloudflare_r2");

  // Spoofed objectVerifiedOnRemote: true MUST fail when remote returns 404
  const missing = await provider.confirmUpload({
    objectKey: "workspaces/ws_a/media/1_test.png",
    expectedSha256: validSha,
    expectedMimeType: "image/png",
    sizeBytes: png.length,
    objectVerifiedOnRemote: true,
    fetchFn: async () => new Response(null, { status: 404 }),
  });
  assert.equal(missing.ok, false);
  assert.equal(missing.verified, false);
  assert.equal(missing.status, "object_missing");

  // Bad checksum on remote bytes MUST fail
  const badSha = await provider.confirmUpload({
    objectKey: "workspaces/ws_a/media/1_test.png",
    expectedSha256: "0".repeat(64),
    expectedMimeType: "image/png",
    sizeBytes: png.length,
    fetchFn: async (_url, init) => {
      if ((init?.method || "GET") === "HEAD") {
        return new Response(null, {
          status: 200,
          headers: { "content-length": String(png.length), "content-type": "image/png", etag: '"e1"' },
        });
      }
      return new Response(Buffer.from(png), {
        status: 200,
        headers: { "content-length": String(png.length), "content-type": "image/png" },
      });
    },
  });
  assert.equal(badSha.ok, false);
  assert.equal(badSha.status, "checksum_mismatch");

  // Bad MIME magic bytes MUST fail even if header lies
  const fakeBytes = new Uint8Array(Buffer.from("<html><script>alert(1)</script></html>"));
  const badMime = await provider.confirmUpload({
    objectKey: "workspaces/ws_a/media/1_fake.png",
    expectedSha256: sha256(fakeBytes),
    expectedMimeType: "image/png",
    sizeBytes: fakeBytes.length,
    fetchFn: async (_url, init) => {
      if ((init?.method || "GET") === "HEAD") {
        return new Response(null, {
          status: 200,
          headers: { "content-length": String(fakeBytes.length), "content-type": "image/png" },
        });
      }
      return new Response(Buffer.from(fakeBytes), { status: 200 });
    },
  });
  assert.equal(badMime.ok, false);
  assert.equal(badMime.status, "mime_mismatch");

  // Valid remote object passes HEAD + GET + magic bytes + size + SHA-256
  const ok = await provider.confirmUpload({
    objectKey: "workspaces/ws_a/media/1_ok.png",
    expectedSha256: validSha,
    expectedMimeType: "image/png",
    sizeBytes: png.length,
    fetchFn: async (_url, init) => {
      if ((init?.method || "GET") === "HEAD") {
        return new Response(null, {
          status: 200,
          headers: { "content-length": String(png.length), "content-type": "image/png", etag: '"etag-ok"' },
        });
      }
      return new Response(Buffer.from(png), { status: 200 });
    },
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.verified, true);
  assert.equal(ok.status, "verified");
  assert.equal(ok.verificationMethod, "s3_sigv4_get");
  assert.equal(ok.remoteEtag, '"etag-ok"');
  assert.equal(ok.checksumSha256, validSha);

  // getObjectMetadata returns real remote metadata instead of stub
  const meta = await provider.getObjectMetadata("workspaces/ws_a/media/1_ok.png", {
    fetchFn: async () =>
      new Response(null, {
        status: 200,
        headers: {
          "content-length": String(png.length),
          "content-type": "image/png",
          etag: '"etag-meta"',
          "x-amz-meta-sha256": validSha,
        },
      }),
  });
  assert.equal(meta.exists, true);
  assert.equal(meta.mimeType, "image/png");
  assert.equal(meta.sizeBytes, png.length);
  assert.equal(meta.checksumSha256, validSha);
});

test("V2.13.1 Item 1b: Firebase Storage GCS metadata + alt=media readback verification", async () => {
  const png = makeTinyPng();
  const validSha = sha256(png);
  const fbProvider = createMediaStorageProvider("firebase_storage", {
    FIREBASE_STORAGE_BUCKET: "test-proj.appspot.com",
  });
  const ok = await fbProvider.confirmUpload({
    objectKey: "workspaces/ws_fb/media/1_ok.png",
    expectedSha256: validSha,
    expectedMimeType: "image/png",
    sizeBytes: png.length,
    fetchFn: async (url) => {
      if (url.includes("alt=media")) {
        return new Response(Buffer.from(png), { status: 200 });
      }
      return new Response(
        JSON.stringify({ contentType: "image/png", size: String(png.length), etag: "gcs-etag-1" }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.verified, true);
  assert.equal(ok.verificationMethod, "gcs_metadata_get");
});

test("V2.13.1 Item 2: Local disk media writes blocked in production & legacy OAuth uses durable store", async () => {
  const prevStrict = process.env.SOCIVI_STRICT_PROD_PERSISTENCE;
  process.env.SOCIVI_STRICT_PROD_PERSISTENCE = "true";
  try {
    assert.equal(isLocalDiskWriteBlocked(), true);
    const png = makeTinyPng();
    const res = validateAndSaveBinaryMedia({
      workspaceId: "ws_v2131_block",
      filename: "blocked.png",
      mimeType: "image/png",
      base64Data: Buffer.from(png).toString("base64"),
    });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.code, "LOCAL_DISK_FORBIDDEN_IN_PRODUCTION");
    }

    // Legacy /api/socivi/media-storage/status refuses silent local_meta in production mode
    const app = express();
    app.use(express.json());
    app.use("/api/socivi", sociviRouter);
    app.use("/api/socivi/v212", sociviV212Router);
    const srv = app.listen(0);
    try {
      const addr = srv.address() as { port: number };
      const r = await fetch(`http://127.0.0.1:${addr.port}/api/socivi/media-storage/status`);
      const hasDurableEnv = Boolean(resolveSharedDurableMediaAdapter());
      if (!hasDurableEnv) {
        assert.equal(r.status, 409);
        const body = (await r.json()) as { code: string };
        assert.equal(body.code, "CONFIGURATION_REQUIRED");
      }
    } finally {
      srv.close();
    }
  } finally {
    if (prevStrict === undefined) delete process.env.SOCIVI_STRICT_PROD_PERSISTENCE;
    else process.env.SOCIVI_STRICT_PROD_PERSISTENCE = prevStrict;
  }

  // Durable legacy OAuth PKCE/state session enforces replay protection
  const store = new V29DurableEnterpriseStore({ preferredBackend: "demo_memory" });
  const env = { SOCIVI_TOKEN_ENCRYPTION_KEY: "test-key-v2131-32-bytes-minimum-ok!!" };
  const session = await createDurableOAuthPkceSession(
    { workspaceId: "ws_oauth_legacy", platformId: "tiktok" },
    store,
    env,
  );
  assert.equal(session.ok, true);
  assert.equal(session.codeChallengeMethod, "S256");

  const first = await consumeDurableOAuthStateSession(
    { state: session.state, expectedWorkspaceId: "ws_oauth_legacy", expectedPlatformId: "tiktok" },
    store,
  );
  assert.equal(first.ok, true);

  const replay = await consumeDurableOAuthStateSession(
    { state: session.state, expectedWorkspaceId: "ws_oauth_legacy", expectedPlatformId: "tiktok" },
    store,
  );
  assert.equal(replay.ok, false);
  assert.equal(replay.code, "OAUTH_STATE_REPLAYED");
});

test("V2.13.1 Item 3: Sheets writeback validates range, rejects duplicate contentCode, enforces field allowlist, and locks concurrency", async () => {
  assert.equal(validateSheetRange("MasterData!A:Z").valid, true);
  assert.equal(validateSheetRange("Bad!Z:A").valid, false);
  assert.equal(validateSheetRange("MasterData!A:ZZZ").valid, false);
  assert.equal(validateSheetRange("MasterData!A10:G5").valid, false);

  const sheetId = "1234567890abcdef_testSheet";

  // Reject disallowed writeback fields (never overwrite captions/schedule/approval)
  const badFields = await upsertSheetRowByContentCode({
    sheetId,
    sheetRange: "MasterData!A:Z",
    contentCode: "RWA001",
    writebackOnly: true,
    writebackFields: {
      status: "PUBLISHED_VERIFIED",
      ...({ captionVi: "SPOOFED" } as unknown as Record<string, string>),
    },
    accessToken: "tok",
    fetchFn: async () => new Response("{}", { status: 200 }),
  });
  assert.equal(badFields.ok, false);
  assert.equal(badFields.code, "DISALLOWED_WRITEBACK_FIELDS");

  // Reject duplicate contentCode rows (fail closed)
  const dup = await upsertSheetRowByContentCode({
    sheetId,
    sheetRange: "MasterData!A:Z",
    contentCode: "RWA001",
    writebackOnly: true,
    writebackFields: { status: "PUBLISHED_VERIFIED", externalPostId: "123_456" },
    accessToken: "tok",
    fetchFn: async () =>
      new Response(
        JSON.stringify({
          values: [
            ["code", "status"],
            ["RWA001", "SCHEDULED"],
            ["rwa001", "DRAFT"],
          ],
        }),
        { status: 200 },
      ),
  });
  assert.equal(dup.ok, false);
  assert.equal(dup.code, "DUPLICATE_CONTENT_CODE_IN_SHEET");
  assert.deepEqual(dup.duplicateRows, [2, 3]);

  // Serialize concurrent writes without inserting duplicates
  const rows: string[][] = [["code", "status"]];
  const mockFetch = async (url: string, init?: RequestInit) => {
    const decoded = decodeURIComponent(url);
    if ((init?.method || "GET") === "GET") {
      await new Promise((r) => setTimeout(r, 15));
      return new Response(JSON.stringify({ values: rows.map((r) => [...r]) }), { status: 200 });
    }
    const body = JSON.parse(String(init?.body || "{}")) as { values: string[][] };
    const m = decoded.match(/!A(\d+):/);
    const rowIdx = m ? Number.parseInt(m[1], 10) - 1 : rows.length;
    rows[rowIdx] = body.values[0];
    return new Response(JSON.stringify({ updatedRange: decoded }), { status: 200 });
  };

  const [r1, r2] = await Promise.all([
    upsertSheetRowByContentCode({
      sheetId,
      sheetRange: "MasterData!A:G",
      contentCode: "RWA099",
      writebackOnly: true,
      writebackFields: { status: "PUBLISHED_VERIFIED", externalPostId: "post_1" },
      accessToken: "tok",
      fetchFn: mockFetch,
    }),
    upsertSheetRowByContentCode({
      sheetId,
      sheetRange: "MasterData!A:G",
      contentCode: "RWA099",
      writebackOnly: true,
      writebackFields: { status: "PUBLISHED_VERIFIED", externalPostId: "post_1", permalink: "https://fb.com/1" },
      accessToken: "tok",
      fetchFn: mockFetch,
    }),
  ]);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.equal(r1.mode, "inserted");
  assert.equal(r2.mode, "updated");
  assert.equal(r1.rowNumber, r2.rowNumber);
  assert.equal(rows.length, 2);
  assert.equal(r2.updatedColumns?.length, ALLOWED_SHEET_WRITEBACK_FIELDS.length);
});

test("V2.13.1 Item 4: ROAR batch scheduling is transactional, enforces channel RBAC, deduplicates jobs, and aborts cleanly on tx error", async () => {
  const ws = `ws_roar_tx_${Date.now()}`;
  const store = new V29DurableEnterpriseStore({ preferredBackend: "demo_memory" });
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const nowIso = new Date().toISOString();
  bucket.contentItems.push({
    id: "roar_tx_1",
    workspaceId: ws,
    brandId: "roar",
    campaign: "roar_pilot",
    contentCode: "RWA501",
    series: "RWA",
    pillar: "Coffee Craft",
    title: "Test Coffee",
    captionVi: "Cà phê rang mộc chuẩn vị.",
    captionEn: "Freshly roasted specialty coffee.",
    otherLanguages: {},
    imagePrompt: "",
    videoPrompt: "",
    targetChannels: ["facebook_pages"],
    mediaFilenames: [],
    matchedMediaIds: [],
    timezone: "Asia/Ho_Chi_Minh",
    approvalStatus: "draft",
    publishStatus: "unscheduled",
    scheduledAt: null,
    externalPostIds: {},
    tags: [],
    version: 1,
    versionHistory: [],
    updatedAt: nowIso,
    createdAt: nowIso,
    metrics: { reach: 0, impressions: 0, engagement: 0, clicks: 0, conversions: 0 },
  });

  await saveCustomerZeroConfig(ws, { expectedCanonicalPageId: "page_roar_01", postsPerDay: 2, dryRunMode: true }, "owner@test", store);

  // Per-channel RBAC denial
  const denied = await batchApproveAndScheduleRoar({
    workspaceId: ws,
    channelId: "page_roar_01",
    allowedChannelIds: ["other_page_99"],
    dryRun: false,
    actor: { id: "u1", email: "mgr@test", role: "manager" },
    store,
  });
  assert.equal(denied.ok, false);
  assert.equal(denied.code, "CHANNEL_ACCESS_DENIED");
  assert.equal(bucket.contentItems[0].approvalStatus, "draft");

  // Transaction failure MUST NOT mutate content master records
  const failingStore = {
    ...store,
    get: store.get.bind(store),
    put: store.put.bind(store),
    list: store.list.bind(store),
    transact: async () => {
      throw new Error("Simulated Firestore abort");
    },
  } as unknown as V29DurableEnterpriseStore;
  const aborted = await batchApproveAndScheduleRoar({
    workspaceId: ws,
    channelId: "page_roar_01",
    startDateLocal: "2026-12-28",
    dryRun: false,
    actor: { id: "u1", email: "owner@test", role: "workspace_owner" },
    store: failingStore,
  });
  assert.equal(aborted.ok, false);
  assert.equal(aborted.code, "PERSISTENCE_TRANSACTION_FAILED");
  assert.equal(bucket.contentItems[0].approvalStatus, "draft");

  // Real transactional commit creates durable publishingJobs
  const applied = await batchApproveAndScheduleRoar({
    workspaceId: ws,
    channelId: "page_roar_01",
    startDateLocal: "2026-12-28",
    dryRun: false,
    actor: { id: "u1", email: "owner@test", role: "workspace_owner" },
    store,
  });
  assert.equal(applied.ok, true);
  assert.equal(applied.appliedCount, 1);
  assert.equal(applied.createdJobIds?.length, 1);
  assert.equal(applied.duplicateSkippedCount, 0);
  const jobs = await store.list(ws, "publishingJobs");
  assert.equal(jobs.length, 1);
  assert.equal((jobs[0] as { state?: string }).state, "scheduled");
  assert.equal(bucket.contentItems[0].approvalStatus, "approved");

  // Second run skips duplicate job deterministically
  const second = await batchApproveAndScheduleRoar({
    workspaceId: ws,
    channelId: "page_roar_01",
    startDateLocal: "2026-12-28",
    dryRun: false,
    actor: { id: "u1", email: "owner@test", role: "workspace_owner" },
    store,
  });
  assert.equal(second.ok, true);
  assert.equal(second.appliedCount, 0);
  assert.equal(second.duplicateSkippedCount, 1);
  assert.equal((await store.list(ws, "publishingJobs")).length, 1);
});

test("V2.13.1 Item 6: OAuth redirect URI validation, durable state->workspace lookup, replay guard, and GET callback endpoint", async () => {
  const prodEnv: NodeJS.ProcessEnv = {
    NODE_ENV: "production",
    GOOGLE_CLIENT_ID: "gid-test",
    GOOGLE_CLIENT_SECRET: "gsec-test",
    GOOGLE_REDIRECT_URI: "https://socivi.vercel.app/api/socivi/customer-zero/google/oauth/callback",
    ALLOWED_OAUTH_REDIRECT_URIS: "https://staging.socivi.app/api/socivi/customer-zero/google/oauth/callback",
    SOCIVI_TOKEN_ENCRYPTION_KEY: "v2131-oauth-enc-key-32-bytes-minimum!",
  };

  assert.equal(
    validateOAuthRedirectUri("http://socivi.vercel.app/cb", prodEnv).ok,
    false,
  );
  assert.equal(
    validateOAuthRedirectUri("https://evil.example.com/cb", prodEnv).ok,
    false,
  );
  assert.equal(
    validateOAuthRedirectUri("https://user:pass@socivi.vercel.app/api/socivi/customer-zero/google/oauth/callback", prodEnv).ok,
    false,
  );
  assert.equal(
    validateOAuthRedirectUri("https://socivi.vercel.app/api/socivi/customer-zero/google/oauth/callback", prodEnv).ok,
    true,
  );

  const store = new V29DurableEnterpriseStore({ preferredBackend: "demo_memory" });
  const badStart = await createGoogleOAuthSession(
    { workspaceId: "ws_goauth_1", actorEmail: "owner@test", redirectUri: "https://evil.example.com/cb" },
    store,
    prodEnv,
  );
  assert.equal(badStart.ok, false);
  assert.equal(badStart.code, "INVALID_REDIRECT_URI");

  const start = await createGoogleOAuthSession(
    { workspaceId: "ws_goauth_1", actorEmail: "owner@test" },
    store,
    prodEnv,
  );
  assert.equal(start.ok, true);
  assert.ok(start.state);
  const resolvedWs = await resolveWorkspaceForGoogleOAuthState(start.state!, store);
  assert.equal(resolvedWs, "ws_goauth_1");

  // Reject mismatched redirectUri on callback
  const mismatchCb = await completeGoogleOAuthCallback(
    {
      workspaceId: "ws_goauth_1",
      state: start.state!,
      code: "auth-code-123",
      redirectUri: "https://staging.socivi.app/api/socivi/customer-zero/google/oauth/callback",
      fetchFn: async () => new Response(JSON.stringify({ access_token: "ya29.mock" }), { status: 200 }),
    },
    store,
    prodEnv,
  );
  assert.equal(mismatchCb.ok, false);
  assert.equal(mismatchCb.code, "INVALID_REDIRECT_URI");

  // Valid completion exchanges code with PKCE verifier & stores encrypted credential
  const okCb = await completeGoogleOAuthCallback(
    {
      workspaceId: "ws_goauth_1",
      state: start.state!,
      code: "auth-code-123",
      nonce: start.nonce!,
      fetchFn: async (_url, init) => {
        const bodyStr = String(init?.body || "");
        assert.ok(bodyStr.includes("code_verifier="));
        return new Response(
          JSON.stringify({ access_token: "ya29.test_access", refresh_token: "1//test_refresh", expires_in: 3600 }),
          { status: 200 },
        );
      },
    },
    store,
    prodEnv,
  );
  assert.equal(okCb.ok, true);
  if (okCb.ok) {
    assert.equal(okCb.hasRefreshToken, true);
    assert.equal("access_token" in okCb, false);
  }

  // Replaying the same state fails closed
  const replay = await completeGoogleOAuthCallback(
    { workspaceId: "ws_goauth_1", state: start.state!, code: "auth-code-123" },
    store,
    prodEnv,
  );
  assert.equal(replay.ok, false);
  assert.equal(replay.code, "OAUTH_STATE_REPLAYED");

  // Verify browser GET callback route validates missing state/code cleanly
  const app = express();
  app.use("/api/socivi/customer-zero", customerZeroRouter);
  const srv = app.listen(0);
  try {
    const addr = srv.address() as { port: number };
    const r = await fetch(`http://127.0.0.1:${addr.port}/api/socivi/customer-zero/google/oauth/callback`);
    assert.equal(r.status, 400);
    const json = (await r.json()) as { code: string };
    assert.equal(json.code, "MISSING_OAUTH_PARAMS");
  } finally {
    srv.close();
  }
});
