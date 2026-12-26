/**
 * SOCIVI V2.4.0-rc.1 — Operational Excellence, Content Factory & Multi-Brand Command Center Routes
 * Mounted under `/api/socivi/v24`.
 *
 * Covers MP31–MP40:
 * - MP31: Data Health Dashboard & idempotent dry-run migrations (v2 -> v3 -> v4)
 * - MP32: Real authorized Command Center KPI summary (window + brand filtered, zero fake metrics)
 * - MP33: Smart Content Factory batch importer (explicit merge/update/skip/create_new + rollback)
 * - MP35: Campaign Planner Pro (7/30/90/365 days, duplicate, conflict detection)
 * - MP36: Manual Publishing Workbench (persisted confirmations, duplicate guard, destination-scoped)
 * - MP37: Centralized Approval Center (maker-checker separation, bulk partial success, reapproval)
 * - MP38: Brand Knowledge Base (7 categories, honest rule_based labeling)
 * - MP39: All 15 TIM Ecosystem pilot brand templates (DEMO_ONLY / CONFIGURATION_REQUIRED)
 * - MP40: Persisted scheduler worker heartbeats + quiet-hours check
 */
import express from "express";
import {
  createRateLimiter,
  isCronTickAuthorized,
  resolveVerifiedWorkspace,
} from "../middleware/workspaceGuard";
import { defaultPlatformStore, type ContentMasterItem } from "../persistence/workspacePlatformStore";
import {
  defaultRepositoryBundle,
  executeSchemaMigration,
  SOCIVI_COLLECTIONS,
} from "../persistence/repositories";
import { defaultV24OperationalStore } from "../persistence/v24OperationalStore";
import { findOrphanMediaAssets } from "../services/mediaStorageAdapters";
import { buildManualPublishPackage } from "../integrations/social/extendedProviders";
import { getSchedulerPauseState, isWithinQuietHours } from "../scheduler/schedulerAdapter";
import { ECOSYSTEM_PILOT_TEMPLATES } from "../services/ecosystemPilotTemplates";
import { WORKFLOW_TEMPLATES } from "../workflows/workflowTemplates";

export const sociviV24Router = express.Router();

const v24RateLimiter = createRateLimiter({ maxRequests: 180, windowMs: 60_000, prefix: "socivi_v24" });
sociviV24Router.use(v24RateLimiter);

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

function normalizeWindowStart(windowKey: string): number | null {
  const now = Date.now();
  if (windowKey === "today") return now - 24 * 60 * 60 * 1000;
  if (windowKey === "week") return now - 7 * 24 * 60 * 60 * 1000;
  if (windowKey === "month") return now - 30 * 24 * 60 * 60 * 1000;
  return null;
}

// ─── MP31: Data Health Dashboard & Dry-Run Migrations ───────────────────────
sociviV24Router.get("/data-health", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const opsHealth = defaultV24OperationalStore.getHealthSummary(ws);
  const platformStatus = defaultPlatformStore.getStatus();

  const integrityWarnings: string[] = [];
  if (!defaultRepositoryBundle.durable) {
    integrityWarnings.push(
      "Repository bundle is currently non-durable; configure Firestore before enabling LIVE mode.",
    );
  }
  if (!opsHealth.durable) {
    integrityWarnings.push(
      "Operational store is running in ephemeral memory (demo_memory) on this runtime.",
    );
  }
  const orphanMediaCount = findOrphanMediaAssets(bucket.mediaAssets).length;
  if (orphanMediaCount > 0) {
    integrityWarnings.push(`${orphanMediaCount} media asset(s) are not linked to any content item.`);
  }

  res.json({
    version: "2.12.0-rc.1",
    billingEnabled: false,
    workspaceId: ws,
    checkedAt: new Date().toISOString(),
    authoritativeStores: {
      repositories: {
        backend: defaultRepositoryBundle.backend,
        durable: defaultRepositoryBundle.durable,
        liveExecutionAllowed: defaultRepositoryBundle.liveExecutionAllowed,
        configurationWarning: defaultRepositoryBundle.configurationWarning,
        collections: [...SOCIVI_COLLECTIONS],
      },
      platformStore: platformStatus,
      operationalStore: opsHealth,
    },
    workspaceCounts: {
      brands: bucket.brands.length,
      contentItems: bucket.contentItems.length,
      mediaAssets: bucket.mediaAssets.length,
      workflows: bucket.workflows.length,
      workflowRuns: bucket.workflowRuns.length,
      auditLogs: bucket.auditLogs.length,
      ...opsHealth.counts,
    },
    integrityWarnings,
  });
});

sociviV24Router.post("/migrations/dry-run", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as { fromVersion?: number; toVersion?: number };
  const fromVersion = Number.isFinite(Number(body.fromVersion)) ? Number(body.fromVersion) : 2;
  const toVersion = Number.isFinite(Number(body.toVersion)) ? Number(body.toVersion) : 4;

  const sourceDocs = bucket.contentItems.map((c) => ({ ...c })) as Array<Record<string, unknown>>;
  const result = executeSchemaMigration({
    sourceDocs,
    fromVersion,
    toVersion,
    dryRun: true,
  });

  const note = `Dry-run report generated for ${sourceDocs.length} content docs (v${fromVersion} -> v${toVersion}). Historical data preserved.`;
  defaultV24OperationalStore.recordMigrationLog({
    fromVersion,
    toVersion,
    at: new Date().toISOString(),
    mode: "dry_run",
    note,
  });

  res.json({
    ok: true,
    dryRun: true,
    nonDestructive: true,
    workspaceId: ws,
    fromVersion,
    toVersion,
    plan: result.plan,
    docsInspected: result.migratedDocs.length,
    backupSnapshotCount: result.backupSnapshot.length,
    note,
  });
});

// ─── MP32: Real Authorized Command Center KPI Summary ───────────────────────
sociviV24Router.get("/command-center/summary", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const brandId = typeof req.query.brandId === "string" && req.query.brandId.trim() ? req.query.brandId.trim() : null;
  const windowKey = typeof req.query.window === "string" ? req.query.window : "month";
  const sinceMs = normalizeWindowStart(windowKey);

  const items = bucket.contentItems.filter((item) => {
    if (brandId && item.brandId !== brandId) return false;
    if (sinceMs !== null) {
      const refMs = Date.parse(item.updatedAt || item.createdAt || "");
      if (Number.isFinite(refMs) && refMs < sinceMs) return false;
    }
    return true;
  });

  const approvals = defaultV24OperationalStore
    .listApprovals(ws)
    .filter((a) => (!brandId || a.brandId === brandId));
  const campaigns = defaultV24OperationalStore
    .listCampaignPlans(ws)
    .filter((c) => (!brandId || c.brandId === brandId));
  const manualConfirmations = defaultV24OperationalStore.listManualConfirmations(ws);
  const orphanMediaCount = findOrphanMediaAssets(
    brandId ? bucket.mediaAssets.filter((m) => m.brandId === brandId) : bucket.mediaAssets,
  ).length;

  const missingMediaCount = items.filter(
    (c) => (c.matchedMediaIds?.length ?? 0) === 0 && (c.mediaFilenames?.length ?? 0) === 0,
  ).length;
  const failedJobsCount = bucket.workflowRuns.filter(
    (r) => r.status === "failed" || r.status === "dead_letter",
  ).length;

  res.json({
    version: "2.12.0-rc.1",
    workspaceId: ws,
    brandId,
    window: windowKey,
    executionMode: bucket.settings.executionMode,
    dataHonesty: "REAL_WORKSPACE_RECORDS",
    measuredAt: new Date().toISOString(),
    kpis: {
      totalContent: items.length,
      drafts: items.filter((c) => c.approvalStatus === "draft").length,
      scheduled: items.filter((c) => c.publishStatus === "scheduled").length,
      pendingApprovals:
        approvals.filter((a) => a.status === "PENDING").length +
        items.filter((c) => c.approvalStatus === "pending_approval").length,
      failedJobs: failedJobsCount,
      missingMedia: missingMediaCount,
      orphanMedia: orphanMediaCount,
      activeCampaigns: campaigns.filter((c) => c.status === "ACTIVE").length,
      totalCampaignPlans: campaigns.length,
      manualConfirmations: manualConfirmations.length,
      activeWorkflows: bucket.workflows.filter((w) => w.status === "active").length,
      workflowTemplatesAvailable: WORKFLOW_TEMPLATES.length,
    },
    brands: bucket.brands.map((b) => ({ brandId: b.brandId, name: b.name })),
  });
});

// ─── MP33: Smart Content Factory Batch Importer (Merge / Update / Skip / Create) ─
interface FactoryImportRowInput {
  contentCode: string;
  title?: string;
  captionVi?: string;
  captionEn?: string;
  campaign?: string;
  series?: string;
  pillar?: string;
  brandId?: string;
  targetChannels?: string[];
  mediaFilenames?: string[];
  tags?: string[];
}

sociviV24Router.post("/content-factory/import", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as {
    sourceType?: string;
    policy?: "merge" | "update" | "skip" | "create_new";
    rows?: FactoryImportRowInput[];
  };

  const rows = Array.isArray(body.rows) ? body.rows : [];
  if (rows.length === 0) {
    res.status(400).json({ error: "rows must be a non-empty array." });
    return;
  }
  if (rows.length > 50) {
    res.status(400).json({ error: "Batch size limit exceeded: maximum 50 rows per request." });
    return;
  }

  const policy: "merge" | "update" | "skip" | "create_new" =
    body.policy === "update" || body.policy === "skip" || body.policy === "create_new"
      ? body.policy
      : "merge";

  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const now = new Date().toISOString();
  const batchId = `cf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;
  const createdContentIds: string[] = [];
  const itemResults: Array<{ row: number; contentCode: string; action: string; id?: string; message?: string }> = [];

  rows.forEach((raw, idx) => {
    const code = String(raw?.contentCode || "").trim().toUpperCase();
    if (!code) {
      errorCount += 1;
      itemResults.push({ row: idx + 1, contentCode: "", action: "error", message: "Missing contentCode." });
      return;
    }

    const existing = bucket.contentItems.find((c) => c.contentCode.toUpperCase() === code);

    if (existing && policy === "skip") {
      skippedCount += 1;
      itemResults.push({ row: idx + 1, contentCode: code, action: "skipped", id: existing.id });
      return;
    }

    if (existing && (policy === "merge" || policy === "update")) {
      if (policy === "update") {
        if (raw.title !== undefined) existing.title = String(raw.title).trim();
        if (raw.captionVi !== undefined) existing.captionVi = String(raw.captionVi);
        if (raw.captionEn !== undefined) existing.captionEn = String(raw.captionEn);
        if (raw.campaign !== undefined) existing.campaign = String(raw.campaign);
        if (raw.series !== undefined) existing.series = String(raw.series);
        if (raw.pillar !== undefined) existing.pillar = String(raw.pillar);
        if (Array.isArray(raw.targetChannels)) existing.targetChannels = raw.targetChannels.map(String);
        if (Array.isArray(raw.mediaFilenames)) existing.mediaFilenames = raw.mediaFilenames.map(String);
        if (Array.isArray(raw.tags)) existing.tags = raw.tags.map(String);
      } else {
        // Non-destructive merge: only fill empty fields and union arrays
        if (!existing.title && raw.title) existing.title = String(raw.title).trim();
        if (!existing.captionVi && raw.captionVi) existing.captionVi = String(raw.captionVi);
        if (!existing.captionEn && raw.captionEn) existing.captionEn = String(raw.captionEn);
        if (!existing.campaign && raw.campaign) existing.campaign = String(raw.campaign);
        if (!existing.series && raw.series) existing.series = String(raw.series);
        if (!existing.pillar && raw.pillar) existing.pillar = String(raw.pillar);
        if (Array.isArray(raw.targetChannels)) {
          existing.targetChannels = Array.from(new Set([...existing.targetChannels, ...raw.targetChannels.map(String)]));
        }
        if (Array.isArray(raw.mediaFilenames)) {
          existing.mediaFilenames = Array.from(new Set([...existing.mediaFilenames, ...raw.mediaFilenames.map(String)]));
        }
        if (Array.isArray(raw.tags)) {
          existing.tags = Array.from(new Set([...existing.tags, ...raw.tags.map(String)]));
        }
      }
      existing.version += 1;
      existing.updatedAt = now;
      existing.versionHistory.push({
        version: existing.version,
        at: now,
        actor: "content_factory",
        note: `Batch ${batchId} (${policy})`,
        snapshotTitle: existing.title,
      });
      updatedCount += 1;
      itemResults.push({ row: idx + 1, contentCode: code, action: policy === "merge" ? "merged" : "updated", id: existing.id });
      return;
    }

    const effectiveCode =
      existing && policy === "create_new"
        ? `${code}_${Math.random().toString(36).slice(2, 5).toUpperCase()}`
        : code;
    const newId = `cnt_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
    const newItem: ContentMasterItem = {
      id: newId,
      contentCode: effectiveCode,
      workspaceId: ws,
      brandId: String(raw.brandId || bucket.brands[0]?.brandId || "default-brand"),
      campaign: String(raw.campaign || "Default Campaign"),
      series: String(raw.series || effectiveCode.replace(/[0-9]/g, "") || "GENERAL"),
      pillar: String(raw.pillar || "General"),
      title: String(raw.title || effectiveCode).trim(),
      captionVi: String(raw.captionVi || ""),
      captionEn: String(raw.captionEn || ""),
      otherLanguages: {},
      imagePrompt: "",
      videoPrompt: "",
      mediaFilenames: Array.isArray(raw.mediaFilenames) ? raw.mediaFilenames.map(String) : [],
      matchedMediaIds: [],
      targetChannels: Array.isArray(raw.targetChannels) ? raw.targetChannels.map(String) : ["facebook_pages"],
      scheduledAt: null,
      timezone: bucket.settings.timezone || "Asia/Ho_Chi_Minh",
      approvalStatus: "draft",
      publishStatus: "unscheduled",
      externalPostIds: {},
      metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
      tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
      version: 1,
      versionHistory: [{ version: 1, at: now, actor: "content_factory", note: `Created by batch ${batchId}`, snapshotTitle: String(raw.title || effectiveCode).trim() }],
      importBatchId: batchId,
      createdAt: now,
      updatedAt: now,
    };
    bucket.contentItems.unshift(newItem);
    createdContentIds.push(newId);
    createdCount += 1;
    itemResults.push({ row: idx + 1, contentCode: effectiveCode, action: "created", id: newId });
  });

  defaultPlatformStore.appendAudit(
    ws,
    "content_factory",
    "content_factory.batch_imported",
    `Batch ${batchId} (${policy}): created=${createdCount}, updated=${updatedCount}, skipped=${skippedCount}, errors=${errorCount}`,
  );
  defaultPlatformStore.persist();

  const batchRecord = {
    batchId,
    workspaceId: ws,
    sourceType: String(body.sourceType || "json_batch").slice(0, 40),
    policy,
    totalRows: rows.length,
    createdCount,
    updatedCount,
    skippedCount,
    errorCount,
    createdContentIds,
    rolledBack: false,
    createdAt: now,
  };
  defaultV24OperationalStore.recordFactoryBatch(batchRecord);

  res.status(201).json({ ok: true, batch: batchRecord, results: itemResults });
});

sociviV24Router.get("/content-factory/batches", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({ items: defaultV24OperationalStore.listFactoryBatches(ws) });
});

sociviV24Router.post("/content-factory/rollback", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const batchId = String((req.body as { batchId?: string }).batchId || "").trim();
  if (!batchId) {
    res.status(400).json({ error: "batchId is required." });
    return;
  }
  const batch = defaultV24OperationalStore.markFactoryBatchRolledBack(ws, batchId);
  if (!batch) {
    res.status(404).json({ error: "Factory batch not found in workspace." });
    return;
  }
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const removeSet = new Set(batch.createdContentIds);
  const before = bucket.contentItems.length;
  bucket.contentItems = bucket.contentItems.filter((c) => !removeSet.has(c.id));
  const removedCount = before - bucket.contentItems.length;
  defaultPlatformStore.appendAudit(
    ws,
    "content_factory",
    "content_factory.batch_rolled_back",
    `Rolled back batch ${batchId}: removed ${removedCount} newly created item(s).`,
  );
  defaultPlatformStore.persist();
  res.json({ ok: true, batch, removedCount });
});

// ─── MP36: Manual Publishing Workbench (Persisted + Duplicate Guard) ────────
sociviV24Router.get("/publishing/manual-queue", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const confirmations = defaultV24OperationalStore.listManualConfirmations(ws);

  const queue = bucket.contentItems.map((item) => {
    const channels = item.targetChannels.length > 0 ? item.targetChannels : ["facebook_pages"];
    const destinationStates = channels.map((ch) => {
      const confirmed = confirmations.find((c) => c.contentId === item.id && c.channel === ch);
      const hasProviderId = Boolean(item.externalPostIds[`${ch}:verified`]);
      const state = hasProviderId
        ? "PROVIDER_VERIFIED"
        : confirmed
          ? "MANUAL_REPORTED"
          : item.approvalStatus === "approved"
            ? "READY_FOR_MANUAL"
            : "CONFIGURATION_REQUIRED";
      return {
        channel: ch,
        state,
        publishedUrl: confirmed?.publishedUrl ?? null,
        confirmedAt: confirmed?.confirmedAt ?? null,
        confirmedBy: confirmed?.confirmedBy ?? null,
      };
    });
    return {
      contentId: item.id,
      contentCode: item.contentCode,
      title: item.title,
      brandId: item.brandId,
      campaign: item.campaign,
      approvalStatus: item.approvalStatus,
      scheduledAt: item.scheduledAt,
      captionVi: item.captionVi,
      captionEn: item.captionEn,
      tags: item.tags,
      mediaFilenames: item.mediaFilenames,
      destinationStates,
    };
  });

  res.json({
    workspaceId: ws,
    totalItems: queue.length,
    queue,
    confirmations,
    durable: defaultV24OperationalStore.durable,
  });
});

sociviV24Router.post("/publishing/manual-confirm", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as {
    contentId?: string;
    channel?: string;
    publishedUrl?: string;
    notes?: string;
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
  const result = defaultV24OperationalStore.recordManualConfirmation({
    workspaceId: ws,
    contentId: item.id,
    contentCode: item.contentCode,
    channel: body.channel,
    publishedUrl: body.publishedUrl?.trim() || null,
    notes: String(body.notes || "").slice(0, 400),
    confirmedBy: actor,
  });

  if (!result.ok) {
    res.status(409).json({
      ok: false,
      duplicate: Boolean(result.duplicate),
      error: result.error,
      existing: result.confirmation,
    });
    return;
  }

  // Destination-scoped ONLY — never marks all channels or provider_verified
  item.externalPostIds[`${body.channel}:MANUAL_REPORTED`] =
    result.confirmation!.publishedUrl || result.confirmation!.id;
  item.updatedAt = result.confirmation!.confirmedAt;
  defaultPlatformStore.appendAudit(
    ws,
    actor,
    "publish.manual_confirmed_v24",
    `${item.contentCode} confirmed manually on ${body.channel} only (MANUAL_REPORTED, not PROVIDER_VERIFIED).`,
  );
  defaultPlatformStore.persist();

  res.status(201).json({
    ok: true,
    verificationType: "MANUAL_REPORTED",
    providerVerified: false,
    durable: defaultV24OperationalStore.durable,
    confirmation: result.confirmation,
  });
});

sociviV24Router.post("/publishing/manual-package", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as { contentId?: string; channel?: string };
  if (!body.contentId || !body.channel) {
    res.status(400).json({ error: "contentId and channel are required." });
    return;
  }
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const item = bucket.contentItems.find((c) => c.id === body.contentId);
  if (!item) {
    res.status(404).json({ error: "Content item not found in workspace." });
    return;
  }
  const pkg = buildManualPublishPackage({
    contentCode: item.contentCode,
    channel: body.channel,
    title: item.title,
    caption: item.captionVi || item.captionEn || item.title,
    hashtags: item.tags,
    mediaFilenames: item.mediaFilenames,
    scheduledHint: item.scheduledAt,
  });
  res.json({
    ok: true,
    channel: body.channel,
    contentCode: item.contentCode,
    package: pkg,
    metadata: {
      workspaceId: ws,
      brandId: item.brandId,
      campaign: item.campaign,
      scheduledAt: item.scheduledAt,
      approvalStatus: item.approvalStatus,
      verificationState: "READY_FOR_MANUAL",
    },
  });
});

// ─── MP37: Centralized Approval Center (Maker-Checker + Bulk Partial) ───────
sociviV24Router.get("/approvals", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({
    workspaceId: ws,
    durable: defaultV24OperationalStore.durable,
    items: defaultV24OperationalStore.listApprovals(ws),
  });
});

sociviV24Router.post("/approvals/request", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as {
    contentId?: string;
    brandId?: string;
    campaignId?: string;
    contentCode?: string;
    title?: string;
    contentVersion?: number;
    stage?: "single_stage" | "brand_review" | "campaign_review";
    requestedBy?: string;
    assignedTo?: string;
    dueDate?: string | null;
    makerCheckerRequired?: boolean;
  };
  if (!body.contentId || !body.title) {
    res.status(400).json({ error: "contentId and title are required." });
    return;
  }
  const record = defaultV24OperationalStore.createApprovalRequest({
    workspaceId: ws,
    brandId: String(body.brandId || "default-brand"),
    campaignId: String(body.campaignId || "default-campaign"),
    contentId: String(body.contentId),
    contentCode: String(body.contentCode || "CONTENT"),
    title: String(body.title).slice(0, 180),
    contentVersion: Number.isFinite(Number(body.contentVersion)) ? Number(body.contentVersion) : 1,
    stage: body.stage || "single_stage",
    requestedBy: String(body.requestedBy || "creator").slice(0, 80),
    assignedTo: String(body.assignedTo || "reviewer").slice(0, 80),
    dueDate: body.dueDate ?? null,
    makerCheckerRequired: body.makerCheckerRequired !== false,
  });
  res.status(201).json({ ok: true, item: record });
});

sociviV24Router.post("/approvals/decide", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as {
    approvalId?: string;
    actor?: string;
    decision?: "APPROVED" | "CHANGES_REQUESTED";
    comment?: string;
    currentContentVersion?: number;
  };
  if (!body.approvalId || (body.decision !== "APPROVED" && body.decision !== "CHANGES_REQUESTED")) {
    res.status(400).json({ error: "approvalId and decision (APPROVED|CHANGES_REQUESTED) are required." });
    return;
  }
  const result = defaultV24OperationalStore.decideApproval({
    workspaceId: ws,
    approvalId: body.approvalId,
    actor: String(body.actor || "reviewer").slice(0, 80),
    decision: body.decision,
    comment: body.comment ? String(body.comment).slice(0, 500) : undefined,
    currentContentVersion: body.currentContentVersion,
  });
  if (!result.ok) {
    const status = result.code === "NOT_FOUND" ? 404 : 409;
    res.status(status).json(result);
    return;
  }
  res.json(result);
});

sociviV24Router.post("/approvals/bulk-decide", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as {
    approvalIds?: string[];
    actor?: string;
    decision?: "APPROVED" | "CHANGES_REQUESTED";
    comment?: string;
  };
  const ids = Array.isArray(body.approvalIds) ? body.approvalIds.slice(0, 50) : [];
  if (ids.length === 0 || (body.decision !== "APPROVED" && body.decision !== "CHANGES_REQUESTED")) {
    res.status(400).json({ error: "approvalIds (non-empty) and decision are required." });
    return;
  }
  const actor = String(body.actor || "reviewer").slice(0, 80);
  const results = ids.map((id) => {
    const out = defaultV24OperationalStore.decideApproval({
      workspaceId: ws,
      approvalId: id,
      actor,
      decision: body.decision!,
      comment: body.comment ? String(body.comment).slice(0, 500) : undefined,
    });
    return { approvalId: id, ok: out.ok, code: out.code ?? null, error: out.error ?? null };
  });
  const succeeded = results.filter((r) => r.ok).length;
  res.json({
    ok: succeeded > 0,
    partialSuccess: succeeded > 0 && succeeded < results.length,
    succeededCount: succeeded,
    failedCount: results.length - succeeded,
    results,
  });
});

// ─── MP35: Campaign Planner Pro ─────────────────────────────────────────────
sociviV24Router.get("/campaigns", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({
    workspaceId: ws,
    durable: defaultV24OperationalStore.durable,
    items: defaultV24OperationalStore.listCampaignPlans(ws),
  });
});

sociviV24Router.post("/campaigns", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as {
    brandId?: string;
    name?: string;
    horizon?: "daily" | "weekly" | "monthly" | "quarterly" | "annual";
    durationDays?: 7 | 30 | 90 | 365;
    objective?: string;
    targetAudience?: string;
    pillars?: string[];
    series?: string[];
    channels?: string[];
    postsPerDay?: number;
    budgetAmount?: number | null;
    budgetCurrency?: string;
    owner?: string;
    startDate?: string;
    approvalRequired?: boolean;
    recurring?: boolean;
    evergreen?: boolean;
    status?: "DRAFT" | "ACTIVE" | "PAUSED" | "COMPLETED";
  };
  if (!body.name || !body.startDate) {
    res.status(400).json({ error: "name and startDate are required." });
    return;
  }
  const durationDays: 7 | 30 | 90 | 365 =
    body.durationDays === 7 || body.durationDays === 30 || body.durationDays === 90 || body.durationDays === 365
      ? body.durationDays
      : 30;
  const startMs = Date.parse(body.startDate);
  if (!Number.isFinite(startMs)) {
    res.status(400).json({ error: "startDate must be a valid ISO date string." });
    return;
  }
  const endDate = new Date(startMs + (durationDays - 1) * 86_400_000).toISOString().slice(0, 10);
  const record = defaultV24OperationalStore.createCampaignPlan({
    workspaceId: ws,
    brandId: String(body.brandId || "default-brand"),
    name: String(body.name).slice(0, 140),
    horizon: body.horizon || "monthly",
    durationDays,
    objective: String(body.objective || "").slice(0, 300),
    targetAudience: String(body.targetAudience || "").slice(0, 200),
    pillars: Array.isArray(body.pillars) ? body.pillars.map(String) : [],
    series: Array.isArray(body.series) ? body.series.map(String) : [],
    channels: Array.isArray(body.channels) && body.channels.length > 0 ? body.channels.map(String) : ["facebook_pages"],
    postsPerDay: Math.max(1, Math.min(10, Number(body.postsPerDay ?? 1))),
    budgetAmount: typeof body.budgetAmount === "number" ? body.budgetAmount : null,
    budgetCurrency: String(body.budgetCurrency || "VND"),
    owner: String(body.owner || "marketing_lead").slice(0, 80),
    startDate: new Date(startMs).toISOString().slice(0, 10),
    endDate,
    approvalRequired: body.approvalRequired !== false,
    recurring: Boolean(body.recurring),
    evergreen: Boolean(body.evergreen),
    status: body.status || "DRAFT",
  });
  res.status(201).json({ ok: true, item: record });
});

sociviV24Router.post("/campaigns/:id/duplicate", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const copy = defaultV24OperationalStore.duplicateCampaignPlan(ws, req.params.id);
  if (!copy) {
    res.status(404).json({ error: "Campaign plan not found in workspace." });
    return;
  }
  res.status(201).json({ ok: true, item: copy });
});

sociviV24Router.get("/campaigns/conflicts", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const plans = defaultV24OperationalStore.listCampaignPlans(ws);
  const conflicts: Array<{ type: string; brandId: string; campaignA: string; campaignB: string; channel: string }> = [];
  for (let i = 0; i < plans.length; i += 1) {
    for (let j = i + 1; j < plans.length; j += 1) {
      const a = plans[i];
      const b = plans[j];
      if (a.brandId !== b.brandId) continue;
      const overlaps = a.startDate <= b.endDate && b.startDate <= a.endDate;
      if (!overlaps) continue;
      for (const ch of a.channels) {
        if (b.channels.includes(ch)) {
          conflicts.push({
            type: "OVERLAPPING_CHANNEL_SCHEDULE",
            brandId: a.brandId,
            campaignA: a.name,
            campaignB: b.name,
            channel: ch,
          });
        }
      }
    }
  }
  res.json({ workspaceId: ws, conflictCount: conflicts.length, conflicts });
});

// ─── MP38: Brand Knowledge Base (Rule-Based Labeling) ───────────────────────
sociviV24Router.get("/brand-knowledge", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const brandId = typeof req.query.brandId === "string" ? req.query.brandId : undefined;
  res.json({
    workspaceId: ws,
    sourceLabel: "rule_based",
    items: defaultV24OperationalStore.listBrandKnowledge(ws, brandId),
  });
});

sociviV24Router.post("/brand-knowledge", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as {
    id?: string;
    brandId?: string;
    category?: "guideline" | "product" | "persona" | "tone" | "approved_claim" | "prohibited_claim" | "faq";
    title?: string;
    content?: string;
    updatedBy?: string;
  };
  if (!body.title || !body.content || !body.category) {
    res.status(400).json({ error: "category, title, and content are required." });
    return;
  }
  const saved = defaultV24OperationalStore.upsertBrandKnowledge({
    id: body.id,
    workspaceId: ws,
    brandId: String(body.brandId || "default-brand"),
    category: body.category,
    title: String(body.title).slice(0, 140),
    content: String(body.content).slice(0, 2000),
    updatedBy: String(body.updatedBy || "brand_manager").slice(0, 80),
  });
  res.status(201).json({ ok: true, sourceLabel: "rule_based", item: saved });
});

// ─── MP39: 15 TIM Ecosystem Pilot Brand Templates ───────────────────────────
sociviV24Router.get("/ecosystem/pilots", (_req, res) => {
  res.json({
    total: ECOSYSTEM_PILOT_TEMPLATES.length,
    defaultMode: "DEMO_ONLY",
    defaultConnectionState: "CONFIGURATION_REQUIRED",
    pilots: ECOSYSTEM_PILOT_TEMPLATES,
  });
});

// ─── MP40: Persisted Scheduler Worker Heartbeat ─────────────────────────────
sociviV24Router.post("/scheduler/heartbeat", (req, res) => {
  const cronOk = isCronTickAuthorized(req.headers.authorization);
  if (!cronOk) {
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
  res.json({
    ok: true,
    durable: defaultV24OperationalStore.durable,
    heartbeat: record,
    pauseState: getSchedulerPauseState(),
  });
});

sociviV24Router.get("/scheduler/heartbeat", (req, res) => {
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
