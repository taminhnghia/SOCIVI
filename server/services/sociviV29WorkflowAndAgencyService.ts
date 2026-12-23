/**
 * SOCIVI V2.9.0-rc.1 — Workflow Engine 4.0 (MP109), Unified Social Inbox (MP110),
 * Analytics & Management Reporting (MP111), Agency & Enterprise Center (MP112),
 * ROAR & NEXO Pilots (MP114), and Production Telemetry/Redaction (MP115).
 */
import crypto from "node:crypto";
import { defaultPlatformStore } from "../persistence/workspacePlatformStore";
import { defaultV29Store, redactRecordSecrets, type V29DurableEnterpriseStore, type V29StoredRecord } from "../persistence/v29DurableStore";
import type { V29PublishJobRecord } from "./sociviV29EnterpriseService";

// ─── MP109: Durable Executable Workflow Engine 4.0 ──────────────────────────
export const V29_WORKFLOW_NODE_CATEGORIES = [
  "TRIGGER",
  "SCHEDULE",
  "IMPORT",
  "AI_GENERATE",
  "CONDITION",
  "TRANSFORM",
  "APPROVAL",
  "MEDIA",
  "PUBLISH",
  "NOTIFICATION",
  "WEBHOOK",
  "REPORT",
] as const;

export type V29WorkflowNodeCategory = (typeof V29_WORKFLOW_NODE_CATEGORIES)[number];

export interface V29WorkflowRunRecord extends V29StoredRecord {
  runId: string;
  workflowName: string;
  workflowVersion: number;
  nodes: V29WorkflowNodeCategory[];
  currentIndex: number;
  status: "RUNNING" | "WAITING_APPROVAL" | "PAUSED" | "FAILED" | "COMPLETED";
  checkpoints: Array<{
    index: number;
    node: V29WorkflowNodeCategory;
    status: "OK" | "WAITING_APPROVAL" | "SKIPPED" | "FAILED";
    at: string;
    detail: string;
  }>;
  approvedAtIndex: number | null;
}

export async function startV29WorkflowRun(
  input: {
    workspaceId: string;
    workflowName: string;
    workflowVersion?: number;
    nodes: V29WorkflowNodeCategory[];
    dryRun?: boolean;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const validSet = new Set<string>(V29_WORKFLOW_NODE_CATEGORIES);
  const invalid = input.nodes.filter((n) => !validSet.has(n));
  if (invalid.length > 0 || input.nodes.length === 0) {
    return { ok: false as const, error: `Invalid workflow nodes: ${invalid.join(", ") || "empty graph"}.` };
  }

  const runId = `wfr_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const checkpoints: V29WorkflowRunRecord["checkpoints"] = [];
  let status: V29WorkflowRunRecord["status"] = "COMPLETED";
  let currentIndex = input.nodes.length;

  for (let i = 0; i < input.nodes.length; i += 1) {
    const node = input.nodes[i];
    const now = new Date().toISOString();
    if (node === "APPROVAL") {
      checkpoints.push({
        index: i,
        node,
        status: "WAITING_APPROVAL",
        at: now,
        detail: "Paused cleanly at human approval checkpoint.",
      });
      status = "WAITING_APPROVAL";
      currentIndex = i;
      break;
    }
    checkpoints.push({
      index: i,
      node,
      status: "OK",
      at: now,
      detail: input.dryRun !== false ? `Validated ${node} (dry-run, zero external side effects).` : `Executed ${node} checkpoint.`,
    });
  }

  const saved = await store.put<V29WorkflowRunRecord>(input.workspaceId, "workflowRuns", {
    id: runId,
    runId,
    workspaceId: input.workspaceId,
    workflowName: input.workflowName.trim() || "Untitled Workflow",
    workflowVersion: input.workflowVersion ?? 1,
    nodes: [...input.nodes],
    currentIndex,
    status,
    checkpoints,
    approvedAtIndex: null,
  });
  return { ok: true as const, run: saved };
}

export async function resumeV29WorkflowAfterApproval(
  workspaceId: string,
  runId: string,
  approver: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const run = await store.get<V29WorkflowRunRecord>(workspaceId, "workflowRuns", runId);
  if (!run) return { ok: false as const, error: "Workflow run not found." };
  if (run.status !== "WAITING_APPROVAL" && run.status !== "PAUSED") {
    return { ok: false as const, error: `Workflow run cannot resume from status "${run.status}".` };
  }

  const checkpoints = [...run.checkpoints];
  const approvalIdx = run.currentIndex;
  checkpoints[approvalIdx] = {
    ...checkpoints[approvalIdx],
    status: "OK",
    at: new Date().toISOString(),
    detail: `Approved by ${approver}; resumed from durable checkpoint.`,
  };

  let status: V29WorkflowRunRecord["status"] = "COMPLETED";
  let currentIndex = run.nodes.length;
  for (let i = approvalIdx + 1; i < run.nodes.length; i += 1) {
    const node = run.nodes[i];
    if (node === "APPROVAL") {
      checkpoints.push({ index: i, node, status: "WAITING_APPROVAL", at: new Date().toISOString(), detail: "Paused at next approval gate." });
      status = "WAITING_APPROVAL";
      currentIndex = i;
      break;
    }
    checkpoints.push({ index: i, node, status: "OK", at: new Date().toISOString(), detail: `Resumed and completed ${node}.` });
  }

  const updated = await store.put<V29WorkflowRunRecord>(workspaceId, "workflowRuns", {
    ...run,
    status,
    currentIndex,
    approvedAtIndex: approvalIdx,
    checkpoints,
  });
  return { ok: true as const, run: updated };
}

// ─── MP110: Unified Social Inbox (Webhook HMAC + Deduplication) ──────────────
export interface V29InboxThreadRecord extends V29StoredRecord {
  eventId: string;
  providerId: string;
  kind: "comment" | "mention" | "message" | "reply";
  authorName: string;
  text: string;
  priority: "low" | "normal" | "high";
  status: "open" | "assigned" | "resolved" | "spam";
  unread: boolean;
  assignee: string | null;
  labels: string[];
  internalNotes: string[];
  aiSuggestedReply: string | null;
  replyApproved: boolean;
  slaDueAt: string;
}

export function verifyWebhookHmacSignature(payload: string, signatureHeader: string | undefined, secret: string): boolean {
  if (!secret || !signatureHeader) return false;
  const expected = crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");
  const clean = signatureHeader.replace(/^sha256=/i, "").trim();
  if (clean.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(clean, "utf8"), Buffer.from(expected, "utf8"));
}

export async function ingestV29InboxWebhook(
  input: {
    workspaceId: string;
    rawBody: string;
    signatureHeader?: string;
    eventId: string;
    providerId: string;
    kind: V29InboxThreadRecord["kind"];
    authorName: string;
    text: string;
    secret?: string;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
) {
  const secret = input.secret ?? env.INBOX_WEBHOOK_SECRET?.trim() ?? "";
  if (secret) {
    const valid = verifyWebhookHmacSignature(input.rawBody, input.signatureHeader, secret);
    if (!valid) {
      return { ok: false as const, code: "INVALID_SIGNATURE", error: "Webhook signature verification failed." };
    }
  }
  const existing = await store.get<V29InboxThreadRecord>(input.workspaceId, "inboxThreads", input.eventId);
  if (existing) {
    return { ok: true as const, deduplicated: true, thread: existing };
  }
  const lower = input.text.toLowerCase();
  const isSpam = /free crypto|guaranteed profit|click this link now/.test(lower);
  const slaDueAt = new Date(Date.now() + 4 * 3600_000).toISOString();
  const saved = await store.put<V29InboxThreadRecord>(input.workspaceId, "inboxThreads", {
    id: input.eventId,
    workspaceId: input.workspaceId,
    eventId: input.eventId,
    providerId: input.providerId,
    kind: input.kind,
    authorName: input.authorName,
    text: input.text,
    priority: lower.includes("urgent") || lower.includes("gấp") ? "high" : "normal",
    status: isSpam ? "spam" : "open",
    unread: true,
    assignee: null,
    labels: isSpam ? ["spam"] : [],
    internalNotes: [],
    aiSuggestedReply: isSpam ? null : `Cảm ơn ${input.authorName}! Đội ngũ sẽ kiểm tra và phản hồi sớm nhất.`,
    replyApproved: false,
    slaDueAt,
  });
  return { ok: true as const, deduplicated: false, requiresHumanApproval: true, thread: saved };
}

// ─── MP111: Analytics & Management Reporting (Null vs 0 + Ops Health) ───────
export async function buildV29OperationalReport(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const items = bucket.contentItems;
  const jobs = await store.list<V29PublishJobRecord>(workspaceId, "publishingJobs");
  const wfRuns = await store.list(workspaceId, "workflowRuns");
  const aiRecords = await store.list<V29StoredRecord & { estimatedTokens: number; estimatedCostUsd: number }>(
    workspaceId,
    "aiUsageRecords",
  );
  const media = await store.list<V29StoredRecord & { sizeBytes: number }>(workspaceId, "mediaMetadata");

  const sumNullable = (vals: Array<number | null>) => {
    const measured = vals.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    if (measured.length === 0) return { total: null, measuredCount: 0 };
    return { total: measured.reduce((a, b) => a + b, 0), measuredCount: measured.length };
  };

  const published = items.filter((i) => i.publishStatus === "published").length;
  const failedJobs = jobs.filter((j) => j.state === "dead_letter").length;
  const pendingApprovals = items.filter((i) => i.approvalStatus === "pending_approval").length +
    wfRuns.filter((r) => r.status === "WAITING_APPROVAL").length;

  return {
    workspaceId,
    dataHonesty: "UNAVAILABLE_REPORTED_AS_NULL",
    contentVolume: items.length,
    publishedCount: published,
    publishSuccessRate:
      published + failedJobs === 0 ? null : Number(((published / (published + failedJobs)) * 100).toFixed(1)),
    metrics: {
      reach: sumNullable(items.map((i) => i.metrics.reach)),
      impressions: sumNullable(items.map((i) => i.metrics.impressions)),
      engagement: sumNullable(items.map((i) => i.metrics.engagement)),
      clicks: sumNullable(items.map((i) => i.metrics.clicks)),
    },
    operations: {
      failedPublishingJobs: failedJobs,
      confirmationPendingJobs: jobs.filter((j) => j.state === "confirmation_pending").length,
      pendingApprovals,
      workflowRunsTotal: wfRuns.length,
      aiRequests: aiRecords.length,
      aiEstimatedTokens: aiRecords.reduce((s, r) => s + Number(r.estimatedTokens || 0), 0),
      aiEstimatedCostUsd: Number(aiRecords.reduce((s, r) => s + Number(r.estimatedCostUsd || 0), 0).toFixed(6)),
      storageUsedBytes: media.reduce((s, m) => s + Number(m.sizeBytes || 0), 0),
      storageAssetsCount: media.length,
    },
    billingEnabled: false,
  };
}

// ─── MP112: Agency & Enterprise RBAC (10 Roles) ─────────────────────────────
export const V29_ENTERPRISE_ROLES = [
  "SUPER_ADMIN",
  "OWNER",
  "WORKSPACE_ADMIN",
  "BRAND_MANAGER",
  "CONTENT_CREATOR",
  "DESIGNER",
  "APPROVER",
  "PUBLISHER",
  "ANALYST",
  "CLIENT_VIEWER",
] as const;

export type V29EnterpriseRole = (typeof V29_ENTERPRISE_ROLES)[number];

export type V29Permission =
  | "workspace.admin"
  | "brand.manage"
  | "content.create"
  | "media.upload"
  | "content.approve"
  | "publish.execute"
  | "analytics.read"
  | "client.view"
  | "oauth.manage"
  | "workflow.manage";

const ROLE_PERMISSIONS: Record<V29EnterpriseRole, readonly V29Permission[]> = {
  SUPER_ADMIN: ["workspace.admin", "brand.manage", "content.create", "media.upload", "content.approve", "publish.execute", "analytics.read", "client.view", "oauth.manage", "workflow.manage"],
  OWNER: ["workspace.admin", "brand.manage", "content.create", "media.upload", "content.approve", "publish.execute", "analytics.read", "client.view", "oauth.manage", "workflow.manage"],
  WORKSPACE_ADMIN: ["workspace.admin", "brand.manage", "content.create", "media.upload", "content.approve", "publish.execute", "analytics.read", "client.view", "oauth.manage", "workflow.manage"],
  BRAND_MANAGER: ["brand.manage", "content.create", "media.upload", "content.approve", "analytics.read", "workflow.manage"],
  CONTENT_CREATOR: ["content.create", "media.upload", "analytics.read"],
  DESIGNER: ["media.upload", "analytics.read"],
  APPROVER: ["content.approve", "analytics.read", "client.view"],
  PUBLISHER: ["publish.execute", "analytics.read"],
  ANALYST: ["analytics.read"],
  CLIENT_VIEWER: ["client.view", "analytics.read"],
};

export function hasV29Permission(role: V29EnterpriseRole, permission: V29Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

// ─── MP114: ROAR Coffee & NEXO Live Pilot ───────────────────────────────────
export function getV29LivePilots() {
  return {
    billingEnabled: false,
    demoAndRealIsolated: true,
    livePublishRequiresExplicitAuthorization: true,
    roar: {
      workspaceId: "roar-coffee-pilot",
      name: "ROAR COFFEE",
      taglineVi: "Khơi bản lĩnh. Đậm chất riêng.",
      taglineEn: "Igniting Courage. Defining Character.",
      series: [
        "Coffee Journey",
        "World Menu",
        "Coffee Fast",
        "Nutrition 360",
        "Coffee Journal",
        "Coffee Market News",
      ],
      officialScheduleLoaded: false,
    },
    nexo: {
      workspaceId: "nexo-ecosystem-pilot",
      name: "NEXO ECOSYSTEM",
      multiBrandEnabled: true,
      officialScheduleLoaded: false,
    },
    onboardingSteps: [
      "1. Configure workspace",
      "2. Import Brand DNA",
      "3. Import Master Data",
      "4. Connect authorized social accounts",
      "5. Upload media",
      "6. Review content",
      "7. Schedule approved pilot posts",
      "8. Verify publishing results",
    ],
  };
}

// ─── MP115: Structured Logging, Correlation IDs & Secret Redaction ──────────
export function createCorrelationId(headerValue?: string): string {
  const clean = (headerValue || "").trim();
  if (/^[a-zA-Z0-9_-]{8,80}$/.test(clean)) return clean;
  return `corr_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
}

export function buildRedactedLogEntry(input: {
  correlationId: string;
  level: "info" | "warn" | "error";
  module: string;
  event: string;
  workspaceId?: string;
  meta?: Record<string, unknown>;
}) {
  const safeMeta = input.meta ? redactRecordSecrets(input.meta).sanitized : {};
  return {
    at: new Date().toISOString(),
    correlationId: input.correlationId,
    level: input.level,
    module: input.module,
    event: input.event,
    workspaceId: input.workspaceId ?? null,
    meta: safeMeta,
  };
}
