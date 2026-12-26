/**
 * Concrete SocialFlow V1.3 Social Providers.
 * - Facebook Pages implements real Meta Graph API v21.0 checks & publishing
 *   when a valid server-side Page Access Token + Page ID are configured.
 * - Other providers truthfully declare capabilities, constraints, and
 *   configuration_required / pending_review / unsupported states without mocking live success.
 */
import type {
  SocialAccountSecretRecord,
  SocialConnectionCheckResult,
  SocialConnectionStatus,
  SocialProvider,
  SocialProviderMetadata,
  SocialPublishInput,
  SocialPublishResult,
} from "./types";

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export function getMetaGraphApiVersion(env: NodeJS.ProcessEnv = process.env): string {
  const raw = (env.META_GRAPH_API_VERSION || "v21.0").trim();
  return /^v\d+\.\d+$/.test(raw) ? raw : "v21.0";
}

export function getMetaGraphApiBase(env: NodeJS.ProcessEnv = process.env): string {
  return `https://graph.facebook.com/${getMetaGraphApiVersion(env)}`;
}

const GRAPH_API_VERSION = getMetaGraphApiVersion();
const GRAPH_API_BASE = getMetaGraphApiBase();

function classifyMetaError(httpStatus: number, errorCode?: number, errorMessage?: string): {
  status: SocialConnectionStatus;
  retryable: boolean;
  code: string;
} {
  if (httpStatus === 429 || errorCode === 4 || errorCode === 17 || errorCode === 32 || errorCode === 613) {
    return { status: "rate_limited", retryable: true, code: `meta_rate_limit_${errorCode ?? httpStatus}` };
  }
  if (httpStatus === 401 || errorCode === 190 || errorCode === 102) {
    return { status: "expired", retryable: false, code: `meta_token_expired_${errorCode ?? httpStatus}` };
  }
  if (httpStatus === 403 || errorCode === 10 || errorCode === 200) {
    return { status: "permission_required", retryable: false, code: `meta_permission_${errorCode ?? httpStatus}` };
  }
  if (httpStatus >= 500) {
    return { status: "error", retryable: true, code: `meta_server_${httpStatus}` };
  }
  return {
    status: "error",
    retryable: false,
    code: errorMessage ? `meta_api_${errorCode ?? httpStatus}` : `http_${httpStatus}`,
  };
}

export class FacebookPagesProvider implements SocialProvider {
  readonly metadata: SocialProviderMetadata = {
    id: "facebook_pages",
    displayName: "Facebook Pages",
    officialApi: "Meta Graph API v21.0",
    docsUrl: "https://developers.facebook.com/docs/pages-api/",
    priority: 1,
    requiredEnvVars: ["FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET"],
    requiredScopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
    capabilities: {
      oauthConnection: "supported",
      accountListing: "supported",
      tokenRefresh: "supported",
      accountDisconnect: "supported",
      textPublishing: "supported",
      imagePublishing: "supported",
      videoPublishing: "supported",
      shortVideoPublishing: "supported",
      commentManagement: "supported",
      messageManagement: "supported",
      analytics: "supported",
      webhookSubscription: "supported",
    },
    constraints: {
      maxTextLength: 63206,
      maxHashtags: 30,
      supportedMediaTypes: ["text", "image", "video", "short_video"],
      maxImageSizeMb: 10,
      maxVideoSizeMb: 1024,
      notesVi:
        "Ưu tiên triển khai số 1. Yêu cầu Page Access Token hợp lệ có quyền pages_manage_posts. Đăng ảnh/video cần URL HTTPS công khai.",
    },
  };

  private readonly fetchFn: FetchLike;

  constructor(fetchFn: FetchLike = fetch) {
    this.fetchFn = fetchFn;
  }

  isConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    return Boolean(env.FACEBOOK_APP_ID?.trim() && env.FACEBOOK_APP_SECRET?.trim());
  }

  async checkConnection(
    account: SocialAccountSecretRecord,
    _env: NodeJS.ProcessEnv = process.env,
  ): Promise<SocialConnectionCheckResult> {
    const checkedAt = new Date().toISOString();
    if (!account.accessToken || !account.externalAccountId) {
      return {
        status: "configuration_required",
        errorCode: "missing_page_token",
        errorMessage: "Chưa có Page Access Token hoặc Page ID phía server.",
        checkedAt,
      };
    }

    if (account.tokenExpiresAt && Date.parse(account.tokenExpiresAt) <= Date.now()) {
      return {
        status: "expired",
        errorCode: "token_expired",
        errorMessage: "Page Access Token đã hết hạn. Vui lòng kết nối lại.",
        checkedAt,
      };
    }

    try {
      const apiBase = getMetaGraphApiBase(_env);
      const url = `${apiBase}/${encodeURIComponent(account.externalAccountId)}?fields=id,name&access_token=${encodeURIComponent(account.accessToken)}`;
      const res = await this.fetchFn(url, { method: "GET", signal: AbortSignal.timeout(10_000) });
      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        name?: string;
        error?: { code?: number; message?: string };
      };
      if (!res.ok || data.error) {
        const mapped = classifyMetaError(res.status, data.error?.code, data.error?.message);
        return {
          status: mapped.status,
          errorCode: mapped.code,
          errorMessage: data.error?.message || `Meta Graph API HTTP ${res.status}`,
          checkedAt,
        };
      }
      return {
        status: "connected",
        externalAccountId: data.id || account.externalAccountId,
        displayName: data.name || account.displayName,
        grantedScopes: account.grantedScopes,
        checkedAt,
      };
    } catch (err) {
      return {
        status: "error",
        errorCode: "network_error",
        errorMessage: err instanceof Error ? err.message : "Không thể kết nối Meta Graph API.",
        checkedAt,
      };
    }
  }

  async refreshToken(
    account: SocialAccountSecretRecord,
    env: NodeJS.ProcessEnv = process.env,
  ): Promise<{ ok: boolean; status: SocialConnectionStatus; expiresAt?: string; errorMessage?: string }> {
    if (!this.isConfigured(env) || !account.accessToken) {
      return {
        ok: false,
        status: "configuration_required",
        errorMessage: "Cần FACEBOOK_APP_ID, FACEBOOK_APP_SECRET và token hợp lệ để gia hạn.",
      };
    }
    return {
      ok: false,
      status: "permission_required",
      errorMessage: "Cần thực hiện OAuth long-lived token exchange lại với người dùng Meta.",
    };
  }

  async publishPost(
    input: SocialPublishInput,
    _env: NodeJS.ProcessEnv = process.env,
  ): Promise<SocialPublishResult> {
    const base = {
      provider: this.metadata.id,
      accountId: input.account.accountId,
      workspaceId: input.workspaceId,
      campaignId: input.campaignId,
      idempotencyKey: input.idempotencyKey,
      executionMode: input.executionMode,
    };

    if (input.executionMode === "demo") {
      return {
        ...base,
        ok: true,
        status: "simulated",
        externalPostId: undefined,
        externalPostUrl: undefined,
      };
    }

    if (!input.account.accessToken || !input.account.externalAccountId) {
      return {
        ...base,
        ok: false,
        status: "configuration_required",
        errorCode: "missing_page_token",
        errorMessage: "Chưa cấu hình Page Access Token phía server cho Live Mode.",
        retryable: false,
      };
    }

    if (input.account.status === "expired" || (input.account.tokenExpiresAt && Date.parse(input.account.tokenExpiresAt) <= Date.now())) {
      return {
        ...base,
        ok: false,
        status: "expired",
        errorCode: "token_expired",
        errorMessage: "Token đã hết hạn, không thể đăng bài thật.",
        retryable: false,
      };
    }

    const apiBase = getMetaGraphApiBase(_env);
    const isPhoto = input.mediaType === "image" && Boolean(input.mediaUrl);
    const isVideo = (input.mediaType === "video" || input.mediaType === "short_video") && Boolean(input.mediaUrl);
    const endpoint = isPhoto
      ? `${apiBase}/${encodeURIComponent(input.account.externalAccountId)}/photos`
      : isVideo
        ? `${apiBase}/${encodeURIComponent(input.account.externalAccountId)}/videos`
        : `${apiBase}/${encodeURIComponent(input.account.externalAccountId)}/feed`;

    const params = new URLSearchParams();
    params.set("access_token", input.account.accessToken);
    if (isPhoto && input.mediaUrl) {
      params.set("url", input.mediaUrl);
      params.set("caption", input.content);
    } else if (isVideo && input.mediaUrl) {
      params.set("file_url", input.mediaUrl);
      params.set("description", input.content);
    } else {
      params.set("message", input.content);
      if (input.mediaUrl) params.set("link", input.mediaUrl);
    }

    try {
      const res = await this.fetchFn(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
        signal: AbortSignal.timeout(15_000),
      });
      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        post_id?: string;
        error?: { code?: number; message?: string };
      };

      if (!res.ok || data.error) {
        if (res.status >= 500 && !data.error) {
          return {
            ...base,
            ok: false,
            status: "confirmation_pending",
            errorCode: `meta_server_${res.status}`,
            errorMessage: "Máy chủ Meta trả lỗi 5xx sau khi gửi yêu cầu — chuyển sang confirmation_pending để đối chiếu GET-only, không đăng lại mù.",
            retryable: false,
          };
        }
        const mapped = classifyMetaError(res.status, data.error?.code, data.error?.message);
        return {
          ...base,
          ok: false,
          status:
            mapped.status === "rate_limited"
              ? "rate_limited"
              : mapped.status === "expired"
                ? "expired"
                : mapped.status === "permission_required"
                  ? "permission_required"
                  : mapped.retryable
                    ? "retry_wait"
                    : "failed",
          errorCode: mapped.code,
          errorMessage: data.error?.message || `Meta Graph API HTTP ${res.status}`,
          retryable: mapped.retryable,
        };
      }

      const externalPostId = data.post_id || data.id;
      if (!externalPostId) {
        return {
          ...base,
          ok: false,
          status: "confirmation_pending",
          errorCode: "missing_external_post_id",
          errorMessage: "API phản hồi 2xx nhưng không có post_id xác nhận.",
          retryable: false,
        };
      }

      return {
        ...base,
        ok: true,
        status: "published",
        externalPostId,
        externalPostUrl: `https://www.facebook.com/${externalPostId}`,
        publishedAt: new Date().toISOString(),
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Network timeout";
      return {
        ...base,
        ok: false,
        status: "confirmation_pending",
        errorCode: "delivery_uncertain",
        errorMessage: `Chưa biết đã đăng chưa, không đăng lại (${message}).`,
        retryable: false,
      };
    }
  }
}

class ConfiguredPlaceholderProvider implements SocialProvider {
  readonly metadata: SocialProviderMetadata;

  constructor(metadata: SocialProviderMetadata) {
    this.metadata = metadata;
  }

  isConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    return this.metadata.requiredEnvVars.every((key) => Boolean(env[key]?.trim()));
  }

  async checkConnection(
    account: SocialAccountSecretRecord,
    env: NodeJS.ProcessEnv = process.env,
  ): Promise<SocialConnectionCheckResult> {
    const checkedAt = new Date().toISOString();
    if (!this.isConfigured(env) || !account.accessToken) {
      return {
        status: "configuration_required",
        errorCode: "missing_credentials",
        errorMessage: `Chưa cấu hình ${this.metadata.requiredEnvVars.join(", ")} phía server.`,
        checkedAt,
      };
    }
    return {
      status: this.metadata.capabilities.oauthConnection === "pending_review" ? "pending_review" : "configuration_required",
      errorCode: "adapter_not_live_verified",
      errorMessage: `Nhà cung cấp ${this.metadata.displayName} cần hoàn tất xét duyệt ứng dụng và xác minh live API.`,
      checkedAt,
    };
  }

  async refreshToken(): Promise<{ ok: boolean; status: SocialConnectionStatus; errorMessage?: string }> {
    const cap = this.metadata.capabilities.tokenRefresh;
    if (cap === "unsupported") {
      return { ok: false, status: "unsupported", errorMessage: `${this.metadata.displayName} không hỗ trợ tự động gia hạn token.` };
    }
    return { ok: false, status: "configuration_required", errorMessage: `Chưa cấu hình OAuth refresh cho ${this.metadata.displayName}.` };
  }

  async publishPost(input: SocialPublishInput, env: NodeJS.ProcessEnv = process.env): Promise<SocialPublishResult> {
    const base = {
      provider: this.metadata.id,
      accountId: input.account.accountId,
      workspaceId: input.workspaceId,
      campaignId: input.campaignId,
      idempotencyKey: input.idempotencyKey,
      executionMode: input.executionMode,
    };
    if (input.executionMode === "demo") {
      return { ...base, ok: true, status: "simulated" };
    }
    if (input.mediaType === "text" && this.metadata.capabilities.textPublishing === "unsupported") {
      return {
        ...base,
        ok: false,
        status: "failed",
        errorCode: "unsupported_media_type",
        errorMessage: `${this.metadata.displayName} không hỗ trợ đăng bài chỉ có văn bản.`,
        retryable: false,
      };
    }
    if (!this.isConfigured(env) || !input.account.accessToken) {
      return {
        ...base,
        ok: false,
        status: "configuration_required",
        errorCode: "missing_credentials",
        errorMessage: `Thiếu credentials chính thức cho ${this.metadata.displayName} (${this.metadata.requiredEnvVars.join(", ")}).`,
        retryable: false,
      };
    }
    return {
      ...base,
      ok: false,
      status: "configuration_required",
      errorCode: "provider_pending_verification",
      errorMessage: `${this.metadata.displayName} đang chờ xét duyệt ứng dụng / cấu hình xác thực live.`,
      retryable: false,
    };
  }
}

export function createInstagramProvider(): SocialProvider {
  return new ConfiguredPlaceholderProvider({
    id: "instagram_professional",
    displayName: "Instagram Professional",
    officialApi: "Instagram Graph API",
    docsUrl: "https://developers.facebook.com/docs/instagram-platform/",
    priority: 2,
    requiredEnvVars: ["FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET"],
    requiredScopes: ["instagram_basic", "instagram_content_publish", "pages_read_engagement"],
    capabilities: {
      oauthConnection: "supported",
      accountListing: "supported",
      tokenRefresh: "supported",
      accountDisconnect: "supported",
      textPublishing: "unsupported",
      imagePublishing: "supported",
      videoPublishing: "supported",
      shortVideoPublishing: "supported",
      commentManagement: "supported",
      messageManagement: "supported",
      analytics: "supported",
      webhookSubscription: "supported",
    },
    constraints: {
      maxTextLength: 2200,
      maxHashtags: 30,
      supportedMediaTypes: ["image", "video", "short_video"],
      maxImageSizeMb: 8,
      maxVideoDurationSeconds: 90,
      notesVi: "Bắt buộc có hình ảnh hoặc video HTTPS công khai (không hỗ trợ đăng bài chỉ có chữ).",
    },
  });
}

export function createZaloOAProvider(): SocialProvider {
  return new ConfiguredPlaceholderProvider({
    id: "zalo_oa",
    displayName: "Zalo Official Account",
    officialApi: "Zalo OA API v3",
    docsUrl: "https://developers.zalo.me/docs/official-account/",
    priority: 3,
    requiredEnvVars: ["ZALO_APP_ID", "ZALO_APP_SECRET"],
    requiredScopes: ["oa_article_manage", "oa_message_send"],
    capabilities: {
      oauthConnection: "supported",
      accountListing: "unsupported",
      tokenRefresh: "supported",
      accountDisconnect: "supported",
      textPublishing: "supported",
      imagePublishing: "supported",
      videoPublishing: "unsupported",
      shortVideoPublishing: "unsupported",
      commentManagement: "unsupported",
      messageManagement: "supported",
      analytics: "supported",
      webhookSubscription: "supported",
    },
    constraints: {
      maxTextLength: 2000,
      maxHashtags: 10,
      supportedMediaTypes: ["text", "image"],
      maxImageSizeMb: 5,
      notesVi: "Chỉ gửi tin chăm sóc/giao dịch khi có sự đồng ý hoặc cửa sổ tương tác hợp lệ của Zalo OA.",
    },
  });
}

export function createTikTokProvider(): SocialProvider {
  return new ConfiguredPlaceholderProvider({
    id: "tiktok",
    displayName: "TikTok",
    officialApi: "TikTok Content Posting API v2",
    docsUrl: "https://developers.tiktok.com/doc/content-posting-api-get-started",
    priority: 4,
    requiredEnvVars: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"],
    requiredScopes: ["user.info.basic", "video.publish", "video.upload"],
    capabilities: {
      oauthConnection: "pending_review",
      accountListing: "supported",
      tokenRefresh: "supported",
      accountDisconnect: "supported",
      textPublishing: "unsupported",
      imagePublishing: "pending_review",
      videoPublishing: "pending_review",
      shortVideoPublishing: "pending_review",
      commentManagement: "unsupported",
      messageManagement: "unsupported",
      analytics: "unsupported",
      webhookSubscription: "pending_review",
    },
    constraints: {
      maxTextLength: 2200,
      maxHashtags: 15,
      supportedMediaTypes: ["video", "short_video"],
      maxVideoDurationSeconds: 600,
      maxVideoSizeMb: 287,
      notesVi: "Yêu cầu TikTok App Review trước khi đăng video công khai. Không hỗ trợ chỉ đăng chữ.",
    },
  });
}

export function createYouTubeProvider(): SocialProvider {
  return new ConfiguredPlaceholderProvider({
    id: "youtube",
    displayName: "YouTube",
    officialApi: "YouTube Data API v3",
    docsUrl: "https://developers.google.com/youtube/v3",
    priority: 5,
    requiredEnvVars: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
    requiredScopes: [
      "https://www.googleapis.com/auth/youtube.upload",
      "https://www.googleapis.com/auth/youtube.readonly",
    ],
    capabilities: {
      oauthConnection: "supported",
      accountListing: "supported",
      tokenRefresh: "supported",
      accountDisconnect: "supported",
      textPublishing: "unsupported",
      imagePublishing: "unsupported",
      videoPublishing: "supported",
      shortVideoPublishing: "supported",
      commentManagement: "supported",
      messageManagement: "unsupported",
      analytics: "supported",
      webhookSubscription: "unsupported",
    },
    constraints: {
      maxTextLength: 5000,
      maxHashtags: 15,
      supportedMediaTypes: ["video", "short_video"],
      maxVideoDurationSeconds: 43200,
      notesVi: "Chỉ hỗ trợ video/Shorts qua OAuth 2.0. Giới hạn quota YouTube API hằng ngày.",
    },
  });
}

export function createLinkedInOrgProvider(): SocialProvider {
  return new ConfiguredPlaceholderProvider({
    id: "linkedin_org",
    displayName: "LinkedIn Organization",
    officialApi: "LinkedIn Marketing API",
    docsUrl: "https://learn.microsoft.com/en-us/linkedin/marketing/",
    priority: 6,
    requiredEnvVars: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
    requiredScopes: ["w_organization_social", "r_organization_social"],
    capabilities: {
      oauthConnection: "pending_review",
      accountListing: "pending_review",
      tokenRefresh: "supported",
      accountDisconnect: "supported",
      textPublishing: "pending_review",
      imagePublishing: "pending_review",
      videoPublishing: "pending_review",
      shortVideoPublishing: "unsupported",
      commentManagement: "pending_review",
      messageManagement: "unsupported",
      analytics: "pending_review",
      webhookSubscription: "unsupported",
    },
    constraints: {
      maxTextLength: 3000,
      maxHashtags: 10,
      supportedMediaTypes: ["text", "image", "video"],
      notesVi: "Dành cho nội dung B2B doanh nghiệp. Cần quyền Community Management API được LinkedIn phê duyệt.",
    },
  });
}
