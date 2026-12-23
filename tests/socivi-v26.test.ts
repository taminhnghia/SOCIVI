/**
 * SOCIVI V2.6.0-rc.1 — Operational Readiness & Ecosystem Pilot Test Suite (MP56–MP70).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import test from "node:test";
import { SOCIVI_BRAND } from "../src/config/brand";
import {
  CORE_7_PLATFORM_IDS,
  NEXO_ECOSYSTEM_BRAND_IDS,
  ROAR_CORE_SERIES_V26,
  buildAiOperationsPlan,
  buildOperationsControlHealth,
  buildPersistenceAudit,
  getBrandImportTemplates,
  getMediaStorageDiagnostics,
  getNexoEcosystemPilotSummary,
  getRoarOperationalPilotSummary,
  getSchedulerDiagnostics,
  getSocialConnectionDiagnostics,
  validateUniversalComposerPayload,
  verifyBrandBelongsToWorkspace,
} from "../server/services/sociviV26Service";
import { defaultPlatformStore } from "../server/persistence/workspacePlatformStore";
import { seedRoarCoffeePilot, ROAR_PILOT_WORKSPACE_ID } from "../server/services/roarCoffeePilot";
import { seedNexoPilot, NEXO_PILOT_WORKSPACE_ID } from "../server/services/nexoPilot";

test("V2.6 MP56: CI workflow modernized, Java 21 emulator configured & brand version aligned", () => {
  assert.equal(SOCIVI_BRAND.version, "2.10.0-rc.1");
  assert.equal(SOCIVI_BRAND.apiAliases.sociviV26, "/api/socivi/v26");
  const ciYaml = fs.readFileSync(path.resolve(".github/workflows/ci.yml"), "utf8");
  assert.equal(/SocialFlow V1\.2/i.test(ciYaml), false);
  assert.ok(ciYaml.includes("SOCIVI V2.10 CI"));
  assert.ok(ciYaml.includes("setup-java@v4"));
  assert.ok(ciYaml.includes('java-version: "21"'));
  assert.ok(ciYaml.includes("security:scan"));
  assert.ok(ciYaml.includes("deploy-gate"));
  assert.ok(fs.existsSync(path.resolve("scripts/security-scan.mjs")));
});

test("V2.6 MP57/MP58: Persistence audit blocks LIVE on ephemeral Vercel & isolates brands across workspaces", () => {
  const vercelAudit = buildPersistenceAudit("demo", { VERCEL: "1" } as NodeJS.ProcessEnv);
  assert.equal(vercelAudit.runtime, "vercel-serverless");
  assert.equal(vercelAudit.liveExecutionAllowed, false);
  assert.ok(vercelAudit.entities.length >= 8);

  seedRoarCoffeePilot(defaultPlatformStore);
  seedNexoPilot(defaultPlatformStore);
  assert.equal(verifyBrandBelongsToWorkspace(ROAR_PILOT_WORKSPACE_ID, "roar-coffee"), true);
  assert.equal(verifyBrandBelongsToWorkspace(NEXO_PILOT_WORKSPACE_ID, "roar-coffee"), false);
  assert.equal(verifyBrandBelongsToWorkspace(ROAR_PILOT_WORKSPACE_ID, "nexo-erp"), false);
});

test("V2.6 MP59/MP60/MP63: Honest social, scheduler (multi-timezone) & media diagnostics", () => {
  const emptyEnv = {} as NodeJS.ProcessEnv;
  const social = getSocialConnectionDiagnostics(emptyEnv);
  for (const id of CORE_7_PLATFORM_IDS) {
    assert.ok(social.providers.some((p) => p.providerId === id));
  }
  assert.equal(social.connectedCount, 0);
  assert.ok(social.providers.every((p) => p.simulatedConnection === false));

  const sched = getSchedulerDiagnostics("demo", "Asia/Ho_Chi_Minh", { VERCEL: "1" } as NodeJS.ProcessEnv);
  assert.equal(sched.inMemoryTimersReliableHere, false);
  assert.equal(sched.duplicatePublishPrevention, true);
  assert.ok(sched.supportedTimezones.includes("Asia/Ho_Chi_Minh"));
  assert.ok(sched.supportedTimezones.includes("UTC"));

  const media = getMediaStorageDiagnostics("demo", emptyEnv);
  assert.equal(media.cloudStorageConfigured, false);
  assert.equal(media.activeAdapter, "local_meta_only");
});

test("V2.6 MP61/MP62/MP65: Import templates, Universal Composer validation & AI Ops Assistant", () => {
  const templates = getBrandImportTemplates();
  assert.ok(templates.length >= 3);
  assert.ok(templates.some((t) => t.templateId === "roar-coffee-master" && t.seriesCodes.includes("NP")));

  const badX = validateUniversalComposerPayload({
    workspaceId: ROAR_PILOT_WORKSPACE_ID,
    brandId: "roar-coffee",
    title: "Long X post",
    captionVi: "a".repeat(300) + " chữa bệnh",
    channels: ["x_twitter", "instagram_professional"],
  });
  assert.equal(badX.valid, false);
  assert.ok(badX.errors.some((e) => e.includes("X (Twitter)")));
  assert.ok(badX.errors.some((e) => e.toLowerCase().includes("forbidden")));
  assert.ok(badX.warnings.some((w) => w.includes("Instagram")));

  const good = validateUniversalComposerPayload({
    workspaceId: ROAR_PILOT_WORKSPACE_ID,
    brandId: "roar-coffee",
    title: "Morning Pour Over",
    captionVi: "Cà phê rang mộc buổi sáng chuẩn vị cao nguyên.",
    hashtags: ["#ROARCoffee"],
    mediaFilenames: ["CJ001_1.jpg"],
    channels: ["facebook_pages", "x_twitter"],
  });
  assert.equal(good.valid, true);
  assert.equal(good.requiresApprovalBeforeLive, true);

  const opsPlan = buildAiOperationsPlan(ROAR_PILOT_WORKSPACE_ID, "Prepare gap fill workflow", {} as NodeJS.ProcessEnv);
  assert.equal(opsPlan.requiresHumanApproval, true);
  assert.equal(opsPlan.autoPublished, false);
  assert.equal(opsPlan.draftWorkflow.hasApprovalGate, true);
});

test("V2.6 MP66/MP67/MP69: ROAR series, NEXO 10 brands & 10-point Operations Control Center", () => {
  const roar = getRoarOperationalPilotSummary();
  for (const code of ["CJ", "RWM", "RCF", "J", "NP"]) {
    assert.ok(ROAR_CORE_SERIES_V26.some((s) => s.code === code), `Missing ROAR series ${code}`);
  }
  assert.equal(roar.isDemoSample, true);

  const nexo = getNexoEcosystemPilotSummary();
  assert.equal(NEXO_ECOSYSTEM_BRAND_IDS.length, 10);
  assert.equal(nexo.nexoEcosystemCount, 10);
  assert.equal(nexo.allDemoOrConfigRequired, true);

  const health = buildOperationsControlHealth("roar-coffee-pilot", "Asia/Ho_Chi_Minh");
  assert.equal(health.billingEnabled, false);
  assert.equal(health.dataHonesty, "REAL_DIAGNOSTICS_ONLY");
  assert.equal(health.checks.deployment.version, "2.10.0-rc.1");
  assert.equal(health.checks.pendingApprovals.makerCheckerEnforced, true);
});

test("V2.6 HTTP E2E: /api/socivi/v26 routes enforce workspace isolation & return real diagnostics", async () => {
  const port = "3095";
  const base = `http://127.0.0.1:${port}`;
  const wsHeaders = { "Content-Type": "application/json", "x-workspace-id": "roar-coffee-pilot" };

  const child = spawn("./node_modules/.bin/tsx", ["server.ts"], {
    env: { ...process.env, PORT: port, NODE_ENV: "production" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    let ready = false;
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`${base}/api/health`);
        if (res.status === 200) {
          ready = true;
          break;
        }
      } catch {
        // retry
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    assert.equal(ready, true, "Server failed to start on port 3095");

    const opsRes = await fetch(`${base}/api/socivi/v26/operations/health`, { headers: wsHeaders });
    assert.equal(opsRes.status, 200);
    const ops = (await opsRes.json()) as { version: string; billingEnabled: boolean };
    assert.equal(ops.version, "2.10.0-rc.1");
    assert.equal(ops.billingEnabled, false);

    // Cross-workspace brand denied
    const crossBrand = await fetch(`${base}/api/socivi/v26/brand-switch/nexo-erp`, { headers: wsHeaders });
    assert.equal(crossBrand.status, 403);

    // Unlisted workspace denied
    const unlisted = await fetch(`${base}/api/socivi/v26/operations/health`, {
      headers: { "x-workspace-id": "unauthorized-tenant-999" },
    });
    assert.equal(unlisted.status, 403);

    const connRes = await fetch(`${base}/api/socivi/v26/connections/diagnostics`, { headers: wsHeaders });
    assert.equal(connRes.status, 200);

    const impRes = await fetch(`${base}/api/socivi/v26/import/templates`, { headers: wsHeaders });
    assert.equal(impRes.status, 200);

    const compRes = await fetch(`${base}/api/socivi/v26/composer/validate`, {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({
        title: "Test Post",
        captionVi: "Kiểm tra nội dung đa kênh",
        channels: ["facebook_pages"],
      }),
    });
    assert.equal(compRes.status, 200);

    const aiRes = await fetch(`${base}/api/socivi/v26/assistant/ops-plan`, {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({ prompt: "Check missing days" }),
    });
    assert.equal(aiRes.status, 200);

    const roarRes = await fetch(`${base}/api/socivi/v26/pilots/roar`, { headers: wsHeaders });
    assert.equal(roarRes.status, 200);
    const nexoRes = await fetch(`${base}/api/socivi/v26/pilots/nexo`, { headers: wsHeaders });
    assert.equal(nexoRes.status, 200);

    const exitCode = await new Promise<number | null>((resolve) => {
      const timer = setTimeout(() => child.kill("SIGKILL"), 6000);
      child.once("exit", (code) => {
        clearTimeout(timer);
        resolve(code);
      });
      child.kill("SIGTERM");
    });
    assert.equal(exitCode, 0);
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL");
  }
});
