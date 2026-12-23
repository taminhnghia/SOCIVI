/**
 * SOCIVI V2.3 — Centralized Official Brand Configuration.
 * Single source of truth for identity, version, taglines, and flat color tokens.
 * Keeps legacy API paths (/api/v13, /api/platform) and DB keys backward compatible.
 */
export const SOCIVI_BRAND = {
  name: "SOCIVI",
  productName: "SOCIVI Unified Social & Content OS",
  shortName: "SOCIVI",
  version: "2.5.0-rc.1",
  releaseLabel: "V2.5 Ultimate Experience, Workflow Redesign & Practical Marketing OS",
  taglineEn: "Create. Automate. Publish. Convert.",
  taglineVi: "Sáng tạo. Tự động hóa. Lan tỏa. Chuyển đổi.",
  statement: "One Platform. Infinite Possibilities.",
  legacyProductName: "SocialFlow",
  defaultTimezone: "Asia/Ho_Chi_Minh",
  colors: {
    primary: "#101C35",
    accent: "#2DD4BF",
    aiAccent: "#6366F1",
    lightBg: "#F8FAFC",
    surface: "#FFFFFF",
    border: "#E2E8F0",
    mutedText: "#475569",
  },
  repository: "https://github.com/taminhnghia/SOCIVI.git",
  currentDeployment: "https://socivi.vercel.app/",
  meta: {
    titleVi: "SOCIVI — Unified Social & Content OS",
    descriptionVi:
      "Sáng tạo. Tự động hóa. Lan tỏa. Chuyển đổi. Nền tảng hợp nhất quản trị nội dung đa kênh, Magic Upload 3.0, OnePost 3.0, Creative Studio, Automation và Social CRM.",
  },
  apiAliases: {
    socivi: "/api/socivi",
    sociviV23: "/api/socivi/v23",
    sociviV24: "/api/socivi/v24",
    sociviV25: "/api/socivi/v25",
    platformLegacy: "/api/platform",
    v13Legacy: "/api/v13",
  },
} as const;
