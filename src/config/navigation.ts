/**
 * SOCIVI V2.3.0-rc.1 — Unified Intention-Based Navigation & Experience Modes (MP21).
 *
 * 8 Primary Navigation Workspaces:
 *   1. Home / Tổng quan
 *   2. Content Hub / Nội dung
 *   3. Creative Studio / Sáng tạo
 *   4. Calendar & Publisher / Lịch & Xuất bản
 *   5. Social Inbox / Tương tác
 *   6. Automation / Tự động hóa
 *   7. Social CRM / Khách hàng
 *   8. Analytics / Phân tích
 *
 * Administration Section:
 *   - Connections
 *   - Workspace Settings
 *   - Help Center
 *   - Agency Center (multi-brand presentation view; server always enforces authorization)
 *
 * Experience modes (Simple, Professional, Agency) are presentation preferences only —
 * NEVER authorization mechanisms. All legacy subView IDs remain valid deep-link aliases.
 */
export type SociviExperienceMode = "simple" | "professional" | "agency";

export type SociviPrimaryNavId =
  | "home"
  | "content-hub"
  | "creative-studio"
  | "calendar-publisher"
  | "social-inbox"
  | "automation"
  | "social-crm"
  | "analytics"
  | "connections"
  | "settings"
  | "help-center"
  | "agency-center";

export type SociviSubViewId =
  | "overview"
  | "content"
  | "magic-upload"
  | "media"
  | "ai-studio"
  | "brand"
  | "publish"
  | "calendar"
  | "inbox"
  | "workflows"
  | "templates"
  | "ai-agents"
  | "commerce"
  | "analytics"
  | "integrations"
  | "settings"
  | "help"
  | "agency";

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
    id: "content-hub",
    section: "primary",
    vi: "Nội dung",
    en: "Content Hub",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "content",
    subTabs: [
      { id: "content", vi: "Kho nội dung hợp nhất", en: "Unified Content Hub", modes: ["simple", "professional", "agency"] },
      { id: "magic-upload", vi: "Magic Upload 3.0", en: "Magic Upload 3.0", modes: ["simple", "professional", "agency"] },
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
      { id: "ai-studio", vi: "Studio nội dung, ảnh & video", en: "Content, Image & Video Studio", modes: ["simple", "professional", "agency"] },
      { id: "brand", vi: "Brand DNA", en: "Brand DNA", modes: ["simple", "professional", "agency"] },
    ],
  },
  {
    id: "calendar-publisher",
    section: "primary",
    vi: "Lịch & Xuất bản",
    en: "Calendar & Publisher",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "publish",
    subTabs: [
      { id: "publish", vi: "OnePost 3.0", en: "OnePost 3.0", modes: ["simple", "professional", "agency"] },
      { id: "calendar", vi: "Lịch nội dung", en: "Calendar", modes: ["simple", "professional", "agency"] },
    ],
  },
  {
    id: "social-inbox",
    section: "primary",
    vi: "Tương tác",
    en: "Social Inbox",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "inbox",
    subTabs: [
      { id: "inbox", vi: "Hộp thư hợp nhất", en: "Unified Inbox", modes: ["simple", "professional", "agency"] },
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
      { id: "ai-agents", vi: "Đội ngũ AI", en: "AI Workforce", modes: ["professional", "agency"] },
    ],
  },
  {
    id: "social-crm",
    section: "primary",
    vi: "Khách hàng",
    en: "Social CRM",
    modes: ["professional", "agency"],
    defaultSubView: "commerce",
    subTabs: [
      { id: "commerce", vi: "CRM, Lead & Commerce", en: "CRM, Leads & Commerce", modes: ["professional", "agency"] },
    ],
  },
  {
    id: "analytics",
    section: "primary",
    vi: "Phân tích",
    en: "Analytics",
    modes: ["professional", "agency"],
    defaultSubView: "analytics",
    subTabs: [
      { id: "analytics", vi: "Hiệu suất & Đo lường", en: "Performance & Reporting", modes: ["professional", "agency"] },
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
      { id: "settings", vi: "Hệ thống, Kho lưu trữ & Hạn mức", en: "System, Storage & Quotas", modes: ["simple", "professional", "agency"] },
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
  {
    id: "agency-center",
    section: "admin",
    vi: "Agency Center",
    en: "Agency Center",
    modes: ["agency"],
    defaultSubView: "agency",
    subTabs: [
      { id: "agency", vi: "Đa thương hiệu & Nhóm", en: "Multi-Brand & Teams", modes: ["agency"] },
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
  { id: "create-post", labelVi: "Tạo bài đăng", labelEn: "Create post", targetView: "publish", shortcut: "P" },
  { id: "create-campaign", labelVi: "Tạo chiến dịch", labelEn: "Create campaign", targetView: "content" },
  { id: "upload-content", labelVi: "Tải nội dung lên", labelEn: "Upload content", targetView: "magic-upload", shortcut: "U" },
  { id: "generate-ai", labelVi: "Tạo bằng AI", labelEn: "Generate with AI", targetView: "ai-studio" },
  { id: "create-automation", labelVi: "Tạo tự động hóa", labelEn: "Create automation", targetView: "workflows" },
  { id: "create-design", labelVi: "Tạo thiết kế", labelEn: "Create design", targetView: "ai-studio" },
  { id: "import-spreadsheet", labelVi: "Nhập bảng tính (XLSX/CSV)", labelEn: "Import spreadsheet", targetView: "magic-upload" },
];

export const EXPERIENCE_MODE_META: Record<SociviExperienceMode, { labelVi: string; labelEn: string; descVi: string; descEn: string }> = {
  simple: {
    labelVi: "Simple",
    labelEn: "Simple",
    descVi: "Tùy chọn hiển thị tối giản (không thay đổi phân quyền)",
    descEn: "Minimal presentation preference (not an authorization control)",
  },
  professional: {
    labelVi: "Pro",
    labelEn: "Professional",
    descVi: "Đầy đủ mô-đun vận hành, tự động hóa & AI",
    descEn: "Full operational, automation & AI modules",
  },
  agency: {
    labelVi: "Agency",
    labelEn: "Agency",
    descVi: "Hiển thị thêm quản trị đa thương hiệu & báo cáo tổng hợp",
    descEn: "Adds multi-brand, team, quota & consolidated views",
  },
};

/** Backward-compatible route alias resolution for V2.0/V2.1/V2.2 deep links. */
export const LEGACY_VIEW_ALIASES: Record<string, SociviSubViewId> = {
  "content-studio": "ai-studio",
  library: "content",
  "publish-calendar": "publish",
  "flow-studio": "workflows",
  "inbox-crm": "inbox",
  "analytics-revenue": "analytics",
  integrations: "integrations",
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
