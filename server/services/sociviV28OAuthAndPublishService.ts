/**
 * SOCIVI V2.8.0-rc.1 — Real Social Connection Center (MP87),
 * Unified Durable Publishing Engine (MP88), and Universal Publishing Studio 3.0 (MP89).
 *
 * Security & honesty invariants:
 * - Tokens are encrypted server-side using AES-256-GCM; raw tokens are NEVER returned to clients.
 * - OAuth flows enforce single-use cryptographic state + PKCE (S256) with TTL expiration.
 * - CONNECTED is reported ONLY for accounts verified against a real provider response.
 * - Published items can NEVER be silently reset to scheduled or unscheduled.
 * - Captions are NEVER silently truncated; over-limit submissions return explicit errors.
 */
import crypto from "node:crypto";
import { defaultPlatformStore, type ContentMasterItem } from "../persistence/workspacePlatformStore";

export const V28_VERSION = "2.8.0-rc.1" as const;
export const DEFAULT_VN_TIMEZONE = "Asia/Ho_Chi_Minh" as const;

export type V28AccountStatus =
  | "CONNECTED"
  | "CONFIGURATION_REQUIRED"
  | "TOKEN_EXPIRED"
  | "PERMISSION_REQUIRED"
  | "DISCONNECTED"
  | "MANUAL_ONLY";

export interface V28ProviderSpec {
  providerId: string;
  displayName: string;
  officialApi: string;
  authUrl: string;
  envKeys: string[];
  pkceSupported: boolean;
  appReviewRequired: boolean;
  requiredScopes: string[];
  maxCaptionChars: number;
  maxMediaItems: number;
  supportedFormats: string[];
  firstCommentSupported: boolean;
}

export const V28_PROVIDER_SPECS: V28ProviderSpec[] = [
  {
    providerId: "facebook_pages",
    displayName: "Facebook Pages",
    officialApi: "Meta Graph API v21",
    authUrl: "https://www.facebook.com/v21.0/dialog/oauth",
    envKeys: ["FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET"],
    pkceSupported: false,
    appReviewRequired: true,
    requiredScopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
    maxCaptionChars: 63206,
    maxMediaItems: 10,
    supportedFormats: ["text", "image", "carousel", "video", "reel", "story"],
    firstCommentSupported: true,
  },
  {
    providerId: "instagram_professional",
    displayName: "Instagram Professional",
    officialApi: "Instagram Graph API v21",
    authUrl: "https://www.facebook.com/v21.0/dialog/oauth",
    envKeys: ["FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET"],
    pkceSupported: false,
    appReviewRequired: true,
    requiredScopes: ["instagram_basic", "instagram_content_publish", "pages_show_list"],
    maxCaptionChars: 2200,
    maxMediaItems: 10,
    supportedFormats: ["image", "carousel", "reel", "story"],
    firstCommentSupported: true,
  },
  {
    providerId: "threads",
    displayName: "Threads",
    officialApi: "Meta Threads API",
    authUrl: "https://threads.net/oauth/authorize",
    envKeys: ["THREADS_APP_ID", "THREADS_APP_SECRET"],
    pkceSupported: false,
    appReviewRequired: true,
    requiredScopes: ["threads_basic", "threads_content_publish"],
    maxCaptionChars: 500,
    maxMediaItems: 10,
    supportedFormats: ["text", "image", "carousel", "video"],
    firstCommentSupported: false,
  },
  {
    providerId: "tiktok",
    displayName: "TikTok",
    officialApi: "TikTok Content Posting API v2",
    authUrl: "https://www.tiktok.com/v2/auth/authorize/",
    envKeys: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"],
    pkceSupported: true,
    appReviewRequired: true,
    requiredScopes: ["user.info.basic", "video.publish"],
    maxCaptionChars: 2200,
    maxMediaItems: 35,
    supportedFormats: ["video", "carousel"],
    firstCommentSupported: false,
  },
  {
    providerId: "youtube",
    displayName: "YouTube",
    officialApi: "YouTube Data API v3",
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    envKeys: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
    pkceSupported: true,
    appReviewRequired: true,
    requiredScopes: ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"],
    maxCaptionChars: 5000,
    maxMediaItems: 1,
    supportedFormats: ["video", "reel"],
    firstCommentSupported: true,
  },
  {
    providerId: "linkedin_org",
    displayName: "LinkedIn",
    officialApi: "LinkedIn Community Management API",
    authUrl: "https://www.linkedin.com/oauth/v2/authorization",
    envKeys: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
    pkceSupported: false,
    appReviewRequired: true,
    requiredScopes: ["w_organization_social", "r_organization_social"],
    maxCaptionChars: 3000,
    maxMediaItems: 9,
    supportedFormats: ["text", "image", "carousel", "video"],
    firstCommentSupported: true,
  },
  {
    providerId: "x_twitter",
    displayName: "X (Twitter)",
    officialApi: "X API v2",
    authUrl: "https://twitter.com/i/oauth2/authorize",
    envKeys: ["X_CLIENT_ID", "X_CLIENT_SECRET"],
    pkceSupported: true,
    appReviewRequired: false,
    requiredScopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
    maxCaptionChars: 280,
    maxMediaItems: 4,
    supportedFormats: ["text", "image", "video"],
    firstCommentSupported: false,
  },
];

// ─── AES-256-GCM Server-Side Token Vault ────────────────────────────────────
const EPHEMERAL_DEV_KEY = crypto.randomBytes(32);

function getVaultKey(env: NodeJS.ProcessEnv = process.env): { key: Buffer; ephemeral: boolean } {
  const configured = env.SOCIVI_TOKEN_ENCRYPTION_KEY?.trim();
  if (configured && configured.length >= 32) {
    return {
      key: crypto.createHash("sha256").update(configured).digest(),
      ephemeral: false,
    };
  }
  return { key: EPHEMERAL_DEV_KEY, ephemeral: true };
}

export function encryptTokenServerSide(plaintext: string, env: NodeJS.ProcessEnv = process.env) {
  const { key, ephemeral } = getVaultKey(env);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: `${iv.toString("base64url")}.${authTag.toString("base64url")}.${encrypted.toString("base64url")}`,
    ephemeralKeyUsed: ephemeral,
  };
}

export function decryptTokenServerSide(ciphertext: string, env: NodeJS.ProcessEnv = process.env): string {
  const { key } = getVaultKey(env);
  const [ivB64, tagB64, dataB64] = String(ciphertext || "").split(".");
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Invalid encrypted token payload.");
  }
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataB64, "base64url")), decipher.final()]);
  return decrypted.toString("utf8");
}

// ─── MP87: OAuth State + PKCE Session Store & Account Registry ──────────────
interface OAuthPendingSession {
  state: string;
  workspaceId: string;
  providerId: string;
  codeVerifier: string;
  redirectUri: string;
  createdAtMs: number;
  expiresAtMs: number;
  consumed: boolean;
}

export interface V28ConnectedAccount {
  accountId: string;
  workspaceId: string;
  brandId: string;
  providerId: string;
  externalAccountId: string;
  displayName: string;
  accountType: "page" | "profile" | "organization" | "channel";
  grantedScopes: string[];
  requiredScopes: string[];
  status: V28AccountStatus;
  verifiedByProvider: boolean;
  tokenExpiresAt: string | null;
  lastHealthCheckAt: string | null;
  lastError: string | null;
  encryptedAccessToken: string | null;
  encryptedRefreshToken: string | null;
  updatedAt: string;
}

const oauthSessions = new Map<string, OAuthPendingSession>();
const connectedAccounts = new Map<string, V28ConnectedAccount>();
const OAUTH_STATE_TTL_MS = 10 * 60_000;

export function createOAuthAuthorizationSession(input: {
  workspaceId: string;
  providerId: string;
  redirectUri: string;
  env?: NodeJS.ProcessEnv;
}) {
  const env = input.env ?? process.env;
  const spec = V28_PROVIDER_SPECS.find((p) => p.providerId === input.providerId);
  if (!spec) {
    return { ok: false as const, error: `Unsupported provider: ${input.providerId}` };
  }
  const missingEnvVars = spec.envKeys.filter((k) => !env[k]?.trim());
  if (missingEnvVars.length > 0) {
    return {
      ok: false as const,
      status: "CONFIGURATION_REQUIRED" as V28AccountStatus,
      missingEnvVars,
      error: `Missing environment credentials for ${spec.displayName}: ${missingEnvVars.join(", ")}.`,
    };
  }

  let parsedRedirect: URL;
  try {
    parsedRedirect = new URL(input.redirectUri);
    if (!["https:", "http:"].includes(parsedRedirect.protocol)) {
      throw new Error("Invalid protocol");
    }
  } catch {
    return { ok: false as const, error: "Invalid redirectUri." };
  }

  const state = crypto.randomBytes(24).toString("base64url");
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
  const now = Date.now();

  oauthSessions.set(state, {
    state,
    workspaceId: input.workspaceId,
    providerId: spec.providerId,
    codeVerifier,
    redirectUri: parsedRedirect.toString(),
    createdAtMs: now,
    expiresAtMs: now + OAUTH_STATE_TTL_MS,
    consumed: false,
  });

  const clientId = env[spec.envKeys[0]]!.trim();
  const params = new URLSearchParams({
    client_id: clientId,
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
    expiresAt: new Date(now + OAUTH_STATE_TTL_MS).toISOString(),
  };
}

export function consumeOAuthState(input: {
  state: string;
  workspaceId: string;
  nowMs?: number;
}) {
  const session = oauthSessions.get(input.state);
  if (!session) {
    return { ok: false as const, error: "Unknown or missing OAuth state." };
  }
  if (session.consumed) {
    return { ok: false as const, error: "OAuth state has already been consumed (replay rejected)." };
  }
  if (session.workspaceId !== input.workspaceId) {
    return { ok: false as const, error: "OAuth state workspace mismatch." };
  }
  const now = input.nowMs ?? Date.now();
  if (now > session.expiresAtMs) {
    oauthSessions.delete(input.state);
    return { ok: false as const, error: "OAuth state expired." };
  }
  session.consumed = true;
  return { ok: true as const, session };
}

export function listWorkspaceSocialAccounts(workspaceId: string, env: NodeJS.ProcessEnv = process.env) {
  const vault = getVaultKey(env);
  const accounts = Array.from(connectedAccounts.values())
    .filter((a) => a.workspaceId === workspaceId)
    .map(({ encryptedAccessToken, encryptedRefreshToken, ...pub }) => ({
      ...pub,
      hasEncryptedToken: Boolean(encryptedAccessToken),
      hasRefreshToken: Boolean(encryptedRefreshToken),
      // Strictly never report CONNECTED unless verified by real provider check and unexpired
      effectiveStatus:
        pub.status === "CONNECTED" && pub.tokenExpiresAt && Date.parse(pub.tokenExpiresAt) < Date.now()
          ? ("TOKEN_EXPIRED" as V28AccountStatus)
          : pub.verifiedByProvider
            ? pub.status
            : pub.status === "CONNECTED"
              ? ("DISCONNECTED" as V28AccountStatus)
              : pub.status,
    }));

  const providers = V28_PROVIDER_SPECS.map((spec) => {
    const missingEnvVars = spec.envKeys.filter((k) => !env[k]?.trim());
    const connectedForProvider = accounts.filter(
      (a) => a.providerId === spec.providerId && a.effectiveStatus === "CONNECTED",
    ).length;
    return {
      ...spec,
      envConfigured: missingEnvVars.length === 0,
      missingEnvVars,
      connectedAccountsCount: connectedForProvider,
      // Explicitly never infer CONNECTED from env vars alone
      status:
        connectedForProvider > 0
          ? ("CONNECTED" as V28AccountStatus)
          : missingEnvVars.length > 0
            ? ("CONFIGURATION_REQUIRED" as V28AccountStatus)
            : ("DISCONNECTED" as V28AccountStatus),
    };
  });

  return {
    workspaceId,
    encryptionKeyPersistent: !vault.ephemeral,
    connectedTotal: accounts.filter((a) => a.effectiveStatus === "CONNECTED").length,
    accounts,
    providers,
  };
}

export function registerAccountAfterCheck(input: {
  workspaceId: string;
  brandId: string;
  providerId: string;
  externalAccountId: string;
  displayName: string;
  accountType?: V28ConnectedAccount["accountType"];
  grantedScopes: string[];
  accessToken: string;
  refreshToken?: string;
  tokenExpiresAt?: string | null;
  verifiedByProvider: boolean;
  env?: NodeJS.ProcessEnv;
}) {
  const spec = V28_PROVIDER_SPECS.find((p) => p.providerId === input.providerId);
  if (!spec) throw new Error(`Unsupported provider: ${input.providerId}`);
  const missingScopes = spec.requiredScopes.filter((s) => !input.grantedScopes.includes(s));
  const encryptedAccess = encryptTokenServerSide(input.accessToken, input.env);
  const encryptedRefresh = input.refreshToken
    ? encryptTokenServerSide(input.refreshToken, input.env).ciphertext
    : null;
  const expired = Boolean(input.tokenExpiresAt && Date.parse(input.tokenExpiresAt) < Date.now());
  const status: V28AccountStatus = expired
    ? "TOKEN_EXPIRED"
    : missingScopes.length > 0
      ? "PERMISSION_REQUIRED"
      : input.verifiedByProvider
        ? "CONNECTED"
        : "DISCONNECTED";

  const accountId = `${input.providerId}_${crypto.createHash("sha256").update(`${input.workspaceId}:${input.externalAccountId}`).digest("hex").slice(0, 10)}`;
  const record: V28ConnectedAccount = {
    accountId,
    workspaceId: input.workspaceId,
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
    encryptedAccessToken: encryptedAccess.ciphertext,
    encryptedRefreshToken: encryptedRefresh,
    updatedAt: new Date().toISOString(),
  };
  connectedAccounts.set(`${input.workspaceId}::${accountId}`, record);
  const { encryptedAccessToken: _a, encryptedRefreshToken: _r, ...publicView } = record;
  return { ...publicView, hasEncryptedToken: true, ephemeralKeyUsed: encryptedAccess.ephemeralKeyUsed };
}

export function disconnectSocialAccount(workspaceId: string, accountId: string) {
  const key = `${workspaceId}::${accountId}`;
  const acct = connectedAccounts.get(key);
  if (!acct) return { ok: false as const, error: "Account not found in workspace." };
  acct.encryptedAccessToken = null;
  acct.encryptedRefreshToken = null;
  acct.verifiedByProvider = false;
  acct.status = "DISCONNECTED";
  acct.updatedAt = new Date().toISOString();
  return { ok: true as const, accountId, status: acct.status };
}

// ─── MP88: Unified Durable Publishing Engine ────────────────────────────────
export type PublishQueueState = "queued" | "leased" | "retrying" | "published" | "dead_letter" | "cancelled";

export interface V28PublishJob {
  jobId: string;
  idempotencyKey: string;
  workspaceId: string;
  contentId: string;
  contentCode: string;
  accountId: string;
  providerId: string;
  scheduledAtUtc: string;
  timezone: string;
  state: PublishQueueState;
  attempts: number;
  maxAttempts: number;
  nextAttemptAtUtc: string;
  leaseOwner: string | null;
  leaseExpiresAtUtc: string | null;
  externalPostId: string | null;
  firstComment: string;
  utmUrl: string | null;
  logs: Array<{ at: string; level: "info" | "warn" | "error"; message: string }>;
  createdAt: string;
  updatedAt: string;
}

const publishJobs = new Map<string, V28PublishJob>();
const idempotencyIndex = new Map<string, string>();
const contentFirstComments = new Map<string, string>();

export function formatUtcInTimezone(utcIso: string, timezone: string = DEFAULT_VN_TIMEZONE): string {
  const dt = new Date(utcIso);
  if (Number.isNaN(dt.getTime())) return utcIso;
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(dt);
}

export function getDateKeyInTimezone(utcIso: string, timezone: string = DEFAULT_VN_TIMEZONE): string {
  const dt = new Date(utcIso);
  if (Number.isNaN(dt.getTime())) return utcIso.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dt);
}

export function computeExponentialBackoffSec(attempt: number): number {
  const safeAttempt = Math.max(0, Math.min(10, attempt));
  return Math.min(3600, 30 * Math.pow(2, safeAttempt));
}

export function enqueueDurablePublishJob(input: {
  workspaceId: string;
  contentId: string;
  accountId: string;
  providerId: string;
  scheduledAt: string;
  timezone?: string;
  idempotencyKey?: string;
  firstComment?: string;
  utmUrl?: string | null;
  maxAttempts?: number;
}) {
  const parsedMs = Date.parse(input.scheduledAt);
  if (Number.isNaN(parsedMs)) {
    return { ok: false as const, error: "Invalid scheduledAt timestamp." };
  }
  const bucket = defaultPlatformStore.ensureWorkspace(input.workspaceId);
  const item = bucket.contentItems.find((c) => c.id === input.contentId);
  if (!item) {
    return { ok: false as const, error: "Content item not found in workspace." };
  }
  if (item.publishStatus === "published") {
    return { ok: false as const, error: "Published items cannot be silently reset to scheduled." };
  }

  const idemKey =
    input.idempotencyKey?.trim() ||
    `${input.workspaceId}::${input.contentId}::${input.accountId}::${new Date(parsedMs).toISOString()}`;
  const existingJobId = idempotencyIndex.get(idemKey);
  if (existingJobId) {
    const existing = publishJobs.get(existingJobId);
    if (existing) {
      return { ok: true as const, deduplicated: true, job: existing };
    }
  }

  const utcIso = new Date(parsedMs).toISOString();
  const tz = input.timezone || bucket.settings.timezone || DEFAULT_VN_TIMEZONE;
  const now = new Date().toISOString();
  const jobId = `job_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

  if (typeof input.firstComment === "string") {
    contentFirstComments.set(`${input.workspaceId}::${input.contentId}`, input.firstComment);
  }

  const job: V28PublishJob = {
    jobId,
    idempotencyKey: idemKey,
    workspaceId: input.workspaceId,
    contentId: item.id,
    contentCode: item.contentCode,
    accountId: input.accountId,
    providerId: input.providerId,
    scheduledAtUtc: utcIso,
    timezone: tz,
    state: "queued",
    attempts: 0,
    maxAttempts: Math.max(1, Math.min(8, input.maxAttempts ?? 4)),
    nextAttemptAtUtc: utcIso,
    leaseOwner: null,
    leaseExpiresAtUtc: null,
    externalPostId: null,
    firstComment: input.firstComment ?? contentFirstComments.get(`${input.workspaceId}::${item.id}`) ?? "",
    utmUrl: input.utmUrl ?? null,
    logs: [{ at: now, level: "info", message: `Queued for ${input.accountId} at ${utcIso} (${tz}).` }],
    createdAt: now,
    updatedAt: now,
  };

  publishJobs.set(jobId, job);
  idempotencyIndex.set(idemKey, jobId);

  // Keep Content Master synchronized atomically
  item.scheduledAt = utcIso;
  item.timezone = tz;
  if (item.approvalStatus === "approved") {
    item.publishStatus = "scheduled";
  }
  item.updatedAt = now;
  defaultPlatformStore.persist();

  return { ok: true as const, deduplicated: false, job };
}

export function acquirePublishJobLease(jobId: string, workerId: string, leaseMs = 60_000, nowMs = Date.now()) {
  const job = publishJobs.get(jobId);
  if (!job) return { ok: false as const, error: "Job not found." };
  if (job.state === "published" || job.state === "cancelled" || job.state === "dead_letter") {
    return { ok: false as const, error: `Job is terminal (${job.state}).` };
  }
  if (job.leaseOwner && job.leaseExpiresAtUtc && Date.parse(job.leaseExpiresAtUtc) > nowMs) {
    return { ok: false as const, error: `Job is already leased by ${job.leaseOwner}.` };
  }
  job.state = "leased";
  job.leaseOwner = workerId;
  job.leaseExpiresAtUtc = new Date(nowMs + leaseMs).toISOString();
  job.updatedAt = new Date(nowMs).toISOString();
  job.logs.push({ at: job.updatedAt, level: "info", message: `Lease acquired by ${workerId}.` });
  return { ok: true as const, job };
}

export function recordPublishAttemptFailure(jobId: string, workerId: string, errorMessage: string, nowMs = Date.now()) {
  const job = publishJobs.get(jobId);
  if (!job) return { ok: false as const, error: "Job not found." };
  if (job.leaseOwner && job.leaseOwner !== workerId) {
    return { ok: false as const, error: "Lease owner mismatch (stale worker rejected)." };
  }
  job.attempts += 1;
  job.leaseOwner = null;
  job.leaseExpiresAtUtc = null;
  job.updatedAt = new Date(nowMs).toISOString();

  if (job.attempts >= job.maxAttempts) {
    job.state = "dead_letter";
    job.logs.push({ at: job.updatedAt, level: "error", message: `Moved to dead-letter after ${job.attempts} attempts: ${errorMessage}` });
  } else {
    const backoffSec = computeExponentialBackoffSec(job.attempts);
    job.state = "retrying";
    job.nextAttemptAtUtc = new Date(nowMs + backoffSec * 1000).toISOString();
    job.logs.push({ at: job.updatedAt, level: "warn", message: `Retry #${job.attempts} in ${backoffSec}s: ${errorMessage}` });
  }
  return { ok: true as const, job };
}

export function reconcilePublishedJob(jobId: string, externalPostId: string, nowMs = Date.now()) {
  const job = publishJobs.get(jobId);
  if (!job) return { ok: false as const, error: "Job not found." };
  job.state = "published";
  job.externalPostId = externalPostId;
  job.leaseOwner = null;
  job.leaseExpiresAtUtc = null;
  job.updatedAt = new Date(nowMs).toISOString();
  job.logs.push({ at: job.updatedAt, level: "info", message: `Reconciled external post ID: ${externalPostId}` });

  const bucket = defaultPlatformStore.ensureWorkspace(job.workspaceId);
  const item = bucket.contentItems.find((c) => c.id === job.contentId);
  if (item) {
    item.publishStatus = "published";
    item.externalPostIds = { ...item.externalPostIds, [job.accountId]: externalPostId };
    item.updatedAt = job.updatedAt;
    defaultPlatformStore.persist();
  }
  return { ok: true as const, job };
}

export function rescheduleDurableContent(input: {
  workspaceId: string;
  contentId: string;
  scheduledAt: string;
  timezone?: string;
}) {
  const parsedMs = Date.parse(input.scheduledAt);
  if (Number.isNaN(parsedMs)) {
    return { ok: false as const, error: "Invalid scheduledAt timestamp." };
  }
  const bucket = defaultPlatformStore.ensureWorkspace(input.workspaceId);
  const item = bucket.contentItems.find((c) => c.id === input.contentId);
  if (!item) return { ok: false as const, notFound: true, error: "Content item not found." };
  if (item.publishStatus === "published") {
    return { ok: false as const, error: "Published items cannot be rescheduled." };
  }
  const utcIso = new Date(parsedMs).toISOString();
  const tz = input.timezone || item.timezone || DEFAULT_VN_TIMEZONE;
  item.scheduledAt = utcIso;
  item.timezone = tz;
  if (item.approvalStatus === "approved") item.publishStatus = "scheduled";
  item.updatedAt = new Date().toISOString();

  let jobsUpdated = 0;
  for (const job of publishJobs.values()) {
    if (job.workspaceId === input.workspaceId && job.contentId === item.id && job.state !== "published" && job.state !== "cancelled") {
      job.scheduledAtUtc = utcIso;
      job.nextAttemptAtUtc = utcIso;
      job.timezone = tz;
      job.updatedAt = item.updatedAt;
      job.logs.push({ at: item.updatedAt, level: "info", message: `Rescheduled to ${utcIso} (${tz}).` });
      jobsUpdated += 1;
    }
  }
  defaultPlatformStore.persist();
  return { ok: true as const, item, jobsUpdated };
}

export function cancelDurableContentSchedule(workspaceId: string, contentId: string) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const item = bucket.contentItems.find((c) => c.id === contentId);
  if (!item) return { ok: false as const, notFound: true, error: "Content item not found." };
  if (item.publishStatus === "published") {
    return { ok: false as const, error: "Published items cannot be reset to unscheduled." };
  }
  item.scheduledAt = null;
  item.publishStatus = "unscheduled";
  item.updatedAt = new Date().toISOString();

  let jobsCancelled = 0;
  for (const job of publishJobs.values()) {
    if (job.workspaceId === workspaceId && job.contentId === contentId && job.state !== "published" && job.state !== "cancelled") {
      job.state = "cancelled";
      job.leaseOwner = null;
      job.leaseExpiresAtUtc = null;
      job.updatedAt = item.updatedAt;
      job.logs.push({ at: item.updatedAt, level: "info", message: "Schedule cancelled by operator." });
      jobsCancelled += 1;
    }
  }
  defaultPlatformStore.persist();
  return { ok: true as const, item, jobsCancelled };
}

export function listPublishQueueJobs(workspaceId: string) {
  return Array.from(publishJobs.values())
    .filter((j) => j.workspaceId === workspaceId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getFirstCommentForContent(workspaceId: string, contentId: string): string {
  return contentFirstComments.get(`${workspaceId}::${contentId}`) ?? "";
}

// ─── MP89: Universal Publishing Studio 3.0 ──────────────────────────────────
export function generateUniqueContentCode(workspaceId: string, brandPrefix = "SCV"): string {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const cleanPrefix = brandPrefix.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 6) || "SCV";
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  let seq = bucket.contentItems.length + 1;
  const existing = new Set(bucket.contentItems.map((c) => c.contentCode.toUpperCase()));
  let code = `${cleanPrefix}-${datePart}-${String(seq).padStart(3, "0")}`;
  while (existing.has(code)) {
    seq += 1;
    code = `${cleanPrefix}-${datePart}-${String(seq).padStart(3, "0")}`;
  }
  return code;
}

export function validateStudio30Post(input: {
  title: string;
  captionVi: string;
  captionEn?: string;
  variants?: Record<string, string>;
  targetChannels: string[];
  mediaFilenames?: string[];
  firstComment?: string;
}) {
  const errors: string[] = [];
  if (!input.title?.trim()) errors.push("Title is required.");
  if (!Array.isArray(input.targetChannels) || input.targetChannels.length === 0) {
    errors.push("Select at least one target channel.");
  }
  for (const ch of input.targetChannels ?? []) {
    const spec = V28_PROVIDER_SPECS.find((p) => p.providerId === ch);
    if (!spec) {
      errors.push(`Unsupported channel: ${ch}.`);
      continue;
    }
    const text = input.variants?.[ch] ?? input.captionVi ?? "";
    if (text.length > spec.maxCaptionChars) {
      // Explicitly fail rather than silently truncating captions!
      errors.push(`${spec.displayName} caption (${text.length} chars) exceeds limit (${spec.maxCaptionChars} chars).`);
    }
    if ((input.mediaFilenames?.length ?? 0) > spec.maxMediaItems) {
      errors.push(`${spec.displayName} supports at most ${spec.maxMediaItems} media item(s).`);
    }
  }
  return { valid: errors.length === 0, errors };
}

export function createStudio30Post(input: {
  workspaceId: string;
  brandId?: string;
  brandPrefix?: string;
  title: string;
  captionVi: string;
  captionEn?: string;
  variants?: Record<string, string>;
  targetChannels: string[];
  mediaFilenames?: string[];
  hashtags?: string[];
  firstComment?: string;
  utmUrl?: string | null;
  scheduledAt?: string | null;
  timezone?: string;
}) {
  const validation = validateStudio30Post(input);
  if (!validation.valid) {
    return { ok: false as const, errors: validation.errors };
  }
  const bucket = defaultPlatformStore.ensureWorkspace(input.workspaceId);
  const now = new Date().toISOString();
  const tz = input.timezone || bucket.settings.timezone || DEFAULT_VN_TIMEZONE;
  const scheduledUtc =
    input.scheduledAt && !Number.isNaN(Date.parse(input.scheduledAt))
      ? new Date(input.scheduledAt).toISOString()
      : null;

  const item: ContentMasterItem = {
    id: `cnt_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    workspaceId: input.workspaceId,
    brandId: input.brandId || bucket.brands[0]?.brandId || "default",
    contentCode: generateUniqueContentCode(input.workspaceId, input.brandPrefix || "SCV"),
    campaign: "studio-v28",
    series: (input.brandPrefix || "SCV").toUpperCase(),
    pillar: "General",
    title: input.title.trim(),
    captionVi: input.captionVi,
    captionEn: input.captionEn ?? "",
    otherLanguages: input.variants ? { ...input.variants } : {},
    imagePrompt: "",
    videoPrompt: "",
    mediaFilenames: [...(input.mediaFilenames ?? [])],
    matchedMediaIds: [],
    targetChannels: [...input.targetChannels],
    scheduledAt: scheduledUtc,
    timezone: tz,
    approvalStatus: "draft",
    publishStatus: "unscheduled",
    externalPostIds: {},
    metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
    tags: [
      ...(input.hashtags ?? []).filter(Boolean),
      ...(input.firstComment ? ["has-first-comment"] : []),
      ...(input.utmUrl ? [`utm:${input.utmUrl}`] : []),
    ],
    version: 1,
    versionHistory: [{ version: 1, at: now, actor: "operator", note: "Created via Studio 3.0", snapshotTitle: input.title.trim() }],
    createdAt: now,
    updatedAt: now,
  };
  bucket.contentItems.unshift(item);
  if (typeof input.firstComment === "string") {
    contentFirstComments.set(`${input.workspaceId}::${item.id}`, input.firstComment);
  }
  defaultPlatformStore.persist();
  return {
    ok: true as const,
    item,
    firstComment: contentFirstComments.get(`${input.workspaceId}::${item.id}`) ?? "",
  };
}

export function duplicateStudio30Post(workspaceId: string, contentId: string) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const orig = bucket.contentItems.find((c) => c.id === contentId);
  if (!orig) return null;
  const now = new Date().toISOString();
  const copy: ContentMasterItem = {
    ...orig,
    id: `cnt_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    contentCode: generateUniqueContentCode(workspaceId, orig.series || "SCV"),
    title: `${orig.title} (Copy)`,
    // Strict reset of external IDs, publishing state, analytics, approval state & execution history
    externalPostIds: {},
    publishStatus: "unscheduled",
    approvalStatus: "draft",
    scheduledAt: null,
    metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
    version: 1,
    versionHistory: [{ version: 1, at: now, actor: "operator", note: `Duplicated from ${orig.contentCode}`, snapshotTitle: `${orig.title} (Copy)` }],
    createdAt: now,
    updatedAt: now,
  };
  bucket.contentItems.unshift(copy);
  const fc = contentFirstComments.get(`${workspaceId}::${orig.id}`);
  if (fc) contentFirstComments.set(`${workspaceId}::${copy.id}`, fc);
  defaultPlatformStore.persist();
  return { item: copy, firstComment: fc ?? "" };
}
