/**
 * SOCIVI V2.0 — Primary Platform API Router (`/api/socivi/*`).
 * Keeps `/api/platform/*` and `/api/v13/*` operational for backward compatibility.
 */
import express from "express";
import crypto from "node:crypto";
import { resolveVerifiedWorkspace, verifyWorkspaceAccess } from "../middleware/workspaceGuard";
import type { CanonicalRole } from "../middleware/authMiddleware";
import { defaultPlatformStore } from "../persistence/workspacePlatformStore";
import { defaultV29Store } from "../persistence/v29DurableStore";
import {
  createMediaStorageProvider as createSharedMediaProvider,
  isLocalDiskWriteBlocked,
  listMediaStorageAdapters as listSharedMediaAdapters,
  resolveSharedDurableMediaAdapter,
} from "../services/mediaStorageAdapters";
import { generateWorkflowFromPrompt } from "../workflows/aiFlowGenerator";
import {
  MAGIC_UPLOAD_STAGES,
  autoLinkMultiImagePackages,
  classifyUploadedFile,
  detectLanguage,
  exportSociviContentPackage,
  extractDocxPlainText,
  findSemanticDuplicates,
  importSociviContentPackage,
  parseMediaFilenameVariant,
  validateSafeExternalImportUrl,
} from "../services/magicUploadService";
import {
  SOCIVI_AI_AGENTS,
  SOCIVI_BUSINESS_EVENTS,
  SOCIVI_COMMERCIAL_PLANS,
  SOCIVI_ECOSYSTEM_CONTRACTS,
  UNIVERSAL_CONNECT_ADAPTERS,
  buildAiDailyBriefing,
  buildCampaignAutopilotPlan,
  checkBrandCompliance,
  checkWorkspaceQuota,
} from "../services/sociviOsServices";
import {
  ROAR_CONTENT_CODES,
  ROAR_CONTENT_SERIES,
  ROAR_NUTRITION_SERIES_CODE,
  ROAR_PILOT_WORKSPACE_ID,
  ROAR_THREE_IMAGE_SPEC,
  seedRoarCoffeePilot,
  validateCoffeeJourneySpec,
} from "../services/roarCoffeePilot";
import { NEXO_CONTENT_SERIES, NEXO_PILOT_WORKSPACE_ID, seedNexoPilot } from "../services/nexoPilot";
import {
  SOCIVI_COLLECTIONS,
  defaultRepositoryBundle,
  executeSchemaMigration,
} from "../persistence/repositories";
import {
  LOCAL_BROWSER_PREP_DISCLOSURE,
  createMediaStorageProvider,
  findOrphanMediaAssets,
  organizeMediaFilename,
} from "../services/mediaStorageAdapters";
import {
  SELECTABLE_SCHEDULER_MODES,
  getSchedulerPauseState,
  setSchedulerPaused,
} from "../scheduler/schedulerAdapter";
import {
  buildManualPublishPackage,
  getProviderCapabilitySummary,
} from "../integrations/social/extendedProviders";
import {
  CREATIVE_ASPECT_PRESETS,
  CREATIVE_BRAND_KITS,
  buildCreativePrompts,
  buildVideoStoryboard,
} from "../services/creativeStudioService";
import {
  buildUtmUrl,
  evaluateLeadSla,
  summarizeAttributionHonest,
} from "../services/socialCommerceService";
import { platformRouter } from "./platformRoutes";
import { sociviV23Router } from "./sociviV23Routes";
import { sociviV24Router } from "./sociviV24Routes";
import { sociviV25Router } from "./sociviV25Routes";
import { sociviV26Router } from "./sociviV26Routes";
import { sociviV27Router } from "./sociviV27Routes";
import { sociviV28Router } from "./sociviV28Routes";
import { sociviV29Router } from "./sociviV29Routes";
import { sociviV210Router } from "./sociviV210Routes";
import { sociviV211Router } from "./sociviV211Routes";
import { sociviV212Router } from "./sociviV212Routes";
import { customerZeroRouter } from "./customerZeroRoutes";
import { sociviV3Router } from "./sociviV3Routes";
import { createRateLimiter } from "../middleware/workspaceGuard";

export const sociviRouter = express.Router();

const adminActionLimiter = createRateLimiter({ maxRequests: 60, windowMs: 60_000, prefix: "socivi_admin" });

// Mount V2.3 Unified Experience & Hardening routes under /api/socivi/v23
sociviRouter.use("/v23", sociviV23Router);
// Mount V2.4 Operational Excellence & Command Center routes under /api/socivi/v24
sociviRouter.use("/v24", sociviV24Router);
// Mount V2.5 Ultimate Experience & Aggregated Dashboard routes under /api/socivi/v25
sociviRouter.use("/v25", sociviV25Router);
// Mount V2.6 Operational Readiness & Ecosystem Pilot routes under /api/socivi/v26
sociviRouter.use("/v26", sociviV26Router);
// Mount V2.7 Live Operations & Product Experience routes under /api/socivi/v27
sociviRouter.use("/v27", sociviV27Router);
// Mount V2.8 Intelligent Operations & Live Integration routes under /api/socivi/v28
sociviRouter.use("/v28", sociviV28Router);
// Mount V2.9 Enterprise Operations & Production Reliability routes under /api/socivi/v29
sociviRouter.use("/v29", sociviV29Router);
// Mount V2.10 Internal Live Pilot & Real Social Operations routes under /api/socivi/v210
sociviRouter.use("/v210", sociviV210Router);
// Mount V2.11 Live Integration & Operational Excellence routes under /api/socivi/v211
sociviRouter.use("/v211", sociviV211Router);
// Mount V2.12 Internal Production Ready routes under /api/socivi/v212
sociviRouter.use("/v212", sociviV212Router);
// Mount V2.12 Customer Zero (MP171–MP185) routes under /api/socivi/customer-zero
sociviRouter.use("/customer-zero", customerZeroRouter);
// Mount V3.0 Gate C (Consent, Customer 360, Brand Brain, AI Sales, Quotations) under /api/socivi/v3
sociviRouter.use("/v3", sociviV3Router);

function resolveWs(req: express.Request, res: express.Response): string | null {
  return resolveVerifiedWorkspace(req, res);
}

const SCHEDULER_ADMIN_ROLES: readonly CanonicalRole[] = [
  "super_admin",
  "organization_owner",
  "workspace_owner",
  "workspace_admin",
];

// Identity & Diagnostics
sociviRouter.get("/info", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  res.json({
    brand: "SOCIVI",
    product: "SOCIVI Unified Social & Content OS",
    version: "2.13.1",
    taglineEn: "Create. Automate. Publish. Convert.",
    taglineVi: "Sáng tạo. Tự động hóa. Lan tỏa. Chuyển đổi.",
    statement: "One Platform. Infinite Possibilities.",
    workspaceId: ws,
    executionMode: bucket.settings.executionMode,
    timezone: bucket.settings.timezone || "Asia/Ho_Chi_Minh",
    store: defaultPlatformStore.getStatus(),
    hierarchy: ["Organization", "Workspace", "Brand", "Campaign", "Series", "Content", "PublishingJob"],
    aliases: ["/api/socivi", "/api/platform", "/api/v13"],
    timestamp: new Date().toISOString(),
  });
});

// ─── Magic Upload Helpers ───────────────────────────────────────────────────
sociviRouter.post("/magic-upload/classify", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as { fileNames?: string[]; sampleText?: string; importUrl?: string };
  const files = (body.fileNames ?? []).map((fn) => ({ fileName: fn, ...classifyUploadedFile(fn) }));
  const urlCheck = body.importUrl ? validateSafeExternalImportUrl(body.importUrl) : null;
  const language = body.sampleText ? detectLanguage(body.sampleText) : null;
  const existing = defaultPlatformStore.ensureWorkspace(ws).contentItems;
  const semanticDuplicates = body.sampleText ? findSemanticDuplicates(body.sampleText, existing) : [];
  res.json({ files, urlCheck, language, semanticDuplicates });
});

sociviRouter.post("/magic-upload/docx-preview", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  try {
    const base64Data = String((req.body as { base64Data?: string }).base64Data || "");
    if (!base64Data) {
      res.status(400).json({ error: "base64Data is required." });
      return;
    }
    const text = extractDocxPlainText(base64Data);
    res.json({ workspaceId: ws, text, language: detectLanguage(text), untrustedData: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "DOCX extraction failed." });
  }
});

sociviRouter.post("/magic-upload/auto-link-media", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(autoLinkMultiImagePackages(ws));
});

// ─── Portable Content Package (`campaign.socivi.zip`) ──────────────────────
sociviRouter.post("/packages/export", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const campaign = typeof (req.body as { campaign?: string }).campaign === "string"
    ? (req.body as { campaign?: string }).campaign
    : undefined;
  const pkg = exportSociviContentPackage(ws, campaign);
  res.json(pkg);
});

sociviRouter.post("/packages/import", (req, res) => {
  try {
    const ws = resolveWs(req, res);
  if (!ws) return;
    const base64Zip = String((req.body as { base64Zip?: string }).base64Zip || "");
    if (!base64Zip) {
      res.status(400).json({ error: "base64Zip is required." });
      return;
    }
    const result = importSociviContentPackage(ws, base64Zip);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Package import failed." });
  }
});

// ─── Flow Studio AI Mode ────────────────────────────────────────────────────
sociviRouter.post("/workflows/ai-generate", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as { prompt?: string; brandId?: string; saveAsDraft?: boolean };
  const generated = generateWorkflowFromPrompt({
    prompt: body.prompt || "",
    workspaceId: ws,
    brandId: body.brandId,
  });
  if (body.saveAsDraft) {
    const bucket = defaultPlatformStore.ensureWorkspace(ws);
    bucket.workflows.unshift(generated.workflow);
    defaultPlatformStore.persist();
  }
  res.status(201).json(generated);
});

// ─── Brand Brain Compliance ─────────────────────────────────────────────────
sociviRouter.post("/brand-brain/check", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as { text?: string; brandId?: string };
  const brand = bucket.brands.find((b) => b.brandId === body.brandId) || bucket.brands[0] || {
    name: "SOCIVI",
    forbiddenWords: [],
    toneOfVoice: "",
    defaultHashtags: [],
  };
  res.json(checkBrandCompliance(body.text || "", brand));
});

// ─── Campaign Autopilot ─────────────────────────────────────────────────────
sociviRouter.post("/campaigns/autopilot", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as Partial<Parameters<typeof buildCampaignAutopilotPlan>[0]>;
  const plan = buildCampaignAutopilotPlan({
    brandName: body.brandName || "ROAR Coffee",
    product: body.product || "Specialty Coffee Line",
    objective: body.objective || "Tăng nhận diện & lead B2B",
    audience: body.audience || "Chủ quán & người yêu cà phê",
    durationDays: body.durationDays ?? 7,
    channels: body.channels ?? ["facebook_pages", "instagram_professional"],
    postsPerDay: body.postsPerDay ?? 2,
    languages: body.languages ?? ["vi", "en"],
  });
  res.json({ workspaceId: ws, ...plan });
});

// ─── Magic Upload 2.0 Stages & Filename Variant Parser ──────────────────────
sociviRouter.get("/magic-upload/stages", (_req, res) => {
  res.json({
    stages: MAGIC_UPLOAD_STAGES,
    threeImageSpec: ROAR_THREE_IMAGE_SPEC,
  });
});

sociviRouter.post("/magic-upload/parse-filenames", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const fileNames = Array.isArray((req.body as { fileNames?: unknown }).fileNames)
    ? ((req.body as { fileNames: unknown[] }).fileNames.map(String))
    : [];
  res.json({
    workspaceId: ws,
    parsed: fileNames.map((fn) => ({ fileName: fn, ...parseMediaFilenameVariant(fn) })),
  });
});

// ─── AI Agent Team (8 Agents) ───────────────────────────────────────────────
sociviRouter.get("/agents", (_req, res) => {
  res.json({ total: SOCIVI_AI_AGENTS.length, agents: SOCIVI_AI_AGENTS });
});

// ─── Universal Connect (19 Adapters) & Ecosystem (10 Contracts + 9 Events) ───
sociviRouter.get("/universal-connect", (_req, res) => {
  res.json({ total: UNIVERSAL_CONNECT_ADAPTERS.length, adapters: UNIVERSAL_CONNECT_ADAPTERS });
});

sociviRouter.get("/ecosystem-contracts", (_req, res) => {
  res.json({ total: SOCIVI_ECOSYSTEM_CONTRACTS.length, contracts: SOCIVI_ECOSYSTEM_CONTRACTS });
});

sociviRouter.get("/ecosystem/events", (_req, res) => {
  res.json({ total: SOCIVI_BUSINESS_EVENTS.length, events: SOCIVI_BUSINESS_EVENTS });
});

// ─── Commercial SaaS Plans (6 Tiers) & Quota Metering (billingEnabled: false) ─
sociviRouter.get("/plans", (_req, res) => {
  res.json({ billingEnabled: false, total: SOCIVI_COMMERCIAL_PLANS.length, plans: SOCIVI_COMMERCIAL_PLANS });
});

sociviRouter.get("/quotas", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const planId = typeof req.query.planId === "string" ? req.query.planId : "free";
  const storageMb = Math.round((defaultPlatformStore.getUsageBytes(ws) / (1024 * 1024)) * 100) / 100;
  res.json(
    checkWorkspaceQuota({
      planId,
      usage: {
        brands: bucket.brands.length,
        monthlyPosts: bucket.contentItems.length,
        storageMb,
        workflowRuns: bucket.workflowRuns.length,
        aiCredits: bucket.settings.aiCallsCount,
      },
    }),
  );
});

// ─── ROAR Coffee & NEXO Pilots V2.2 ─────────────────────────────────────────
sociviRouter.post("/pilot/roar/seed", adminActionLimiter, (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = seedRoarCoffeePilot(defaultPlatformStore);
  res.json({
    workspaceId: ROAR_PILOT_WORKSPACE_ID,
    executionMode: bucket.settings.executionMode,
    series: ROAR_CONTENT_SERIES,
    codes: ROAR_CONTENT_CODES,
    nutritionSeriesCode: ROAR_NUTRITION_SERIES_CODE,
    threeImageSpec: ROAR_THREE_IMAGE_SPEC,
    contentCount: bucket.contentItems.length,
    mediaCount: bucket.mediaAssets.length,
  });
});

sociviRouter.post("/pilot/roar/validate-coffee-journey", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as {
    contentCode?: string;
    captionVi?: string;
    mediaRatios?: string[];
    websiteUrl?: string;
    hasNextPostTeaser?: boolean;
  };
  res.json({
    workspaceId: ws,
    ...validateCoffeeJourneySpec({
      contentCode: String(body.contentCode || "CJ001"),
      captionVi: String(body.captionVi || ""),
      mediaRatios: Array.isArray(body.mediaRatios) ? body.mediaRatios.map(String) : [],
      websiteUrl: body.websiteUrl,
      hasNextPostTeaser: body.hasNextPostTeaser,
    }),
  });
});

sociviRouter.post("/pilot/nexo/seed", adminActionLimiter, (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = seedNexoPilot(defaultPlatformStore);
  res.json({
    workspaceId: NEXO_PILOT_WORKSPACE_ID,
    isolatedFromRoar: true,
    executionMode: bucket.settings.executionMode,
    series: NEXO_CONTENT_SERIES,
    contentCount: bucket.contentItems.length,
    mediaCount: bucket.mediaAssets.length,
    approvedPostsPerDay: 2,
  });
});

// ─── MP11: Durable Repositories & Schema Migration ──────────────────────────
sociviRouter.get("/repositories/status", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({
    workspaceId: ws,
    version: "2.13.1",
    backend: {
      backend: defaultRepositoryBundle.backend,
      durable: defaultRepositoryBundle.durable,
      liveExecutionAllowed: defaultRepositoryBundle.liveExecutionAllowed,
      configurationWarning: defaultRepositoryBundle.configurationWarning,
    },
    collections: [...SOCIVI_COLLECTIONS],
  });
});

sociviRouter.post("/repositories/migrate", adminActionLimiter, (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as { fromVersion?: number; toVersion?: number; dryRun?: boolean };
  const fromVersion = Number(body.fromVersion ?? 2);
  const toVersion = Number(body.toVersion ?? 3);
  const dryRun = body.dryRun !== false;
  const sourceDocs = bucket.contentItems.map((c) => ({ ...c })) as Array<Record<string, unknown>>;
  const result = executeSchemaMigration({
    sourceDocs,
    fromVersion,
    toVersion,
    dryRun,
  });
  res.json({
    plan: result.plan,
    docsCount: result.migratedDocs.length,
    backupCount: result.backupSnapshot.length,
  });
});

// ─── MP12 / V2.13.1: Shared Production Media Storage Provider ───────────────
sociviRouter.get("/media-storage/status", async (_req, res) => {
  const durableId = resolveSharedDurableMediaAdapter();
  const blockLocal = isLocalDiskWriteBlocked();
  const effectiveId = durableId ?? (blockLocal ? null : "local_meta");
  if (!effectiveId) {
    res.status(409).json({
      ok: false,
      code: "CONFIGURATION_REQUIRED",
      productionCloudReady: false,
      localDiskProductionForbidden: true,
      adapters: listSharedMediaAdapters().map((a) => ({ id: a.id, configured: a.configured, durable: a.durable })),
      message: "No durable cloud storage adapter configured. Local disk is prohibited in production.",
    });
    return;
  }
  const provider = createSharedMediaProvider(effectiveId);
  const health = await provider.checkConnection();
  res.json({
    ok: health.ok,
    productionCloudReady: Boolean(durableId),
    localDiskProductionForbidden: true,
    adapterId: effectiveId,
    provider: health,
    browserPrepDisclosure: effectiveId === "local_meta" ? LOCAL_BROWSER_PREP_DISCLOSURE : null,
  });
});

sociviRouter.post("/media-storage/create-upload-url", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as {
    adapterId?: string;
    filename?: string;
    mimeType?: string;
    sizeBytes?: number;
    checksumSha256?: string;
  };
  if (!body.filename || !body.mimeType) {
    res.status(400).json({ error: "filename and mimeType are required." });
    return;
  }
  const durableId = resolveSharedDurableMediaAdapter(body.adapterId);
  const effectiveId = durableId ?? (isLocalDiskWriteBlocked() ? null : "local_meta");
  if (!effectiveId) {
    res.status(409).json({
      ok: false,
      code: "CONFIGURATION_REQUIRED",
      error: "No durable cloud storage adapter configured (R2/S3/Firebase Storage). Local disk is prohibited in production.",
    });
    return;
  }
  const provider = createSharedMediaProvider(effectiveId);
  const result = await provider.createUploadUrl({
    workspaceId: ws,
    filename: body.filename,
    mimeType: body.mimeType,
    sizeBytes: Number(body.sizeBytes ?? 0),
    checksumSha256: body.checksumSha256,
  });
  res.status(result.status === "ready" ? 200 : 202).json(result);
});

sociviRouter.post("/media-storage/confirm-upload", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as {
    adapterId?: string;
    objectKey?: string;
    expectedSha256?: string;
    expectedMimeType?: string;
    sizeBytes?: number;
  };
  if (!body.objectKey) {
    res.status(400).json({ error: "objectKey is required." });
    return;
  }
  if (!body.objectKey.includes(`/${ws}/`) && !body.objectKey.startsWith(`${ws}/`)) {
    res.status(403).json({
      ok: false,
      code: "CROSS_WORKSPACE_OBJECT_DENIED",
      error: "Object key does not belong to the verified workspace.",
    });
    return;
  }
  const durableId = resolveSharedDurableMediaAdapter(body.adapterId);
  const effectiveId = durableId ?? (isLocalDiskWriteBlocked() ? null : "local_meta");
  if (!effectiveId) {
    res.status(409).json({
      ok: false,
      code: "CONFIGURATION_REQUIRED",
      error: "No durable cloud storage adapter configured.",
    });
    return;
  }
  const provider = createSharedMediaProvider(effectiveId);
  const result = await provider.confirmUpload({
    objectKey: body.objectKey,
    expectedSha256: body.expectedSha256,
    expectedMimeType: body.expectedMimeType,
    sizeBytes: Number(body.sizeBytes ?? 0),
  });
  if (result.ok && result.verified) {
    const nowIso = new Date().toISOString();
    const recId = `med_${crypto.createHash("sha256").update(`${ws}:${result.objectKey}`).digest("hex").slice(0, 20)}`;
    await defaultV29Store.put(ws, "mediaMetadata", {
      id: recId,
      workspaceId: ws,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      adapterId: effectiveId,
      objectKey: result.objectKey,
      mimeType: result.mimeType ?? body.expectedMimeType ?? null,
      sizeBytes: result.sizeBytes,
      checksumSha256: result.checksumSha256,
      remoteEtag: result.remoteEtag ?? null,
      verificationMethod: result.verificationMethod ?? null,
      verified: true,
      verifiedAt: result.verifiedAt ?? nowIso,
    });
  }
  res.status(result.ok ? 200 : 400).json({ ...result, adapterId: effectiveId });
});

sociviRouter.post("/media-storage/organize", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as { filenames?: string[] };
  const names = Array.isArray(body.filenames) && body.filenames.length > 0
    ? body.filenames.map(String)
    : bucket.mediaAssets.map((a) => a.filename);
  const organized = names.map((fn) => organizeMediaFilename(fn));
  const orphanAssets = findOrphanMediaAssets(bucket.mediaAssets);
  res.json({
    workspaceId: ws,
    organized,
    orphanCount: orphanAssets.length,
    orphanAssets: orphanAssets.map((a) => ({ assetId: a.assetId, filename: a.filename })),
  });
});

// ─── MP13: Scheduler 2.0 Modes & Pause/Resume ───────────────────────────────
sociviRouter.get("/scheduler/modes", (_req, res) => {
  res.json({
    modes: SELECTABLE_SCHEDULER_MODES,
    pauseState: getSchedulerPauseState(),
  });
});

sociviRouter.post("/scheduler/pause", adminActionLimiter, (req, res) => {
  const access = verifyWorkspaceAccess(req, {
    requiredRoles: SCHEDULER_ADMIN_ROLES,
    allowPreviewWhenAuthOptional: false,
  });
  if (!access.ok) {
    res.status(access.status).json({ ok: false, error: access.error, code: access.code });
    return;
  }
  const reason = typeof (req.body as { reason?: unknown }).reason === "string"
    ? (req.body as { reason: string }).reason
    : "Paused via SOCIVI Command Center";
  res.json({ workspaceId: access.workspaceId, pauseState: setSchedulerPaused(true, reason) });
});

sociviRouter.post("/scheduler/resume", adminActionLimiter, (req, res) => {
  const access = verifyWorkspaceAccess(req, {
    requiredRoles: SCHEDULER_ADMIN_ROLES,
    allowPreviewWhenAuthOptional: false,
  });
  if (!access.ok) {
    res.status(access.status).json({ ok: false, error: access.error, code: access.code });
    return;
  }
  res.json({ workspaceId: access.workspaceId, pauseState: setSchedulerPaused(false) });
});

// ─── MP14: Manual Publish Fallback & Capability Detection ───────────────────
sociviRouter.post("/publisher/manual-package", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as {
    contentCode?: string;
    channel?: string;
    title?: string;
    caption?: string;
    hashtags?: string[];
    mediaFilenames?: string[];
    ctaLink?: string | null;
    scheduledHint?: string | null;
  };
  if (!body.channel || !body.caption) {
    res.status(400).json({ error: "channel and caption are required." });
    return;
  }
  res.json({
    workspaceId: ws,
    ...buildManualPublishPackage({
      contentCode: body.contentCode || "POST001",
      channel: body.channel,
      title: body.title,
      caption: body.caption,
      hashtags: body.hashtags,
      mediaFilenames: body.mediaFilenames,
      ctaLink: body.ctaLink,
      scheduledHint: body.scheduledHint,
    }),
  });
});

sociviRouter.get("/publisher/capability/:providerId", (req, res) => {
  res.json(getProviderCapabilitySummary(req.params.providerId));
});

// ─── MP15: Creative Studio ──────────────────────────────────────────────────
sociviRouter.get("/creative-studio/presets", (_req, res) => {
  res.json({
    aspectPresets: CREATIVE_ASPECT_PRESETS,
    brandKits: CREATIVE_BRAND_KITS,
  });
});

sociviRouter.post("/creative-studio/storyboard", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as Partial<Parameters<typeof buildVideoStoryboard>[0]>;
  if (!body.title || !body.brandName) {
    res.status(400).json({ error: "title and brandName are required." });
    return;
  }
  res.json({
    workspaceId: ws,
    ...buildVideoStoryboard({
      title: body.title,
      brandName: body.brandName,
      keyMessage: body.keyMessage || body.title,
      ctaText: body.ctaText || "Learn more today",
      language: body.language,
      aspectRatio: body.aspectRatio,
      sceneCount: body.sceneCount,
      sceneDurationSec: body.sceneDurationSec,
    }),
  });
});

sociviRouter.post("/creative-studio/prompts", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as Partial<Parameters<typeof buildCreativePrompts>[0]>;
  res.json({
    workspaceId: ws,
    ...buildCreativePrompts({
      brandName: body.brandName || "SOCIVI",
      productOrTopic: body.productOrTopic || "Product Story",
      pillar: body.pillar || "Education",
      aspectRatio: body.aspectRatio,
      palette: body.palette,
    }),
  });
});

// ─── MP17: AI Daily Briefing ────────────────────────────────────────────────
sociviRouter.get("/agents/daily-briefing", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const orphanMediaCount = findOrphanMediaAssets(bucket.mediaAssets).length;
  res.json(
    buildAiDailyBriefing({
      workspaceId: ws,
      contentCount: bucket.contentItems.length,
      pendingApprovalCount: bucket.contentItems.filter((c) => c.approvalStatus === "pending_approval").length,
      scheduledCount: bucket.contentItems.filter((c) => c.publishStatus === "scheduled").length,
      failedCount: bucket.workflowRuns.filter((r) => r.status === "failed").length,
      deadLetterCount: bucket.workflowRuns.filter((r) => r.status === "dead_letter").length,
      orphanMediaCount,
      executionMode: bucket.settings.executionMode,
    }),
  );
});

// ─── MP18: Social Commerce & Honest Attribution ─────────────────────────────
sociviRouter.post("/commerce/utm", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as Partial<Parameters<typeof buildUtmUrl>[0]>;
  if (!body.baseUrl || !body.source || !body.campaign) {
    res.status(400).json({ error: "baseUrl, source, and campaign are required." });
    return;
  }
  const built = buildUtmUrl({
    baseUrl: body.baseUrl,
    source: body.source,
    medium: body.medium,
    campaign: body.campaign,
    content: body.content,
    term: body.term,
  });
  res.status(built.ok ? 200 : 400).json({ workspaceId: ws, ...built });
});

sociviRouter.post("/commerce/sla-check", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as Partial<Parameters<typeof evaluateLeadSla>[0]>;
  if (!body.leadId || !body.createdAt) {
    res.status(400).json({ error: "leadId and createdAt are required." });
    return;
  }
  res.json({
    workspaceId: ws,
    ...evaluateLeadSla({
      leadId: body.leadId,
      createdAt: body.createdAt,
      firstResponseAt: body.firstResponseAt,
      targetMinutes: body.targetMinutes,
    }),
  });
});

sociviRouter.get("/commerce/attribution", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  res.json(
    summarizeAttributionHonest({
      postsTracked: bucket.contentItems.length,
      measuredReach: bucket.contentItems.map((c) => c.metrics.reach),
      measuredClicks: bucket.contentItems.map((c) => c.metrics.clicks),
    }),
  );
});

// Mount legacy /api/platform routes transparently under /api/socivi as well
sociviRouter.use("/", platformRouter);
