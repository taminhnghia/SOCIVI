import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Request } from "express";

import {
  SOCIVI_COLLECTIONS,
  DemoMemoryDomainRepository,
  LocalJsonDomainRepository,
  assertDurablePersistenceForLive,
  createSociviRepositoryBundle,
  executeSchemaMigration,
  planSchemaMigration,
} from "../server/persistence/repositories";
import {
  SOCIVI_RBAC_ROLES,
  hasPermission,
  ROLE_PERMISSIONS,
} from "../server/middleware/authMiddleware";
import {
  ALLOWLISTED_DEMO_WORKSPACES,
  checkRateLimit,
  resetSecurityCachesForTest,
  verifyReplaySafeWebhook,
  verifyWorkspaceAccess,
} from "../server/middleware/workspaceGuard";
import {
  createAwsSigV4PresignedUrl,
  createMediaStorageProvider,
  detectFileSignature,
  findOrphanMediaAssets,
  organizeMediaFilename,
  verifyMediaChecksum,
} from "../server/services/mediaStorageAdapters";
import {
  SELECTABLE_SCHEDULER_MODES,
  getSchedulerPauseState,
  isWithinPublishingWindow,
  isWithinQuietHours,
  setSchedulerPaused,
} from "../server/scheduler/schedulerAdapter";
import {
  buildManualPublishPackage,
  getProviderCapabilitySummary,
} from "../server/integrations/social/extendedProviders";
import {
  CREATIVE_ASPECT_PRESETS,
  CREATIVE_BRAND_KITS,
  buildCreativePrompts,
  buildVideoStoryboard,
  exportStoryboardToSrt,
} from "../server/services/creativeStudioService";
import {
  SOCIVI_AI_AGENTS,
  SOCIVI_COMMERCIAL_PLANS,
  SOCIVI_ECOSYSTEM_CONTRACTS,
  buildAiDailyBriefing,
  buildCampaignAutopilotPlan,
} from "../server/services/sociviOsServices";
import {
  buildUtmUrl,
  canSendOutboundMessage,
  evaluateLeadSla,
  summarizeAttributionHonest,
} from "../server/services/socialCommerceService";
import {
  ECOSYSTEM_CATALOG,
  signWebhookWithTimestamp,
} from "../server/integrations/ecosystem/ecosystemAdapters";
import {
  ROAR_NUTRITION_SERIES_CODE,
  ROAR_PILOT_WORKSPACE_ID,
  seedRoarCoffeePilot,
  validateCoffeeJourneySpec,
} from "../server/services/roarCoffeePilot";
import {
  NEXO_PILOT_WORKSPACE_ID,
  seedNexoPilot,
} from "../server/services/nexoPilot";
import { WorkspacePlatformStore } from "../server/persistence/workspacePlatformStore";
import { WORKFLOW_TEMPLATES, instantiateTemplate } from "../server/workflows/workflowTemplates";
import { validateWorkflowDefinition } from "../server/workflows/durableWorkflowEngine";
import { SOCIVI_BRAND } from "../src/config/brand";

function makeMockReq(headers: Record<string, string> = {}, query: Record<string, string> = {}, body: Record<string, unknown> = {}): Request {
  return {
    headers,
    query,
    body,
    header: (name: string) => headers[name.toLowerCase()],
  } as unknown as Request;
}

test("V2.2 MP11: 15 collections, DemoMemory CRUD, pagination, optimistic concurrency & safe migration", async () => {
  assert.equal(SOCIVI_COLLECTIONS.length, 15);
  assert.equal(SOCIVI_BRAND.version, "2.10.0-rc.1");

  const repo = new DemoMemoryDomainRepository("contentItems");
  const d1 = await repo.create("roar-coffee-pilot", { id: "c1", workspaceId: "roar-coffee-pilot", title: "Post 1", updatedAt: "2026-01-01T00:00:00Z" });
  await repo.create("roar-coffee-pilot", { id: "c2", workspaceId: "roar-coffee-pilot", title: "Post 2", updatedAt: "2026-01-02T00:00:00Z" });
  await repo.create("nexo-pilot", { id: "c3", workspaceId: "nexo-pilot", title: "Nexo Post", updatedAt: "2026-01-03T00:00:00Z" });

  // Tenant isolation + pagination
  const page1 = await repo.query("roar-coffee-pilot", { limit: 1, offset: 0, orderBy: "updatedAt", orderDirection: "asc" });
  assert.equal(page1.total, 2);
  assert.equal(page1.items.length, 1);
  assert.equal(page1.hasMore, true);
  assert.equal(page1.items[0].id, "c1");

  // Optimistic concurrency mismatch rejected
  const okUpdate = await repo.update("roar-coffee-pilot", "c1", { title: "Post 1 Updated" }, { expectedVersion: d1.version });
  assert.equal(okUpdate.ok, true);
  const staleUpdate = await repo.update("roar-coffee-pilot", "c1", { title: "Should Fail" }, { expectedVersion: d1.version });
  assert.equal(staleUpdate.ok, false);
  assert.equal(staleUpdate.conflict, true);

  // Live execution blocked on non-durable memory bundle
  const memBundle = createSociviRepositoryBundle({ preferredBackend: "demo_memory" });
  const gate = assertDurablePersistenceForLive(memBundle);
  assert.equal(gate.allowed, false);

  // Local JSON reload persistence
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "socivi-v22-repo-"));
  try {
    const jsonRepo1 = new LocalJsonDomainRepository("contentItems", tmpDir);
    await jsonRepo1.create("default", { id: "j1", workspaceId: "default", title: "Persisted" });
    const jsonRepo2 = new LocalJsonDomainRepository("contentItems", tmpDir);
    const loaded = await jsonRepo2.getById("default", "j1");
    assert.equal(loaded?.title, "Persisted");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Schema migration dry-run & backup
  const plan = planSchemaMigration(1, 3);
  assert.ok(plan.changes.length >= 2);
  const dry = executeSchemaMigration({ sourceDocs: [{ id: "legacy-1" }], fromVersion: 1, toVersion: 3, dryRun: true });
  assert.equal(dry.plan.backupCreated, false);
  assert.equal((dry.migratedDocs[0] as { schemaVersion?: number }).schemaVersion, undefined);
  const applied = executeSchemaMigration({ sourceDocs: [{ id: "legacy-1" }], fromVersion: 1, toVersion: 3, dryRun: false });
  assert.equal(applied.plan.backupCreated, true);
  assert.equal((applied.migratedDocs[0] as { schemaVersion?: number }).schemaVersion, 3);
  assert.equal(applied.backupSnapshot.length, 1);
});

test("V2.2 MP11: RBAC 12 roles, allowlisted demo workspaces, rate limiter & replay-safe webhook", () => {
  assert.equal(SOCIVI_RBAC_ROLES.length, 12);
  assert.equal(hasPermission("super_admin", "publish:live"), true);
  assert.equal(hasPermission("viewer", "publish:live"), false);
  assert.equal(hasPermission("content_creator", "content:create"), true);
  assert.equal(hasPermission("content_creator", "publish:live"), false);
  assert.ok(ROLE_PERMISSIONS.workspace_admin.size > ROLE_PERMISSIONS.client.size);

  // Unauthenticated callers can access allowlisted demo workspaces, blocked on arbitrary IDs
  assert.ok(ALLOWLISTED_DEMO_WORKSPACES.has("roar-coffee-pilot"));
  assert.ok(ALLOWLISTED_DEMO_WORKSPACES.has("nexo-pilot"));
  const allowed = verifyWorkspaceAccess(makeMockReq({ "x-workspace-id": "roar-coffee-pilot" }));
  assert.equal(allowed.ok, true);
  const denied = verifyWorkspaceAccess(makeMockReq({ "x-workspace-id": "arbitrary-victim-ws" }));
  assert.equal(denied.ok, false);
  if (!denied.ok) {
    assert.equal(denied.status, 403);
    assert.equal(denied.code, "PREVIEW_WORKSPACE_NOT_ALLOWLISTED");
  }

  // Sliding-window rate limiter
  resetSecurityCachesForTest();
  const r1 = checkRateLimit("test-client", 2, 10_000);
  const r2 = checkRateLimit("test-client", 2, 10_000);
  const r3 = checkRateLimit("test-client", 2, 10_000);
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);

  // Replay-safe HMAC webhook
  const secret = "unit-test-webhook-secret";
  const body = JSON.stringify({ event: "order.completed", id: "ord_1" });
  const nowSec = Math.floor(Date.now() / 1000);
  const signed = signWebhookWithTimestamp(body, secret, nowSec);
  const okHook = verifyReplaySafeWebhook({
    rawBody: body,
    secret,
    signatureHeader: signed.signature,
    timestampHeader: signed.timestamp,
    nonceHeader: "nonce-1",
    nowMs: nowSec * 1000,
  });
  assert.equal(okHook.ok, true);
  const replayHook = verifyReplaySafeWebhook({
    rawBody: body,
    secret,
    signatureHeader: signed.signature,
    timestampHeader: signed.timestamp,
    nonceHeader: "nonce-1",
    nowMs: nowSec * 1000,
  });
  assert.equal(replayHook.ok, false);
});

test("V2.2 MP12: SigV4 presigner, magic bytes, checksum mismatch refusal, smart organizer & orphan check", async () => {
  const presigned = createAwsSigV4PresignedUrl({
    endpoint: "https://account.r2.cloudflarestorage.com",
    region: "auto",
    bucket: "socivi-media",
    objectKey: "ws/roar/CJ001-01.jpg",
    method: "PUT",
    accessKeyId: "test-ak",
    secretAccessKey: "test-sk",
    expiresInSeconds: 300,
  });
  assert.ok(presigned.includes("X-Amz-Signature="));
  assert.ok(presigned.includes("X-Amz-Algorithm=AWS4-HMAC-SHA256"));

  const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(detectFileSignature(jpgBytes).detectedMime, "image/jpeg");
  assert.equal(detectFileSignature(pngBytes).detectedMime, "image/png");

  const validHash = crypto.createHash("sha256").update(jpgBytes).digest("hex");
  assert.equal(verifyMediaChecksum(jpgBytes, validHash).match, true);
  assert.equal(verifyMediaChecksum(jpgBytes, "0".repeat(64)).match, false);

  const localProvider = createMediaStorageProvider("local_meta");
  const badConfirm = await localProvider.confirmUpload({
    objectKey: "ws/roar/CJ001-01.jpg",
    expectedSha256: "f".repeat(64),
    sizeBytes: jpgBytes.byteLength,
    contentBytes: jpgBytes,
  });
  assert.equal(badConfirm.ok, false);
  assert.equal(badConfirm.status, "checksum_mismatch");

  const orgCj = organizeMediaFilename("CJ001-01.jpg");
  assert.equal(orgCj.contentCode, "CJ001");
  assert.equal(orgCj.recommendedAspectRatio, "4:5");
  const orgRwm = organizeMediaFilename("RWM001-video.mp4");
  assert.equal(orgRwm.contentCode, "RWM001");
  const orgNx = organizeMediaFilename("NX001-cover.png");
  assert.equal(orgNx.contentCode, "NX001");

  const orphans = findOrphanMediaAssets([
    { assetId: "a1", filename: "CJ001-01.jpg", usedByContentIds: ["c1"] },
    { assetId: "a2", filename: "UNUSED.jpg", usedByContentIds: [] },
  ]);
  assert.equal(orphans.length, 1);
  assert.equal(orphans[0].assetId, "a2");
});

test("V2.2 MP13–MP18: Scheduler, manual fallback, Creative Studio SRT, templates, AI team, commerce", () => {
  assert.equal(SELECTABLE_SCHEDULER_MODES.length, 5);
  assert.equal(isWithinQuietHours({ nowMs: Date.UTC(2026, 0, 1, 16, 0), timeZone: "Asia/Ho_Chi_Minh", quietStartHour: 22, quietEndHour: 7 }), true); // 23:00 VN
  assert.equal(isWithinPublishingWindow({ nowMs: Date.UTC(2026, 0, 1, 2, 0), timeZone: "Asia/Ho_Chi_Minh", windowStartHour: 8, windowEndHour: 21 }), true); // 09:00 VN
  setSchedulerPaused(true, "maintenance");
  assert.equal(getSchedulerPauseState().paused, true);
  setSchedulerPaused(false);
  assert.equal(getSchedulerPauseState().paused, false);

  const manualPkg = buildManualPublishPackage({
    contentCode: "CJ001",
    channel: "x_twitter",
    caption: "Short update",
    hashtags: ["ROARCoffee"],
    mediaFilenames: ["CJ001_1.jpg"],
  });
  assert.equal(manualPkg.autoPublished, false);
  assert.equal(manualPkg.withinCharLimit, true);
  assert.equal(getProviderCapabilitySummary("threads").requiresManualFallback, true);

  assert.equal(CREATIVE_ASPECT_PRESETS.length, 5);
  assert.equal(CREATIVE_BRAND_KITS.length, 3);
  const sb = buildVideoStoryboard({ title: "Cold Brew", brandName: "ROAR", keyMessage: "1:10 ratio", ctaText: "Order now" });
  assert.equal(sb.scenes.length, 3);
  assert.ok(sb.srt.includes("00:00:00,000 --> 00:00:10,000"));
  assert.ok(exportStoryboardToSrt(sb.scenes).includes("1\n"));
  assert.ok(buildCreativePrompts({ brandName: "ROAR", productOrTopic: "Cold Brew", pillar: "Lab" }).imagePrompt.includes("4:5"));

  assert.equal(WORKFLOW_TEMPLATES.length, 34);
  for (const id of ["tpl-product-launch", "tpl-order-confirmation", "tpl-customer-follow-up", "tpl-weekly-business-reporting"]) {
    const wf = instantiateTemplate(id, "roar-coffee-pilot", "roar-coffee");
    assert.ok(wf, `Missing template ${id}`);
    assert.deepEqual(validateWorkflowDefinition(wf!), []);
  }

  assert.equal(SOCIVI_AI_AGENTS.length, 10);
  assert.ok(SOCIVI_AI_AGENTS.every((a) => a.autonomousPublishAllowed === false && a.executionLimitPerDay > 0));
  const yearPlan = buildCampaignAutopilotPlan({ brandName: "SOCIVI", product: "OS", objective: "Growth", audience: "SMEs", durationDays: 365, channels: ["linkedin_org"], postsPerDay: 2, languages: ["vi", "en"] });
  assert.equal(yearPlan.horizonPreset, "365d");
  assert.equal(yearPlan.plannedTotalPosts, 730);
  const briefing = buildAiDailyBriefing({ workspaceId: "roar-coffee-pilot", contentCount: 9, pendingApprovalCount: 2, scheduledCount: 9, failedCount: 0, deadLetterCount: 0, orphanMediaCount: 1, executionMode: "DEMO" });
  assert.equal(briefing.autoPublished, false);
  assert.ok(briefing.topPriorities.length >= 1);

  const utm = buildUtmUrl({ baseUrl: "https://socivi.vercel.app/landing", source: "Facebook", campaign: "Pilot 2026" });
  assert.equal(utm.ok, true);
  if (utm.ok) assert.ok(utm.url.includes("utm_source=facebook"));
  assert.equal(canSendOutboundMessage({ optedOut: true, channelConsent: true, hasHumanApproval: true }).allowed, false);
  assert.equal(evaluateLeadSla({ leadId: "l1", createdAt: "2026-01-01T00:00:00Z", firstResponseAt: "2026-01-01T00:15:00Z", targetMinutes: 30 }).status, "responded_on_time");
  const honestAttr = summarizeAttributionHonest({ postsTracked: 5 });
  assert.equal(honestAttr.dataStatus, "unavailable_no_provider_metrics");
  assert.equal(honestAttr.reach, null);
  assert.equal(honestAttr.revenue, null);
});

test("V2.2 MP19: 15 TIM ecosystem systems, isolated ROAR & NEXO pilots, Coffee Journey spec & billing disabled", () => {
  assert.equal(ECOSYSTEM_CATALOG.length, 15);
  assert.equal(SOCIVI_ECOSYSTEM_CONTRACTS.length, 15);
  assert.ok(SOCIVI_COMMERCIAL_PLANS.every((p) => p.billingEnabled === false));
  assert.equal(ROAR_NUTRITION_SERIES_CODE, "NP");

  const store = new WorkspacePlatformStore({ disableDisk: true });
  const roar = seedRoarCoffeePilot(store);
  const nexo = seedNexoPilot(store);
  assert.equal(roar.settings.workspaceId, ROAR_PILOT_WORKSPACE_ID);
  assert.equal(nexo.settings.workspaceId, NEXO_PILOT_WORKSPACE_ID);
  assert.notEqual(roar.settings.workspaceId, nexo.settings.workspaceId);
  assert.ok(nexo.contentItems.every((c) => c.workspaceId === NEXO_PILOT_WORKSPACE_ID && c.approvalStatus === "approved"));

  const goodCj = validateCoffeeJourneySpec({
    contentCode: "CJ001",
    captionVi: "Hành trình Cầu Đất #ROARCoffee #CaPheRangMoc https://roar.example.com",
    mediaRatios: ["4:5", "1:1", "1:1"],
    hasNextPostTeaser: true,
  });
  assert.equal(goodCj.valid, true);

  const badCj = validateCoffeeJourneySpec({
    contentCode: "CJ001",
    captionVi: "**Bold not allowed**",
    mediaRatios: ["1:1", "1:1"],
    hasNextPostTeaser: false,
  });
  assert.equal(badCj.valid, false);
  assert.ok(badCj.issues.length >= 4);
});
