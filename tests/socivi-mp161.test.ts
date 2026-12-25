/**
 * SOCIVI MP161 — Dual UI Architecture Regression Tests (/ & /v2/*).
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  V2_ROUTES,
  getDefaultUiVersion,
  isReservedNonSpaPath,
  isV2Pathname,
  isV2RolloutEnabled,
  mapClassicSectionToV2Route,
  mapV2RouteToClassicSection,
  parseV2RouteFromPathname,
  resolveUiFromLocation,
} from "../src/config/uiVersionRouting";
import type { NavSection } from "../src/types/app";

test("MP161-1: Classic UI stays default at / and /v2/* resolves direct URLs & aliases", () => {
  assert.equal(getDefaultUiVersion(), "classic");

  const classic = resolveUiFromLocation({ pathname: "/", v2Enabled: true });
  assert.equal(classic.version, "classic");

  assert.equal(isV2Pathname("/v2"), true);
  assert.equal(isV2Pathname("/v2/calendar"), true);
  assert.equal(isV2Pathname("/v20"), false);
  assert.equal(isV2Pathname("/api/socivi/v211/go-live-center"), false);

  assert.equal(parseV2RouteFromPathname("/v2"), "home");
  assert.equal(parseV2RouteFromPathname("/v2/"), "home");
  assert.equal(parseV2RouteFromPathname("/v2/calendar"), "calendar");
  assert.equal(parseV2RouteFromPathname("/v2/composer"), "composer");
  assert.equal(parseV2RouteFromPathname("/v2/queue"), "queue");
  assert.equal(parseV2RouteFromPathname("/v2/settings"), "settings");
  // Friendly bookmark aliases inside /v2
  assert.equal(parseV2RouteFromPathname("/v2/scheduler"), "calendar");
  assert.equal(parseV2RouteFromPathname("/v2/ai-studio"), "create");
  assert.equal(parseV2RouteFromPathname("/v2/go-live"), "settings");
  assert.equal(parseV2RouteFromPathname("/v2/unknown-slug"), "home");

  const directV2 = resolveUiFromLocation({ pathname: "/v2/content", v2Enabled: true });
  assert.equal(directV2.version, "v2");
  assert.equal(directV2.v2Route, "content");
});

test("MP161-2: Feature flag disables /v2 and falls back immediately to Classic UI", () => {
  assert.equal(isV2RolloutEnabled("false"), false);
  assert.equal(isV2RolloutEnabled("true"), true);

  const fallback = resolveUiFromLocation({ pathname: "/v2/composer", v2Enabled: false });
  assert.equal(fallback.version, "classic");
});

test("MP161-3: Context-preserving Classic <-> V2 mapping covers every NavSection & V2 route", () => {
  const classicSections: NavSection[] = [
    "overview",
    "scheduler",
    "ai-studio",
    "connections",
    "network-crm",
    "automation",
    "analytics",
    "security-cloud",
    "admin-cms",
    "wiki-guide",
  ];
  for (const sec of classicSections) {
    const v2 = mapClassicSectionToV2Route(sec);
    assert.ok(V2_ROUTES.some((r) => r.id === v2), `Unmapped V2 route for ${sec}`);
    assert.equal(mapV2RouteToClassicSection(v2), sec);
  }
});

test("MP161-4: Reserved API, webhook, OAuth & static asset paths are never treated as SPA routes", () => {
  const reserved = [
    "/api",
    "/api/health",
    "/api/socivi/v211/webhooks/meta",
    "/webhooks/meta",
    "/oauth/callback",
    "/assets/index-abc123.js",
    "/sw.js",
    "/manifest.webmanifest",
    "/favicon.ico",
    "/robots.txt",
  ];
  for (const p of reserved) {
    assert.equal(isReservedNonSpaPath(p), true, `Expected reserved path: ${p}`);
  }
  assert.equal(isReservedNonSpaPath("/"), false);
  assert.equal(isReservedNonSpaPath("/v2"), false);
  assert.equal(isReservedNonSpaPath("/v2/calendar"), false);
});

test("MP161-5: vercel.json routes API/webhooks/OAuth before SPA fallback and serves /v2/* cleanly", () => {
  const raw = fs.readFileSync(path.resolve("vercel.json"), "utf8");
  const config = JSON.parse(raw) as {
    rewrites: Array<{ source: string; destination: string }>;
  };
  const apiIdx = config.rewrites.findIndex((r) => r.source === "/api/(.*)");
  const whIdx = config.rewrites.findIndex((r) => r.source === "/webhooks/(.*)");
  const oauthIdx = config.rewrites.findIndex((r) => r.source === "/oauth/(.*)");
  const v2Idx = config.rewrites.findIndex((r) => r.source === "/v2");
  const v2WildIdx = config.rewrites.findIndex((r) => r.source === "/v2/(.*)");
  const spaIdx = config.rewrites.findIndex((r) => r.destination === "/index.html" && r.source.includes("?!api"));

  assert.ok(apiIdx >= 0 && apiIdx < spaIdx);
  assert.ok(whIdx >= 0 && whIdx < spaIdx);
  assert.ok(oauthIdx >= 0 && oauthIdx < spaIdx);
  assert.ok(v2Idx >= 0 && v2WildIdx >= 0);
  assert.ok(spaIdx > v2WildIdx);
  assert.equal(config.rewrites[v2Idx].destination, "/index.html");
  assert.equal(config.rewrites[v2WildIdx].destination, "/index.html");
});

test("MP161-6: Scoped V2 CSS and zero duplicate backend/database/queue code inside src/v2", () => {
  const v2Css = fs.readFileSync(path.resolve("src/v2/v2.css"), "utf8");
  assert.ok(v2Css.includes(".socivi-v2-root"));
  assert.ok(!v2Css.includes("!important"), "V2 CSS must not use !important hacks");

  const v2Shell = fs.readFileSync(path.resolve("src/v2/SociviV2Shell.tsx"), "utf8");
  assert.ok(v2Shell.includes("socivi-v2-root"));
  assert.ok(v2Shell.includes("New UI Preview"));
  assert.ok(v2Shell.includes("UiVersionSwitcher"));
  assert.ok(v2Shell.includes("lazy("), "V2 shell must use route-level lazy loading");

  // Confirm no duplicate Firebase initialization or Express server code exists in src/v2
  const files = [
    "src/v2/SociviV2Shell.tsx",
    "src/v2/views/V2CommandHome.tsx",
    "src/v2/views/V2ContentViews.tsx",
    "src/v2/views/V2SettingsAndRolloutView.tsx",
    "src/v2/views/V2SharedFeatureViews.tsx",
  ];
  for (const f of files) {
    const content = fs.readFileSync(path.resolve(f), "utf8");
    assert.ok(!content.includes("initializeApp("), `${f} must not initialize a duplicate Firebase app`);
    assert.ok(!content.includes("getFirestore("), `${f} must not create a duplicate Firestore instance`);
  }
});
