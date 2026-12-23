/**
 * SOCIVI V2.4.0-rc.1 — Durable Operational State Store (MP31 / MP36 / MP37 / MP38 / MP40).
 *
 * Persists operational records that previously lived only in volatile route memory:
 * - Manual publishing confirmations (with duplicate confirmation guard per workspace+content+channel)
 * - Scheduler worker heartbeats
 * - Centralized approval requests (maker-checker separation + reviewer comments + history)
 * - Campaign plans (annual / quarterly / monthly / weekly / daily)
 * - Brand Knowledge Base entries
 * - Smart Content Factory batch history (for idempotent import & rollback)
 *
 * Uses atomic temp-file + rename persistence on Node.js runtimes.
 * On serverless/ephemeral runtimes without disk persistence, honestly reports durable: false.
 */
import fs from "fs";
import path from "path";

export type OperationalStoreBackend = "file_atomic" | "demo_memory";

export interface PersistedManualConfirmation {
  id: string;
  workspaceId: string;
  contentId: string;
  contentCode: string;
  channel: string;
  publishedUrl: string | null;
  notes: string;
  confirmedBy: string;
  confirmedAt: string;
  verificationType: "MANUAL_REPORTED";
}

export interface PersistedWorkerHeartbeat {
  workerId: string;
  mode: string;
  lastBeatAt: string;
  pid: number;
  note?: string;
}

export type ApprovalDecisionStatus = "PENDING" | "APPROVED" | "CHANGES_REQUESTED";

export interface ApprovalHistoryEntry {
  at: string;
  actor: string;
  action: "requested" | "approved" | "changes_requested" | "reapproval_triggered";
  comment?: string;
  contentVersion: number;
}

export interface PersistedApprovalRequest {
  id: string;
  workspaceId: string;
  brandId: string;
  campaignId: string;
  contentId: string;
  contentCode: string;
  title: string;
  contentVersion: number;
  stage: "single_stage" | "brand_review" | "campaign_review";
  status: ApprovalDecisionStatus;
  requestedBy: string;
  assignedTo: string;
  dueDate: string | null;
  makerCheckerRequired: boolean;
  history: ApprovalHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface PersistedCampaignPlan {
  id: string;
  workspaceId: string;
  brandId: string;
  name: string;
  horizon: "daily" | "weekly" | "monthly" | "quarterly" | "annual";
  durationDays: 7 | 30 | 90 | 365;
  objective: string;
  targetAudience: string;
  pillars: string[];
  series: string[];
  channels: string[];
  postsPerDay: number;
  budgetAmount: number | null;
  budgetCurrency: string;
  owner: string;
  startDate: string;
  endDate: string;
  approvalRequired: boolean;
  recurring: boolean;
  evergreen: boolean;
  status: "DRAFT" | "ACTIVE" | "PAUSED" | "COMPLETED";
  createdAt: string;
  updatedAt: string;
}

export interface PersistedBrandKnowledge {
  id: string;
  workspaceId: string;
  brandId: string;
  category:
    | "guideline"
    | "product"
    | "persona"
    | "tone"
    | "approved_claim"
    | "prohibited_claim"
    | "faq";
  title: string;
  content: string;
  updatedBy: string;
  updatedAt: string;
}

export interface ContentFactoryBatchRecord {
  batchId: string;
  workspaceId: string;
  sourceType: string;
  policy: "merge" | "update" | "skip" | "create_new";
  totalRows: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  errorCount: number;
  createdContentIds: string[];
  rolledBack: boolean;
  createdAt: string;
}

export interface PersistedManualAnalyticsReport {
  id: string;
  workspaceId: string;
  brandId: string;
  channel: string;
  periodLabel: string;
  reach: number | null;
  engagement: number | null;
  clicks: number | null;
  leads: number | null;
  source: "MANUAL_REPORTED";
  recordedAt: string;
  recordedBy: string;
  notes: string;
}

interface OperationalSnapshot {
  schemaVersion: 5;
  lastSuccessfulWriteAt: string | null;
  manualConfirmations: PersistedManualConfirmation[];
  workerHeartbeats: Record<string, PersistedWorkerHeartbeat>;
  approvalRequests: PersistedApprovalRequest[];
  campaignPlans: PersistedCampaignPlan[];
  brandKnowledge: PersistedBrandKnowledge[];
  factoryBatches: ContentFactoryBatchRecord[];
  manualAnalyticsReports: PersistedManualAnalyticsReport[];
  migrationHistory: Array<{ fromVersion: number; toVersion: number; at: string; mode: "dry_run" | "applied"; note: string }>;
}

const DEFAULT_SNAPSHOT = (): OperationalSnapshot => ({
  schemaVersion: 5,
  lastSuccessfulWriteAt: null,
  manualConfirmations: [],
  workerHeartbeats: {},
  approvalRequests: [],
  campaignPlans: [],
  brandKnowledge: [],
  factoryBatches: [],
  manualAnalyticsReports: [],
  migrationHistory: [],
});

export class V24OperationalStore {
  readonly backend: OperationalStoreBackend;
  readonly durable: boolean;
  private readonly filePath: string | null;
  private state: OperationalSnapshot;

  constructor(options?: { filePath?: string | null; memoryOnly?: boolean }) {
    const isServerless = Boolean(process.env.VERCEL);
    const useMemory = Boolean(options?.memoryOnly) || isServerless;
    if (useMemory) {
      this.backend = "demo_memory";
      this.durable = false;
      this.filePath = null;
      this.state = DEFAULT_SNAPSHOT();
    } else {
      const target = options?.filePath || path.resolve(process.cwd(), "data", "socivi-v24-ops.json");
      this.backend = "file_atomic";
      this.durable = true;
      this.filePath = target;
      this.state = this.loadFromDisk(target);
    }
  }

  private loadFromDisk(target: string): OperationalSnapshot {
    try {
      if (!fs.existsSync(target)) return DEFAULT_SNAPSHOT();
      const raw = fs.readFileSync(target, "utf-8");
      const parsed = JSON.parse(raw) as Partial<OperationalSnapshot>;
      return {
        ...DEFAULT_SNAPSHOT(),
        ...parsed,
        schemaVersion: 5,
        manualConfirmations: Array.isArray(parsed.manualConfirmations) ? parsed.manualConfirmations : [],
        approvalRequests: Array.isArray(parsed.approvalRequests) ? parsed.approvalRequests : [],
        campaignPlans: Array.isArray(parsed.campaignPlans) ? parsed.campaignPlans : [],
        brandKnowledge: Array.isArray(parsed.brandKnowledge) ? parsed.brandKnowledge : [],
        factoryBatches: Array.isArray(parsed.factoryBatches) ? parsed.factoryBatches : [],
        manualAnalyticsReports: Array.isArray(parsed.manualAnalyticsReports) ? parsed.manualAnalyticsReports : [],
        migrationHistory: Array.isArray(parsed.migrationHistory) ? parsed.migrationHistory : [],
        workerHeartbeats: parsed.workerHeartbeats && typeof parsed.workerHeartbeats === "object" ? parsed.workerHeartbeats : {},
      };
    } catch {
      return DEFAULT_SNAPSHOT();
    }
  }

  private persist(): void {
    this.state.lastSuccessfulWriteAt = new Date().toISOString();
    if (!this.filePath) return;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), "utf-8");
      fs.renameSync(tmp, this.filePath);
    } catch {
      // Do not silently pretend write succeeded if disk write threw — clear timestamp
      this.state.lastSuccessfulWriteAt = null;
    }
  }

  // ── Manual Publishing Confirmations (MP36) ─────────────────────────────────
  recordManualConfirmation(input: Omit<PersistedManualConfirmation, "id" | "confirmedAt" | "verificationType">): {
    ok: boolean;
    duplicate?: boolean;
    confirmation?: PersistedManualConfirmation;
    error?: string;
  } {
    const existing = this.state.manualConfirmations.find(
      (c) =>
        c.workspaceId === input.workspaceId &&
        c.contentId === input.contentId &&
        c.channel === input.channel,
    );
    if (existing) {
      return {
        ok: false,
        duplicate: true,
        confirmation: existing,
        error: `Duplicate confirmation blocked: ${input.contentCode} is already manually confirmed on ${input.channel}.`,
      };
    }
    const confirmation: PersistedManualConfirmation = {
      ...input,
      id: `man_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      confirmedAt: new Date().toISOString(),
      verificationType: "MANUAL_REPORTED",
    };
    this.state.manualConfirmations.unshift(confirmation);
    if (this.state.manualConfirmations.length > 500) this.state.manualConfirmations.length = 500;
    this.persist();
    return { ok: true, confirmation };
  }

  listManualConfirmations(workspaceId: string): PersistedManualConfirmation[] {
    return this.state.manualConfirmations.filter((c) => c.workspaceId === workspaceId);
  }

  // ── Worker Heartbeats (MP31 / MP40) ────────────────────────────────────────
  recordHeartbeat(hb: Omit<PersistedWorkerHeartbeat, "lastBeatAt">): PersistedWorkerHeartbeat {
    const record: PersistedWorkerHeartbeat = { ...hb, lastBeatAt: new Date().toISOString() };
    this.state.workerHeartbeats[hb.workerId] = record;
    this.persist();
    return record;
  }

  listHeartbeats(): PersistedWorkerHeartbeat[] {
    return Object.values(this.state.workerHeartbeats);
  }

  // ── Approval Center with Maker-Checker (MP37) ──────────────────────────────
  createApprovalRequest(input: {
    workspaceId: string;
    brandId: string;
    campaignId: string;
    contentId: string;
    contentCode: string;
    title: string;
    contentVersion: number;
    stage?: PersistedApprovalRequest["stage"];
    requestedBy: string;
    assignedTo: string;
    dueDate?: string | null;
    makerCheckerRequired?: boolean;
  }): PersistedApprovalRequest {
    const now = new Date().toISOString();
    const record: PersistedApprovalRequest = {
      id: `apr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      workspaceId: input.workspaceId,
      brandId: input.brandId,
      campaignId: input.campaignId,
      contentId: input.contentId,
      contentCode: input.contentCode,
      title: input.title,
      contentVersion: input.contentVersion,
      stage: input.stage || "single_stage",
      status: "PENDING",
      requestedBy: input.requestedBy,
      assignedTo: input.assignedTo,
      dueDate: input.dueDate ?? null,
      makerCheckerRequired: Boolean(input.makerCheckerRequired),
      history: [{ at: now, actor: input.requestedBy, action: "requested", contentVersion: input.contentVersion }],
      createdAt: now,
      updatedAt: now,
    };
    this.state.approvalRequests.unshift(record);
    this.persist();
    return record;
  }

  decideApproval(input: {
    workspaceId: string;
    approvalId: string;
    actor: string;
    decision: "APPROVED" | "CHANGES_REQUESTED";
    comment?: string;
    currentContentVersion?: number;
  }): { ok: boolean; item?: PersistedApprovalRequest; error?: string; code?: string } {
    const item = this.state.approvalRequests.find(
      (a) => a.workspaceId === input.workspaceId && a.id === input.approvalId,
    );
    if (!item) return { ok: false, error: "Approval request not found in workspace.", code: "NOT_FOUND" };
    if (
      item.makerCheckerRequired &&
      input.decision === "APPROVED" &&
      item.requestedBy.toLowerCase() === input.actor.toLowerCase()
    ) {
      return {
        ok: false,
        error: "Maker-checker policy prevents the requester from approving their own submission.",
        code: "MAKER_CHECKER_VIOLATION",
      };
    }
    if (
      input.currentContentVersion !== undefined &&
      input.currentContentVersion > item.contentVersion
    ) {
      item.status = "PENDING";
      item.contentVersion = input.currentContentVersion;
      item.history.push({
        at: new Date().toISOString(),
        actor: input.actor,
        action: "reapproval_triggered",
        comment: "Content changed since request; reapproval required.",
        contentVersion: input.currentContentVersion,
      });
      item.updatedAt = new Date().toISOString();
      this.persist();
      return {
        ok: false,
        item,
        code: "REAPPROVAL_REQUIRED",
        error: "Content version changed after review request; reapproval triggered.",
      };
    }
    item.status = input.decision;
    item.updatedAt = new Date().toISOString();
    item.history.push({
      at: item.updatedAt,
      actor: input.actor,
      action: input.decision === "APPROVED" ? "approved" : "changes_requested",
      comment: input.comment,
      contentVersion: item.contentVersion,
    });
    this.persist();
    return { ok: true, item };
  }

  listApprovals(workspaceId: string): PersistedApprovalRequest[] {
    return this.state.approvalRequests.filter((a) => a.workspaceId === workspaceId);
  }

  // ── Campaign Planner Pro (MP35) ────────────────────────────────────────────
  createCampaignPlan(input: Omit<PersistedCampaignPlan, "id" | "createdAt" | "updatedAt">): PersistedCampaignPlan {
    const now = new Date().toISOString();
    const record: PersistedCampaignPlan = {
      ...input,
      id: `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: now,
      updatedAt: now,
    };
    this.state.campaignPlans.unshift(record);
    this.persist();
    return record;
  }

  duplicateCampaignPlan(workspaceId: string, campaignId: string): PersistedCampaignPlan | null {
    const orig = this.state.campaignPlans.find((c) => c.workspaceId === workspaceId && c.id === campaignId);
    if (!orig) return null;
    return this.createCampaignPlan({
      ...orig,
      name: `${orig.name} (Copy)`,
      status: "DRAFT",
    });
  }

  listCampaignPlans(workspaceId: string): PersistedCampaignPlan[] {
    return this.state.campaignPlans.filter((c) => c.workspaceId === workspaceId);
  }

  // ── Brand Knowledge Base (MP38) ────────────────────────────────────────────
  upsertBrandKnowledge(input: Omit<PersistedBrandKnowledge, "id" | "updatedAt"> & { id?: string }): PersistedBrandKnowledge {
    const now = new Date().toISOString();
    if (input.id) {
      const idx = this.state.brandKnowledge.findIndex((b) => b.workspaceId === input.workspaceId && b.id === input.id);
      if (idx >= 0) {
        const updated: PersistedBrandKnowledge = { ...this.state.brandKnowledge[idx], ...input, updatedAt: now };
        this.state.brandKnowledge[idx] = updated;
        this.persist();
        return updated;
      }
    }
    const record: PersistedBrandKnowledge = {
      ...input,
      id: input.id || `bkb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      updatedAt: now,
    };
    this.state.brandKnowledge.unshift(record);
    this.persist();
    return record;
  }

  listBrandKnowledge(workspaceId: string, brandId?: string): PersistedBrandKnowledge[] {
    return this.state.brandKnowledge.filter(
      (b) => b.workspaceId === workspaceId && (!brandId || b.brandId === brandId),
    );
  }

  // ── Smart Content Factory Batch History (MP33) ─────────────────────────────
  recordFactoryBatch(batch: ContentFactoryBatchRecord): void {
    this.state.factoryBatches.unshift(batch);
    if (this.state.factoryBatches.length > 200) this.state.factoryBatches.length = 200;
    this.persist();
  }

  markFactoryBatchRolledBack(workspaceId: string, batchId: string): ContentFactoryBatchRecord | null {
    const found = this.state.factoryBatches.find((b) => b.workspaceId === workspaceId && b.batchId === batchId);
    if (!found) return null;
    found.rolledBack = true;
    this.persist();
    return found;
  }

  listFactoryBatches(workspaceId: string): ContentFactoryBatchRecord[] {
    return this.state.factoryBatches.filter((b) => b.workspaceId === workspaceId);
  }

  recordMigrationLog(entry: SnapshotMigrationLog): void {
    this.state.migrationHistory.unshift(entry);
    if (this.state.migrationHistory.length > 50) this.state.migrationHistory.length = 50;
    this.persist();
  }

  recordManualAnalyticsReport(
    input: Omit<PersistedManualAnalyticsReport, "id" | "recordedAt" | "source">,
  ): PersistedManualAnalyticsReport {
    const entry: PersistedManualAnalyticsReport = {
      ...input,
      id: `rpt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      source: "MANUAL_REPORTED",
      recordedAt: new Date().toISOString(),
    };
    this.state.manualAnalyticsReports.unshift(entry);
    if (this.state.manualAnalyticsReports.length > 200) this.state.manualAnalyticsReports.length = 200;
    this.persist();
    return entry;
  }

  listManualAnalyticsReports(workspaceId: string): PersistedManualAnalyticsReport[] {
    return this.state.manualAnalyticsReports.filter((r) => r.workspaceId === workspaceId);
  }

  getHealthSummary(workspaceId: string) {
    return {
      backend: this.backend,
      durable: this.durable,
      schemaVersion: this.state.schemaVersion,
      lastSuccessfulWriteAt: this.state.lastSuccessfulWriteAt,
      counts: {
        manualConfirmations: this.listManualConfirmations(workspaceId).length,
        workerHeartbeats: this.listHeartbeats().length,
        approvalRequests: this.listApprovals(workspaceId).length,
        campaignPlans: this.listCampaignPlans(workspaceId).length,
        brandKnowledge: this.listBrandKnowledge(workspaceId).length,
        factoryBatches: this.listFactoryBatches(workspaceId).length,
        manualAnalyticsReports: this.listManualAnalyticsReports(workspaceId).length,
      },
      migrationHistory: this.state.migrationHistory.slice(0, 10),
    };
  }
}

type SnapshotMigrationLog = OperationalSnapshot["migrationHistory"][number];

export const defaultV24OperationalStore = new V24OperationalStore();
