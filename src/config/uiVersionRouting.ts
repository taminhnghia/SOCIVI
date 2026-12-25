/**
 * SOCIVI MP161 — Dual UI Architecture Routing, Context Mapping & Rollout Controls.
 *
 * Keeps the Classic UI as the default at `/` and exposes the redesigned
 * Social Workspace at `/v2` and `/v2/*` sharing the exact same backend,
 * authentication, Firebase/Firestore state, queues, and workers.
 *
 * Note: `/v2` represents the second-generation UI independently of the
 * internal application release version (2.11.0-rc.1).
 */
import type { NavSection } from "../types/app";

export type UiVersion = "classic" | "v2";

export type V2RouteId =
  | "home"
  | "calendar"
  | "content"
  | "composer"
  | "create"
  | "media"
  | "queue"
  | "inbox"
  | "automation"
  | "analytics"
  | "brands"
  | "connections"
  | "team"
  | "settings"
  | "help";

export interface V2RouteDef {
  id: V2RouteId;
  path: string;
  section: "workspace" | "production" | "growth" | "admin";
  labelVi: string;
  labelEn: string;
  /** Equivalent Classic NavSection used when switching UI without losing context. */
  classicSection: NavSection;
  /** Underlying RBAC section checked against the shared server/app role policy. */
  rbacSection: NavSection;
}

export const V2_ROUTES: readonly V2RouteDef[] = [
  { id: "home", path: "/v2", section: "workspace", labelVi: "Tổng quan", labelEn: "Home", classicSection: "overview", rbacSection: "overview" },
  { id: "calendar", path: "/v2/calendar", section: "workspace", labelVi: "Lịch nội dung", labelEn: "Calendar", classicSection: "scheduler", rbacSection: "scheduler" },
  { id: "content", path: "/v2/content", section: "workspace", labelVi: "Kho nội dung", labelEn: "Content", classicSection: "scheduler", rbacSection: "scheduler" },
  { id: "composer", path: "/v2/composer", section: "workspace", labelVi: "Soạn bài nhanh", labelEn: "Composer", classicSection: "scheduler", rbacSection: "scheduler" },
  { id: "create", path: "/v2/create", section: "production", labelVi: "Creative Studio", labelEn: "Creative Studio", classicSection: "ai-studio", rbacSection: "ai-studio" },
  { id: "media", path: "/v2/media", section: "production", labelVi: "Thư viện Media", labelEn: "Media Library", classicSection: "ai-studio", rbacSection: "ai-studio" },
  { id: "queue", path: "/v2/queue", section: "production", labelVi: "Hàng đợi đăng", labelEn: "Publishing Queue", classicSection: "scheduler", rbacSection: "scheduler" },
  { id: "inbox", path: "/v2/inbox", section: "growth", labelVi: "Hộp thư & Leads", labelEn: "Inbox & Leads", classicSection: "network-crm", rbacSection: "network-crm" },
  { id: "automation", path: "/v2/automation", section: "growth", labelVi: "Tự động hóa", labelEn: "Automation", classicSection: "automation", rbacSection: "automation" },
  { id: "analytics", path: "/v2/analytics", section: "growth", labelVi: "Phân tích", labelEn: "Analytics", classicSection: "analytics", rbacSection: "analytics" },
  { id: "brands", path: "/v2/brands", section: "admin", labelVi: "Thương hiệu", labelEn: "Brands", classicSection: "admin-cms", rbacSection: "admin-cms" },
  { id: "connections", path: "/v2/connections", section: "admin", labelVi: "Kết nối kênh", labelEn: "Connections", classicSection: "connections", rbacSection: "connections" },
  { id: "team", path: "/v2/team", section: "admin", labelVi: "Nhóm & Quyền", labelEn: "Team & Roles", classicSection: "admin-cms", rbacSection: "admin-cms" },
  { id: "settings", path: "/v2/settings", section: "admin", labelVi: "Cài đặt & Go-Live", labelEn: "Settings & Go-Live", classicSection: "security-cloud", rbacSection: "security-cloud" },
  { id: "help", path: "/v2/help", section: "admin", labelVi: "Trợ giúp", labelEn: "Help Center", classicSection: "wiki-guide", rbacSection: "wiki-guide" },
] as const;

export const UI_PREFERENCE_STORAGE_KEY = "socivi_ui_version_pref";
export const V2_FEATURE_FLAG_STORAGE_KEY = "socivi_v2_ui_rollout_enabled";

const RESERVED_NON_SPA_PREFIXES = [
  "/api/",
  "/api",
  "/webhooks/",
  "/oauth/",
  "/assets/",
] as const;

const RESERVED_NON_SPA_EXACT = new Set([
  "/sw.js",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/favicon.svg",
  "/robots.txt",
]);

/** Returns true for backend, webhook, OAuth, or static asset paths that must never be handled by SPA routing. */
export function isReservedNonSpaPath(pathname: string): boolean {
  const clean = (pathname || "/").split("?")[0].split("#")[0];
  if (RESERVED_NON_SPA_EXACT.has(clean)) return true;
  if (clean.startsWith("/assets/")) return true;
  if (clean === "/api" || clean.startsWith("/api/")) return true;
  if (clean === "/webhooks" || clean.startsWith("/webhooks/")) return true;
  if (clean === "/oauth" || clean.startsWith("/oauth/")) return true;
  for (const prefix of RESERVED_NON_SPA_PREFIXES) {
    if (clean === prefix) return true;
  }
  return false;
}

export function isV2Pathname(pathname: string): boolean {
  const clean = (pathname || "/").split("?")[0].split("#")[0];
  return clean === "/v2" || clean.startsWith("/v2/");
}

export function parseV2RouteFromPathname(pathname: string): V2RouteId {
  const clean = (pathname || "/v2").split("?")[0].split("#")[0].replace(/\/+$/, "") || "/v2";
  if (clean === "/v2") return "home";
  const found = V2_ROUTES.find((r) => r.path === clean);
  if (found) return found.id;
  // Friendly aliases for bookmarks or deep links inside /v2/*
  const slug = clean.replace(/^\/v2\//, "").split("/")[0];
  const aliasMap: Record<string, V2RouteId> = {
    overview: "home",
    dashboard: "home",
    scheduler: "calendar",
    schedule: "calendar",
    compose: "composer",
    publish: "queue",
    "ai-studio": "create",
    studio: "create",
    "network-crm": "inbox",
    crm: "inbox",
    leads: "inbox",
    workflows: "automation",
    "brand-management": "brands",
    "admin-cms": "brands",
    integrations: "connections",
    "security-cloud": "settings",
    "go-live": "settings",
    "wiki-guide": "help",
  };
  return aliasMap[slug] ?? "home";
}

export function getV2RouteDef(routeId: V2RouteId): V2RouteDef {
  return V2_ROUTES.find((r) => r.id === routeId) ?? V2_ROUTES[0];
}

export function mapClassicSectionToV2Route(section: NavSection): V2RouteId {
  const mapping: Record<NavSection, V2RouteId> = {
    overview: "home",
    scheduler: "calendar",
    "ai-studio": "create",
    connections: "connections",
    "network-crm": "inbox",
    automation: "automation",
    analytics: "analytics",
    "security-cloud": "settings",
    "admin-cms": "brands",
    "wiki-guide": "help",
  };
  return mapping[section] ?? "home";
}

export function mapV2RouteToClassicSection(routeId: V2RouteId): NavSection {
  return getV2RouteDef(routeId).classicSection;
}

export function getDefaultUiVersion(): UiVersion {
  return "classic";
}

export function isV2RolloutEnabled(envValue?: string): boolean {
  const envFlag =
    envValue !== undefined
      ? envValue
      : typeof import.meta !== "undefined" && import.meta.env
        ? String(import.meta.env.VITE_SOCIVI_V2_UI_ENABLED ?? "")
        : "";
  if (envFlag.trim().toLowerCase() === "false") return false;
  if (typeof window === "undefined") return true;
  try {
    const stored = window.localStorage.getItem(V2_FEATURE_FLAG_STORAGE_KEY);
    if (stored === "false") return false;
  } catch {
    // Ignore storage access errors
  }
  return true;
}

export function setV2RolloutEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(V2_FEATURE_FLAG_STORAGE_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage access errors
  }
}

export function loadUiPreference(): UiVersion {
  if (typeof window === "undefined") return "classic";
  try {
    const val = window.localStorage.getItem(UI_PREFERENCE_STORAGE_KEY);
    return val === "v2" ? "v2" : "classic";
  } catch {
    return "classic";
  }
}

export function saveUiPreference(version: UiVersion): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(UI_PREFERENCE_STORAGE_KEY, version);
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Resolves which UI version should render for a given URL pathname and rollout flag.
 * Classic UI always stays the default on `/`, while `/v2` and `/v2/*` activate V2
 * whenever rollout is enabled (otherwise falls back cleanly to Classic).
 */
export function resolveUiFromLocation(input: {
  pathname: string;
  v2Enabled: boolean;
}): { version: UiVersion; v2Route: V2RouteId } {
  if (isV2Pathname(input.pathname) && input.v2Enabled) {
    return {
      version: "v2",
      v2Route: parseV2RouteFromPathname(input.pathname),
    };
  }
  return {
    version: "classic",
    v2Route: "home",
  };
}
