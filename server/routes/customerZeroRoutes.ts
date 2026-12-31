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
import crypto from "node:crypto";
import { createRateLimiter, resolveVerifiedWorkspace, verifyWorkspaceAccess } from "../middleware/workspaceGuard";
import { getAuthContext, type CanonicalRole } from "../middleware/authMiddleware";
import { verifyCronSecret } from "../autonomousRuntime";
import { sanitizeWorkspaceId } from "../autonomousRuntime";
import { createCorrelationId } from "../services/sociviV29WorkflowAndAgencyService";
import { verifySameOriginMutation } from "../services/sociviV212Service";
import { defaultV29Store } from "../persistence/v29DurableStore";
import {
  CUSTOMER_ZERO_VERSION,
  MEDIA_ORDERING_POLICIES,
  batchApproveAndScheduleRoar,
  buildMp183DurabilityReport,
  checkMutationReplayNonce,
  computeNextContentCode,
  consumeRenderQuotaAttempt,
  evaluateServerAuthoritativePreflight,
  generateSanitizedCustomerZeroFixture,
  getCustomerZeroConfig,
  getCustomerZeroMetrics,
  getCustomerZeroOverview,
  getCustomerZeroWorkflow,
  getRenderQuotaStatus,
  getRoarCustomerZeroSummary,
  getVerifiedMultiplatformMatrix,
  listCustomerZeroAudit,
  planChannelSlots,
  recordCustomerZeroAudit,
  recordCustomerZeroMetricEvent,
  resetCustomerZeroWorkflow,
  saveCustomerZeroConfig,
  updateCustomerZeroWorkflowStep,
  validateOrderedMediaManifest,
  verifyWorkspaceBackupAndRestore,
  type CustomerZeroWorkflowStepId,
  type CustomerZeroWorkflowStepStatus,
  type MediaFormatSpec,
  type MediaOrderingPolicyId,
  type OrderedMediaAssetManifest,
  type PrePublishGateInput,
  type VideoQcCheck,
} from "../services/customerZeroService";
import {
  completeGoogleOAuthCallback,
  createGoogleOAuthSession,
  getGoogleOAuthConnectionStatus,
  getGoogleWorkspaceOAuthConfig,
  getStoredGoogleAccessToken,
  mapMasterSheetRow,
  parseGoogleResourceUrl,
  refreshGoogleWorkspaceToken,
  resolveWorkspaceForGoogleOAuthState,
  retryPendingSheetWritebacks,
  testGoogleSheetAndDriveAccess,
  upsertSheetRowByContentCode,
} from "../services/googleWorkspaceSyncService";
import {
  createMediaStorageProvider,
  listMediaStorageAdapters,
  resolveSharedDurableMediaAdapter,
  type MediaStorageAdapterId,
} from "../services/mediaStorageAdapters";
import { rollbackV29SyncBatch, syncV29MasterDataWithRollback } from "../services/sociviV29EnterpriseService";
import { defaultPlatformStore } from "../persistence/workspacePlatformStore";
import {
  ALL_PROTECTED_PUBLISHED_CODES,
  CANONICAL_CHANNEL_REGISTRY,
  CHANNEL_OPERATIONS_REGISTRY,
  KNOWN_PUBLISHED_HISTORY_RECEIPTS,
  PLATFORM_PRIORITY_MATRIX,
  ROAR_CUSTOMER_ZERO_PAGE_ID,
  ROAR_HISTORY_PROTECTED_CODES,
  ROAR_MANUAL_HOLD_CODES,
  ROAR_MASTER_V25_PRICING_TIERS,
  ROAR_P11_DRIVE_FOLDER_ID,
  ROAR_P11_MASTER_SHEET_ID,
  RWA_QUEUE_COLUMNS_A_TO_V,
  VN02_HISTORY_PROTECTED_CODES,
  buildReconciliationDecision,
  computeOperationsDigest,
  confirmVisualReviewByAuthenticatedReviewer,
  createPrivateAnswerCommentJob,
  executeAnswerCommentJob,
  executeRwaSchedulerTick,
  lookupRoarV25TierByKg,
  parseRwaQueueRowArray,
  reconcileManualPublishedHistory,
  recordProviderReadbackAndEnqueueWriteback,
  validateRwaQueueRow,
  verifyRwaDriveMediaPack,
  type RwaQueueRow,
} from "../services/customerZeroPilotWorker";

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

export const REVIEWER_ROLES: readonly CanonicalRole[] = [
  ...OWNER_ADMIN_MANAGER_ROLES,
  "reviewer",
];

export const PUBLISHER_ROLES: readonly CanonicalRole[] = [
  ...OWNER_ADMIN_MANAGER_ROLES,
  "publisher",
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

// ─── 3. Google Sheets / Drive Live Adapter & Write-Back Retry (MP187) ───────
customerZeroRouter.get("/google/status", (_req, res) => {
  res.json({ ok: true, version: CUSTOMER_ZERO_VERSION, ...getGoogleWorkspaceOAuthConfig() });
});

customerZeroRouter.get("/google/oauth/status", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  const status = await getGoogleOAuthConnectionStatus(auth.workspaceId);
  res.json({ ok: true, version: CUSTOMER_ZERO_VERSION, ...status });
});

customerZeroRouter.post("/google/oauth/start", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "google_oauth_start")) return;
  const body = (req.body ?? {}) as { redirectUri?: string };
  const session = await createGoogleOAuthSession({
    workspaceId: auth.workspaceId,
    actorEmail: auth.actor.email,
    redirectUri: typeof body.redirectUri === "string" ? body.redirectUri : undefined,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "google.oauth.start",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: session.ok ? "allowed" : "denied",
    correlationId: getCorrId(res),
    summary: `Initiated durable Google OAuth PKCE session (configured=${session.ok}).`,
  });
  res.status(session.ok ? 200 : 202).json(session);
});

// Real browser redirect callback from Google OAuth 2.0 (state resolves initiating workspace durably; zero tokens leaked)
customerZeroRouter.get("/google/oauth/callback", async (req, res) => {
  const errParam = typeof req.query.error === "string" ? req.query.error.slice(0, 120) : "";
  const state = typeof req.query.state === "string" ? req.query.state.trim() : "";
  const code = typeof req.query.code === "string" ? req.query.code.trim() : "";
  const nonce = typeof req.query.nonce === "string" ? req.query.nonce.trim() : undefined;

  if (errParam) {
    res.status(400).json({ ok: false, code: "OAUTH_PROVIDER_ERROR", error: `Google OAuth returned error: ${errParam}` });
    return;
  }
  if (!state || !code) {
    res.status(400).json({ ok: false, code: "MISSING_OAUTH_PARAMS", error: "state and code query parameters are required." });
    return;
  }
  const targetWs = await resolveWorkspaceForGoogleOAuthState(state);
  if (!targetWs) {
    res.status(400).json({ ok: false, code: "INVALID_OAUTH_STATE", error: "OAuth state not found or expired." });
    return;
  }
  const result = await completeGoogleOAuthCallback({
    workspaceId: targetWs,
    state,
    code,
    nonce,
  });
  await recordCustomerZeroAudit(targetWs, {
    action: "google.oauth.callback_get",
    actorId: "oauth_browser_callback",
    actorEmail: "oauth@google",
    actorRole: "oauth_callback",
    outcome: result.ok ? "allowed" : "denied",
    correlationId: getCorrId(res),
    summary: result.ok
      ? `Completed browser Google OAuth callback (refreshToken=${result.hasRefreshToken}).`
      : `Rejected browser Google OAuth callback (${result.code}).`,
  });
  res.setHeader("Cache-Control", "no-store");
  if (!result.ok) {
    res.status(400).json({ ok: false, code: result.code, error: result.error });
    return;
  }
  res.status(200).json({
    ok: true,
    status: result.status,
    workspaceId: targetWs,
    expiresAt: result.expiresAt,
    hasRefreshToken: result.hasRefreshToken,
    scopes: result.scopes,
  });
});

customerZeroRouter.post("/google/oauth/callback", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "google_oauth_callback")) return;
  const body = (req.body ?? {}) as { state?: string; code?: string; nonce?: string; redirectUri?: string };
  const result = await completeGoogleOAuthCallback({
    workspaceId: auth.workspaceId,
    state: String(body.state || ""),
    code: String(body.code || ""),
    nonce: typeof body.nonce === "string" ? body.nonce : undefined,
    redirectUri: typeof body.redirectUri === "string" ? body.redirectUri : undefined,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "google.oauth.callback",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: result.ok ? "allowed" : "denied",
    correlationId: getCorrId(res),
    summary: result.ok
      ? `Completed Google OAuth callback (refreshToken=${result.hasRefreshToken}).`
      : `Rejected Google OAuth callback (${result.code}).`,
  });
  res.status(result.ok ? 200 : 400).json(result);
});

customerZeroRouter.post("/google/oauth/refresh", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "google_oauth_refresh")) return;
  const result = await refreshGoogleWorkspaceToken({ workspaceId: auth.workspaceId });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "google.oauth.refresh",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: result.ok ? "allowed" : "error",
    correlationId: getCorrId(res),
    summary: result.ok ? "Refreshed encrypted Google Workspace token." : `Refresh failed (${result.code}).`,
  });
  // Never leak raw accessToken back to frontend clients
  res.status(result.ok ? 200 : 400).json({
    ok: result.ok,
    expiresAt: result.expiresAt,
    code: result.code,
    error: result.error,
  });
});

customerZeroRouter.post("/google/upsert-row", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "google_upsert_row")) return;
  const cfg = await getCustomerZeroConfig(auth.workspaceId);
  const body = (req.body ?? {}) as {
    sheetUrl?: string;
    sheetRange?: string;
    contentCode?: string;
    values?: Array<string | number | boolean | null>;
  };
  const parsedSheet = parseGoogleResourceUrl(body.sheetUrl ?? cfg.googleSheetUrl, "sheet");
  if (!parsedSheet) {
    res.status(400).json({ ok: false, code: "INVALID_SHEET_URL", error: "Valid Google Sheet URL or ID is required." });
    return;
  }
  const accessToken = await getStoredGoogleAccessToken({ workspaceId: auth.workspaceId });
  if (!accessToken) {
    res.status(409).json({
      ok: false,
      code: "CONFIGURATION_REQUIRED",
      error: "Google Workspace OAuth token not connected for this workspace.",
    });
    return;
  }
  const outcome = await upsertSheetRowByContentCode({
    sheetId: parsedSheet.id,
    sheetRange: body.sheetRange || "MasterData!A:Z",
    contentCode: String(body.contentCode || ""),
    values: Array.isArray(body.values) ? body.values : [],
    accessToken,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "google.upsert_row",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: outcome.ok ? "allowed" : "error",
    correlationId: getCorrId(res),
    targetId: String(body.contentCode || ""),
    summary: outcome.ok
      ? `Idempotent Sheet upsert (${outcome.mode} row ${outcome.rowNumber}).`
      : `Sheet upsert failed: ${outcome.error}`,
  });
  res.status(outcome.ok ? 200 : 400).json(outcome);
});

customerZeroRouter.post("/google/test-access", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  const cfg = await getCustomerZeroConfig(auth.workspaceId);
  const body = (req.body ?? {}) as { sheetUrl?: string; driveFolderUrl?: string };
  const storedToken = await getStoredGoogleAccessToken({ workspaceId: auth.workspaceId });
  const result = await testGoogleSheetAndDriveAccess({
    sheetUrl: body.sheetUrl ?? cfg.googleSheetUrl,
    driveFolderUrl: body.driveFolderUrl ?? cfg.googleDriveFolderUrl,
    accessToken: storedToken ?? undefined,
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
  const storedToken = await getStoredGoogleAccessToken({ workspaceId: auth.workspaceId });
  const outcome = await retryPendingSheetWritebacks({
    workspaceId: auth.workspaceId,
    accessToken: storedToken ?? undefined,
  });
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

// ─── 8. Server-Authoritative Pre-Publish Gate Dry-Run Check (MP188) ─────────
customerZeroRouter.post("/publish/preflight", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  const body = (req.body ?? {}) as Partial<PrePublishGateInput> & {
    contentId?: string;
    accountId?: string;
  };
  if (!body.manifestValidation) {
    res.status(400).json({ ok: false, error: "manifestValidation is required." });
    return;
  }
  // Never trust client-provided security flags (tokenPresent, approval, livePublishEnabled, killSwitch)
  const result = await evaluateServerAuthoritativePreflight({
    workspaceId: auth.workspaceId,
    contentId: typeof body.contentId === "string" ? body.contentId : undefined,
    accountId: typeof body.accountId === "string" ? body.accountId : undefined,
    targetPlatformId: typeof body.targetPlatformId === "string" ? body.targetPlatformId : "facebook_pages",
    format: body.format ?? "rwa_three_image",
    manifestValidation: body.manifestValidation,
    scheduledAtUtc: body.scheduledAtUtc ?? null,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "publish.preflight",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: result.allowed ? "allowed" : "denied",
    correlationId: getCorrId(res),
    summary: `Server-authoritative preflight check (allowed=${result.allowed}, code=${result.code ?? "OK"}).`,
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

// ─── 14. MP186 Cloud Media Direct Upload URL & Verification ─────────────────
function pickConfiguredDurableAdapter(preferred?: string): MediaStorageAdapterId | null {
  return resolveSharedDurableMediaAdapter(preferred);
}

customerZeroRouter.get("/media/adapters", async (req, res) => {
  const ws = resolveReadWs(req, res);
  if (!ws) return;
  const adapters = listMediaStorageAdapters();
  const hasDurable = adapters.some((a) => a.configured && a.durable && a.id !== "local_meta");
  res.json({
    ok: true,
    version: CUSTOMER_ZERO_VERSION,
    productionCloudReady: hasDurable,
    localDiskProductionForbidden: true,
    status: hasDurable ? "READY" : "CONFIGURATION_REQUIRED",
    adapters,
  });
});

customerZeroRouter.post("/media/upload-url", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "media_upload_url")) return;
  const body = (req.body ?? {}) as {
    adapterId?: string;
    filename?: string;
    mimeType?: string;
    sizeBytes?: number;
    checksumSha256?: string;
  };
  if (!body.filename || !body.mimeType) {
    res.status(400).json({ ok: false, error: "filename and mimeType are required." });
    return;
  }
  if (!body.checksumSha256 || !/^[a-f0-9]{64}$/i.test(body.checksumSha256)) {
    res.status(400).json({ ok: false, code: "SHA256_REQUIRED", error: "Valid 64-char SHA-256 checksum is required." });
    return;
  }
  const chosen = pickConfiguredDurableAdapter(body.adapterId);
  if (!chosen) {
    res.status(409).json({
      ok: false,
      code: "CONFIGURATION_REQUIRED",
      error: "No durable cloud storage adapter configured (R2/S3/Firebase Storage). Local disk is prohibited for production media.",
      adapters: listMediaStorageAdapters().map((a) => ({ id: a.id, configured: a.configured, durable: a.durable })),
    });
    return;
  }
  const provider = createMediaStorageProvider(chosen);
  const result = await provider.createUploadUrl({
    workspaceId: auth.workspaceId,
    filename: body.filename,
    mimeType: body.mimeType,
    sizeBytes: Number(body.sizeBytes ?? 0),
    checksumSha256: body.checksumSha256,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "media.upload_url",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: result.status === "ready" ? "allowed" : "error",
    correlationId: getCorrId(res),
    summary: `Issued direct cloud upload URL via ${chosen} (status=${result.status}).`,
  });
  res.status(result.status === "ready" ? 200 : 202).json({ ok: result.status === "ready", ...result, adapterId: chosen });
});

customerZeroRouter.post("/media/confirm-upload", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "media_confirm_upload")) return;
  const body = (req.body ?? {}) as {
    adapterId?: string;
    objectKey?: string;
    expectedSha256?: string;
    expectedMimeType?: string;
    sizeBytes?: number;
  };
  if (!body.objectKey || !body.expectedSha256 || !/^[a-f0-9]{64}$/i.test(body.expectedSha256)) {
    res.status(400).json({ ok: false, error: "objectKey and valid expectedSha256 are required." });
    return;
  }
  // Enforce workspace prefix isolation on objectKey
  if (!body.objectKey.includes(`/${auth.workspaceId}/`) && !body.objectKey.startsWith(`${auth.workspaceId}/`)) {
    res.status(403).json({
      ok: false,
      code: "CROSS_WORKSPACE_OBJECT_DENIED",
      error: "Object key does not belong to the verified workspace.",
    });
    return;
  }
  const chosen = pickConfiguredDurableAdapter(body.adapterId);
  if (!chosen) {
    res.status(409).json({
      ok: false,
      code: "CONFIGURATION_REQUIRED",
      error: "No durable cloud storage adapter configured.",
    });
    return;
  }
  const provider = createMediaStorageProvider(chosen);
  // V2.13.1: Never trust client confirmation flags; always verify real remote cloud object
  const authHeader = req.header("authorization");
  const result = await provider.confirmUpload({
    objectKey: body.objectKey,
    expectedSha256: body.expectedSha256,
    expectedMimeType: typeof body.expectedMimeType === "string" ? body.expectedMimeType : undefined,
    sizeBytes: Number(body.sizeBytes ?? 0),
    authBearerToken: authHeader?.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : undefined,
  });
  let metadataRecordId: string | null = null;
  if (result.ok && result.verified) {
    const nowIso = new Date().toISOString();
    metadataRecordId = `med_${crypto.createHash("sha256").update(`${auth.workspaceId}:${result.objectKey}`).digest("hex").slice(0, 20)}`;
    await defaultV29Store.put(auth.workspaceId, "mediaMetadata", {
      id: metadataRecordId,
      workspaceId: auth.workspaceId,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      adapterId: chosen,
      objectKey: result.objectKey,
      mimeType: result.mimeType ?? body.expectedMimeType ?? null,
      sizeBytes: result.sizeBytes,
      checksumSha256: result.checksumSha256,
      remoteEtag: result.remoteEtag ?? null,
      verificationMethod: result.verificationMethod ?? null,
      verified: true,
      verifiedAt: result.verifiedAt ?? nowIso,
      verifiedBy: auth.actor.email,
    });
  }
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "media.confirm_upload",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: result.ok ? "allowed" : "error",
    correlationId: getCorrId(res),
    targetId: body.objectKey,
    summary: `Confirmed cloud upload via ${chosen} (ok=${result.ok}, status=${result.status}, method=${result.verificationMethod ?? "none"}).`,
  });
  res.status(result.ok ? 200 : 400).json({ ...result, adapterId: chosen, metadataRecordId });
});

// ─── 15. MP188 Backup & Isolated Restore Verification ───────────────────────
customerZeroRouter.post("/backup/verify", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "backup_verify")) return;
  const result = await verifyWorkspaceBackupAndRestore(auth.workspaceId);
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "backup.verify",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: result.ok ? "allowed" : "error",
    correlationId: getCorrId(res),
    targetId: result.backupId,
    summary: `Verified backup/restore parity (${result.restoredCount}/${result.exportedCount}, rawSecrets=${result.rawSecretsDetected}).`,
  });
  res.status(result.ok ? 200 : 500).json(result);
});

// ─── 16. MP190 ROAR Coffee Customer Zero Summary & Batch Hub ────────────────
customerZeroRouter.get("/roar/summary", async (req, res) => {
  const ws = resolveReadWs(req, res);
  if (!ws) return;
  res.json(await getRoarCustomerZeroSummary(ws));
});

customerZeroRouter.post("/roar/batch", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "roar_batch")) return;
  const body = (req.body ?? {}) as {
    contentIds?: string[];
    channelId?: string;
    startDateLocal?: string;
    days?: number;
    postsPerDay?: number;
    videosPerDay?: number;
    dryRun?: boolean;
  };
  const authCtx = getAuthContext(req);
  const memberAllowedChannels = (authCtx?.member as { allowedChannelIds?: string[] } | undefined)?.allowedChannelIds;
  const result = await batchApproveAndScheduleRoar({
    workspaceId: auth.workspaceId,
    contentIds: Array.isArray(body.contentIds) ? body.contentIds.map(String) : undefined,
    channelId: typeof body.channelId === "string" ? body.channelId : undefined,
    allowedChannelIds: Array.isArray(memberAllowedChannels) ? memberAllowedChannels : undefined,
    startDateLocal: typeof body.startDateLocal === "string" ? body.startDateLocal : undefined,
    days: typeof body.days === "number" ? body.days : undefined,
    postsPerDay: typeof body.postsPerDay === "number" ? body.postsPerDay : undefined,
    videosPerDay: typeof body.videosPerDay === "number" ? body.videosPerDay : undefined,
    dryRun: body.dryRun !== false,
    actor: auth.actor,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: result.dryRun ? "roar.batch.dry_run" : "roar.batch.apply",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: result.ok ? "allowed" : "denied",
    correlationId: getCorrId(res),
    summary: `ROAR batch (dryRun=${result.dryRun}, ok=${result.ok}, createdJobs=${"createdJobIds" in result ? result.createdJobIds.length : 0}).`,
  });
  const statusCode = result.ok
    ? 200
    : result.code === "CHANNEL_ACCESS_DENIED"
      ? 403
      : result.code === "PERSISTENCE_TRANSACTION_FAILED"
        ? 500
        : 409;
  res.status(statusCode).json(result);
});

// ─── 17. V3.0 Gate B — 16-Page Canonical Registry, P11 A:V Validator & V2.5 Tiers ───
customerZeroRouter.get("/registry/channels", (req, res) => {
  const ws = resolveReadWs(req, res);
  if (!ws) return;
  const verifiedDestinations = CHANNEL_OPERATIONS_REGISTRY.filter(
    (c) => c.masterDestinationStatus === "VERIFIED_IN_MASTER",
  ).length;
  const missingDestinations = CHANNEL_OPERATIONS_REGISTRY.filter(
    (c) => c.masterDestinationStatus === "HOLD_MISSING_DESTINATION",
  ).length;
  res.json({
    ok: true,
    workspaceId: ws,
    autoConnectEnabled: false,
    autoLivePublish: false,
    totalPages: CANONICAL_CHANNEL_REGISTRY.length,
    totalChannels: CHANNEL_OPERATIONS_REGISTRY.length,
    verifiedDestinations,
    missingDestinations,
    customerZeroPilotPageId: ROAR_CUSTOMER_ZERO_PAGE_ID,
    sheetId: ROAR_P11_MASTER_SHEET_ID,
    driveFolderId: ROAR_P11_DRIVE_FOLDER_ID,
    protectedPublishedCodes: ALL_PROTECTED_PUBLISHED_CODES,
    roarProtectedPublishedCodes: ROAR_HISTORY_PROTECTED_CODES,
    vn02ProtectedPublishedCodes: VN02_HISTORY_PROTECTED_CODES,
    manualHoldCodes: ROAR_MANUAL_HOLD_CODES,
    knownReceipts: KNOWN_PUBLISHED_HISTORY_RECEIPTS,
    platformPriorityMatrix: PLATFORM_PRIORITY_MATRIX,
    channels: CANONICAL_CHANNEL_REGISTRY,
    operationsRegistry: CHANNEL_OPERATIONS_REGISTRY,
  });
});

function normalizeRwaRowInput(body: { rowArray?: unknown[]; row?: Partial<RwaQueueRow>; rowNumber?: number }): RwaQueueRow {
  if (Array.isArray(body.rowArray)) {
    return parseRwaQueueRowArray(body.rowArray, body.rowNumber);
  }
  const r = body.row ?? {};
  return {
    rowNumber: body.rowNumber,
    post_code: String(r.post_code ?? "").trim().toUpperCase(),
    page_name: String(r.page_name ?? "").trim(),
    canonical_page_id: String(r.canonical_page_id ?? "").trim(),
    format: String(r.format ?? "").trim(),
    scheduled_at_iso: String(r.scheduled_at_iso ?? "").trim(),
    timezone: String(r.timezone ?? "Asia/Ho_Chi_Minh").trim(),
    caption_vi_en: String(r.caption_vi_en ?? "").trim(),
    media_url_01: String(r.media_url_01 ?? "").trim(),
    media_url_02: String(r.media_url_02 ?? "").trim(),
    media_url_03: String(r.media_url_03 ?? "").trim(),
    drive_file_id_01: String(r.drive_file_id_01 ?? "").trim(),
    drive_file_id_02: String(r.drive_file_id_02 ?? "").trim(),
    drive_file_id_03: String(r.drive_file_id_03 ?? "").trim(),
    drive_folder_id: String(r.drive_folder_id ?? "").trim(),
    approval_status: String(r.approval_status ?? "").trim().toUpperCase(),
    qc_status: String(r.qc_status ?? "").trim().toUpperCase(),
    auto_dispatch_enabled: r.auto_dispatch_enabled === true,
    publish_status: String(r.publish_status ?? "").trim().toUpperCase(),
    provider_post_id: String(r.provider_post_id ?? "").trim(),
    permalink: String(r.permalink ?? "").trim(),
    last_verified_at: String(r.last_verified_at ?? "").trim(),
    notes: String(r.notes ?? "").trim(),
  };
}

customerZeroRouter.post("/rwa/validate-row", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    rowArray?: unknown[];
    row?: Partial<RwaQueueRow>;
    rowNumber?: number;
    expectedCanonicalPageId?: string;
    alreadyPublishedCodes?: string[];
    previousPayloadSha256?: string | null;
    binarySha256List?: string[];
    visualOrderVerified?: boolean;
  };
  const parsedRow = normalizeRwaRowInput(body);
  const result = validateRwaQueueRow({
    workspaceId: auth.workspaceId,
    row: parsedRow,
    expectedCanonicalPageId: body.expectedCanonicalPageId ?? ROAR_CUSTOMER_ZERO_PAGE_ID,
    alreadyPublishedCodes: new Set((body.alreadyPublishedCodes ?? []).map((c) => String(c).toUpperCase())),
    previousPayloadSha256: body.previousPayloadSha256,
    binarySha256List: Array.isArray(body.binarySha256List) ? body.binarySha256List.map(String) : undefined,
    visualOrderVerified: body.visualOrderVerified === true,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "rwa.validate_row",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: result.allowedForDispatch ? "allowed" : "denied",
    correlationId: getCorrId(res),
    targetId: parsedRow.post_code || "unknown",
    summary: `Validated real P11 A:V row ${parsedRow.post_code || "MISSING"} (code=${result.code}, nextState=${result.nextState}).`,
  });
  res.json({
    ok: true,
    dryRunOnly: true,
    autoLivePublish: false,
    columnsSpec: RWA_QUEUE_COLUMNS_A_TO_V,
    validation: result,
  });
});

customerZeroRouter.post("/rwa/verify-drive-media", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    rowArray?: unknown[];
    row?: Partial<RwaQueueRow>;
    rowNumber?: number;
  };
  const parsedRow = normalizeRwaRowInput(body);
  const accessToken = await getStoredGoogleAccessToken({ workspaceId: auth.workspaceId });
  if (!accessToken) {
    res.status(503).json({
      ok: false,
      code: "CONFIGURATION_REQUIRED",
      error: "Google Workspace OAuth token is not connected for this workspace.",
    });
    return;
  }
  const verified = await verifyRwaDriveMediaPack({ row: parsedRow, accessToken });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "rwa.verify_drive_media",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: verified.ok ? "allowed" : "error",
    correlationId: getCorrId(res),
    targetId: parsedRow.post_code || "unknown",
    summary: verified.ok
      ? `Verified 3 private Drive media binaries for ${parsedRow.post_code} (packHash=${verified.packHash.slice(0, 12)}).`
      : `Drive media verification failed for ${parsedRow.post_code}: ${verified.code}.`,
  });
  res.status(verified.ok ? 200 : 422).json(verified);
});

customerZeroRouter.post("/rwa/scheduler-tick", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "rwa_scheduler_tick")) return;
  const body = (req.body ?? {}) as {
    rows?: Array<Partial<RwaQueueRow> | unknown[]>;
    dryRun?: boolean;
    livePublishAuthorized?: boolean;
  };
  const rawRows = Array.isArray(body.rows) ? body.rows : [];
  const parsedRows = rawRows.map((entry, idx) =>
    Array.isArray(entry)
      ? parseRwaQueueRowArray(entry, idx + 2)
      : normalizeRwaRowInput({ row: entry, rowNumber: entry.rowNumber ?? idx + 2 }),
  );
  const driveAccessToken = await getStoredGoogleAccessToken({ workspaceId: auth.workspaceId });
  const tick = await executeRwaSchedulerTick({
    workspaceId: auth.workspaceId,
    rows: parsedRows,
    driveAccessToken,
    // Always default to dry-run unless BOTH env var AND explicit authorization are true
    dryRun: body.dryRun !== false,
    livePublishAuthorized: body.livePublishAuthorized === true,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: tick.dryRun ? "rwa.scheduler_tick.dry_run" : "rwa.scheduler_tick.claim",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: "allowed",
    correlationId: getCorrId(res),
    summary: `RWA scheduler tick (dryRun=${tick.dryRun}, processed=${tick.processed}, held=${tick.held}, duplicatesBlocked=${tick.duplicatesBlocked}).`,
  });
  res.json(tick);
});

customerZeroRouter.post("/rwa/readback-record", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "rwa_readback_record")) return;
  const body = (req.body ?? {}) as {
    contentCode?: string;
    canonicalPageId?: string;
    sheetId?: string;
    providerPostId?: string | null;
    permalink?: string | null;
    visualOrderConfirmed?: boolean;
    notes?: string;
  };
  const contentCode = String(body.contentCode ?? "").trim().toUpperCase();
  if (!contentCode) {
    res.status(400).json({ ok: false, error: "contentCode is required." });
    return;
  }
  const canonicalPageId = String(body.canonicalPageId ?? ROAR_CUSTOMER_ZERO_PAGE_ID).trim();
  const accessToken = await getStoredGoogleAccessToken({ workspaceId: auth.workspaceId });
  const result = await recordProviderReadbackAndEnqueueWriteback({
    workspaceId: auth.workspaceId,
    contentCode,
    canonicalPageId,
    sheetId: typeof body.sheetId === "string" && body.sheetId.trim() ? body.sheetId.trim() : undefined,
    providerPostId: typeof body.providerPostId === "string" && body.providerPostId.trim() ? body.providerPostId.trim() : null,
    permalink: typeof body.permalink === "string" ? body.permalink.trim() : null,
    // V2.14.2: Never mark PUBLISHED_VERIFIED from client-supplied visualOrderConfirmed flag.
    // Must stay NEEDS_VISUAL_REVIEW until an authenticated reviewer calls POST /rwa/visual-review.
    visualOrderConfirmed: false,
    notes: typeof body.notes === "string" ? body.notes.trim() : undefined,
    accessToken: accessToken ?? undefined,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "rwa.readback_record",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: "allowed",
    correlationId: getCorrId(res),
    targetId: contentCode,
    summary: `Recorded readback for ${contentCode} (state=${result.decision.nextState}, sheetSynced=${result.sheetUpdatedLive}, task=${result.writebackTaskId ?? "none"}).`,
  });
  res.json(result);
});

customerZeroRouter.post("/rwa/reconcile-check", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    contentCode?: string;
    providerReadbackFound?: boolean;
    providerPostId?: string | null;
    permalink?: string | null;
    visualOrderConfirmed?: boolean;
  };
  const decision = buildReconciliationDecision({
    contentCode: String(body.contentCode ?? "").trim().toUpperCase() || "UNKNOWN",
    providerReadbackFound: body.providerReadbackFound === true,
    providerPostId: typeof body.providerPostId === "string" ? body.providerPostId : null,
    permalink: typeof body.permalink === "string" ? body.permalink : null,
    // Advisory check only — never promotes to PUBLISHED_VERIFIED via client flag
    visualOrderConfirmed: false,
  });
  res.json({ ok: true, advisoryOnly: true, decision });
});

// ─── 18. V2.14.2 — Reconcile History, Visual Review, Private Answer Comments & Digest ─
customerZeroRouter.post("/rwa/reconcile-history", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "rwa_reconcile_history")) return;
  const body = (req.body ?? {}) as {
    receipts?: ReadonlyArray<{
      channelKey?: string;
      canonicalPageId?: string;
      contentCode?: string;
      providerPostId?: string;
      permalink?: string | null;
      answerCommentId?: string | null;
      publishedAtIso?: string;
    }>;
  };
  const receipts = Array.isArray(body.receipts) && body.receipts.length > 0
    ? body.receipts.map((r) => ({
        channelKey: String(r.channelKey ?? "").trim(),
        canonicalPageId: String(r.canonicalPageId ?? "").trim(),
        contentCode: String(r.contentCode ?? "").trim().toUpperCase(),
        providerPostId: String(r.providerPostId ?? "").trim(),
        permalink: typeof r.permalink === "string" ? r.permalink.trim() : null,
        answerCommentId: typeof r.answerCommentId === "string" ? r.answerCommentId.trim() : null,
        publishedAtIso: typeof r.publishedAtIso === "string" ? r.publishedAtIso.trim() : undefined,
      }))
    : KNOWN_PUBLISHED_HISTORY_RECEIPTS.map((r) => ({
        channelKey: r.channelKey,
        canonicalPageId: r.canonicalPageId,
        contentCode: r.contentCode,
        providerPostId: r.providerPostId,
        permalink: r.permalink,
        answerCommentId: r.answerCommentId,
        publishedAtIso: r.publishedAtIso,
      }));
  const result = await reconcileManualPublishedHistory({
    workspaceId: auth.workspaceId,
    receipts,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "rwa.reconcile_history",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: "allowed",
    correlationId: getCorrId(res),
    summary: `Reconciled ${result.reconciledCount} manual-published history receipt(s) into durable protection store.`,
  });
  res.json(result);
});

customerZeroRouter.post("/rwa/visual-review", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, REVIEWER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "rwa_visual_review")) return;
  const body = (req.body ?? {}) as {
    canonicalPageId?: string;
    contentCode?: string;
    providerPostId?: string;
    visualPassed?: boolean;
    evidenceRef?: string;
  };
  const contentCode = String(body.contentCode ?? "").trim().toUpperCase();
  const providerPostId = String(body.providerPostId ?? "").trim();
  const evidenceRef = String(body.evidenceRef ?? "").trim();
  if (!contentCode || !providerPostId || !evidenceRef) {
    res.status(400).json({
      ok: false,
      code: "MISSING_REVIEW_FIELDS",
      error: "contentCode, providerPostId, and evidenceRef are required.",
    });
    return;
  }
  const outcome = await confirmVisualReviewByAuthenticatedReviewer({
    workspaceId: auth.workspaceId,
    canonicalPageId: String(body.canonicalPageId ?? ROAR_CUSTOMER_ZERO_PAGE_ID).trim(),
    contentCode,
    providerPostId,
    reviewerEmail: auth.actor.email,
    reviewerRole: auth.actor.role,
    visualPassed: body.visualPassed === true,
    evidenceRef,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "rwa.visual_review",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: outcome.ok ? "allowed" : "denied",
    correlationId: getCorrId(res),
    targetId: contentCode,
    summary: outcome.ok
      ? `Authenticated visual review for ${contentCode} -> ${outcome.state}.`
      : `Rejected visual review for ${contentCode}: ${outcome.code}.`,
  });
  res.status(outcome.ok ? 200 : 409).json(outcome);
});

customerZeroRouter.post("/answer-comments", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, OWNER_ADMIN_MANAGER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, "answer_comment_create")) return;
  const body = (req.body ?? {}) as {
    questionContentCode?: string;
    canonicalPageId?: string;
    parentPostId?: string;
    answerText?: string;
    answerVersion?: string;
    answerApproved?: boolean;
    scheduledAtIso?: string;
  };
  const questionContentCode = String(body.questionContentCode ?? "").trim().toUpperCase();
  const canonicalPageId = String(body.canonicalPageId ?? "").trim();
  const parentPostId = String(body.parentPostId ?? "").trim();
  const answerText = String(body.answerText ?? "").trim();
  const scheduledAtIso = String(body.scheduledAtIso ?? "").trim();
  if (!questionContentCode || !canonicalPageId || !parentPostId || !answerText || !scheduledAtIso) {
    res.status(400).json({
      ok: false,
      code: "MISSING_FIELDS",
      error: "questionContentCode, canonicalPageId, parentPostId, answerText, and scheduledAtIso are required.",
    });
    return;
  }
  const job = await createPrivateAnswerCommentJob({
    workspaceId: auth.workspaceId,
    questionContentCode,
    canonicalPageId,
    parentPostId,
    answerText,
    answerVersion: typeof body.answerVersion === "string" ? body.answerVersion.trim() : undefined,
    answerApproved: body.answerApproved === true,
    answerApprovedBy: body.answerApproved === true ? auth.actor.email : null,
    scheduledAtIso,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "answer_comment.create",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: "allowed",
    correlationId: getCorrId(res),
    targetId: job.id,
    summary: `Created private answer comment job for ${job.questionContentCode} (status=${job.status}, answerRedacted=true).`,
  });
  // Never expose answerTextPrivate in API responses
  const { answerTextPrivate: _redacted, ...safeJob } = job;
  res.status(201).json({ ok: true, answerHiddenFromPublicView: true, job: safeJob });
});

customerZeroRouter.post("/answer-comments/:jobId/execute", async (req, res) => {
  const auth = resolveAuthorizedWs(req, res, PUBLISHER_ROLES);
  if (!auth) return;
  if (!enforceReplayNonce(req, res, auth.workspaceId, `answer_comment_exec_${req.params.jobId}`)) return;
  // Fail-closed until official Meta comment permission is verified live for the target Page
  const outcome = await executeAnswerCommentJob({
    workspaceId: auth.workspaceId,
    jobId: req.params.jobId,
    hasOfficialCommentPermission: false,
  });
  await recordCustomerZeroAudit(auth.workspaceId, {
    action: "answer_comment.execute",
    actorId: auth.actor.id,
    actorEmail: auth.actor.email,
    actorRole: auth.actor.role,
    outcome: outcome.ok ? "allowed" : "denied",
    correlationId: getCorrId(res),
    targetId: req.params.jobId,
    summary: `Executed answer comment job ${req.params.jobId} -> ${outcome.status}.`,
  });
  res.status(outcome.ok ? 200 : 202).json(outcome);
});

customerZeroRouter.get("/operations/digest", async (req, res) => {
  const ws = resolveReadWs(req, res);
  if (!ws) return;
  const digest = await computeOperationsDigest(ws);
  res.json(digest);
});

customerZeroRouter.get("/roar/pricing-tiers", (req, res) => {
  const ws = resolveReadWs(req, res);
  if (!ws) return;
  const kgParam = req.query.kg !== undefined ? Number(req.query.kg) : undefined;
  res.json({
    ok: true,
    workspaceId: ws,
    skuPrefix: "RC-RBN-ROS18",
    referenceOnly: true,
    commercialTermsConfirmed: false,
    tiers: ROAR_MASTER_V25_PRICING_TIERS,
    selectedTier: kgParam !== undefined && Number.isFinite(kgParam) ? lookupRoarV25TierByKg(kgParam) : null,
  });
});

// Keep reference used for future route diagnostics without exposing anonymous actors
void actorFromReq;

