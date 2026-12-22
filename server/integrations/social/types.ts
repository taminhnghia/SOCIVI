/**
 * SocialFlow V1.3 Social Connect Hub — Canonical Provider Types & Interfaces.
 * Supports 6 official providers with explicit per-capability declarations.
 * Never returns raw access tokens to API consumers or logs.
 */

export type SocialProviderId =
  | "facebook_pages"
  | "instagram_professional"
  | "zalo_oa"
  | "tiktok"
  | "youtube"
  | "linkedin_org";

export type SocialConnectionStatus =
  | "connected"
  | "disconnected"
  | "expired"
  | "permission_required"
  | "configuration_required"
  | "pending_review"
  | "rate_limited"
  | "unsupported"
  | "error";

export type CapabilitySupport = "supported" | "pending_review" | "unsupported";

export interface SocialProviderCapabilities {
  oauthConnection: CapabilitySupport;
  accountListing: CapabilitySupport;
  tokenRefresh: CapabilitySupport;
  accountDisconnect: CapabilitySupport;
  textPublishing: CapabilitySupport;
  imagePublishing: CapabilitySupport;
  videoPublishing: CapabilitySupport;
  shortVideoPublishing: CapabilitySupport;
  commentManagement: CapabilitySupport;
  messageManagement: CapabilitySupport;
  analytics: CapabilitySupport;
  webhookSubscription: CapabilitySupport;
}

export interface SocialProviderConstraints {
  maxTextLength: number;
  maxHashtags: number;
  supportedMediaTypes: Array<"text" | "image" | "video" | "short_video">;
  maxVideoDurationSeconds?: number;
  maxImageSizeMb?: number;
  maxVideoSizeMb?: number;
  notesVi: string;
}

export interface SocialAccountPublicRecord {
  accountId: string;
  workspaceId: string;
  provider: SocialProviderId;
  displayName: string;
  accountType: "page" | "professional" | "oa" | "channel" | "creator" | "organization";
  externalAccountId: string;
  avatarUrl?: string;
  status: SocialConnectionStatus;
  grantedScopes: string[];
  requiredScopes: string[];
  lastSyncedAt: string | null;
  tokenExpiresAt: string | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  hasServerToken: boolean;
}

export interface SocialAccountSecretRecord extends SocialAccountPublicRecord {
  /** Stored strictly server-side; stripped before returning over HTTP. */
  accessToken?: string;
  refreshToken?: string;
}

export interface SocialPublishInput {
  workspaceId: string;
  campaignId: string;
  account: SocialAccountSecretRecord;
  content: string;
  mediaType?: "text" | "image" | "video" | "short_video";
  mediaUrl?: string;
  thumbnailUrl?: string;
  title?: string;
  idempotencyKey: string;
  executionMode: "demo" | "live";
}

export type SocialPublishOutcomeStatus =
  | "published"
  | "dispatched"
  | "confirmation_pending"
  | "simulated"
  | "failed"
  | "retry_wait"
  | "configuration_required"
  | "permission_required"
  | "rate_limited"
  | "expired";

export interface SocialPublishResult {
  ok: boolean;
  status: SocialPublishOutcomeStatus;
  provider: SocialProviderId;
  accountId: string;
  workspaceId: string;
  campaignId: string;
  idempotencyKey: string;
  executionMode: "demo" | "live";
  externalPostId?: string;
  externalPostUrl?: string;
  publishedAt?: string;
  errorCode?: string;
  errorMessage?: string;
  retryable?: boolean;
}

export interface SocialConnectionCheckResult {
  status: SocialConnectionStatus;
  grantedScopes?: string[];
  displayName?: string;
  externalAccountId?: string;
  errorCode?: string;
  errorMessage?: string;
  checkedAt: string;
}

export interface SocialProviderMetadata {
  id: SocialProviderId;
  displayName: string;
  officialApi: string;
  docsUrl: string;
  priority: number;
  requiredEnvVars: string[];
  requiredScopes: string[];
  capabilities: SocialProviderCapabilities;
  constraints: SocialProviderConstraints;
}

export interface SocialProvider {
  readonly metadata: SocialProviderMetadata;
  isConfigured(env?: NodeJS.ProcessEnv): boolean;
  checkConnection(
    account: SocialAccountSecretRecord,
    env?: NodeJS.ProcessEnv,
  ): Promise<SocialConnectionCheckResult>;
  refreshToken(
    account: SocialAccountSecretRecord,
    env?: NodeJS.ProcessEnv,
  ): Promise<{ ok: boolean; status: SocialConnectionStatus; expiresAt?: string; errorMessage?: string }>;
  publishPost(
    input: SocialPublishInput,
    env?: NodeJS.ProcessEnv,
  ): Promise<SocialPublishResult>;
}
