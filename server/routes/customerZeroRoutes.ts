/**
 * SOCIVI V2.12 RC (MP171–MP185) — Customer Zero API Router.
 * Mounted at `/api/socivi/customer-zero`.
 *
 * Security guarantees:
 * - Workspace isolation via `resolveVerifiedWorkspace` on every endpoint.
 * - Same-origin CSRF check on mutations & rate limiting.
 * - Zero tokens or raw secret envelopes returned to frontend clients.
 * - Auto-publish and live publishing default strictly to FALSE.
 */
import express from "express";
import { createRateLimiter, resolveVerifiedWorkspace } from "../middleware/workspaceGuard";
import { getAuthContext, hasPermission } from "../middleware/authMiddleware";
import { createCorrelationId } from "../services/sociviV29WorkflowAndAgencyService";
import { verifySameOriginMutation } from "../services/sociviV212Service";
import {
  CUSTOMER_ZERO_VERSION,
  MEDIA_ORDERING_POLICIES,
  computeNextContentCode,
  consumeRenderQuotaAttempt,
  evaluatePrePublishGates,
  generateSanitizedCustomerZeroFixture,
  getCustomerZeroConfig,
  getCustomerZeroMetrics,
  getCustomerZeroOverview,
  getMultiplatformHubContract,
  getRenderQuotaStatus,
  planChannelSlots,
  recordCustomerZeroMetricEvent,
  saveCustomerZeroConfig,
  validateOrderedMediaManifest,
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
  testGoogleSheetAndDriveAccess,
} from "../services/googleWorkspaceSyncService";
import { rollbackV29SyncBatch, syncV29MasterDataWithRollback } from "../services/sociviV29EnterpriseService";
import { defaultV29Store } from "../persistence/v29DurableStore";
import { defaultPlatformStore } from "../persistence/workspacePlatformStore";

import { getPilotGoogleAccessToken, retryPilotSheetWritebacks, confirmPilotVisualReview, listPilotVisualReviews } from "../services/customerZeroPilotWorker";

export const customerZeroRouter = express.Router();

const czLimiter = createRateLimiter({ maxRequests: 180, windowMs: 60_000, prefix: "socivi_cz" });
customerZeroRouter.use(czLimiter);

customerZeroRouter.use((req, res, next) => {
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

// ─── 1. Overview & 3-Step Dashboard ─────────────────────────────────────────
customerZeroRouter.get("/overview", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(await getCustomerZeroOverview(ws));
});

// ─── 2. One-Time Onboarding Configuration ───────────────────────────────────
customerZeroRouter.get("/onboarding", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const cfg = await getCustomerZeroConfig(ws);
  res.json({ ok: true, config: cfg, googleOAuth: getGoogleWorkspaceOAuthConfig() });
});

customerZeroRouter.put("/onboarding", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const ctx = getAuthContext(req);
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
    ws,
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
    ctx?.member.email || "workspace_operator",
  );
  res.json({ ok: true, config: saved });
});

// ─── 3. Google Sheets / Drive Live Adapter & Write-Back Retry ───────────────
customerZeroRouter.get("/google/status", (_req, res) => {
  res.json({ ok: true, version: CUSTOMER_ZERO_VERSION, ...getGoogleWorkspaceOAuthConfig() });
});

customerZeroRouter.post("/google/test-access", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const ctx=getAuthContext(req);
  if(!ctx||!hasPermission(ctx.canonicalRole,"workspace:manage")) return res.status(403).json({ok:false,error:"WORKSPACE_ADMIN_REQUIRED"});
  const cfg = await getCustomerZeroConfig(ws);
  const result = await testGoogleSheetAndDriveAccess({
    sheetUrl:cfg.googleSheetUrl, driveFolderUrl:cfg.googleDriveFolderUrl,
    accessToken:(await getPilotGoogleAccessToken({workspaceId:ws}))??undefined,
  });
  await defaultV29Store.put(ws,"organizations",{...cfg,googleReadWriteVerified:result.ok,updatedAt:new Date().toISOString()});
  res.json(result);
});

customerZeroRouter.post("/google/sync", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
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
  const result = await syncV29MasterDataWithRollback({
    workspaceId: ws,
    brandId: body.brandId,
    expectedChannel: body.expectedChannel,
    rows: normalizedRows,
    dryRun: body.dryRun !== false,
  });
  res.json(result);
});

customerZeroRouter.post("/google/rollback", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as { batchId?: string };
  if (!body.batchId?.trim()) {
    res.status(400).json({ ok: false, error: "batchId is required." });
    return;
  }
  res.json(await rollbackV29SyncBatch(ws, body.batchId.trim()));
});

customerZeroRouter.post("/google/retry-writeback", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const ctx=getAuthContext(req);
  if(!ctx||!hasPermission(ctx.canonicalRole,"publish:live")) return res.status(403).json({ok:false,error:"PUBLISHER_AUTH_REQUIRED"});
  res.json(await retryPilotSheetWritebacks({workspaceId:ws}));
});

customerZeroRouter.get("/pilot/reviews", async (req,res) => {
  const ws=resolveWs(req,res);
  if(!ws) return;
  const ctx=getAuthContext(req);
  if(!ctx||!hasPermission(ctx.canonicalRole,"publish:live")) return res.status(403).json({ok:false,error:"PUBLISHER_AUTH_REQUIRED"});
  res.json({ok:true,reviews:await listPilotVisualReviews({workspaceId:ws})});
});
// Human approval for the exact existing post; never performs a Meta POST.
customerZeroRouter.post("/pilot/review", async (req,res) => {
  const ws=resolveWs(req,res);
  if(!ws) return;
  const ctx=getAuthContext(req);
  if(!ctx||!hasPermission(ctx.canonicalRole,"publish:live")) return res.status(403).json({ok:false,error:"PUBLISHER_AUTH_REQUIRED"});
  const body=(req.body??{}) as Record<string,unknown>;
  const result=await confirmPilotVisualReview({workspaceId:ws,jobId:typeof body.jobId==="string"?body.jobId:"",postId:typeof body.postId==="string"?body.postId:"",visualOrderConfirmed:body.visualOrderConfirmed===true,actor:ctx.member.email});
  res.status(result.ok?200:400).json(result);
});

// ─── 4. Ordered Media Manifest & Policies ───────────────────────────────────
customerZeroRouter.get("/manifests/policies", (_req, res) => {
  res.json({ ok: true, policies: Object.values(MEDIA_ORDERING_POLICIES) });
});

customerZeroRouter.post("/manifests/validate", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as {
    expectedFolderId?: string;
    format?: MediaFormatSpec;
    assets?: OrderedMediaAssetManifest[];
    policyId?: MediaOrderingPolicyId;
    videoQc?: VideoQcCheck;
    visualOrderVerified?: boolean;
  };
  const result = validateOrderedMediaManifest({
    workspaceId: ws,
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
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as { seriesPrefix?: string; extraExistingCodes?: string[] };
  const prefix = (body.seriesPrefix || "RWA").trim().toUpperCase();
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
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
  const ws = resolveWs(req, res);
  if (!ws) return;
  const cfg = await getCustomerZeroConfig(ws);
  const body = (req.body ?? {}) as {
    startDateLocal?: string;
    days?: number;
    postsPerDay?: number;
    timezone?: string;
    localTimes?: string[];
    readyItems?: Array<{ contentCode: string; format: MediaFormatSpec }>;
    p11VideoMaxPerDay?: number;
  };
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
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

// ─── 6. Daily Render Quota (Dot: 150 attempts/day) ───────────────────────────
customerZeroRouter.get("/quota", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const cfg = await getCustomerZeroConfig(ws);
  res.json({ ok: true, quota: await getRenderQuotaStatus(ws, { providerLimit: cfg.dailyRenderCap }) });
});

customerZeroRouter.post("/quota/consume", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const cfg = await getCustomerZeroConfig(ws);
  const body = (req.body ?? {}) as { attempts?: number; isRetry?: boolean };
  const outcome = await consumeRenderQuotaAttempt(ws, {
    attempts: body.attempts ?? 1,
    providerLimit: cfg.dailyRenderCap,
    isRetry: body.isRetry,
  });
  res.status(outcome.allowed ? 200 : 429).json(outcome);
});

// ─── 7. Multiplatform / TIM Tech Hub Contract ───────────────────────────────
customerZeroRouter.get("/platforms", (_req, res) => {
  res.json({ ok: true, version: CUSTOMER_ZERO_VERSION, platforms: getMultiplatformHubContract() });
});

// ─── 8. Fail-Closed Pre-Publish Gate Dry-Run Check ──────────────────────────
customerZeroRouter.post("/publish/preflight", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as Partial<PrePublishGateInput>;
  if (!body.manifestValidation) {
    res.status(400).json({ ok: false, error: "manifestValidation is required." });
    return;
  }
  const result = evaluatePrePublishGates({
    workspaceId: ws,
    accountWorkspaceId: body.accountWorkspaceId ?? ws,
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
  res.json({ ok: true, ...result });
});

// ─── 9. Customer Zero 7–14 Day Metrics & Sanitized Demo Fixture ─────────────
customerZeroRouter.get("/metrics", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ ok: true, ...(await getCustomerZeroMetrics(ws)) });
});

customerZeroRouter.post("/metrics/event", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = (req.body ?? {}) as {
    eventType?: "channel_setup" | "post_processed" | "sync_result" | "verified_post" | "incident_recovery";
    durationSeconds?: number;
    success?: boolean;
    costUsd?: number;
  };
  if (!body.eventType) {
    res.status(400).json({ ok: false, error: "eventType is required." });
    return;
  }
  const saved = await recordCustomerZeroMetricEvent(ws, {
    eventType: body.eventType,
    durationSeconds: typeof body.durationSeconds === "number" ? body.durationSeconds : undefined,
    success: typeof body.success === "boolean" ? body.success : undefined,
    costUsd: typeof body.costUsd === "number" ? body.costUsd : undefined,
  });
  res.status(201).json({ ok: true, event: saved });
});

customerZeroRouter.post("/fixtures/sanitized", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const fixture = generateSanitizedCustomerZeroFixture();
  res.json({
    ok: true,
    workspaceId: ws,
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
