/**
 * SOCIVI V2.3.0-rc.1 Regression & Acceptance Test Suite (MP21–MP30).
 * Verifies:
 * 1. MP21 Navigation IA (8 primary + 4 admin, 7 Universal Create, legacy alias resolution)
 * 2. MP23 Canonical Content Lifecycle transitions & LIVE approval gate
 * 3. MP25 Deterministic Brand DNA quality scoring (explainable rule checks)
 * 4. MP24 Magic Upload 3.0 fuzzy matching (ambiguity guard) & ROAR 150-content / 450-image dry-run
 * 5. MP30 Security isolation, allowlisted DEMO workspaces & midnight-crossing quiet hours
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  SOCIVI_PRIMARY_NAV,
  UNIVERSAL_CREATE_OPTIONS,
  resolveSociviRouteAlias,
} from "../src/config/navigation";
import {
  deriveCanonicalLifecycle,
  evaluateMeasurableContentQuality,
  mapLifecycleToLegacyFields,
  validateLifecycleTransition,
} from "../server/services/contentLifecycleService";
import {
  REUSABLE_IMPORT_TEMPLATES,
  generateRoar150AcceptanceFixture,
  matchMediaFilenamesFuzzy,
  validateMagicUploadBatch,
} from "../server/services/magicUploadV3Service";
import {
  isWithinQuietHours,
  setSchedulerPaused,
  getSchedulerPauseState,
} from "../server/scheduler/schedulerAdapter";
import { DemoMemoryDomainRepository } from "../server/persistence/repositories";
import { SOCIVI_BRAND } from "../src/config/brand";
import { WORKFLOW_TEMPLATES } from "../server/workflows/workflowTemplates";
import { SOCIVI_AI_AGENTS, SOCIVI_COMMERCIAL_PLANS, SOCIVI_ECOSYSTEM_CONTRACTS } from "../server/services/sociviOsServices";

test("V2.3 MP21 (V2.5 nav): 8 primary + 6 admin nav items, Universal Create, legacy aliases & brand version", () => {
  const primary = SOCIVI_PRIMARY_NAV.filter((n) => n.section === "primary");
  const admin = SOCIVI_PRIMARY_NAV.filter((n) => n.section === "admin");
  assert.equal(primary.length, 8);
  assert.equal(admin.length, 6);
  assert.equal(UNIVERSAL_CREATE_OPTIONS.length, 7);
  assert.equal(SOCIVI_BRAND.version, "2.11.0-rc.1");

  // Legacy route deep-link preservation
  assert.equal(resolveSociviRouteAlias("content-studio"), "ai-studio");
  assert.equal(resolveSociviRouteAlias("library"), "content");
  assert.equal(resolveSociviRouteAlias("publish-calendar"), "publish");
  assert.equal(resolveSociviRouteAlias("flow-studio"), "workflows");
  assert.equal(resolveSociviRouteAlias("inbox-crm"), "inbox");
  assert.equal(resolveSociviRouteAlias("analytics-revenue"), "analytics");
  assert.equal(resolveSociviRouteAlias("agency"), "agency");
  assert.equal(resolveSociviRouteAlias("help"), "help");

  // Dynamic real catalog sanity & billing disabled
  assert.ok(WORKFLOW_TEMPLATES.length >= 34);
  assert.equal(SOCIVI_AI_AGENTS.length, 10);
  assert.equal(SOCIVI_ECOSYSTEM_CONTRACTS.length, 15);
  assert.ok(SOCIVI_COMMERCIAL_PLANS.every((p) => p.billingEnabled === false));
});

test("V2.3 MP23: Canonical Content Lifecycle state machine & LIVE approval gate", () => {
  assert.equal(deriveCanonicalLifecycle({ approvalStatus: "draft", publishStatus: "unscheduled", tags: ["idea"] }), "IDEA");
  assert.equal(deriveCanonicalLifecycle({ approvalStatus: "pending_approval", publishStatus: "unscheduled", tags: [] }), "IN_REVIEW");
  assert.equal(deriveCanonicalLifecycle({ approvalStatus: "approved", publishStatus: "scheduled", tags: [] }), "SCHEDULED");
  assert.equal(deriveCanonicalLifecycle({ approvalStatus: "draft", publishStatus: "unscheduled", tags: ["archived"] }), "ARCHIVED");

  // Valid forward progression
  assert.equal(validateLifecycleTransition("IDEA", "DRAFT").ok, true);
  assert.equal(validateLifecycleTransition("DRAFT", "IN_REVIEW").ok, true);
  assert.equal(validateLifecycleTransition("IN_REVIEW", "APPROVED").ok, true);
  assert.equal(validateLifecycleTransition("APPROVED", "SCHEDULED").ok, true);

  // Invalid jump blocked
  assert.equal(validateLifecycleTransition("IDEA", "PUBLISHED").ok, false);
  assert.equal(validateLifecycleTransition("DRAFT", "PUBLISHED").ok, false);

  // LIVE mode requires human approval
  const liveGate = validateLifecycleTransition("APPROVED", "SCHEDULED", { hasApproval: false, isLiveMode: true });
  assert.equal(liveGate.ok, false);

  const legacy = mapLifecycleToLegacyFields("IN_REVIEW");
  assert.equal(legacy.approvalStatus, "pending_approval");
});

test("V2.3 MP25: Deterministic measurable Brand DNA quality scoring explains every rule", () => {
  const brand = {
    name: "ROAR Coffee",
    defaultHashtags: ["#ROARCoffee", "#CaPheRangMoc"],
    forbiddenWords: ["chữa bệnh"],
  };

  const good = evaluateMeasurableContentQuality({
    title: "Hành trình hạt Arabica Cầu Đất",
    captionVi: "Khám phá hương vị rang mộc chuẩn bản lĩnh mỗi sáng cùng ROAR Coffee. #ROARCoffee #CaPheRangMoc https://roar.example.com",
    captionEn: "Discover authentic roasted highland Arabica crafted by ROAR Coffee. #ROARCoffee",
    mediaFilenames: ["CJ001-01.jpg", "CJ001-02.jpg", "CJ001-03.jpg"],
    targetChannels: ["facebook_pages", "instagram_professional"],
    brand,
  });
  assert.equal(good.score, 100);
  assert.equal(good.passedCount, good.totalRules);
  assert.equal(good.scoringMethod, "deterministic_brand_rules_v1");

  const bad = evaluateMeasurableContentQuality({
    title: "Hi",
    captionVi: "Cà phê **chữa bệnh** siêu rẻ",
    captionEn: "",
    mediaFilenames: [],
    targetChannels: [],
    brand,
  });
  assert.ok(bad.score < 30);
  assert.equal(bad.checks.find((c) => c.ruleId === "no_raw_markdown")?.passed, false);
  assert.equal(bad.checks.find((c) => c.ruleId === "no_forbidden_words")?.passed, false);
  assert.equal(bad.checks.find((c) => c.ruleId === "hashtags_present")?.passed, false);
});

test("V2.3 MP24: Magic Upload 3.0 fuzzy matching flags ambiguity & passes ROAR 150-content / 450-image dry-run", () => {
  assert.ok(REUSABLE_IMPORT_TEMPLATES.length >= 3);

  const matches = matchMediaFilenamesFuzzy(
    ["CJ001-01.jpg", "CJ1_02.jpg", "NX001.jpg", "mystery.png"],
    ["CJ001", "CJ002", "NX001"],
  );
  assert.equal(matches[0].matchType, "exact");
  assert.equal(matches[0].matchedContentCode, "CJ001");
  assert.equal(matches[0].slideIndex, 1);
  assert.equal(matches[1].matchType, "normalized");
  assert.equal(matches[1].matchedContentCode, "CJ001");
  assert.equal(matches[2].matchType, "exact");
  assert.equal(matches[3].matchType, "unmatched");
  assert.equal(matches[3].manualReviewRequired, true);

  // Ambiguous fuzzy check: two equally close codes must NOT silently assign
  const amb = matchMediaFilenamesFuzzy(["CJ001X.jpg"], ["CJ001A", "CJ001B"]);
  assert.equal(amb[0].ambiguous, true);
  assert.equal(amb[0].matchedContentCode, null);
  assert.equal(amb[0].manualReviewRequired, true);

  // 150-content / 450-image ROAR Coffee Journey acceptance dry-run
  const fixture = generateRoar150AcceptanceFixture(150);
  assert.equal(fixture.rows.length, 150);
  assert.equal(fixture.mediaFilenames.length, 450);
  assert.equal(fixture.totalChunks, 6);
  assert.equal(fixture.metadataOnlyFixture, true);

  const summary = validateMagicUploadBatch(fixture.rows, {
    expectedRatios: ["4:5", "1:1", "1:1"],
    requiredHashtags: ["#ROARCoffee", "#CaPheRangMoc"],
  });
  assert.equal(summary.dryRun, true);
  assert.equal(summary.totalRows, 150);
  assert.equal(summary.validRows, 150);
  assert.equal(summary.errorRows, 0);
  assert.equal(summary.totalMediaReferenced, 450);
  assert.equal(summary.binaryUploadClaimed, false);
});

test("V2.3 MP30: Midnight-crossing quiet hours, pause/resume & repository workspace isolation", async () => {
  // Quiet hours 22:00 - 07:00 in Asia/Ho_Chi_Minh (UTC+7)
  // 16:00 UTC = 23:00 ICT -> quiet
  assert.equal(
    isWithinQuietHours({
      nowMs: Date.UTC(2026, 11, 22, 16, 0, 0),
      timeZone: "Asia/Ho_Chi_Minh",
      quietStartHour: 22,
      quietEndHour: 7,
    }),
    true,
  );
  // 19:00 UTC = 02:00 ICT -> quiet
  assert.equal(
    isWithinQuietHours({
      nowMs: Date.UTC(2026, 11, 22, 19, 0, 0),
      timeZone: "Asia/Ho_Chi_Minh",
      quietStartHour: 22,
      quietEndHour: 7,
    }),
    true,
  );
  // 05:00 UTC = 12:00 ICT -> active
  assert.equal(
    isWithinQuietHours({
      nowMs: Date.UTC(2026, 11, 22, 5, 0, 0),
      timeZone: "Asia/Ho_Chi_Minh",
      quietStartHour: 22,
      quietEndHour: 7,
    }),
    false,
  );

  // Pause/resume state round-trip
  setSchedulerPaused(true, "Test pause");
  assert.equal(getSchedulerPauseState().paused, true);
  setSchedulerPaused(false);
  assert.equal(getSchedulerPauseState().paused, false);

  // Cross-workspace isolation inside repository abstraction
  const repo = new DemoMemoryDomainRepository("contentItems");
  await repo.create("roar-coffee-pilot", { id: "cj-1", workspaceId: "roar-coffee-pilot", title: "ROAR Item" });
  assert.equal(await repo.getById("nexo-pilot", "cj-1"), null);
  assert.equal((await repo.getById("roar-coffee-pilot", "cj-1"))?.title, "ROAR Item");
});
