/**
 * SocialFlow V1.3 Social Connect Hub Service.
 * Multi-workspace server-side account registry & per-account publishing fan-out.
 * Guarantees:
 * - Access tokens stay strictly server-side (never returned by listAccounts/toPublic).
 * - Multi-account publishing creates an independent job per target account.
 * - Retrying a campaign skips accounts that are already published.
 * - Duplicate idempotency keys never trigger duplicate external publishes.
 */
import crypto from "crypto";
import { defaultSocialProviderRegistry, SocialProviderRegistry } from "./providerRegistry";
import type {
  SocialAccountPublicRecord,
  SocialAccountSecretRecord,
  SocialConnectionStatus,
  SocialProviderId,
  SocialPublishResult,
} from "./types";

export interface ConnectAccountInput {
  workspaceId: string;
  provider: SocialProviderId;
  displayName: string;
  externalAccountId: string;
  accountType?: SocialAccountPublicRecord["accountType"];
  avatarUrl?: string;
  grantedScopes?: string[];
  accessToken?: string;
  tokenExpiresAt?: string | null;
}

export interface MultiAccountPublishInput {
  workspaceId: string;
  campaignId: string;
  accountIds: string[];
  content: string;
  perAccountContent?: Record<string, string>;
  mediaType?: "text" | "image" | "video" | "short_video";
  mediaUrl?: string;
  thumbnailUrl?: string;
  title?: string;
  idempotencyKey?: string;
  executionMode: "demo" | "live";
  onlyFailedRetry?: boolean;
}

function toPublicAccount(account: SocialAccountSecretRecord): SocialAccountPublicRecord {
  const { accessToken, refreshToken: _rt, ...rest } = account;
  return {
    ...rest,
    hasServerToken: Boolean(accessToken),
  };
}

export class SocialHubService {
  private readonly registry: SocialProviderRegistry;
  private readonly accounts = new Map<string, SocialAccountSecretRecord>();
  private readonly publishHistory = new Map<string, SocialPublishResult>();

  constructor(registry: SocialProviderRegistry = defaultSocialProviderRegistry) {
    this.registry = registry;
  }

  private key(workspaceId: string, accountId: string): string {
    return `${workspaceId}::${accountId}`;
  }

  getProviderCatalog(env: NodeJS.ProcessEnv = process.env) {
    return this.registry.list().map((p) => ({
      ...p.metadata,
      configured: p.isConfigured(env),
      effectiveStatus: p.isConfigured(env)
        ? p.metadata.capabilities.oauthConnection === "pending_review"
          ? ("pending_review" as SocialConnectionStatus)
          : ("disconnected" as SocialConnectionStatus)
        : ("configuration_required" as SocialConnectionStatus),
    }));
  }

  listAccounts(workspaceId: string): SocialAccountPublicRecord[] {
    return [...this.accounts.values()]
      .filter((a) => a.workspaceId === workspaceId)
      .map(toPublicAccount);
  }

  async connectAccount(
    input: ConnectAccountInput,
    env: NodeJS.ProcessEnv = process.env,
  ): Promise<SocialAccountPublicRecord> {
    const provider = this.registry.get(input.provider);
    if (!provider) {
      throw new Error(`Unsupported social provider: ${input.provider}`);
    }

    const accountId = `${input.provider}_${crypto.createHash("sha256").update(`${input.workspaceId}:${input.externalAccountId}`).digest("hex").slice(0, 10)}`;
    const record: SocialAccountSecretRecord = {
      accountId,
      workspaceId: input.workspaceId,
      provider: input.provider,
      displayName: input.displayName.trim(),
      accountType: input.accountType ?? "page",
      externalAccountId: input.externalAccountId.trim(),
      avatarUrl: input.avatarUrl,
      status: "configuration_required",
      grantedScopes: input.grantedScopes ?? [],
      requiredScopes: provider.metadata.requiredScopes,
      lastSyncedAt: null,
      tokenExpiresAt: input.tokenExpiresAt ?? null,
      lastErrorCode: null,
      lastErrorMessage: null,
      hasServerToken: Boolean(input.accessToken),
      accessToken: input.accessToken,
    };

    const check = await provider.checkConnection(record, env);
    record.status = check.status;
    record.lastSyncedAt = check.checkedAt;
    record.lastErrorCode = check.errorCode ?? null;
    record.lastErrorMessage = check.errorMessage ?? null;
    if (check.displayName) record.displayName = check.displayName;

    this.accounts.set(this.key(input.workspaceId, accountId), record);
    return toPublicAccount(record);
  }

  async testConnection(
    workspaceId: string,
    accountId: string,
    env: NodeJS.ProcessEnv = process.env,
  ): Promise<SocialAccountPublicRecord | null> {
    const record = this.accounts.get(this.key(workspaceId, accountId));
    if (!record) return null;
    const provider = this.registry.get(record.provider);
    if (!provider) return toPublicAccount(record);

    const check = await provider.checkConnection(record, env);
    record.status = check.status;
    record.lastSyncedAt = check.checkedAt;
    record.lastErrorCode = check.errorCode ?? null;
    record.lastErrorMessage = check.errorMessage ?? null;
    this.accounts.set(this.key(workspaceId, accountId), record);
    return toPublicAccount(record);
  }

  disconnectAccount(workspaceId: string, accountId: string): SocialAccountPublicRecord | null {
    const record = this.accounts.get(this.key(workspaceId, accountId));
    if (!record) return null;
    record.accessToken = undefined;
    record.refreshToken = undefined;
    record.hasServerToken = false;
    record.status = "disconnected";
    record.lastErrorCode = null;
    record.lastErrorMessage = null;
    record.lastSyncedAt = new Date().toISOString();
    this.accounts.set(this.key(workspaceId, accountId), record);
    return toPublicAccount(record);
  }

  getPublishHistory(workspaceId: string, campaignId?: string): SocialPublishResult[] {
    return [...this.publishHistory.values()].filter(
      (r) => r.workspaceId === workspaceId && (!campaignId || r.campaignId === campaignId),
    );
  }

  async publishToAccounts(
    input: MultiAccountPublishInput,
    env: NodeJS.ProcessEnv = process.env,
  ): Promise<SocialPublishResult[]> {
    const results: SocialPublishResult[] = [];
    const baseKey = input.idempotencyKey || `${input.campaignId}`;

    for (const accountId of input.accountIds) {
      const targetKey = `${input.workspaceId}::${input.campaignId}::${accountId}::${baseKey}`;
      const existing = this.publishHistory.get(targetKey);

      // Never repost already-published accounts or duplicate idempotency hits
      if (existing && (existing.status === "published" || (!input.onlyFailedRetry && existing.ok))) {
        results.push({ ...existing });
        continue;
      }
      if (input.onlyFailedRetry && existing && existing.status !== "failed" && existing.status !== "retry_wait") {
        results.push({ ...existing });
        continue;
      }

      const account = this.accounts.get(this.key(input.workspaceId, accountId));
      if (!account) {
        const missingRes: SocialPublishResult = {
          ok: false,
          status: "failed",
          provider: "facebook_pages",
          accountId,
          workspaceId: input.workspaceId,
          campaignId: input.campaignId,
          idempotencyKey: targetKey,
          executionMode: input.executionMode,
          errorCode: "account_not_found",
          errorMessage: `Không tìm thấy tài khoản ${accountId} trong workspace ${input.workspaceId}.`,
          retryable: false,
        };
        this.publishHistory.set(targetKey, missingRes);
        results.push(missingRes);
        continue;
      }

      const provider = this.registry.get(account.provider);
      if (!provider) {
        const unsup: SocialPublishResult = {
          ok: false,
          status: "configuration_required",
          provider: account.provider,
          accountId,
          workspaceId: input.workspaceId,
          campaignId: input.campaignId,
          idempotencyKey: targetKey,
          executionMode: input.executionMode,
          errorCode: "provider_unsupported",
          errorMessage: `Provider ${account.provider} chưa được hỗ trợ.`,
          retryable: false,
        };
        this.publishHistory.set(targetKey, unsup);
        results.push(unsup);
        continue;
      }

      const finalContent = input.perAccountContent?.[accountId] ?? input.content;
      const result = await provider.publishPost(
        {
          workspaceId: input.workspaceId,
          campaignId: input.campaignId,
          account,
          content: finalContent,
          mediaType: input.mediaType ?? "text",
          mediaUrl: input.mediaUrl,
          thumbnailUrl: input.thumbnailUrl,
          title: input.title,
          idempotencyKey: targetKey,
          executionMode: input.executionMode,
        },
        env,
      );

      if (result.status === "expired" || result.status === "rate_limited" || result.status === "permission_required") {
        account.status = result.status;
        account.lastErrorCode = result.errorCode ?? null;
        account.lastErrorMessage = result.errorMessage ?? null;
        this.accounts.set(this.key(input.workspaceId, accountId), account);
      }

      this.publishHistory.set(targetKey, result);
      results.push(result);
    }

    return results;
  }
}

export const defaultSocialHubService = new SocialHubService();
