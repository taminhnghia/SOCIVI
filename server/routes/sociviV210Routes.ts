/**
 * SOCIVI V2.10.0-rc.1 — Internal Live Pilot & Real Social Operations Router.
 * Mounted at `/api/socivi/v210`.
 *
 * Strictly separates:
 * - User-facing routes (`resolveVerifiedWorkspace` + verified actor derivation)
 * - Internal worker routes (`/worker/*`, `requireInternalWorkerAuth` + replay protection)
 */
import express from "express";
import crypto from "node:crypto";
import { createRateLimiter, resolveVerifiedWorkspace } from "../middleware/workspaceGuard";
import { getAuthContext, hasPermission } from "../middleware/authMiddleware";
import {
  requireInternalWorkerAuth,
  verifyAndConsumeDurableWorkerNonce,
  verifyInternalWorkerAuth,
  type WorkerAuthResult,
} from "../middleware/workerAuth";
import { defaultV29Store } from "../persistence/v29DurableStore";
import {
  acquireV29Lease,
  recordV29AttemptFailure,
} from "../services/sociviV29EnterpriseService";
import {
  V210_ONBOARDING_STEPS,
  V210_UX_MODES,
  V210_VERSION,
  buildV210AnalyticsReport,
  buildV210ReadinessDashboard,
  createV210SignedUploadTicket,
  detectV210AccountConflicts,
  getLivePublishKillSwitch,
  getV210ConnectionCenter,
  getV210Pilots,
  runV210SchedulerTick,
  scheduleLivePublishV210,
  setLivePublishKillSwitch,
} from "../services/sociviV210Service";
import {
  createCanonicalProviderPublisher,
  verifyCloudMediaObjectServerSide,
} from "../services/sociviV211LiveService";
import { createCorrelationId } from "../services/sociviV29WorkflowAndAgencyService";

export const sociviV210Router = express.Router();

const v210Limiter = createRateLimiter({ maxRequests: 240, windowMs: 60_000, prefix: "socivi_v210" });
sociviV210Router.use(v210Limiter);

sociviV210Router.use((req, res, next) => {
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

// ─── MP130: Health & Go-Live Readiness Dashboard ────────────────────────────
sociviV210Router.get("/health", async (req, res) => {
  const dbHealth = defaultV29Store.getHealth();
  res.json({
    ok: true,
    version: V210_VERSION,
    billingEnabled: false,
    persistence: dbHealth,
    killSwitchEnv: process.env.SOCIVI_LIVE_PUBLISH_KILL_SWITCH === "true",
    workerAuthConfigured: Boolean(process.env.SOCIVI_WORKER_SECRET?.trim() || process.env.CRON_SECRET?.trim()),
    correlationId: (req as express.Request & { correlationId?: string }).correlationId,
  });
});

sociviV210Router.get("/readiness", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(await buildV210ReadinessDashboard(ws));
});

// ─── MP130: Live Publishing Kill Switch (Auth-Gated or Worker Secret) ──────
sociviV210Router.get("/controls/kill-switch", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(await getLivePublishKillSwitch(ws));
});

sociviV210Router.post("/controls/kill-switch", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const ctx = getAuthContext(req);
  const workerCheck = verifyInternalWorkerAuth({
    authorizationHeader: typeof req.headers.authorization === "string" ? req.headers.authorization : undefined,
    requireReplayHeaders: false,
  });
  const canToggle =
    (ctx && (hasPermission(ctx.canonicalRole, "publish:live") || hasPermission(ctx.canonicalRole, "workspace:manage"))) ||
    workerCheck.ok;

  if (!canToggle) {
    res.status(403).json({
      ok: false,
      code: "KILL_SWITCH_AUTH_REQUIRED",
      error: "Authenticated publisher/admin session or worker credential required to toggle kill switch.",
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const actor = ctx ? ctx.member.email : workerCheck.ok ? workerCheck.workerPrincipal : "unknown";
  const result = await setLivePublishKillSwitch({
    workspaceId: ws,
    enabled: Boolean(body.enabled),
    reason: typeof body.reason === "string" ? body.reason : "",
    updatedBy: actor,
  });
  res.json(result);
});

// ─── MP118: Prioritized Real Social Connection Center ───────────────────────
sociviV210Router.get("/connections", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(await getV210ConnectionCenter(ws));
});

// ─── MP119: User-Facing Live Publishing Schedule (Server-Enforced) ──────────
sociviV210Router.post("/publish/schedule", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const ctx = getAuthContext(req);
  if (!ctx) {
    res.status(401).json({
      ok: false,
      code: "AUTH_REQUIRED_FOR_LIVE",
      error: "Authenticated session required to schedule live publishing.",
    });
    return;
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  // MP116: Ignore any client-supplied verification or approval bypass flags
  const result = await scheduleLivePublishV210({
    workspaceId: ws,
    contentId: typeof body.contentId === "string" ? body.contentId : "",
    accountId: typeof body.accountId === "string" ? body.accountId : "",
    providerId: typeof body.providerId === "string" ? body.providerId : "facebook_pages",
    scheduledAt: typeof body.scheduledAt === "string" ? body.scheduledAt : "",
    timezone: typeof body.timezone === "string" ? body.timezone : undefined,
    firstComment: typeof body.firstComment === "string" ? body.firstComment : undefined,
    utmUrl: typeof body.utmUrl === "string" ? body.utmUrl : null,
    actor: ctx.member.email,
  });
  res.status(result.ok ? 201 : 400).json(result);
});

// ─── MP116 & MP120: Dedicated Internal Worker APIs (Strictly Isolated) ──────
sociviV210Router.post("/worker/tick", requireInternalWorkerAuth({ requireReplayHeaders: true }), async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const worker = (req as express.Request & { workerAuth?: WorkerAuthResult }).workerAuth!;
  if (worker.nonce) {
    const durableNonce = await verifyAndConsumeDurableWorkerNonce({
      store: defaultV29Store,
      workspaceId: ws,
      nonce: worker.nonce,
      workerPrincipal: worker.workerPrincipal,
    });
    if (!durableNonce.ok) {
      res.status(401).json({ ok: false, code: durableNonce.code, error: durableNonce.error });
      return;
    }
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = await runV210SchedulerTick({
    workspaceId: ws,
    workerId: worker.workerPrincipal,
    batchSize: body.batchSize ? Number(body.batchSize) : 10,
    cadenceSeconds: body.cadenceSeconds ? Number(body.cadenceSeconds) : 300,
    providerPublisher: createCanonicalProviderPublisher({ workspaceId: ws }),
  });
  res.json(result);
});

sociviV210Router.post("/worker/jobs/:jobId/lease", requireInternalWorkerAuth({ requireReplayHeaders: true }), async (req, res) => {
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

sociviV210Router.post("/worker/jobs/:jobId/confirm", requireInternalWorkerAuth({ requireReplayHeaders: true }), async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const worker = (req as express.Request & { workerAuth?: WorkerAuthResult }).workerAuth!;
  if (worker.nonce) {
    const durableNonce = await verifyAndConsumeDurableWorkerNonce({
      store: defaultV29Store,
      workspaceId: ws,
      nonce: worker.nonce,
      workerPrincipal: worker.workerPrincipal,
    });
    if (!durableNonce.ok) {
      res.status(401).json({ ok: false, code: durableNonce.code, error: durableNonce.error });
      return;
    }
  }
  // MP133: Worker authentication alone MUST NEVER establish verifiedByProvider
  // or accept arbitrary externalPostId strings as publishing proof.
  await defaultV29Store.put(ws, "auditEvents", {
    id: `aud_sec_confirm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    workspaceId: ws,
    action: "security.unverified_provider_confirm_rejected",
    targetId: String(req.params.jobId || ""),
    detail: `Direct confirm by ${worker.workerPrincipal} rejected; publishing proof requires canonical provider adapter execution.`,
  });
  res.status(403).json({
    ok: false,
    code: "PROVIDER_VERIFICATION_REQUIRED",
    error: "Worker auth alone cannot verify provider publication. Execute jobs via /worker/tick using the canonical provider adapter.",
  });
});

sociviV210Router.post("/worker/jobs/:jobId/fail", requireInternalWorkerAuth({ requireReplayHeaders: true }), async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const worker = (req as express.Request & { workerAuth?: WorkerAuthResult }).workerAuth!;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = await recordV29AttemptFailure({
    workspaceId: ws,
    jobId: String(req.params.jobId || ""),
    workerId: worker.workerPrincipal,
    fencingToken: Number(body.fencingToken ?? -1),
    errorMessage: String(body.errorMessage || "Worker failure"),
    uncertainOutcome: Boolean(body.uncertainOutcome),
    rateLimitResetSeconds: body.rateLimitResetSeconds ? Number(body.rateLimitResetSeconds) : undefined,
  });
  res.status(result.ok ? 200 : 409).json(result);
});

// ─── MP121: Signed Direct Upload & Transactional Quota ──────────────────────
sociviV210Router.post("/media/upload-ticket", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = await createV210SignedUploadTicket({
    workspaceId: ws,
    filename: typeof body.filename === "string" ? body.filename : "",
    mimeType: typeof body.mimeType === "string" ? body.mimeType : "image/png",
    sizeBytes: Number(body.sizeBytes ?? 0),
    sha256: typeof body.sha256 === "string" ? body.sha256 : "",
    // MP116: Ignore client-supplied workspaceQuotaBytes completely
  });
  res.status(result.ok ? 201 : 400).json(result);
});

sociviV210Router.post("/media/upload-ticket/:ticketId/verify", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = await verifyCloudMediaObjectServerSide({
    workspaceId: ws,
    ticketId: String(req.params.ticketId || ""),
  });
  res.status(result.ok ? 200 : result.status === "NOT_CONFIGURED" ? 503 : 400).json(result);
});

// ─── MP123: Per-Account Conflict Detection ──────────────────────────────────
sociviV210Router.get("/calendar/conflicts", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const result = await detectV210AccountConflicts({
    workspaceId: ws,
    accountId: typeof req.query.accountId === "string" ? req.query.accountId : "",
    scheduledAt: typeof req.query.scheduledAt === "string" ? req.query.scheduledAt : "",
    timezone: typeof req.query.timezone === "string" ? req.query.timezone : undefined,
    windowMinutes: req.query.windowMinutes ? Number(req.query.windowMinutes) : 30,
  });
  res.status(result.ok ? 200 : 400).json(result);
});

// ─── MP126: Social Inbox Webhook Verification Challenge ─────────────────────
sociviV210Router.get("/inbox/webhook", (req, res) => {
  const mode = typeof req.query["hub.mode"] === "string" ? req.query["hub.mode"] : "";
  const token = typeof req.query["hub.verify_token"] === "string" ? req.query["hub.verify_token"] : "";
  const challenge = typeof req.query["hub.challenge"] === "string" ? req.query["hub.challenge"] : "";
  const expected = (process.env.INBOX_WEBHOOK_VERIFY_TOKEN || "").trim();

  if (!expected) {
    res.status(503).json({ ok: false, code: "WEBHOOK_VERIFY_TOKEN_REQUIRED" });
    return;
  }
  const tokenBuf = Buffer.from(token, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  const match = tokenBuf.length === expectedBuf.length && crypto.timingSafeEqual(tokenBuf, expectedBuf);

  if (mode === "subscribe" && match && challenge) {
    res.status(200).type("text/plain").send(challenge);
    return;
  }
  res.status(403).json({ ok: false, error: "Webhook verification failed." });
});

// ─── MP127: Separated Honest Analytics Report ───────────────────────────────
sociviV210Router.get("/analytics/report", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const period = req.query.period === "monthly" ? "monthly" : "weekly";
  res.json(await buildV210AnalyticsReport(ws, period));
});

// ─── MP128: Simplified UX Modes & 6-Step Onboarding ─────────────────────────
sociviV210Router.get("/ux/meta", (_req, res) => {
  res.json({
    version: V210_VERSION,
    modes: V210_UX_MODES,
    onboardingSteps: V210_ONBOARDING_STEPS,
    billingEnabled: false,
  });
});

// ─── MP129: ROAR Coffee (8 Streams) & NEXO Ecosystem Live Pilots ────────────
sociviV210Router.get("/pilots", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ callerWorkspaceId: ws, ...getV210Pilots() });
});
