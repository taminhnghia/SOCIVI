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

// ─── MP14: Manual Publish Package & Capability Detection ────────────────────
export interface ManualPublishPackage {
  packageVersion: "2.2.0";
  mode: "MANUAL_FALLBACK";
  generatedAt: string;
  contentCode: string;
  channel: string;
  title: string;
  caption: string;
  hashtags: string[];
  mediaFilenames: string[];
  ctaLink: string | null;
  scheduledHint: string | null;
  charCount: number;
  maxRecommendedChars: number | null;
  withinCharLimit: boolean;
  instructions: string[];
  autoPublished: false;
}

const CHANNEL_MAX_CHARS: Record<string, number> = {
  facebook_pages: 63206,
  instagram_professional: 2200,
  tiktok: 2200,
  youtube: 5000,
  linkedin_org: 3000,
  zalo_oa: 2000,
  threads: 500,
  x_twitter: 280,
  pinterest: 500,
  telegram: 4096,
  wordpress: 100000,
};

export function buildManualPublishPackage(input: {
  contentCode: string;
  channel: string;
  title?: string;
  caption: string;
  hashtags?: string[];
  mediaFilenames?: string[];
  ctaLink?: string | null;
  scheduledHint?: string | null;
}): ManualPublishPackage {
  const tags = (input.hashtags ?? []).map((t) => (t.startsWith("#") ? t : `#${t.trim()}`)).filter(Boolean);
  const fullCaption = tags.length > 0 ? `${input.caption.trim()}\n\n${tags.join(" ")}` : input.caption.trim();
  const maxChars = CHANNEL_MAX_CHARS[input.channel] ?? null;
  const charCount = fullCaption.length;
  return {
    packageVersion: "2.2.0",
    mode: "MANUAL_FALLBACK",
    generatedAt: new Date().toISOString(),
    contentCode: input.contentCode,
    channel: input.channel,
    title: input.title ?? input.contentCode,
    caption: fullCaption,
    hashtags: tags,
    mediaFilenames: input.mediaFilenames ?? [],
    ctaLink: input.ctaLink ?? null,
    scheduledHint: input.scheduledHint ?? null,
    charCount,
    maxRecommendedChars: maxChars,
    withinCharLimit: maxChars === null ? true : charCount <= maxChars,
    instructions: [
      `Copy caption (${charCount} chars) into ${input.channel}.`,
      input.mediaFilenames?.length
        ? `Upload media in exact order: ${input.mediaFilenames.join(", ")}.`
        : "Attach approved visual asset before posting.",
      "Verify aspect ratio and CTA link preview, then confirm live publication.",
      "Record the external post URL/ID back in SOCIVI Publisher history.",
    ],
    autoPublished: false,
  };
}

export function getProviderCapabilitySummary(
  providerId: string,
  env: NodeJS.ProcessEnv = process.env,
): {
  providerId: string;
  tier: "extended" | "core_or_unknown";
  configured: boolean;
  classification: "CONFIGURATION_REQUIRED" | "IMPLEMENTED" | "PLANNED";
  requiresManualFallback: boolean;
  capabilities: ExtendedProviderDescriptor["capabilities"] | null;
} {
  const ext = EXTENDED_SOCIAL_PROVIDERS.find((p) => p.id === providerId);
  if (!ext) {
    return {
      providerId,
      tier: "core_or_unknown",
      configured: false,
      classification: "CONFIGURATION_REQUIRED",
      requiresManualFallback: true,
      capabilities: null,
    };
  }
  const configured = isExtendedProviderConfigured(ext, env);
  return {
    providerId,
    tier: "extended",
    configured,
    classification: configured ? "IMPLEMENTED" : ext.status === "pending_review" ? "PLANNED" : "CONFIGURATION_REQUIRED",
    requiresManualFallback: !configured || ext.status === "pending_review",
    capabilities: ext.capabilities,
  };
}
