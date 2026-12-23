/**
 * SOCIVI V2.6.0-rc.1 — Operational Readiness & Ecosystem Pilot API Router.
 * Mounted at `/api/socivi/v26`.
 *
 * Security & Honesty Rules:
 * - Rate-limited (240 req/min) and protected by resolveVerifiedWorkspace on every route.
 * - Cross-workspace brand lookups return 403.
 * - Never returns secret env var values, fake connections, or fabricated metrics.
 * - billingEnabled strictly remains false.
 */
import express from "express";
import { createRateLimiter, resolveVerifiedWorkspace } from "../middleware/workspaceGuard";
import {
  buildAiOperationsPlan,
  buildOperationsControlHealth,
  buildPersistenceAudit,
  getBrandImportTemplates,
  getMediaStorageDiagnostics,
  getMultiBrandHierarchy,
  getNexoEcosystemPilotSummary,
  getRoarOperationalPilotSummary,
  getSchedulerDiagnostics,
  getSocialConnectionDiagnostics,
  validateUniversalComposerPayload,
  verifyBrandBelongsToWorkspace,
} from "../services/sociviV26Service";

export const sociviV26Router = express.Router();

const v26RateLimiter = createRateLimiter({ maxRequests: 240, windowMs: 60_000, prefix: "socivi_v26" });
sociviV26Router.use(v26RateLimiter);

function resolveWs(req: express.Request, res: express.Response): string | null {
  return resolveVerifiedWorkspace(req, res);
}

// MP69: Operations Control Center (10 real diagnostics)
sociviV26Router.get("/operations/health", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const tz = typeof req.query.timezone === "string" ? req.query.timezone : undefined;
  res.json(buildOperationsControlHealth(ws, tz));
});

// MP57: Persistence Audit & LIVE Durability Gate
sociviV26Router.get("/persistence-audit", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(buildPersistenceAudit(ws));
});

// MP58: Multi-Brand Hierarchy & Cross-Workspace Brand Guard
sociviV26Router.get("/orgs-workspaces", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(getMultiBrandHierarchy(ws));
});

sociviV26Router.get("/brand-switch/:brandId", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const brandId = String(req.params.brandId || "").trim();
  if (!brandId || !verifyBrandBelongsToWorkspace(ws, brandId)) {
    res.status(403).json({
      ok: false,
      code: "CROSS_WORKSPACE_BRAND_DENIED",
      error: "Brand does not belong to the verified workspace.",
    });
    return;
  }
  res.json({ ok: true, workspaceId: ws, brandId });
});

// MP59: Unified Social Connection Diagnostics
sociviV26Router.get("/connections/diagnostics", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ workspaceId: ws, ...getSocialConnectionDiagnostics() });
});

// MP60: Scheduler Reliability Diagnostics
sociviV26Router.get("/scheduler/diagnostics", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const tz = typeof req.query.timezone === "string" ? req.query.timezone : undefined;
  res.json(getSchedulerDiagnostics(ws, tz));
});

// MP61: Brand-Specific Content Master Import Templates
sociviV26Router.get("/import/templates", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ workspaceId: ws, templates: getBrandImportTemplates() });
});

// MP62: Universal Content Composer Validation
sociviV26Router.post("/composer/validate", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = validateUniversalComposerPayload({
    workspaceId: ws,
    brandId: typeof body.brandId === "string" ? body.brandId : undefined,
    contentCode: typeof body.contentCode === "string" ? body.contentCode : undefined,
    title: typeof body.title === "string" ? body.title : "",
    captionVi: typeof body.captionVi === "string" ? body.captionVi : "",
    captionEn: typeof body.captionEn === "string" ? body.captionEn : undefined,
    hashtags: Array.isArray(body.hashtags) ? body.hashtags.map(String) : undefined,
    mediaFilenames: Array.isArray(body.mediaFilenames) ? body.mediaFilenames.map(String) : undefined,
    channels: Array.isArray(body.channels) ? body.channels.map(String) : [],
    scheduledAt: typeof body.scheduledAt === "string" ? body.scheduledAt : undefined,
    timezone: typeof body.timezone === "string" ? body.timezone : undefined,
    channelVariants:
      body.channelVariants && typeof body.channelVariants === "object"
        ? (body.channelVariants as Record<string, string>)
        : undefined,
  });
  res.json(result);
});

// MP63: Media Storage Infrastructure Diagnostics
sociviV26Router.get("/media/diagnostics", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(getMediaStorageDiagnostics(ws));
});

// MP65: Contextual AI Operations Assistant
sociviV26Router.post("/assistant/ops-plan", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const prompt = typeof body.prompt === "string" ? body.prompt : "";
  res.json(buildAiOperationsPlan(ws, prompt));
});

// MP66: ROAR Coffee Operational Pilot
sociviV26Router.get("/pilots/roar", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ callerWorkspaceId: ws, ...getRoarOperationalPilotSummary() });
});

// MP67: NEXO Ecosystem Pilot
sociviV26Router.get("/pilots/nexo", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ callerWorkspaceId: ws, ...getNexoEcosystemPilotSummary() });
});
