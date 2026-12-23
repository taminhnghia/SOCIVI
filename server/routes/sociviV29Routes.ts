/**
 * SOCIVI V2.9.0-rc.1 — Enterprise Operations & Production Reliability Router.
 * Mounted at `/api/socivi/v29`.
 */
import express from "express";
import { createRateLimiter, resolveVerifiedWorkspace } from "../middleware/workspaceGuard";
import { getAuthContext } from "../middleware/authMiddleware";
import { requireInternalWorkerAuth, type WorkerAuthResult } from "../middleware/workerAuth";
import { defaultV29Store } from "../persistence/v29DurableStore";
import {
  V29_VERSION,
  acquireV29Lease,
  bulkApproveWorkspaceContent,
  cancelV29ContentAndJobs,
  checkV29AccountHealth,
  confirmV29PublishSuccess,
  consumeV29OAuthCallbackState,
  enqueueV29PublishJob,
  generateV29AiContent,
  listV29BrandDna,
  listV29Connections,
  recordV29AttemptFailure,
  registerV29MediaAsset,
  rescheduleV29ContentAndJobs,
  revokeAndDisconnectV29Account,
  rollbackV29SyncBatch,
  rotateWorkspaceCredentialKeys,
  startV29OAuthSession,
  syncV29MasterDataWithRollback,
  upsertV29BrandDna,
  type V29PublishJobRecord,
} from "../services/sociviV29EnterpriseService";
import {
  V29_ENTERPRISE_ROLES,
  V29_WORKFLOW_NODE_CATEGORIES,
  buildRedactedLogEntry,
  buildV29OperationalReport,
  createCorrelationId,
  getV29LivePilots,
  hasV29Permission,
  ingestV29InboxWebhook,
  resumeV29WorkflowAfterApproval,
  startV29WorkflowRun,
  type V29EnterpriseRole,
  type V29WorkflowNodeCategory,
} from "../services/sociviV29WorkflowAndAgencyService";

export const sociviV29Router = express.Router();

const v29Limiter = createRateLimiter({ maxRequests: 240, windowMs: 60_000, prefix: "socivi_v29" });
sociviV29Router.use(v29Limiter);

// Correlation ID & redacted structured request tagging (MP115)
sociviV29Router.use((req, res, next) => {
  const corrId = createCorrelationId(typeof req.headers["x-correlation-id"] === "string" ? req.headers["x-correlation-id"] : undefined);
  res.setHeader("x-correlation-id", corrId);
  (req as express.Request & { correlationId?: string }).correlationId = corrId;
  next();
});

function resolveWs(req: express.Request, res: express.Response): string | null {
  return resolveVerifiedWorkspace(req, res);
}

/**
 * MP116: Always derive actor identity from verified server-side session,
 * NEVER from client-supplied `body.actor` or `body.approver`.
 */
function resolveVerifiedActor(req: express.Request): string {
  const ctx = getAuthContext(req);
  return ctx ? ctx.member.email : "preview-demo-operator";
}

// ─── MP115: Production Health Endpoint ──────────────────────────────────────
sociviV29Router.get("/health", (req, res) => {
  const corrId = (req as express.Request & { correlationId?: string }).correlationId || createCorrelationId();
  const dbHealth = defaultV29Store.getHealth();
  res.json({
    ok: true,
    version: V29_VERSION,
    correlationId: corrId,
    billingEnabled: false,
    runtime: process.env.VERCEL ? "vercel-serverless" : "node-express",
    nodeVersion: process.version,
    persistence: dbHealth,
    geminiModel: process.env.GEMINI_MODEL || "gemini-helium",
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"),
    redactedSampleLog: buildRedactedLogEntry({
      correlationId: corrId,
      level: "info",
      module: "health",
      event: "health_checked",
      meta: { backend: dbHealth.backend, apiKey: process.env.GEMINI_API_KEY ? "present" : "" },
    }),
  });
});

// ─── MP101: Persistence Backup & Migration ──────────────────────────────────
sociviV29Router.get("/persistence/migration-plan", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const fromVersion = Number(req.query.fromVersion ?? 3);
  res.json({
    workspaceId: ws,
    health: defaultV29Store.getHealth(),
    plan: defaultV29Store.planMigration(Number.isFinite(fromVersion) ? fromVersion : 3),
  });
});

sociviV29Router.post("/persistence/backup", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bundle = await defaultV29Store.createBackup(ws, true);
  res.json({ ok: true, backup: bundle });
});

// ─── MP103: Live OAuth & Provider Connection Center ─────────────────────────
sociviV29Router.get("/connections", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(await listV29Connections(ws));
});

sociviV29Router.post("/connections/oauth/start", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = await startV29OAuthSession({
    workspaceId: ws,
    providerId: typeof body.providerId === "string" ? body.providerId : "",
    redirectUri: typeof body.redirectUri === "string" ? body.redirectUri : "",
  });
  res.status(result.ok ? 200 : 400).json(result);
});

sociviV29Router.post("/connections/oauth/callback-verify", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = await consumeV29OAuthCallbackState({
    workspaceId: ws,
    state: typeof body.state === "string" ? body.state : "",
  });
  res.status(result.ok ? 200 : 400).json(result);
});

sociviV29Router.post("/connections/rotate-keys", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(await rotateWorkspaceCredentialKeys(ws));
});

sociviV29Router.post("/connections/:accountId/health", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = await checkV29AccountHealth(ws, String(req.params.accountId || ""));
  res.status(result.ok ? 200 : 404).json(result);
});

sociviV29Router.delete("/connections/:accountId", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = await revokeAndDisconnectV29Account(ws, String(req.params.accountId || ""));
  res.status(result.ok ? 200 : 404).json(result);
});

// ─── MP102: Distributed Publishing Engine ───────────────────────────────────
sociviV29Router.get("/queue", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const jobs = await defaultV29Store.list<V29PublishJobRecord>(ws, "publishingJobs");
  res.json({ workspaceId: ws, jobs: jobs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) });
});

sociviV29Router.post("/queue/schedule", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  // MP116: Never trust client-supplied requireApproved / requireVerifiedAccount flags.
  // Approval and verified-account checks are ALWAYS enforced server-side.
  const result = await enqueueV29PublishJob({
    workspaceId: ws,
    contentId: typeof body.contentId === "string" ? body.contentId : "",
    accountId: typeof body.accountId === "string" ? body.accountId : "",
    providerId: typeof body.providerId === "string" ? body.providerId : "facebook_pages",
    scheduledAt: typeof body.scheduledAt === "string" ? body.scheduledAt : "",
    timezone: typeof body.timezone === "string" ? body.timezone : undefined,
    firstComment: typeof body.firstComment === "string" ? body.firstComment : undefined,
    utmUrl: typeof body.utmUrl === "string" ? body.utmUrl : null,
    requireApproved: true,
    requireVerifiedAccount: true,
  });
  res.status(result.ok ? 201 : 400).json(result);
});

sociviV29Router.post("/queue/:jobId/lease", requireInternalWorkerAuth({ requireReplayHeaders: true }), async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const worker = (req as express.Request & { workerAuth?: WorkerAuthResult }).workerAuth!;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = await acquireV29Lease(
    ws,
    String(req.params.jobId || ""),
    worker.workerPrincipal,
    Math.min(Math.max(Number(body.leaseMs ?? 60_000), 5_000), 300_000),
  );
  res.status(result.ok ? 200 : 409).json(result);
});

sociviV29Router.post("/queue/:jobId/fail", requireInternalWorkerAuth({ requireReplayHeaders: true }), async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const worker = (req as express.Request & { workerAuth?: WorkerAuthResult }).workerAuth!;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = await recordV29AttemptFailure({
    workspaceId: ws,
    jobId: String(req.params.jobId || ""),
    workerId: worker.workerPrincipal,
    fencingToken: Number(body.fencingToken ?? -1),
    errorMessage: String(body.errorMessage || "Unknown error"),
    uncertainOutcome: Boolean(body.uncertainOutcome),
    rateLimitResetSeconds: body.rateLimitResetSeconds ? Number(body.rateLimitResetSeconds) : undefined,
  });
  res.status(result.ok ? 200 : 409).json(result);
});

sociviV29Router.post("/queue/:jobId/confirm", requireInternalWorkerAuth({ requireReplayHeaders: true }), async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const worker = (req as express.Request & { workerAuth?: WorkerAuthResult }).workerAuth!;
  const body = (req.body ?? {}) as Record<string, unknown>;
  // MP116: Forged client claims are rejected. Only authenticated internal workers
  // can confirm publishing with a real external post ID and active fencing token.
  if (body.verifiedByProvider === true || body.authorizedReconciler === true) {
    await defaultV29Store.put(ws, "auditEvents", {
      id: `aud_sec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      workspaceId: ws,
      action: "security.forged_claim_ignored",
      targetId: String(req.params.jobId || ""),
      detail: `Client-supplied verification flags ignored; derived from worker principal ${worker.workerPrincipal}.`,
    });
  }
  const result = await confirmV29PublishSuccess({
    workspaceId: ws,
    jobId: String(req.params.jobId || ""),
    externalPostId: String(body.externalPostId || ""),
    verifiedByProvider: worker.authSource === "worker_secret",
    authorizedReconciler: false,
    workerId: worker.workerPrincipal,
    fencingToken: body.fencingToken !== undefined ? Number(body.fencingToken) : undefined,
  });
  res.status(result.ok ? 200 : 400).json(result);
});

sociviV29Router.patch("/content/:contentId/reschedule", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = await rescheduleV29ContentAndJobs({
    workspaceId: ws,
    contentId: String(req.params.contentId || ""),
    scheduledAt: String(body.scheduledAt || ""),
    timezone: typeof body.timezone === "string" ? body.timezone : undefined,
  });
  res.status(result.ok ? 200 : result.notFound ? 404 : 400).json(result);
});

sociviV29Router.delete("/content/:contentId/schedule", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = await cancelV29ContentAndJobs(ws, String(req.params.contentId || ""));
  res.status(result.ok ? 200 : result.notFound ? 404 : 400).json(result);
});

// ─── MP104: Smart Media Cloud Storage ───────────────────────────────────────
sociviV29Router.post("/media/register", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = await registerV29MediaAsset({
    workspaceId: ws,
    brandId: String(body.brandId || "default"),
    folder: typeof body.folder === "string" ? body.folder : undefined,
    filename: String(body.filename || ""),
    declaredMime: String(body.declaredMime || ""),
    base64Data: String(body.base64Data || ""),
    videoDurationSec: body.videoDurationSec !== undefined ? Number(body.videoDurationSec) : null,
  });
  res.status(result.ok ? 201 : 400).json(result);
});

// ─── MP105: Studio 4.0 Bulk Approve ─────────────────────────────────────────
sociviV29Router.post("/studio/bulk-approve", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const ids = Array.isArray(body.contentIds) ? body.contentIds.map(String) : [];
  res.json(bulkApproveWorkspaceContent(ws, ids, resolveVerifiedActor(req)));
});

// ─── MP106: AI Content Factory 4.0 ──────────────────────────────────────────
sociviV29Router.post("/ai-factory/generate", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = await generateV29AiContent(ws, {
    topic: String(body.topic || "Brand update"),
    brandId: typeof body.brandId === "string" ? body.brandId : undefined,
    mode:
      body.mode === "caption" ||
      body.mode === "image_prompt" ||
      body.mode === "video_script" ||
      body.mode === "calendar" ||
      body.mode === "campaign" ||
      body.mode === "repurpose" ||
      body.mode === "hashtags"
        ? body.mode
        : "caption",
    requireLiveAi: Boolean(body.requireLiveAi),
  });
  res.status(result.ok ? 200 : 503).json(result);
});

// ─── MP107: Brand DNA ───────────────────────────────────────────────────────
sociviV29Router.get("/brand-dna", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ workspaceId: ws, profiles: await listV29BrandDna(ws) });
});

sociviV29Router.post("/brand-dna", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (typeof body.brandId !== "string" || !body.brandId.trim() || typeof body.name !== "string" || !body.name.trim()) {
    res.status(400).json({ error: "brandId and name are required." });
    return;
  }
  const saved = await upsertV29BrandDna(ws, {
    brandId: body.brandId.trim(),
    name: body.name.trim(),
    tagline: String(body.tagline || ""),
    logoAssetId: typeof body.logoAssetId === "string" ? body.logoAssetId : null,
    colors: Array.isArray(body.colors) ? body.colors.map(String) : ["#101C35", "#2DD4BF", "#6366F1"],
    toneOfVoice: String(body.toneOfVoice || ""),
    targetAudiences: Array.isArray(body.targetAudiences) ? body.targetAudiences.map(String) : [],
    productsServices: Array.isArray(body.productsServices) ? body.productsServices.map(String) : [],
    contentPillars: Array.isArray(body.contentPillars) ? body.contentPillars.map(String) : [],
    approvedHashtags: Array.isArray(body.approvedHashtags) ? body.approvedHashtags.map(String) : [],
    prohibitedClaims: Array.isArray(body.prohibitedClaims) ? body.prohibitedClaims.map(String) : [],
    languagePreferences: Array.isArray(body.languagePreferences) ? body.languagePreferences.map(String) : ["vi", "en"],
    postingGuidelines: Array.isArray(body.postingGuidelines) ? body.postingGuidelines.map(String) : [],
    approvalRequired: body.approvalRequired !== false,
  });
  res.status(201).json({ ok: true, profile: saved });
});

// ─── MP108: Master Data Sync & Rollback ─────────────────────────────────────
sociviV29Router.post("/sync", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const rows = Array.isArray(body.rows) ? (body.rows as Array<Record<string, unknown>>) : [];
  res.json(
    await syncV29MasterDataWithRollback({
      workspaceId: ws,
      brandId: typeof body.brandId === "string" ? body.brandId : undefined,
      rows,
      dryRun: body.dryRun !== false,
    }),
  );
});

sociviV29Router.post("/sync/:batchId/rollback", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = await rollbackV29SyncBatch(ws, String(req.params.batchId || ""));
  res.status(result.ok ? 200 : 404).json(result);
});

// ─── MP109: Durable Workflow Engine 4.0 ─────────────────────────────────────
sociviV29Router.get("/workflows/meta", (_req, res) => {
  res.json({ nodeCategories: V29_WORKFLOW_NODE_CATEGORIES });
});

sociviV29Router.get("/workflows/runs", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const runs = await defaultV29Store.list(ws, "workflowRuns");
  res.json({ workspaceId: ws, runs });
});

sociviV29Router.post("/workflows/runs", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const allowedCategories = new Set<string>(V29_WORKFLOW_NODE_CATEGORIES);
  const defaultNodes: V29WorkflowNodeCategory[] = ["TRIGGER", "AI_GENERATE", "APPROVAL", "PUBLISH"];
  const nodes: V29WorkflowNodeCategory[] = Array.isArray(body.nodes)
    ? body.nodes.filter((n): n is V29WorkflowNodeCategory => typeof n === "string" && allowedCategories.has(n))
    : defaultNodes;
  const result = await startV29WorkflowRun({
    workspaceId: ws,
    workflowName: String(body.workflowName || "Pilot Automation"),
    workflowVersion: Number(body.workflowVersion ?? 1),
    nodes: nodes.length > 0 ? nodes : defaultNodes,
    dryRun: body.dryRun !== false,
  });
  res.status(result.ok ? 201 : 400).json(result);
});

sociviV29Router.post("/workflows/runs/:runId/approve-resume", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = await resumeV29WorkflowAfterApproval(
    ws,
    String(req.params.runId || ""),
    resolveVerifiedActor(req),
  );
  res.status(result.ok ? 200 : 400).json(result);
});

// ─── MP110: Unified Social Inbox ────────────────────────────────────────────
sociviV29Router.get("/inbox", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ workspaceId: ws, threads: await defaultV29Store.list(ws, "inboxThreads") });
});

sociviV29Router.post("/inbox/webhook", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = await ingestV29InboxWebhook({
    workspaceId: ws,
    rawBody: JSON.stringify(body),
    signatureHeader: typeof req.headers["x-socivi-signature"] === "string" ? req.headers["x-socivi-signature"] : undefined,
    eventId: String(body.eventId || ""),
    providerId: String(body.providerId || "facebook_pages"),
    kind:
      body.kind === "comment" || body.kind === "mention" || body.kind === "message" || body.kind === "reply"
        ? body.kind
        : "comment",
    authorName: String(body.authorName || "Guest"),
    text: String(body.text || ""),
  });
  res.status(result.ok ? 200 : 401).json(result);
});

// ─── MP111: Analytics & Management Reporting ────────────────────────────────
sociviV29Router.get("/reports/operations", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(await buildV29OperationalReport(ws));
});

// ─── MP112: Agency & Enterprise RBAC ────────────────────────────────────────
sociviV29Router.get("/agency/rbac", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const roleParam = typeof req.query.role === "string" ? (req.query.role as V29EnterpriseRole) : undefined;
  res.json({
    workspaceId: ws,
    billingEnabled: false,
    roles: V29_ENTERPRISE_ROLES,
    checkedRole: roleParam ?? null,
    canApprove: roleParam ? hasV29Permission(roleParam, "content.approve") : null,
    canPublish: roleParam ? hasV29Permission(roleParam, "publish.execute") : null,
  });
});

// ─── MP114: ROAR Coffee & NEXO Live Pilot ───────────────────────────────────
sociviV29Router.get("/pilots", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ callerWorkspaceId: ws, ...getV29LivePilots() });
});
