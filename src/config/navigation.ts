/**
 * SOCIVI V2.5.0-rc.1 — Canonical Navigation & Experience Modes (MP44).
 *
 * 8 Primary Workspaces:
 *   1. Home / Tổng quan
 *   2. Planning / Kế hoạch (Calendar, Campaigns, Series & Content Gaps)
 *   3. Content / Nội dung (Canonical Content Hub, Magic Import 4.0, Media Library)
 *   4. Creative Studio / Sáng tạo (Content, Image, Video, Templates)
 *   5. Publishing / Xuất bản (OnePost 4.0, Manual Publishing Workbench, Approvals)
 *   6. Engagement / Tương tác (Unified Inbox, Lead CRM & ERP Handoff)
 *   7. Automation / Tự động hóa (Simple WHEN→CONDITION→ACTION, XYFlow Builder, Templates, AI Workforce)
 *   8. Analytics / Phân tích (Honest Metrics, Source Timestamps, Manual Reporting)
 *
 * 6 Administration Workspaces:
 *   - Brand Management
 *   - Connections
 *   - Workspace Settings
 *   - Team & Permissions
 *   - Agency Center
 *   - Help Center
 *
 * Experience modes (Simple, Professional, Agency) are presentation preferences only —
 * NEVER authorization mechanisms. All V2.0–V2.4 route IDs remain valid deep-link aliases.
 */
export type SociviExperienceMode = "simple" | "professional" | "agency";

export type SociviPrimaryNavId =
  | "home"
  | "planning"
  | "content"
  | "creative-studio"
  | "publishing"
  | "engagement"
  | "automation"
  | "analytics"
  | "brand-management"
  | "connections"
  | "settings"
  | "team-permissions"
  | "agency-center"
  | "help-center";

export type SociviSubViewId =
  | "overview"
  | "calendar"
  | "campaigns"
  | "content"
  | "magic-upload"
  | "media"
  | "ai-studio"
  | "brand"
  | "publish"
  | "manual-publish"
  | "approvals"
  | "inbox"
  | "commerce"
  | "workflows"
  | "templates"
  | "ai-agents"
  | "analytics"
  | "integrations"
  | "settings"
  | "team"
  | "agency"
  | "help";

export interface SociviSubTab {
  id: SociviSubViewId;
  vi: string;
  en: string;
  modes: SociviExperienceMode[];
}

export interface SociviPrimaryNavItem {
  id: SociviPrimaryNavId;
  section: "primary" | "admin";
  vi: string;
  en: string;
  modes: SociviExperienceMode[];
  defaultSubView: SociviSubViewId;
  subTabs: SociviSubTab[];
}

export const SOCIVI_PRIMARY_NAV: readonly SociviPrimaryNavItem[] = [
  {
    id: "home",
    section: "primary",
    vi: "Tổng quan",
    en: "Home",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "overview",
    subTabs: [
      { id: "overview", vi: "Trung tâm điều hành", en: "Command Center", modes: ["simple", "professional", "agency"] },
    ],
  },
  {
    id: "planning",
    section: "primary",
    vi: "Kế hoạch",
    en: "Planning",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "calendar",
    subTabs: [
      { id: "calendar", vi: "Lịch nội dung", en: "Calendar", modes: ["simple", "professional", "agency"] },
      { id: "campaigns", vi: "Chiến dịch & Chuỗi bài", en: "Campaigns & Series", modes: ["simple", "professional", "agency"] },
    ],
  },
  {
    id: "content",
    section: "primary",
    vi: "Nội dung",
    en: "Content",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "content",
    subTabs: [
      { id: "content", vi: "Kho nội dung chuẩn", en: "Canonical Content Hub", modes: ["simple", "professional", "agency"] },
      { id: "magic-upload", vi: "Magic Import 4.0", en: "Magic Import 4.0", modes: ["simple", "professional", "agency"] },
      { id: "media", vi: "Thư viện Media", en: "Media Library", modes: ["simple", "professional", "agency"] },
    ],
  },
  {
    id: "creative-studio",
    section: "primary",
    vi: "Sáng tạo",
    en: "Creative Studio",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "ai-studio",
    subTabs: [
      { id: "ai-studio", vi: "Nội dung, Ảnh, Video & Mẫu", en: "Content, Image, Video & Templates", modes: ["simple", "professional", "agency"] },
    ],
  },
  {
    id: "publishing",
    section: "primary",
    vi: "Xuất bản",
    en: "Publishing",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "publish",
    subTabs: [
      { id: "publish", vi: "OnePost 4.0", en: "OnePost 4.0", modes: ["simple", "professional", "agency"] },
      { id: "manual-publish", vi: "Đăng thủ công", en: "Manual Workbench", modes: ["simple", "professional", "agency"] },
      { id: "approvals", vi: "Kiểm duyệt", en: "Approvals", modes: ["simple", "professional", "agency"] },
    ],
  },
  {
    id: "engagement",
    section: "primary",
    vi: "Tương tác",
    en: "Engagement",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "inbox",
    subTabs: [
      { id: "inbox", vi: "Hộp thư hợp nhất", en: "Social Inbox", modes: ["simple", "professional", "agency"] },
      { id: "commerce", vi: "Khách hàng & ERP", en: "Leads & CRM", modes: ["professional", "agency"] },
    ],
  },
  {
    id: "automation",
    section: "primary",
    vi: "Tự động hóa",
    en: "Automation",
    modes: ["professional", "agency"],
    defaultSubView: "workflows",
    subTabs: [
      { id: "workflows", vi: "Đơn giản & Flow Builder", en: "Simple & Flow Builder", modes: ["professional", "agency"] },
      { id: "templates", vi: "Mẫu tự động hóa", en: "Templates", modes: ["professional", "agency"] },
      { id: "ai-agents", vi: "Vai trò AI", en: "AI Workforce", modes: ["professional", "agency"] },
    ],
  },
  {
    id: "analytics",
    section: "primary",
    vi: "Phân tích",
    en: "Analytics",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "analytics",
    subTabs: [
      { id: "analytics", vi: "Hiệu suất & Báo cáo", en: "Performance & Reporting", modes: ["simple", "professional", "agency"] },
    ],
  },
  {
    id: "brand-management",
    section: "admin",
    vi: "Thương hiệu",
    en: "Brand Management",
    modes: ["professional", "agency"],
    defaultSubView: "brand",
    subTabs: [
      { id: "brand", vi: "Brand DNA & Tri thức", en: "Brand DNA & Knowledge", modes: ["professional", "agency"] },
    ],
  },
  {
    id: "connections",
    section: "admin",
    vi: "Kết nối",
    en: "Connections",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "integrations",
    subTabs: [
      { id: "integrations", vi: "Tài khoản & Hệ sinh thái", en: "Accounts & Ecosystem", modes: ["simple", "professional", "agency"] },
    ],
  },
  {
    id: "settings",
    section: "admin",
    vi: "Cài đặt",
    en: "Workspace Settings",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "settings",
    subTabs: [
      { id: "settings", vi: "Hệ thống, Dữ liệu & Sao lưu", en: "System, Data & Backups", modes: ["simple", "professional", "agency"] },
    ],
  },
  {
    id: "team-permissions",
    section: "admin",
    vi: "Nhóm & Quyền",
    en: "Team & Permissions",
    modes: ["professional", "agency"],
    defaultSubView: "team",
    subTabs: [
      { id: "team", vi: "Thành viên & Vai trò", en: "Members & Roles", modes: ["professional", "agency"] },
    ],
  },
  {
    id: "agency-center",
    section: "admin",
    vi: "Agency Center",
    en: "Agency Center",
    modes: ["agency"],
    defaultSubView: "agency",
    subTabs: [
      { id: "agency", vi: "Đa công ty & 15 Pilot", en: "Multi-Brand & 15 Pilots", modes: ["agency"] },
    ],
  },
  {
    id: "help-center",
    section: "admin",
    vi: "Trợ giúp",
    en: "Help Center",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "help",
    subTabs: [
      { id: "help", vi: "Hướng dẫn & Phím tắt", en: "Guides & Shortcuts", modes: ["simple", "professional", "agency"] },
    ],
  },
] as const;

export interface UniversalCreateOption {
  id: string;
  labelVi: string;
  labelEn: string;
  targetView: SociviSubViewId;
  shortcut?: string;
}

export const UNIVERSAL_CREATE_OPTIONS: readonly UniversalCreateOption[] = [
  { id: "create-post", labelVi: "Tạo bài đăng (3 bước)", labelEn: "Create post (3 steps)", targetView: "publish", shortcut: "P" },
  { id: "create-campaign", labelVi: "Tạo chiến dịch", labelEn: "Create campaign", targetView: "campaigns" },
  { id: "upload-content", labelVi: "Magic Import 4.0", labelEn: "Magic Import 4.0", targetView: "magic-upload", shortcut: "U" },
  { id: "generate-ai", labelVi: "Sáng tạo nội dung & ảnh", labelEn: "Open Creative Studio", targetView: "ai-studio" },
  { id: "create-automation", labelVi: "Tạo tự động hóa", labelEn: "Create automation", targetView: "workflows" },
  { id: "manual-publish", labelVi: "Mở bàn đăng thủ công", labelEn: "Manual publish package", targetView: "manual-publish" },
  { id: "submit-approval", labelVi: "Gửi duyệt Maker-Checker", labelEn: "Submit for approval", targetView: "approvals" },
];

export const EXPERIENCE_MODE_META: Record<SociviExperienceMode, { labelVi: string; labelEn: string; descVi: string; descEn: string }> = {
  simple: {
    labelVi: "Simple",
    labelEn: "Simple",
    descVi: "Tùy chọn hiển thị tinh gọn (không thay đổi phân quyền server)",
    descEn: "Minimal presentation preference (never changes server authorization)",
  },
  professional: {
    labelVi: "Pro",
    labelEn: "Professional",
    descVi: "Đầy đủ công cụ vận hành, tự động hóa, thương hiệu & nhóm",
    descEn: "Full operational, automation, brand & collaboration modules",
  },
  agency: {
    labelVi: "Agency",
    labelEn: "Agency",
    descVi: "Hiển thị thêm quản trị đa công ty, 15 pilot & báo cáo tổng hợp",
    descEn: "Adds multi-company, 15 pilot templates & consolidated reporting",
  },
};

/** Backward-compatible route alias resolution for V2.0–V2.4 deep links. */
export const LEGACY_VIEW_ALIASES: Record<string, SociviSubViewId> = {
  "content-hub": "content",
  "calendar-publisher": "publish",
  "social-inbox": "inbox",
  "social-crm": "commerce",
  "content-studio": "ai-studio",
  library: "content",
  "publish-calendar": "publish",
  "flow-studio": "workflows",
  "inbox-crm": "inbox",
  "analytics-revenue": "analytics",
  integrations: "integrations",
  planning: "calendar",
  publishing: "publish",
  engagement: "inbox",
  "brand-management": "brand",
  "team-permissions": "team",
};

export function resolveSociviRouteAlias(raw: string): SociviSubViewId {
  const known = new Set<string>(SOCIVI_PRIMARY_NAV.flatMap((n) => n.subTabs.map((t) => t.id)));
  if (known.has(raw)) return raw as SociviSubViewId;
  return LEGACY_VIEW_ALIASES[raw] ?? "overview";
}

export function findPrimaryNavForSubView(subView: SociviSubViewId): SociviPrimaryNavItem {
  return (
    SOCIVI_PRIMARY_NAV.find((item) => item.subTabs.some((t) => t.id === subView)) ??
    SOCIVI_PRIMARY_NAV[0]
  );
}
