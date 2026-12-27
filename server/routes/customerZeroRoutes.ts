/**
 * SOCIVI V2.12.1 RC (MP181–MP185) — Hardened Customer Zero API Router.
 * Mounted at `/api/socivi/customer-zero`.
 *
 * Security guarantees (MP181):
 * - Real Bearer session auth (`allowPreviewWhenAuthOptional: false`) + explicit RBAC
 *   (Owner / Admin / Manager) on EVERY mutating route and sensitive read.
 * - `verifySameOriginMutation` is enforced strictly as CSRF defense-in-depth —
 *   NEVER as a substitute for authentication.
 * - Replay nonce guard (`x-request-nonce` / `x-idempotency-key` -> 409 REPLAY_DETECTED)
 *   on state-changing mutations.
 * - Cross-workspace access strictly denied (403 CROSS_WORKSPACE_DENIED).
 * - Quota & metrics protected from negative/unbounded tampering.
 * - Immutable audit event persisted on every mutation (secrets redacted).
 * - Zero tokens or raw secret envelopes returned to frontend clients.
 * - Auto-publish and live publishing default strictly to FALSE.
 */
import express from "express";
import { createRateLimiter, resolveVerifiedWorkspace, verifyWorkspaceAccess } from "../middleware/workspaceGuard";
import { getAuthContext, type CanonicalRole } from "../middleware/authMiddleware";
import { verifyCronSecret } from "../autonomousRuntime";
import { sanitizeWorkspaceId } from "../autonomousRuntime";
import { createCorrelationId } from "../services/sociviV29WorkflowAndAgencyService";
import { verifySameOriginMutation } from "../services/sociviV212Service";
import {
  CUSTOMER_ZERO_VERSION,
  MEDIA_ORDERING_POLICIES,
  buildMp183DurabilityReport,
  checkMutationReplayNonce,
  computeNextContentCode,
  consumeRenderQuotaAttempt,
  evaluatePrePublishGates,
  generateSanitizedCustomerZeroFixture,
  getCustomerZeroConfig,
  getCustomerZeroMetrics,
  getCustomerZeroOverview,
  getCustomerZeroWorkflow,
  getRenderQuotaStatus,
  getVerifiedMultiplatformMatrix,
  listCustomerZeroAudit,
  planChannelSlots,
  recordCustomerZeroAudit,
  recordCustomerZeroMetricEvent,
  resetCustomerZeroWorkflow,
  saveCustomerZeroConfig,
  updateCustomerZeroWorkflowStep,
  validateOrderedMediaManifest,
  type CustomerZeroWorkflowStepId,
  type CustomerZeroWorkflowStepStatus,
  type MediaFormatSpec,
  type MediaOrderingPolicyId,
  type OrderedMediaAssetManifest,
  type PrePublishGateInput,
  type VideoQcCheck,
} from "../services/customerZeroService";
import {
  getGoogleWorkspaceOAuthConfig,
  mapMasterSheetRow,
  parseGoogleResourceUrl,
  retryPendingSheetWritebacks,
  testGoogleSheetAndDriveAccess,
} from "../services/googleWorkspaceSyncService";
import { rollbackV29SyncBatch, syncV29MasterDataWithRollback } from "../services/sociviV29EnterpriseService";
import { defaultPlatformStore } from "../persistence/workspacePlatformStore";

export const customerZeroRouter = express.Router();

export const OWNER_ADMIN_ROLES: readonly CanonicalRole[] = [
  "super_admin",
  "organization_owner",
  "workspace_owner",
  "workspace_admin",
];

export const OWNER_ADMIN_MANAGER_ROLES: readonly CanonicalRole[] = [
  ...OWNER_ADMIN_ROLES,
  "manager",
  "brand_manager",
];

const VALID_METRIC_EVENTS = new Set([
  "channel_setup",
  "post_processed",
  "sync_result",
  "verified_post",
  "incident_recovery",
]);

const VALID_WORKFLOW_STATUSES = new Set<CustomerZeroWorkflowStepStatus>([
  "pending",
  "in_progress",
  "completed",
  "failed",
  "blocked",
]);

const czLimiter = createRateLimiter({ maxRequests: 180, windowMs: 60_000, prefix: "socivi_cz" });
customerZeroRouter.use(czLimiter);

customerZeroRouter.use((req, res, next) => {
  const corrId = createCorrelationId(
    typeof req.headers["x-correlation-id"] === "string" ? req.headers["x-correlation-id"] : undefined,
  );
  res.setHeader("x-correlation-id", corrId);
  res.setHeader("X-Content-Type-Options", "nosniff");
  // CSRF defense-in-depth ONLY — never replaces Bearer authentication
  if (!verifySameOriginMutation(req)) {
    res.status(403).json({ ok: false, code: "CSRF_ORIGIN_MISMATCH", error: "Cross-origin mutation rejected." });
    return;
  }
  next();
});

function getCorrId(res: express.Response): string {
  const v = res.getHeader("x-correlation-id");
  return typeof v === "string" ? v : createCorrelationId();
}

function actorFromReq(req: express.Request): { id: string; email: string; role: string } {
  const ctx = getAuthContext(req);
  if (ctx) {
    return {
      id: ctx.member.id,
      email: ctx.member.email,
      role: ctx.canonicalRole,
    };
  }
  return { id: "anonymous", email: "unauthenticated", role: "none" };
}

function resolveReadWs(req: express.Request, res: express.Response): string | null {
  return resolveVerifiedWorkspace(req, res);
}

function resolveAuthorizedWs(
  req: express.Request,
  res: express.Response,
  requiredRoles: readonly CanonicalRole[],
): { workspaceId: string; actor: { id: string; email: string; role: string } } | null {
  const access = verifyWorkspaceAccess(req, {
    requiredRoles,
    allowPreviewWhenAuthOptional: false,
  });
  if (!access.ok) {
    res.status(access.status).json({
      ok: false,
      error: access.error,
      code: access.code,
      tenantIsolated: true,
    });
    return null;
  }
  return {
    workspaceId: access.workspaceId,
    actor: {
      id: access.authContext?.member.id || "unknown",
      email: access.authContext?.member.email || "unknown",
      role: access.authContext?.canonicalRole || "unknown",
    },
  };
}

function enforceReplayNonce(
  req: express.Request,
  res: express.Response,
  workspaceId: string,
  action: string,
): boolean {
  const nonceHeader =
    (typeof req.headers["x-request-nonce"] === "string" && req.headers["x-request-nonce"]) ||
    (typeof req.headers["x-idempotency-key"] === "string" && req.headers["x-idempotency-key"]) ||
    undefined;
  const check = checkMutationReplayNonce(`${workspaceId}:${action}`, nonceHeader);
  if (!check.ok) {
    res.status(409).json({
      ok: false,
      code: "REPLAY_DETECTED",
      error: "Duplicate mutation request nonce rejected (replay protection).",
    });
    return false;
  }
  return true;
}

// ─── 1. Overview & 3-Step Dashboard ─────────────────────────────────────────
customerZeroRouter.get("/overview", async (req, res) => {
  const ws = resolveReadWs(req, res);
  if (!ws) return;
  res.json(await getCustomerZeroOverview(ws));
});

// ─── 2. One-Time Onboarding Configuration (Auth + RBAC + Audit) ─────────────
customerZeroRouter.get("/onboarding", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  const cfg = await getCustomerZeroConfig(auth.workspaceId);
  res.json({ ok: true, config: cfg, googleOAuth: getGoogleWorkspaceOAuthConfig() });
});

customerZeroRouter.put("/onboarding", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "onboarding_put")) return;
  const body = (req.body ?? {}) as Record<string, unknown>;

  if (typeof body.googleSheetUrl === "string" && body.googleSheetUrl.trim()) {
    if (!parseGoogleResourceUrl(body.googleSheetUrl, "sheet")) {
      res.status(400).json({ ok: false, error: "Invalid Google Sheet URL (must be https://docs.google.com/spreadsheets/d/... or ID)." });
      return;
    }
  }
  if (typeof body.googleDriveFolderUrl === "string" && body.googleDriveFolderUrl.trim()) {
    if (!parseGoogleResourceUrl(body.googleDriveFolderUrl, "drive_folder")) {
      res.status(400).json({ ok: false, error: "Invalid Google Drive folder URL (must be https://drive.google.com/drive/folders/... or ID)." });
      return;
    }
  }

  const saved = await saveCustomerZeroConfig(
    auth.workspaceId,
    {
      brandId: typeof body.brandId === "string" ? body.brandId : undefined,
      cipVersion: typeof body.cipVersion === "string" ? body.cipVersion : undefined,
      selectedChannelName: typeof body.selectedChannelName === "string" ? body.selectedChannelName : undefined,
      expectedCanonicalPageId: typeof body.expectedCanonicalPageId === "string" ? body.expectedCanonicalPageId : undefined,
      googleSheetUrl: typeof body.googleSheetUrl === "string" ? body.googleSheetUrl : undefined,
      googleDriveFolderUrl: typeof body.googleDriveFolderUrl === "string" ? body.googleDriveFolderUrl : undefined,
      postsPerDay: typeof body.postsPerDay === "number" ? body.postsPerDay : undefined,
      slotTimesLocal: Array.isArray(body.slotTimesLocal) ? body.slotTimesLocal.map(String) : undefined,
      timezone: typeof body.timezone === "string" ? body.timezone : undefined,
      dryRunMode: typeof body.dryRunMode === "boolean" ? body.dryRunMode : undefined,
      livePublishEnabled: typeof body.livePublishEnabled === "boolean" ? body.livePublishEnabled : undefined,
      orderingPolicyId: typeof body.orderingPolicyId === "string" ? (body.orderingPolicyId as MediaOrderingPolicyId) : undefined,
      channelKillSwitch: typeof body.channelKillSwitch === "boolean" ? body.channelKillSwitch : undefined,
      dailyRenderCap: typeof body.dailyRenderCap === "number" ? body.dailyRenderCap : undefined,
    },
    auth.actor.email,
  );

  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "onboarding.update",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: "allowed",
    correlationId: getCorrId(res),
    targetId: "customer_zero_onboarding",
    summary: `Updated Customer Zero onboarding (dryRunMode=${saved.dryRunMode}, livePublishEnabled=${saved.livePublishEnabled}, paused=${saved.channelKillSwitch}).`,
    metadata: {
      brandId: saved.brandId,
      cipVersion: saved.cipVersion,
      postsPerDay: saved.postsPerDay,
      orderingPolicyId: saved.orderingPolicyId,
      channelKillSwitch: saved.channelKillSwitch,
    },
  });

  res.json({ ok: true, config: saved });
});

// ─── 3. Google Sheets / Drive Live Adapter & Write-Back Retry ───────────────
customerZeroRouter.get("/google/status", (_req, res) => {
  res.json({ ok: true, version: CUSTOMER_ZERO_VERSION, ...getGoogleWorkspaceOAuthConfig() });
});

customerZeroRouter.post("/google/test-access", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  const cfg = await getCustomerZeroConfig(auth.workspaceId);
  const body = (req.body ?? {}) as { sheetUrl?: string; driveFolderUrl?: string };
  const result = await testGoogleSheetAndDriveAccess({
    sheetUrl: body.sheetUrl ?? cfg.googleSheetUrl,
    driveFolderUrl: body.driveFolderUrl ?? cfg.googleDriveFolderUrl,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "google.test_access",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: result.ok ? "allowed" : "error",
    correlationId: getCorrId(res),
    summary: `Tested Google Sheets/Drive access (ok=${result.ok}).`,
  });
  res.json(result);
});

customerZeroRouter.post("/google/sync", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "google_sync")) return;
  const body = (req.body ?? {}) as {
    rows?: Array<Record<string, unknown>>;
    brandId?: string;
    expectedChannel?: string;
    dryRun?: boolean;
  };
  if (!Array.isArray(body.rows) || body.rows.length === 0) {
    res.status(400).json({ ok: false, error: "Provide at least one row to preview or sync." });
    return;
  }
  const normalizedRows = body.rows.map((r) => mapMasterSheetRow(r));
  const dryRun = body.dryRun !== false;
  const result = await syncV29MasterDataWithRollback({
    workspaceId: auth.workspaceId,
    brandId: body.brandId,
    expectedChannel: body.expectedChannel,
    rows: normalizedRows,
    dryRun,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: dryRun ? "google.sync.dry_run" : "google.sync.apply",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: "allowed",
    correlationId: getCorrId(res),
    targetId: (result as { batchId?: string }).batchId,
    summary: `Google Master Data sync (dryRun=${dryRun}, rows=${normalizedRows.length}).`,
  });
  res.json(result);
});

customerZeroRouter.post("/google/rollback", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "google_rollback")) return;
  const body = (req.body ?? {}) as { batchId?: string };
  if (!body.batchId?.trim()) {
    res.status(400).json({ ok: false, error: "batchId is required." });
    return;
  }
  const outcome = await rollbackV29SyncBatch(auth.workspaceId, body.batchId.trim());
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "google.rollback",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: outcome.ok ? "allowed" : "error",
    correlationId: getCorrId(res),
    targetId: body.batchId.trim(),
    summary: `Rolled back sync batch ${body.batchId.trim()} (ok=${outcome.ok}).`,
  });
  res.json(outcome);
});

customerZeroRouter.post("/google/retry-writeback", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "google_retry_writeback")) return;
  const outcome = await retryPendingSheetWritebacks({ workspaceId: auth.workspaceId });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "google.retry_writeback",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: "allowed",
    correlationId: getCorrId(res),
    summary: `Retried Sheet write-back only (attempted=${outcome.attempted}, synced=${outcome.synced}, reposted=0).`,
  });
  res.json(outcome);
});

// ─── 4. Ordered Media Manifest & Policies ───────────────────────────────────
customerZeroRouter.get("/manifests/policies", (_req, res) => {
  res.json({ ok: true, policies: Object.values(MEDIA_ORDERING_POLICIES) });
});

customerZeroRouter.post("/manifests/validate", (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    expectedFolderId?: string;
    format?: MediaFormatSpec;
    assets?: OrderedMediaAssetManifest[];
    policyId?: MediaOrderingPolicyId;
    videoQc?: VideoQcCheck;
    visualOrderVerified?: boolean;
  };
  const result = validateOrderedMediaManifest({
    workspaceId: auth.workspaceId,
    expectedFolderId: body.expectedFolderId,
    format: body.format ?? "rwa_three_image",
    assets: Array.isArray(body.assets) ? body.assets : [],
    policyId: body.policyId,
    videoQc: body.videoQc,
    visualOrderVerified: body.visualOrderVerified,
  });
  res.json(result);
});

// ─── 5. Next Content Code Continuation & Slot Planner ───────────────────────
customerZeroRouter.post("/slots/next-code", (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  const body = (req.body ?? {}) as { seriesPrefix?: string; extraExistingCodes?: string[] };
  const prefix = (body.seriesPrefix || "RWA").trim().toUpperCase();
  const bucket = defaultPlatformStore.ensureWorkspace(auth.workspaceId);
  const existingCodes = [
    ...bucket.contentItems.map((c) => c.contentCode),
    ...(Array.isArray(body.extraExistingCodes) ? body.extraExistingCodes.map(String) : []),
  ];
  res.json({
    ok: true,
    seriesPrefix: prefix,
    nextCode: computeNextContentCode(prefix, existingCodes),
    scannedCount: existingCodes.length,
  });
});

customerZeroRouter.post("/slots/plan", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  const cfg = await getCustomerZeroConfig(auth.workspaceId);
  const body = (req.body ?? {}) as {
    startDateLocal?: string;
    days?: number;
    postsPerDay?: number;
    timezone?: string;
    localTimes?: string[];
    readyItems?: Array<{ contentCode: string; format: MediaFormatSpec }>;
    p11VideoMaxPerDay?: number;
  };
  const bucket = defaultPlatformStore.ensureWorkspace(auth.workspaceId);
  const ready =
    Array.isArray(body.readyItems) && body.readyItems.length > 0
      ? body.readyItems
      : bucket.contentItems
          .filter((i) => i.approvalStatus === "approved" && i.publishStatus !== "published")
          .map((i) => ({ contentCode: i.contentCode, format: "rwa_three_image" as MediaFormatSpec }));
  const startDate =
    body.startDateLocal && /^\d{4}-\d{2}-\d{2}$/.test(body.startDateLocal)
      ? body.startDateLocal
      : new Date().toISOString().slice(0, 10);
  res.json({
    ok: true,
    ...planChannelSlots({
      startDateLocal: startDate,
      days: body.days ?? 7,
      postsPerDay: body.postsPerDay ?? cfg.postsPerDay,
      timezone: body.timezone ?? cfg.timezone,
      localTimes: body.localTimes ?? cfg.slotTimesLocal,
      readyItems: ready,
      p11VideoMaxPerDay: body.p11VideoMaxPerDay ?? 2,
    }),
  });
});

// ─── 6. Daily Render Quota (Protected from Tampering) ───────────────────────
customerZeroRouter.get("/quota", async (req, res) => {
  const ws = resolveReadWs(req, res);
  if (!ws) return;
  const cfg = await getCustomerZeroConfig(ws);
  res.json({ ok: true, quota: await getRenderQuotaStatus(ws, { providerLimit: cfg.dailyRenderCap }) });
});

customerZeroRouter.post("/quota/consume", async (req, res) => {
  // Allow either verified internal cron worker (CRON_SECRET configured) OR Owner/Admin Bearer session
  const cronConfigured = Boolean((process.env.CRON_SECRET || "").trim());
  const isCron = cronConfigured && verifyCronSecret(req.header("authorization"));
  let workspaceId: string;
  let actor: { id: string; email: string; role: string };

  if (isCron) {
    const rawWs = String(req.headers["x-workspace-id"] || "default").trim();
    workspaceId = sanitizeWorkspaceId(rawWs);
    actor = { id: "cron_worker", email: "worker@internal", role: "worker" };
  } else {
    const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_ROLES);
    if (!auth) return;
    workspaceId = auth.workspaceId;
    actor = auth.actor;
  }

  if (!enforceReplayNonce(req, res, workspaceId, "quota_consume")) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  if ("reset" in body || "attemptsUsed" in body || "effectiveLimit" in body) {
    res.status(400).json({
      ok: false,
      code: "QUOTA_TAMPER_REJECTED",
      error: "Direct quota reset or override fields are prohibited.",
    });
    return;
  }
  const attempts = body.attempts === undefined ? 1 : Number(body.attempts);
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 10) {
    res.status(400).json({
      ok: false,
      code: "INVALID_QUOTA_DELTA",
      error: "attempts must be an integer between 1 and 10.",
    });
    return;
  }

  const cfg = await getCustomerZeroConfig(workspaceId);
  const outcome = await consumeRenderQuotaAttempt(workspaceId, {
    attempts,
    providerLimit: cfg.dailyRenderCap,
    isRetry: body.isRetry === true,
  });

  await recordCustomerZeroAudit(workspaceId, {
    action: "quota.consume",
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    outcome: outcome.allowed ? "allowed" : "denied",
    correlationId: getCorrId(res),
    targetId: outcome.status.id,
    summary: `Consumed ${attempts} render attempt(s) (used=${outcome.status.attemptsUsed}/${outcome.status.effectiveLimit}, allowed=${outcome.allowed}).`,
  });

  res.status(outcome.allowed ? 200 : 429).json(outcome);
});

// ─── 7. Multiplatform Matrix (MP184 — 8 Platforms, Honest Status) ────────────
customerZeroRouter.get("/platforms", async (req, res) => {
  const ws = resolveReadWs(req, res);
  if (!ws) return;
  const matrix = await getVerifiedMultiplatformMatrix(ws);
  res.json({ ok: true, version: CUSTOMER_ZERO_VERSION, ...matrix });
});

// ─── 8. Fail-Closed Pre-Publish Gate Dry-Run Check ──────────────────────────
customerZeroRouter.post("/publish/preflight", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  const body = (req.body ?? {}) as Partial<PrePublishGateInput>;
  if (!body.manifestValidation) {
    res.status(400).json({ ok: false, error: "manifestValidation is required." });
    return;
  }
  const result = evaluatePrePublishGates({
    workspaceId: auth.workspaceId,
    accountWorkspaceId: body.accountWorkspaceId ?? auth.workspaceId,
    expectedCanonicalPageId: body.expectedCanonicalPageId ?? "",
    verifiedCanonicalPageId: body.verifiedCanonicalPageId ?? "",
    platformId: body.platformId ?? "facebook_pages",
    targetPlatformId: body.targetPlatformId ?? "facebook_pages",
    tokenPresent: Boolean(body.tokenPresent),
    tokenExpired: Boolean(body.tokenExpired),
    grantedScopes: Array.isArray(body.grantedScopes) ? body.grantedScopes : [],
    livePublishEnabled: Boolean(body.livePublishEnabled),
    globalKillSwitchActive: Boolean(body.globalKillSwitchActive),
    channelKillSwitchActive: Boolean(body.channelKillSwitchActive),
    isDemoContent: Boolean(body.isDemoContent),
    format: body.format ?? "rwa_three_image",
    manifestValidation: body.manifestValidation,
    approval: body.approval ?? null,
    currentRevision: body.currentRevision ?? 1,
    currentContentHash: body.currentContentHash ?? "",
    publishedTodayCount: body.publishedTodayCount ?? 0,
    dailyCap: body.dailyCap ?? 4,
    scheduledAtUtc: body.scheduledAtUtc ?? null,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "publish.preflight",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: result.allowed ? "allowed" : "denied",
    correlationId: getCorrId(res),
    summary: `Preflight gate check (allowed=${result.allowed}, code=${result.code ?? "OK"}).`,
  });
  res.json({ ok: true, ...result });
});

// ─── 9. Customer Zero 7–14 Day Metrics (Tamper-Resistant Append-Only) ───────
customerZeroRouter.get("/metrics", async (req, res) => {
  const ws = resolveReadWs(req, res);
  if (!ws) return;
  res.json({ ok: true, ...(await getCustomerZeroMetrics(ws)) });
});

customerZeroRouter.post("/metrics/event", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "metrics_event")) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const eventType = typeof body.eventType === "string" ? body.eventType : "";
  if (!VALID_METRIC_EVENTS.has(eventType)) {
    res.status(400).json({ ok: false, code: "INVALID_METRIC_EVENT", error: "Valid eventType is required." });
    return;
  }
  if (
    body.durationSeconds !== undefined &&
    (typeof body.durationSeconds !== "number" || !Number.isFinite(body.durationSeconds) || body.durationSeconds < 0 || body.durationSeconds > 86_400)
  ) {
    res.status(400).json({ ok: false, code: "INVALID_METRIC_VALUE", error: "durationSeconds must be between 0 and 86400." });
    return;
  }
  if (
    body.costUsd !== undefined &&
    (typeof body.costUsd !== "number" || !Number.isFinite(body.costUsd) || body.costUsd < 0 || body.costUsd > 10_000)
  ) {
    res.status(400).json({ ok: false, code: "INVALID_METRIC_VALUE", error: "costUsd must be between 0 and 10000." });
    return;
  }

  const saved = await recordCustomerZeroMetricEvent(auth.workspaceId, {
    eventType: eventType as "channel_setup" | "post_processed" | "sync_result" | "verified_post" | "incident_recovery",
    durationSeconds: typeof body.durationSeconds === "number" ? body.durationSeconds : undefined,
    success: typeof body.success === "boolean" ? body.success : undefined,
    costUsd: typeof body.costUsd === "number" ? body.costUsd : undefined,
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
  });

  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "metrics.record",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: "allowed",
    correlationId: getCorrId(res),
    targetId: saved.id,
    summary: `Recorded metric event ${eventType}.`,
  });

  res.status(201).json({ ok: true, event: saved });
});

// ─── 10. Sanitized Demo Fixture Probe (Owner/Admin) ─────────────────────────
customerZeroRouter.post("/fixtures/sanitized", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_ROLES);
  if (!auth) return;
  const fixture = generateSanitizedCustomerZeroFixture();
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "fixtures.sanitized_check",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: "allowed",
    correlationId: getCorrId(res),
    summary: `Generated sanitized fixture (${fixture.contentCount} codes / ${fixture.imageManifestCount} images).`,
  });
  res.json({
    ok: true,
    workspaceId: auth.workspaceId,
    sanitized: fixture.sanitized,
    containsRealCustomerIds: fixture.containsRealCustomerIds,
    projectCount: fixture.projectCount,
    roarSeriesCount: fixture.roarSeriesCount,
    contentCount: fixture.contentCount,
    imageManifestCount: fixture.imageManifestCount,
    slotsPerChannelRange: fixture.slotsPerChannelRange,
    sampleCodes: fixture.contentCodes.slice(0, 6),
    sampleManifests: fixture.mediaManifests.slice(0, 9),
  });
});

// ─── 11. MP181 Immutable Audit Trail Viewer (Owner/Admin/Manager) ───────────
customerZeroRouter.get("/audit", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  const limit = Number(req.query.limit ?? 50);
  const events = await listCustomerZeroAudit(auth.workspaceId, undefined, Number.isFinite(limit) ? limit : 50);
  res.json({ ok: true, workspaceId: auth.workspaceId, events });
});

// ─── 12. MP182 15-Step Tracked Customer Zero Workflow ───────────────────────
customerZeroRouter.get("/workflow", async (req, res) => {
  const ws = resolveReadWs(req, res);
  if (!ws) return;
  const workflow = await getCustomerZeroWorkflow(ws);
  res.json({ ok: true, version: CUSTOMER_ZERO_VERSION, workflow });
});

customerZeroRouter.post("/workflow/steps/:stepId", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, `workflow_step_${req.params.stepId}`)) return;
  const body = (req.body ?? {}) as {
    status?: string;
    verificationResult?: string | null;
    evidenceRef?: string | null;
    errorSummary?: string | null;
  };
  if (!body.status || !VALID_WORKFLOW_STATUSES.has(body.status as CustomerZeroWorkflowStepStatus)) {
    res.status(400).json({ ok: false, code: "INVALID_STEP_STATUS", error: "Invalid workflow step status." });
    return;
  }
  const updated = await updateCustomerZeroWorkflowStep(
    auth.workspaceId,
    req.params.stepId as CustomerZeroWorkflowStepId,
    {
      status: body.status as CustomerZeroWorkflowStepStatus,
      verificationResult: body.verificationResult,
      evidenceRef: body.evidenceRef,
      errorSummary: body.errorSummary,
    },
    auth.actor,
  );
  if (!updated) {
    res.status(404).json({ ok: false, code: "STEP_NOT_FOUND", error: "Unknown Customer Zero workflow stepId." });
    return;
  }
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "workflow.step_update",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: "allowed",
    correlationId: getCorrId(res),
    targetId: req.params.stepId,
    summary: `Updated workflow step ${req.params.stepId} -> ${body.status}.`,
  });
  res.json({ ok: true, workflow: updated });
});

customerZeroRouter.post("/workflow/reset", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "workflow_reset")) return;
  const workflow = await resetCustomerZeroWorkflow(auth.workspaceId, auth.actor);
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "workflow.reset",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: "allowed",
    correlationId: getCorrId(res),
    targetId: "customer_zero_workflow_15",
    summary: "Reset 15-step Customer Zero workflow tracker.",
  });
  res.json({ ok: true, workflow });
});

// ─── 13. MP183 Durable Storage & Cold-Start Readiness Report ────────────────
customerZeroRouter.get("/readiness/durability", async (req, res) => {
  const ws = resolveReadWs(req, res);
  if (!ws) return;
  res.json({ ok: true, report: await buildMp183DurabilityReport(ws) });
});

// Keep reference used for future route diagnostics without exposing anonymous actors
void actorFromReq;
