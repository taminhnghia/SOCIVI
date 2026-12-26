/**
 * SOCIVI V2.9.0-rc.1 — Enterprise Core Services (MP102–MP108):
 * - MP102: Distributed Publishing Engine (fencing tokens, jitter backoff, uncertain outcome guard, partial multi-account results)
 * - MP103: Live OAuth & Provider Connection Center (key-versioned AES-256-GCM vault + key rotation, 7 honest states, refresh/revoke/health)
 * - MP104: Smart Media Cloud Storage (persistent metadata, folders, quotas, magic-byte/dimension/duration checks, honest cloud status)
 * - MP105: Social Publishing Studio 4.0 (unified flow, platform capability checks, bulk approve/schedule, manual fallback)
 * - MP106: AI Content Factory 4.0 (configurable Gemini model, timeout/retry, structured validation, quotas, honest 3-way status)
 * - MP107: Brand DNA & Digital Asset Center (persistent profiles, templates, cross-brand isolation)
 * - MP108: Smart Calendar & Master Data Sync (persistent import history & rollback, Google Sheets honest status, UTC/TZ)
 */
import crypto from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import { defaultPlatformStore, type ContentMasterItem } from "../persistence/workspacePlatformStore";
import { defaultV29Store, type V29DurableEnterpriseStore, type V29StoredRecord } from "../persistence/v29DurableStore";
import {
  DEFAULT_VN_TIMEZONE,
  V28_PROVIDER_SPECS,
  formatUtcInTimezone,
  getDateKeyInTimezone,
} from "./sociviV28OAuthAndPublishService";
import { createMediaStorageProvider, type MediaStorageAdapterId } from "./mediaStorageAdapters";
import { detectFileSignature } from "./sociviV28OperationsService";

export const V29_VERSION = "2.9.0-rc.1" as const;

// ─── MP103: Honest Connection States & Key-Versioned Encryption Vault ───────
export type V29AccountStatus =
  | "CONNECTED"
  | "DISCONNECTED"
  | "CONFIGURATION_REQUIRED"
  | "PERMISSION_REQUIRED"
  | "TOKEN_EXPIRED"
  | "APP_REVIEW_REQUIRED"
  | "MANUAL_ONLY";

const EPHEMERAL_V29_KEY = crypto.randomBytes(32);

function deriveKey(secret: string): Buffer {
  return crypto.createHash("sha256").update(secret).digest();
}

function getActiveVaultKey(env: NodeJS.ProcessEnv = process.env): {
  keyId: string;
  key: Buffer;
  ephemeral: boolean;
} {
  const raw = env.SOCIVI_TOKEN_ENCRYPTION_KEY?.trim();
  const keyId = (env.SOCIVI_TOKEN_ENCRYPTION_KEY_ID?.trim() || "k1").replace(/[^a-zA-Z0-9_-]/g, "");
  if (raw && raw.length >= 32) {
    return { keyId, key: deriveKey(raw), ephemeral: false };
  }
  return { keyId: "ephemeral", key: EPHEMERAL_V29_KEY, ephemeral: true };
}

function getPreviousVaultKeys(env: NodeJS.ProcessEnv = process.env): Map<string, Buffer> {
  const map = new Map<string, Buffer>();
  const raw = env.SOCIVI_PREVIOUS_ENCRYPTION_KEYS?.trim();
  if (!raw) return map;
  // Format: "k0:secret32chars...,kold:anothersecret..."
  for (const pair of raw.split(",")) {
    const idx = pair.indexOf(":");
    if (idx <= 0) continue;
    const id = pair.slice(0, idx).trim();
    const secret = pair.slice(idx + 1).trim();
    if (id && secret.length >= 32) map.set(id, deriveKey(secret));
  }
  return map;
}

export function encryptCredentialVersioned(plaintext: string, env: NodeJS.ProcessEnv = process.env) {
  const { keyId, key, ephemeral } = getActiveVaultKey(env);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    envelope: `v1:${keyId}:${iv.toString("base64url")}:${tag.toString("base64url")}:${enc.toString("base64url")}`,
    keyId,
    ephemeralKeyUsed: ephemeral,
  };
}

export function decryptCredentialVersioned(envelope: string, env: NodeJS.ProcessEnv = process.env): string {
  const str = String(envelope || "");
  const active = getActiveVaultKey(env);
  const previous = getPreviousVaultKeys(env);

  if (str.startsWith("v1:")) {
    const parts = str.split(":");
    if (parts.length !== 5) throw new Error("Malformed v1 encrypted credential envelope.");
    const [, keyId, ivB64, tagB64, dataB64] = parts;
    const candidateKey = keyId === active.keyId ? active.key : previous.get(keyId);
    if (!candidateKey) {
      throw new Error(`Encryption key "${keyId}" not available for decryption.`);
    }
    const decipher = crypto.createDecipheriv("aes-256-gcm", candidateKey, Buffer.from(ivB64, "base64url"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64url")), decipher.final()]).toString("utf8");
  }

  // Backward-compatible V2.8 dot-separated format
  const [ivB64, tagB64, dataB64] = str.split(".");
  if (!ivB64 || !tagB64 || !dataB64) throw new Error("Invalid encrypted credential payload.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", active.key, Buffer.from(ivB64, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64url")), decipher.final()]).toString("utf8");
}

export async function rotateWorkspaceCredentialKeys(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
) {
  const creds = await store.list<V29StoredRecord & {
    accountId: string;
    accessEnvelope: string | null;
    refreshEnvelope: string | null;
    keyId: string;
  }>(workspaceId, "encryptedCredentials");

  const active = getActiveVaultKey(env);
  let rotated = 0;
  for (const cred of creds) {
    if (cred.keyId === active.keyId && (!cred.accessEnvelope || cred.accessEnvelope.startsWith(`v1:${active.keyId}:`))) {
      continue;
    }
    const nextAccess = cred.accessEnvelope
      ? encryptCredentialVersioned(decryptCredentialVersioned(cred.accessEnvelope, env), env).envelope
      : null;
    const nextRefresh = cred.refreshEnvelope
      ? encryptCredentialVersioned(decryptCredentialVersioned(cred.refreshEnvelope, env), env).envelope
      : null;
    await store.put(workspaceId, "encryptedCredentials", {
      ...cred,
      accessEnvelope: nextAccess,
      refreshEnvelope: nextRefresh,
      keyId: active.keyId,
      rotatedAt: new Date().toISOString(),
    });
    rotated += 1;
  }
  return { ok: true, activeKeyId: active.keyId, ephemeralKeyUsed: active.ephemeral, rotatedCount: rotated, totalChecked: creds.length };
}

export interface V29OAuthSessionRecord extends V29StoredRecord {
  state: string;
  providerId: string;
  codeVerifier: string;
  redirectUri: string;
  expiresAtMs: number;
  consumed: boolean;
}

export interface V29SocialAccountRecord extends V29StoredRecord {
  accountId: string;
  brandId: string;
  providerId: string;
  externalAccountId: string;
  displayName: string;
  accountType: "page" | "profile" | "organization" | "channel";
  grantedScopes: string[];
  requiredScopes: string[];
  status: V29AccountStatus;
  verifiedByProvider: boolean;
  tokenExpiresAt: string | null;
  lastHealthCheckAt: string | null;
  lastError: string | null;
  hasEncryptedCredential: boolean;
}

const OAUTH_TTL_MS = 10 * 60_000;

export async function startV29OAuthSession(
  input: {
    workspaceId: string;
    providerId: string;
    redirectUri: string;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
) {
  const spec = V28_PROVIDER_SPECS.find((p) => p.providerId === input.providerId);
  if (!spec) return { ok: false as const, error: `Unsupported provider: ${input.providerId}` };

  const missingEnvVars = spec.envKeys.filter((k) => !env[k]?.trim());
  if (missingEnvVars.length > 0) {
    return {
      ok: false as const,
      status: "CONFIGURATION_REQUIRED" as V29AccountStatus,
      missingEnvVars,
      error: `Missing OAuth credentials for ${spec.displayName}: ${missingEnvVars.join(", ")}.`,
    };
  }

  let parsedRedirect: URL;
  try {
    parsedRedirect = new URL(input.redirectUri);
    if (!["https:", "http:"].includes(parsedRedirect.protocol)) throw new Error("bad proto");
  } catch {
    return { ok: false as const, error: "Invalid redirectUri (must be http/https)." };
  }

  const state = crypto.randomBytes(24).toString("base64url");
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
  const expiresAtMs = Date.now() + OAUTH_TTL_MS;

  await store.put<V29OAuthSessionRecord>(input.workspaceId, "oauthSessions", {
    id: state,
    workspaceId: input.workspaceId,
    state,
    providerId: spec.providerId,
    codeVerifier,
    redirectUri: parsedRedirect.toString(),
    expiresAtMs,
    consumed: false,
  });

  const params = new URLSearchParams({
    client_id: env[spec.envKeys[0]]!.trim(),
    redirect_uri: parsedRedirect.toString(),
    response_type: "code",
    scope: spec.requiredScopes.join(" "),
    state,
  });
  if (spec.pkceSupported) {
    params.set("code_challenge", codeChallenge);
    params.set("code_challenge_method", "S256");
  }

  return {
    ok: true as const,
    providerId: spec.providerId,
    state,
    pkceEnabled: spec.pkceSupported,
    codeChallenge: spec.pkceSupported ? codeChallenge : null,
    authorizationUrl: `${spec.authUrl}?${params.toString()}`,
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
}

export async function consumeV29OAuthCallbackState(
  input: {
    workspaceId: string;
    state: string;
    nowMs?: number;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  return store.transact(input.workspaceId, "oauthSessions", async (tx) => {
    const sess = await tx.get<V29OAuthSessionRecord>(input.state);
    if (!sess) return { ok: false as const, code: "UNKNOWN_STATE", error: "OAuth state not found in workspace." };
    if (sess.consumed) return { ok: false as const, code: "REPLAY_REJECTED", error: "OAuth state already consumed." };
    const now = input.nowMs ?? Date.now();
    if (now > sess.expiresAtMs) {
      tx.delete(input.state);
      return { ok: false as const, code: "STATE_EXPIRED", error: "OAuth state has expired." };
    }
    tx.set({ ...sess, consumed: true });
    return { ok: true as const, session: { ...sess, consumed: true } };
  });
}

export async function saveVerifiedSocialAccount(
  input: {
    workspaceId: string;
    brandId: string;
    providerId: string;
    externalAccountId: string;
    displayName: string;
    accountType?: V29SocialAccountRecord["accountType"];
    grantedScopes: string[];
    accessToken: string;
    refreshToken?: string;
    tokenExpiresAt?: string | null;
    verifiedByProvider: boolean;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
) {
  const spec = V28_PROVIDER_SPECS.find((p) => p.providerId === input.providerId);
  if (!spec) throw new Error(`Unsupported provider: ${input.providerId}`);
  const missingScopes = spec.requiredScopes.filter((s) => !input.grantedScopes.includes(s));
  const expired = Boolean(input.tokenExpiresAt && Date.parse(input.tokenExpiresAt) < Date.now());
  const status: V29AccountStatus = expired
    ? "TOKEN_EXPIRED"
    : missingScopes.length > 0
      ? "PERMISSION_REQUIRED"
      : input.verifiedByProvider
        ? "CONNECTED"
        : spec.appReviewRequired
          ? "APP_REVIEW_REQUIRED"
          : "DISCONNECTED";

  const accountId = `${input.providerId}_${crypto.createHash("sha256").update(`${input.workspaceId}:${input.externalAccountId}`).digest("hex").slice(0, 12)}`;
  const accEnc = encryptCredentialVersioned(input.accessToken, env);
  const refEnc = input.refreshToken ? encryptCredentialVersioned(input.refreshToken, env).envelope : null;

  await store.put(input.workspaceId, "encryptedCredentials", {
    id: accountId,
    workspaceId: input.workspaceId,
    accountId,
    keyId: accEnc.keyId,
    accessEnvelope: accEnc.envelope,
    refreshEnvelope: refEnc,
    revoked: false,
  });

  const saved = await store.put<V29SocialAccountRecord>(input.workspaceId, "socialAccounts", {
    id: accountId,
    workspaceId: input.workspaceId,
    accountId,
    brandId: input.brandId,
    providerId: input.providerId,
    externalAccountId: input.externalAccountId,
    displayName: input.displayName.trim(),
    accountType: input.accountType ?? "page",
    grantedScopes: [...input.grantedScopes],
    requiredScopes: [...spec.requiredScopes],
    status,
    verifiedByProvider: input.verifiedByProvider,
    tokenExpiresAt: input.tokenExpiresAt ?? null,
    lastHealthCheckAt: new Date().toISOString(),
    lastError: missingScopes.length > 0 ? `Missing scopes: ${missingScopes.join(", ")}` : null,
    hasEncryptedCredential: true,
  });

  await store.put(input.workspaceId, "auditEvents", {
    id: `aud_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    workspaceId: input.workspaceId,
    action: "social_account.registered",
    targetId: accountId,
    detail: `Provider=${input.providerId}, status=${status}, keyId=${accEnc.keyId}`,
  });

  return { account: saved, ephemeralKeyUsed: accEnc.ephemeralKeyUsed };
}

export async function listV29Connections(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
) {
  const activeKey = getActiveVaultKey(env);
  const accounts = await store.list<V29SocialAccountRecord>(workspaceId, "socialAccounts");
  const normalized = accounts.map((a) => {
    const expired = Boolean(a.tokenExpiresAt && Date.parse(a.tokenExpiresAt) < Date.now());
    const effectiveStatus: V29AccountStatus =
      a.status === "CONNECTED" && expired
        ? "TOKEN_EXPIRED"
        : a.status === "CONNECTED" && !a.verifiedByProvider
          ? "DISCONNECTED"
          : a.status;
    return { ...a, effectiveStatus };
  });

  const providers = V28_PROVIDER_SPECS.map((spec) => {
    const missingEnvVars = spec.envKeys.filter((k) => !env[k]?.trim());
    const connectedCount = normalized.filter(
      (a) => a.providerId === spec.providerId && a.effectiveStatus === "CONNECTED",
    ).length;
    const status: V29AccountStatus =
      connectedCount > 0
        ? "CONNECTED"
        : missingEnvVars.length > 0
          ? "CONFIGURATION_REQUIRED"
          : spec.appReviewRequired
            ? "APP_REVIEW_REQUIRED"
            : "DISCONNECTED";
    return {
      ...spec,
      envConfigured: missingEnvVars.length === 0,
      missingEnvVars,
      connectedAccountsCount: connectedCount,
      status,
    };
  });

  return {
    workspaceId,
    vaultKeyId: activeKey.keyId,
    encryptionKeyPersistent: !activeKey.ephemeral,
    connectedTotal: normalized.filter((a) => a.effectiveStatus === "CONNECTED").length,
    accounts: normalized,
    providers,
  };
}

export async function revokeAndDisconnectV29Account(
  workspaceId: string,
  accountId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const acct = await store.get<V29SocialAccountRecord>(workspaceId, "socialAccounts", accountId);
  if (!acct) return { ok: false as const, error: "Account not found in workspace." };
  await store.delete(workspaceId, "encryptedCredentials", accountId);
  const updated = await store.put<V29SocialAccountRecord>(workspaceId, "socialAccounts", {
    ...acct,
    status: "DISCONNECTED",
    verifiedByProvider: false,
    hasEncryptedCredential: false,
    lastHealthCheckAt: new Date().toISOString(),
  });
  return { ok: true as const, account: updated };
}

export async function checkV29AccountHealth(
  workspaceId: string,
  accountId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const acct = await store.get<V29SocialAccountRecord>(workspaceId, "socialAccounts", accountId);
  if (!acct) return { ok: false as const, error: "Account not found." };
  const expired = Boolean(acct.tokenExpiresAt && Date.parse(acct.tokenExpiresAt) < Date.now());
  const missingScopes = acct.requiredScopes.filter((s) => !acct.grantedScopes.includes(s));
  const status: V29AccountStatus = !acct.hasEncryptedCredential
    ? "DISCONNECTED"
    : expired
      ? "TOKEN_EXPIRED"
      : missingScopes.length > 0
        ? "PERMISSION_REQUIRED"
        : acct.verifiedByProvider
          ? "CONNECTED"
          : "DISCONNECTED";
  const updated = await store.put<V29SocialAccountRecord>(workspaceId, "socialAccounts", {
    ...acct,
    status,
    lastHealthCheckAt: new Date().toISOString(),
    lastError: missingScopes.length > 0 ? `Missing scopes: ${missingScopes.join(", ")}` : expired ? "Access token expired." : null,
  });
  return { ok: true as const, status, account: updated };
}

// ─── MP102: Distributed Publishing Engine (Fencing Tokens + Uncertain Guard) ─
export type V29PublishJobState =
  | "queued"
  | "leased"
  | "retrying"
  | "confirmation_pending"
  | "published"
  | "dead_letter"
  | "cancelled";

export interface V29PublishJobRecord extends V29StoredRecord {
  jobId: string;
  idempotencyKey: string;
  contentId: string;
  contentCode: string;
  accountId: string;
  providerId: string;
  scheduledAtUtc: string;
  timezone: string;
  state: V29PublishJobState;
  attempts: number;
  maxAttempts: number;
  fencingToken: number;
  nextAttemptAtUtc: string;
  leaseOwner: string | null;
  leaseExpiresAtUtc: string | null;
  externalPostId: string | null;
  verifiedEvidence: boolean;
  rateLimitResetAtUtc: string | null;
  firstComment: string;
  utmUrl: string | null;
  logs: Array<{ at: string; level: "info" | "warn" | "error"; message: string }>;
}

export function computeBackoffWithJitterSec(attempt: number, rng: () => number = Math.random): number {
  const safe = Math.max(0, Math.min(10, attempt));
  const base = Math.min(3600, 30 * Math.pow(2, safe));
  const jitter = Math.floor(base * 0.25 * rng());
  return Math.min(3600, base + jitter);
}

function buildScopedIdempotencyKey(workspaceId: string, accountId: string, contentId: string): string {
  return crypto.createHash("sha256").update(`${workspaceId}::${accountId}::${contentId}`).digest("hex").slice(0, 32);
}

export async function enqueueV29PublishJob(
  input: {
    workspaceId: string;
    contentId: string;
    accountId: string;
    providerId: string;
    scheduledAt: string;
    timezone?: string;
    firstComment?: string;
    utmUrl?: string | null;
    maxAttempts?: number;
    requireApproved?: boolean;
    requireVerifiedAccount?: boolean;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const parsedMs = Date.parse(input.scheduledAt);
  if (Number.isNaN(parsedMs)) {
    return { ok: false as const, error: "Invalid scheduledAt timestamp." };
  }
  const spec = V28_PROVIDER_SPECS.find((p) => p.providerId === input.providerId);
  if (!spec) {
    return { ok: false as const, error: `Unsupported provider: ${input.providerId}` };
  }

  const bucket = defaultPlatformStore.ensureWorkspace(input.workspaceId);
  const item = bucket.contentItems.find((c) => c.id === input.contentId);
  if (!item) return { ok: false as const, error: "Content item not found in workspace." };
  if (item.publishStatus === "published") {
    return { ok: false as const, error: "Published items cannot be re-scheduled or reset." };
  }
  if (input.requireApproved && item.approvalStatus !== "approved") {
    return { ok: false as const, error: "Content must be approved before scheduling live publishing." };
  }

  if (input.requireVerifiedAccount) {
    const acct = await store.get<V29SocialAccountRecord>(input.workspaceId, "socialAccounts", input.accountId);
    if (!acct || acct.status !== "CONNECTED" || !acct.verifiedByProvider) {
      return { ok: false as const, error: "Target social account is not connected and verified in this workspace." };
    }
    if (acct.providerId !== input.providerId) {
      return { ok: false as const, error: "Account provider mismatch." };
    }
  }

  const idemKey = buildScopedIdempotencyKey(input.workspaceId, input.accountId, input.contentId);

  return store.transact(input.workspaceId, "publishingJobs", async (tx) => {
    const existingIdem = await store.get<V29StoredRecord & { jobId: string }>(
      input.workspaceId,
      "idempotencyRecords",
      idemKey,
    );
    if (existingIdem) {
      const prevJob = await tx.get<V29PublishJobRecord>(existingIdem.jobId);
      if (prevJob && prevJob.state !== "cancelled") {
        return { ok: true as const, deduplicated: true, job: prevJob };
      }
    }

    const utcIso = new Date(parsedMs).toISOString();
    const tz = input.timezone || item.timezone || bucket.settings.timezone || DEFAULT_VN_TIMEZONE;
    const now = new Date().toISOString();
    const jobId = `job29_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

    if (typeof input.firstComment === "string" && spec.firstCommentSupported) {
      await store.put(input.workspaceId, "firstComments", {
        id: item.id,
        workspaceId: input.workspaceId,
        contentId: item.id,
        text: input.firstComment,
      });
    }

    const job: V29PublishJobRecord = {
      id: jobId,
      jobId,
      workspaceId: input.workspaceId,
      version: 1,
      idempotencyKey: idemKey,
      contentId: item.id,
      contentCode: item.contentCode,
      accountId: input.accountId,
      providerId: input.providerId,
      scheduledAtUtc: utcIso,
      timezone: tz,
      state: "queued",
      attempts: 0,
      maxAttempts: Math.max(1, Math.min(8, input.maxAttempts ?? 4)),
      fencingToken: 0,
      nextAttemptAtUtc: utcIso,
      leaseOwner: null,
      leaseExpiresAtUtc: null,
      externalPostId: null,
      verifiedEvidence: false,
      rateLimitResetAtUtc: null,
      firstComment: spec.firstCommentSupported ? (input.firstComment ?? "") : "",
      utmUrl: input.utmUrl ?? null,
      logs: [{ at: now, level: "info", message: `Queued (${spec.displayName}) for ${utcIso} (${tz}).` }],
      createdAt: now,
      updatedAt: now,
    };

    tx.set(job);
    await store.put(input.workspaceId, "idempotencyRecords", {
      id: idemKey,
      workspaceId: input.workspaceId,
      jobId,
      accountId: input.accountId,
      contentId: item.id,
    });

    item.scheduledAt = utcIso;
    item.timezone = tz;
    if (item.approvalStatus === "approved") item.publishStatus = "scheduled";
    item.updatedAt = now;
    defaultPlatformStore.persist();

    return { ok: true as const, deduplicated: false, job };
  });
}

export async function acquireV29Lease(
  workspaceId: string,
  jobId: string,
  workerId: string,
  leaseMs = 60_000,
  nowMs = Date.now(),
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  return store.transact(workspaceId, "publishingJobs", async (tx) => {
    const job = await tx.get<V29PublishJobRecord>(jobId);
    if (!job) return { ok: false as const, error: "Job not found." };
    if (job.state === "published" || job.state === "cancelled" || job.state === "dead_letter") {
      return { ok: false as const, error: `Job is terminal (${job.state}).` };
    }
    if (job.state === "confirmation_pending") {
      return { ok: false as const, error: "Job has uncertain provider outcome; reconcile before retrying." };
    }
    if (job.rateLimitResetAtUtc && Date.parse(job.rateLimitResetAtUtc) > nowMs) {
      return { ok: false as const, error: `Provider rate limit active until ${job.rateLimitResetAtUtc}.` };
    }
    if (job.leaseOwner && job.leaseExpiresAtUtc && Date.parse(job.leaseExpiresAtUtc) > nowMs) {
      return { ok: false as const, error: `Lease held by ${job.leaseOwner} (token=${job.fencingToken}).` };
    }
    const nextToken = (job.fencingToken || 0) + 1;
    const updated: V29PublishJobRecord = {
      ...job,
      state: "leased",
      fencingToken: nextToken,
      leaseOwner: workerId,
      leaseExpiresAtUtc: new Date(nowMs + leaseMs).toISOString(),
      updatedAt: new Date(nowMs).toISOString(),
      logs: [...job.logs, { at: new Date(nowMs).toISOString(), level: "info", message: `Lease acquired by ${workerId} (fence=${nextToken}).` }],
    };
    tx.set(updated);
    return { ok: true as const, fencingToken: nextToken, job: updated };
  });
}

export async function recordV29AttemptFailure(
  input: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    fencingToken: number;
    errorMessage: string;
    uncertainOutcome?: boolean;
    rateLimitResetSeconds?: number;
    nowMs?: number;
    rng?: () => number;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const nowMs = input.nowMs ?? Date.now();
  return store.transact(input.workspaceId, "publishingJobs", async (tx) => {
    const job = await tx.get<V29PublishJobRecord>(input.jobId);
    if (!job) return { ok: false as const, error: "Job not found." };
    if (job.leaseOwner !== input.workerId || job.fencingToken !== input.fencingToken) {
      return { ok: false as const, code: "STALE_WORKER", error: "Rejected stale worker or mismatched fencing token." };
    }
    const attempts = job.attempts + 1;
    const nowIso = new Date(nowMs).toISOString();
    let state: V29PublishJobState;
    let nextAttemptAtUtc = job.nextAttemptAtUtc;
    let rateLimitResetAtUtc: string | null = null;
    let level: "warn" | "error" = "warn";
    let msg: string;

    if (input.uncertainOutcome) {
      state = "confirmation_pending";
      msg = `Uncertain provider outcome; halted retry pending reconciliation: ${input.errorMessage}`;
    } else if (attempts >= job.maxAttempts) {
      state = "dead_letter";
      level = "error";
      msg = `Moved to dead_letter after ${attempts} attempts: ${input.errorMessage}`;
    } else {
      const waitSec =
        input.rateLimitResetSeconds && input.rateLimitResetSeconds > 0
          ? input.rateLimitResetSeconds
          : computeBackoffWithJitterSec(attempts, input.rng);
      if (input.rateLimitResetSeconds && input.rateLimitResetSeconds > 0) {
        rateLimitResetAtUtc = new Date(nowMs + waitSec * 1000).toISOString();
      }
      state = "retrying";
      nextAttemptAtUtc = new Date(nowMs + waitSec * 1000).toISOString();
      msg = `Retry #${attempts} in ${waitSec}s: ${input.errorMessage}`;
    }

    const updated: V29PublishJobRecord = {
      ...job,
      attempts,
      state,
      leaseOwner: null,
      leaseExpiresAtUtc: null,
      nextAttemptAtUtc,
      rateLimitResetAtUtc,
      updatedAt: nowIso,
      logs: [...job.logs, { at: nowIso, level, message: msg }],
    };
    tx.set(updated);
    return { ok: true as const, job: updated };
  });
}

export async function confirmV29PublishSuccess(
  input: {
    workspaceId: string;
    jobId: string;
    externalPostId: string;
    verifiedByProvider: boolean;
    authorizedReconciler?: boolean;
    workerId?: string;
    fencingToken?: number;
    nowMs?: number;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  if (!input.externalPostId?.trim() || !input.verifiedByProvider) {
    return { ok: false as const, error: "Verified provider evidence (externalPostId + verifiedByProvider=true) is required." };
  }
  const nowMs = input.nowMs ?? Date.now();
  return store.transact(input.workspaceId, "publishingJobs", async (tx) => {
    const job = await tx.get<V29PublishJobRecord>(input.jobId);
    if (!job) return { ok: false as const, error: "Job not found." };
    if (!input.authorizedReconciler) {
      if (job.leaseOwner !== input.workerId || job.fencingToken !== input.fencingToken) {
        return { ok: false as const, code: "UNAUTHORIZED_OR_STALE", error: "Rejected unauthorized reconciliation or stale worker token." };
      }
    }
    const nowIso = new Date(nowMs).toISOString();
    const updated: V29PublishJobRecord = {
      ...job,
      state: "published",
      externalPostId: input.externalPostId.trim(),
      verifiedEvidence: true,
      leaseOwner: null,
      leaseExpiresAtUtc: null,
      updatedAt: nowIso,
      logs: [...job.logs, { at: nowIso, level: "info", message: `Verified external post ID: ${input.externalPostId.trim()}` }],
    };
    tx.set(updated);

    const bucket = defaultPlatformStore.ensureWorkspace(input.workspaceId);
    const item = bucket.contentItems.find((c) => c.id === job.contentId);
    if (item) {
      item.publishStatus = "published";
      item.externalPostIds = { ...item.externalPostIds, [job.accountId]: input.externalPostId.trim() };
      item.updatedAt = nowIso;
      defaultPlatformStore.persist();
    }
    return { ok: true as const, job: updated };
  });
}

export async function rescheduleV29ContentAndJobs(
  input: {
    workspaceId: string;
    contentId: string;
    scheduledAt: string;
    timezone?: string;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const parsedMs = Date.parse(input.scheduledAt);
  if (Number.isNaN(parsedMs)) return { ok: false as const, error: "Invalid scheduledAt timestamp." };
  const bucket = defaultPlatformStore.ensureWorkspace(input.workspaceId);
  const item = bucket.contentItems.find((c) => c.id === input.contentId);
  if (!item) return { ok: false as const, notFound: true, error: "Content item not found." };
  if (item.publishStatus === "published") return { ok: false as const, error: "Published items cannot be rescheduled." };

  const utcIso = new Date(parsedMs).toISOString();
  const tz = input.timezone || item.timezone || DEFAULT_VN_TIMEZONE;
  const nowIso = new Date().toISOString();
  item.scheduledAt = utcIso;
  item.timezone = tz;
  if (item.approvalStatus === "approved") item.publishStatus = "scheduled";
  item.updatedAt = nowIso;

  const jobs = await store.list<V29PublishJobRecord>(input.workspaceId, "publishingJobs", {
    filter: (j) => j.contentId === item.id && j.state !== "published" && j.state !== "cancelled",
  });
  for (const job of jobs) {
    await store.put<V29PublishJobRecord>(input.workspaceId, "publishingJobs", {
      ...job,
      scheduledAtUtc: utcIso,
      nextAttemptAtUtc: utcIso,
      timezone: tz,
      logs: [...job.logs, { at: nowIso, level: "info", message: `Rescheduled to ${utcIso} (${tz}).` }],
    });
  }
  defaultPlatformStore.persist();
  return { ok: true as const, item, jobsUpdated: jobs.length, localTime: formatUtcInTimezone(utcIso, tz) };
}

export async function cancelV29ContentAndJobs(
  workspaceId: string,
  contentId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const item = bucket.contentItems.find((c) => c.id === contentId);
  if (!item) return { ok: false as const, notFound: true, error: "Content item not found." };
  if (item.publishStatus === "published") return { ok: false as const, error: "Published items cannot be reset to unscheduled." };

  const nowIso = new Date().toISOString();
  item.scheduledAt = null;
  item.publishStatus = "unscheduled";
  item.updatedAt = nowIso;

  const jobs = await store.list<V29PublishJobRecord>(workspaceId, "publishingJobs", {
    filter: (j) => j.contentId === contentId && j.state !== "published" && j.state !== "cancelled",
  });
  for (const job of jobs) {
    await store.put<V29PublishJobRecord>(workspaceId, "publishingJobs", {
      ...job,
      state: "cancelled",
      leaseOwner: null,
      leaseExpiresAtUtc: null,
      logs: [...job.logs, { at: nowIso, level: "info", message: "Cancelled consistently with content item." }],
    });
  }
  defaultPlatformStore.persist();
  return { ok: true as const, item, jobsCancelled: jobs.length };
}

// ─── MP104: Smart Media Cloud Storage ───────────────────────────────────────
export async function registerV29MediaAsset(
  input: {
    workspaceId: string;
    brandId: string;
    folder?: string;
    filename: string;
    declaredMime: string;
    base64Data: string;
    videoDurationSec?: number | null;
    adapterId?: MediaStorageAdapterId;
    quotaBytes?: number;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  if (!input.filename?.trim() || /\.\.|\/|\\/.test(input.filename)) {
    return { ok: false as const, error: "Invalid filename." };
  }
  const buf = Buffer.from(input.base64Data || "", "base64");
  if (buf.length === 0) return { ok: false as const, error: "Empty media payload." };
  const sig = detectFileSignature(buf);
  if (!sig.mime) return { ok: false as const, error: "Unsupported or invalid binary file signature." };
  if (input.declaredMime && input.declaredMime !== sig.mime) {
    return { ok: false as const, error: `MIME mismatch: declared ${input.declaredMime}, detected ${sig.mime}.` };
  }
  const maxFile = sig.mime.startsWith("video/") ? 100 * 1024 * 1024 : 20 * 1024 * 1024;
  if (buf.length > maxFile) {
    return { ok: false as const, error: `File exceeds ${Math.round(maxFile / (1024 * 1024))} MB limit.` };
  }
  if (sig.mime.startsWith("video/") && typeof input.videoDurationSec === "number" && input.videoDurationSec > 600) {
    return { ok: false as const, error: "Video duration exceeds 600s limit." };
  }

  const existingAssets = await store.list<V29StoredRecord & { sha256: string; sizeBytes: number }>(
    input.workspaceId,
    "mediaMetadata",
  );
  const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
  const dup = existingAssets.find((a) => a.sha256 === sha256);
  if (dup) return { ok: true as const, deduplicated: true, asset: dup };

  const quota = input.quotaBytes ?? 500 * 1024 * 1024;
  const usedBytes = existingAssets.reduce((sum, a) => sum + Number(a.sizeBytes || 0), 0);
  if (usedBytes + buf.length > quota) {
    return { ok: false as const, error: "Workspace storage quota exceeded." };
  }

  const provider = createMediaStorageProvider(input.adapterId ?? "firebase_storage");
  const conn = await provider.checkConnection();
  const cloudConfigured = conn.status === "connected";
  const saved = await store.put(input.workspaceId, "mediaMetadata", {
    id: `med29_${Date.now()}_${sha256.slice(0, 8)}`,
    workspaceId: input.workspaceId,
    brandId: input.brandId || "default",
    folder: (input.folder || "general").replace(/\.\.|\/|\\/g, "_"),
    filename: input.filename.trim(),
    detectedMime: sig.mime,
    sizeBytes: buf.length,
    width: sig.width,
    height: sig.height,
    videoDurationSec: input.videoDurationSec ?? null,
    sha256,
    storageAdapter: provider.id,
    storageStatus: cloudConfigured ? "CLOUD_CONFIGURED" : "CONFIGURATION_REQUIRED",
    durableCloudStored: false,
    usageHistory: [],
  });

  return {
    ok: true as const,
    deduplicated: false,
    asset: saved,
    disclosure: cloudConfigured
      ? "Storage provider configured; complete direct signed upload to persist bytes remotely."
      : "CONFIGURATION_REQUIRED: Configure Firebase Storage, R2, or S3 for durable cloud object persistence (never uses local Vercel disk).",
  };
}

// ─── MP107: Brand DNA & Digital Asset Center ────────────────────────────────
export interface V29BrandDnaRecord extends V29StoredRecord {
  brandId: string;
  name: string;
  tagline: string;
  logoAssetId: string | null;
  colors: string[];
  toneOfVoice: string;
  targetAudiences: string[];
  productsServices: string[];
  contentPillars: string[];
  approvedHashtags: string[];
  prohibitedClaims: string[];
  languagePreferences: string[];
  postingGuidelines: string[];
  approvalRequired: boolean;
}

export async function upsertV29BrandDna(
  workspaceId: string,
  profile: Omit<V29BrandDnaRecord, "id" | "workspaceId" | "version" | "createdAt" | "updatedAt">,
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  return store.put<V29BrandDnaRecord>(workspaceId, "brandDna", {
    id: profile.brandId,
    workspaceId,
    ...profile,
  });
}

export async function listV29BrandDna(workspaceId: string, store: V29DurableEnterpriseStore = defaultV29Store) {
  return store.list<V29BrandDnaRecord>(workspaceId, "brandDna");
}

// ─── MP106: AI Content Factory 4.0 ──────────────────────────────────────────
export type V29AiSourceStatus = "GEMINI_LIVE" | "LOCAL_TEMPLATE_FALLBACK" | "AI_CONFIGURATION_REQUIRED";

export async function generateV29AiContent(
  workspaceId: string,
  input: {
    topic: string;
    brandId?: string;
    mode?: "caption" | "image_prompt" | "video_script" | "calendar" | "campaign" | "repurpose" | "hashtags";
    requireLiveAi?: boolean;
    monthlyRequestLimit?: number;
    timeoutMs?: number;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const brandId = input.brandId || bucket.brands[0]?.brandId || "default";
  const dna = await store.get<V29BrandDnaRecord>(workspaceId, "brandDna", brandId);
  const brandName = dna?.name || bucket.brands[0]?.name || workspaceId;
  const prohibited = dna?.prohibitedClaims ?? [];
  const tags = dna?.approvedHashtags?.slice(0, 5) ?? ["#SOCIVI"];
  const topic = (input.topic || "Brand update").trim().slice(0, 300);

  const usageDocs = await store.list<V29StoredRecord & { estimatedTokens: number }>(workspaceId, "aiUsageRecords");
  const limit = input.monthlyRequestLimit ?? 500;
  if (usageDocs.length >= limit) {
    return { ok: false as const, error: `Workspace AI quota exceeded (${usageDocs.length}/${limit}).` };
  }

  const configuredModel = (env.GEMINI_MODEL || "gemini-helium").trim();
  const apiKey = env.GEMINI_API_KEY?.trim();
  const hasKey = Boolean(apiKey && apiKey !== "MY_GEMINI_API_KEY");

  let source: V29AiSourceStatus = hasKey ? "LOCAL_TEMPLATE_FALLBACK" : "AI_CONFIGURATION_REQUIRED";
  let captionVi = `${topic} — ${brandName}. ${tags.join(" ")}`;
  let captionEn = `${topic} — ${brandName}. ${tags.join(" ")}`;
  let imagePrompt = `Clean editorial visual for ${brandName}: "${topic}", balanced flat lighting, 4:5.`;
  let videoScript = [`0–3s Hook: ${topic}`, `3–15s Insight from ${brandName}`, `15–25s Call to action`];
  let estimatedTokens = 0;

  if (hasKey) {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    const timeoutMs = Math.max(1000, Math.min(30_000, input.timeoutMs ?? 15_000));
    try {
      const callPromise = ai.interactions.create({
        model: configuredModel,
        store: false,
        system_instruction: `You are SOCIVI Content Factory 4.0 for "${brandName}". Tone: ${dna?.toneOfVoice || "clear, practical"}. Prohibited claims: ${prohibited.join(", ") || "none"}. Return JSON only.`,
        input: `Task=${input.mode || "caption"}. Topic="${topic}". Hashtags=${tags.join(" ")}.`,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              captionVi: { type: "string" },
              captionEn: { type: "string" },
              imagePrompt: { type: "string" },
              videoScript: { type: "array", items: { type: "string" } },
            },
            required: ["captionVi", "captionEn", "imagePrompt", "videoScript"],
          },
        },
      });
      const interaction = await Promise.race([
        callPromise,
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("AI request timed out.")), timeoutMs)),
      ]);
      const raw = interaction.output_text?.trim();
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (typeof parsed.captionVi === "string") captionVi = parsed.captionVi;
        if (typeof parsed.captionEn === "string") captionEn = parsed.captionEn;
        if (typeof parsed.imagePrompt === "string") imagePrompt = parsed.imagePrompt;
        if (Array.isArray(parsed.videoScript)) videoScript = parsed.videoScript.map(String);
        source = "GEMINI_LIVE";
        estimatedTokens = Math.ceil((topic.length + raw.length) / 4);
      }
    } catch (err) {
      if (input.requireLiveAi) {
        return {
          ok: false as const,
          source: "LOCAL_TEMPLATE_FALLBACK" as V29AiSourceStatus,
          error: err instanceof Error ? err.message : "Gemini API error.",
        };
      }
    }
  } else if (input.requireLiveAi) {
    return {
      ok: false as const,
      source: "AI_CONFIGURATION_REQUIRED" as V29AiSourceStatus,
      error: "GEMINI_API_KEY is not configured in server environment.",
    };
  }

  const flaggedClaims = prohibited.filter((p) => `${captionVi} ${captionEn}`.toLowerCase().includes(p.toLowerCase()));
  await store.put(workspaceId, "aiUsageRecords", {
    id: `aiu_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    workspaceId,
    brandId,
    model: configuredModel,
    source,
    estimatedTokens,
    estimatedCostUsd: Number(((estimatedTokens / 1000) * 0.0005).toFixed(6)),
    mode: input.mode || "caption",
  });

  return {
    ok: true as const,
    status: "draft" as const,
    requiresHumanApproval: true,
    billingEnabled: false,
    model: configuredModel,
    source,
    captionVi,
    captionEn,
    suggestedHashtags: tags,
    imagePrompt,
    videoScript,
    flaggedProhibitedClaims: flaggedClaims,
    usageCount: usageDocs.length + 1,
    usageLimit: limit,
  };
}

// ─── MP105 + MP108: Studio 4.0 Bulk Approve / Calendar Conflict Check ────────
export function bulkApproveWorkspaceContent(workspaceId: string, contentIds: string[], actor: string) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  let approved = 0;
  const skipped: string[] = [];
  const now = new Date().toISOString();
  for (const id of contentIds) {
    const item = bucket.contentItems.find((c) => c.id === id);
    if (!item) {
      skipped.push(id);
      continue;
    }
    if (item.publishStatus === "published") {
      skipped.push(id);
      continue;
    }
    item.approvalStatus = "approved";
    if (item.scheduledAt) item.publishStatus = "scheduled";
    item.updatedAt = now;
    item.versionHistory.push({ version: (item.version += 1), at: now, actor, note: "Bulk approved (Studio 4.0)", snapshotTitle: item.title });
    approved += 1;
  }
  defaultPlatformStore.persist();
  return { ok: true, approved, skipped };
}

export async function syncV29MasterDataWithRollback(
  input: {
    workspaceId: string;
    brandId?: string;
    rows: Array<Record<string, unknown>>;
    dryRun?: boolean;
    googleSheetsStatus?: "CONNECTED" | "CONFIGURATION_REQUIRED" | "PERMISSION_REQUIRED" | "ERROR";
    expectedChannel?: string;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const bucket = defaultPlatformStore.ensureWorkspace(input.workspaceId);
  const dryRun = input.dryRun !== false;
  const tzDefault = bucket.settings.timezone || DEFAULT_VN_TIMEZONE;
  const createdIds: string[] = [];
  const previousVersions: Array<{ id: string; snapshot: ContentMasterItem }> = [];
  const skippedProtected: Array<{ contentCode: string; reason: string }> = [];
  const missingAssetsItems: Array<{ contentCode: string; missingFilenames: string[] }> = [];
  const errors: Array<{ row: number; reason: string }> = [];
  const diff: Array<{ action: "create" | "update" | "skip_protected" | "hold_missing_assets"; contentCode: string; reason?: string }> = [];
  const seen = new Set<string>();
  const now = new Date().toISOString();

  const mediaByFilename = new Map<string, string>();
  for (const m of bucket.mediaAssets) {
    mediaByFilename.set(m.filename.trim().toLowerCase(), m.assetId);
  }

  const parseScheduleUtc = (r: Record<string, unknown>, tz: string): string | null => {
    const rawSched = String(r.scheduledAt ?? r.scheduled_at ?? r.scheduleUtc ?? r.publishAt ?? "").trim();
    if (rawSched && !Number.isNaN(Date.parse(rawSched))) {
      return new Date(Date.parse(rawSched)).toISOString();
    }
    const rawDate = String(r.date ?? r.publishDate ?? r.plannedDate ?? "").trim();
    const rawTime = String(r.time ?? r.publishTime ?? r.plannedTime ?? "09:00").trim();
    if (rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      const offset = tz === "Asia/Ho_Chi_Minh" ? "+07:00" : "Z";
      const hhmm = /^\d{2}:\d{2}/.test(rawTime) ? rawTime.slice(0, 5) : "09:00";
      const parsed = Date.parse(`${rawDate}T${hhmm}:00${offset}`);
      if (!Number.isNaN(parsed)) return new Date(parsed).toISOString();
    }
    return null;
  };

  const toList = (val: unknown): string[] => {
    if (Array.isArray(val)) return val.map((x) => String(x).trim()).filter(Boolean);
    if (typeof val === "string") return val.split(/[,\n;|]+/).map((s) => s.trim()).filter(Boolean);
    return [];
  };

  for (let i = 0; i < input.rows.length; i += 1) {
    const r = input.rows[i] ?? {};
    const code = String(r.contentCode ?? r.code ?? r.ma_bai ?? "").trim();
    const title = String(r.title ?? r.hook ?? r.tieu_de ?? "").trim();
    const brandId = String(r.brandId ?? r.project ?? input.brandId ?? bucket.brands[0]?.brandId ?? "default").trim();
    const channel = String(r.channel ?? r.targetChannel ?? input.expectedChannel ?? "").trim();
    const series = String(r.series ?? (code.replace(/\d+.*$/, "") || "GEN")).trim();
    if (!code || !title) {
      errors.push({ row: i + 1, reason: "contentCode and title are required." });
      continue;
    }
    const key = `${input.workspaceId.toLowerCase()}::${brandId.toLowerCase()}::${channel.toLowerCase()}::${series.toLowerCase()}::${code.toLowerCase()}`;
    if (seen.has(key)) {
      errors.push({ row: i + 1, reason: `Duplicate in batch: ${code}` });
      continue;
    }
    seen.add(key);

    const tz = String(r.timezone ?? tzDefault).trim() || tzDefault;
    const scheduledAt = parseScheduleUtc(r, tz);
    const mediaFilenames = toList(r.mediaFilenames ?? r.media_filenames ?? r.images ?? r.assets);
    const driveFileIds = toList(r.driveFileIds ?? r.drive_file_ids);
    const matchedMediaIds: string[] = [];
    const missingFilenames: string[] = [];
    for (let idx = 0; idx < mediaFilenames.length; idx += 1) {
      const fn = mediaFilenames[idx];
      const localMatch = mediaByFilename.get(fn.toLowerCase());
      if (localMatch) {
        matchedMediaIds.push(localMatch);
      } else if (driveFileIds[idx]) {
        matchedMediaIds.push(`drive:${driveFileIds[idx]}`);
      } else {
        missingFilenames.push(fn);
      }
    }
    const isMissingMedia = missingFilenames.length > 0;
    if (isMissingMedia) {
      missingAssetsItems.push({ contentCode: code, missingFilenames });
    }
    const baseTags = toList(r.tags);
    const nextTags = isMissingMedia
      ? Array.from(new Set([...baseTags, "hold", "missing_assets"]))
      : baseTags.filter((t) => t.toLowerCase() !== "missing_assets");

    const existing = bucket.contentItems.find(
      (c) =>
        c.brandId.toLowerCase() === brandId.toLowerCase() &&
        c.series.toLowerCase() === series.toLowerCase() &&
        c.contentCode.toLowerCase() === code.toLowerCase(),
    );

    if (!existing) {
      if (isMissingMedia) {
        diff.push({ action: "hold_missing_assets", contentCode: code, reason: `Missing: ${missingFilenames.join(", ")}` });
      } else {
        diff.push({ action: "create", contentCode: code });
      }
      if (!dryRun) {
        const item: ContentMasterItem = {
          id: `cnt29_${Date.now()}_${i}_${crypto.randomBytes(2).toString("hex")}`,
          workspaceId: input.workspaceId,
          brandId,
          contentCode: code,
          campaign: String(r.campaign ?? "master-sync-v29"),
          series,
          pillar: String(r.pillar ?? "General"),
          title,
          captionVi: String(r.captionVi ?? r.caption_vi ?? ""),
          captionEn: String(r.captionEn ?? r.caption_en ?? ""),
          otherLanguages: {},
          imagePrompt: String(r.imagePrompt ?? ""),
          videoPrompt: String(r.videoPrompt ?? ""),
          mediaFilenames,
          matchedMediaIds,
          targetChannels: Array.isArray(r.targetChannels)
            ? r.targetChannels.map(String)
            : channel
              ? [channel]
              : ["facebook_pages"],
          scheduledAt,
          timezone: tz,
          approvalStatus: "draft",
          publishStatus: "unscheduled",
          externalPostIds: {},
          metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
          tags: nextTags,
          version: Number.parseInt(String(r.revision ?? "1"), 10) || 1,
          versionHistory: [{ version: 1, at: now, actor: "sync-v29", note: "Master Data Sync V2.12 (Customer Zero)", snapshotTitle: title }],
          createdAt: now,
          updatedAt: now,
        };
        bucket.contentItems.unshift(item);
        createdIds.push(item.id);
      }
    } else {
      const locked =
        existing.approvalStatus === "approved" ||
        existing.publishStatus === "scheduled" ||
        existing.publishStatus === "published" ||
        existing.publishStatus === "confirmation_pending";
      if (locked) {
        const reason = `Protected (${existing.approvalStatus}/${existing.publishStatus})`;
        skippedProtected.push({ contentCode: code, reason });
        diff.push({ action: "skip_protected", contentCode: code, reason });
        continue;
      }
      diff.push({ action: isMissingMedia ? "hold_missing_assets" : "update", contentCode: code });
      if (!dryRun) {
        previousVersions.push({ id: existing.id, snapshot: structuredClone(existing) });
        existing.title = title;
        existing.captionVi = String(r.captionVi ?? r.caption_vi ?? existing.captionVi);
        existing.captionEn = String(r.captionEn ?? r.caption_en ?? existing.captionEn);
        if (mediaFilenames.length > 0) {
          existing.mediaFilenames = mediaFilenames;
          existing.matchedMediaIds = matchedMediaIds;
        }
        if (scheduledAt) {
          existing.scheduledAt = scheduledAt;
          existing.timezone = tz;
        }
        existing.tags = nextTags;
        existing.updatedAt = now;
        existing.version += 1;
        existing.versionHistory.push({
          version: existing.version,
          at: now,
          actor: "sync-v29",
          note: isMissingMedia ? `HOLD missing media: ${missingFilenames.join(", ")}` : "Updated via Master Data Sync",
          snapshotTitle: existing.title,
        });
      }
    }
  }

  let batchId: string | null = null;
  if (!dryRun) {
    batchId = `sync29_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    await store.put(input.workspaceId, "syncSnapshots", {
      id: batchId,
      workspaceId: input.workspaceId,
      createdIds,
      previousVersions,
      rolledBack: false,
      totalRows: input.rows.length,
    });
    defaultPlatformStore.persist();
  }

  const googleSheetsStatus =
    input.googleSheetsStatus ??
    (process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
      ? "PERMISSION_REQUIRED"
      : "CONFIGURATION_REQUIRED");

  return {
    ok: true,
    dryRun,
    batchId,
    totalRows: input.rows.length,
    createdCount: dryRun ? diff.filter((d) => d.action === "create" || d.action === "hold_missing_assets").length : createdIds.length,
    updatedCount: dryRun ? diff.filter((d) => d.action === "update").length : previousVersions.length,
    skippedProtectedCount: skippedProtected.length,
    skippedProtected,
    missingAssetsCount: missingAssetsItems.length,
    missingAssetsItems,
    diff,
    errors,
    googleSheetsStatus,
    timezone: tzDefault,
    localDateExample: getDateKeyInTimezone(now, tzDefault),
  };
}

export async function rollbackV29SyncBatch(
  workspaceId: string,
  batchId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const snap = await store.get<V29StoredRecord & {
    createdIds: string[];
    previousVersions: Array<{ id: string; snapshot: ContentMasterItem }>;
    rolledBack: boolean;
  }>(workspaceId, "syncSnapshots", batchId);
  if (!snap) return { ok: false as const, error: "Sync snapshot not found in workspace." };
  if (snap.rolledBack) return { ok: false as const, error: "Sync batch already rolled back." };

  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const removeSet = new Set(snap.createdIds);
  bucket.contentItems = bucket.contentItems.filter((c) => !removeSet.has(c.id));
  for (const prev of snap.previousVersions) {
    const idx = bucket.contentItems.findIndex((c) => c.id === prev.id);
    if (idx !== -1) bucket.contentItems[idx] = prev.snapshot;
  }
  await store.put(workspaceId, "syncSnapshots", { ...snap, rolledBack: true });
  defaultPlatformStore.persist();
  return { ok: true as const, removedCount: snap.createdIds.length, restoredCount: snap.previousVersions.length };
}
