/**
 * SocialFlow SF-MP02 — Unified Platform API Router (/api/platform/*).
 * Workspace-scoped, secret-safe, Vercel-compatible short-batch routes.
 */
import express from "express";
import crypto from "crypto";
import {
  isCronTickAuthorized,
  resolveVerifiedWorkspace,
  shouldVerifyWebhookSignature,
} from "../middleware/workspaceGuard";
import { listMediaStorageAdapters, validateMediaAssetUpload, WATERMARK_PRESETS } from "../services/mediaStorageAdapters";
import { evaluateSchedulerAdapterStatus } from "../scheduler/schedulerAdapter";
import {
  defaultPlatformStore,
  type BrandDnaRecord,
  type ContentMasterItem,
  type PlatformExecutionMode,
  type WorkflowDefinitionRecord,
} from "../persistence/workspacePlatformStore";
import { defaultSocialHubService } from "../integrations/social/socialService";
import { listAllSocialProvidersWithExtended } from "../integrations/social/extendedProviders";
import {
  ECOSYSTEM_CATALOG,
  createDefaultEcosystemRecords,
  generateScopedApiKey,
  signWebhookPayload,
} from "../integrations/ecosystem/ecosystemAdapters";
import {
  WORKFLOW_NODE_CATALOG,
  executeWorkflowNode,
} from "../workflows/nodeRegistry";
import {
  defaultDurableWorkflowEngine,
  validateWorkflowDefinition,
  verifyHmacWebhookSignature,
} from "../workflows/durableWorkflowEngine";
import {
  WORKFLOW_TEMPLATES,
  instantiateTemplate,
} from "../workflows/workflowTemplates";
import {
  buildCsvImportTemplate,
  executeBulkImport,
  rollbackImportBatch,
} from "../services/bulkImportService";
import {
  ROAR_CONTENT_SERIES,
  ROAR_PILOT_WORKSPACE_ID,
  seedRoarCoffeePilot,
} from "../services/roarCoffeePilot";

export const platformRouter = express.Router();

// Ensure ROAR pilot workspace is ready on first read
let pilotSeeded = false;
function ensurePilotSeeded() {
  if (!pilotSeeded) {
    pilotSeeded = true;
    seedRoarCoffeePilot(defaultPlatformStore);
  }
}

function resolveWs(req: express.Request, res: express.Response): string | null {
  return resolveVerifiedWorkspace(req, res);
}

// ─── Diagnostics, Workspaces, Mode & Feature Flags ──────────────────────────
platformRouter.get("/diagnostics", (req, res) => {
  ensurePilotSeeded();
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  res.json({
    version: "2.12.0-rc.1",
    product: "SOCIVI AI Social Automation OS",
    tagline: "Create. Automate. Publish. Convert.",
    workspaceId: ws,
    executionMode: bucket.settings.executionMode,
    store: defaultPlatformStore.getStatus(),
    featureFlags: bucket.settings.featureFlags,
    counts: {
      contentItems: bucket.contentItems.length,
      mediaAssets: bucket.mediaAssets.length,
      brands: bucket.brands.length,
      workflows: bucket.workflows.length,
      workflowRuns: bucket.workflowRuns.length,
      deadLetterRuns: bucket.workflowRuns.filter((r) => r.status === "dead_letter").length,
      importBatches: bucket.importBatches.length,
      ecosystemIntegrations: bucket.ecosystemIntegrations.length,
    },
    aiBudget: {
      monthlyBudgetUsd: bucket.settings.aiMonthlyBudgetUsd,
      usedUsd: bucket.settings.aiUsedUsd,
      callsCount: bucket.settings.aiCallsCount,
    },
    mediaQuota: {
      usedBytes: defaultPlatformStore.getUsageBytes(ws),
      quotaBytes: bucket.settings.mediaQuotaBytes,
    },
    workspaces: defaultPlatformStore.listWorkspaceIds(),
    timestamp: new Date().toISOString(),
  });
});

platformRouter.get("/settings", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ settings: defaultPlatformStore.ensureWorkspace(ws).settings });
});

platformRouter.patch("/settings", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as Partial<typeof bucket.settings>;
  if (body.executionMode && (body.executionMode === "DEMO" || body.executionMode === "SANDBOX" || body.executionMode === "LIVE")) {
    bucket.settings.executionMode = body.executionMode as PlatformExecutionMode;
  }
  if (body.timezone) bucket.settings.timezone = String(body.timezone);
  if (typeof body.aiMonthlyBudgetUsd === "number" && body.aiMonthlyBudgetUsd >= 0) {
    bucket.settings.aiMonthlyBudgetUsd = body.aiMonthlyBudgetUsd;
  }
  if (body.featureFlags && typeof body.featureFlags === "object") {
    bucket.settings.featureFlags = { ...bucket.settings.featureFlags, ...body.featureFlags };
  }
  bucket.settings.updatedAt = new Date().toISOString();
  defaultPlatformStore.appendAudit(ws, "admin", "settings.updated", `Mode=${bucket.settings.executionMode}`);
  defaultPlatformStore.persist();
  res.json({ settings: bucket.settings });
});

// ─── Social Providers (6 core + 5 extended = 11 official adapters) ───────────
platformRouter.get("/providers", (_req, res) => {
  const core = defaultSocialHubService.getProviderCatalog();
  res.json(listAllSocialProvidersWithExtended(core));
});

// ─── Content Master Data ────────────────────────────────────────────────────
platformRouter.get("/content", (req, res) => {
  ensurePilotSeeded();
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const brandId = typeof req.query.brandId === "string" ? req.query.brandId : "";
  const series = typeof req.query.series === "string" ? req.query.series : "";
  const status = typeof req.query.approvalStatus === "string" ? req.query.approvalStatus : "";
  const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";

  const items = bucket.contentItems.filter((item) => {
    if (brandId && item.brandId !== brandId) return false;
    if (series && item.series !== series) return false;
    if (status && item.approvalStatus !== status) return false;
    if (q && !`${item.contentCode} ${item.title} ${item.captionVi} ${item.campaign} ${item.series}`.toLowerCase().includes(q)) return false;
    return true;
  });
  res.json({ workspaceId: ws, items, total: items.length });
});

platformRouter.post("/content", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as Partial<ContentMasterItem>;
  if (!body.title?.trim()) {
    res.status(400).json({ error: "Title is required." });
    return;
  }
  const now = new Date().toISOString();
  const code = (body.contentCode || `SF${String(bucket.contentItems.length + 1).padStart(3, "0")}`).toUpperCase();
  const item: ContentMasterItem = {
    id: body.id || `cnt_${code}_${crypto.randomBytes(3).toString("hex")}`,
    contentCode: code,
    workspaceId: ws,
    brandId: body.brandId || "default",
    campaign: body.campaign || "General",
    series: body.series || "",
    pillar: body.pillar || "",
    title: body.title.trim(),
    captionVi: body.captionVi || "",
    captionEn: body.captionEn || "",
    otherLanguages: body.otherLanguages ?? {},
    imagePrompt: body.imagePrompt || "",
    videoPrompt: body.videoPrompt || "",
    mediaFilenames: Array.isArray(body.mediaFilenames) ? body.mediaFilenames : [],
    matchedMediaIds: Array.isArray(body.matchedMediaIds) ? body.matchedMediaIds : [],
    targetChannels: Array.isArray(body.targetChannels) && body.targetChannels.length > 0 ? body.targetChannels : ["facebook_pages"],
    scheduledAt: body.scheduledAt ?? null,
    timezone: body.timezone || bucket.settings.timezone,
    approvalStatus: body.approvalStatus || "draft",
    publishStatus: body.scheduledAt ? "scheduled" : "unscheduled",
    externalPostIds: {},
    metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
    tags: Array.isArray(body.tags) ? body.tags : [],
    version: 1,
    versionHistory: [{ version: 1, at: now, actor: "user", note: "Created", snapshotTitle: body.title.trim() }],
    createdAt: now,
    updatedAt: now,
  };
  bucket.contentItems.unshift(item);
  defaultPlatformStore.appendAudit(ws, "user", "content.created", item.contentCode);
  defaultPlatformStore.persist();
  res.status(201).json({ item });
});

platformRouter.patch("/content/:id", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const item = bucket.contentItems.find((c) => c.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: "Content item not found." });
    return;
  }
  const patch = req.body as Partial<ContentMasterItem>;
  const contentChanged =
    (patch.title !== undefined && patch.title !== item.title) ||
    (patch.captionVi !== undefined && patch.captionVi !== item.captionVi) ||
    (patch.captionEn !== undefined && patch.captionEn !== item.captionEn);

  Object.assign(item, {
    title: patch.title ?? item.title,
    captionVi: patch.captionVi ?? item.captionVi,
    captionEn: patch.captionEn ?? item.captionEn,
    campaign: patch.campaign ?? item.campaign,
    series: patch.series ?? item.series,
    pillar: patch.pillar ?? item.pillar,
    imagePrompt: patch.imagePrompt ?? item.imagePrompt,
    videoPrompt: patch.videoPrompt ?? item.videoPrompt,
    targetChannels: patch.targetChannels ?? item.targetChannels,
    scheduledAt: patch.scheduledAt !== undefined ? patch.scheduledAt : item.scheduledAt,
    approvalStatus: patch.approvalStatus ?? (contentChanged && item.approvalStatus === "approved" ? "pending_approval" : item.approvalStatus),
    publishStatus: patch.publishStatus ?? item.publishStatus,
  });
  item.version += 1;
  item.updatedAt = new Date().toISOString();
  item.versionHistory.unshift({
    version: item.version,
    at: item.updatedAt,
    actor: "user",
    note: contentChanged ? "Updated copy" : "Updated metadata",
    snapshotTitle: item.title,
  });
  defaultPlatformStore.persist();
  res.json({ item });
});

platformRouter.post("/content/bulk-update", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as {
    ids?: string[];
    approvalStatus?: ContentMasterItem["approvalStatus"];
    publishStatus?: ContentMasterItem["publishStatus"];
    scheduledAt?: string | null;
    campaign?: string;
  };
  if (!Array.isArray(body.ids) || body.ids.length === 0) {
    res.status(400).json({ error: "Provide ids array." });
    return;
  }
  const set = new Set(body.ids);
  let updatedCount = 0;
  const now = new Date().toISOString();
  for (const item of bucket.contentItems) {
    if (!set.has(item.id)) continue;
    if (body.approvalStatus) item.approvalStatus = body.approvalStatus;
    if (body.publishStatus) item.publishStatus = body.publishStatus;
    if (body.scheduledAt !== undefined) item.scheduledAt = body.scheduledAt;
    if (body.campaign) item.campaign = body.campaign;
    item.updatedAt = now;
    updatedCount += 1;
  }
  defaultPlatformStore.persist();
  res.json({ updatedCount });
});

// ─── Bulk Import Center ─────────────────────────────────────────────────────
platformRouter.get("/import/template", (_req, res) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="socialflow-import-template.csv"');
  res.send(buildCsvImportTemplate());
});

platformRouter.get("/import/history", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ batches: defaultPlatformStore.ensureWorkspace(ws).importBatches });
});

platformRouter.post("/import/run", (req, res) => {
  try {
    const ws = resolveWs(req, res);
  if (!ws) return;
    const body = req.body as {
      sourceType?: Parameters<typeof executeBulkImport>[0]["sourceType"];
      fileName?: string;
      rawText?: string;
      base64Data?: string;
      columnMap?: Record<string, string>;
      allowPartial?: boolean;
      skipDuplicates?: boolean;
    };
    if (!body.sourceType || !body.fileName) {
      res.status(400).json({ error: "sourceType and fileName are required." });
      return;
    }
    const batch = executeBulkImport({
      workspaceId: ws,
      sourceType: body.sourceType,
      fileName: body.fileName,
      rawText: body.rawText,
      base64Data: body.base64Data,
      columnMap: body.columnMap,
      allowPartial: body.allowPartial,
      skipDuplicates: body.skipDuplicates,
    });
    res.status(201).json({ batch });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Import failed" });
  }
});

platformRouter.post("/import/:batchId/rollback", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const batch = rollbackImportBatch(ws, req.params.batchId);
  if (!batch) {
    res.status(404).json({ error: "Import batch not found." });
    return;
  }
  res.json({ batch });
});

// ─── Media Library ──────────────────────────────────────────────────────────
platformRouter.get("/media", (req, res) => {
  ensurePilotSeeded();
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
  const assets = bucket.mediaAssets.filter((a) => !q || `${a.filename} ${a.folder} ${a.tags.join(" ")}`.toLowerCase().includes(q));
  res.json({
    workspaceId: ws,
    assets,
    usedBytes: defaultPlatformStore.getUsageBytes(ws),
    quotaBytes: bucket.settings.mediaQuotaBytes,
  });
});

platformRouter.post("/media", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as {
    filename?: string;
    brandId?: string;
    folder?: string;
    mediaType?: "image" | "video" | "audio";
    mimeType?: string;
    sizeBytes?: number;
    aspectRatio?: string;
    tags?: string[];
    url?: string;
    watermarkPreset?: string;
  };
  if (!body.filename?.trim()) {
    res.status(400).json({ error: "filename is required." });
    return;
  }
  const assetId = `med_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const asset = {
    assetId,
    workspaceId: ws,
    brandId: body.brandId || "default",
    folder: body.folder || "General",
    filename: body.filename.trim(),
    mediaType: body.mediaType || "image",
    mimeType: body.mimeType || "image/jpeg",
    sizeBytes: Math.max(0, Number(body.sizeBytes || 0)),
    aspectRatio: body.aspectRatio || "1:1",
    tags: Array.isArray(body.tags) ? body.tags : [],
    url: body.url || `https://assets.example.invalid/${ws}/${encodeURIComponent(body.filename.trim())}`,
    watermarkPreset: body.watermarkPreset,
    version: 1,
    usedByContentIds: [],
    storageBackend: "local_meta" as const,
    createdAt: new Date().toISOString(),
  };
  bucket.mediaAssets.unshift(asset);
  defaultPlatformStore.persist();
  res.status(201).json({ asset });
});

// ─── Brand Center & AI Content Factory ──────────────────────────────────────
platformRouter.get("/brands", (req, res) => {
  ensurePilotSeeded();
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ brands: defaultPlatformStore.ensureWorkspace(ws).brands });
});

platformRouter.post("/brands", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as Partial<BrandDnaRecord>;
  if (!body.name?.trim()) {
    res.status(400).json({ error: "Brand name is required." });
    return;
  }
  const brandId = body.brandId || body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const existingIdx = bucket.brands.findIndex((b) => b.brandId === brandId);
  const rec: BrandDnaRecord = {
    brandId,
    workspaceId: ws,
    name: body.name.trim(),
    tagline: body.tagline || "",
    toneOfVoice: body.toneOfVoice || "",
    cipColors: Array.isArray(body.cipColors) ? body.cipColors : ["#2563EB", "#0F172A"],
    forbiddenWords: Array.isArray(body.forbiddenWords) ? body.forbiddenWords : [],
    contentPillars: Array.isArray(body.contentPillars) ? body.contentPillars : ["Education", "Product", "Community"],
    defaultHashtags: Array.isArray(body.defaultHashtags) ? body.defaultHashtags : [],
    productKnowledge: body.productKnowledge || "",
    defaultPromptPrefix: body.defaultPromptPrefix || "",
    updatedAt: new Date().toISOString(),
  };
  if (existingIdx >= 0) bucket.brands[existingIdx] = rec;
  else bucket.brands.unshift(rec);
  defaultPlatformStore.persist();
  res.status(201).json({ brand: rec });
});

platformRouter.post("/ai-factory/plan", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as { brandId?: string; days?: number; topic?: string };
  const days = [7, 30, 90, 365].includes(Number(body.days)) ? Number(body.days) : 7;
  const brand = bucket.brands.find((b) => b.brandId === body.brandId) || bucket.brands[0];
  const pillars = brand?.contentPillars?.length ? brand.contentPillars : ["Education", "Product", "Story", "Offer"];
  const brandName = brand?.name || "SocialFlow Brand";
  const topic = body.topic?.trim() || "Chiến dịch tăng trưởng đa kênh";

  const previewCount = Math.min(days, 30);
  const items = Array.from({ length: previewCount }, (_, i) => {
    const pillar = pillars[i % pillars.length];
    return {
      day: i + 1,
      contentCode: `PLN${String(i + 1).padStart(3, "0")}`,
      pillar,
      title: `${topic} — Ngày ${i + 1} (${pillar})`,
      captionVi: `[${brandName}] Góc nhìn ${pillar}: ${topic} (bản nháp kế hoạch ngày ${i + 1}).`,
      captionEn: `[${brandName}] ${pillar} insight: ${topic} (day ${i + 1} draft).`,
      imagePrompt: `${brandName} ${pillar} visual composition, clean lighting, aspect 4:5`,
      approvalStatus: "draft",
    };
  });

  res.json({
    workspaceId: ws,
    daysRequested: days,
    previewReturned: items.length,
    engineUsed: "local_factory",
    requiresApproval: true,
    items,
  });
});

// ─── Visual Workflow Studio, 30-Node Catalog & 20 Templates ─────────────────
platformRouter.get("/workflows/nodes", (_req, res) => {
  res.json({ total: WORKFLOW_NODE_CATALOG.length, nodes: WORKFLOW_NODE_CATALOG, n8nCompatible: false });
});

platformRouter.get("/workflows/templates", (_req, res) => {
  res.json({ total: WORKFLOW_TEMPLATES.length, templates: WORKFLOW_TEMPLATES });
});

platformRouter.post("/workflows/templates/:templateId/instantiate", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const brandId = String((req.body as { brandId?: string }).brandId || "default");
  const wf = instantiateTemplate(req.params.templateId, ws, brandId);
  if (!wf) {
    res.status(404).json({ error: "Template not found." });
    return;
  }
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  bucket.workflows.unshift(wf);
  defaultPlatformStore.persist();
  res.status(201).json({ workflow: wf });
});

platformRouter.get("/workflows", (req, res) => {
  ensurePilotSeeded();
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  res.json({ workflows: bucket.workflows, runs: bucket.workflowRuns });
});

platformRouter.post("/workflows", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as Partial<WorkflowDefinitionRecord>;
  const now = new Date().toISOString();
  const wf: WorkflowDefinitionRecord = {
    workflowId: body.workflowId || `wf_${Date.now().toString(36)}`,
    workspaceId: ws,
    brandId: body.brandId || "default",
    name: body.name?.trim() || "Untitled Workflow",
    description: body.description || "",
    category: body.category || "Custom",
    version: body.version ?? 1,
    status: body.status || "draft",
    triggerType: body.triggerType || "manual",
    cronExpression: body.cronExpression,
    nodes: Array.isArray(body.nodes) ? body.nodes : [],
    edges: Array.isArray(body.edges) ? body.edges : [],
    createdAt: now,
    updatedAt: now,
  };
  const existingIdx = bucket.workflows.findIndex((w) => w.workflowId === wf.workflowId);
  if (existingIdx >= 0) {
    wf.version = bucket.workflows[existingIdx].version + 1;
    bucket.workflows[existingIdx] = wf;
  } else {
    bucket.workflows.unshift(wf);
  }
  defaultPlatformStore.persist();
  res.status(201).json({ workflow: wf, validationErrors: validateWorkflowDefinition(wf) });
});

platformRouter.post("/workflows/:workflowId/validate", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const wf = defaultPlatformStore.ensureWorkspace(ws).workflows.find((w) => w.workflowId === req.params.workflowId);
  if (!wf) {
    res.status(404).json({ error: "Workflow not found." });
    return;
  }
  const errors = validateWorkflowDefinition(wf);
  res.json({ valid: errors.length === 0, errors });
});

platformRouter.post("/workflows/:workflowId/execute", async (req, res) => {
  try {
    const ws = resolveWs(req, res);
  if (!ws) return;
    const body = req.body as {
      executionMode?: PlatformExecutionMode;
      idempotencyKey?: string;
      triggerPayload?: Record<string, unknown>;
      resumeRunId?: string;
      approvalDecision?: { approved: boolean; approvedBy: string };
    };
    const result = await defaultDurableWorkflowEngine.executeWorkflow({
      workspaceId: ws,
      workflowId: req.params.workflowId,
      executionMode: body.executionMode,
      idempotencyKey: body.idempotencyKey,
      triggerPayload: body.triggerPayload,
      resumeRunId: body.resumeRunId,
      approvalDecision: body.approvalDecision,
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Execution failed" });
  }
});

platformRouter.post("/workflows/test-node", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as { type?: string; config?: Record<string, unknown>; input?: Record<string, unknown>; executionMode?: PlatformExecutionMode };
  if (!body.type) {
    res.status(400).json({ error: "node type is required." });
    return;
  }
  const result = await executeWorkflowNode(body.type, {
    workspaceId: ws,
    executionMode: body.executionMode ?? "DEMO",
    config: body.config ?? {},
    input: body.input ?? {},
  });
  res.json({ result });
});

platformRouter.post("/workflows/runs/:runId/cancel", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const run = defaultDurableWorkflowEngine.cancelRun(ws, req.params.runId);
  if (!run) {
    res.status(404).json({ error: "Run not found." });
    return;
  }
  res.json({ run });
});

platformRouter.post("/workflows/webhook/:workflowId", async (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const secret = (process.env.INBOUND_WEBHOOK_SECRET || "").trim();
  if (shouldVerifyWebhookSignature(bucket.settings.executionMode)) {
    if (!secret) {
      res.status(401).json({ error: "INBOUND_WEBHOOK_SECRET must be configured for LIVE mode webhooks." });
      return;
    }
    const sig = String(req.headers["x-socivi-signature"] || req.headers["x-socialflow-signature"] || "");
    if (!verifyHmacWebhookSignature(JSON.stringify(req.body ?? {}), secret, sig)) {
      res.status(401).json({ error: "Invalid HMAC webhook signature." });
      return;
    }
  }
  try {
    const result = await defaultDurableWorkflowEngine.executeWorkflow({
      workspaceId: ws,
      workflowId: req.params.workflowId,
      triggerPayload: (req.body ?? {}) as Record<string, unknown>,
      idempotencyKey: typeof req.headers["x-idempotency-key"] === "string" ? req.headers["x-idempotency-key"] : undefined,
    });
    res.json({
      ...result,
      signatureVerified: Boolean(secret),
      signatureStatus: secret ? "verified" : "unconfigured_non_live_only",
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Webhook trigger failed" });
  }
});

// ─── Ecosystem Integrations (8 Systems) ─────────────────────────────────────
platformRouter.get("/ecosystem", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  if (bucket.ecosystemIntegrations.length === 0) {
    bucket.ecosystemIntegrations.push(...createDefaultEcosystemRecords(ws));
    defaultPlatformStore.persist();
  }
  res.json({ catalog: ECOSYSTEM_CATALOG, integrations: bucket.ecosystemIntegrations });
});

platformRouter.post("/ecosystem/:systemKey/api-key", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  if (bucket.ecosystemIntegrations.length === 0) {
    bucket.ecosystemIntegrations.push(...createDefaultEcosystemRecords(ws));
  }
  const rec = bucket.ecosystemIntegrations.find((e) => e.systemKey === req.params.systemKey);
  if (!rec) {
    res.status(404).json({ error: "Ecosystem adapter not found." });
    return;
  }
  const { rawKey, prefix, hash } = generateScopedApiKey(bucket.settings.executionMode);
  rec.apiKeyPrefix = prefix;
  rec.apiKeyHash = hash;
  rec.status = bucket.settings.executionMode === "LIVE" ? "contract_configured" : "mock_sandbox";
  rec.updatedAt = new Date().toISOString();
  defaultPlatformStore.persist();
  res.json({
    integration: { ...rec, apiKeyHash: undefined },
    oneTimeApiKey: rawKey,
    warning: "Store this API key safely; only its SHA-256 hash is kept server-side.",
  });
});

platformRouter.post("/ecosystem/:systemKey/test-webhook", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const rec = bucket.ecosystemIntegrations.find((e) => e.systemKey === req.params.systemKey);
  if (!rec) {
    res.status(404).json({ error: "Ecosystem adapter not found." });
    return;
  }
  const eventType = String((req.body as { eventType?: string }).eventType || "ping.test");
  const payload = JSON.stringify({ eventType, workspaceId: ws, at: new Date().toISOString() });
  const signature = signWebhookPayload(payload, process.env.INBOUND_WEBHOOK_SECRET || "sandbox-preview-secret");
  const log = {
    deliveryId: `dlv_${Date.now()}`,
    eventType,
    status: "simulated" as const,
    httpStatus: 200,
    at: new Date().toISOString(),
    message: `Mock contract event signed (${signature.slice(0, 18)}...). No external system was called.`,
  };
  rec.deliveryLogs.unshift(log);
  rec.lastDeliveryAt = log.at;
  defaultPlatformStore.persist();
  res.json({ delivery: log });
});

// ─── ROAR Coffee Pilot Seed ─────────────────────────────────────────────────
platformRouter.post("/pilot/roar/seed", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = seedRoarCoffeePilot(defaultPlatformStore);
  res.json({
    workspaceId: ROAR_PILOT_WORKSPACE_ID,
    executionMode: bucket.settings.executionMode,
    series: ROAR_CONTENT_SERIES,
    contentCount: bucket.contentItems.length,
    mediaCount: bucket.mediaAssets.length,
    workflowCount: bucket.workflows.length,
  });
});

// ─── Media Storage Adapters & Validation (MP05) ─────────────────────────────
platformRouter.get("/media/storage-adapters", (_req, res) => {
  res.json({
    adapters: listMediaStorageAdapters(),
    watermarkPresets: WATERMARK_PRESETS,
  });
});

platformRouter.post("/media/validate", (req, res) => {
  const body = req.body as {
    filename?: string;
    mimeType?: string;
    sizeBytes?: number;
    aspectRatio?: string;
    expectedSha256?: string;
    expectedSlotRatio?: "4:5" | "1:1" | "9:16" | "16:9";
  };
  res.json(
    validateMediaAssetUpload({
      filename: String(body.filename || ""),
      mimeType: String(body.mimeType || ""),
      sizeBytes: Number(body.sizeBytes ?? 0),
      aspectRatio: body.aspectRatio,
      expectedSha256: body.expectedSha256,
      expectedSlotRatio: body.expectedSlotRatio,
    }),
  );
});

// ─── Backup & Restore (MP03) ────────────────────────────────────────────────
platformRouter.get("/backup", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(defaultPlatformStore.exportBackupSnapshot(ws));
});

platformRouter.post("/restore", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  try {
    const result = defaultPlatformStore.restoreBackupSnapshot(ws, req.body);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Restore failed." });
  }
});

// ─── Scheduler Health & Honest Disclosure (MP03) ────────────────────────────
let lastPlatformTickIso: string | null = null;
const platformTickTimestamps: number[] = [];

platformRouter.get("/scheduler/health", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const storeStatus = defaultPlatformStore.getStatus();
  const status = evaluateSchedulerAdapterStatus({
    lastCronExecution: lastPlatformTickIso,
    lastSuccessfulExecution: lastPlatformTickIso,
    previousRunTimestamps: platformTickTimestamps.slice(-20),
    overdueJobs: bucket.workflowRuns.filter((r) => r.status === "queued" || r.status === "retrying").length,
    maxDelayMs: 0,
    backlogRemaining: bucket.workflowRuns.filter((r) => r.status === "queued").length,
    workerStopped: false,
    queueStorage: {
      backend: storeStatus.firestoreConfigured ? "firestore" : storeStatus.durable ? "file-atomic" : "memory-ephemeral",
      code: storeStatus.firestoreConfigured ? "FIRESTORE_READY" : storeStatus.durable ? "FILE_READY" : "MEMORY_READY",
      durable: storeStatus.durable || storeStatus.firestoreConfigured,
      configurationRequired: !storeStatus.durable && !storeStatus.firestoreConfigured,
      filePath: null,
      databaseId: null,
      emulatorActive: Boolean(process.env.FIRESTORE_EMULATOR_HOST),
      lastPersistedAt: storeStatus.lastPersistedAt,
      lastError: storeStatus.lastError,
      message: storeStatus.warning || "OK",
    },
  });
  res.json({
    workspaceId: ws,
    workspaceTimezone: bucket.settings.timezone || "Asia/Ho_Chi_Minh",
    lastHeartbeat: lastPlatformTickIso,
    scheduler: status,
  });
});

// ─── Vercel Cron / External Scheduler Short-Batch Tick ──────────────────────
platformRouter.all("/scheduler/tick", async (req, res) => {
  if (!isCronTickAuthorized(req.headers.authorization)) {
    res.status(401).json({ error: "Unauthorized cron tick." });
    return;
  }
  const nowMs = Date.now();
  const processed = await defaultDurableWorkflowEngine.processDueRunsBatch(undefined, 5);
  lastPlatformTickIso = new Date(nowMs).toISOString();
  platformTickTimestamps.push(nowMs);
  if (platformTickTimestamps.length > 50) platformTickTimestamps.shift();
  res.json({
    status: "ok",
    processedCount: processed.length,
    runs: processed.map((r) => ({ runId: r.runId, status: r.status })),
    timestamp: lastPlatformTickIso,
  });
});
