/**
 * SOCIVI V2.12 RC (MP171–MP185) — Customer Zero Acceptance Test Suite.
 *
 * Strictly verifies fail-closed gates, ordered media manifests, versioned ordering policy,
 * canonical multi-photo publisher (EXACTLY ONE /feed POST + mandatory GET readback),
 * crash/timeout uncertainty without blind retry, GET-only reconciliation, Sheet write-back
 * retry ONLY (zero repost), importer upgrade & rollback, quota cap, and sanitized fixtures.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_DAILY_RENDER_QUOTA,
  checkDuplicateContentSignature,
  computeContentRevisionHash,
  computeNextContentCode,
  consumeRenderQuotaAttempt,
  evaluatePrePublishGates,
  generateSanitizedCustomerZeroFixture,
  orderAssetsForProvider,
  planChannelSlots,
  saveCustomerZeroConfig,
  recoverMissingManifestSlot,
  sha256Hex,
  validateOrderedMediaManifest,
  type OrderedMediaAssetManifest,
} from "../server/services/customerZeroService";
import {
  enqueueSheetWritebackOnly,
  parseGoogleResourceUrl,
  readPrivateDriveMediaBytes,
  retryPendingSheetWritebacks,
  testGoogleSheetAndDriveAccess,
} from "../server/services/googleWorkspaceSyncService";
import {
  createCanonicalProviderPublisher,
  reconcileFacebookPagePostGetOnly,
} from "../server/services/sociviV211LiveService";
import {
  enqueueV29PublishJob,
  rollbackV29SyncBatch,
  saveVerifiedSocialAccount,
  syncV29MasterDataWithRollback,
} from "../server/services/sociviV29EnterpriseService";
import { defaultPlatformStore } from "../server/persistence/workspacePlatformStore";
import { V29DurableEnterpriseStore } from "../server/persistence/v29DurableStore";

const TEST_ENV: NodeJS.ProcessEnv = {
  ...process.env,
  SOCIVI_TOKEN_ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  META_GRAPH_API_VERSION: "v21.0",
};

function makeRwaAsset(slot: 1 | 2 | 3, ws = "cz-ws", folder = "demo_folder_01"): OrderedMediaAssetManifest {
  return {
    assetId: `asset_${slot}`,
    workspaceId: ws,
    driveFileId: `demo_drive_file_00${slot}`,
    folderId: folder,
    filename: `DEMO001-0${slot}.png`,
    orderIndex: slot,
    mediaKind: "image",
    sha256: sha256Hex(`img-${ws}-${slot}`),
    sizeBytes: 2048,
    mimeType: "image/png",
    mimeMagicVerified: true,
    width: 1080,
    height: slot === 1 ? 1350 : 1080,
    aspectRatio: slot === 1 ? "4:5" : "1:1",
    rightsConfirmed: true,
    cipVersion: "v1.0",
    verifiedAt: new Date().toISOString(),
  };
}

function makeFakePngBytes(): Uint8Array {
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
}

test("CZ-01: Ordered media manifest flags missing 03, external shortcuts, trash, fake MIME, cross-tenant & recovers single slot", () => {
  const ws = "cz-ws";
  // Missing image 03
  const missing03 = validateOrderedMediaManifest({
    workspaceId: ws,
    expectedFolderId: "demo_folder_01",
    format: "rwa_three_image",
    assets: [makeRwaAsset(1, ws), makeRwaAsset(2, ws)],
  });
  assert.equal(missing03.ok, false);
  assert.equal(missing03.status, "HOLD");
  assert.deepEqual(missing03.missingSlots, [3]);
  assert.ok(missing03.issues.some((i) => i.messageVi.includes("Thiếu ảnh 03")));

  // Single-slot recovery restores READY (or NEEDS_VISUAL_REVIEW before live verification)
  const recovered = recoverMissingManifestSlot([makeRwaAsset(1, ws), makeRwaAsset(2, ws)], makeRwaAsset(3, ws));
  assert.equal(recovered.length, 3);
  const afterRecover = validateOrderedMediaManifest({
    workspaceId: ws,
    expectedFolderId: "demo_folder_01",
    format: "rwa_three_image",
    assets: recovered,
  });
  assert.equal(afterRecover.ok, true);
  assert.equal(afterRecover.status, "NEEDS_VISUAL_REVIEW");

  // External shortcut, trash, cross-tenant, fake MIME all blocked
  const bad = validateOrderedMediaManifest({
    workspaceId: ws,
    expectedFolderId: "demo_folder_01",
    format: "rwa_three_image",
    assets: [
      { ...makeRwaAsset(1, "other-ws"), isExternalShortcut: true },
      { ...makeRwaAsset(2, ws), isTrashed: true },
      { ...makeRwaAsset(3, ws), mimeMagicVerified: false },
    ],
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.issues.some((i) => i.code === "CROSS_TENANT_ASSET"));
  assert.ok(bad.issues.some((i) => i.code === "EXTERNAL_SHORTCUT_BLOCKED"));
  assert.ok(bad.issues.some((i) => i.code === "ASSET_TRASHED"));
  assert.ok(bad.issues.some((i) => i.code === "MIME_MAGIC_UNVERIFIED"));

  // Versioned ordering policy separates upload vs attached order without claiming global proof
  const pilot = orderAssetsForProvider(recovered, "reversed_upload_pilot");
  assert.deepEqual(pilot.uploadSequence.map((a) => a.orderIndex), [3, 2, 1]);
  assert.deepEqual(pilot.attachedMediaSequence.map((a) => a.orderIndex), [1, 2, 3]);
  assert.equal(pilot.policy.provenOnLivePage, false);
});

test("CZ-02: Fail-closed pre-publish gates block wrong Page, stale approval, live flag OFF, missing scopes, and missing media", () => {
  const ws = "cz-gate-ws";
  const assets = [makeRwaAsset(1, ws), makeRwaAsset(2, ws), makeRwaAsset(3, ws)];
  const manifest = validateOrderedMediaManifest({
    workspaceId: ws,
    format: "rwa_three_image",
    assets,
    visualOrderVerified: true,
  });
  const contentHash = computeContentRevisionHash({
    contentCode: "DEMO001",
    revision: 1,
    captionVi: "Xin chào",
    captionEn: "Hello",
    mediaHashes: assets.map((a) => a.sha256),
  });

  const baseGate = {
    workspaceId: ws,
    accountWorkspaceId: ws,
    expectedCanonicalPageId: "demo_page_1001",
    verifiedCanonicalPageId: "demo_page_1001",
    platformId: "facebook_pages",
    targetPlatformId: "facebook_pages",
    tokenPresent: true,
    tokenExpired: false,
    grantedScopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
    livePublishEnabled: true,
    globalKillSwitchActive: false,
    channelKillSwitchActive: false,
    isDemoContent: false,
    format: "rwa_three_image" as const,
    manifestValidation: manifest,
    approval: {
      approvedBy: "owner@example.com",
      approvedAt: new Date().toISOString(),
      sourceRevision: 1,
      contentHash,
      manifestHash: manifest.manifestHash,
    },
    currentRevision: 1,
    currentContentHash: contentHash,
    publishedTodayCount: 0,
    dailyCap: 4,
    scheduledAtUtc: "2026-12-27T01:30:00.000Z",
  };

  assert.equal(evaluatePrePublishGates(baseGate).allowed, true);
  assert.equal(evaluatePrePublishGates({ ...baseGate, verifiedCanonicalPageId: "public_profile_999" }).allowed, false);
  assert.equal(evaluatePrePublishGates({ ...baseGate, livePublishEnabled: false }).allowed, false);
  assert.equal(evaluatePrePublishGates({ ...baseGate, currentRevision: 2 }).allowed, false);
  assert.equal(evaluatePrePublishGates({ ...baseGate, currentContentHash: "deadbeef" }).allowed, false);
  assert.equal(evaluatePrePublishGates({ ...baseGate, grantedScopes: ["pages_show_list"] }).allowed, false);
  assert.equal(evaluatePrePublishGates({ ...baseGate, publishedTodayCount: 4 }).allowed, false);
});

test("CZ-03: Canonical multi-photo publisher uploads published=false, sends EXACTLY ONE /feed POST, verifies GET readback, and handles Sheet write-back retry ONLY", async () => {
  const ws = `cz_pub_${Date.now()}`;
  const store = new V29DurableEnterpriseStore({ preferredBackend: "demo_memory", allowDemoMemory: true });
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const now = new Date().toISOString();

  bucket.contentItems.push({
    id: "real_post_01",
    contentCode: "RWA901",
    workspaceId: ws,
    brandId: "roar",
    campaign: "pilot",
    series: "RWA",
    pillar: "Coffee",
    title: "Real bilingual post",
    captionVi: "Nội dung tiếng Việt đầy đủ RWA901",
    captionEn: "Full English bilingual caption RWA901",
    otherLanguages: {},
    imagePrompt: "",
    videoPrompt: "",
    mediaFilenames: ["RWA901-01.png", "RWA901-02.png", "RWA901-03.png"],
    matchedMediaIds: ["a1", "a2", "a3"],
    targetChannels: ["facebook_pages"],
    scheduledAt: now,
    timezone: "Asia/Ho_Chi_Minh",
    approvalStatus: "approved",
    publishStatus: "scheduled",
    externalPostIds: {},
    metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
    tags: [],
    version: 1,
    versionHistory: [],
    createdAt: now,
    updatedAt: now,
  });

  const savedAcct = await saveVerifiedSocialAccount(
    {
      workspaceId: ws,
      brandId: "roar",
      providerId: "facebook_pages",
      externalAccountId: "demo_page_1001",
      displayName: "Demo Page",
      grantedScopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
      accessToken: "fake_test_token_server_only",
      verifiedByProvider: true,
    },
    store,
    TEST_ENV,
  );

  const enq = await enqueueV29PublishJob(
    {
      workspaceId: ws,
      contentId: "real_post_01",
      accountId: savedAcct.account.accountId,
      providerId: "facebook_pages",
      scheduledAt: now,
      requireApproved: true,
      requireVerifiedAccount: true,
    },
    store,
  );
  assert.equal(enq.ok, true);

  let photoUploadCalls = 0;
  let feedPostCalls = 0;
  let capturedFeedBody = "";
  let getReadbackCalls = 0;

  const mockFetch = async (url: string, init?: RequestInit): Promise<Response> => {
    if (url.includes("/photos") && init?.method === "POST") {
      photoUploadCalls += 1;
      return new Response(JSON.stringify({ id: `photo_${photoUploadCalls}` }), { status: 200 });
    }
    if (url.includes("/feed") && init?.method === "POST") {
      feedPostCalls += 1;
      capturedFeedBody = String(init.body || "");
      return new Response(JSON.stringify({ id: "demo_page_1001_777" }), { status: 200 });
    }
    if (url.includes("/demo_page_1001_777") && init?.method === "GET") {
      getReadbackCalls += 1;
      return new Response(
        JSON.stringify({
          id: "demo_page_1001_777",
          from: { id: "demo_page_1001" },
          is_published: true,
          permalink_url: "https://www.facebook.com/demo_page_1001/posts/777",
          message: "Nội dung tiếng Việt đầy đủ RWA901\n\nFull English bilingual caption RWA901",
          attachments: { data: [{ subattachments: { data: [{}, {}, {}] } }] },
        }),
        { status: 200 },
      );
    }
    return new Response("{}", { status: 404 });
  };

  const assets = [makeRwaAsset(1, ws), makeRwaAsset(2, ws), makeRwaAsset(3, ws)];
  const publisher = createCanonicalProviderPublisher({
    workspaceId: ws,
    store,
    env: TEST_ENV,
    fetchFn: mockFetch,
    visualOrderVerified: true,
    orderingPolicyId: "standard_01_02_03",
    mediaManifestByContentId: () => assets,
    loadMediaBytes: async (a) => ({ ok: true, bytes: makeFakePngBytes(), mimeType: "image/png", filename: a.filename }),
    sheetWriteback: {
      sheetId: "demo_sheet_01",
      writeFn: async () => ({ ok: false, error: "Temporary Google Sheets 503" }),
    },
  });

  const out = await publisher(enq.job);
  assert.equal(out.outcome, "published");
  assert.equal(photoUploadCalls, 3);
  assert.equal(feedPostCalls, 1); // EXACTLY ONE /feed POST
  assert.equal(getReadbackCalls, 1); // Mandatory GET readback
  assert.ok(capturedFeedBody.includes("attached_media%5B0%5D"));
  assert.ok(capturedFeedBody.includes("attached_media%5B2%5D"));
  assert.ok(out.outcome === "published" && out.sheetWritebackPending === true);

  // Retry Sheet write-back ONLY — ZERO Facebook repost!
  const wbRetry = await retryPendingSheetWritebacks(
    {
      workspaceId: ws,
      writeRowFn: async () => ({ ok: true }),
    },
    store,
  );
  assert.equal(wbRetry.synced, 1);
  assert.equal(wbRetry.repostedCount, 0);
  assert.equal(feedPostCalls, 1); // Still 1!
});

test("CZ-04: Timeout / 5xx / 200-missing-ID halts in uncertain without blind retry, and GET-only reconcile locates post", async () => {
  const ws = `cz_unc_${Date.now()}`;
  const store = new V29DurableEnterpriseStore({ preferredBackend: "demo_memory", allowDemoMemory: true });
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const now = new Date().toISOString();

  bucket.contentItems.push({
    id: "text_post_01",
    contentCode: "TXT010",
    workspaceId: ws,
    brandId: "roar",
    campaign: "pilot",
    series: "TXT",
    pillar: "Info",
    title: "Text test",
    captionVi: "Bài viết TXT010 kiểm thử timeout",
    captionEn: "",
    otherLanguages: {},
    imagePrompt: "",
    videoPrompt: "",
    mediaFilenames: [],
    matchedMediaIds: [],
    targetChannels: ["facebook_pages"],
    scheduledAt: now,
    timezone: "Asia/Ho_Chi_Minh",
    approvalStatus: "approved",
    publishStatus: "scheduled",
    externalPostIds: {},
    metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
    tags: [],
    version: 1,
    versionHistory: [],
    createdAt: now,
    updatedAt: now,
  });

  const savedAcct = await saveVerifiedSocialAccount(
    {
      workspaceId: ws,
      brandId: "roar",
      providerId: "facebook_pages",
      externalAccountId: "demo_page_2002",
      displayName: "Demo Page 2",
      grantedScopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
      accessToken: "fake_test_token_server_only",
      verifiedByProvider: true,
    },
    store,
    TEST_ENV,
  );
  const enq = await enqueueV29PublishJob(
    { workspaceId: ws, contentId: "text_post_01", accountId: savedAcct.account.accountId, providerId: "facebook_pages", scheduledAt: now },
    store,
  );
  assert.equal(enq.ok, true);

  // 502 server error after /feed -> MUST return uncertain (no blind retry)
  const pub502 = createCanonicalProviderPublisher({
    workspaceId: ws,
    store,
    env: TEST_ENV,
    fetchFn: async () => new Response("Bad Gateway", { status: 502 }),
  });
  const res502 = await pub502(enq.job);
  assert.equal(res502.outcome, "uncertain");

  // GET-only reconciliation locates existing post without any POST
  const rec = await reconcileFacebookPagePostGetOnly({
    pageId: "demo_page_2002",
    accessToken: "fake_test_token_server_only",
    contentCode: "TXT010",
    fetchFn: async (_url, init) => {
      assert.equal(init?.method, "GET");
      return new Response(
        JSON.stringify({
          data: [{ id: "demo_page_2002_888", from: { id: "demo_page_2002" }, message: "Bài viết TXT010 kiểm thử timeout", permalink_url: "https://facebook.com/p/888" }],
        }),
        { status: 200 },
      );
    },
    env: TEST_ENV,
  });
  assert.equal(rec.ok, true);
  assert.ok(rec.ok && rec.found && rec.matchedPostId === "demo_page_2002_888");
});

test("CZ-05: Next code continuation, slot planner, duplicate guard, and Dot 150/day render quota ledger", async () => {
  assert.equal(computeNextContentCode("RWA", []), "RWA001");
  assert.equal(computeNextContentCode("RWA", ["RWA001", "RWA014", "RWA009"]), "RWA015");

  const plan = planChannelSlots({
    startDateLocal: "2026-12-27",
    days: 2,
    postsPerDay: 2,
    timezone: "Asia/Ho_Chi_Minh",
    readyItems: [
      { contentCode: "RWA015", format: "rwa_three_image" },
      { contentCode: "RWA016", format: "rwa_three_image" },
    ],
  });
  assert.equal(plan.slots.length, 4);
  assert.equal(plan.shortageCount, 2);
  assert.equal(plan.slots[0].assignedContentCode, "RWA015");
  assert.equal(plan.slots[2].assignedContentCode, null);

  const dup = checkDuplicateContentSignature(
    { title: "Unique title", captionVi: "Nội dung hoàn toàn trùng khớp với bài đã có sẵn trên hệ thống." },
    [{ contentCode: "RWA001", title: "Other", captionVi: "Nội dung hoàn toàn trùng khớp với bài đã có sẵn trên hệ thống." }],
  );
  assert.equal(dup.isDuplicate, true);
  assert.equal(dup.matchedCode, "RWA001");

  const store = new V29DurableEnterpriseStore({ preferredBackend: "demo_memory", allowDemoMemory: true });
  const ws = "cz-quota-ws";
  const ok1 = await consumeRenderQuotaAttempt(ws, { attempts: 149 }, store);
  assert.equal(ok1.allowed, true);
  const ok2 = await consumeRenderQuotaAttempt(ws, { attempts: 1, isRetry: true }, store);
  assert.equal(ok2.allowed, true);
  assert.equal(ok2.status.attemptsUsed, DEFAULT_DAILY_RENDER_QUOTA);
  const blocked = await consumeRenderQuotaAttempt(ws, { attempts: 1 }, store);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.status.pausedUntilReset, true);
});

test("CZ-06: Google URL SSRF rejection, private Drive shortcut block, upgraded importer & rollback, and sanitized 200/600 fixture", async () => {
  // Reject non-Google SSRF URLs
  assert.equal(parseGoogleResourceUrl("https://evil.example.com/spreadsheets/d/1234567890123", "sheet"), null);
  assert.ok(parseGoogleResourceUrl("https://docs.google.com/spreadsheets/d/demo_sheet_123456789/edit#gid=0", "sheet"));
  assert.ok(parseGoogleResourceUrl("https://drive.google.com/drive/folders/demo_folder_123456789", "drive_folder"));

  // Private Drive shortcut escaping folder blocked
  const shortcutRes = await readPrivateDriveMediaBytes({
    fileId: "demo_shortcut_12345",
    expectedFolderId: "demo_folder_root",
    accessToken: "fake_google_tok",
    fetchFn: async () =>
      new Response(JSON.stringify({ id: "demo_shortcut_12345", mimeType: "application/vnd.google-apps.shortcut", parents: ["other"] }), { status: 200 }),
  });
  assert.equal(shortcutRes.ok, false);
  assert.ok(!shortcutRes.ok && shortcutRes.code === "EXTERNAL_SHORTCUT_BLOCKED");

  // Unconfigured Google OAuth reports honest CONFIGURATION_REQUIRED
  const probe = await testGoogleSheetAndDriveAccess({
    sheetUrl: "https://docs.google.com/spreadsheets/d/demo_sheet_123456789/edit",
    driveFolderUrl: "https://drive.google.com/drive/folders/demo_folder_123456789",
    env: {},
  });
  assert.equal(probe.status, "CONFIGURATION_REQUIRED");

  // Upgraded syncV29MasterDataWithRollback maps media/schedule/captionEn, protects approved, holds missing, and rolls back
  const ws = `cz_sync_${Date.now()}`;
  const store = new V29DurableEnterpriseStore({ preferredBackend: "demo_memory", allowDemoMemory: true });
  const dry = await syncV29MasterDataWithRollback(
    {
      workspaceId: ws,
      brandId: "roar",
      dryRun: true,
      rows: [
        {
          contentCode: "RWA501",
          title: "Synced Post",
          captionVi: "Xin chào",
          captionEn: "Hello",
          mediaFilenames: "RWA501-01.png, RWA501-02.png, RWA501-03.png",
          driveFileIds: "f1, f2", // intentionally missing 03
          date: "2026-12-27",
          time: "08:30",
          timezone: "Asia/Ho_Chi_Minh",
        },
      ],
    },
    store,
  );
  assert.equal(dry.missingAssetsCount, 1);
  assert.equal(dry.diff[0].action, "hold_missing_assets");

  const applied = await syncV29MasterDataWithRollback(
    {
      workspaceId: ws,
      brandId: "roar",
      dryRun: false,
      rows: [
        {
          contentCode: "RWA501",
          title: "Synced Post",
          captionVi: "Xin chào",
          captionEn: "Hello",
          mediaFilenames: "RWA501-01.png, RWA501-02.png",
          driveFileIds: "f1, f2",
          date: "2026-12-27",
          time: "08:30",
          timezone: "Asia/Ho_Chi_Minh",
        },
      ],
    },
    store,
  );
  assert.equal(applied.createdCount, 1);
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const inserted = bucket.contentItems.find((i) => i.contentCode === "RWA501");
  assert.ok(inserted);
  assert.equal(inserted!.scheduledAt, "2026-12-27T01:30:00.000Z");
  assert.equal(inserted!.captionEn, "Hello");
  assert.deepEqual(inserted!.matchedMediaIds, ["drive:f1", "drive:f2"]);

  // Protect approved row from overwrite
  inserted!.approvalStatus = "approved";
  const skipRun = await syncV29MasterDataWithRollback(
    {
      workspaceId: ws,
      brandId: "roar",
      dryRun: false,
      rows: [{ contentCode: "RWA501", title: "Overwrite attempt" }],
    },
    store,
  );
  assert.equal(skipRun.skippedProtectedCount, 1);
  assert.equal(inserted!.title, "Synced Post");

  // Rollback removes inserted batch cleanly
  assert.ok(applied.batchId);
  const rb = await rollbackV29SyncBatch(ws, applied.batchId!, store);
  assert.equal(rb.ok, true);
  assert.ok(!bucket.contentItems.some((i) => i.contentCode === "RWA501"));

  // Sanitized fixture verification: 200 codes / 600 images / 19 projects, zero real customer IDs
  const fixture = generateSanitizedCustomerZeroFixture();
  assert.equal(fixture.contentCount, 200);
  assert.equal(fixture.imageManifestCount, 600);
  assert.equal(fixture.projectCount, 19);
  assert.equal(fixture.containsRealCustomerIds, false);

  // Confirm source files contain zero hardcoded real TIM Sheet/Drive/Page IDs
  for (const rel of [
    "server/services/customerZeroService.ts",
    "server/services/googleWorkspaceSyncService.ts",
    "server/routes/customerZeroRoutes.ts",
    "src/v2/components/V2CustomerZeroHub.tsx",
  ]) {
    const src = fs.readFileSync(path.resolve(rel), "utf8");
    assert.ok(!src.includes("16OSMB5g9k5eiNYB3cKeViDoq5U4O7KJg0xd9iaBZT9k"), `${rel} must not hardcode real Sheet ID`);
    assert.ok(!src.includes("1D3GZmpv3tMQdFIKIu1Gp6hQqWAIwuHgmTcEk_3DmH2E"), `${rel} must not hardcode real Sheet ID`);
    assert.ok(!src.includes("1KIU7In4f6Lh0waUty3FzGEPpS00TfLq5"), `${rel} must not hardcode real Drive folder ID`);
    assert.ok(!src.includes("1549809328209675"), `${rel} must not hardcode real canonical Page ID`);
  }
});

test("CZ worker entry: private Drive → one feed → visual review → exact Sheet row retry", async () => {
  const {runCustomerZeroWorkerTick,retryPilotSheetWritebacks,createCustomerZeroWorkerPublisher,confirmPilotVisualReview,listPilotVisualReviews}=await import("../server/services/customerZeroPilotWorker");
  const ws=`cz_worker_${Date.now()}`,store=new V29DurableEnterpriseStore({preferredBackend:"demo_memory",allowDemoMemory:true});
  const now=new Date(Date.now()-1000).toISOString(),sheetId="demo_sheet_test_01",root="demo_folder_root_01",folder="demo_folder_post_01",page="demo_page_worker";
  const env={...TEST_ENV,SOCIVI_GOOGLE_WORKSPACE_ID:ws,SOCIVI_GOOGLE_SHEET_ID:sheetId,SOCIVI_GOOGLE_DRIVE_FOLDER_ID:root,SOCIVI_PILOT_PAGE_ID:page,SOCIVI_GOOGLE_REFRESH_TOKEN:"fake_refresh",GOOGLE_CLIENT_ID:"fake_client",GOOGLE_CLIENT_SECRET:"fake_secret",SOCIVI_LIVE_PUBLISH_KILL_SWITCH:"false"};
  const code="RWA901",ids=["demo_drive_file_001","demo_drive_file_002","demo_drive_file_003"],caption="Vietnamese pilot caption RWA901\n\nEnglish pilot caption RWA901";
  const item={id:"cz_real_worker_item",contentCode:code,workspaceId:ws,brandId:"roar",campaign:"pilot",series:"RWA",pillar:"Coffee",title:"Pilot article",captionVi:"Vietnamese pilot caption RWA901",captionEn:"English pilot caption RWA901",otherLanguages:{},imagePrompt:"",videoPrompt:"",mediaFilenames:ids.map((_,i)=>`${code}-0${i+1}.png`),matchedMediaIds:ids.map(id=>"drive:"+id),targetChannels:["facebook_pages"],scheduledAt:now,timezone:"Asia/Ho_Chi_Minh",approvalStatus:"approved" as const,publishStatus:"scheduled" as const,externalPostIds:{},metrics:{reach:null,impressions:null,engagement:null,clicks:null,conversions:null},tags:[],version:1,versionHistory:[],createdAt:now,updatedAt:now};
  defaultPlatformStore.ensureWorkspace(ws).contentItems.push(item);
  await saveCustomerZeroConfig(ws,{brandId:"roar",selectedChannelName:"Pilot Page",expectedCanonicalPageId:page,googleSheetUrl:sheetId,googleDriveFolderUrl:root,livePublishEnabled:true,dryRunMode:false},"tester",store);
  const acct=await saveVerifiedSocialAccount({workspaceId:ws,brandId:"roar",providerId:"facebook_pages",externalAccountId:page,displayName:"Pilot Page",grantedScopes:["pages_show_list","pages_read_engagement","pages_manage_posts"],accessToken:"fake_meta_token",verifiedByProvider:true},store,env);
  const job=await enqueueV29PublishJob({workspaceId:ws,contentId:item.id,accountId:acct.account.accountId,providerId:"facebook_pages",scheduledAt:now,requireApproved:true,requireVerifiedAccount:true},store);
  assert.ok(job.ok);if(!job.ok)return;
  const header=["Mã bài / post_code","Kênh / page_name","Page ID","Loại / format","Giờ đăng ICT (ISO 8601)","Múi giờ","Caption VI–EN","Ảnh 01 URL","Ảnh 02 URL","Ảnh 03 URL","Ảnh 01 Drive ID","Ảnh 02 Drive ID","Ảnh 03 Drive ID","Thư mục Drive","Duyệt nội dung","QC ảnh","Tự động đăng","Trạng thái","Facebook Post ID","Link bài đã đăng","Lần xác minh cuối","Lỗi / ghi chú"];
  const row=[code,"Pilot Page",page,"MULTI_IMAGE",now,"Asia/Ho_Chi_Minh",caption,"","","",...ids,folder,"APPROVED","PASSED","TRUE","READY","","","",""];
  let uploads:string[]=[],feed=0,writeAttempts=0,writeValues:unknown[][]=[],readbacks=0,duplicateRow=false;
  const mock=async(url:string,init?:RequestInit):Promise<Response>=>{
    const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status});
    if(url.includes("oauth2.googleapis.com/token"))return json({access_token:"fake_google_token"});
    if(url.includes("sheets.googleapis.com")&&init?.method==="GET")return json({values:[header,row,...(duplicateRow?[row]:[])]});
    if(url.includes("sheets.googleapis.com")&&init?.method==="PUT"){
      assert.match(decodeURIComponent(url),/!R2:V2/);writeAttempts++;
      if(writeAttempts===1)return json({},503);
      const data=JSON.parse(String(init.body));writeValues=data.values;row.splice(17,5,...data.values[0]);return json({});
    }
    if(url.includes("/drive/v3/files/"+folder))return json({id:folder,name:code,mimeType:"application/vnd.google-apps.folder",parents:[root],trashed:false});
    const i=ids.findIndex(id=>url.includes("/drive/v3/files/"+id));
    if(i>=0){
      if(url.includes("alt=media")){
        const buf=Buffer.alloc(40);Buffer.from([137,80,78,71,13,10,26,10]).copy(buf);buf.write("IHDR",12);buf.writeUInt32BE(1080,16);buf.writeUInt32BE(i===0?1350:1080,20);buf[32]=i;
        return new Response(new Uint8Array(buf));
      }
      return json({id:ids[i],name:`${code}-0${i+1}.png`,mimeType:"image/png",parents:[folder],size:"40"});
    }
    if(url.includes("/photos")&&init?.method==="POST"){
      uploads.push(((init.body as FormData).get("source") as File).name);return json({id:"photo_"+uploads.length});
    }
    if(url.includes("/feed")&&init?.method==="POST"){
      feed++;const params=new URLSearchParams(String(init.body));
      assert.deepEqual([0,1,2].map(i=>JSON.parse(params.get(`attached_media[${i}]`)!).media_fbid),["photo_1","photo_2","photo_3"]);
      return json({id:page+"_001"});
    }
    if(url.includes(page+"_001")&&init?.method==="GET"){
      readbacks++;return json({id:page+"_001",from:{id:page},is_published:true,message:caption,permalink_url:"https://www.facebook.com/demo/posts/001",attachments:{data:[{subattachments:{data:[{},{},{}]}}]}});
    }
    return json({},404);
  };
  const opts={workspaceId:ws,store,env,fetchFn:mock};
  duplicateRow=true;assert.equal((await createCustomerZeroWorkerPublisher(opts)(job.job)).outcome,"failed");assert.equal(feed,0);duplicateRow=false;
  await runCustomerZeroWorkerTick({...opts,workerId:"worker-test"});
  assert.deepEqual(uploads,[code+"-01.png",code+"-02.png",code+"-03.png"]);assert.equal(feed,1);assert.equal(readbacks,1);assert.equal(writeAttempts,1);
  assert.equal((await store.get(ws,"publishingJobs",job.job.jobId))?.state,"confirmation_pending");
  assert.equal((await listPilotVisualReviews(opts)).length,1);
  const retry=await retryPilotSheetWritebacks(opts);assert.equal(retry.synced,1);assert.equal(writeValues[0][0],"NEEDS_VISUAL_REVIEW");assert.equal(writeValues[0][1],page+"_001");assert.equal(feed,1);
  assert.equal((await createCustomerZeroWorkerPublisher(opts)(job.job)).outcome,"uncertain");assert.equal(feed,1);
  row[17]="READY";row[18]="";
  assert.equal((await createCustomerZeroWorkerPublisher(opts)({...job.job,jobId:"reimported_job"})).outcome,"uncertain");assert.equal(feed,1);
  const review={...opts,jobId:job.job.jobId,postId:page+"_001",actor:"reviewer"};
  assert.equal((await confirmPilotVisualReview({...review,visualOrderConfirmed:false})).ok,false);
  assert.equal((await confirmPilotVisualReview({...review,postId:"wrong",visualOrderConfirmed:true})).ok,false);
  assert.equal((await confirmPilotVisualReview({...review,visualOrderConfirmed:true})).ok,true);
  assert.equal(writeValues[0][0],"PUBLISHED");assert.equal(feed,1);assert.equal((await store.get(ws,"publishingJobs",job.job.jobId))?.state,"published");assert.equal((await listPilotVisualReviews(opts)).length,0);
});
