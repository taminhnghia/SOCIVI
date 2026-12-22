/**
 * SOCIVI V2.1 — Unified 9-Item Primary Navigation & 3 Experience Modes (MP04).
 * Maps all existing V1.3, SF-MP02, and V2.0 views into 9 coherent primary workspaces
 * with contextual submenus so zero functionality is removed.
 */
export type SociviExperienceMode = "simple" | "professional" | "agency";

export type SociviPrimaryNavId =
  | "home"
  | "content-studio"
  | "library"
  | "publish-calendar"
  | "flow-studio"
  | "inbox-crm"
  | "analytics-revenue"
  | "integrations"
  | "settings";

export type SociviSubViewId =
  | "overview"
  | "ai-studio"
  | "ai-agents"
  | "brand"
  | "magic-upload"
  | "content"
  | "media"
  | "publish"
  | "calendar"
  | "workflows"
  | "templates"
  | "inbox"
  | "commerce"
  | "analytics"
  | "integrations"
  | "settings";

export interface SociviSubTab {
  id: SociviSubViewId;
  vi: string;
  en: string;
  modes: SociviExperienceMode[];
}

export interface SociviPrimaryNavItem {
  id: SociviPrimaryNavId;
  vi: string;
  en: string;
  modes: SociviExperienceMode[];
  defaultSubView: SociviSubViewId;
  subTabs: SociviSubTab[];
}

export const SOCIVI_PRIMARY_NAV: readonly SociviPrimaryNavItem[] = [
  {
    id: "home",
    vi: "Tổng quan",
    en: "Home / Command Center",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "overview",
    subTabs: [{ id: "overview", vi: "Trung tâm điều hành", en: "Command Center", modes: ["simple", "professional", "agency"] }],
  },
  {
    id: "content-studio",
    vi: "Content Studio",
    en: "Content Studio",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "ai-studio",
    subTabs: [
      { id: "ai-studio", vi: "AI Studio & Autopilot", en: "AI Studio & Autopilot", modes: ["simple", "professional", "agency"] },
      { id: "ai-agents", vi: "8 AI Agents", en: "AI Agents", modes: ["professional", "agency"] },
      { id: "brand", vi: "Brand Brain", en: "Brand Brain", modes: ["simple", "professional", "agency"] },
    ],
  },
  {
    id: "library",
    vi: "Thư viện nội dung & Media",
    en: "Content & Media Library",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "magic-upload",
    subTabs: [
      { id: "magic-upload", vi: "Magic Upload 2.0", en: "Magic Upload 2.0", modes: ["simple", "professional", "agency"] },
      { id: "content", vi: "Master Data", en: "Master Data", modes: ["simple", "professional", "agency"] },
      { id: "media", vi: "Media Library", en: "Media Library", modes: ["professional", "agency"] },
    ],
  },
  {
    id: "publish-calendar",
    vi: "Xuất bản & Lịch",
    en: "Publish & Calendar",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "publish",
    subTabs: [
      { id: "publish", vi: "OnePost Publisher", en: "OnePost Publisher", modes: ["simple", "professional", "agency"] },
      { id: "calendar", vi: "Lịch nội dung", en: "Content Calendar", modes: ["simple", "professional", "agency"] },
    ],
  },
  {
    id: "flow-studio",
    vi: "Flow Studio",
    en: "Flow Studio",
    modes: ["professional", "agency"],
    defaultSubView: "workflows",
    subTabs: [
      { id: "workflows", vi: "Trình dựng Workflow", en: "Workflow Builder", modes: ["professional", "agency"] },
      { id: "templates", vi: "Mẫu tự động hóa", en: "Templates", modes: ["simple", "professional", "agency"] },
    ],
  },
  {
    id: "inbox-crm",
    vi: "Hộp thư & CRM",
    en: "Inbox & CRM",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "inbox",
    subTabs: [
      { id: "inbox", vi: "Hộp thư hợp nhất", en: "Unified Inbox", modes: ["simple", "professional", "agency"] },
      { id: "commerce", vi: "Social Commerce", en: "Social Commerce", modes: ["professional", "agency"] },
    ],
  },
  {
    id: "analytics-revenue",
    vi: "Phân tích & Doanh thu",
    en: "Analytics & Revenue",
    modes: ["professional", "agency"],
    defaultSubView: "analytics",
    subTabs: [{ id: "analytics", vi: "Báo cáo hiệu suất", en: "Performance Report", modes: ["professional", "agency"] }],
  },
  {
    id: "integrations",
    vi: "Kết nối & Hệ sinh thái",
    en: "Integrations",
    modes: ["professional", "agency"],
    defaultSubView: "integrations",
    subTabs: [{ id: "integrations", vi: "Universal Connect", en: "Universal Connect", modes: ["professional", "agency"] }],
  },
  {
    id: "settings",
    vi: "Cài đặt",
    en: "Settings",
    modes: ["simple", "professional", "agency"],
    defaultSubView: "settings",
    subTabs: [{ id: "settings", vi: "Hệ thống & Hạn mức", en: "System & Quotas", modes: ["simple", "professional", "agency"] }],
  },
] as const;

export const EXPERIENCE_MODE_META: Record<SociviExperienceMode, { labelVi: string; labelEn: string; descVi: string; descEn: string }> = {
  simple: {
    labelVi: "Simple",
    labelEn: "Simple",
    descVi: "Tối giản cho người dùng mới",
    descEn: "Focused essentials for beginners",
  },
  professional: {
    labelVi: "Pro",
    labelEn: "Professional",
    descVi: "Đầy đủ công cụ tự động hóa & AI",
    descEn: "Full automation & AI suite",
  },
  agency: {
    labelVi: "Agency",
    labelEn: "Agency",
    descVi: "Đa thương hiệu, quota & kiểm soát",
    descEn: "Multi-brand, quotas & governance",
  },
};

export function findPrimaryNavForSubView(subView: SociviSubViewId): SociviPrimaryNavItem {
  return (
    SOCIVI_PRIMARY_NAV.find((item) => item.subTabs.some((t) => t.id === subView)) ??
    SOCIVI_PRIMARY_NAV[0]
  );
}
