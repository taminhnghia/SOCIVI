/**
 * SOCIVI V2.2 — Hardened Server-Side Tenant Isolation, RBAC, Rate Limit & Replay Guard (MP11.2).
 *
 * Security invariants:
 * - Never trust client-supplied workspaceId, userId, or role without verified session membership.
 * - Authenticated non-`super_admin` callers attempting cross-workspace overrides are ALWAYS rejected (403).
 * - Unauthenticated preview callers (only when `REQUIRE_BACKEND_AUTH !== "true"`) may access ONLY
 *   explicitly allowlisted isolated demo workspaces (`ALLOWLISTED_DEMO_WORKSPACES`).
 *   Any arbitrary workspace ID from an unauthenticated caller is rejected (403).
 * - LIVE execution requires authenticated permission AND durable persistence backend.
 * - Webhook replay protection verifies HMAC-SHA256, timestamp drift window, and nonce uniqueness.
 */
import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import { sanitizeWorkspaceId, verifyCronSecret } from "../autonomousRuntime";
import {
  canAccessWorkspace,
  getAuthContext,
  hasPermission,
  type AuthenticatedContext,
  type CanonicalRole,
  type SociviPermission,
} from "./authMiddleware";

/**
 * Explicit allowlist of isolated demo workspaces readable/playable in unauthenticated preview mode.
 * Arbitrary workspace IDs are NEVER accessible without authentication.
 */
export const ALLOWLISTED_DEMO_WORKSPACES: ReadonlySet<string> = new Set([
  "default",
  "demo",
  "roar-coffee-pilot",
  "nexo-pilot",
]);

export interface VerifiedWorkspaceResult {
  ok: true;
  workspaceId: string;
  authContext: AuthenticatedContext | null;
  tenantMode: "authenticated" | "super_admin_override" | "preview_allowlisted_demo";
}

export interface DeniedWorkspaceResult {
  ok: false;
  status: 401 | 403;
  error: string;
  code: string;
}

function readRequestedWorkspaceId(req: Request): string {
  const headerWs = String(req.headers["x-workspace-id"] || "").trim();
  const queryWs = typeof req.query.workspaceId === "string" ? req.query.workspaceId.trim() : "";
  const bodyObj = req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : null;
  const bodyWs = bodyObj && typeof bodyObj.workspaceId === "string" ? bodyObj.workspaceId.trim() : "";
  return headerWs || queryWs || bodyWs;
}

/**
 * Pure verification helper — testable without HTTP server mocks.
 */
export function verifyWorkspaceAccess(
  req: Request,
  options: {
    requiredRoles?: readonly CanonicalRole[];
    requiredPermission?: SociviPermission;
    allowPreviewWhenAuthOptional?: boolean;
  } = {},
): VerifiedWorkspaceResult | DeniedWorkspaceResult {
  const requireAuth = process.env.REQUIRE_BACKEND_AUTH === "true";
  const allowPreview = options.allowPreviewWhenAuthOptional !== false;
  const ctx = getAuthContext(req);
  const requestedRaw = readRequestedWorkspaceId(req);

  if (ctx) {
    if (options.requiredRoles && !options.requiredRoles.includes(ctx.canonicalRole)) {
      return {
        ok: false,
        status: 403,
        code: "ROLE_DENIED",
        error: `Insufficient role permissions (${ctx.canonicalRole}).`,
      };
    }

    if (options.requiredPermission && !hasPermission(ctx.canonicalRole, options.requiredPermission)) {
      return {
        ok: false,
        status: 403,
        code: "PERMISSION_DENIED",
        error: `Missing required permission (${options.requiredPermission}).`,
      };
    }

    if (requestedRaw) {
      const requested = sanitizeWorkspaceId(requestedRaw);
      if (!canAccessWorkspace(ctx, requested)) {
        return {
          ok: false,
          status: 403,
          code: "CROSS_WORKSPACE_DENIED",
          error: `Cross-workspace access denied for workspace "${requested}".`,
        };
      }
      return {
        ok: true,
        workspaceId: requested,
        authContext: ctx,
        tenantMode:
          ctx.canonicalRole === "super_admin" && requested !== ctx.member.id
            ? "super_admin_override"
            : "authenticated",
      };
    }

    return {
      ok: true,
      workspaceId: sanitizeWorkspaceId(ctx.workspaceId),
      authContext: ctx,
      tenantMode: "authenticated",
    };
  }

  // No verified session token present
  if (requireAuth || !allowPreview) {
    return {
      ok: false,
      status: 401,
      code: "AUTH_REQUIRED",
      error: "Authentication required to access workspace resources.",
    };
  }

  // Reject arbitrary workspace IDs from unauthenticated callers (MP11.2 hardening)
  const target = requestedRaw ? sanitizeWorkspaceId(requestedRaw) : "default";
  if (!ALLOWLISTED_DEMO_WORKSPACES.has(target)) {
    return {
      ok: false,
      status: 403,
      code: "PREVIEW_WORKSPACE_NOT_ALLOWLISTED",
      error: `Unauthenticated preview access is restricted to allowlisted demo workspaces. Sign in to access "${target}".`,
    };
  }

  return {
    ok: true,
    workspaceId: target,
    authContext: null,
    tenantMode: "preview_allowlisted_demo",
  };
}

/**
 * Route helper: verifies workspace access and immediately sends 401/403 if denied.
 */
export function resolveVerifiedWorkspace(
  req: Request,
  res: Response,
  options: {
    requiredRoles?: readonly CanonicalRole[];
    requiredPermission?: SociviPermission;
    allowPreviewWhenAuthOptional?: boolean;
  } = {},
): string | null {
  const result = verifyWorkspaceAccess(req, options);
  if (!result.ok) {
    res.status(result.status).json({
      error: result.error,
      code: result.code,
      tenantIsolated: true,
    });
    return null;
  }
  return result.workspaceId;
}

/**
 * Strictly blocks LIVE execution unless caller is authenticated with publish:live permission
 * AND durable persistence is confirmed ready.
 */
export function canExecuteLiveMode(input: {
  authContext: AuthenticatedContext | null;
  durablePersistenceReady: boolean;
}): { allowed: boolean; code?: string; reason?: string } {
  if (!input.durablePersistenceReady) {
    return {
      allowed: false,
      code: "DURABLE_PERSISTENCE_REQUIRED",
      reason: "LIVE execution is prohibited while durable persistence is unavailable.",
    };
  }
  if (!input.authContext) {
    return {
      allowed: false,
      code: "AUTH_REQUIRED_FOR_LIVE",
      reason: "LIVE execution requires an authenticated session with publish:live permission.",
    };
  }
  if (!hasPermission(input.authContext.canonicalRole, "publish:live")) {
    return {
      allowed: false,
      code: "LIVE_PERMISSION_DENIED",
      reason: `Role "${input.authContext.canonicalRole}" is not authorized for LIVE execution.`,
    };
  }
  return { allowed: true };
}

/**
 * Enforces `CRON_SECRET` whenever configured OR `REQUIRE_CRON_SECRET === "true"`.
 * In strict mode with missing secret, fails closed (401).
 */
export function isCronTickAuthorized(authHeader: string | undefined): boolean {
  const secretConfigured = Boolean((process.env.CRON_SECRET || "").trim());
  const requireStrict = process.env.REQUIRE_CRON_SECRET === "true";
  if (!secretConfigured && !requireStrict) {
    return true;
  }
  return verifyCronSecret(authHeader);
}

/**
 * Enforces inbound webhook HMAC verification whenever secret is configured OR executionMode is LIVE.
 */
export function shouldVerifyWebhookSignature(executionMode?: string): boolean {
  return Boolean((process.env.INBOUND_WEBHOOK_SECRET || "").trim()) || executionMode === "LIVE";
}

// ─── Sliding-Window Rate Limiter ─────────────────────────────────────────────
const rateBuckets = new Map<string, { count: number; resetAtMs: number }>();

export function checkRateLimit(
  key: string,
  maxRequests = 120,
  windowMs = 60_000,
  nowMs = Date.now(),
): { allowed: boolean; remaining: number; resetAtMs: number } {
  const entry = rateBuckets.get(key);
  if (!entry || nowMs >= entry.resetAtMs) {
    const fresh = { count: 1, resetAtMs: nowMs + windowMs };
    rateBuckets.set(key, fresh);
    // Prune stale buckets lazily if map grows large
    if (rateBuckets.size > 5_000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (nowMs >= v.resetAtMs) rateBuckets.delete(k);
      }
    }
    return { allowed: true, remaining: Math.max(0, maxRequests - 1), resetAtMs: fresh.resetAtMs };
  }
  entry.count += 1;
  return {
    allowed: entry.count <= maxRequests,
    remaining: Math.max(0, maxRequests - entry.count),
    resetAtMs: entry.resetAtMs,
  };
}

export function createRateLimiter(options: { maxRequests?: number; windowMs?: number; prefix?: string } = {}) {
  const maxRequests = options.maxRequests ?? 120;
  const windowMs = options.windowMs ?? 60_000;
  const prefix = options.prefix ?? "api";
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "local").split(",")[0].trim();
    const resLimit = checkRateLimit(`${prefix}:${ip}`, maxRequests, windowMs);
    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(resLimit.remaining));
    if (!resLimit.allowed) {
      res.status(429).json({
        error: "Rate limit exceeded. Please retry shortly.",
        code: "RATE_LIMIT_EXCEEDED",
        resetAt: new Date(resLimit.resetAtMs).toISOString(),
      });
      return;
    }
    next();
  };
}

// ─── Webhook Replay Attack Prevention + HMAC-SHA256 ─────────────────────────
const seenWebhookNonces = new Map<string, number>();

export function verifyReplaySafeWebhook(input: {
  rawBody: string;
  signatureHeader: string | undefined;
  timestampHeader: string | undefined;
  nonceHeader?: string | undefined;
  secret: string;
  maxSkewMs?: number;
  nowMs?: number;
}): { ok: boolean; code?: string; error?: string } {
  const nowMs = input.nowMs ?? Date.now();
  const maxSkewMs = input.maxSkewMs ?? 5 * 60_000; // 5 minutes default window

  if (!input.secret) {
    return { ok: false, code: "SECRET_MISSING", error: "Webhook secret is not configured." };
  }
  if (!input.signatureHeader) {
    return { ok: false, code: "SIGNATURE_MISSING", error: "Missing webhook signature header." };
  }
  if (!input.timestampHeader) {
    return { ok: false, code: "TIMESTAMP_MISSING", error: "Missing webhook timestamp header." };
  }

  const tsNum = Number(input.timestampHeader);
  const tsMs = Number.isFinite(tsNum) ? (tsNum < 1e12 ? tsNum * 1000 : tsNum) : Date.parse(input.timestampHeader);
  if (!Number.isFinite(tsMs) || Math.abs(nowMs - tsMs) > maxSkewMs) {
    return { ok: false, code: "TIMESTAMP_OUT_OF_WINDOW", error: "Webhook timestamp expired or outside replay window." };
  }

  const signedPayload = `${input.timestampHeader}.${input.rawBody}`;
  const expectedHex = crypto.createHmac("sha256", input.secret).update(signedPayload).digest("hex");
  const suppliedHex = input.signatureHeader.replace(/^sha256=/i, "").trim();

  if (suppliedHex.length !== expectedHex.length) {
    return { ok: false, code: "SIGNATURE_MISMATCH", error: "Invalid webhook HMAC signature." };
  }
  const validSig = crypto.timingSafeEqual(Buffer.from(suppliedHex, "utf8"), Buffer.from(expectedHex, "utf8"));
  if (!validSig) {
    return { ok: false, code: "SIGNATURE_MISMATCH", error: "Invalid webhook HMAC signature." };
  }

  // Nonce / signature replay guard
  const replayKey = `${input.nonceHeader || suppliedHex}:${input.timestampHeader}`;
  for (const [k, exp] of seenWebhookNonces.entries()) {
    if (nowMs > exp) seenWebhookNonces.delete(k);
  }
  if (seenWebhookNonces.has(replayKey)) {
    return { ok: false, code: "REPLAY_DETECTED", error: "Duplicate webhook delivery rejected (replay protection)." };
  }
  seenWebhookNonces.set(replayKey, nowMs + maxSkewMs);

  return { ok: true };
}

export function resetSecurityCachesForTest(): void {
  rateBuckets.clear();
  seenWebhookNonces.clear();
}
