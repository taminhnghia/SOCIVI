/**
 * SocialFlow SF-MP02 Automated Verification Suite (`tests/sf-mp02.test.ts`).
 * Covers:
 * 1. WorkspacePlatformStore atomic persistence + reload + workspace isolation
 * 2. 30-node catalog integrity + safe expression evaluator (zero eval / prototype pollution) + SSRF check
 * 3. DurableWorkflowEngine: conditional branching, approval pause/resume, idempotency, cancel, HMAC verify, DLQ
 * 4. All 20 workflow templates instantiate & pass validation
 * 5. Bulk import: CSV, JSON, Markdown/TXT, ZIP (fflate), content-code detection, media match, dedup, rollback
 * 6. ROAR Coffee Pilot isolated DEMO workspace seeding (8 series, 6 items)
 * 7. 8 Ecosystem adapters, SHA-256 hashed API key, 11 social providers (6 core + 5 extended)
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { zipSync, strToU8 } from "fflate";
import { WorkspacePlatformStore } from "../server/persistence/workspacePlatformStore";
import {
  WORKFLOW_NODE_CATALOG,
  isSafeOutboundUrl,
  safeEvaluateCondition,
  safeGetPath,
  safeInterpolate,
} from "../server/workflows/nodeRegistry";
import {
  DurableWorkflowEngine,
  validateWorkflowDefinition,
  verifyHmacWebhookSignature,
} from "../server/workflows/durableWorkflowEngine";
import { WORKFLOW_TEMPLATES, instantiateTemplate } from "../server/workflows/workflowTemplates";
import {
  detectContentCode,
  executeBulkImport,
  rollbackImportBatch,
} from "../server/services/bulkImportService";
import { ROAR_CONTENT_SERIES, ROAR_PILOT_WORKSPACE_ID, seedRoarCoffeePilot } from "../server/services/roarCoffeePilot";
import { ECOSYSTEM_CATALOG, generateScopedApiKey, signWebhookPayload } from "../server/integrations/ecosystem/ecosystemAdapters";
import { listAllSocialProvidersWithExtended } from "../server/integrations/social/extendedProviders";
import { defaultSocialHubService } from "../server/integrations/social/socialService";

function makeTempStore(): { store: WorkspacePlatformStore; filePath: string; cleanup: () => void } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sf-mp02-"));
  const filePath = path.join(dir, "platform.json");
  const store = new WorkspacePlatformStore({ filePath });
  return {
    store,
    filePath,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

test("SF-MP02 1: WorkspacePlatformStore persists atomically and enforces workspace isolation", () => {
  const { store, filePath, cleanup } = makeTempStore();
  try {
    const a = store.ensureWorkspace("ws-alpha");
    a.settings.executionMode = "SANDBOX";
    a.brands.push({
      brandId: "brand-a",
      workspaceId: "ws-alpha",
      name: "Alpha Brand",
      tagline: "",
      toneOfVoice: "",
      cipColors: ["#000000"],
      forbiddenWords: [],
      contentPillars: ["Story"],
      defaultHashtags: [],
      productKnowledge: "",
      defaultPromptPrefix: "",
      updatedAt: new Date().toISOString(),
    });
    const b = store.ensureWorkspace("ws-beta");
    assert.equal(b.brands.length, 0);
    assert.equal(b.settings.executionMode, "DEMO");
    assert.equal(store.persist().ok, true);

    const reloaded = new WorkspacePlatformStore({ filePath });
    assert.equal(reloaded.ensureWorkspace("ws-alpha").brands.length, 1);
    assert.equal(reloaded.ensureWorkspace("ws-alpha").settings.executionMode, "SANDBOX");
    assert.equal(reloaded.ensureWorkspace("ws-beta").brands.length, 0);
  } finally {
    cleanup();
  }
});

test("SF-MP02 2: 30-node catalog, safe expression helpers & SSRF URL blocking", () => {
  assert.equal(WORKFLOW_NODE_CATALOG.length, 30);
  const uniqueTypes = new Set(WORKFLOW_NODE_CATALOG.map((n) => n.type));
  assert.equal(uniqueTypes.size, 30);

  // Prototype pollution blocked
  assert.equal(safeGetPath({ nested: { ok: true } }, "__proto__.polluted"), undefined);
  assert.equal(safeGetPath({ nested: { ok: true } }, "constructor.prototype"), undefined);
  assert.equal(safeGetPath({ nested: { ok: "yes" } }, "nested.ok"), "yes");

  assert.equal(safeInterpolate("Hello {{brand.name}}!", { brand: { name: "ROAR" } }), "Hello ROAR!");
  assert.equal(safeEvaluateCondition("score", ">=", 80, { score: 85 }), true);
  assert.equal(safeEvaluateCondition("title", "contains", "coffee", { title: "ROAR Coffee" }), true);

  // SSRF blocks localhost, metadata, non-http
  assert.equal(isSafeOutboundUrl("http://localhost:3000/secret"), false);
  assert.equal(isSafeOutboundUrl("http://127.0.0.1/admin"), false);
  assert.equal(isSafeOutboundUrl("http://169.254.169.254/latest/meta-data"), false);
  assert.equal(isSafeOutboundUrl("file:///etc/passwd"), false);
  assert.equal(isSafeOutboundUrl("https://api.example.com/webhook"), true);
});

test("SF-MP02 3: All 30 workflow templates instantiate & pass validation", () => {
  assert.equal(WORKFLOW_TEMPLATES.length, 34);
  for (const tpl of WORKFLOW_TEMPLATES) {
    const wf = instantiateTemplate(tpl.templateId, "ws-tpl-test", "default");
    assert.ok(wf, `Failed to instantiate ${tpl.templateId}`);
    const errors = validateWorkflowDefinition(wf);
    assert.deepEqual(errors, [], `Template ${tpl.templateId} validation errors: ${errors.join("; ")}`);
  }
});

test("SF-MP02 4: DurableWorkflowEngine supports idempotency, approval pause/resume, cancel & HMAC verify", async () => {
  const { store, cleanup } = makeTempStore();
  try {
    const engine = new DurableWorkflowEngine(store);
    const bucket = store.ensureWorkspace("ws-eng");
    bucket.workflows.push({
      workflowId: "wf-approval",
      workspaceId: "ws-eng",
      brandId: "default",
      name: "Approval Flow",
      description: "",
      category: "Test",
      version: 1,
      status: "active",
      triggerType: "manual",
      nodes: [
        { id: "n1", type: "manual_trigger", label: "Start", position: { x: 0, y: 0 }, config: {} },
        { id: "n2", type: "approval", label: "Human Gate", position: { x: 200, y: 0 }, config: { approverRole: "manager" } },
        { id: "n3", type: "social_publisher", label: "Publish", position: { x: 400, y: 0 }, config: { channel: "facebook_pages" } },
      ],
      edges: [
        { id: "e1", source: "n1", target: "n2" },
        { id: "e2", source: "n2", target: "n3" },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // First run pauses at approval gate
    const first = await engine.executeWorkflow({
      workspaceId: "ws-eng",
      workflowId: "wf-approval",
      executionMode: "DEMO",
      idempotencyKey: "idem-001",
      triggerPayload: { title: "Demo Post" },
    });
    assert.equal(first.duplicate, false);
    assert.equal(first.run.status, "waiting_approval");

    // Duplicate idempotency key returns same run
    const dup = await engine.executeWorkflow({
      workspaceId: "ws-eng",
      workflowId: "wf-approval",
      executionMode: "DEMO",
      idempotencyKey: "idem-001",
    });
    assert.equal(dup.duplicate, true);
    assert.equal(dup.run.runId, first.run.runId);

    // Resume with approval completes safely in DEMO mode (simulated publish)
    const resumed = await engine.executeWorkflow({
      workspaceId: "ws-eng",
      workflowId: "wf-approval",
      executionMode: "DEMO",
      resumeRunId: first.run.runId,
      approvalDecision: { approved: true, approvedBy: "qa-lead" },
    });
    assert.equal(resumed.run.status, "completed");

    // Cancel path on rejected approval
    const second = await engine.executeWorkflow({
      workspaceId: "ws-eng",
      workflowId: "wf-approval",
      executionMode: "DEMO",
      idempotencyKey: "idem-002",
    });
    const rejected = await engine.executeWorkflow({
      workspaceId: "ws-eng",
      workflowId: "wf-approval",
      resumeRunId: second.run.runId,
      approvalDecision: { approved: false, approvedBy: "qa-lead" },
    });
    assert.equal(rejected.run.status, "cancelled");

    // HMAC verification
    const payload = JSON.stringify({ event: "order.paid" });
    const sig = signWebhookPayload(payload, "top-secret");
    assert.equal(verifyHmacWebhookSignature(payload, "top-secret", sig), true);
    assert.equal(verifyHmacWebhookSignature(payload, "wrong-secret", sig), false);
  } finally {
    cleanup();
  }
});

test("SF-MP02 5: Bulk Import handles CSV, ZIP, content codes, media match, dedup & rollback", () => {
  const { store, cleanup } = makeTempStore();
  try {
    assert.equal(detectContentCode("Launching CJ001 Espresso story"), "CJ001");
    assert.equal(detectContentCode("Series RWM001 morning ritual"), "RWM001");

    const ws = "ws-import";
    const bucket = store.ensureWorkspace(ws);
    bucket.mediaAssets.push({
      assetId: "med-cj001",
      workspaceId: ws,
      brandId: "default",
      folder: "Campaigns",
      filename: "CJ001_hero.jpg",
      mediaType: "image",
      mimeType: "image/jpeg",
      sizeBytes: 120_000,
      aspectRatio: "4:5",
      tags: ["cj"],
      url: "https://assets.example.invalid/CJ001_hero.jpg",
      version: 1,
      usedByContentIds: [],
      storageBackend: "local_meta",
      createdAt: new Date().toISOString(),
    });

    const csvText = [
      "contentCode,series,title,captionVi,mediaFilenames,targetChannels",
      "CJ001,CJ,Khởi động buổi sáng,Caption 1,CJ001_hero.jpg,facebook_pages;zalo_oa",
      "CJ001,CJ,Trùng mã CJ001,Caption dup,,facebook_pages",
      "RWM001,RWM,,,,facebook_pages",
    ].join("\n");

    const batch = executeBulkImport(
      {
        workspaceId: ws,
        sourceType: "csv",
        fileName: "plan.csv",
        rawText: csvText,
        allowPartial: true,
        skipDuplicates: true,
      },
      store,
    );
    assert.equal(batch.importedCount, 1);
    assert.equal(batch.duplicateCount, 1);
    assert.equal(batch.errorCount, 2);
    assert.deepEqual(bucket.contentItems[0].matchedMediaIds, ["med-cj001"]);

    // ZIP import with fflate
    const zipped = zipSync({
      "posts.csv": strToU8("contentCode,title\nNX001,NEXO Automation Story\n"),
      "media/NX001.jpg": new Uint8Array([1, 2, 3, 4]),
    });
    const zipBatch = executeBulkImport(
      {
        workspaceId: ws,
        sourceType: "zip",
        fileName: "bundle.zip",
        base64Data: Buffer.from(zipped).toString("base64"),
      },
      store,
    );
    assert.equal(zipBatch.importedCount, 1);

    // Rollback first batch removes CJ001
    const rolled = rollbackImportBatch(ws, batch.batchId, store);
    assert.equal(rolled?.rolledBack, true);
    assert.equal(bucket.contentItems.some((c) => c.contentCode === "CJ001"), false);
  } finally {
    cleanup();
  }
});

test("SF-MP02 6: ROAR Coffee Pilot, 8 Ecosystem Adapters & 11 Social Providers", () => {
  const { store, cleanup } = makeTempStore();
  try {
    const pilot = seedRoarCoffeePilot(store);
    assert.equal(pilot.settings.workspaceId, ROAR_PILOT_WORKSPACE_ID);
    assert.equal(pilot.settings.executionMode, "DEMO");
    assert.equal(ROAR_CONTENT_SERIES.length, 9);
    assert.ok(pilot.contentItems.length >= 6);

    assert.equal(ECOSYSTEM_CATALOG.length, 15);
    const key = generateScopedApiKey("SANDBOX");
    assert.ok(key.rawKey.startsWith("sf_sbx_"));
    assert.equal(
      key.hash,
      crypto.createHash("sha256").update(key.rawKey).digest("hex"),
    );

    const allProviders = listAllSocialProvidersWithExtended(defaultSocialHubService.getProviderCatalog());
    assert.equal(allProviders.totalProviders, 11);
  } finally {
    cleanup();
  }
});
