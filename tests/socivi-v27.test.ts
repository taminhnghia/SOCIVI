/**
 * SOCIVI V2.7.0-rc.1 — Live Operations & Product Experience Automated Test Suite (MP71–MP83).
 */
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import { sociviV27Router } from "../server/routes/sociviV27Routes";
import {
  buildAiContentFactoryDraft,
  cancelScheduledContentItem,
  duplicateStudioPost,
  getCiCdAlignmentStatus,
  getEcosystemPilotsV27,
  getFirebaseReadiness,
  getSmartCalendarSnapshot,
  getSocialProviderStatusMatrix,
  getVercelDeploymentReadiness,
  getWorkflowStudio20Meta,
  NEXO_ECOSYSTEM_14_BRAND_IDS,
  previewContentMasterSync,
  rescheduleContentItem,
  saveStudioDraft,
  validateMediaUploadSpec,
} from "../server/services/sociviV27Service";
import { defaultPlatformStore } from "../server/persistence/workspacePlatformStore";

const TEST_WS = "socivi-v27-test-ws";

test("MP71: CI/CD and Bun lockfileVersion 2 alignment is enforced", () => {
  const status = getCiCdAlignmentStatus();
  assert.equal(status.bunVersionFile, "1.4.5");
  assert.equal(status.nodeVersionFile, "22");
  assert.equal(status.lockfileVersion, 2);
  assert.equal(status.allCiBunAligned, true);
  assert.equal(status.frozenLockfileEnforced, true);
  assert.equal(status.firebaseToolsPinned, true);
  assert.equal(status.deployGateEnforced, true);
  assert.equal(status.schedulerConcurrencySafe, true);
  assert.equal(status.unknownLockfileVersionResolved, true);
});

test("MP72 & MP73: Vercel deployment and Firebase index readiness checks", () => {
  const vercel = getVercelDeploymentReadiness({});
  assert.equal(vercel.apiRewritePresent, true);
  assert.equal(vercel.spaFallbackPresent, true);
  assert.equal(vercel.cronConfigured, true);
  assert.equal(vercel.deployHookConfigured, false);

  const firebase = getFirebaseReadiness(TEST_WS, {});
  assert.equal(firebase.filesPresent.firebaseJson, true);
  assert.equal(firebase.filesPresent.firestoreRules, true);
  assert.equal(firebase.filesPresent.firestoreIndexes, true);
  assert.equal(firebase.liveModeAllowed, false);
});

test("MP74: Social provider matrix uses 6 honest states with zero fake connections", () => {
  const matrix = getSocialProviderStatusMatrix({});
  assert.deepEqual(matrix.allowedStates, [
    "CONNECTED",
    "CONFIGURATION_REQUIRED",
    "TOKEN_EXPIRED",
    "PERMISSION_REQUIRED",
    "MANUAL_ONLY",
    "UNSUPPORTED",
  ]);
  assert.equal(matrix.connectedCount, 0);
  assert.ok(matrix.providers.length >= 7);
  for (const p of matrix.providers) {
    assert.equal(p.simulatedConnection, false);
    assert.equal(p.status, "CONFIGURATION_REQUIRED");
  }
});

test("MP76: Media upload validator enforces MIME, path traversal, and standard aspect ratios", () => {
  const badPath = validateMediaUploadSpec({
    workspaceId: TEST_WS,
    filename: "../../etc/passwd",
    mimeType: "image/png",
    sizeBytes: 1024,
  });
  assert.equal(badPath.valid, false);

  const badMime = validateMediaUploadSpec({
    workspaceId: TEST_WS,
    filename: "payload.exe",
    mimeType: "application/x-msdownload",
    sizeBytes: 1024,
  });
  assert.equal(badMime.valid, false);

  const good = validateMediaUploadSpec({
    workspaceId: TEST_WS,
    filename: "roar-cj001-cover.jpg",
    mimeType: "image/jpeg",
    sizeBytes: 512_000,
    aspectRatio: "4:5",
  });
  assert.equal(good.valid, true);
  assert.equal(good.warnings.length, 0);
  assert.deepEqual(good.supportedRatios, ["1:1", "4:5", "9:16", "16:9"]);
});

test("MP77 & MP78: Content Master preview protects approved items; studio drafts & duplicates safely", () => {
  const bucket = defaultPlatformStore.ensureWorkspace(TEST_WS);
  bucket.contentItems = [];

  const draft = saveStudioDraft({
    workspaceId: TEST_WS,
    contentCode: "V27-APP-01",
    title: "Approved Anchor Post",
    captionVi: "Nội dung đã duyệt không được ghi đè",
    targetChannels: ["facebook_pages"],
  });
  draft.approvalStatus = "approved";

  const copy = duplicateStudioPost(TEST_WS, draft.id);
  assert.ok(copy);
  assert.equal(copy.approvalStatus, "draft");
  assert.equal(copy.publishStatus, "unscheduled");

  const preview = previewContentMasterSync(TEST_WS, [
    { contentCode: "V27-APP-01", title: "Attempted Overwrite" },
    { contentCode: "V27-NEW-99", title: "Brand New Item" },
    { contentCode: "", title: "" },
  ]);
  assert.equal(preview.dryRun, true);
  assert.equal(preview.canonicalFields.length, 15);
  assert.equal(preview.protectedApprovedCount, 1);
  assert.equal(preview.newCount, 1);
  assert.equal(preview.invalidCount, 1);
});

test("MP75 & MP79: Smart calendar detects conflicts and supports reschedule + cancel", () => {
  const slotIso = "2027-01-10T09:15:00.000Z";
  const a = saveStudioDraft({
    workspaceId: TEST_WS,
    contentCode: "CAL-A",
    title: "Calendar A",
    captionVi: "A",
    targetChannels: ["facebook_pages"],
    scheduledAt: slotIso,
  });
  const b = saveStudioDraft({
    workspaceId: TEST_WS,
    contentCode: "CAL-B",
    title: "Calendar B",
    captionVi: "B",
    targetChannels: ["facebook_pages"],
    scheduledAt: "2027-01-10T09:45:00.000Z",
  });

  const snap1 = getSmartCalendarSnapshot(TEST_WS, { channel: "facebook_pages", days: 14 });
  assert.ok(snap1.conflicts.length >= 1);

  const moved = rescheduleContentItem({
    workspaceId: TEST_WS,
    contentId: b.id,
    scheduledAt: "2027-01-11T10:00:00.000Z",
    timezone: "Asia/Ho_Chi_Minh",
  });
  assert.equal(moved.ok, true);

  const cancelled = cancelScheduledContentItem({ workspaceId: TEST_WS, contentId: a.id });
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.item.scheduledAt, null);
  assert.equal(cancelled.item.publishStatus, "unscheduled");
});

test("MP80 & MP81: Workflow Studio 2.0 metadata and draft-only AI Content Factory", () => {
  const meta = getWorkflowStudio20Meta();
  assert.deepEqual(meta.modes, ["simple", "template", "advanced"]);
  assert.equal(meta.nodes.length, 13);
  assert.equal(meta.requiresApprovalBeforeAiPublish, true);
  assert.equal(meta.duplicateEngineCreated, false);

  const aiDraft = buildAiContentFactoryDraft(TEST_WS, { topic: "Specialty pour-over guide" }, {});
  assert.equal(aiDraft.status, "draft");
  assert.equal(aiDraft.requiresHumanApproval, true);
  assert.equal(aiDraft.externalAiCalled, false);
  assert.equal(aiDraft.providerConfigured, false);
  assert.equal(aiDraft.budgetControl.billingEnabled, false);
});

test("MP82 & MP83: ROAR Coffee (RCF = ROAR Coffee Fast) and all 14 NEXO ecosystem brands", () => {
  const pilots = getEcosystemPilotsV27();
  const codes = pilots.roar.series.map((s) => s.code);
  assert.deepEqual(codes, ["CJ", "RWM", "RCF", "J", "NP"]);
  const rcf = pilots.roar.series.find((s) => s.code === "RCF");
  assert.equal(rcf?.name, "ROAR Coffee Fast");
  assert.equal(rcf?.cadence, "configurable");
  assert.equal(pilots.roar.officialScheduleLoaded, false);

  assert.equal(pilots.nexoEcosystem.totalBrands, 14);
  assert.equal(pilots.nexoEcosystem.brands.length, NEXO_ECOSYSTEM_14_BRAND_IDS.length);
  assert.equal(pilots.nexoEcosystem.autoCreatedLiveAccounts, false);
});

test("HTTP integration: /api/socivi/v27 endpoints enforce workspace isolation & return valid responses on port 3094", async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/socivi/v27", sociviV27Router);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(3094, resolve));

  try {
    const blocked = await fetch("http://127.0.0.1:3094/api/socivi/v27/readiness", {
      headers: { "x-workspace-id": TEST_WS, "Content-Type": "application/json" },
    });
    assert.equal(blocked.status, 403);

    const headers = { "x-workspace-id": "demo", "Content-Type": "application/json" };

    const readiness = await fetch("http://127.0.0.1:3094/api/socivi/v27/readiness", { headers });
    assert.equal(readiness.status, 200);
    const rJson = (await readiness.json()) as { billingEnabled: boolean; ci: { bunVersionFile: string } };
    assert.equal(rJson.billingEnabled, false);
    assert.equal(rJson.ci.bunVersionFile, "1.4.5");

    const matrix = await fetch("http://127.0.0.1:3094/api/socivi/v27/connections/matrix", { headers });
    assert.equal(matrix.status, 200);

    const pilots = await fetch("http://127.0.0.1:3094/api/socivi/v27/pilots", { headers });
    assert.equal(pilots.status, 200);
    const pJson = (await pilots.json()) as { nexoEcosystem: { totalBrands: number } };
    assert.equal(pJson.nexoEcosystem.totalBrands, 14);

    const aiRes = await fetch("http://127.0.0.1:3094/api/socivi/v27/ai-factory/draft", {
      method: "POST",
      headers,
      body: JSON.stringify({ topic: "Morning Espresso Workflow" }),
    });
    assert.equal(aiRes.status, 200);
    const aiJson = (await aiRes.json()) as { status: string; externalAiCalled: boolean };
    assert.equal(aiJson.status, "draft");
    assert.equal(aiJson.externalAiCalled, false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
