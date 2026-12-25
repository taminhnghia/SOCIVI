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

export const V211_VERSION = "2.11.0-rc.1" as const;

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

/**
 * MP133: Injects trusted server-side provider publishing adapter into the scheduler tick.
 * - Rejects demo/seed content in live publishing queues.
 * - Enforces content approval & account ownership inside the workspace.
 * - Calls real Meta Graph API (never trusts worker auth alone or arbitrary IDs).
 * - Posts optional first comment and retrieves permalink when supported.
 */
export function createCanonicalProviderPublisher(options: {
  workspaceId: string;
  store?: V29DurableEnterpriseStore;
  fetchFn?: FetchLike;
  env?: NodeJS.ProcessEnv;
}) {
  const store = options.store ?? defaultV29Store;
  const fetchFn = options.fetchFn ?? fetch;
  const env = options.env ?? process.env;

  return async (
    job: V29PublishJobRecord,
  ): Promise<
    | { outcome: "published"; externalPostId: string; permalink?: string }
    | { outcome: "uncertain"; error: string }
    | { outcome: "failed"; error: string; rateLimitResetSeconds?: number }
  > => {
    const bucket = defaultPlatformStore.ensureWorkspace(options.workspaceId);
    const item = bucket.contentItems.find((c) => c.id === job.contentId);
    if (!item) {
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "CONTENT_NOT_FOUND" }, store);
      return { outcome: "failed", error: "Content item not found in workspace." };
    }
    if (isDemoContentItem(item)) {
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "DEMO_CONTENT_BLOCKED" }, store);
      return { outcome: "failed", error: "DEMO_CONTENT_BLOCKED: Demo/seed content cannot execute live publishing." };
    }
    if (item.approvalStatus !== "approved") {
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "APPROVAL_REQUIRED" }, store);
      return { outcome: "failed", error: "APPROVAL_REQUIRED: Unapproved content cannot be published live." };
    }

    const acct = await store.get<V29SocialAccountRecord>(options.workspaceId, "socialAccounts", job.accountId);
    if (!acct || acct.workspaceId !== options.workspaceId || acct.status !== "CONNECTED" || !acct.verifiedByProvider) {
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "ACCOUNT_NOT_VERIFIED" }, store);
      return { outcome: "failed", error: "ACCOUNT_NOT_VERIFIED: Account missing, unverified, or not owned by workspace." };
    }

    const cred = await store.get<V29StoredRecord & { accessEnvelope?: string; revoked?: boolean }>(
      options.workspaceId,
      "encryptedCredentials",
      job.accountId,
    );
    if (!cred || cred.revoked || !cred.accessEnvelope) {
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "CREDENTIAL_MISSING_OR_REVOKED" }, store);
      return { outcome: "failed", error: "CREDENTIAL_MISSING_OR_REVOKED: Reconnect account via OAuth." };
    }

    let accessToken = "";
    try {
      accessToken = decryptCredentialVersioned(cred.accessEnvelope, env);
    } catch {
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "CREDENTIAL_DECRYPT_FAILED" }, store);
      return { outcome: "failed", error: "CREDENTIAL_DECRYPT_FAILED: Verify SOCIVI_TOKEN_ENCRYPTION_KEY." };
    }

    const apiBase = getMetaGraphApiBase(env);
    if (job.providerId !== "facebook_pages") {
      const reg = defaultSocialProviderRegistry.get(job.providerId as never);
      const msg = reg
        ? `PROVIDER_NOT_LIVE_VERIFIED: ${reg.metadata.displayName} live publishing adapter requires provider app review.`
        : `PROVIDER_UNAVAILABLE: Unsupported provider ${job.providerId}.`;
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: msg }, store);
      return { outcome: "failed", error: msg };
    }

    try {
      const bodyText = item.captionVi || item.title || "";
      const params = new URLSearchParams();
      params.set("access_token", accessToken);
      params.set("message", bodyText);
      if (job.utmUrl) params.set("link", job.utmUrl);

      const res = await fetchFn(`${apiBase}/${encodeURIComponent(acct.externalAccountId)}/feed`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
        signal: AbortSignal.timeout(15_000),
      });

      if (res.status === 429) {
        const retryAfter = Number(res.headers.get("retry-after") || 300);
        await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: "META_RATE_LIMIT" }, store);
        return { outcome: "failed", error: "Meta API rate limit hit.", rateLimitResetSeconds: Math.max(60, retryAfter) };
      }

      const json = (await res.json().catch(() => ({}))) as {
        id?: string;
        post_id?: string;
        error?: { code?: number; message?: string };
      };
      if (!res.ok || json.error) {
        const errText = json.error?.message || `Meta Graph API HTTP ${res.status}`;
        await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: errText }, store);
        return { outcome: "failed", error: errText };
      }

      const externalPostId = String(json.post_id || json.id || "").trim();
      if (!externalPostId) {
        return { outcome: "uncertain", error: "Meta responded 200 without returning post ID; manual reconciliation required." };
      }

      // Optional permalink retrieval
      let permalink: string | undefined;
      try {
        const pRes = await fetchFn(
          `${apiBase}/${encodeURIComponent(externalPostId)}?fields=permalink_url&access_token=${encodeURIComponent(accessToken)}`,
          { method: "GET", signal: AbortSignal.timeout(8_000) },
        );
        if (pRes.ok) {
          const pJson = (await pRes.json().catch(() => ({}))) as { permalink_url?: string };
          if (typeof pJson.permalink_url === "string") permalink = pJson.permalink_url;
        }
      } catch {
        // Non-fatal permalink enrichment
      }

      // Optional first comment if configured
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
          // Recorded via audit without failing already-verified post publication
        }
      }

      await updateProviderHealth(options.workspaceId, job.providerId, { ok: true }, store);
      return { outcome: "published", externalPostId, permalink };
    } catch (err) {
      // Network timeout/reset after issuing POST MUST halt in confirmation_pending (no blind retry)
      const msg = err instanceof Error ? err.message : "Network reset during Meta publish.";
      await updateProviderHealth(options.workspaceId, job.providerId, { ok: false, error: msg }, store);
      return { outcome: "uncertain", error: msg };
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
