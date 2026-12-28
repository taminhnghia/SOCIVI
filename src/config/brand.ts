/**
 * SOCIVI — Centralized Official Brand & Commercial Configuration.
 * Single source of truth for identity, version, taglines, commercial flags, and flat color tokens.
 * Keeps legacy API paths (/api/v13, /api/platform) and DB keys backward compatible.
 */
export const SOCIVI_COMMERCIAL_CONFIG = {
  /** Single configurable trial period in days; null until officially approved by owner. */
  trialDays: null as number | null,
  trialLabelVi: "Dùng thử có điều kiện — đăng ký xét duyệt pilot",
  trialLabelEn: "Pilot access — request onboarding approval",
  pricingPublished: false,
  billingEnabled: false,
  autoLivePublish: false,
  customerZeroStatus: "PILOT_IN_PROGRESS" as const,
} as const;

export const SOCIVI_BRAND = {
  name: "SOCIVI",
  productName: "SOCIVI — AI Customer Acquisition, Sales & Relationship OS",
  shortName: "SOCIVI",
  version: "2.13.1",
  targetVersion: "3.0.0",
  releaseLabel: "V3.0 Foundation (Pre-Release · Gate A–C Code Ready)",
  taglineEn: "From Discovery to Loyalty. One Intelligent Platform.",
  taglineVi: "Từ khám phá đến khách hàng trung thành. Một nền tảng thông minh.",
  statement: "AI Customer Acquisition, Sales & Relationship OS",
  legacyProductName: "SocialFlow",
  defaultTimezone: "Asia/Ho_Chi_Minh",
  commercial: SOCIVI_COMMERCIAL_CONFIG,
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
    titleVi: "SOCIVI — AI Customer Acquisition, Sales & Relationship OS",
    descriptionVi:
      "Từ khám phá đến khách hàng trung thành. Một nền tảng thông minh hợp nhất thu hút khách hàng, nội dung đa kênh, AI Sales Assistant, CRM Customer 360 và quản trị quan hệ khách hàng.",
  },
  apiAliases: {
    socivi: "/api/socivi",
    sociviV23: "/api/socivi/v23",
    sociviV24: "/api/socivi/v24",
    sociviV25: "/api/socivi/v25",
    sociviV26: "/api/socivi/v26",
    sociviV27: "/api/socivi/v27",
    sociviV28: "/api/socivi/v28",
    sociviV29: "/api/socivi/v29",
    sociviV210: "/api/socivi/v210",
    sociviV211: "/api/socivi/v211",
    sociviV212: "/api/socivi/v212",
    sociviV3: "/api/socivi/v3",
    platformLegacy: "/api/platform",
    v13Legacy: "/api/v13",
  },
} as const;
