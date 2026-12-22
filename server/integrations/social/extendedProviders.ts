/**
 * SocialFlow SF-MP02 — Extensible Social Provider Adapters
 * Adds Threads, X, Pinterest, Telegram, and WordPress alongside the 6 core providers.
 * All adapters declare honest capabilities and never report simulated publishing as live success.
 */
import type { SocialProviderMetadata } from "./types";

export type ExtendedSocialProviderId =
  | "threads"
  | "x_twitter"
  | "pinterest"
  | "telegram"
  | "wordpress";

export interface ExtendedProviderDescriptor {
  id: ExtendedSocialProviderId;
  displayName: string;
  officialApi: string;
  docsUrl: string;
  requiredEnvVars: string[];
  requiredScopes: string[];
  status: "configuration_required" | "pending_review";
  capabilities: {
    textPublishing: "supported" | "pending_review" | "unsupported";
    imagePublishing: "supported" | "pending_review" | "unsupported";
    videoPublishing: "supported" | "pending_review" | "unsupported";
    analytics: "supported" | "pending_review" | "unsupported";
    comments: "supported" | "pending_review" | "unsupported";
  };
  constraints: {
    maxTextLength: number;
    notesVi: string;
  };
}

export const EXTENDED_SOCIAL_PROVIDERS: ExtendedProviderDescriptor[] = [
  {
    id: "threads",
    displayName: "Threads",
    officialApi: "Meta Threads API",
    docsUrl: "https://developers.facebook.com/docs/threads",
    requiredEnvVars: ["THREADS_APP_ID", "THREADS_APP_SECRET"],
    requiredScopes: ["threads_basic", "threads_content_publish"],
    status: "pending_review",
    capabilities: {
      textPublishing: "pending_review",
      imagePublishing: "pending_review",
      videoPublishing: "pending_review",
      analytics: "pending_review",
      comments: "pending_review",
    },
    constraints: {
      maxTextLength: 500,
      notesVi: "Adapter mở rộng theo Meta Threads API. Cần xét duyệt quyền threads_content_publish.",
    },
  },
  {
    id: "x_twitter",
    displayName: "X (Twitter)",
    officialApi: "X API v2",
    docsUrl: "https://developer.x.com/en/docs/x-api",
    requiredEnvVars: ["X_CLIENT_ID", "X_CLIENT_SECRET"],
    requiredScopes: ["tweet.read", "tweet.write", "users.read"],
    status: "configuration_required",
    capabilities: {
      textPublishing: "supported",
      imagePublishing: "supported",
      videoPublishing: "supported",
      analytics: "supported",
      comments: "supported",
    },
    constraints: {
      maxTextLength: 280,
      notesVi: "Giới hạn 280 ký tự (tài khoản cơ bản) và yêu cầu gói API X phù hợp.",
    },
  },
  {
    id: "pinterest",
    displayName: "Pinterest",
    officialApi: "Pinterest API v5",
    docsUrl: "https://developers.pinterest.com/docs/api/v5/",
    requiredEnvVars: ["PINTEREST_APP_ID", "PINTEREST_APP_SECRET"],
    requiredScopes: ["boards:read", "pins:read", "pins:write"],
    status: "configuration_required",
    capabilities: {
      textPublishing: "unsupported",
      imagePublishing: "supported",
      videoPublishing: "supported",
      analytics: "supported",
      comments: "unsupported",
    },
    constraints: {
      maxTextLength: 500,
      notesVi: "Bắt buộc có hình ảnh/video và Board ID đích.",
    },
  },
  {
    id: "telegram",
    displayName: "Telegram Channel / Bot",
    officialApi: "Telegram Bot API",
    docsUrl: "https://core.telegram.org/bots/api",
    requiredEnvVars: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"],
    requiredScopes: ["bot_post_messages"],
    status: "configuration_required",
    capabilities: {
      textPublishing: "supported",
      imagePublishing: "supported",
      videoPublishing: "supported",
      analytics: "unsupported",
      comments: "unsupported",
    },
    constraints: {
      maxTextLength: 4096,
      notesVi: "Yêu cầu Bot được cấp quyền quản trị trong Channel/Group đích.",
    },
  },
  {
    id: "wordpress",
    displayName: "WordPress",
    officialApi: "WordPress REST API v2",
    docsUrl: "https://developer.wordpress.org/rest-api/",
    requiredEnvVars: ["WORDPRESS_SITE_URL", "WORDPRESS_USERNAME", "WORDPRESS_APP_PASSWORD"],
    requiredScopes: ["edit_posts", "publish_posts"],
    status: "configuration_required",
    capabilities: {
      textPublishing: "supported",
      imagePublishing: "supported",
      videoPublishing: "supported",
      analytics: "unsupported",
      comments: "supported",
    },
    constraints: {
      maxTextLength: 100000,
      notesVi: "Khuyến nghị dùng Application Password qua HTTPS; không dùng mật khẩu chính.",
    },
  },
];

export function isExtendedProviderConfigured(
  provider: ExtendedProviderDescriptor,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return provider.requiredEnvVars.every((key) => Boolean(env[key]?.trim()));
}

export function listAllSocialProvidersWithExtended(
  coreCatalog: Array<SocialProviderMetadata & { configured: boolean; effectiveStatus: string }>,
  env: NodeJS.ProcessEnv = process.env,
) {
  const extended = EXTENDED_SOCIAL_PROVIDERS.map((p) => ({
    ...p,
    configured: isExtendedProviderConfigured(p, env),
    effectiveStatus: isExtendedProviderConfigured(p, env) ? "disconnected" : p.status,
    tier: "extended" as const,
  }));
  return {
    core: coreCatalog.map((c) => ({ ...c, tier: "core" as const })),
    extended,
    totalProviders: coreCatalog.length + extended.length,
  };
}
