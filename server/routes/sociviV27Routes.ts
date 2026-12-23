/**
 * SOCIVI V2.7.0-rc.1 — Live Operations & Product Experience API Router.
 * Mounted at `/api/socivi/v27`.
 */
import express from "express";
import { createRateLimiter, resolveVerifiedWorkspace } from "../middleware/workspaceGuard";
import {
  buildAiContentFactoryDraft,
  cancelScheduledContentItem,
  duplicateStudioPost,
  getCiCdAlignmentStatus,
  getEcosystemPilotsV27,
  getFirebaseReadiness,
  getSmartCalendarSnapshot,
  getSocialProviderStatusMatrix,
  getVercelDeploymentReadiness,
  getWorkflowStudio20Meta,
  previewContentMasterSync,
  rescheduleContentItem,
  saveStudioDraft,
  validateMediaUploadSpec,
} from "../services/sociviV27Service";

export const sociviV27Router = express.Router();

const v27RateLimiter = createRateLimiter({ maxRequests: 240, windowMs: 60_000, prefix: "socivi_v27" });
sociviV27Router.use(v27RateLimiter);

function resolveWs(req: express.Request, res: express.Response): string | null {
  return resolveVerifiedWorkspace(req, res);
}

// MP71 / MP72 / MP73: Infrastructure Readiness
sociviV27Router.get("/readiness", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({
    workspaceId: ws,
    billingEnabled: false,
    ci: getCiCdAlignmentStatus(),
    vercel: getVercelDeploymentReadiness(),
    firebase: getFirebaseReadiness(ws),
  });
});

// MP74: 6-State Social Provider Matrix
sociviV27Router.get("/connections/matrix", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ workspaceId: ws, ...getSocialProviderStatusMatrix() });
});

// MP76: Media Upload Validation
sociviV27Router.post("/media/validate", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  res.json(
    validateMediaUploadSpec({
      workspaceId: ws,
      filename: typeof body.filename === "string" ? body.filename : "",
      mimeType: typeof body.mimeType === "string" ? body.mimeType : "",
      sizeBytes: Number(body.sizeBytes ?? 0),
      aspectRatio: typeof body.aspectRatio === "string" ? body.aspectRatio : undefined,
    }),
  );
});

// MP77: Content Master Sync Dry-Run Preview
sociviV27Router.post("/content-master/preview", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as { rows?: Array<Record<string, unknown>> };
  const rows = Array.isArray(body.rows) ? body.rows : [];
  res.json(previewContentMasterSync(ws, rows));
});

// MP78: Universal Publishing Studio Draft & Duplicate
sociviV27Router.post("/studio/draft", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (typeof body.title !== "string" || !body.title.trim()) {
    res.status(400).json({ error: "title is required." });
    return;
  }
  const item = saveStudioDraft({
    workspaceId: ws,
    brandId: typeof body.brandId === "string" ? body.brandId : undefined,
    contentCode: typeof body.contentCode === "string" ? body.contentCode : undefined,
    title: body.title,
    captionVi: typeof body.captionVi === "string" ? body.captionVi : "",
    captionEn: typeof body.captionEn === "string" ? body.captionEn : undefined,
    hashtags: Array.isArray(body.hashtags) ? body.hashtags.map(String) : undefined,
    mediaFilenames: Array.isArray(body.mediaFilenames) ? body.mediaFilenames.map(String) : undefined,
    targetChannels: Array.isArray(body.targetChannels) ? body.targetChannels.map(String) : ["facebook_pages"],
    scheduledAt: typeof body.scheduledAt === "string" ? body.scheduledAt : undefined,
    firstComment: typeof body.firstComment === "string" ? body.firstComment : undefined,
  });
  res.status(201).json({ ok: true, item });
});

sociviV27Router.post("/studio/duplicate/:contentId", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const copy = duplicateStudioPost(ws, String(req.params.contentId || ""));
  if (!copy) {
    res.status(404).json({ error: "Content item not found." });
    return;
  }
  res.status(201).json({ ok: true, item: copy });
});

// MP79: Smart Content Calendar & Reschedule / Cancel
sociviV27Router.get("/calendar", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(
    getSmartCalendarSnapshot(ws, {
      brandId: typeof req.query.brandId === "string" && req.query.brandId ? req.query.brandId : undefined,
      channel: typeof req.query.channel === "string" && req.query.channel ? req.query.channel : undefined,
      status: typeof req.query.status === "string" && req.query.status ? req.query.status : undefined,
      timezone: typeof req.query.timezone === "string" ? req.query.timezone : undefined,
      days: req.query.days ? Number(req.query.days) : undefined,
    }),
  );
});

sociviV27Router.patch("/calendar/:contentId/reschedule", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = rescheduleContentItem({
    workspaceId: ws,
    contentId: String(req.params.contentId || ""),
    scheduledAt: typeof body.scheduledAt === "string" ? body.scheduledAt : "",
    timezone: typeof body.timezone === "string" ? body.timezone : undefined,
  });
  if (!result.ok) {
    res.status(result.notFound ? 404 : 400).json(result);
    return;
  }
  res.json(result);
});

sociviV27Router.delete("/calendar/:contentId/schedule", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = cancelScheduledContentItem({
    workspaceId: ws,
    contentId: String(req.params.contentId || ""),
  });
  if (!result.ok) {
    res.status(404).json(result);
    return;
  }
  res.json(result);
});

// MP80: Workflow Studio 2.0 Metadata
sociviV27Router.get("/workflows/meta", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ workspaceId: ws, ...getWorkflowStudio20Meta() });
});

// MP81: AI Content Factory
sociviV27Router.post("/ai-factory/draft", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  res.json(
    buildAiContentFactoryDraft(ws, {
      topic: typeof body.topic === "string" ? body.topic : "Brand Story",
      brandId: typeof body.brandId === "string" ? body.brandId : undefined,
      channels: Array.isArray(body.channels) ? body.channels.map(String) : undefined,
    }),
  );
});

// MP82 & MP83: ROAR Coffee & 14-Brand NEXO Ecosystem Live Pilot Readiness
sociviV27Router.get("/pilots", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ callerWorkspaceId: ws, ...getEcosystemPilotsV27() });
});
