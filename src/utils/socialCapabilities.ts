/**
 * SocialFlow V1.2 Official Social Platform Capability Matrix & Connection Statuses.
 * Ensures the UI truthfully shows what each official API supports and never reports
 * fake connected/published states when credentials or approvals are missing.
 */

export type OfficialSocialProviderId =
  | "facebook_pages"
  | "instagram_professional"
  | "tiktok"
  | "youtube"
  | "zalo_oa";

export type SocialConnectionStatus =
  | "connected"
  | "disconnected"
  | "expired"
  | "permission_required"
  | "configuration_required"
  | "unsupported"
  | "pending_approval";

export interface ProviderCapabilityMatrix {
  id: OfficialSocialProviderId;
  displayName: string;
  officialApi: string;
  capabilities: {
    connect: boolean;
    disconnect: boolean;
    getConnectionStatus: boolean;
    refreshAccessToken: boolean;
    publishPost: boolean;
    getPostStatus: boolean;
    getAnalytics: boolean;
  };
  requiredScopes: string[];
  requiredEnvOrCredentials: string[];
  notesVi: string;
}

export const SOCIAL_CAPABILITY_MATRIX: Record<OfficialSocialProviderId, ProviderCapabilityMatrix> = {
  facebook_pages: {
    id: "facebook_pages",
    displayName: "Facebook Pages",
    officialApi: "Meta Graph API v21.0",
    capabilities: {
      connect: true,
      disconnect: true,
      getConnectionStatus: true,
      refreshAccessToken: true,
      publishPost: true,
      getPostStatus: true,
      getAnalytics: true,
    },
    requiredScopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
    requiredEnvOrCredentials: ["FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET", "Page Access Token"],
    notesVi:
      "Ưu tiên triển khai đầu tiên: đã có route /api/social/publish-facebook dùng Graph API v21.0. Cần Page Access Token hợp lệ có quyền pages_manage_posts.",
  },
  instagram_professional: {
    id: "instagram_professional",
    displayName: "Instagram Professional",
    officialApi: "Instagram Graph API",
    capabilities: {
      connect: true,
      disconnect: true,
      getConnectionStatus: true,
      refreshAccessToken: true,
      publishPost: true,
      getPostStatus: true,
      getAnalytics: true,
    },
    requiredScopes: ["instagram_basic", "instagram_content_publish", "pages_read_engagement"],
    requiredEnvOrCredentials: ["INSTAGRAM_BUSINESS_ACCOUNT_ID", "Page Access Token"],
    notesVi:
      "Cần liên kết tài khoản Instagram Professional với Facebook Page và URL media HTTPS công khai (chưa cấu hình mặc định).",
  },
  tiktok: {
    id: "tiktok",
    displayName: "TikTok",
    officialApi: "TikTok Content Posting API v2",
    capabilities: {
      connect: true,
      disconnect: true,
      getConnectionStatus: true,
      refreshAccessToken: true,
      publishPost: true,
      getPostStatus: true,
      getAnalytics: false,
    },
    requiredScopes: ["user.info.basic", "video.publish", "video.upload"],
    requiredEnvOrCredentials: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"],
    notesVi:
      "Yêu cầu xét duyệt TikTok Developer App trước khi đăng trực tiếp công khai; hiện ở trạng thái configuration_required.",
  },
  youtube: {
    id: "youtube",
    displayName: "YouTube",
    officialApi: "YouTube Data API v3",
    capabilities: {
      connect: true,
      disconnect: true,
      getConnectionStatus: true,
      refreshAccessToken: true,
      publishPost: true,
      getPostStatus: true,
      getAnalytics: true,
    },
    requiredScopes: ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"],
    requiredEnvOrCredentials: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
    notesVi:
      "Hỗ trợ tải video & Shorts qua OAuth 2.0 chính thức khi dự án Cloud đã bật YouTube Data API v3 và xác minh scope.",
  },
  zalo_oa: {
    id: "zalo_oa",
    displayName: "Zalo OA",
    officialApi: "Zalo Official Account API v3",
    capabilities: {
      connect: true,
      disconnect: true,
      getConnectionStatus: true,
      refreshAccessToken: true,
      publishPost: true,
      getPostStatus: false,
      getAnalytics: true,
    },
    requiredScopes: ["OA Article Publish", "OA Message"],
    requiredEnvOrCredentials: ["ZALO_APP_ID", "ZALO_APP_SECRET", "ZALO_OA_ACCESS_TOKEN"],
    notesVi:
      "Cần Zalo OA đã xác thực doanh nghiệp và App Secret; hiện ở trạng thái configuration_required cho tới khi cung cấp token.",
  },
};

export function resolveProviderStatus(params: {
  provider: OfficialSocialProviderId;
  hasCredentials: boolean;
  tokenExpired?: boolean;
  pendingReview?: boolean;
}): SocialConnectionStatus {
  if (params.pendingReview) return "pending_approval";
  if (!params.hasCredentials) return "configuration_required";
  if (params.tokenExpired) return "expired";
  return "connected";
}
