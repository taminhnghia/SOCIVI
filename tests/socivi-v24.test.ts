/**
 * SOCIVI V2.4.0-rc.1 Regression & Operational Excellence Test Suite (MP31–MP40).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { V24OperationalStore } from "../server/persistence/v24OperationalStore";
import { ECOSYSTEM_PILOT_TEMPLATES } from "../server/services/ecosystemPilotTemplates";
import { SOCIVI_BRAND } from "../src/config/brand";
import { SOCIVI_COMMERCIAL_PLANS } from "../server/services/sociviOsServices";

function makeTempStorePath(name: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "socivi-v24-"));
  return path.join(dir, `${name}.json`);
}

test("V2.4 brand version and billingEnabled=false invariant", () => {
  assert.equal(SOCIVI_BRAND.version, "2.12.0-rc.1");
  assert.equal(SOCIVI_BRAND.apiAliases.sociviV24, "/api/socivi/v24");
  for (const plan of SOCIVI_COMMERCIAL_PLANS) {
    assert.equal(plan.billingEnabled, false);
  }
});

test("MP31: V24OperationalStore persists atomically across fresh reload (restart recovery)", () => {
  const filePath = makeTempStorePath("restart");
  const writer = new V24OperationalStore({ filePath });
  assert.equal(writer.backend, "file_atomic");
  assert.equal(writer.durable, true);

  writer.recordHeartbeat({ workerId: "w-alpha", mode: "vercel_cron", pid: 1234, note: "tick ok" });
  writer.upsertBrandKnowledge({
    workspaceId: "roar-coffee-pilot",
    brandId: "roar",
    category: "guideline",
    title: "Origin honesty",
    content: "Always cite verified farm origin.",
    updatedBy: "qa",
  });
  writer.recordFactoryBatch({
    batchId: "cf_test_1",
    workspaceId: "roar-coffee-pilot",
    sourceType: "csv",
    policy: "merge",
    totalRows: 5,
    createdCount: 3,
    updatedCount: 2,
    skippedCount: 0,
    errorCount: 0,
    createdContentIds: ["c1", "c2", "c3"],
    rolledBack: false,
    createdAt: new Date().toISOString(),
  });

  // Simulate process restart with brand new instance reading same file
  const reloaded = new V24OperationalStore({ filePath });
  assert.equal(reloaded.listHeartbeats().length, 1);
  assert.equal(reloaded.listHeartbeats()[0].workerId, "w-alpha");
  assert.equal(reloaded.listBrandKnowledge("roar-coffee-pilot").length, 1);
  assert.equal(reloaded.listFactoryBatches("roar-coffee-pilot").length, 1);

  const rolled = reloaded.markFactoryBatchRolledBack("roar-coffee-pilot", "cf_test_1");
  assert.equal(rolled?.rolledBack, true);

  fs.rmSync(path.dirname(filePath), { recursive: true, force: true });
});

test("MP36: Manual publishing confirmation persists and blocks duplicates per destination", () => {
  const filePath = makeTempStorePath("manual-pub");
  const store = new V24OperationalStore({ filePath });

  const first = store.recordManualConfirmation({
    workspaceId: "demo",
    contentId: "cnt_1",
    contentCode: "CJ001",
    channel: "facebook_pages",
    publishedUrl: "https://facebook.com/example/posts/1",
    notes: "Posted manually",
    confirmedBy: "operator_a",
  });
  assert.equal(first.ok, true);
  assert.equal(first.confirmation?.verificationType, "MANUAL_REPORTED");

  // Duplicate on SAME channel must be rejected
  const dup = store.recordManualConfirmation({
    workspaceId: "demo",
    contentId: "cnt_1",
    contentCode: "CJ001",
    channel: "facebook_pages",
    publishedUrl: "https://facebook.com/example/posts/2",
    notes: "",
    confirmedBy: "operator_b",
  });
  assert.equal(dup.ok, false);
  assert.equal(dup.duplicate, true);

  // Different channel remains allowed (destination-scoped)
  const secondChannel = store.recordManualConfirmation({
    workspaceId: "demo",
    contentId: "cnt_1",
    contentCode: "CJ001",
    channel: "instagram_professional",
    publishedUrl: "https://instagram.com/p/abc",
    notes: "",
    confirmedBy: "operator_a",
  });
  assert.equal(secondChannel.ok, true);

  // Reload verification
  const reloaded = new V24OperationalStore({ filePath });
  assert.equal(reloaded.listManualConfirmations("demo").length, 2);

  fs.rmSync(path.dirname(filePath), { recursive: true, force: true });
});

test("MP37: Approval Center enforces maker-checker separation and reapproval on version drift", () => {
  const filePath = makeTempStorePath("approvals");
  const store = new V24OperationalStore({ filePath });

  const req = store.createApprovalRequest({
    workspaceId: "roar-coffee-pilot",
    brandId: "roar",
    campaignId: "cmp_q1",
    contentId: "cnt_cj01",
    contentCode: "CJ001",
    title: "Arabica Story",
    contentVersion: 1,
    requestedBy: "alice",
    assignedTo: "bob",
    makerCheckerRequired: true,
  });

  // Self-approval blocked
  const selfTry = store.decideApproval({
    workspaceId: "roar-coffee-pilot",
    approvalId: req.id,
    actor: "alice",
    decision: "APPROVED",
  });
  assert.equal(selfTry.ok, false);
  assert.equal(selfTry.code, "MAKER_CHECKER_VIOLATION");

  // Version drift triggers reapproval
  const driftTry = store.decideApproval({
    workspaceId: "roar-coffee-pilot",
    approvalId: req.id,
    actor: "bob",
    decision: "APPROVED",
    currentContentVersion: 2,
  });
  assert.equal(driftTry.ok, false);
  assert.equal(driftTry.code, "REAPPROVAL_REQUIRED");
  assert.equal(driftTry.item?.contentVersion, 2);

  // Proper approval by distinct reviewer on current version succeeds
  const okTry = store.decideApproval({
    workspaceId: "roar-coffee-pilot",
    approvalId: req.id,
    actor: "bob",
    decision: "APPROVED",
    comment: "Verified tone and hashtags.",
    currentContentVersion: 2,
  });
  assert.equal(okTry.ok, true);
  assert.equal(okTry.item?.status, "APPROVED");
  assert.ok(okTry.item!.history.length >= 3);

  fs.rmSync(path.dirname(filePath), { recursive: true, force: true });
});

test("MP35: Campaign Planner Pro creation and duplication", () => {
  const filePath = makeTempStorePath("campaigns");
  const store = new V24OperationalStore({ filePath });

  const created = store.createCampaignPlan({
    workspaceId: "nexo-pilot",
    brandId: "nexo-erp",
    name: "Q1 B2B ERP Launch",
    horizon: "quarterly",
    durationDays: 90,
    objective: "Educate SME leaders",
    targetAudience: "CFO & COO",
    pillars: ["Education", "Demos"],
    series: ["NX"],
    channels: ["linkedin_org", "facebook_pages"],
    postsPerDay: 2,
    budgetAmount: null,
    budgetCurrency: "VND",
    owner: "lead",
    startDate: "2026-01-01",
    endDate: "2026-03-31",
    approvalRequired: true,
    recurring: false,
    evergreen: false,
    status: "ACTIVE",
  });

  const copy = store.duplicateCampaignPlan("nexo-pilot", created.id);
  assert.ok(copy);
  assert.equal(copy!.status, "DRAFT");
  assert.match(copy!.name, /\(Copy\)$/);
  assert.equal(store.listCampaignPlans("nexo-pilot").length, 2);

  fs.rmSync(path.dirname(filePath), { recursive: true, force: true });
});

test("MP39: All 15 TIM ecosystem pilot templates stay DEMO_ONLY / CONFIGURATION_REQUIRED", () => {
  assert.equal(ECOSYSTEM_PILOT_TEMPLATES.length, 15);
  const ids = new Set(ECOSYSTEM_PILOT_TEMPLATES.map((p) => p.pilotId));
  assert.equal(ids.size, 15);
  assert.ok(ids.has("roar-coffee"));
  assert.ok(ids.has("nexo-erp"));
  assert.ok(ids.has("roar-erp-suite"));
  for (const tpl of ECOSYSTEM_PILOT_TEMPLATES) {
    assert.equal(tpl.mode, "DEMO_ONLY");
    assert.equal(tpl.connectionState, "CONFIGURATION_REQUIRED");
  }
});
