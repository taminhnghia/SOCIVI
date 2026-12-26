/**
 * SOCIVI V2.11.0-rc.1 — Live Integration & Operational Excellence (MP131–MP140).
 *
 * Consolidates real Meta Graph API lifecycle, trusted publishing provider injection,
 * server-side cloud media object verification, durable multi-instance replay guards,
 * raw-body webhook verification, separated runtime health, and the Go-Live Center
 * using the 6 mandatory explicit status categories.
 */
import crypto from "node:crypto";
import { defaultPlatformStore } from "../persistence/workspacePlatformStore";
import { defaultV29Store, type V29DurableEnterpriseStore, type V29StoredRecord } from "../persistence/v29DurableStore";
import { ALLOWLISTED_DEMO_WORKSPACES } from "../middleware/workspaceGuard";
import {
  getMetaGraphApiBase,
  getMetaGraphApiVersion,
  type FetchLike,
} from "../integrations/social/providers";
import { defaultSocialProviderRegistry } from "../integrations/social/providerRegistry";
import {
  decryptCredentialVersioned,
  saveVerifiedSocialAccount,
  type V29PublishJobRecord,
  type V29SocialAccountRecord,
} from "./sociviV29EnterpriseService";
import {
  getLivePublishKillSwitch,
  type V210SchedulerHeartbeat,
  type V210UploadTicket,
} from "./sociviV210Service";
import { detectFileSignature } from "./mediaStorageAdapters";
import {
  META_MIN_SCOPES,
  classifyPublishErrorDomain,
  evaluatePostReadback,
  orderAssetsForProvider,
  type CustomerZeroVerificationStatus,
  type MediaOrderingPolicyId,
  type OrderedMediaAssetManifest,
  type PublishErrorDomain,
} from "./customerZeroService";
import { enqueueSheetWritebackOnly } from "./googleWorkspaceSyncService";

export const V211_VERSION = "2.12.0-rc.1" as const;

export type V211StatusCategory =
  | "NOT_CONFIGURED"
  | "CONFIGURED_NOT_VERIFIED"
  | "PERMISSION_REQUIRED"
  | "VERIFIED_LIVE"
  | "FAILED"
  | "DISABLED";

export interface V211ProviderPublishEvidence {
  verified: true;
  providerId: string;
  externalPostId: string;
  permalink: string | null;
  firstCommentId: string | null;
  graphApiVersion: string;
  verifiedAt: string;
}

export interface V211RawWebhookEvent extends V29StoredRecord {
  eventId: string;
  providerId: string;
  pageId: string | null;
  eventType: string;
  signatureVerified: boolean;
  payloadSummary: string;
  receivedAt: string;
}

export interface V211ProviderHealthRecord extends V29StoredRecord {
  lastAttemptAt: string;
  lastSuccessAt: string | null;
  lastError: string | null;
  lastProviderId: string;
  consecutiveFailures: number;
}

// ─── MP131: Canonical Domain Map & Strict Demo-vs-Live Guard ────────────────
export const V211_CANONICAL_DOMAINS = {
  persistence: "server/persistence/v29DurableStore.ts",
  providerRegistry: "server/integrations/social/providerRegistry.ts",
  facebookProvider: "server/integrations/social/providers.ts",
  publishingEngine: "server/services/sociviV29EnterpriseService.ts",
  schedulerWorker: "server/services/sociviV210Service.ts",
  liveIntegration: "server/services/sociviV211LiveService.ts",
  workerAuth: "server/middleware/workerAuth.ts",
  mediaStorage: "server/services/mediaStorageAdapters.ts",
  workflowsAndInbox: "server/services/sociviV29WorkflowAndAgencyService.ts",
} as const;

export function isDemoContentItem(item: { id?: string; tags?: string[]; contentCode?: string; status?: string }): boolean {
  const tags = Array.isArray(item.tags) ? item.tags.map((t) => String(t).toLowerCase()) : [];
  const code = String(item.contentCode || "").toUpperCase();
  const id = String(item.id || "").toLowerCase();
  return (
    tags.includes("demo") ||
    tags.includes("seed") ||
    tags.includes("sample") ||
    code.startsWith("DEMO-") ||
    code.startsWith("SEED-") ||
    id.startsWith("demo_") ||
    id.startsWith("seed_")
  );
}

// ─── MP132: Real Facebook Pages OAuth Exchange, Discovery & Permissions ─────
export function buildMetaOAuthConfig(env: NodeJS.ProcessEnv = process.env) {
  const appId = (env.FACEBOOK_APP_ID || env.META_APP_ID || "").trim();
  const appSecret = (env.FACEBOOK_APP_SECRET || env.META_APP_SECRET || "").trim();
  const redirectUri = (env.META_REDIRECT_URI || "").trim();
  const graphApiVersion = getMetaGraphApiVersion(env);
  const configured = Boolean(appId && appSecret);
  return {
    configured,
    graphApiVersion,
    graphApiBase: getMetaGraphApiBase(env),
    hasRedirectUri: Boolean(redirectUri),
    missingEnvVars: [
      !appId ? "FACEBOOK_APP_ID" : null,
      !appSecret ? "FACEBOOK_APP_SECRET" : null,
      !redirectUri ? "META_REDIRECT_URI" : null,
    ].filter((x): x is string => Boolean(x)),
    requiredScopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
    optionalScopes: ["pages_messaging", "read_insights", "instagram_basic", "instagram_content_publish"],
  };
}

export async function exchangeFacebookCodeAndDiscoverPages(
  input: {
    code: string;
    redirectUri: string;
    fetchFn?: FetchLike;
    env?: NodeJS.ProcessEnv;
  },
): Promise<
  | {
      ok: true;
      graphApiVersion: string;
      userAccessTokenExpiresIn: number | null;
      grantedScopes: string[];
      pages: Array<{ pageId: string; name: string; tasks: string[]; pageAccessToken: string }>;
    }
  | { ok: false; status: V211StatusCategory; code: string; error: string }
> {
  const env = input.env ?? process.env;
  const cfg = buildMetaOAuthConfig(env);
  if (!cfg.configured) {
    return {
      ok: false,
      status: "NOT_CONFIGURED",
      code: "META_APP_NOT_CONFIGURED",
      error: `Missing Meta App credentials: ${cfg.missingEnvVars.join(", ")}.`,
    };
  }
  const fetchFn = input.fetchFn ?? fetch;
  const appId = (env.FACEBOOK_APP_ID || env.META_APP_ID || "").trim();
  const appSecret = (env.FACEBOOK_APP_SECRET || env.META_APP_SECRET || "").trim();

  try {
    // 1. Exchange authorization code for user access token
    const tokenUrl =
      `${cfg.graphApiBase}/oauth/access_token?` +
      new URLSearchParams({
        client_id: appId,
        client_secret: appSecret,
        redirect_uri: input.redirectUri,
        code: input.code,
      }).toString();

    const tokenRes = await fetchFn(tokenUrl, { method: "GET", signal: AbortSignal.timeout(10_000) });
    const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      error?: { message?: string; code?: number };
    };
    if (!tokenRes.ok || !tokenJson.access_token) {
      return {
        ok: false,
        status: "FAILED",
        code: `META_OAUTH_EXCHANGE_${tokenJson.error?.code ?? tokenRes.status}`,
        error: tokenJson.error?.message || `Meta OAuth exchange failed (HTTP ${tokenRes.status}).`,
      };
    }

    // 2. Inspect granted permissions via /me/permissions
    const permUrl = `${cfg.graphApiBase}/me/permissions?access_token=${encodeURIComponent(tokenJson.access_token)}`;
    const permRes = await fetchFn(permUrl, { method: "GET", signal: AbortSignal.timeout(10_000) });
    const permJson = (await permRes.json().catch(() => ({}))) as {
      data?: Array<{ permission: string; status: string }>;
    };
    const grantedScopes = (permJson.data ?? [])
      .filter((p) => p.status === "granted")
      .map((p) => p.permission);

    // 3. Discover authorized Facebook Pages via /me/accounts
    const pagesUrl = `${cfg.graphApiBase}/me/accounts?fields=id,name,access_token,tasks&access_token=${encodeURIComponent(tokenJson.access_token)}`;
    const pagesRes = await fetchFn(pagesUrl, { method: "GET", signal: AbortSignal.timeout(10_000) });
    const pagesJson = (await pagesRes.json().catch(() => ({}))) as {
      data?: Array<{ id: string; name: string; access_token?: string; tasks?: string[] }>;
      error?: { message?: string; code?: number };
    };
    if (!pagesRes.ok || pagesJson.error) {
      return {
        ok: false,
        status: pagesRes.status === 403 ? "PERMISSION_REQUIRED" : "FAILED",
        code: `META_PAGE_DISCOVERY_${pagesJson.error?.code ?? pagesRes.status}`,
        error: pagesJson.error?.message || "Failed to discover Facebook Pages.",
      };
    }

    const pages = (pagesJson.data ?? [])
      .filter((p) => p.id && p.access_token)
      .map((p) => ({
        pageId: p.id,
        name: p.name,
        tasks: Array.isArray(p.tasks) ? p.tasks : [],
        pageAccessToken: p.access_token!,
      }));

    return {
      ok: true,
      graphApiVersion: cfg.graphApiVersion,
      userAccessTokenExpiresIn: tokenJson.expires_in ?? null,
      grantedScopes,
      pages,
    };
  } catch (err) {
    return {
      ok: false,
      status: "FAILED",
      code: "META_NETWORK_ERROR",
      error: err instanceof Error ? err.message : "Network error communicating with Meta Graph API.",
    };
  }
}

export async function assignVerifiedFacebookPage(
  input: {
    workspaceId: string;
    brandId: string;
    pageId: string;
    pageName: string;
    pageAccessToken: string;
    grantedScopes: string[];
    tokenExpiresAt?: string | null;
    fetchFn?: FetchLike;
    env?: NodeJS.ProcessEnv;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const env = input.env ?? process.env;
  const fetchFn = input.fetchFn ?? fetch;
  const apiBase = getMetaGraphApiBase(env);

  // Verify the Page token directly against Meta Graph API before marking CONNECTED
  const verifyRes = await fetchFn(
    `${apiBase}/${encodeURIComponent(input.pageId)}?fields=id,name&access_token=${encodeURIComponent(input.pageAccessToken)}`,
    { method: "GET", signal: AbortSignal.timeout(10_000) },
  );
  const verifyData = (await verifyRes.json().catch(() => ({}))) as {
    id?: string;
    name?: string;
    error?: { message?: string; code?: number };
  };
  if (!verifyRes.ok || !verifyData.id || verifyData.id !== input.pageId) {
    return {
      ok: false as const,
      status: (verifyRes.status === 403 ? "PERMISSION_REQUIRED" : "FAILED") as V211StatusCategory,
      error: verifyData.error?.message || "Meta Graph API failed to verify Page token ownership.",
    };
  }

  const saved = await saveVerifiedSocialAccount(
    {
      workspaceId: input.workspaceId,
      brandId: input.brandId,
      providerId: "facebook_pages",
      externalAccountId: verifyData.id,
      displayName: verifyData.name || input.pageName,
      accountType: "page",
      grantedScopes: input.grantedScopes,
      accessToken: input.pageAccessToken,
      tokenExpiresAt: input.tokenExpiresAt ?? null,
      verifiedByProvider: true,
    },
    store,
    env,
  );

  // Return token-free account summary only
  return {
    ok: true as const,
    status: saved.account.status === "CONNECTED" ? ("VERIFIED_LIVE" as V211StatusCategory) : ("PERMISSION_REQUIRED" as V211StatusCategory),
    account: {
      accountId: saved.account.accountId,
      brandId: saved.account.brandId,
      providerId: saved.account.providerId,
      externalAccountId: saved.account.externalAccountId,
      displayName: saved.account.displayName,
      status: saved.account.status,
      grantedScopes: saved.account.grantedScopes,
      verifiedByProvider: saved.account.verifiedByProvider,
      lastHealthCheckAt: saved.account.lastHealthCheckAt,
    },
  };
}

// ─── MP133: Canonical Trusted Provider Publisher for Scheduler Runtime ──────
async function updateProviderHealth(
  workspaceId: string,
  providerId: string,
  outcome: { ok: boolean; error?: string },
  store: V29DurableEnterpriseStore,
) {
  const nowIso = new Date().toISOString();
  const prev = await store.get<V211ProviderHealthRecord>(workspaceId, "auditEvents", `provider_health_${providerId}`);
  await store.put<V211ProviderHealthRecord>(workspaceId, "auditEvents", {
    id: `provider_health_${providerId}`,
    workspaceId,
    lastProviderId: providerId,
    lastAttemptAt: nowIso,
    lastSuccessAt: outcome.ok ? nowIso : prev?.lastSuccessAt ?? null,
    lastError: outcome.ok ? null : outcome.error ?? "Provider publish failed.",
    consecutiveFailures: outcome.ok ? 0 : (prev?.consecutiveFailures ?? 0) + 1,
  });
}

export interface CanonicalMediaBinaryLoader {
  (asset: OrderedMediaAssetManifest): Promise<
    { ok: true; bytes: Uint8Array; mimeType: string; filename: string } | { ok: false; error: string }
  >;
}

/**
 * GET-only reconciliation against Meta Graph API published posts for a Page.
 * Scans by contentCode/hash/caption snippet with cursor; NEVER triggers any POST mutation.
 * Fails closed if the Page feed cannot be read.
 */
export async function reconcileFacebookPagePostGetOnly(input: {
  pageId: string;
  accessToken: string;
  contentCode: string;
  captionSnippet?: string;
  maxPages?: number;
  fetchFn?: FetchLike;
  env?: NodeJS.ProcessEnv;
}): Promise<
  | {
      ok: true;
      found: boolean;
      matchedPostId: string | null;
      permalink: string | null;
      createdTime: string | null;
    }
  | { ok: false; errorDomain: PublishErrorDomain; code: string; error: string }
> {
  const fetchFn = input.fetchFn ?? fetch;
  const apiBase = getMetaGraphApiBase(input.env ?? process.env);
  const codeLower = input.contentCode.trim().toLowerCase();
  const snipLower = (input.captionSnippet || "").trim().slice(0, 60).toLowerCase();
  const maxPages = Math.max(1, Math.min(5, input.maxPages ?? 3));

  let nextUrl: string | null =
    `${apiBase}/${encodeURIComponent(input.pageId)}/published_posts?fields=id,message,permalink_url,created_time,from&limit=25&access_token=${encodeURIComponent(input.accessToken)}`;

  try {
    for (let p = 0; p < maxPages && nextUrl; p += 1) {
      const res = await fetchFn(nextUrl, { method: "GET", signal: AbortSignal.timeout(10_000) });
      const data = (await res.json().catch(() => ({}))) as {
        data?: Array<{ id?: string; message?: string; permalink_url?: string; created_time?: string; from?: { id?: string } }>;
        paging?: { next?: string };
        error?: { code?: number; message?: string };
      };
      if (!res.ok || data.error) {
        const cls = classifyPublishErrorDomain({
          httpStatus: res.status,
          metaErrorCode: data.error?.code,
          message: data.error?.message,
          stage: "readback",
        });
        return { ok: false, errorDomain: cls.domain, code: cls.code, error: cls.messageEn };
      }

      for (const post of data.data ?? []) {
        if (post.from?.id && post.from.id !== input.pageId) continue;
        const msg = String(post.message || "").toLowerCase();
        if ((codeLower && msg.includes(codeLower)) || (snipLower && snipLower.length >= 16 && msg.includes(snipLower))) {
          return {
            ok: true,
            found: true,
            matchedPostId: String(post.id || ""),
            permalink: post.permalink_url || null,
            createdTime: post.created_time || null,
          };
        }
      }
      nextUrl = data.paging?.next || null;
    }
    return { ok: true, found: false, matchedPostId: null, permalink: null, createdTime: null };
  } catch (err) {
    return {
      ok: false,
      errorDomain: "verification",
      code: "RECONCILE_READ_FAILED",
      error: err instanceof Error ? err.message : "Failed to read Page published_posts during reconciliation.",
    };
  }
}

/**
 * MP133 / MP171–MP185: Canonical Trusted Provider Publisher for Scheduler Runtime.
 * - Rejects demo/seed content, unapproved content, unverified Pages, missing minimal scopes.
 * - Supports TEXT, MULTI_IMAGE (private binary upload published=false, durable ID persistence,
 *   EXACTLY ONE POST /feed with versioned attached_media policy), and VIDEO/REEL capability check.
 * - NEVER falls back photo/video posts to text-only.
 * - Enforces mandatory GET readback verification before returning PUBLISHED_VERIFIED.
 * - Never blind-retries after timeout/lost ack/5xx/200 missing ID (returns outcome: "uncertain").
 * - Never auto-deletes, never reposts, never forces auto first-comment.
 * - Sheet write-back errors enqueue write-back-only retries (NEVER repost).
 */
export function createCanonicalProviderPublisher(options: {
  workspaceId: string;
  store?: V29DurableEnterpriseStore;
  fetchFn?: FetchLike;
  env?: NodeJS.ProcessEnv;
  loadMediaBytes?: CanonicalMediaBinaryLoader;
  orderingPolicyId?: MediaOrderingPolicyId;
  visualOrderVerified?: boolean;
  protectFeedDispatch?: boolean;
  feedDispatchKey?: string;
  sheetWriteback?: { sheetId: string; sheetRange?: string; writeFn?: (payload: { postId: string; permalink: string; actualTime: string; contentCode: string; verificationStatus: CustomerZeroVerificationStatus }) => Promise<{ ok: boolean; error?: string }> };
  mediaManifestByContentId?: (contentId: string) => Promise<OrderedMediaAssetManifest[]> | OrderedMediaAssetManifest[];
  enableFirstComment?: boolean;
}) {
  const store = options.store ?? defaultV29Store;
  const fetchFn = options.fetchFn ?? fetch;
  const env = options.env ?? process.env;

  return async (
    job: V29PublishJobRecord,
  ): Promise<
    | {
        outcome: "published";
        externalPostId: string;
        permalink?: string;
        verificationStatus?: CustomerZeroVerificationStatus;
        uploadedMediaIds?: string[];
        sheetWritebackPending?: boolean;
      }
    | {
        outcome: "uncertain";
        error: string;
        errorDomain?: PublishErrorDomain;
        verificationStatus?: CustomerZeroVerificationStatus;
        externalPostId?: string;
        uploadedMediaIds?: string[];
      }
    | {
        outcome: "failed";
        error: string;
        errorDomain?: PublishErrorDomain;
        rateLimitResetSeconds?: number;
      }
  > => {
    const bucket = defaultPlatformStore.ensureWorkspace(options.workspaceId);
    const item = bucket.contentItems.find((c) => c.id === job.contentId);
    if (!item) {
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "CONTENT_NOT_FOUND" }, store);
      return { outcome: "failed", error: "Content item not found in workspace.", errorDomain: "publish" };
    }
    if (isDemoContentItem(item)) {
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "DEMO_CONTENT_BLOCKED" }, store);
      return {
        outcome: "failed",
        error: "DEMO_CONTENT_BLOCKED: Demo/seed content cannot execute live publishing.",
        errorDomain: "publish",
      };
    }
    if (item.approvalStatus !== "approved") {
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "APPROVAL_REQUIRED" }, store);
      return {
        outcome: "failed",
        error: "APPROVAL_REQUIRED: Unapproved content cannot be published live.",
        errorDomain: "publish",
      };
    }

    const acct = await store.get<V29SocialAccountRecord>(options.workspaceId, "socialAccounts", job.accountId);
    if (!acct || acct.workspaceId !== options.workspaceId || acct.status !== "CONNECTED" || !acct.verifiedByProvider) {
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "ACCOUNT_NOT_VERIFIED" }, store);
      return {
        outcome: "failed",
        error: "ACCOUNT_NOT_VERIFIED: Account missing, unverified, or not owned by workspace.",
        errorDomain: "connection",
      };
    }

    if (job.providerId === "facebook_pages") {
      const missingScopes = META_MIN_SCOPES.filter((s) => !acct.grantedScopes.includes(s));
      if (missingScopes.length > 0) {
        await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "MISSING_MIN_SCOPES" }, store);
        return {
          outcome: "failed",
          error: `PERMISSION_REQUIRED: Missing minimal Meta scopes (${missingScopes.join(", ")}).`,
          errorDomain: "connection",
        };
      }
    }

    const cred = await store.get<V29StoredRecord & { accessEnvelope?: string; revoked?: boolean }>(
      options.workspaceId,
      "encryptedCredentials",
      job.accountId,
    );
    if (!cred || cred.revoked || !cred.accessEnvelope) {
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "CREDENTIAL_MISSING_OR_REVOKED" }, store);
      return {
        outcome: "failed",
        error: "CREDENTIAL_MISSING_OR_REVOKED: Reconnect account via OAuth.",
        errorDomain: "connection",
      };
    }

    let accessToken = "";
    try {
      accessToken = decryptCredentialVersioned(cred.accessEnvelope, env);
    } catch {
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "CREDENTIAL_DECRYPT_FAILED" }, store);
      return {
        outcome: "failed",
        error: "CREDENTIAL_DECRYPT_FAILED: Verify SOCIVI_TOKEN_ENCRYPTION_KEY.",
        errorDomain: "connection",
      };
    }

    if (job.providerId !== "facebook_pages") {
      const reg = defaultSocialProviderRegistry.get(job.providerId as never);
      const msg = reg
        ? `PROVIDER_NOT_LIVE_VERIFIED: ${reg.metadata.displayName} live publishing adapter requires provider app review.`
        : `PROVIDER_UNAVAILABLE: Unsupported provider ${job.providerId}.`;
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: msg }, store);
      return { outcome: "failed", error: msg, errorDomain: "connection" };
    }

    const apiBase = getMetaGraphApiBase(env);
    // Preserve exact VI–EN caption verbatim when both are present
    const fullCaption = [item.captionVi?.trim(), item.captionEn?.trim()].filter(Boolean).join("\n\n") || item.title || "";
    const manifestAssets = options.mediaManifestByContentId
      ? await options.mediaManifestByContentId(item.id)
      : [];

    const hasExpectedMedia = (item.mediaFilenames ?? []).length > 0 || manifestAssets.length > 0;
    const isVideoPost = manifestAssets.some((a) => a.mediaKind === "video");

    // Never silently downgrade media posts to text-only
    if (isVideoPost) {
      const msg = "MANUAL_PACKAGE_REQUIRED: Video/Reel live publishing requires verified Reels upload session & QC approval.";
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: msg }, store);
      return { outcome: "failed", error: msg, errorDomain: "publish" };
    }
    if (hasExpectedMedia && manifestAssets.length === 0) {
      const msg = "HOLD_MISSING_MEDIA_MANIFEST: Media filenames specified but verified binary manifest is empty; refusing text-only fallback.";
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: msg }, store);
      return { outcome: "failed", error: msg, errorDomain: "publish" };
    }

    const dispatchId = `feed_dispatch_${crypto.createHash("sha256").update(String(options.feedDispatchKey ?? job.jobId ?? "")).digest("hex").slice(0,32)}`;
    if (options.protectFeedDispatch && await store.get(options.workspaceId, "auditEvents", dispatchId)) {
      return { outcome: "uncertain", error: "FEED_DISPATCH_ALREADY_ATTEMPTED: GET-only reconciliation required.", verificationStatus: "CONFIRMATION_PENDING" };
    }

    // Durable checkpoint for uploaded unpublished photo IDs (survives crash before /feed dispatch)
    const checkpointId = `upload_ckpt_${job.jobId}`;
    const existingCkpt = await store.get<V29StoredRecord & { photoIdsByOrder: Record<number, string> }>(
      options.workspaceId,
      "auditEvents",
      checkpointId,
    );
    const mediaFingerprint=crypto.createHash("sha256").update(JSON.stringify(manifestAssets.map(a=>[a.orderIndex,a.sha256,a.driveFileId]))).digest("hex");
    if(options.protectFeedDispatch && existingCkpt && existingCkpt.mediaFingerprint!==mediaFingerprint) return {outcome:"uncertain",error:"MEDIA_CHANGED_AFTER_UPLOAD: reconcile only",verificationStatus:"CONFIRMATION_PENDING"};
    const photoIdsByOrder: Record<number, string> = { ...(existingCkpt?.photoIdsByOrder ?? {}) };
    const uploadedMediaIds: string[] = [];

    if (manifestAssets.length > 0) {
      if (!options.loadMediaBytes) {
        const msg = "MEDIA_LOADER_NOT_CONFIGURED: Private server-side media reader required for multi-photo upload.";
        await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: msg }, store);
        return { outcome: "failed", error: msg, errorDomain: "publish" };
      }

      const ordered = orderAssetsForProvider(manifestAssets, options.orderingPolicyId ?? "standard_01_02_03");
      for (const asset of ordered.uploadSequence) {
        if (photoIdsByOrder[asset.orderIndex]) {
          continue; // Already uploaded & persisted before crash recovery
        }
        const loaded = await options.loadMediaBytes(asset);
        if (!loaded.ok) {
          const msg = `MEDIA_READ_FAILED (${String(asset.orderIndex).padStart(2, "0")}): ${loaded.error}`;
          await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: msg }, store);
          return { outcome: "failed", error: msg, errorDomain: "publish" };
        }

        const form = new FormData();
        form.set("published", "false");
        form.set("access_token", accessToken);
        const safeBytes = new Uint8Array(loaded.bytes.byteLength);
        safeBytes.set(loaded.bytes);
        form.set("source", new Blob([safeBytes], { type: loaded.mimeType }), loaded.filename);

        try {
          const upRes = await fetchFn(`${apiBase}/${encodeURIComponent(acct.externalAccountId)}/photos`, {
            method: "POST",
            body: form,
            signal: AbortSignal.timeout(20_000),
          });
          const upJson = (await upRes.json().catch(() => ({}))) as { id?: string; error?: { code?: number; message?: string } };
          if (!upRes.ok || upJson.error || !upJson.id) {
            const cls = classifyPublishErrorDomain({
              httpStatus: upRes.status,
              metaErrorCode: upJson.error?.code,
              message: upJson.error?.message || `Photo upload HTTP ${upRes.status}`,
              stage: "upload",
            });
            if (cls.domain === "connection") {
              await store.put<V29SocialAccountRecord>(options.workspaceId, "socialAccounts", {
                ...acct,
                status: cls.code === "TOKEN_EXPIRED_OR_REVOKED" ? "TOKEN_EXPIRED" : "PERMISSION_REQUIRED",
                lastError: cls.messageEn,
                lastHealthCheckAt: new Date().toISOString(),
              });
            }
            await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: cls.code }, store);
            return { outcome: "failed", error: cls.messageEn, errorDomain: cls.domain };
          }
          photoIdsByOrder[asset.orderIndex] = String(upJson.id);
          await store.put(options.workspaceId, "auditEvents", {
            id: checkpointId,
            workspaceId: options.workspaceId,
            photoIdsByOrder: { ...photoIdsByOrder },
            mediaFingerprint,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Network error during photo upload.";
          await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: msg }, store);
          return { outcome: "uncertain", error: msg, errorDomain: "publish", uploadedMediaIds: Object.values(photoIdsByOrder) };
        }
      }

      // Build attached_media strictly per versioned policy
      for (const asset of ordered.attachedMediaSequence) {
        const pid = photoIdsByOrder[asset.orderIndex];
        if (!pid) {
          return {
            outcome: "failed",
            error: `Missing uploaded photo ID for slot ${String(asset.orderIndex).padStart(2, "0")}.`,
            errorDomain: "publish",
          };
        }
        uploadedMediaIds.push(pid);
      }
    }

    // Durable marker closes the crash / expired lease / lost acknowledgement retry window.
    if (options.protectFeedDispatch) {
      const id = dispatchId;
      const acquired = await store.transact(options.workspaceId, "auditEvents", async tx => {
        if (await tx.get(id)) return false;
        const now = new Date().toISOString();
        tx.set({ id, workspaceId: options.workspaceId, version: 1, createdAt: now, updatedAt: now, dispatchedAt: now, jobId:job.jobId, contentCode:item.contentCode, uploadedMediaIds, pageId: acct.externalAccountId });
        return true;
      });
      if (!acquired) return { outcome: "uncertain", error: "FEED_DISPATCH_ALREADY_ATTEMPTED: GET-only reconciliation required.", verificationStatus: "CONFIRMATION_PENDING" };
    }
    // Issue EXACTLY ONE POST /{pageId}/feed
    try {
      const params = new URLSearchParams();
      params.set("access_token", accessToken);
      params.set("message", fullCaption);
      if (job.utmUrl) params.set("link", job.utmUrl);
      uploadedMediaIds.forEach((pid, idx) => {
        params.set(`attached_media[${idx}]`, JSON.stringify({ media_fbid: pid }));
      });

      const res = await fetchFn(`${apiBase}/${encodeURIComponent(acct.externalAccountId)}/feed`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
        signal: AbortSignal.timeout(15_000),
      });

      if (res.status === 429) {
        const retryAfter = Number(res.headers.get("retry-after") || 300);
        await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "META_RATE_LIMIT" }, store);
        return {
          outcome: "failed",
          error: "Meta API rate limit hit.",
          errorDomain: "publish",
          rateLimitResetSeconds: Math.max(60, retryAfter),
        };
      }

      if (res.status >= 500) {
        const cls = classifyPublishErrorDomain({ httpStatus: res.status, stage: "feed" });
        await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: cls.code }, store);
        return {
          outcome: "uncertain",
          error: cls.messageEn,
          errorDomain: "publish",
          verificationStatus: "CONFIRMATION_PENDING",
          uploadedMediaIds,
        };
      }

      const json = (await res.json().catch(() => ({}))) as {
        id?: string;
        post_id?: string;
        error?: { code?: number; message?: string };
      };
      if (!res.ok || json.error) {
        const cls = classifyPublishErrorDomain({
          httpStatus: res.status,
          metaErrorCode: json.error?.code,
          message: json.error?.message || `Meta Graph API HTTP ${res.status}`,
          stage: "feed",
        });
        if (cls.domain === "connection") {
          await store.put<V29SocialAccountRecord>(options.workspaceId, "socialAccounts", {
            ...acct,
            status: cls.code === "TOKEN_EXPIRED_OR_REVOKED" ? "TOKEN_EXPIRED" : "PERMISSION_REQUIRED",
            lastError: cls.messageEn,
            lastHealthCheckAt: new Date().toISOString(),
          });
        }
        await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: cls.code }, store);
        return { outcome: "failed", error: cls.messageEn, errorDomain: cls.domain };
      }

      const externalPostId = String(json.post_id || json.id || "").trim();
      if (!externalPostId) {
        return {
          outcome: "uncertain",
          error: "Meta responded 200 without returning post ID; manual GET-only reconciliation required.",
          errorDomain: "verification",
          verificationStatus: "CONFIRMATION_PENDING",
          uploadedMediaIds,
        };
      }

      if (options.protectFeedDispatch) {
        const marker = await store.get(options.workspaceId, "auditEvents", dispatchId);
        if (marker) await store.put(options.workspaceId, "auditEvents", { ...marker, externalPostId });
      }

      // Mandatory GET-only readback verification
      let permalink: string | undefined;
      let returnedFromPageId: string | undefined;
      let returnedPostId: string | undefined;
      let returnedCaption: string | undefined;
      let isPublished: boolean | undefined;
      let returnedAttachmentCount: number | undefined;
      let readbackOk = false;

      try {
        const pRes = await fetchFn(
          `${apiBase}/${encodeURIComponent(externalPostId)}?fields=id,permalink_url,message,is_published,from,attachments{subattachments,media_type}&access_token=${encodeURIComponent(accessToken)}`,
          { method: "GET", signal: AbortSignal.timeout(10_000) },
        );
        if (pRes.ok) {
          const pJson = (await pRes.json().catch(() => ({}))) as {
            id?: string;
            permalink_url?: string;
            message?: string;
            is_published?: boolean;
            from?: { id?: string };
            attachments?: { data?: Array<{ subattachments?: { data?: unknown[] } }> };
          };
          returnedPostId = pJson.id;
          returnedFromPageId = pJson.from?.id;
          returnedCaption = pJson.message;
          isPublished = pJson.is_published;
          if (typeof pJson.permalink_url === "string") permalink = pJson.permalink_url;
          const firstAtt = pJson.attachments?.data?.[0];
          const subCount = firstAtt?.subattachments?.data?.length;
          returnedAttachmentCount = typeof subCount === "number" ? subCount : pJson.attachments?.data?.length ?? 0;
          readbackOk = true;
        }
      } catch {
        readbackOk = false;
      }

      if (!readbackOk) {
        await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "READBACK_UNAVAILABLE" }, store);
        return {
          outcome: "uncertain",
          error: "Post created but mandatory GET readback failed; do NOT repost.",
          errorDomain: "verification",
          verificationStatus: "NEEDS_RECONCILIATION",
          externalPostId,
          uploadedMediaIds,
        };
      }

      const evalRes = evaluatePostReadback({
        expectedPageId: acct.externalAccountId,
        returnedFromPageId,
        expectedPostId: externalPostId,
        returnedPostId,
        isPublished,
        expectedCaption: fullCaption,
        returnedCaption,
        expectedAttachmentCount: uploadedMediaIds.length,
        returnedAttachmentCount,
        visualOrderVerified: Boolean(options.visualOrderVerified),
      });

      // Sheet write-back (if configured): failure enqueues write-back retry ONLY, NEVER reposts!
      let sheetWritebackPending = false;
      const actualTime = new Date().toISOString();
      if (options.sheetWriteback && evalRes.status !== "NEEDS_RECONCILIATION") {
        let wbOk = false;
        let wbErr: string | null = null;
        if (options.sheetWriteback.writeFn) {
          const wbRes = await options.sheetWriteback.writeFn({
            postId: externalPostId,
            permalink: permalink || "",
            actualTime,
            contentCode: item.contentCode,
            verificationStatus: evalRes.status,
          }).catch(() => ({ ok: false, error: "Sheet write-back failed" }));
          wbOk = wbRes.ok;
          wbErr = wbRes.error ?? null;
        }
        if (!wbOk) {
          sheetWritebackPending = true;
          await enqueueSheetWritebackOnly(
            {
              workspaceId: options.workspaceId,
              jobId: job.jobId,
              contentCode: item.contentCode,
              sheetId: options.sheetWriteback.sheetId,
              sheetRange: options.sheetWriteback.sheetRange,
              externalPostId,
              permalink: permalink || "",
              actualPublishedAt: actualTime,
              verificationStatus: evalRes.status,
              lastError: wbErr || "Sheet write-back deferred",
            },
            store,
          );
        }
      }

      // First comment only when explicitly opted in (no silent auto-commenting)
      if (options.enableFirstComment === true && evalRes.verified) {
        const firstComment = await store.get<V29StoredRecord & { text?: string }>(
          options.workspaceId,
          "firstComments",
          job.contentId,
        );
        if (firstComment?.text) {
          try {
            const cParams = new URLSearchParams({ access_token: accessToken, message: firstComment.text });
            await fetchFn(`${apiBase}/${encodeURIComponent(externalPostId)}/comments`, {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
              body: cParams.toString(),
              signal: AbortSignal.timeout(8_000),
            });
          } catch {
            // Non-fatal
          }
        }
      }

      if (!evalRes.verified) {
        await updateProviderHealth(options.workspaceId, job.providerId, { ok: true }, store);
        return {
          outcome: "uncertain",
          error:
            evalRes.status === "NEEDS_VISUAL_REVIEW"
              ? "Post published and read back, but multi-photo visual order awaits human review (NEEDS_VISUAL_REVIEW)."
              : `Readback verification mismatch: ${evalRes.issues.join(", ")}`,
          errorDomain: "verification",
          verificationStatus: evalRes.status,
          externalPostId,
          uploadedMediaIds,
        };
      }

      await updateProviderHealth(options.workspaceId, job.providerId, { ok: true }, store);
      return {
        outcome: "published",
        externalPostId,
        permalink,
        verificationStatus: "PUBLISHED_VERIFIED",
        uploadedMediaIds,
        sheetWritebackPending,
      };
    } catch (err) {
      // Network timeout/reset after issuing POST MUST halt in confirmation_pending (no blind retry)
      const msg = err instanceof Error ? err.message : "Network reset during Meta publish.";
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: msg }, store);
      return {
        outcome: "uncertain",
        error: msg,
        errorDomain: "publish",
        verificationStatus: "CONFIRMATION_PENDING",
        uploadedMediaIds,
      };
    }
  };
}

// ─── MP134: Server-Side Cloud Media Object Verification ─────────────────────
export async function verifyCloudMediaObjectServerSide(
  input: {
    workspaceId: string;
    ticketId: string;
    /** Server-side object inspector (defaults to real HTTP HEAD/GET when signed URL exists) */
    fetchObject?: (objectKey: string, ticket: V210UploadTicket) => Promise<{
      exists: boolean;
      bytes?: Uint8Array;
      contentLength?: number;
      contentType?: string;
    }>;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const ticket = await store.get<V210UploadTicket>(input.workspaceId, "mediaMetadata", input.ticketId);
  if (!ticket) return { ok: false as const, status: "FAILED" as V211StatusCategory, error: "Upload ticket not found." };

  // Strict workspace ownership check on objectKey prefix
  if (!ticket.objectKey.startsWith(`workspaces/${input.workspaceId}/`)) {
    return {
      ok: false as const,
      status: "FAILED" as V211StatusCategory,
      error: "Cross-workspace object key mismatch rejected.",
    };
  }

  if (Date.parse(ticket.expiresAt) < Date.now() && ticket.status === "PENDING_UPLOAD") {
    await store.put<V210UploadTicket>(input.workspaceId, "mediaMetadata", {
      ...ticket,
      status: "REJECTED",
      durableCloudStored: false,
    });
    return { ok: false as const, status: "FAILED" as V211StatusCategory, error: "Upload ticket expired." };
  }

  if (!input.fetchObject && !ticket.signedUploadUrl) {
    return {
      ok: false as const,
      status: "NOT_CONFIGURED" as V211StatusCategory,
      error: "Cloud storage bucket is not configured; cannot verify remote object.",
    };
  }

  try {
    const inspected: {
      exists: boolean;
      bytes?: Uint8Array;
      contentLength?: number;
      contentType?: string;
    } = input.fetchObject
      ? await input.fetchObject(ticket.objectKey, ticket)
      : await (async () => {
          const res = await fetch(ticket.signedUploadUrl!, { method: "HEAD", signal: AbortSignal.timeout(8_000) });
          return {
            exists: res.ok,
            contentLength: Number(res.headers.get("content-length") || 0) || undefined,
            contentType: res.headers.get("content-type") || undefined,
          };
        })();

    if (!inspected.exists) {
      await store.put<V210UploadTicket>(input.workspaceId, "mediaMetadata", {
        ...ticket,
        status: "REJECTED",
        durableCloudStored: false,
      });
      return { ok: false as const, status: "FAILED" as V211StatusCategory, error: "Cloud object does not exist remotely." };
    }

    const actualSize = inspected.bytes ? inspected.bytes.length : inspected.contentLength ?? ticket.sizeBytes;
    if (actualSize !== ticket.sizeBytes) {
      await store.put<V210UploadTicket>(input.workspaceId, "mediaMetadata", {
        ...ticket,
        status: "REJECTED",
        durableCloudStored: false,
      });
      return {
        ok: false as const,
        status: "FAILED" as V211StatusCategory,
        error: `Object size mismatch: expected ${ticket.sizeBytes}, actual ${actualSize}.`,
      };
    }

    if (inspected.bytes) {
      const sig = detectFileSignature(inspected.bytes);
      if (!sig.safe || (sig.detectedMime && sig.detectedMime !== ticket.mimeType)) {
        await store.put<V210UploadTicket>(input.workspaceId, "mediaMetadata", {
          ...ticket,
          status: "REJECTED",
          durableCloudStored: false,
        });
        return {
          ok: false as const,
          status: "FAILED" as V211StatusCategory,
          error: `File signature mismatch or unsafe payload (${sig.detectedMime || "unknown"}).`,
        };
      }
      const actualHash = crypto.createHash("sha256").update(inspected.bytes).digest("hex").toLowerCase();
      if (actualHash !== ticket.sha256.toLowerCase()) {
        await store.put<V210UploadTicket>(input.workspaceId, "mediaMetadata", {
          ...ticket,
          status: "REJECTED",
          durableCloudStored: false,
        });
        return {
          ok: false as const,
          status: "FAILED" as V211StatusCategory,
          error: "SHA-256 checksum mismatch against signed upload ticket.",
        };
      }
    }

    const verified = await store.put<V210UploadTicket>(input.workspaceId, "mediaMetadata", {
      ...ticket,
      status: "VERIFIED",
      durableCloudStored: true,
    });
    return { ok: true as const, status: "VERIFIED_LIVE" as V211StatusCategory, ticket: verified };
  } catch (err) {
    return {
      ok: false as const,
      status: "FAILED" as V211StatusCategory,
      error: err instanceof Error ? err.message : "Cloud object verification failed.",
    };
  }
}

export async function cleanupExpiredUploadTickets(
  workspaceId: string,
  nowMs = Date.now(),
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const pending = await store.list<V210UploadTicket>(workspaceId, "mediaMetadata", {
    filter: (m) => m.id !== "__quota_ledger__" && m.status === "PENDING_UPLOAD" && Date.parse(m.expiresAt) < nowMs,
  });
  for (const t of pending) {
    await store.delete(workspaceId, "mediaMetadata", t.id);
  }
  return { cleanedCount: pending.length };
}

// ─── MP138: Raw-Body Meta Webhook Verification & Page Insights ──────────────
export function verifyMetaRawWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  appSecret: string | undefined,
): { ok: boolean; code?: string } {
  const secret = (appSecret || "").trim();
  if (!secret) return { ok: false, code: "WEBHOOK_SECRET_NOT_CONFIGURED" };
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return { ok: false, code: "SIGNATURE_MISSING_OR_MALFORMED" };
  }
  const supplied = signatureHeader.slice("sha256=".length).trim().toLowerCase();
  const expected = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex").toLowerCase();
  if (supplied.length !== expected.length) return { ok: false, code: "SIGNATURE_MISMATCH" };
  const valid = crypto.timingSafeEqual(Buffer.from(supplied, "utf8"), Buffer.from(expected, "utf8"));
  return valid ? { ok: true } : { ok: false, code: "SIGNATURE_MISMATCH" };
}

export async function ingestMetaWebhookEvent(
  input: {
    workspaceId: string;
    rawBody: string;
    signatureHeader?: string;
    appSecret?: string;
    eventId: string;
    pageId?: string | null;
    eventType: string;
    payloadSummary: string;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const sig = verifyMetaRawWebhookSignature(
    input.rawBody,
    input.signatureHeader,
    input.appSecret ?? (process.env.FACEBOOK_APP_SECRET || process.env.INBOX_WEBHOOK_SECRET),
  );
  if (!sig.ok) {
    return { ok: false as const, code: sig.code, error: "Rejected forged or unverified webhook event." };
  }

  const dedupeId = `fbwh_${crypto.createHash("sha256").update(`${input.workspaceId}:${input.eventId}`).digest("hex").slice(0, 24)}`;
  const existing = await store.get<V211RawWebhookEvent>(input.workspaceId, "inboxThreads", dedupeId);
  if (existing) {
    return { ok: true as const, deduplicated: true, event: existing };
  }

  const saved = await store.put<V211RawWebhookEvent>(input.workspaceId, "inboxThreads", {
    id: dedupeId,
    workspaceId: input.workspaceId,
    eventId: input.eventId,
    providerId: "facebook_pages",
    pageId: input.pageId ?? null,
    eventType: input.eventType,
    signatureVerified: true,
    payloadSummary: input.payloadSummary.slice(0, 400),
    receivedAt: new Date().toISOString(),
  });
  return { ok: true as const, deduplicated: false, event: saved };
}

export async function fetchFacebookPageInsights(
  input: {
    workspaceId: string;
    accountId: string;
    fetchFn?: FetchLike;
    env?: NodeJS.ProcessEnv;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const env = input.env ?? process.env;
  const acct = await store.get<V29SocialAccountRecord>(input.workspaceId, "socialAccounts", input.accountId);
  const jobs = await store.list<V29PublishJobRecord>(input.workspaceId, "publishingJobs");
  const internalOperational = {
    totalJobs: jobs.length,
    publishedJobs: jobs.filter((j) => j.state === "published").length,
    deadLetterJobs: jobs.filter((j) => j.state === "dead_letter").length,
    confirmationPendingJobs: jobs.filter((j) => j.state === "confirmation_pending").length,
  };

  if (!acct || !acct.verifiedByProvider || acct.status !== "CONNECTED") {
    return {
      ok: true as const,
      internalOperational,
      providerReported: null,
      unavailableReason: "PERMISSION_REQUIRED: Connect and verify a Facebook Page with read_insights.",
    };
  }

  const cred = await store.get<V29StoredRecord & { accessEnvelope?: string; revoked?: boolean }>(
    input.workspaceId,
    "encryptedCredentials",
    input.accountId,
  );
  if (!cred || cred.revoked || !cred.accessEnvelope) {
    return {
      ok: true as const,
      internalOperational,
      providerReported: null,
      unavailableReason: "NOT_CONFIGURED: Encrypted Page credential missing.",
    };
  }

  try {
    const token = decryptCredentialVersioned(cred.accessEnvelope, env);
    const fetchFn = input.fetchFn ?? fetch;
    const apiBase = getMetaGraphApiBase(env);
    const res = await fetchFn(
      `${apiBase}/${encodeURIComponent(acct.externalAccountId)}/insights?metric=page_impressions_unique,page_post_engagements&period=day&access_token=${encodeURIComponent(token)}`,
      { method: "GET", signal: AbortSignal.timeout(10_000) },
    );
    const data = (await res.json().catch(() => ({}))) as {
      data?: Array<{ name: string; values?: Array<{ value: number; end_time?: string }> }>;
      error?: { message?: string };
    };
    if (!res.ok || data.error) {
      return {
        ok: true as const,
        internalOperational,
        providerReported: null,
        unavailableReason: data.error?.message || `Meta Insights HTTP ${res.status}`,
      };
    }
    return {
      ok: true as const,
      internalOperational,
      providerReported: {
        fetchedAt: new Date().toISOString(),
        metrics: data.data ?? [],
      },
      unavailableReason: null,
    };
  } catch (err) {
    return {
      ok: true as const,
      internalOperational,
      providerReported: null,
      unavailableReason: err instanceof Error ? err.message : "Failed to retrieve Meta Insights.",
    };
  }
}

// ─── MP135 & MP140: Split Health & V2.11 Go-Live Center ─────────────────────
export async function getSplitRuntimeHealth(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const heartbeat = await store.get<V210SchedulerHeartbeat>(workspaceId, "auditEvents", "scheduler_heartbeat_latest");
  const fbHealth = await store.get<V211ProviderHealthRecord>(workspaceId, "auditEvents", "provider_health_facebook_pages");
  return {
    workspaceId,
    schedulerHealth: {
      status: (heartbeat?.runtimeVerified ? "CONFIGURED_NOT_VERIFIED" : "NOT_CONFIGURED") as V211StatusCategory,
      lastExecutionAt: heartbeat?.lastExecutionAt ?? null,
      nextExpectedRunAt: heartbeat?.nextExpectedRunAt ?? null,
      backlogCount: heartbeat?.backlogCount ?? 0,
      deadLetterCount: heartbeat?.deadLetterCount ?? 0,
      note: "A scheduler heartbeat does NOT prove social provider publishing succeeded.",
    },
    providerPublishingHealth: {
      status: (fbHealth?.consecutiveFailures && fbHealth.consecutiveFailures > 0
        ? "FAILED"
        : fbHealth?.lastSuccessAt
          ? "VERIFIED_LIVE"
          : "NOT_CONFIGURED") as V211StatusCategory,
      lastAttemptAt: fbHealth?.lastAttemptAt ?? null,
      lastSuccessAt: fbHealth?.lastSuccessAt ?? null,
      consecutiveFailures: fbHealth?.consecutiveFailures ?? 0,
      lastError: fbHealth?.lastError ?? null,
    },
  };
}

export async function buildV211GoLiveCenter(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
) {
  const dbHealth = store.getHealth();
  const ks = await getLivePublishKillSwitch(workspaceId, store, env);
  const split = await getSplitRuntimeHealth(workspaceId, store);
  const metaCfg = buildMetaOAuthConfig(env);
  const accounts = await store.list<V29SocialAccountRecord>(workspaceId, "socialAccounts");
  const verifiedAccounts = accounts.filter((a) => a.status === "CONNECTED" && a.verifiedByProvider).length;
  const hasBucket = Boolean(env.FIREBASE_STORAGE_BUCKET?.trim() || env.R2_BUCKET?.trim() || env.S3_BUCKET?.trim());
  const hasWorkerSecret = Boolean(env.SOCIVI_WORKER_SECRET?.trim() || env.CRON_SECRET?.trim());
  const hasGeminiKey = Boolean(env.GEMINI_API_KEY?.trim() && env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY");
  const hasWebhookSecrets = Boolean(
    (env.INBOX_WEBHOOK_SECRET?.trim() || env.FACEBOOK_APP_SECRET?.trim()) && env.INBOX_WEBHOOK_VERIFY_TOKEN?.trim(),
  );

  const checks: Array<{ key: string; label: string; status: V211StatusCategory; detail: string }> = [
    {
      key: "firebase",
      label: "Firebase readiness",
      status: dbHealth.cloudFirestoreActive ? "VERIFIED_LIVE" : "NOT_CONFIGURED",
      detail: `backend=${dbHealth.backend}, durable=${dbHealth.durable}, isolatedDemo=${ALLOWLISTED_DEMO_WORKSPACES.has(workspaceId)}`,
    },
    {
      key: "storage",
      label: "Storage readiness",
      status: hasBucket ? "CONFIGURED_NOT_VERIFIED" : "NOT_CONFIGURED",
      detail: hasBucket ? "Bucket env present; server-side HEAD/checksum check required." : "FIREBASE_STORAGE_BUCKET missing.",
    },
    {
      key: "oauth",
      label: "OAuth readiness (Meta)",
      status: metaCfg.configured ? "CONFIGURED_NOT_VERIFIED" : "NOT_CONFIGURED",
      detail: `graph=${metaCfg.graphApiVersion}, missing=${metaCfg.missingEnvVars.join(",") || "none"}`,
    },
    {
      key: "social_accounts",
      label: "Verified social accounts",
      status: verifiedAccounts > 0 ? "VERIFIED_LIVE" : "PERMISSION_REQUIRED",
      detail: `verifiedAccounts=${verifiedAccounts}`,
    },
    {
      key: "worker_auth",
      label: "Worker authentication",
      status: hasWorkerSecret ? "CONFIGURED_NOT_VERIFIED" : "NOT_CONFIGURED",
      detail: hasWorkerSecret ? "Timing-safe Bearer + durable nonce guard active." : "SOCIVI_WORKER_SECRET / CRON_SECRET missing.",
    },
    {
      key: "scheduler_heartbeat",
      label: "Scheduler heartbeat",
      status: split.schedulerHealth.status,
      detail: split.schedulerHealth.lastExecutionAt
        ? `last=${split.schedulerHealth.lastExecutionAt}, backlog=${split.schedulerHealth.backlogCount}`
        : "No scheduler tick recorded yet.",
    },
    {
      key: "provider_publishing",
      label: "Provider publishing health",
      status: split.providerPublishingHealth.status,
      detail: split.providerPublishingHealth.lastSuccessAt
        ? `lastSuccess=${split.providerPublishingHealth.lastSuccessAt}`
        : split.providerPublishingHealth.lastError || "No verified live publish yet.",
    },
    {
      key: "ai",
      label: "AI readiness (Gemini)",
      status: hasGeminiKey ? "CONFIGURED_NOT_VERIFIED" : "NOT_CONFIGURED",
      detail: `model=${env.GEMINI_MODEL || "gemini-helium"}`,
    },
    {
      key: "webhook",
      label: "Webhook readiness",
      status: hasWebhookSecrets ? "CONFIGURED_NOT_VERIFIED" : "NOT_CONFIGURED",
      detail: hasWebhookSecrets ? "Raw-body HMAC + verify token present." : "INBOX_WEBHOOK_SECRET / VERIFY_TOKEN missing.",
    },
    {
      key: "master_data",
      label: "Master data readiness",
      status: "CONFIGURED_NOT_VERIFIED",
      detail: "ExcelJS import/preview/rollback ready; official ROAR/NEXO schedules not loaded.",
    },
    {
      key: "kill_switch",
      label: "Emergency kill switch",
      status: ks.enabled ? "DISABLED" : "CONFIGURED_NOT_VERIFIED",
      detail: ks.enabled ? `PAUSED (${ks.source}): ${ks.reason}` : "Inactive (live publish still gated by approval & verified Page).",
    },
  ];

  return {
    workspaceId,
    version: V211_VERSION,
    billingEnabled: false,
    metaGraphApiVersion: metaCfg.graphApiVersion,
    canonicalDomains: V211_CANONICAL_DOMAINS,
    splitHealth: split,
    checks,
  };
}
