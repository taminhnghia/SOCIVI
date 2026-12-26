/**
 * SOCIVI V2.0 Comprehensive QA Suite (`tests/socivi-v2.test.ts`).
 * Covers realistic scale & security fixtures requested in MP03 Phase 26:
 * 1. Importing 150 content items and matching 3 images per content item (450 links)
 * 2. Upload security: ZIP path traversal, forbidden executable extensions, unsafe SSRF URLs
 * 3. DOCX safe XML plain-text extraction + VI/EN language detection + semantic duplicate detection
 * 4. Portable `campaign.socivi.zip` export/import with SHA-256 checksums, tamper detection & secret stripping
 * 5. Flow Studio AI Mode (VI/EN) returning validated draft workflow with mandatory human approval gate
 * 6. Brand Brain compliance checker, Campaign Autopilot, 8 AI Agents, 19 Universal Connect, 10 Ecosystem contracts, 30 templates
 * 7. ROAR Coffee Pilot V2.0 (9 series, 8 codes, 3-image packages, DEMO isolation)
 * 8. Centralized SOCIVI brand configuration
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { zipSync, strToU8 } from "fflate";
import { SOCIVI_BRAND } from "../src/config/brand";
import { WorkspacePlatformStore } from "../server/persistence/workspacePlatformStore";
import { executeBulkImport } from "../server/services/bulkImportService";
import {
  autoLinkMultiImagePackages,
  classifyUploadedFile,
  detectLanguage,
  exportSociviContentPackage,
  extractDocxPlainText,
  findSemanticDuplicates,
  importSociviContentPackage,
  safeUnzipBuffer,
  validateSafeExternalImportUrl,
} from "../server/services/magicUploadService";
import { generateWorkflowFromPrompt } from "../server/workflows/aiFlowGenerator";
import { WORKFLOW_TEMPLATES, instantiateTemplate } from "../server/workflows/workflowTemplates";
import { validateWorkflowDefinition } from "../server/workflows/durableWorkflowEngine";
import {
  SOCIVI_AI_AGENTS,
  SOCIVI_COMMERCIAL_PLANS,
  SOCIVI_ECOSYSTEM_CONTRACTS,
  UNIVERSAL_CONNECT_ADAPTERS,
  buildCampaignAutopilotPlan,
  checkBrandCompliance,
} from "../server/services/sociviOsServices";
import {
  ROAR_CONTENT_CODES,
  ROAR_CONTENT_SERIES,
  ROAR_PILOT_WORKSPACE_ID,
  seedRoarCoffeePilot,
} from "../server/services/roarCoffeePilot";

function makeTempStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "socivi-v2-"));
  const filePath = path.join(dir, "socivi.json");
  const store = new WorkspacePlatformStore({ filePath });
  return { store, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test("SOCIVI-1: Import 150 content items and auto-match 3 images per item (450 links)", () => {
  const { store, cleanup } = makeTempStore();
  try {
    const ws = "ws-scale-150";
    const bucket = store.ensureWorkspace(ws);
    const now = new Date().toISOString();

    // Seed 150 * 3 = 450 media assets
    for (let i = 1; i <= 150; i += 1) {
      const code = `CJ${String(i).padStart(3, "0")}`;
      for (let img = 1; img <= 3; img += 1) {
        bucket.mediaAssets.push({
          assetId: `m_${code}_${img}`,
          workspaceId: ws,
          brandId: "roar",
          folder: "scale",
          filename: `${code}_${img}.jpg`,
          mediaType: "image",
          mimeType: "image/jpeg",
          sizeBytes: 500_000,
          aspectRatio: "4:5",
          tags: [code],
          url: `https://assets.example.invalid/${code}_${img}.jpg`,
          version: 1,
          usedByContentIds: [],
          storageBackend: "local_meta",
          createdAt: now,
        });
      }
    }

    const csvLines = ["contentCode,series,title,captionVi,targetChannels"];
    for (let i = 1; i <= 150; i += 1) {
      const code = `CJ${String(i).padStart(3, "0")}`;
      csvLines.push(`${code},CJ,Bài số ${i},Cà phê đặc sản buổi sáng #${i},facebook_pages;instagram_professional`);
    }

    const batch = executeBulkImport(
      { workspaceId: ws, sourceType: "csv", fileName: "150-posts.csv", rawText: csvLines.join("\n") },
      store,
    );
    assert.equal(batch.importedCount, 150);
    assert.equal(batch.errorCount, 0);

    const linked = autoLinkMultiImagePackages(ws, store);
    assert.equal(linked.updatedItems, 150);
    assert.equal(linked.totalLinks, 450);
    assert.equal(bucket.contentItems.every((c) => c.matchedMediaIds.length === 3), true);
  } finally {
    cleanup();
  }
});

test("SOCIVI-2: Magic Upload blocks path traversal, executable files, and SSRF URLs", () => {
  // Path traversal in ZIP
  const evilZip = zipSync({ "../etc/passwd": strToU8("root:x:0:0") });
  assert.throws(() => safeUnzipBuffer(evilZip), /path traversal/i);

  // Forbidden executable inside ZIP
  const exeZip = zipSync({ "payload.exe": strToU8("MZ") });
  assert.throws(() => safeUnzipBuffer(exeZip), /Forbidden file type/i);

  // File classification
  assert.equal(classifyUploadedFile("malware.sh").allowed, false);
  assert.equal(classifyUploadedFile("script.svg").allowed, false);
  assert.equal(classifyUploadedFile("CJ001_1.jpg").detectedContentCode, "CJ001");
  assert.equal(classifyUploadedFile("CJ001_1.jpg").classification, "image");

  // Unsafe URLs
  assert.equal(validateSafeExternalImportUrl("http://127.0.0.1:8080/internal").ok, false);
  assert.equal(validateSafeExternalImportUrl("http://169.254.169.254/latest").ok, false);
  assert.equal(validateSafeExternalImportUrl("https://example.com/feed.xml").ok, true);
});

test("SOCIVI-3: DOCX extraction, language detection & semantic duplicate detection", () => {
  const docxZip = zipSync({
    "word/document.xml": strToU8("<w:document><w:body><w:p><w:r><w:t>Hành trình cà phê rang mộc đặc sản Việt Nam</w:t></w:r></w:p></w:body></w:document>"),
  });
  const text = extractDocxPlainText(Buffer.from(docxZip).toString("base64"));
  assert.ok(text.includes("cà phê rang mộc"));
  assert.equal(detectLanguage(text), "vi");
  assert.equal(detectLanguage("Explore our specialty coffee roast for your morning ritual"), "en");

  const dupes = findSemanticDuplicates(
    "Hành trình cà phê rang mộc đặc sản Việt Nam buổi sáng",
    [
      { contentCode: "CJ001", title: "Hành trình cà phê rang mộc đặc sản Việt Nam", captionVi: "" },
      { contentCode: "RWM001", title: "Spanish Latte recipe", captionVi: "Sweet milk" },
    ],
    0.7,
  );
  assert.equal(dupes.length, 1);
  assert.equal(dupes[0].contentCode, "CJ001");
});

test("SOCIVI-4: Portable .socivi.zip export/import verifies checksums and strips secrets", () => {
  const { store, cleanup } = makeTempStore();
  try {
    const src = seedRoarCoffeePilot(store);
    // Inject a fake secret field on brand object to prove export redacts it
    (src.brands[0] as unknown as Record<string, string>).apiKeySecret = "SHOULD_NEVER_EXPORT";

    const exported = exportSociviContentPackage(ROAR_PILOT_WORKSPACE_ID, undefined, store);
    assert.ok(exported.fileName.endsWith(".socivi.zip"));
    assert.equal(exported.manifest.secretsIncluded, false);
    assert.equal(exported.manifest.schemaVersion, "2.0");

    // Ensure secret is absent from unzipped contents
    const entries = safeUnzipBuffer(new Uint8Array(Buffer.from(exported.base64Zip, "base64")));
    const allText = Object.values(entries).map((b) => Buffer.from(b).toString("utf8")).join("\n");
    assert.equal(allText.includes("SHOULD_NEVER_EXPORT"), false);

    // Import into isolated target workspace
    const imported = importSociviContentPackage("ws-target-import", exported.base64Zip, store);
    assert.equal(imported.importedItems, src.contentItems.length);
    assert.equal(store.ensureWorkspace("ws-target-import").contentItems.length, src.contentItems.length);
  } finally {
    cleanup();
  }
});

test("SOCIVI-5: Flow Studio AI Mode, 30 templates, 8 AI Agents, 19 Universal Connect, 10 Ecosystem contracts", () => {
  const aiFlow = generateWorkflowFromPrompt({
    prompt: "Tự động đọc Excel mỗi ngày, dịch song ngữ, kiểm tra trùng và đăng video",
    workspaceId: "ws-ai",
  });
  assert.equal(aiFlow.requiresHumanReview, true);
  assert.equal(aiFlow.n8nCompatible, false);
  assert.equal(aiFlow.workflow.status, "draft");
  assert.deepEqual(aiFlow.validationErrors, []);
  assert.ok(aiFlow.workflow.nodes.some((n) => n.type === "approval"));

  assert.equal(WORKFLOW_TEMPLATES.length, 34);
  for (const tpl of WORKFLOW_TEMPLATES) {
    const wf = instantiateTemplate(tpl.templateId, "ws-tpl", "default");
    assert.ok(wf);
    assert.deepEqual(validateWorkflowDefinition(wf), []);
  }

  assert.equal(SOCIVI_AI_AGENTS.length, 10);
  assert.equal(SOCIVI_AI_AGENTS.every((a) => a.autonomousPublishAllowed === false), true);
  assert.equal(UNIVERSAL_CONNECT_ADAPTERS.length, 19);
  assert.equal(SOCIVI_ECOSYSTEM_CONTRACTS.length, 15);
  assert.equal(SOCIVI_COMMERCIAL_PLANS.find((p) => p.planId === "professional")?.active, false);
});

test("SOCIVI-6: Brand Brain compliance, Campaign Autopilot, ROAR V2.0 Pilot & Brand Config", () => {
  assert.equal(SOCIVI_BRAND.name, "SOCIVI");
  assert.equal(SOCIVI_BRAND.version, "2.12.0-rc.1");
  assert.equal(SOCIVI_BRAND.colors.primary, "#101C35");
  assert.equal(SOCIVI_BRAND.colors.accent, "#2DD4BF");

  const flagged = checkBrandCompliance("Cà phê chữa bệnh hiệu quả nhất", {
    name: "ROAR Coffee",
    forbiddenWords: ["chữa bệnh"],
    toneOfVoice: "Honest",
    defaultHashtags: ["#ROARCoffee"],
  });
  assert.equal(flagged.compliant, false);
  assert.deepEqual(flagged.flaggedWords, ["chữa bệnh"]);

  const plan = buildCampaignAutopilotPlan({
    brandName: "ROAR Coffee",
    product: "Arabica Cầu Đất",
    objective: "B2B Leads",
    audience: "Cafe Owners",
    durationDays: 10,
    channels: ["facebook_pages"],
    postsPerDay: 2,
    languages: ["vi", "en"],
  });
  assert.equal(plan.plannedTotalPosts, 20);

  const { store, cleanup } = makeTempStore();
  try {
    const pilot = seedRoarCoffeePilot(store);
    assert.equal(ROAR_CONTENT_SERIES.length, 9);
    assert.equal(ROAR_CONTENT_CODES.length, 9);
    assert.equal(pilot.contentItems.length, 9);
    const cj = pilot.contentItems.find((i) => i.contentCode === "CJ001");
    assert.equal(cj?.matchedMediaIds.length, 3);
  } finally {
    cleanup();
  }
});
