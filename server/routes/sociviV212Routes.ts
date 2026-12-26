/**
 * SOCIVI V2.12.0-rc.1 — Canonical Production-Readiness Router (MP171–MP180).
 * Mounted at `/api/socivi/v212`.
 */
import express from "express";
import { createRateLimiter, resolveVerifiedWorkspace } from "../middleware/workspaceGuard";
import { getAuthContext, hasPermission } from "../middleware/authMiddleware";
import { createCorrelationId } from "../services/sociviV29WorkflowAndAgencyService";
import {
  CONTENT_LIFECYCLE_STATES,
  CRM_PIPELINE_STAGES,
  PLATFORM_PUBLISH_LIMITS,
  V212_API_VERSION_MATRIX,
  V212_PRODUCT_ROLES,
  V212_PROMPT_LIBRARY,
  V212_ROLE_CAPABILITIES,
  V212_VERSION,
  buildBiAttributionSummary,
  buildPublishIdempotencyKey,
  canTransitionContentLifecycle,
  createOAuthStateToken,
  createPkcePair,
  deleteBinaryMediaAsset,
  evaluateProductionSecurityGuards,
  getEightPlatformOAuthMatrix,
  getMediaStorageOverview,
  getPublishingEngineStatus,
  mapCanonicalToProductRole,
  maskPiiField,
  readBinaryMediaFile,
  rollbackV212Migration,
  runV212MigrationPlan,
  scoreCrmLead,
  updateBinaryMediaMetadata,
  validateAndSaveBinaryMedia,
  validatePublishPayloadForPlatform,
  validateRoleTransition,
  verifyBinaryMediaIntegrity,
  verifyOAuthStateToken,
  verifySameOriginMutation,
  type ContentLifecycleState,
  type V212ProductRole,
} from "../services/sociviV212Service";

export const sociviV212Router = express.Router();

const v212Limiter = createRateLimiter({ maxRequests: 240, windowMs: 60_000, prefix: "socivi_v212" });
sociviV212Router.use(v212Limiter);

sociviV212Router.use((req, res, next) => {
  const corrId = createCorrelationId(
    typeof req.headers["x-correlation-id"] === "string" ? req.headers["x-correlation-id"] : undefined,
  );
  res.setHeader("x-correlation-id", corrId);
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (!verifySameOriginMutation(req)) {
    res.status(403).json({ ok: false, code: "CSRF_ORIGIN_MISMATCH", error: "Cross-origin mutation rejected." });
    return;
  }
  next();
});

function resolveWs(req: express.Request, res: express.Response): string | null {
  return resolveVerifiedWorkspace(req, res);
}

// ─── MP171: Architecture, API Versions & Lifecycle ──────────────────────────
sociviV212Router.get("/meta", (_req, res) => {
  res.json({
    version: V212_VERSION,
    billingEnabled: false,
    apiVersions: V212_API_VERSION_MATRIX,
    lifecycleStates: CONTENT_LIFECYCLE_STATES,
    productRoles: V212_PRODUCT_ROLES,
    securityGuards: evaluateProductionSecurityGuards(),
    timestamp: new Date().toISOString(),
  });
});

sociviV212Router.post("/lifecycle/validate", (req, res) => {
  const body = (req.body ?? {}) as { from?: ContentLifecycleState; to?: ContentLifecycleState };
  if (!body.from || !body.to) {
    res.status(400).json({ ok: false, error: "from and to lifecycle states are required." });
    return;
  }
  res.json({
    ok: true,
    from: body.from,
    to: body.to,
    allowed: canTransitionContentLifecycle(body.from, body.to),
  });
});

sociviV212Router.post("/migration/plan", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as { dryRun?: boolean };
  const dryRun = body.dryRun !== false;
  if (!dryRun) {
    const ctx = getAuthContext(req);
    if (!ctx || !hasPermission(ctx.canonicalRole, "workspace:manage")) {
      res.status(403).json({ ok: false, code: "ADMIN_REQUIRED", error: "Workspace admin session required to apply migration." });
      return;
    }
  }
  const ctx = getAuthContext(req);
  const plan = await runV212MigrationPlan(ws, { dryRun, actorId: ctx?.member.id });
  res.json({ ok: true, plan });
});

sociviV212Router.post("/migration/rollback", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const ctx = getAuthContext(req);
  if (!ctx || !hasPermission(ctx.canonicalRole, "workspace:manage")) {
    res.status(403).json({ ok: false, code: "ADMIN_REQUIRED", error: "Workspace admin session required for rollback." });
    return;
  }
  const body = (req.body ?? {}) as { backupId?: string };
  if (!body.backupId?.trim()) {
    res.status(400).json({ ok: false, error: "backupId is required." });
    return;
  }
  res.json(await rollbackV212Migration(ws, body.backupId.trim(), ctx.member.id));
});

// ─── MP172: Real Binary Media Storage Endpoints ─────────────────────────────
sociviV212Router.get("/media/storage", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(getMediaStorageOverview(ws));
});

sociviV212Router.post("/media/upload", express.json({ limit: "22mb" }), (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as {
    filename?: string;
    mimeType?: string;
    base64Data?: string;
    folder?: string;
    brandId?: string;
    aspectRatio?: string;
    tags?: string[];
    expectedSha256?: string;
  };
  const result = validateAndSaveBinaryMedia({
    workspaceId: ws,
    filename: body.filename || "",
    mimeType: body.mimeType || "",
    base64Data: body.base64Data || "",
    folder: body.folder,
    brandId: body.brandId,
    aspectRatio: body.aspectRatio,
    tags: body.tags,
    expectedSha256: body.expectedSha256,
  });
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.status(201).json(result);
});

sociviV212Router.get("/media/:assetId/file", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = readBinaryMediaFile(ws, String(req.params.assetId || ""));
  if (!result.ok) {
    res.status(result.code === "NOT_FOUND" ? 404 : 404).json(result);
    return;
  }
  res.setHeader("Content-Type", result.mimeType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Media-SHA256", result.checksumSha256);
  res.setHeader("Cache-Control", "private, max-age=3600");
  if (req.query.download === "1") {
    res.setHeader("Content-Disposition", `attachment; filename="${result.filename.replace(/"/g, "")}"`);
  } else {
    res.setHeader("Content-Disposition", `inline; filename="${result.filename.replace(/"/g, "")}"`);
  }
  res.send(result.buffer);
});

sociviV212Router.get("/media/:assetId/verify", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = verifyBinaryMediaIntegrity(ws, String(req.params.assetId || ""));
  res.status(result.status === "not_found" ? 404 : 200).json(result);
});

sociviV212Router.patch("/media/:assetId", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as { filename?: string; folder?: string; tags?: string[] };
  const updated = updateBinaryMediaMetadata(ws, String(req.params.assetId || ""), body);
  if (!updated) {
    res.status(404).json({ ok: false, error: "Media asset not found." });
    return;
  }
  res.json({ ok: true, asset: updated });
});

sociviV212Router.delete("/media/:assetId", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = deleteBinaryMediaAsset(ws, String(req.params.assetId || ""));
  if (!result.ok) {
    res.status(404).json(result);
    return;
  }
  res.json(result);
});

// ─── MP173: Publishing Engine Status & Platform Limits ──────────────────────
sociviV212Router.get("/publishing/status", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({
    ...(await getPublishingEngineStatus(ws)),
    platformLimits: PLATFORM_PUBLISH_LIMITS,
  });
});

sociviV212Router.post("/publishing/validate", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as {
    contentId?: string;
    platformId?: string;
    caption?: string;
    imageCount?: number;
    videoSizeMb?: number;
    hasMedia?: boolean;
    scheduledAt?: string;
  };
  const check = validatePublishPayloadForPlatform({
    platformId: body.platformId || "",
    caption: body.caption || "",
    imageCount: body.imageCount,
    videoSizeMb: body.videoSizeMb,
    hasMedia: body.hasMedia,
  });
  const idempotencyKey =
    body.contentId && body.platformId && body.scheduledAt
      ? buildPublishIdempotencyKey(ws, body.contentId, body.platformId, body.scheduledAt)
      : null;
  res.json({ ...check, idempotencyKey });
});

// ─── MP174: 8-Platform OAuth Matrix & PKCE/State Verification ───────────────
sociviV212Router.get("/oauth/matrix", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const platforms = await getEightPlatformOAuthMatrix(ws);
  res.json({
    version: V212_VERSION,
    workspaceId: ws,
    states: ["CONNECTED", "EXPIRED", "RECONNECT_REQUIRED", "PERMISSION_REQUIRED", "NOT_CONFIGURED", "ERROR"],
    platforms,
    tokenPolicy: "ZERO_TOKENS_ON_FRONTEND",
  });
});

sociviV212Router.post("/oauth/pkce/init", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as { platformId?: string };
  const platformId = String(body.platformId || "").trim();
  if (!platformId) {
    res.status(400).json({ ok: false, error: "platformId is required." });
    return;
  }
  const pkce = createPkcePair();
  const state = createOAuthStateToken(ws, platformId);
  res.json({
    ok: true,
    platformId,
    state,
    codeChallenge: pkce.codeChallenge,
    codeChallengeMethod: pkce.method,
    // Keep codeVerifier server-side in production; exposed only for client PKCE handshake verification hint
    pkceReady: true,
    expiresInSeconds: 600,
  });
});

sociviV212Router.post("/oauth/state/verify", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as { state?: string; platformId?: string };
  if (!body.state || !body.platformId) {
    res.status(400).json({ ok: false, error: "state and platformId are required." });
    return;
  }
  res.json(verifyOAuthStateToken(body.state, ws, body.platformId));
});

// ─── MP175: Extended 8-Role RBAC & Production Security Guards ───────────────
sociviV212Router.get("/security/guards", (_req, res) => {
  res.json({
    version: V212_VERSION,
    billingEnabled: false,
    ...evaluateProductionSecurityGuards(),
  });
});

sociviV212Router.get("/rbac/matrix", (req, res) => {
  const ctx = getAuthContext(req);
  res.json({
    version: V212_VERSION,
    roles: V212_PRODUCT_ROLES,
    capabilities: V212_ROLE_CAPABILITIES,
    currentRole: ctx ? mapCanonicalToProductRole(ctx.canonicalRole) : null,
  });
});

sociviV212Router.post("/rbac/validate-transition", (req, res) => {
  const ctx = getAuthContext(req);
  if (!ctx) {
    res.status(401).json({ allowed: false, code: "AUTH_REQUIRED", reason: "Authentication required." });
    return;
  }
  const body = (req.body ?? {}) as {
    targetUserId?: string;
    currentTargetRole?: V212ProductRole;
    nextTargetRole?: V212ProductRole;
  };
  if (!body.targetUserId || !body.currentTargetRole || !body.nextTargetRole) {
    res.status(400).json({ allowed: false, code: "INVALID_INPUT", reason: "Missing role transition fields." });
    return;
  }
  const result = validateRoleTransition({
    actorId: ctx.member.id,
    actorRole: mapCanonicalToProductRole(ctx.canonicalRole),
    targetUserId: body.targetUserId,
    currentTargetRole: body.currentTargetRole,
    nextTargetRole: body.nextTargetRole,
  });
  res.status(result.allowed ? 200 : 403).json(result);
});

// ─── MP176: AI Prompt Library ───────────────────────────────────────────────
sociviV212Router.get("/ai/prompts", (_req, res) => {
  res.json({
    version: V212_VERSION,
    prompts: V212_PROMPT_LIBRARY,
    honestyPolicy: "Every AI call explicitly reports engineUsed (gemini vs local_fallback).",
  });
});

// ─── MP177: CRM Lead Scoring & Masked PII Helper ────────────────────────────
sociviV212Router.get("/crm/pipeline", (_req, res) => {
  res.json({ stages: CRM_PIPELINE_STAGES });
});

sociviV212Router.post("/crm/score", (req, res) => {
  const body = (req.body ?? {}) as {
    hasPhone?: boolean;
    hasEmail?: boolean;
    consentGranted?: boolean;
    interactionCount?: number;
    pipelineStage?: string;
    hasFollowUpDate?: boolean;
  };
  res.json(scoreCrmLead(body));
});

sociviV212Router.post("/crm/mask-preview", (req, res) => {
  const body = (req.body ?? {}) as { email?: string; phone?: string; name?: string };
  res.json({
    email: maskPiiField(body.email, "email"),
    phone: maskPiiField(body.phone, "phone"),
    name: maskPiiField(body.name, "name"),
  });
});

// ─── MP178: BI Source Attribution & Data Freshness ──────────────────────────
sociviV212Router.get("/analytics/attribution", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(await buildBiAttributionSummary(ws));
});
