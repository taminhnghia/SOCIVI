/**
 * SOCIVI V2.11.0-rc.1 — Live Integration & Operational Excellence Router (MP131–MP140).
 * Mounted at `/api/socivi/v211`.
 */
import express from "express";
import { createRateLimiter, resolveVerifiedWorkspace } from "../middleware/workspaceGuard";
import { getAuthContext, hasPermission } from "../middleware/authMiddleware";
import { createCorrelationId } from "../services/sociviV29WorkflowAndAgencyService";
import {
  V211_CANONICAL_DOMAINS,
  V211_VERSION,
  assignVerifiedFacebookPage,
  buildMetaOAuthConfig,
  buildV211GoLiveCenter,
  cleanupExpiredUploadTickets,
  exchangeFacebookCodeAndDiscoverPages,
  fetchFacebookPageInsights,
  getSplitRuntimeHealth,
  ingestMetaWebhookEvent,
  verifyCloudMediaObjectServerSide,
} from "../services/sociviV211LiveService";

export const sociviV211Router = express.Router();

const v211Limiter = createRateLimiter({ maxRequests: 240, windowMs: 60_000, prefix: "socivi_v211" });
sociviV211Router.use(v211Limiter);

sociviV211Router.use((req, res, next) => {
  const corrId = createCorrelationId(
    typeof req.headers["x-correlation-id"] === "string" ? req.headers["x-correlation-id"] : undefined,
  );
  res.setHeader("x-correlation-id", corrId);
  (req as express.Request & { correlationId?: string }).correlationId = corrId;
  next();
});

function resolveWs(req: express.Request, res: express.Response): string | null {
  return resolveVerifiedWorkspace(req, res);
}

// ─── MP140: Go-Live Center & Explicit 6-State Status Categories ─────────────
sociviV211Router.get("/go-live-center", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(await buildV211GoLiveCenter(ws));
});

// ─── MP135: Split Runtime Health (Scheduler vs Provider Publishing) ─────────
sociviV211Router.get("/health/split", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({
    version: V211_VERSION,
    billingEnabled: false,
    canonicalDomains: V211_CANONICAL_DOMAINS,
    ...(await getSplitRuntimeHealth(ws)),
  });
});

// ─── MP132: Meta Graph API Config (Zero Secrets Exposed) ────────────────────
sociviV211Router.get("/meta/config", (_req, res) => {
  res.json({
    version: V211_VERSION,
    ...buildMetaOAuthConfig(),
  });
});

// ─── MP132: Facebook OAuth Code Exchange & Page Discovery ───────────────────
sociviV211Router.post("/meta/oauth/exchange", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const ctx = getAuthContext(req);
  if (!ctx || (!hasPermission(ctx.canonicalRole, "workspace:manage") && !hasPermission(ctx.canonicalRole, "publish:live"))) {
    res.status(403).json({
      ok: false,
      code: "AUTH_REQUIRED_FOR_OAUTH",
      error: "Authenticated workspace admin/publisher session required for Meta OAuth exchange.",
    });
    return;
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const redirectUri = typeof body.redirectUri === "string" ? body.redirectUri.trim() : "";
  if (!code || !redirectUri) {
    res.status(400).json({ ok: false, code: "INVALID_OAUTH_INPUT", error: "code and redirectUri are required." });
    return;
  }
  const result = await exchangeFacebookCodeAndDiscoverPages({ code, redirectUri });
  if (!result.ok) {
    res.status(result.status === "NOT_CONFIGURED" ? 503 : result.status === "PERMISSION_REQUIRED" ? 403 : 400).json(result);
    return;
  }
  res.json({
    ok: true,
    graphApiVersion: result.graphApiVersion,
    userAccessTokenExpiresIn: result.userAccessTokenExpiresIn,
    grantedScopes: result.grantedScopes,
    pages: result.pages,
  });
});

// ─── MP132: Verify & Assign Facebook Page (Token Encrypted Server-Side) ─────
sociviV211Router.post("/meta/pages/assign", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const ctx = getAuthContext(req);
  if (!ctx || (!hasPermission(ctx.canonicalRole, "workspace:manage") && !hasPermission(ctx.canonicalRole, "publish:live"))) {
    res.status(403).json({
      ok: false,
      code: "AUTH_REQUIRED_FOR_PAGE_ASSIGN",
      error: "Authenticated workspace admin/publisher session required to assign Facebook Pages.",
    });
    return;
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  const pageId = typeof body.pageId === "string" ? body.pageId.trim() : "";
  const pageName = typeof body.pageName === "string" ? body.pageName.trim() : "";
  const pageAccessToken = typeof body.pageAccessToken === "string" ? body.pageAccessToken.trim() : "";
  const brandId = typeof body.brandId === "string" ? body.brandId.trim() : "default";
  const grantedScopes = Array.isArray(body.grantedScopes) ? body.grantedScopes.map(String) : [];

  if (!pageId || !pageAccessToken) {
    res.status(400).json({ ok: false, error: "pageId and pageAccessToken are required." });
    return;
  }
  const result = await assignVerifiedFacebookPage({
    workspaceId: ws,
    brandId,
    pageId,
    pageName: pageName || pageId,
    pageAccessToken,
    grantedScopes,
    tokenExpiresAt: typeof body.tokenExpiresAt === "string" ? body.tokenExpiresAt : null,
  });
  res.status(result.ok ? 201 : result.status === "PERMISSION_REQUIRED" ? 403 : 400).json(result);
});

// ─── MP134: Cloud Media Verification & Expired Ticket Cleanup ───────────────
sociviV211Router.post("/media/tickets/cleanup", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ ok: true, workspaceId: ws, ...(await cleanupExpiredUploadTickets(ws)) });
});

sociviV211Router.post("/media/tickets/:ticketId/verify", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = await verifyCloudMediaObjectServerSide({
    workspaceId: ws,
    ticketId: String(req.params.ticketId || ""),
  });
  res.status(result.ok ? 200 : result.status === "NOT_CONFIGURED" ? 503 : 400).json(result);
});

// ─── MP138: Raw-Body Meta Webhook Verification & Deduplicated Ingestion ─────
sociviV211Router.post("/webhooks/meta", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const rawBody =
    typeof (req as express.Request & { rawBody?: string }).rawBody === "string"
      ? (req as express.Request & { rawBody?: string }).rawBody!
      : JSON.stringify(req.body ?? {});
  const body = (req.body ?? {}) as Record<string, unknown>;
  const entry = Array.isArray(body.entry) ? (body.entry[0] as Record<string, unknown> | undefined) : undefined;
  const eventId =
    typeof body.eventId === "string"
      ? body.eventId
      : typeof entry?.id === "string"
        ? `${entry.id}_${entry.time ?? ""}`
        : "";
  if (!eventId) {
    res.status(400).json({ ok: false, code: "WEBHOOK_EVENT_ID_REQUIRED", error: "Webhook event identifier missing." });
    return;
  }
  const result = await ingestMetaWebhookEvent({
    workspaceId: ws,
    rawBody,
    signatureHeader:
      typeof req.headers["x-hub-signature-256"] === "string" ? req.headers["x-hub-signature-256"] : undefined,
    eventId,
    pageId: typeof entry?.id === "string" ? entry.id : typeof body.pageId === "string" ? body.pageId : null,
    eventType: typeof body.object === "string" ? body.object : "page_event",
    payloadSummary: JSON.stringify(body).slice(0, 400),
  });
  res.status(result.ok ? 200 : 401).json(result);
});

// ─── MP138: Honest Facebook Page Insights (Internal vs Provider Separated) ───
sociviV211Router.get("/analytics/facebook/:accountId", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(
    await fetchFacebookPageInsights({
      workspaceId: ws,
      accountId: String(req.params.accountId || ""),
    }),
  );
});
