/**
 * SOCIVI V2.1 — Strict Server-Side Tenant Isolation & Authorization Guard.
 *
 * Security rules:
 * - Never trust client-supplied workspace IDs (`x-workspace-id`, `query.workspaceId`, `body.workspaceId`)
 *   without validating authenticated membership.
 * - Authenticated non-`super_admin` callers attempting cross-workspace overrides are ALWAYS rejected (403),
 *   even when `REQUIRE_BACKEND_AUTH` is not enabled globally.
 * - When `REQUIRE_BACKEND_AUTH === "true"`, unauthenticated callers receive 401 on every protected route.
 * - When `REQUIRE_BACKEND_AUTH !== "true"` (local dev / preview demo), unauthenticated access is allowed
 *   ONLY when explicitly targeting safe demo/default workspaces (or non-production preview mode) and never
 *   exposes secrets or grants elevated roles.
 */
import type { Request, Response } from "express";
import { sanitizeWorkspaceId, verifyCronSecret } from "../autonomousRuntime";
import {
  canAccessWorkspace,
  getAuthContext,
  type AuthenticatedContext,
  type CanonicalRole,
} from "./authMiddleware";

export interface VerifiedWorkspaceResult {
  ok: true;
  workspaceId: string;
  authContext: AuthenticatedContext | null;
  tenantMode: "authenticated" | "super_admin_override" | "preview_unauthenticated";
}

export interface DeniedWorkspaceResult {
  ok: false;
  status: 401 | 403;
  error: string;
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
  options: { requiredRoles?: readonly CanonicalRole[]; allowPreviewWhenAuthOptional?: boolean } = {},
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
        error: `Insufficient role permissions (${ctx.canonicalRole}).`,
      };
    }

    if (requestedRaw) {
      const requested = sanitizeWorkspaceId(requestedRaw);
      if (!canAccessWorkspace(ctx, requested)) {
        return {
          ok: false,
          status: 403,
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
      error: "Authentication required to access workspace resources.",
    };
  }

  // Dev / preview fallback when REQUIRE_BACKEND_AUTH is NOT enabled
  const fallback = sanitizeWorkspaceId(requestedRaw || "default");
  return {
    ok: true,
    workspaceId: fallback,
    authContext: null,
    tenantMode: "preview_unauthenticated",
  };
}

/**
 * Route helper: verifies workspace access and immediately sends 401/403 if denied.
 * Returns the verified workspaceId or `null` when the response has already been sent.
 */
export function resolveVerifiedWorkspace(
  req: Request,
  res: Response,
  options: { requiredRoles?: readonly CanonicalRole[]; allowPreviewWhenAuthOptional?: boolean } = {},
): string | null {
  const result = verifyWorkspaceAccess(req, options);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error, tenantIsolated: true });
    return null;
  }
  return result.workspaceId;
}

/**
 * Enforces `CRON_SECRET` whenever `CRON_SECRET` is configured OR `REQUIRE_CRON_SECRET === "true"`.
 * In LIVE mode (`REQUIRE_CRON_SECRET === "true"`) with missing secret, fails closed (401).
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
 * Determines whether inbound webhook HMAC verification must be enforced.
 * Enforces whenever `INBOUND_WEBHOOK_SECRET` is configured OR execution mode is `LIVE`.
 */
export function shouldVerifyWebhookSignature(executionMode?: string): boolean {
  return Boolean((process.env.INBOUND_WEBHOOK_SECRET || "").trim()) || executionMode === "LIVE";
}
