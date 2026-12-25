/**
 * SOCIVI V2.5.0-rc.1 — Aggregated Dashboard, Canonical Lifecycle, Planning Gaps,
 * Manual Analytics Reporting & Authoritative Persistence Matrix Routes.
 * Mounted at `/api/socivi/v25`.
 *
 * Security & Honesty Rules:
 * - Protected by rate limiter + resolveVerifiedWorkspace on every workspace route.
 * - Replaces 14-request startup fan-out with one scoped aggregate endpoint.
 * - Zero fabricated metrics, fake API connections, or silent auto-publishing.
 * - billingEnabled strictly remains false.
 */
import express from "express";
import { createRateLimiter, resolveVerifiedWorkspace } from "../middleware/workspaceGuard";
import { defaultPlatformStore } from "../persistence/workspacePlatformStore";
import { defaultRepositoryBundle } from "../persistence/repositories";
import { defaultV24OperationalStore } from "../persistence/v24OperationalStore";
import { deriveCanonicalLifecycle, type CanonicalContentLifecycle } from "../services/contentLifecycleService";
import { ECOSYSTEM_PILOT_TEMPLATES } from "../services/ecosystemPilotTemplates";
import {
  SOCIVI_AI_AGENTS,
  SOCIVI_ECOSYSTEM_CONTRACTS,
  UNIVERSAL_CONNECT_ADAPTERS,
} from "../services/sociviOsServices";
import { WORKFLOW_TEMPLATES } from "../workflows/workflowTemplates";
import { listAllSocialProvidersWithExtended } from "../integrations/social/extendedProviders";
import { defaultSocialHubService } from "../integrations/social/socialService";
import { getSchedulerPauseState, isWithinQuietHours } from "../scheduler/schedulerAdapter";
import { findOrphanMediaAssets } from "../services/mediaStorageAdapters";

export const sociviV25Router = express.Router();

const v25RateLimiter = createRateLimiter({ maxRequests: 240, windowMs: 60_000, prefix: "socivi_v25" });
sociviV25Router.use(v25RateLimiter);

function resolveWs(req: express.Request, res: express.Response): string | null {
  return resolveVerifiedWorkspace(req, res);
}

// Manual analytics reports persist durably via defaultV24OperationalStore (MP52 / MP54)

// ─── MP45 / MP55: Single Aggregated Dashboard API ───────────────────────────
sociviV25Router.get("/dashboard", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;

  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const brandId =
    typeof req.query.brandId === "string" && req.query.brandId.trim() ? req.query.brandId.trim() : null;
  const windowParam = typeof req.query.window === "string" ? req.query.window : "month";
  const windowKey: "today" | "week" | "month" =
    windowParam === "today" || windowParam === "week" ? windowParam : "month";

  const nowMs = Date.now();
  const sinceMs =
    windowKey === "today"
      ? nowMs - 86_400_000
      : windowKey === "week"
        ? nowMs - 7 * 86_400_000
        : nowMs - 30 * 86_400_000;

  const items = bucket.contentItems.filter((item) => {
    if (brandId && item.brandId !== brandId) return false;
    const refMs = Date.parse(item.updatedAt || item.createdAt || "");
    if (Number.isFinite(refMs) && refMs < sinceMs) return false;
    return true;
  });

  const approvals = defaultV24OperationalStore
    .listApprovals(ws)
    .filter((a) => !brandId || a.brandId === brandId);
  const campaigns = defaultV24OperationalStore
    .listCampaignPlans(ws)
    .filter((c) => !brandId || c.brandId === brandId);
  const manualConfirmations = defaultV24OperationalStore.listManualConfirmations(ws);
  const heartbeats = defaultV24OperationalStore.listHeartbeats();
  const orphanMedia = findOrphanMediaAssets(
    brandId ? bucket.mediaAssets.filter((m) => m.brandId === brandId) : bucket.mediaAssets,
  ).length;

  const drafts = items.filter((c) => c.approvalStatus === "draft").length;
  const inReview =
    items.filter((c) => c.approvalStatus === "pending_approval").length +
    approvals.filter((a) => a.status === "PENDING").length;
  const scheduled = items.filter((c) => c.publishStatus === "scheduled").length;
  const failedJobs = bucket.workflowRuns.filter((r) => r.status === "failed" || r.status === "dead_letter").length;
  const missingMedia = items.filter(
    (c) => (c.matchedMediaIds?.length ?? 0) === 0 && (c.mediaFilenames?.length ?? 0) === 0,
  ).length;
  const readyToPublish = items.filter((c) => c.approvalStatus === "approved" && c.publishStatus !== "published").length;

  const tz = bucket.settings.timezone || "Asia/Ho_Chi_Minh";
  const quietHoursActive = isWithinQuietHours({ nowMs, timeZone: tz, quietStartHour: 22, quietEndHour: 7 });
  const pauseState = getSchedulerPauseState();

  const providerBundle = listAllSocialProvidersWithExtended(defaultSocialHubService.getProviderCatalog());

  const steps = [
    { id: "workspace", labelEn: "Select workspace", labelVi: "Chọn workspace", completed: true, optional: false, targetView: "overview" },
    { id: "brand", labelEn: "Configure Brand DNA", labelVi: "Thiết lập Brand DNA", completed: bucket.brands.length > 0, optional: false, targetView: "brand" },
    { id: "content", labelEn: "Create or import first post", labelVi: "Tạo hoặc nhập bài đầu tiên", completed: bucket.contentItems.length > 0, optional: false, targetView: "content" },
    { id: "media", labelEn: "Link media assets", labelVi: "Liên kết hình ảnh/video", completed: bucket.mediaAssets.length > 0, optional: true, targetView: "media" },
    { id: "publish", labelEn: "Prepare OnePost or Manual mode", labelVi: "Chuẩn bị OnePost hoặc Thủ công", completed: manualConfirmations.length > 0 || scheduled > 0, optional: true, targetView: "publish" },
  ];
  const completedCount = steps.filter((s) => s.completed).length;

  const notifications: Array<{ id: string; level: "info" | "warning" | "error"; title: string; targetView: string; at: string }> = [];
  if (failedJobs > 0) {
    notifications.push({
      id: "notif-failed-jobs",
      level: "error",
      title: `${failedJobs} failed or dead-letter workflow run(s) need attention.`,
      targetView: "workflows",
      at: new Date(nowMs).toISOString(),
    });
  }
  if (inReview > 0) {
    notifications.push({
      id: "notif-pending-approvals",
      level: "warning",
      title: `${inReview} item(s) awaiting maker-checker approval.`,
      targetView: "approvals",
      at: new Date(nowMs).toISOString(),
    });
  }
  if (orphanMedia > 0) {
    notifications.push({
      id: "notif-orphan-media",
      level: "info",
      title: `${orphanMedia} unlinked media asset(s) ready to match.`,
      targetView: "media",
      at: new Date(nowMs).toISOString(),
    });
  }
  if (!defaultRepositoryBundle.durable) {
    notifications.push({
      id: "notif-durability",
      level: "warning",
      title: "Cloud Firestore durability is not yet active; LIVE execution stays locked.",
      targetView: "settings",
      at: new Date(nowMs).toISOString(),
    });
  }

  const contentGapsDetected = scheduled === 0 && campaigns.filter((c) => c.status === "ACTIVE").length === 0;

  res.json({
    version: "2.11.0-rc.1",
    billingEnabled: false,
    workspaceId: ws,
    brandId,
    window: windowKey,
    executionMode: bucket.settings.executionMode,
    timezone: tz,
    store: {
      backend: defaultRepositoryBundle.backend,
      durable: defaultRepositoryBundle.durable,
      liveExecutionAllowed: defaultRepositoryBundle.liveExecutionAllowed,
      warning: defaultRepositoryBundle.configurationWarning,
    },
    kpis: {
      totalContent: items.length,
      drafts,
      inReview,
      scheduled,
      failedJobs,
      missingMedia,
      orphanMedia,
      activeCampaigns: campaigns.filter((c) => c.status === "ACTIVE").length,
      manualConfirmations: manualConfirmations.length,
      activeWorkflows: bucket.workflows.filter((w) => w.status === "active").length,
      openInboxItems: 0,
    },
    dailyWorkbench: {
      readyToPublish,
      needsApproval: inReview,
      failedDestinations: failedJobs,
      contentGapsDetected,
      quietHoursActive,
    },
    catalogCounts: {
      aiAgents: SOCIVI_AI_AGENTS.length,
      workflowTemplates: WORKFLOW_TEMPLATES.length,
      socialProviders: providerBundle.totalProviders,
      universalConnectors: UNIVERSAL_CONNECT_ADAPTERS.length,
      ecosystemContracts: SOCIVI_ECOSYSTEM_CONTRACTS.length,
      ecosystemPilots: ECOSYSTEM_PILOT_TEMPLATES.length,
    },
    setupChecklist: {
      completedCount,
      totalCount: steps.length,
      progressPct: Math.round((completedCount / steps.length) * 100),
      steps,
    },
    brands: bucket.brands.map((b) => ({ brandId: b.brandId, name: b.name })),
    scheduler: {
      mode: process.env.VERCEL ? "vercel_cron_fallback" : "node_worker",
      paused: pauseState.paused,
      heartbeatsCount: heartbeats.length,
      lastHeartbeatAt: heartbeats[0]?.lastBeatAt ?? null,
    },
    notifications,
    dataHonesty: "REAL_WORKSPACE_RECORDS",
    measuredAt: new Date(nowMs).toISOString(),
  });
});

// ─── MP54: Authoritative Single-Source-of-Truth Persistence Matrix ──────────
sociviV25Router.get("/persistence-matrix", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const ops = defaultV24OperationalStore.getHealthSummary(ws);
  const onVercel = Boolean(process.env.VERCEL);

  res.json({
    version: "2.11.0-rc.1",
    workspaceId: ws,
    runtime: onVercel ? "vercel-serverless" : "node-server",
    durableCloudReady: defaultRepositoryBundle.durable,
    liveExecutionAllowed: defaultRepositoryBundle.liveExecutionAllowed,
    entities: [
      { entity: "contentItems", authoritativeBackend: defaultRepositoryBundle.durable ? "firestore" : "defaultPlatformStore", cloudMigrationTarget: "firestore:contentItems", durableHere: defaultRepositoryBundle.durable || !onVercel },
      { entity: "brands", authoritativeBackend: defaultRepositoryBundle.durable ? "firestore" : "defaultPlatformStore", cloudMigrationTarget: "firestore:brands", durableHere: defaultRepositoryBundle.durable || !onVercel },
      { entity: "mediaAssets", authoritativeBackend: "local_meta_index", cloudMigrationTarget: "signed_object_storage + firestore:mediaAssets", durableHere: !onVercel },
      { entity: "manualConfirmations", authoritativeBackend: ops.backend, cloudMigrationTarget: "firestore:publishingConfirmations", durableHere: ops.durable },
      { entity: "approvalRequests", authoritativeBackend: ops.backend, cloudMigrationTarget: "firestore:approvalRequests", durableHere: ops.durable },
      { entity: "campaignPlans", authoritativeBackend: ops.backend, cloudMigrationTarget: "firestore:campaigns", durableHere: ops.durable },
      { entity: "brandKnowledge", authoritativeBackend: ops.backend, cloudMigrationTarget: "firestore:brandKnowledge", durableHere: ops.durable },
      { entity: "workerHeartbeats", authoritativeBackend: ops.backend, cloudMigrationTarget: "firestore:workerHeartbeats", durableHere: ops.durable },
    ],
    disclosure:
      onVercel && !defaultRepositoryBundle.durable
        ? "Local atomic JSON persistence is NOT durable across Vercel serverless invocations. Use browser backup export for MANUAL mode or configure Firestore before LIVE mode."
        : "Operational records persist atomically on this Node.js runtime. Configure Firestore credentials for multi-region cloud durability and LIVE execution.",
  });
});

// ─── MP46: Canonical Content Lifecycle Breakdown ────────────────────────────
sociviV25Router.get("/content/lifecycle-summary", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const counts: Record<CanonicalContentLifecycle, number> = {
    IDEA: 0,
    DRAFT: 0,
    IN_REVIEW: 0,
    APPROVED: 0,
    SCHEDULED: 0,
    PUBLISHING: 0,
    PUBLISHED: 0,
    NEEDS_REVISION: 0,
    FAILED: 0,
    PARTIALLY_PUBLISHED: 0,
    CANCELLED: 0,
    ARCHIVED: 0,
  };

  for (const item of bucket.contentItems) {
    const state = deriveCanonicalLifecycle({
      approvalStatus: item.approvalStatus,
      publishStatus: item.publishStatus,
      tags: item.tags,
    });
    counts[state] = (counts[state] ?? 0) + 1;
  }

  res.json({ workspaceId: ws, total: bucket.contentItems.length, counts });
});

// ─── MP50: Planning Content Gap Detector ────────────────────────────────────
sociviV25Router.get("/planning/gaps", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const days = Math.min(30, Math.max(7, Number(req.query.days ?? 14)));
  const bucket = defaultPlatformStore.ensureWorkspace(ws);

  const scheduledDates = new Set<string>();
  for (const item of bucket.contentItems) {
    if (item.scheduledAt) {
      scheduledDates.add(item.scheduledAt.slice(0, 10));
    }
  }

  const today = new Date();
  const gapDates: string[] = [];
  for (let i = 0; i < days; i += 1) {
    const d = new Date(today.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    if (!scheduledDates.has(d)) gapDates.push(d);
  }

  res.json({
    workspaceId: ws,
    windowDays: days,
    coveredDays: days - gapDates.length,
    gapCount: gapDates.length,
    gapDates,
    campaigns: defaultV24OperationalStore.listCampaignPlans(ws).length,
  });
});

// ─── MP52: Honest Manual Analytics Reporting ────────────────────────────────
sociviV25Router.get("/analytics/manual-report", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({
    workspaceId: ws,
    sourceLabel: "MANUAL_REPORTED",
    externalAnalyticsConnected: false,
    durable: defaultV24OperationalStore.durable,
    items: defaultV24OperationalStore.listManualAnalyticsReports(ws),
  });
});

sociviV25Router.post("/analytics/manual-report", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as Record<string, unknown>;
  const channel = typeof body.channel === "string" ? body.channel.trim() : "";
  const periodLabel = typeof body.periodLabel === "string" ? body.periodLabel.trim() : "";
  if (!channel || !periodLabel) {
    res.status(400).json({ error: "channel and periodLabel are required." });
    return;
  }
  const numOrNull = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null;

  const entry = defaultV24OperationalStore.recordManualAnalyticsReport({
    workspaceId: ws,
    brandId: String(body.brandId || "default-brand").slice(0, 80),
    channel: channel.slice(0, 60),
    periodLabel: periodLabel.slice(0, 40),
    reach: numOrNull(body.reach),
    engagement: numOrNull(body.engagement),
    clicks: numOrNull(body.clicks),
    leads: numOrNull(body.leads),
    recordedBy: String(body.recordedBy || "operator").slice(0, 80),
    notes: String(body.notes || "").slice(0, 300),
  });

  defaultPlatformStore.appendAudit(
    ws,
    entry.recordedBy,
    "analytics.manual_reported",
    `Manual metrics logged for ${entry.channel} (${entry.periodLabel}).`,
  );
  defaultPlatformStore.persist();

  res.status(201).json({ ok: true, durable: defaultV24OperationalStore.durable, item: entry });
});

// ─── MP44 / MP54: Team Roles & Permissions Reference ────────────────────────
sociviV25Router.get("/team/roles", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json({
    workspaceId: ws,
    experienceModesBypassAuth: false,
    roles: [
      { role: "owner", scope: "Full workspace management, security & billing configuration (billingEnabled=false)" },
      { role: "admin", scope: "Team invites, brand DNA, approvals & connections" },
      { role: "reviewer", scope: "Maker-checker approval & return for changes (cannot self-approve own submissions)" },
      { role: "editor", scope: "Create/edit drafts, Creative Studio, Magic Import & manual packages" },
      { role: "viewer", scope: "Read-only access to assigned workspace content & analytics" },
    ],
  });
});
