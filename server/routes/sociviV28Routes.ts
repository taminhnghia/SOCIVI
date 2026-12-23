/**
 * SOCIVI V2.8.0-rc.1 — Intelligent Operations & Live Integration API Router.
 * Mounted at `/api/socivi/v28`.
 */
import express from "express";
import { createRateLimiter, resolveVerifiedWorkspace } from "../middleware/workspaceGuard";
import {
  cancelDurableContentSchedule,
  createOAuthAuthorizationSession,
  createStudio30Post,
  disconnectSocialAccount,
  duplicateStudio30Post,
  enqueueDurablePublishJob,
  listPublishQueueJobs,
  listWorkspaceSocialAccounts,
  rescheduleDurableContent,
} from "../services/sociviV28OAuthAndPublishService";
import {
  createInboxThreadDraftReply,
  executeWorkflowDryRun,
  generateIntelligentAiDraft,
  getEcosystemPilotsV28,
  getHonestAnalyticsSummary,
  getSmartCalendar30,
  listBrandDna,
  listInboxThreads,
  rollbackContentMasterBatch,
  syncContentMasterBatch,
  upsertBrandDna,
  verifyAndRegisterMediaBase64,
} from "../services/sociviV28OperationsService";

export const sociviV28Router = express.Router();

const v28Limiter = createRateLimiter({ maxRequests: 240, windowMs: 60_000, prefix: "socivi_v28" });
sociviV28Router.use(v28Limiter);

function resolveWs(req: express.Request, res: express.Response): string | null {
  return resolveVerifiedWorkspace(req, res);
}

// ─── MP87: Real Social Connection Center ────────────────────────────────────
sociviV28Router.get("/connections", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(listWorkspaceSocialAccounts(ws));
});

sociviV28Router.post("/connections/oauth/start", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = createOAuthAuthorizationSession({
    workspaceId: ws,
    providerId: typeof body.providerId === "string" ? body.providerId : "",
    redirectUri: typeof body.redirectUri === "string" ? body.redirectUri : "",
  });
  res.status(result.ok ? 200 : 400).json(result);
});

sociviV28Router.delete("/connections/:accountId", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = disconnectSocialAccount(ws, String(req.params.accountId || ""));
  res.status(result.ok ? 200 : 404).json(result);
});

// ─── MP88: Unified Durable Publishing Queue ─────────────────────────────────
sociviV28Router.get("/queue", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ workspaceId: ws, jobs: listPublishQueueJobs(ws) });
});

sociviV28Router.post("/queue/schedule", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = enqueueDurablePublishJob({
    workspaceId: ws,
    contentId: typeof body.contentId === "string" ? body.contentId : "",
    accountId: typeof body.accountId === "string" ? body.accountId : "",
    providerId: typeof body.providerId === "string" ? body.providerId : "facebook_pages",
    scheduledAt: typeof body.scheduledAt === "string" ? body.scheduledAt : "",
    timezone: typeof body.timezone === "string" ? body.timezone : undefined,
    idempotencyKey: typeof body.idempotencyKey === "string" ? body.idempotencyKey : undefined,
    firstComment: typeof body.firstComment === "string" ? body.firstComment : undefined,
    utmUrl: typeof body.utmUrl === "string" ? body.utmUrl : null,
  });
  res.status(result.ok ? 201 : 400).json(result);
});

// ─── MP89: Universal Publishing Studio 3.0 ──────────────────────────────────
sociviV28Router.post("/studio/posts", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = createStudio30Post({
    workspaceId: ws,
    brandId: typeof body.brandId === "string" ? body.brandId : undefined,
    brandPrefix: typeof body.brandPrefix === "string" ? body.brandPrefix : undefined,
    title: typeof body.title === "string" ? body.title : "",
    captionVi: typeof body.captionVi === "string" ? body.captionVi : "",
    captionEn: typeof body.captionEn === "string" ? body.captionEn : undefined,
    variants: typeof body.variants === "object" && body.variants ? (body.variants as Record<string, string>) : undefined,
    targetChannels: Array.isArray(body.targetChannels) ? body.targetChannels.map(String) : [],
    mediaFilenames: Array.isArray(body.mediaFilenames) ? body.mediaFilenames.map(String) : [],
    hashtags: Array.isArray(body.hashtags) ? body.hashtags.map(String) : [],
    firstComment: typeof body.firstComment === "string" ? body.firstComment : undefined,
    utmUrl: typeof body.utmUrl === "string" ? body.utmUrl : null,
    scheduledAt: typeof body.scheduledAt === "string" ? body.scheduledAt : null,
    timezone: typeof body.timezone === "string" ? body.timezone : undefined,
  });
  res.status(result.ok ? 201 : 400).json(result);
});

sociviV28Router.post("/studio/posts/:contentId/duplicate", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const copy = duplicateStudio30Post(ws, String(req.params.contentId || ""));
  if (!copy) {
    res.status(404).json({ error: "Content item not found." });
    return;
  }
  res.status(201).json({ ok: true, ...copy });
});

// ─── MP90: Content Master Sync 2.0 ──────────────────────────────────────────
sociviV28Router.post("/content-master/sync", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const rows = Array.isArray(body.rows) ? (body.rows as Array<Record<string, unknown>>) : [];
  res.json(
    syncContentMasterBatch({
      workspaceId: ws,
      brandId: typeof body.brandId === "string" ? body.brandId : undefined,
      rows,
      columnMap: typeof body.columnMap === "object" && body.columnMap ? (body.columnMap as Record<string, string>) : undefined,
      conflictMode:
        body.conflictMode === "skip_existing" || body.conflictMode === "update_drafts"
          ? body.conflictMode
          : "protect_approved",
      dryRun: body.dryRun !== false,
      page: body.page ? Number(body.page) : 1,
      pageSize: body.pageSize ? Number(body.pageSize) : 50,
    }),
  );
});

sociviV28Router.post("/content-master/rollback/:batchId", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = rollbackContentMasterBatch(ws, String(req.params.batchId || ""));
  res.status(result.ok ? 200 : 404).json(result);
});

// ─── MP91: Smart Media Asset Manager ────────────────────────────────────────
sociviV28Router.post("/media/verify", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = verifyAndRegisterMediaBase64({
    workspaceId: ws,
    brandId: typeof body.brandId === "string" ? body.brandId : undefined,
    campaignFolder: typeof body.campaignFolder === "string" ? body.campaignFolder : undefined,
    filename: typeof body.filename === "string" ? body.filename : "",
    declaredMime: typeof body.declaredMime === "string" ? body.declaredMime : "",
    base64Data: typeof body.base64Data === "string" ? body.base64Data : "",
    tags: Array.isArray(body.tags) ? body.tags.map(String) : undefined,
    license: typeof body.license === "string" ? body.license : undefined,
  });
  res.status(result.ok ? 200 : 400).json(result);
});

// ─── MP92: Intelligent AI Content Factory (Server-Side Gemini API) ──────────
sociviV28Router.post("/ai-factory/generate", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = await generateIntelligentAiDraft(ws, {
    topic: typeof body.topic === "string" ? body.topic : "Brand Story",
    brandId: typeof body.brandId === "string" ? body.brandId : undefined,
    channels: Array.isArray(body.channels) ? body.channels.map(String) : undefined,
    requireLiveAi: Boolean(body.requireLiveAi),
  });
  res.status(result.ok ? 200 : 503).json(result);
});

// ─── MP93: Brand DNA & Knowledge Center ─────────────────────────────────────
sociviV28Router.get("/brand-dna", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ workspaceId: ws, profiles: listBrandDna(ws) });
});

sociviV28Router.post("/brand-dna", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (typeof body.brandId !== "string" || !body.brandId.trim() || typeof body.name !== "string" || !body.name.trim()) {
    res.status(400).json({ error: "brandId and name are required." });
    return;
  }
  const saved = upsertBrandDna({
    workspaceId: ws,
    brandId: body.brandId.trim(),
    name: body.name.trim(),
    positioning: String(body.positioning || ""),
    tagline: String(body.tagline || ""),
    palette: Array.isArray(body.palette) ? body.palette.map(String) : ["#101C35", "#2DD4BF", "#6366F1"],
    typography: String(body.typography || "Plus Jakarta Sans"),
    toneOfVoice: String(body.toneOfVoice || ""),
    audiences: Array.isArray(body.audiences) ? body.audiences.map(String) : [],
    pillars: Array.isArray(body.pillars) ? body.pillars.map(String) : [],
    approvedHashtags: Array.isArray(body.approvedHashtags) ? body.approvedHashtags.map(String) : [],
    prohibitedClaims: Array.isArray(body.prohibitedClaims) ? body.prohibitedClaims.map(String) : [],
    publishingRules: Array.isArray(body.publishingRules) ? body.publishingRules.map(String) : [],
  });
  res.status(201).json({ ok: true, profile: saved });
});

// ─── MP94: Smart Calendar 3.0 ───────────────────────────────────────────────
sociviV28Router.get("/calendar", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(
    getSmartCalendar30(ws, {
      timezone: typeof req.query.timezone === "string" ? req.query.timezone : undefined,
      brandId: typeof req.query.brandId === "string" && req.query.brandId ? req.query.brandId : undefined,
      campaign: typeof req.query.campaign === "string" && req.query.campaign ? req.query.campaign : undefined,
      accountId: typeof req.query.accountId === "string" && req.query.accountId ? req.query.accountId : undefined,
      status: typeof req.query.status === "string" && req.query.status ? req.query.status : undefined,
      approvalStatus: typeof req.query.approvalStatus === "string" && req.query.approvalStatus ? req.query.approvalStatus : undefined,
      days: req.query.days ? Number(req.query.days) : undefined,
    }),
  );
});

sociviV28Router.patch("/calendar/:contentId/reschedule", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = rescheduleDurableContent({
    workspaceId: ws,
    contentId: String(req.params.contentId || ""),
    scheduledAt: typeof body.scheduledAt === "string" ? body.scheduledAt : "",
    timezone: typeof body.timezone === "string" ? body.timezone : undefined,
  });
  res.status(result.ok ? 200 : result.notFound ? 404 : 400).json(result);
});

sociviV28Router.delete("/calendar/:contentId/schedule", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = cancelDurableContentSchedule(ws, String(req.params.contentId || ""));
  res.status(result.ok ? 200 : result.notFound ? 404 : 400).json(result);
});

// ─── MP95: Workflow Studio 3.0 Dry-Run Runner ───────────────────────────────
sociviV28Router.post("/workflows/dry-run", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const mode =
    body.mode === "simple" || body.mode === "template" || body.mode === "advanced"
      ? body.mode
      : "simple";
  res.json(
    executeWorkflowDryRun({
      workspaceId: ws,
      workflowName: typeof body.workflowName === "string" ? body.workflowName : "Untitled Workflow",
      mode,
      nodes: Array.isArray(body.nodes) ? body.nodes.map(String) : ["Trigger", "Approval", "Publish"],
      dryRun: body.dryRun !== false,
    }),
  );
});

// ─── MP96: Intelligent Analytics Center ─────────────────────────────────────
sociviV28Router.get("/analytics", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(getHonestAnalyticsSummary(ws));
});

// ─── MP97: Unified Engagement Inbox ─────────────────────────────────────────
sociviV28Router.get("/inbox", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ workspaceId: ws, threads: listInboxThreads(ws) });
});

sociviV28Router.post("/inbox/draft-reply", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = createInboxThreadDraftReply({
    workspaceId: ws,
    providerId: typeof body.providerId === "string" ? body.providerId : "facebook_pages",
    kind:
      body.kind === "comment" || body.kind === "reply" || body.kind === "mention" || body.kind === "message"
        ? body.kind
        : "comment",
    authorName: typeof body.authorName === "string" ? body.authorName : "Guest",
    text: typeof body.text === "string" ? body.text : "",
    assignee: typeof body.assignee === "string" ? body.assignee : null,
  });
  res.status(201).json(result);
});

// ─── MP98: ROAR & 14-Brand NEXO Pilots ──────────────────────────────────────
sociviV28Router.get("/pilots", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ callerWorkspaceId: ws, billingEnabled: false, ...getEcosystemPilotsV28() });
});
