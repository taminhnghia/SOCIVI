/**
 * Shared pure helpers for SOCIVI V2 views (MP163–MP170).
 * Keeps conflict detection, CSV/JSON export, and platform rules canonical.
 */
import type { ScheduledPost, SocialPlatform } from "../../types/app";

export const PLATFORM_CHAR_LIMITS: Record<SocialPlatform, number> = {
  facebook: 63206,
  instagram: 2200,
  tiktok: 2200,
  youtube: 5000,
  threads: 500,
  group: 63206,
};

export const PLATFORM_OPTIONS: readonly SocialPlatform[] = [
  "facebook",
  "instagram",
  "tiktok",
  "youtube",
  "threads",
  "group",
] as const;

export const SOCIAL_SIZE_PRESETS = [
  { id: "ig_square", label: "Instagram Square (1:1)", width: 1080, height: 1080, ratio: "1:1" },
  { id: "ig_portrait", label: "Instagram Portrait (4:5)", width: 1080, height: 1350, ratio: "4:5" },
  { id: "story_reels", label: "Story / Reels / TikTok (9:16)", width: 1080, height: 1920, ratio: "9:16" },
  { id: "yt_thumb", label: "YouTube / Landscape (16:9)", width: 1280, height: 720, ratio: "16:9" },
  { id: "fb_link", label: "Facebook Link Post (1.91:1)", width: 1200, height: 630, ratio: "16:9" },
] as const;

export interface ScheduleConflict {
  key: string;
  targetPage: string;
  day: string;
  hourSlot: string;
  posts: ScheduledPost[];
}

/** Parses YYYY-MM-DD from ScheduledPost.scheduledAt ("YYYY-MM-DD HH:mm" or ISO). */
export function extractDateKey(scheduledAt?: string): string {
  if (!scheduledAt) return "";
  const m = scheduledAt.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : "";
}

/** Parses HH:mm from ScheduledPost.scheduledAt. */
export function extractTimeKey(scheduledAt?: string): string {
  if (!scheduledAt) return "09:00";
  const m = scheduledAt.match(/(\d{2}:\d{2})/);
  return m ? m[1] : "09:00";
}

/** Detects same-channel schedule conflicts within the same day & hour bucket. */
export function detectScheduleConflicts(posts: ScheduledPost[]): ScheduleConflict[] {
  const buckets = new Map<string, ScheduledPost[]>();
  for (const p of posts) {
    if (p.status === "published" || p.status === "draft") continue;
    const day = extractDateKey(p.scheduledAt);
    if (!day) continue;
    const time = extractTimeKey(p.scheduledAt);
    const hour = time.slice(0, 2);
    const key = `${p.targetPage.toLowerCase()}::${day}::${hour}`;
    const list = buckets.get(key) ?? [];
    list.push(p);
    buckets.set(key, list);
  }
  const conflicts: ScheduleConflict[] = [];
  for (const [key, list] of buckets.entries()) {
    if (list.length > 1) {
      const [, day, hour] = key.split("::");
      conflicts.push({
        key,
        targetPage: list[0].targetPage,
        day,
        hourSlot: `${hour}:00`,
        posts: list,
      });
    }
  }
  return conflicts.sort((a, b) => a.day.localeCompare(b.day) || a.hourSlot.localeCompare(b.hourSlot));
}

export function formatIsoDateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function triggerBrowserDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function escapeCsvCell(value: unknown): string {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function statusLabelViEn(
  status: ScheduledPost["status"],
  lang: "vi" | "en",
): { label: string; tone: "neutral" | "accent" | "success" | "warning" } {
  switch (status) {
    case "draft":
      return { label: lang === "vi" ? "Nháp" : "Draft", tone: "neutral" };
    case "pending_approval":
      return { label: lang === "vi" ? "Chờ duyệt" : "Pending approval", tone: "warning" };
    case "scheduled":
      return { label: lang === "vi" ? "Đã lên lịch" : "Scheduled", tone: "accent" };
    case "published":
      return { label: lang === "vi" ? "Đã xuất bản" : "Published", tone: "success" };
  }
}

export function loadLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveLocalJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}
