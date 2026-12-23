/**
 * SOCIVI V2.0 — Centralized Official Brand Configuration.
 * Single source of truth for identity, version, taglines, and flat color tokens.
 * Keep internal API paths (/api/v13, /api/platform) and DB keys backward compatible.
 */
export const SOCIVI_BRAND = {
  name: "SOCIVI",
  productName: "SOCIVI AI Social Automation OS",
  shortName: "SOCIVI",
  version: "2.2.0-rc.1",
  releaseLabel: "V2.2 Autonomous AI Social & Business Growth OS RC",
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
  repository: "https://github.com/taminhnghia/SocialFlow-V1.1.git",
  currentDeployment: "https://socivi.vercel.app/",
  meta: {
    titleVi: "SOCIVI — AI Social Automation OS",
    descriptionVi:
      "Sáng tạo. Tự động hóa. Lan tỏa. Chuyển đổi. Nền tảng hợp nhất quản trị nội dung đa kênh, Magic Upload, OnePost, Flow Studio, Brand Brain và AI Agent Team.",
  },
  apiAliases: {
    socivi: "/api/socivi",
    platformLegacy: "/api/platform",
    v13Legacy: "/api/v13",
  },
} as const;
