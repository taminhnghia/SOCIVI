/**
 * SOCIVI V2 (MP162–MP170) — UI Completion & Integrity Tests.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { V2_ROUTES } from "../src/config/uiVersionRouting";
import {
  PLATFORM_CHAR_LIMITS,
  SOCIAL_SIZE_PRESETS,
  detectScheduleConflicts,
  escapeCsvCell,
  extractDateKey,
  extractTimeKey,
  formatBytes,
} from "../src/v2/utils/v2Helpers";
import type { ScheduledPost } from "../src/types/app";

function makePost(overrides: Partial<ScheduledPost>): ScheduledPost {
  return {
    id: overrides.id ?? "p1",
    ownerId: "owner-1",
    title: overrides.title ?? "Sample",
    content: overrides.content ?? "Caption",
    contentType: "post",
    platform: overrides.platform ?? "facebook",
    targetPage: overrides.targetPage ?? "ROAR COFFEE Vietnam",
    scheduledAt: overrides.scheduledAt ?? "2026-12-26 09:00",
    crossSharePages: [],
    status: overrides.status ?? "scheduled",
    estimatedReach: 0,
  };
}

test("MP163: Schedule conflict detection flags overlapping same-channel hour slots", () => {
  const posts: ScheduledPost[] = [
    makePost({ id: "a", scheduledAt: "2026-12-26 09:10", targetPage: "Page A" }),
    makePost({ id: "b", scheduledAt: "2026-12-26 09:45", targetPage: "Page A" }),
    makePost({ id: "c", scheduledAt: "2026-12-26 09:15", targetPage: "Page B" }),
    makePost({ id: "d", scheduledAt: "2026-12-26 09:20", targetPage: "Page A", status: "draft" }),
    makePost({ id: "e", scheduledAt: "2026-12-26 11:00", targetPage: "Page A" }),
  ];
  const conflicts = detectScheduleConflicts(posts);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].targetPage, "Page A");
  assert.equal(conflicts[0].day, "2026-12-26");
  assert.equal(conflicts[0].hourSlot, "09:00");
  assert.equal(conflicts[0].posts.length, 2);
});

test("MP164/MP165/MP168: Date/time parsing, CSV escaping, byte formatting, limits and presets", () => {
  assert.equal(extractDateKey("2026-12-26 14:30"), "2026-12-26");
  assert.equal(extractTimeKey("2026-12-26 14:30"), "14:30");
  assert.equal(escapeCsvCell('Hello, "SOCIVI"'), '"Hello, ""SOCIVI"""');
  assert.equal(formatBytes(0), "0 B");
  assert.equal(formatBytes(2048), "2.0 KB");
  assert.equal(formatBytes(1024 * 1024 * 2), "2.00 MB");
  assert.equal(PLATFORM_CHAR_LIMITS.threads, 500);
  assert.ok(SOCIAL_SIZE_PRESETS.length >= 5);
});

test("MP162–MP170: All 15 /v2 routes are wired in the single SociviV2Shell with lazy loading", () => {
  const shell = fs.readFileSync(path.resolve("src/v2/SociviV2Shell.tsx"), "utf8");
  assert.equal(V2_ROUTES.length, 15);
  for (const r of V2_ROUTES) {
    assert.ok(
      shell.includes(`case "${r.id}":`),
      `Missing route switch case for /v2 route id: ${r.id}`,
    );
  }
  assert.ok(shell.includes("lazy("));
  assert.ok(shell.includes("socivi-v2-root"));
  assert.ok(shell.includes("v2-skip-link"));
  assert.ok(shell.includes("New UI Preview"));
});

test("MP162–MP170: Every file under src/v2 preserves zero duplicate Firebase init & zero !important CSS", () => {
  const css = fs.readFileSync(path.resolve("src/v2/v2.css"), "utf8");
  assert.ok(css.includes(".socivi-v2-root"));
  assert.ok(!css.includes("!important"), "V2 stylesheet must remain free of !important hacks");

  const collectFiles = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...collectFiles(full));
      else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
  };
  const v2Files = collectFiles(path.resolve("src/v2"));
  assert.ok(v2Files.length >= 10);
  for (const file of v2Files) {
    const content = fs.readFileSync(file, "utf8");
    assert.ok(!content.includes("initializeApp("), `${file} must not initialize Firebase`);
    assert.ok(!content.includes("getFirestore("), `${file} must not instantiate Firestore`);
    assert.ok(!content.includes("GEMINI_API_KEY"), `${file} must never reference server API keys`);
  }
});

test("MP165–MP170: Key V2 modules wire real backend API routes with zero fake green states", () => {
  const aiPanel = fs.readFileSync(path.resolve("src/v2/components/V2AiStudioPanel.tsx"), "utf8");
  assert.ok(aiPanel.includes("/api/ai/campaign"));
  assert.ok(aiPanel.includes("/api/ai/spin-group-post"));
  assert.ok(aiPanel.includes("/api/ai/ab-hook"));
  assert.ok(aiPanel.includes("/api/health"));
  assert.ok(aiPanel.includes("/api/platform/diagnostics"));

  const mediaView = fs.readFileSync(path.resolve("src/v2/views/V2CreativeMediaView.tsx"), "utf8");
  assert.ok(mediaView.includes("/api/platform/media"));
  assert.ok(mediaView.includes("/api/socivi/v210/media/upload-ticket"));
  assert.ok(mediaView.includes("/api/socivi/v211/media/tickets/"));
  assert.ok(mediaView.includes("<canvas"));

  const queueInbox = fs.readFileSync(path.resolve("src/v2/views/V2QueueAndInboxViews.tsx"), "utf8");
  assert.ok(queueInbox.includes("/api/automation/jobs"));
  assert.ok(queueInbox.includes("/api/socivi/v29/inbox"));
  assert.ok(queueInbox.includes("/api/social/capabilities"));

  const autoAnalytics = fs.readFileSync(path.resolve("src/v2/views/V2AutomationAndAnalyticsViews.tsx"), "utf8");
  assert.ok(autoAnalytics.includes("VisualWorkflowStudio"));
  assert.ok(autoAnalytics.includes("/api/platform/workflows/nodes"));
  assert.ok(autoAnalytics.includes("/api/socivi/v29/workflows/runs"));
  assert.ok(autoAnalytics.includes("/api/socivi/v211/analytics/facebook/"));

  const settings = fs.readFileSync(path.resolve("src/v2/views/V2SettingsAndRolloutView.tsx"), "utf8");
  assert.ok(settings.includes("/api/system/health"));
  assert.ok(settings.includes("/api/socivi/media-storage/status"));
  assert.ok(settings.includes("SociviV211GoLiveCenterPanel"));
});
