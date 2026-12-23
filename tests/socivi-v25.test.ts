/**
 * SOCIVI V2.5.0-rc.1 — Regression & Product Excellence Test Suite (MP41–MP55).
 * Covers:
 * 1. Brand version 2.5.0-rc.1, sociviV25 API alias, and billingEnabled=false invariant
 * 2. Canonical V2.5 Navigation (8 primary + 6 admin) & complete legacy alias compatibility
 * 3. Safe local browser backup & preference helper (secret stripping on export/import)
 * 4. V24OperationalStore schemaVersion 5 persistence for manualAnalyticsReports
 * 5. Design system CSS sanity (Tailwind dark variant, reduced motion, zero gradients)
 * 6. Live HTTP smoke against /api/socivi/v25/* endpoints (dashboard, persistence-matrix,
 *    lifecycle-summary, planning/gaps, analytics/manual-report, team/roles)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import test from "node:test";
import { SOCIVI_BRAND } from "../src/config/brand";
import {
  SOCIVI_PRIMARY_NAV,
  UNIVERSAL_CREATE_OPTIONS,
  resolveSociviRouteAlias,
} from "../src/config/navigation";
import {
  createSanitizedBackupPayload,
  parseSanitizedBackupPayload,
  saveSafePreference,
} from "../src/utils/localBackup";
import { V24OperationalStore } from "../server/persistence/v24OperationalStore";
import { SOCIVI_COMMERCIAL_PLANS } from "../server/services/sociviOsServices";

test("V2.5 MP41/MP44: Brand version, API alias & billingEnabled=false invariant", () => {
  assert.equal(SOCIVI_BRAND.version, "2.10.0-rc.1");
  assert.equal(SOCIVI_BRAND.apiAliases.sociviV25, "/api/socivi/v25");
  assert.equal(SOCIVI_BRAND.colors.primary, "#101C35");
  assert.equal(SOCIVI_BRAND.colors.accent, "#2DD4BF");
  assert.equal(SOCIVI_BRAND.colors.aiAccent, "#6366F1");
  for (const plan of SOCIVI_COMMERCIAL_PLANS) {
    assert.equal(plan.billingEnabled, false);
  }
});

test("V2.5 MP44: Canonical 8 primary + 6 admin navigation & legacy alias compatibility", () => {
  const primary = SOCIVI_PRIMARY_NAV.filter((item) => item.section === "primary");
  const admin = SOCIVI_PRIMARY_NAV.filter((item) => item.section === "admin");
  assert.equal(primary.length, 8);
  assert.equal(admin.length, 6);
  assert.deepEqual(
    primary.map((i) => i.id),
    ["home", "planning", "content", "creative-studio", "publishing", "engagement", "automation", "analytics"],
  );
  assert.deepEqual(
    admin.map((i) => i.id),
    ["brand-management", "connections", "settings", "team-permissions", "agency-center", "help-center"],
  );
  assert.equal(UNIVERSAL_CREATE_OPTIONS.length, 7);

  // All legacy deep-link aliases resolve to valid canonical sub-views
  assert.equal(resolveSociviRouteAlias("content-hub"), "content");
  assert.equal(resolveSociviRouteAlias("calendar-publisher"), "publish");
  assert.equal(resolveSociviRouteAlias("social-inbox"), "inbox");
  assert.equal(resolveSociviRouteAlias("social-crm"), "commerce");
  assert.equal(resolveSociviRouteAlias("content-studio"), "ai-studio");
  assert.equal(resolveSociviRouteAlias("library"), "content");
  assert.equal(resolveSociviRouteAlias("publish-calendar"), "publish");
  assert.equal(resolveSociviRouteAlias("flow-studio"), "workflows");
  assert.equal(resolveSociviRouteAlias("inbox-crm"), "inbox");
  assert.equal(resolveSociviRouteAlias("analytics-revenue"), "analytics");
  assert.equal(resolveSociviRouteAlias("planning"), "calendar");
  assert.equal(resolveSociviRouteAlias("publishing"), "publish");
  assert.equal(resolveSociviRouteAlias("engagement"), "inbox");
  assert.equal(resolveSociviRouteAlias("brand-management"), "brand");
  assert.equal(resolveSociviRouteAlias("team-permissions"), "team");
});

test("V2.5 MP54: Safe local backup & preference helpers strip secrets on export/import", () => {
  // Reject secret-named preference keys immediately
  assert.equal(saveSafePreference("apiKey", "should-reject"), false);
  assert.equal(saveSafePreference("access_token", "should-reject"), false);
  assert.equal(saveSafePreference("password", "should-reject"), false);

  const exported = createSanitizedBackupPayload("roar-coffee-pilot", {
    brandName: "ROAR Coffee",
    apiKey: "LEAK_1",
    nested: {
      note: "Safe note",
      clientSecret: "LEAK_2",
      authorization: "Bearer LEAK_3",
      password: "LEAK_4",
      credentials: { token: "LEAK_5" },
    },
    items: [{ title: "Post 1", private_key: "LEAK_6" }],
  });

  assert.equal(exported.format, "socivi-local-backup-v1");
  assert.equal(exported.storageMode, "browser_local_manual_only");
  assert.equal(exported.secretsStripped, true);

  const serialized = JSON.stringify(exported);
  for (const leak of ["LEAK_1", "LEAK_2", "LEAK_3", "LEAK_4", "LEAK_5", "LEAK_6"]) {
    assert.equal(serialized.includes(leak), false, `Expected ${leak} to be stripped`);
  }
  assert.ok(serialized.includes("Safe note"));

  // Parse strips injected secrets on import too
  const tamperJson = JSON.stringify({
    ...exported,
    data: { note: "Imported ok", accessToken: "IMPORT_LEAK" },
  });
  const parsed = parseSanitizedBackupPayload(tamperJson);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(JSON.stringify(parsed.payload).includes("IMPORT_LEAK"), false);
    assert.equal(parsed.payload.data.note, "Imported ok");
  }

  assert.equal(parseSanitizedBackupPayload("not-json").ok, false);
  assert.equal(parseSanitizedBackupPayload(JSON.stringify({ format: "wrong" })).ok, false);
});

test("V2.5 MP52/MP54: V24OperationalStore schemaVersion 5 persists manualAnalyticsReports across reload", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "socivi-v25-"));
  const filePath = path.join(dir, "ops.json");
  try {
    // Seed a legacy schemaVersion 4 snapshot first to confirm non-destructive upgrade
    fs.writeFileSync(
      filePath,
      JSON.stringify({
        schemaVersion: 4,
        lastSuccessfulWriteAt: null,
        manualConfirmations: [],
        workerHeartbeats: {},
        approvalRequests: [],
        campaignPlans: [],
        brandKnowledge: [],
        factoryBatches: [],
        migrationHistory: [],
      }),
      "utf-8",
    );

    const store = new V24OperationalStore({ filePath });
    const created = store.recordManualAnalyticsReport({
      workspaceId: "roar-coffee-pilot",
      brandId: "roar",
      channel: "facebook_pages",
      periodLabel: "2026-W51",
      reach: 4200,
      engagement: 315,
      clicks: 84,
      leads: 7,
      recordedBy: "operator",
      notes: "Exported from Meta Business Suite CSV manually",
    });
    assert.equal(created.source, "MANUAL_REPORTED");

    const diskJson = JSON.parse(fs.readFileSync(filePath, "utf-8")) as { schemaVersion: number };
    assert.equal(diskJson.schemaVersion, 5);

    // Reload from disk in fresh instance
    const reloaded = new V24OperationalStore({ filePath });
    const list = reloaded.listManualAnalyticsReports("roar-coffee-pilot");
    assert.equal(list.length, 1);
    assert.equal(list[0].reach, 4200);
    assert.equal(list[0].source, "MANUAL_REPORTED");
    assert.equal(reloaded.listManualAnalyticsReports("nexo-pilot").length, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("V2.5 MP43: Design system CSS enforces flat colors, dark variant & reduced motion", () => {
  const css = fs.readFileSync(path.resolve("src/index.css"), "utf-8");
  assert.ok(css.includes("@custom-variant dark"));
  assert.ok(css.includes("prefers-reduced-motion"));
  assert.ok(css.includes("--socivi-navy: #101c35"));
  assert.ok(css.includes("--socivi-teal: #2dd4bf"));
  assert.ok(css.includes("--socivi-indigo: #6366f1"));
  assert.equal(/linear-gradient|radial-gradient|conic-gradient/i.test(css), false);
});

test("V2.5 MP45/MP50/MP52/MP54: /api/socivi/v25 HTTP endpoints respond with honest scoped payloads", async () => {
  const port = "3096";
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
    assert.equal(ready, true, "Server failed to start on port 3096");

    // 1. Aggregated dashboard
    const dashRes = await fetch(`${base}/api/socivi/v25/dashboard?window=month`, { headers: wsHeaders });
    assert.equal(dashRes.status, 200);
    const dash = (await dashRes.json()) as {
      version: string;
      billingEnabled: boolean;
      dataHonesty: string;
      setupChecklist: { totalCount: number };
      notifications: unknown[];
    };
    assert.equal(dash.version, "2.10.0-rc.1");
    assert.equal(dash.billingEnabled, false);
    assert.equal(dash.dataHonesty, "REAL_WORKSPACE_RECORDS");
    assert.equal(dash.setupChecklist.totalCount, 5);
    assert.ok(Array.isArray(dash.notifications));

    // 2. Unauthorized arbitrary workspace blocked
    const denied = await fetch(`${base}/api/socivi/v25/dashboard`, {
      headers: { "x-workspace-id": "unlisted-tenant-xyz" },
    });
    assert.equal(denied.status, 403);

    // 3. Persistence matrix
    const matRes = await fetch(`${base}/api/socivi/v25/persistence-matrix`, { headers: wsHeaders });
    assert.equal(matRes.status, 200);
    const mat = (await matRes.json()) as { entities: Array<{ entity: string }> };
    assert.ok(mat.entities.length >= 6);

    // 4. Lifecycle summary
    const lcRes = await fetch(`${base}/api/socivi/v25/content/lifecycle-summary`, { headers: wsHeaders });
    assert.equal(lcRes.status, 200);
    const lc = (await lcRes.json()) as { counts: Record<string, number> };
    assert.equal(Object.keys(lc.counts).length, 12);

    // 5. Planning gaps
    const gapRes = await fetch(`${base}/api/socivi/v25/planning/gaps?days=14`, { headers: wsHeaders });
    assert.equal(gapRes.status, 200);
    const gaps = (await gapRes.json()) as { windowDays: number; gapDates: string[] };
    assert.equal(gaps.windowDays, 14);
    assert.ok(Array.isArray(gaps.gapDates));

    // 6. Manual analytics reporting POST + GET
    const postRpt = await fetch(`${base}/api/socivi/v25/analytics/manual-report`, {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({
        brandId: "roar",
        channel: "instagram_professional",
        periodLabel: "2026-W51",
        reach: 1800,
        engagement: 120,
      }),
    });
    assert.equal(postRpt.status, 201);
    const getRpt = await fetch(`${base}/api/socivi/v25/analytics/manual-report`, { headers: wsHeaders });
    assert.equal(getRpt.status, 200);
    const rptData = (await getRpt.json()) as { sourceLabel: string; externalAnalyticsConnected: boolean; items: unknown[] };
    assert.equal(rptData.sourceLabel, "MANUAL_REPORTED");
    assert.equal(rptData.externalAnalyticsConnected, false);
    assert.ok(rptData.items.length >= 1);

    // 7. Team roles (experience modes never bypass auth)
    const teamRes = await fetch(`${base}/api/socivi/v25/team/roles`, { headers: wsHeaders });
    assert.equal(teamRes.status, 200);
    const team = (await teamRes.json()) as { experienceModesBypassAuth: boolean; roles: unknown[] };
    assert.equal(team.experienceModesBypassAuth, false);
    assert.equal(team.roles.length, 5);

    // Clean exit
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
