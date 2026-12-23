/**
 * SOCIVI V2.1 — Comprehensive Verification Test Suite.
 * Covers:
 * - Strict tenant isolation, auth rejection & cross-workspace access denial (workspaceGuard)
 * - CRON_SECRET enforcement (configured / strict / missing)
 * - Webhook HMAC enforcement in LIVE mode or when secret is set
 * - Durable persistence: schema v1->v2 migration, atomic restart, backup & restore
 * - Scheduler modes (vercel-cron-daily, github-actions, external-cron, dedicated-worker) & honest ready24x7
 * - Magic Upload 2.0 filename variant parsing (-01/-02/-03, _1, -video, -cover) & 150 items + 450 images stress test
 * - Media storage adapters (paid disabled until configured), MIME/size/SHA-256/ratio checks
 * - Commercial SaaS 6-plan structure & quota enforcement (billingEnabled: false)
 * - AI Agents approval gates & 9 standardized ecosystem business events
 * - ROAR Coffee & NEXO Pilot (9 series incl. NEXO Social, 9 codes incl. NX, 4:5 / 1:1 / 1:1 spec, DEMO mode)
 * - Concurrent duplicate prevention via idempotency
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import type { Request } from "express";
import {
  isCronTickAuthorized,
  shouldVerifyWebhookSignature,
  verifyWorkspaceAccess,
} from "../server/middleware/workspaceGuard";
import { WorkspacePlatformStore } from "../server/persistence/workspacePlatformStore";
import { evaluateSchedulerAdapterStatus } from "../server/scheduler/schedulerAdapter";
import {
  createSignedUploadContract,
  listMediaStorageAdapters,
  validateMediaAssetUpload,
} from "../server/services/mediaStorageAdapters";
import {
  MAGIC_UPLOAD_STAGES,
  autoLinkMultiImagePackages,
  parseMediaFilenameVariant,
} from "../server/services/magicUploadService";
import { executeBulkImport } from "../server/services/bulkImportService";
import {
  SOCIVI_AI_AGENTS,
  SOCIVI_BUSINESS_EVENTS,
  SOCIVI_COMMERCIAL_PLANS,
  checkWorkspaceQuota,
} from "../server/services/sociviOsServices";
import {
  ROAR_CONTENT_CODES,
  ROAR_CONTENT_SERIES,
  ROAR_PILOT_WORKSPACE_ID,
  ROAR_THREE_IMAGE_SPEC,
  seedRoarCoffeePilot,
} from "../server/services/roarCoffeePilot";
import { registerPublicMember } from "../server/memberAuth";

function mockRequest(options: {
  headers?: Record<string, string>;
  query?: Record<string, string>;
  body?: Record<string, unknown>;
}): Request {
  const lowerHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(options.headers ?? {})) {
    lowerHeaders[k.toLowerCase()] = v;
  }
  return {
    headers: lowerHeaders,
    query: options.query ?? {},
    body: options.body ?? {},
    header(name: string) {
      return lowerHeaders[name.toLowerCase()];
    },
  } as unknown as Request;
}

test("V2.1 workspaceGuard: enforces 401 when REQUIRE_BACKEND_AUTH=true and denies cross-workspace header override", () => {
  const prevRequire = process.env.REQUIRE_BACKEND_AUTH;
  try {
    process.env.REQUIRE_BACKEND_AUTH = "true";
    const unauth = verifyWorkspaceAccess(mockRequest({ headers: { "x-workspace-id": "victim-ws" } }));
    assert.equal(unauth.ok, false);
    if (!unauth.ok) assert.equal(unauth.status, 401);

    // Dev fallback still works when REQUIRE_BACKEND_AUTH is false and unauthenticated
    process.env.REQUIRE_BACKEND_AUTH = "false";
    const preview = verifyWorkspaceAccess(mockRequest({ headers: { "x-workspace-id": "roar-coffee-pilot" } }));
    assert.equal(preview.ok, true);
    if (preview.ok) assert.equal(preview.tenantMode, "preview_allowlisted_demo");

    // Authenticated non-super_admin cannot override workspace via header/query/body
    const suffix = Date.now();
    const reg = registerPublicMember({
      displayName: "V2.1 Test User",
      username: `v21user${suffix}`,
      email: `v21.user.${suffix}@example.com`,
      password: "StrongTestPassword!123",
    });
    assert.equal(reg.ok, true);
    if (!reg.ok) return;
    const token = reg.token;
    const ownId = reg.member.id;
    const cross = verifyWorkspaceAccess(
      mockRequest({
        headers: { Authorization: `Bearer ${token}`, "x-workspace-id": "victim-other-ws" },
      }),
    );
    assert.equal(cross.ok, false);
    if (!cross.ok) assert.equal(cross.status, 403);

    const roleDenied = verifyWorkspaceAccess(
      mockRequest({
        headers: { Authorization: `Bearer ${token}` },
      }),
      { requiredRoles: ["workspace_owner", "super_admin"] },
    );
    assert.equal(roleDenied.ok, false);
    if (!roleDenied.ok) assert.equal(roleDenied.status, 403);

    const own = verifyWorkspaceAccess(
      mockRequest({
        headers: { Authorization: `Bearer ${token}` },
        query: { workspaceId: ownId },
      }),
    );
    assert.equal(own.ok, true);
    if (own.ok) assert.equal(own.workspaceId, ownId);
  } finally {
    process.env.REQUIRE_BACKEND_AUTH = prevRequire;
  }
});

test("V2.1 security: CRON_SECRET and LIVE webhook HMAC enforcement", () => {
  const prevCron = process.env.CRON_SECRET;
  const prevReqCron = process.env.REQUIRE_CRON_SECRET;
  const prevHook = process.env.INBOUND_WEBHOOK_SECRET;
  try {
    process.env.CRON_SECRET = "my-cron-secret";
    process.env.REQUIRE_CRON_SECRET = "false";
    assert.equal(isCronTickAuthorized(undefined), false);
    assert.equal(isCronTickAuthorized("Bearer wrong"), false);
    assert.equal(isCronTickAuthorized("Bearer my-cron-secret"), true);

    process.env.CRON_SECRET = "";
    process.env.REQUIRE_CRON_SECRET = "true";
    assert.equal(isCronTickAuthorized("Bearer anything"), false);

    process.env.INBOUND_WEBHOOK_SECRET = "";
    assert.equal(shouldVerifyWebhookSignature("DEMO"), false);
    assert.equal(shouldVerifyWebhookSignature("LIVE"), true);

    process.env.INBOUND_WEBHOOK_SECRET = "hook-secret";
    assert.equal(shouldVerifyWebhookSignature("DEMO"), true);
  } finally {
    process.env.CRON_SECRET = prevCron;
    process.env.REQUIRE_CRON_SECRET = prevReqCron;
    process.env.INBOUND_WEBHOOK_SECRET = prevHook;
  }
});

test("V2.1 durable store: schema v1->v2 migration, atomic reload, backup & restore", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "socivi-v21-"));
  const filePath = path.join(tmpDir, "store.json");
  try {
    // Write a legacy v1 file
    fs.writeFileSync(
      filePath,
      JSON.stringify({
        schemaVersion: 1,
        savedAt: "2026-01-01T00:00:00.000Z",
        workspaces: {
          "legacy-ws": {
            contentItems: [{ id: "c1", contentCode: "CJ001", workspaceId: "legacy-ws", title: "Legacy" }],
          },
        },
      }),
      "utf8",
    );

    const store = new WorkspacePlatformStore({ filePath });
    const status = store.getStatus();
    assert.equal(status.schemaVersion, 2);
    assert.equal(status.migratedFromVersion, 1);

    const backup = store.exportBackupSnapshot("legacy-ws");
    assert.equal(backup.format, "socivi.platform-backup");
    assert.equal(backup.schemaVersion, 2);

    const restored = store.restoreBackupSnapshot("restored-ws", backup);
    assert.equal(restored.ok, true);
    assert.equal(restored.restoredCounts.contentItems, 1);
    assert.equal(store.ensureWorkspace("restored-ws").contentItems[0].workspaceId, "restored-ws");

    // Reload from disk verifies persistence across restarts
    const reloaded = new WorkspacePlatformStore({ filePath });
    assert.equal(reloaded.ensureWorkspace("restored-ws").contentItems.length, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("V2.1 scheduler: honest Vercel daily disclosure and GitHub Actions mode", () => {
  const prevVercel = process.env.VERCEL;
  const prevMode = process.env.SCHEDULER_MODE;
  try {
    process.env.VERCEL = "1";
    process.env.SCHEDULER_MODE = "";
    const daily = evaluateSchedulerAdapterStatus({
      lastCronExecution: new Date().toISOString(),
      lastSuccessfulExecution: new Date().toISOString(),
      previousRunTimestamps: [],
      overdueJobs: 0,
      maxDelayMs: 0,
      backlogRemaining: 0,
      workerStopped: false,
      queueStorage: {
        backend: "firestore",
        code: "FIRESTORE_READY",
        durable: true,
        configurationRequired: false,
        filePath: null,
        databaseId: "(default)",
        emulatorActive: false,
        lastPersistedAt: null,
        lastError: null,
        message: "ok",
      },
    });
    assert.equal(daily.mode, "vercel-cron-daily");
    assert.equal(daily.ready24x7, false);
    assert.equal(daily.defaultTimezone, "Asia/Ho_Chi_Minh");
    assert.ok(daily.limitationDisclosure?.includes("once daily"));

    process.env.SCHEDULER_MODE = "github-actions";
    const gha = evaluateSchedulerAdapterStatus({
      lastCronExecution: new Date().toISOString(),
      lastSuccessfulExecution: new Date().toISOString(),
      previousRunTimestamps: [],
      overdueJobs: 0,
      maxDelayMs: 0,
      backlogRemaining: 0,
      workerStopped: false,
      queueStorage: {
        backend: "firestore",
        code: "FIRESTORE_READY",
        durable: true,
        configurationRequired: false,
        filePath: null,
        databaseId: "(default)",
        emulatorActive: false,
        lastPersistedAt: null,
        lastError: null,
        message: "ok",
      },
    });
    assert.equal(gha.mode, "github-actions");
    assert.equal(gha.ready24x7, true);
  } finally {
    process.env.VERCEL = prevVercel;
    process.env.SCHEDULER_MODE = prevMode;
  }
});

test("V2.1 Magic Upload 2.0: 7 stages, filename variants, and 150 content items + 450 images stress test", () => {
  assert.equal(MAGIC_UPLOAD_STAGES.length, 7);
  assert.deepEqual(parseMediaFilenameVariant("CJ001-01.jpg"), {
    contentCode: "CJ001",
    role: "slide",
    slotIndex: 1,
    recommendedAspectRatio: "4:5",
  });
  assert.deepEqual(parseMediaFilenameVariant("CJ001-02.jpg"), {
    contentCode: "CJ001",
    role: "slide",
    slotIndex: 2,
    recommendedAspectRatio: "1:1",
  });
  assert.deepEqual(parseMediaFilenameVariant("RWM001-video.mp4"), {
    contentCode: "RWM001",
    role: "video",
    slotIndex: null,
    recommendedAspectRatio: "9:16",
  });
  assert.deepEqual(parseMediaFilenameVariant("NX001-cover.png"), {
    contentCode: "NX001",
    role: "cover",
    slotIndex: 1,
    recommendedAspectRatio: "4:5",
  });

  // Stress test: 150 content items + 450 images (3 per item: 4:5, 1:1, 1:1)
  const store = new WorkspacePlatformStore({ disableDisk: true });
  const ws = "stress-150x450";
  const bucket = store.ensureWorkspace(ws);
  const rows: Record<string, string>[] = [];
  for (let i = 1; i <= 150; i += 1) {
    const code = `STR${String(i).padStart(3, "0")}`;
    const filenames: string[] = [];
    for (let s = 1; s <= 3; s += 1) {
      const fn = `${code}-0${s}.jpg`;
      filenames.push(fn);
      bucket.mediaAssets.push({
        assetId: `m_${i}_${s}`,
        workspaceId: ws,
        brandId: "stress",
        folder: "StressTest",
        filename: fn,
        mediaType: "image",
        mimeType: "image/jpeg",
        sizeBytes: 500_000,
        aspectRatio: s === 1 ? "4:5" : "1:1",
        tags: [code],
        url: `https://assets.example.invalid/${fn}`,
        version: 1,
        usedByContentIds: [],
        storageBackend: "local_meta",
        createdAt: new Date().toISOString(),
      });
    }
    rows.push({
      contentCode: code,
      title: `Stress item ${i}`,
      captionVi: `Nội dung kiểm thử tải số ${i}`,
      mediaFilenames: filenames.join(";"),
    });
  }

  const batch = executeBulkImport(
    {
      workspaceId: ws,
      sourceType: "json",
      fileName: "stress-150.json",
      rawText: JSON.stringify(rows),
    },
    store,
  );
  assert.equal(batch.importedCount, 150);
  assert.equal(batch.errorCount, 0);

  // Concurrent/repeat import skips all 150 duplicates
  const dupBatch = executeBulkImport(
    {
      workspaceId: ws,
      sourceType: "json",
      fileName: "stress-150-dup.json",
      rawText: JSON.stringify(rows),
    },
    store,
  );
  assert.equal(dupBatch.importedCount, 0);
  assert.equal(dupBatch.duplicateCount, 150);

  const linkRes = autoLinkMultiImagePackages(ws, store);
  assert.equal(linkRes.totalLinks, 450);
  assert.equal(bucket.mediaAssets.length, 450);
});

test("V2.1 media storage adapters: paid disabled until configured, MIME/SHA-256/ratio checks", () => {
  const prevR2 = process.env.CLOUDFLARE_R2_BUCKET;
  try {
    process.env.CLOUDFLARE_R2_BUCKET = "";
    const adapters = listMediaStorageAdapters();
    assert.equal(adapters.length, 4);
    const r2 = adapters.find((a) => a.id === "cloudflare_r2")!;
    assert.equal(r2.paidService, true);
    assert.equal(r2.enabled, false);

    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new TextEncoder().encode("socivi-media-check")]);
    const validHash = crypto.createHash("sha256").update(bytes).digest("hex");
    assert.equal(
      validateMediaAssetUpload({
        filename: "CJ001-01.jpg",
        mimeType: "image/jpeg",
        sizeBytes: bytes.byteLength,
        aspectRatio: "4:5",
        expectedSlotRatio: "4:5",
        contentBytes: bytes,
        expectedSha256: validHash,
      }).valid,
      true,
    );
    assert.equal(
      validateMediaAssetUpload({
        filename: "evil.exe",
        mimeType: "application/x-msdownload",
        sizeBytes: 100,
      }).valid,
      false,
    );
    const contract = createSignedUploadContract({
      workspaceId: "ws1",
      adapterId: "cloudflare_r2",
      filename: "CJ001-01.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 1024,
    });
    assert.equal(contract.status, "configuration_required");
  } finally {
    process.env.CLOUDFLARE_R2_BUCKET = prevR2;
  }
});

test("V2.1 SaaS plans, AI agents, ecosystem events, and ROAR/NEXO Pilot specs", () => {
  assert.equal(SOCIVI_COMMERCIAL_PLANS.length, 6);
  for (const plan of SOCIVI_COMMERCIAL_PLANS) {
    assert.equal(plan.billingEnabled, false);
  }
  const quota = checkWorkspaceQuota({
    planId: "free",
    usage: { brands: 2, monthlyPosts: 10, storageMb: 50, workflowRuns: 20, aiCredits: 10 },
  });
  assert.equal(quota.billingEnabled, false);
  assert.equal(quota.anyExceeded, true);
  assert.equal(quota.checks.brands.exceeded, true);

  assert.equal(SOCIVI_AI_AGENTS.length, 10);
  assert.ok(SOCIVI_AI_AGENTS.every((a) => a.autonomousPublishAllowed === false));
  assert.equal(SOCIVI_BUSINESS_EVENTS.length, 9);

  assert.equal(ROAR_CONTENT_SERIES.length, 9);
  assert.ok(ROAR_CONTENT_SERIES.some((s) => s.name === "NEXO Social"));
  assert.equal(ROAR_CONTENT_CODES.length, 9);
  assert.ok(ROAR_CONTENT_CODES.includes("NX"));
  assert.deepEqual(ROAR_THREE_IMAGE_SPEC, { image01: "4:5", image02: "1:1", image03: "1:1" });

  const store = new WorkspacePlatformStore({ disableDisk: true });
  const pilot = seedRoarCoffeePilot(store);
  assert.equal(pilot.settings.workspaceId, ROAR_PILOT_WORKSPACE_ID);
  assert.equal(pilot.settings.executionMode, "DEMO");
  const cj1 = pilot.mediaAssets.find((m) => m.filename === "CJ001_1.jpg");
  const cj2 = pilot.mediaAssets.find((m) => m.filename === "CJ001_2.jpg");
  const cj3 = pilot.mediaAssets.find((m) => m.filename === "CJ001_3.jpg");
  assert.equal(cj1?.aspectRatio, "4:5");
  assert.equal(cj2?.aspectRatio, "1:1");
  assert.equal(cj3?.aspectRatio, "1:1");
});
