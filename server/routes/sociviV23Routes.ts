/**
 * SOCIVI V2.3.0-rc.1 — Unified Experience, Content Factory & Hardening Routes (`/api/socivi/v23/*`).
 *
 * Covers MP21–MP30 server capabilities:
 * - Dynamic real catalog counts (no hardcoded stale labels)
 * - Canonical Content Lifecycle transitions & deterministic Brand DNA quality scoring
 * - Magic Upload 3.0 fuzzy matching, batch dry-run validation, reusable templates,
 *   and 150-content / 450-image ROAR Coffee Journey acceptance fixture check
 * - Manual Publish Confirmation (strictly separated from provider-verified publishing)
 * - Derived Provider Capability Matrix
 * - Accurate Workspace Setup Checklist
 * - Real Worker Heartbeat & midnight-crossing quiet hours check
 * - Non-destructive Repository Sync bridge (defaultPlatformStore -> defaultRepositoryBundle)
 * - Honest local rule-based AI Copilot (never auto-activates paid APIs or auto-publishes)
 */
import express from "express";
import { resolveVerifiedWorkspace, isCronTickAuthorized } from "../middleware/workspaceGuard";
import { defaultPlatformStore } from "../persistence/workspacePlatformStore";
import { defaultRepositoryBundle } from "../persistence/repositories";
import { defaultV24OperationalStore } from "../persistence/v24OperationalStore";
import {
  deriveCanonicalLifecycle,
  evaluateMeasurableContentQuality,
  mapLifecycleToLegacyFields,
  validateLifecycleTransition,
  type CanonicalContentLifecycle,
} from "../services/contentLifecycleService";
import {
  REUSABLE_IMPORT_TEMPLATES,
  generateRoar150AcceptanceFixture,
  matchMediaFilenamesFuzzy,
  validateMagicUploadBatch,
  type BatchRowValidationInput,
} from "../services/magicUploadV3Service";
import {
  SOCIVI_AI_AGENTS,
  SOCIVI_BUSINESS_EVENTS,
  SOCIVI_COMMERCIAL_PLANS,
  SOCIVI_ECOSYSTEM_CONTRACTS,
  UNIVERSAL_CONNECT_ADAPTERS,
} from "../services/sociviOsServices";
import { WORKFLOW_TEMPLATES } from "../workflows/workflowTemplates";
import {
  getProviderCapabilitySummary,
  listAllSocialProvidersWithExtended,
} from "../integrations/social/extendedProviders";
import { defaultSocialHubService } from "../integrations/social/socialService";
import {
  SELECTABLE_SCHEDULER_MODES,
  getSchedulerPauseState,
  isWithinQuietHours,
} from "../scheduler/schedulerAdapter";
import { findOrphanMediaAssets } from "../services/mediaStorageAdapters";

export const sociviV23Router = express.Router();

// Heartbeats & manual publishing confirmations now live durably in defaultV24OperationalStore (MP31/MP36/MP40)

function resolveWs(req: express.Request, res: express.Response): string | null {
  return resolveVerifiedWorkspace(req, res);
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

// ─── MP21: Real Dynamic Catalog Summary ─────────────────────────────────────
sociviV23Router.get("/catalog/summary", (_req, res) => {
  const providerBundle = listAllSocialProvidersWithExtended(defaultSocialHubService.getProviderCatalog());
  const categories = Array.from(new Set(WORKFLOW_TEMPLATES.map((t) => t.category)));
  res.json({
    version: "2.12.0-rc.1",
    billingEnabled: false,
    counts: {
      aiAgents: SOCIVI_AI_AGENTS.length,
      workflowTemplates: WORKFLOW_TEMPLATES.length,
      workflowCategories: categories.length,
      ecosystemContracts: SOCIVI_ECOSYSTEM_CONTRACTS.length,
      ecosystemEvents: SOCIVI_BUSINESS_EVENTS.length,
      universalConnectors: UNIVERSAL_CONNECT_ADAPTERS.length,
      socialProviders: providerBundle.totalProviders,
      commercialPlans: SOCIVI_COMMERCIAL_PLANS.length,
      importTemplates: REUSABLE_IMPORT_TEMPLATES.length,
      schedulerModes: SELECTABLE_SCHEDULER_MODES.length,
    },
    templateCategories: categories,
  });
});

// ─── MP22: Accurate Workspace Setup Checklist ───────────────────────────────
sociviV23Router.get("/workspace/setup-checklist", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const steps = [
    {
      id: "workspace_ready",
      labelEn: "Create or select workspace",
      labelVi: "Tạo hoặc chọn workspace",
      completed: Boolean(ws),
      optional: false,
      targetView: "settings",
    },
    {
      id: "brand_profile",
      labelEn: "Create brand profile (Brand DNA)",
      labelVi: "Thiết lập hồ sơ thương hiệu (Brand DNA)",
      completed: bucket.brands.length > 0,
      optional: false,
      targetView: "brand",
    },
    {
      id: "first_content",
      labelEn: "Create or import first content item",
      labelVi: "Tạo hoặc nhập nội dung đầu tiên",
      completed: bucket.contentItems.length > 0,
      optional: false,
      targetView: "content",
    },
    {
      id: "social_connection",
      labelEn: "Connect social account or enable Manual Publish",
      labelVi: "Kết nối mạng xã hội hoặc chọn đăng thủ công",
      completed: bucket.settings.executionMode === "DEMO" || bucket.contentItems.some((c) => c.targetChannels.length > 0),
      optional: true,
      targetView: "integrations",
      detail:
        bucket.settings.executionMode === "DEMO"
          ? "Manual/DEMO mode active — external API credentials not required."
          : "Verify OAuth connections in Connections.",
    },
    {
      id: "automation_ready",
      labelEn: "Activate an automation workflow (optional)",
      labelVi: "Kích hoạt quy trình tự động (tùy chọn)",
      completed: bucket.workflows.length > 0,
      optional: true,
      targetView: "workflows",
    },
  ];
  const completedCount = steps.filter((s) => s.completed).length;
  res.json({
    workspaceId: ws,
    executionMode: bucket.settings.executionMode,
    completedCount,
    totalCount: steps.length,
    progressPct: Math.round((completedCount / steps.length) * 100),
    steps,
  });
});

// ─── MP23: Canonical Content Lifecycle & Quality Score ──────────────────────
sociviV23Router.post("/content/lifecycle-transition", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as { contentId?: string; nextLifecycle?: CanonicalContentLifecycle };
  if (!body.contentId || !body.nextLifecycle) {
    res.status(400).json({ error: "contentId and nextLifecycle are required." });
    return;
  }
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const item = bucket.contentItems.find((c) => c.id === body.contentId);
  if (!item) {
    res.status(404).json({ error: "Content item not found in workspace." });
    return;
  }
  const current = deriveCanonicalLifecycle(item);
  const check = validateLifecycleTransition(current, body.nextLifecycle, {
    hasApproval: item.approvalStatus === "approved",
    isLiveMode: bucket.settings.executionMode === "LIVE",
  });
  if (!check.ok) {
    res.status(400).json({ error: check.error, currentLifecycle: current });
    return;
  }
  const legacy = mapLifecycleToLegacyFields(body.nextLifecycle);
  item.approvalStatus = legacy.approvalStatus;
  item.publishStatus = legacy.publishStatus;
  const tagSet = new Set(item.tags || []);
  for (const r of legacy.tagToRemove ?? []) tagSet.delete(r);
  if (legacy.tagToAdd) tagSet.add(legacy.tagToAdd);
  item.tags = Array.from(tagSet);
  item.version = (item.version || 1) + 1;
  item.updatedAt = new Date().toISOString();
  item.versionHistory.push({
    version: item.version,
    at: item.updatedAt,
    actor: "socivi_v23",
    note: `Lifecycle ${current} -> ${body.nextLifecycle}`,
    snapshotTitle: item.title,
  });
  defaultPlatformStore.appendAudit(ws, "user", "content.lifecycle_changed", `${item.contentCode}: ${current} -> ${body.nextLifecycle}`);
  defaultPlatformStore.persist();

  res.json({
    ok: true,
    contentId: item.id,
    previousLifecycle: current,
    lifecycle: deriveCanonicalLifecycle(item),
    item,
  });
});

sociviV23Router.post("/content/quality-score", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as {
    title?: string;
    captionVi?: string;
    captionEn?: string;
    mediaFilenames?: string[];
    targetChannels?: string[];
    ctaLink?: string;
    brandId?: string;
  };
  const brand = bucket.brands.find((b) => b.brandId === body.brandId) || bucket.brands[0];
  res.json(
    evaluateMeasurableContentQuality({
      title: body.title,
      captionVi: body.captionVi,
      captionEn: body.captionEn,
      mediaFilenames: body.mediaFilenames,
      targetChannels: body.targetChannels,
      ctaLink: body.ctaLink,
      brand,
    }),
  );
});

// ─── MP24: Magic Upload 3.0 ─────────────────────────────────────────────────
sociviV23Router.get("/magic-upload/v3/templates", (_req, res) => {
  res.json({ total: REUSABLE_IMPORT_TEMPLATES.length, templates: REUSABLE_IMPORT_TEMPLATES });
});

sociviV23Router.post("/magic-upload/v3/match", (req, res) => {
  const body = req.body as { filenames?: string[]; knownContentCodes?: string[] };
  if (!Array.isArray(body.filenames) || !Array.isArray(body.knownContentCodes)) {
    res.status(400).json({ error: "filenames and knownContentCodes arrays are required." });
    return;
  }
  const matches = matchMediaFilenamesFuzzy(
    body.filenames.map(String),
    body.knownContentCodes.map(String),
  );
  res.json({
    total: matches.length,
    ambiguousCount: matches.filter((m) => m.ambiguous).length,
    unmatchedCount: matches.filter((m) => m.matchType === "unmatched").length,
    matches,
  });
});

sociviV23Router.post("/magic-upload/v3/validate-batch", (req, res) => {
  const body = req.body as {
    rows?: BatchRowValidationInput[];
    expectedRatios?: string[];
    requiredHashtags?: string[];
  };
  if (!Array.isArray(body.rows)) {
    res.status(400).json({ error: "rows array is required." });
    return;
  }
  res.json(
    validateMagicUploadBatch(body.rows, {
      expectedRatios: body.expectedRatios,
      requiredHashtags: body.requiredHashtags,
    }),
  );
});

sociviV23Router.post("/magic-upload/v3/roar-150-acceptance", (req, res) => {
  const count = Number((req.body as { count?: unknown }).count ?? 150);
  const fixture = generateRoar150AcceptanceFixture(Number.isFinite(count) ? count : 150);
  const validation = validateMagicUploadBatch(fixture.rows, {
    expectedRatios: ["4:5", "1:1", "1:1"],
    requiredHashtags: ["#ROARCoffee", "#CaPheRangMoc"],
  });
  const sampleMatch = matchMediaFilenamesFuzzy(
    fixture.mediaFilenames.slice(0, 12),
    fixture.contentCodes,
  );
  res.json({
    scenario: "ROAR Coffee Journey 150-content / 450-image acceptance dry-run",
    metadataOnlyFixture: true,
    contentCount: fixture.rows.length,
    mediaReferencedCount: fixture.mediaFilenames.length,
    chunkSize: fixture.chunkSize,
    totalChunks: fixture.totalChunks,
    validation,
    sampleMatches: sampleMatch,
  });
});

// ─── MP26: OnePost 3.0 Capabilities & Manual Confirmation ───────────────────
sociviV23Router.get("/publisher/capabilities", (_req, res) => {
  const providerBundle = listAllSocialProvidersWithExtended(defaultSocialHubService.getProviderCatalog());
  const allProviders = [...providerBundle.core, ...providerBundle.extended];
  res.json({
    total: allProviders.length,
    providers: allProviders.map((p) => ({
      id: p.id,
      displayName: p.displayName,
      tier: p.tier,
      configured: p.configured,
      effectiveMode: p.configured ? "api_ready" : "manual_or_configuration_required",
      capability: getProviderCapabilitySummary(p.id),
    })),
  });
});

sociviV23Router.post("/publisher/manual-confirm", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as {
    contentId?: string;
    channel?: string;
    publishedUrl?: string;
    confirmedBy?: string;
  };
  if (!body.contentId || !body.channel) {
    res.status(400).json({ error: "contentId and channel are required." });
    return;
  }
  if (body.publishedUrl && !isSafeHttpUrl(body.publishedUrl)) {
    res.status(400).json({ error: "publishedUrl must start with https:// or http://." });
    return;
  }
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const item = bucket.contentItems.find((c) => c.id === body.contentId);
  if (!item) {
    res.status(404).json({ error: "Content item not found in workspace." });
    return;
  }
  const actor = (body.confirmedBy || "workspace_operator").slice(0, 80);
  const persisted = defaultV24OperationalStore.recordManualConfirmation({
    workspaceId: ws,
    contentId: item.id,
    contentCode: item.contentCode,
    channel: body.channel,
    publishedUrl: body.publishedUrl?.trim() || null,
    notes: "",
    confirmedBy: actor,
  });
  if (!persisted.ok) {
    res.status(409).json({
      ok: false,
      duplicate: Boolean(persisted.duplicate),
      error: persisted.error,
      existing: persisted.confirmation,
    });
    return;
  }

  // Record clearly as manual confirmation — NOT provider-verified externalPostId
  item.externalPostIds[`${body.channel}:manual_reported`] =
    persisted.confirmation!.publishedUrl || persisted.confirmation!.id;
  item.updatedAt = persisted.confirmation!.confirmedAt;
  defaultPlatformStore.appendAudit(
    ws,
    actor,
    "publish.manual_confirmed",
    `${item.contentCode} manually reported on ${body.channel} (not provider-verified)`,
  );
  defaultPlatformStore.persist();

  res.status(201).json({
    ok: true,
    verificationType: "manual_reported",
    providerVerified: false,
    durable: defaultV24OperationalStore.durable,
    confirmation: persisted.confirmation,
  });
});

sociviV23Router.get("/publisher/manual-confirmations", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({
    durable: defaultV24OperationalStore.durable,
    items: defaultV24OperationalStore.listManualConfirmations(ws),
  });
});

// ─── MP27: Honest Local Rule-Based AI Copilot ───────────────────────────────
sociviV23Router.post("/copilot/assist", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as { prompt?: string; activeView?: string; lang?: "vi" | "en" };
  const prompt = String(body.prompt || "").trim();
  const lang = body.lang === "en" ? "en" : "vi";
  if (!prompt) {
    res.status(400).json({ error: "prompt is required." });
    return;
  }

  const pendingApprovals = bucket.contentItems.filter((c) => c.approvalStatus === "pending_approval").length;
  const orphanMedia = findOrphanMediaAssets(bucket.mediaAssets).length;
  const failedRuns = bucket.workflowRuns.filter((r) => r.status === "failed" || r.status === "dead_letter").length;
  const lower = prompt.toLowerCase();

  let reply: string;
  let suggestedView = body.activeView || "overview";
  if (lower.includes("import") || lower.includes("nhập") || lower.includes("excel") || lower.includes("csv") || lower.includes("zip")) {
    suggestedView = "magic-upload";
    reply =
      lang === "en"
        ? `Use Magic Upload 3.0 to run a dry-run check first. Current workspace has ${bucket.contentItems.length} content items and ${orphanMedia} unlinked media asset(s).`
        : `Hãy dùng Magic Upload 3.0 để chạy kiểm tra thử (dry-run) trước. Workspace hiện có ${bucket.contentItems.length} nội dung và ${orphanMedia} media chưa gắn bài.`;
  } else if (lower.includes("publish") || lower.includes("đăng") || lower.includes("lịch") || lower.includes("schedule")) {
    suggestedView = "publish";
    reply =
      lang === "en"
        ? `Open OnePost 3.0 for 3-step publishing. ${pendingApprovals} item(s) still await human approval before live scheduling.`
        : `Mở OnePost 3.0 để đăng 3 bước. Hiện có ${pendingApprovals} bài cần người duyệt trước khi lên lịch LIVE.`;
  } else if (lower.includes("workflow") || lower.includes("auto") || lower.includes("tự động")) {
    suggestedView = "workflows";
    reply =
      lang === "en"
        ? `Automation has ${WORKFLOW_TEMPLATES.length} templates across Simple (WHEN→CONDITION→ACTION) and Advanced Flow Builder. Failed/DLQ runs: ${failedRuns}.`
        : `Tự động hóa có ${WORKFLOW_TEMPLATES.length} mẫu ở chế độ Đơn giản và Flow Builder. Số lần chạy lỗi/DLQ hiện tại: ${failedRuns}.`;
  } else {
    reply =
      lang === "en"
        ? `Workspace "${ws}" (${bucket.settings.executionMode}): ${bucket.contentItems.length} content items, ${pendingApprovals} awaiting approval, ${orphanMedia} unlinked media, ${failedRuns} failed/DLQ runs. Live publishing always requires human approval.`
        : `Workspace "${ws}" (${bucket.settings.executionMode}): ${bucket.contentItems.length} nội dung, ${pendingApprovals} chờ duyệt, ${orphanMedia} media chưa gắn bài, ${failedRuns} tác vụ lỗi/DLQ. Đăng LIVE luôn cần người duyệt.`;
  }

  res.json({
    engineUsed: "local_rule_copilot",
    paidApiInvoked: false,
    autonomousPublishAllowed: false,
    suggestedView,
    reply,
  });
});

// ─── MP30: Worker Heartbeat & Non-Destructive Repository Sync ───────────────
sociviV23Router.post("/scheduler/heartbeat", (req, res) => {
  if (!isCronTickAuthorized(req.headers.authorization)) {
    const ws = resolveWs(req, res);
    if (!ws) return;
  }
  const body = req.body as { workerId?: string; mode?: string; note?: string };
  const record = defaultV24OperationalStore.recordHeartbeat({
    workerId: String(body.workerId || "default-worker").slice(0, 64),
    mode: String(body.mode || "vercel_cron").slice(0, 40),
    pid: process.pid,
    note: body.note ? String(body.note).slice(0, 140) : undefined,
  });
  res.json({ ok: true, durable: defaultV24OperationalStore.durable, heartbeat: record, pauseState: getSchedulerPauseState() });
});

sociviV23Router.get("/scheduler/heartbeat", (req, res) => {
  const tz = typeof req.query.timezone === "string" ? req.query.timezone : "Asia/Ho_Chi_Minh";
  const quiet = isWithinQuietHours({
    nowMs: Date.now(),
    timeZone: tz,
    quietStartHour: 22,
    quietEndHour: 7,
  });
  res.json({
    durable: defaultV24OperationalStore.durable,
    heartbeats: defaultV24OperationalStore.listHeartbeats(),
    pauseState: getSchedulerPauseState(),
    quietHoursActive: quiet,
    timezone: tz,
  });
});

sociviV23Router.post("/repositories/sync-from-store", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  let syncedContent = 0;
  let syncedBrands = 0;

  for (const brand of bucket.brands) {
    const existing = await defaultRepositoryBundle.brands.getById(ws, brand.brandId);
    if (!existing) {
      await defaultRepositoryBundle.brands.create(ws, { ...brand, id: brand.brandId });
    } else {
      await defaultRepositoryBundle.brands.update(ws, brand.brandId, { ...brand });
    }
    syncedBrands++;
  }

  for (const item of bucket.contentItems) {
    const existing = await defaultRepositoryBundle.content.getById(ws, item.id);
    if (!existing) {
      await defaultRepositoryBundle.content.create(ws, { ...item, id: item.id });
    } else {
      await defaultRepositoryBundle.content.update(ws, item.id, { ...item });
    }
    syncedContent++;
  }

  res.json({
    ok: true,
    nonDestructive: true,
    workspaceId: ws,
    backend: defaultRepositoryBundle.backend,
    durable: defaultRepositoryBundle.durable,
    syncedBrands,
    syncedContent,
  });
});
