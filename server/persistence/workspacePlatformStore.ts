/**
 * SocialFlow SF-MP02 — Durable Workspace-Scoped Platform Store.
 * Persists all SF-MP02 domain entities atomically to disk on Node.js servers
 * (data/socialflow-platform.json) with strict workspace isolation and honest
 * persistence mode reporting (file-atomic vs memory-ephemeral on serverless).
 * Designed with clean repository interfaces ready for Firestore adapter swap.
 */
import fs from "fs";
import path from "path";

export type PlatformExecutionMode = "DEMO" | "SANDBOX" | "LIVE";

export type ContentApprovalStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "changes_requested";

export type ContentPublishStatus =
  | "unscheduled"
  | "scheduled"
  | "queued"
  | "processing"
  | "simulated"
  | "sandbox_verified"
  | "confirmation_pending"
  | "published"
  | "failed"
  | "cancelled"
  | "configuration_required";

export interface ContentVersionEntry {
  version: number;
  at: string;
  actor: string;
  note: string;
  snapshotTitle: string;
}

export interface ContentMasterItem {
  id: string;
  contentCode: string; // e.g., CJ001, RWM001, RCF001, NX001, J001, RB001
  workspaceId: string;
  brandId: string;
  campaign: string;
  series: string;
  pillar: string;
  title: string;
  captionVi: string;
  captionEn: string;
  otherLanguages: Record<string, string>;
  imagePrompt: string;
  videoPrompt: string;
  mediaFilenames: string[];
  matchedMediaIds: string[];
  targetChannels: string[];
  scheduledAt: string | null;
  timezone: string;
  approvalStatus: ContentApprovalStatus;
  publishStatus: ContentPublishStatus;
  externalPostIds: Record<string, string>;
  metrics: {
    reach: number | null;
    impressions: number | null;
    engagement: number | null;
    clicks: number | null;
    conversions: number | null;
  };
  tags: string[];
  version: number;
  versionHistory: ContentVersionEntry[];
  importBatchId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ImportBatchRecord {
  batchId: string;
  workspaceId: string;
  sourceType: "xlsx" | "csv" | "json" | "txt" | "markdown" | "zip" | "google_sheets" | "google_drive" | "api_webhook";
  fileName: string;
  totalRows: number;
  importedCount: number;
  duplicateCount: number;
  errorCount: number;
  importedItemIds: string[];
  errors: Array<{ row: number; message: string }>;
  rolledBack: boolean;
  createdAt: string;
}

export interface MediaAssetRecord {
  assetId: string;
  workspaceId: string;
  brandId: string;
  folder: string;
  filename: string;
  mediaType: "image" | "video" | "audio";
  mimeType: string;
  sizeBytes: number;
  aspectRatio: string;
  tags: string[];
  url: string;
  thumbnailUrl?: string;
  watermarkPreset?: string;
  version: number;
  usedByContentIds: string[];
  storageBackend: "local_meta" | "signed_object_storage";
  createdAt: string;
}

export interface BrandDnaRecord {
  brandId: string;
  workspaceId: string;
  name: string;
  tagline: string;
  toneOfVoice: string;
  cipColors: string[];
  forbiddenWords: string[];
  contentPillars: string[];
  defaultHashtags: string[];
  productKnowledge: string;
  defaultPromptPrefix: string;
  updatedAt: string;
}

export interface StoredWorkflowNode {
  id: string;
  type: string;
  label: string;
  position: { x: number; y: number };
  config: Record<string, unknown>;
}

export interface StoredWorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  label?: string;
}

export interface WorkflowDefinitionRecord {
  workflowId: string;
  workspaceId: string;
  brandId: string;
  name: string;
  description: string;
  category: string;
  version: number;
  status: "active" | "paused" | "draft" | "archived";
  triggerType: "manual" | "schedule" | "webhook";
  cronExpression?: string;
  nodes: StoredWorkflowNode[];
  edges: StoredWorkflowEdge[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowStepLog {
  nodeId: string;
  nodeType: string;
  label: string;
  status: "success" | "skipped" | "waiting_approval" | "error";
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  inputPreview: unknown;
  outputPreview: unknown;
  error?: string;
}

export interface WorkflowRunRecord {
  runId: string;
  workspaceId: string;
  workflowId: string;
  workflowVersion: number;
  idempotencyKey: string;
  executionMode: PlatformExecutionMode;
  status:
    | "queued"
    | "running"
    | "waiting_approval"
    | "delayed"
    | "retrying"
    | "dead_letter"
    | "completed"
    | "cancelled"
    | "failed";
  workerId?: string;
  leaseExpiresAtMs?: number;
  attempts: number;
  maxAttempts: number;
  nextRetryAtMs?: number;
  checkpointNodeId?: string;
  resumeData?: Record<string, unknown>;
  stepLogs: WorkflowStepLog[];
  errorMessage?: string;
  triggerPayload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface EcosystemIntegrationRecord {
  integrationId: string;
  workspaceId: string;
  systemKey: string;
  displayName: string;
  status: "not_configured" | "mock_sandbox" | "contract_configured" | "connected";
  endpointUrl: string;
  webhookUrl: string;
  webhookSecretHash?: string;
  scopes: string[];
  apiKeyPrefix?: string;
  apiKeyHash?: string;
  lastDeliveryAt: string | null;
  deliveryLogs: Array<{
    deliveryId: string;
    eventType: string;
    status: "simulated" | "delivered" | "failed";
    httpStatus?: number;
    at: string;
    message: string;
  }>;
  updatedAt: string;
}

export interface WorkspaceFeatureFlags {
  enableBulkImport: boolean;
  enableVisualWorkflows: boolean;
  enableAiContentFactory: boolean;
  enablePaidAiProviders: boolean;
  enableRoarPilotSeries: boolean;
  enableEcosystemWebhooks: boolean;
}

export interface WorkspaceSettingsRecord {
  workspaceId: string;
  executionMode: PlatformExecutionMode;
  timezone: string;
  aiMonthlyBudgetUsd: number;
  aiUsedUsd: number;
  aiCallsCount: number;
  mediaQuotaBytes: number;
  featureFlags: WorkspaceFeatureFlags;
  updatedAt: string;
}

export interface WorkspacePlatformBucket {
  settings: WorkspaceSettingsRecord;
  contentItems: ContentMasterItem[];
  importBatches: ImportBatchRecord[];
  mediaAssets: MediaAssetRecord[];
  brands: BrandDnaRecord[];
  workflows: WorkflowDefinitionRecord[];
  workflowRuns: WorkflowRunRecord[];
  ecosystemIntegrations: EcosystemIntegrationRecord[];
  auditLogs: Array<{ id: string; at: string; actor: string; action: string; detail: string }>;
}

interface PlatformStoreFile {
  schemaVersion: 1;
  savedAt: string;
  workspaces: Record<string, WorkspacePlatformBucket>;
}

const DEFAULT_FEATURE_FLAGS: WorkspaceFeatureFlags = {
  enableBulkImport: true,
  enableVisualWorkflows: true,
  enableAiContentFactory: true,
  enablePaidAiProviders: false,
  enableRoarPilotSeries: true,
  enableEcosystemWebhooks: true,
};

export function createDefaultSettings(workspaceId: string): WorkspaceSettingsRecord {
  return {
    workspaceId,
    executionMode: "DEMO",
    timezone: "Asia/Ho_Chi_Minh",
    aiMonthlyBudgetUsd: 10,
    aiUsedUsd: 0,
    aiCallsCount: 0,
    mediaQuotaBytes: 500 * 1024 * 1024,
    featureFlags: { ...DEFAULT_FEATURE_FLAGS },
    updatedAt: new Date().toISOString(),
  };
}

function createEmptyBucket(workspaceId: string): WorkspacePlatformBucket {
  return {
    settings: createDefaultSettings(workspaceId),
    contentItems: [],
    importBatches: [],
    mediaAssets: [],
    brands: [],
    workflows: [],
    workflowRuns: [],
    ecosystemIntegrations: [],
    auditLogs: [],
  };
}

export class WorkspacePlatformStore {
  private readonly filePath: string | null;
  private readonly isServerless: boolean;
  private data: PlatformStoreFile = {
    schemaVersion: 1,
    savedAt: new Date().toISOString(),
    workspaces: {},
  };
  private lastPersistedAt: string | null = null;
  private lastError: string | null = null;

  constructor(options: { filePath?: string; disableDisk?: boolean } = {}) {
    this.isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
    if (options.disableDisk || (this.isServerless && !options.filePath)) {
      this.filePath = null;
    } else {
      this.filePath = options.filePath ?? path.resolve(process.cwd(), "data", "socialflow-platform.json");
      this.loadFromDisk();
    }
  }

  private loadFromDisk(): void {
    if (!this.filePath) return;
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as PlatformStoreFile;
      if (parsed && parsed.workspaces && typeof parsed.workspaces === "object") {
        this.data = parsed;
        this.lastPersistedAt = parsed.savedAt ?? null;
      }
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : "Failed to load platform store";
    }
  }

  persist(): { ok: boolean; backend: string; error?: string } {
    const now = new Date().toISOString();
    if (!this.filePath) {
      return {
        ok: true,
        backend: "memory-ephemeral",
      };
    }
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      this.data.savedAt = now;
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), "utf8");
      fs.renameSync(tmp, this.filePath);
      this.lastPersistedAt = now;
      this.lastError = null;
      return { ok: true, backend: "file-atomic" };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Platform store write failed";
      this.lastError = msg;
      return { ok: false, backend: "file-atomic", error: msg };
    }
  }

  getStatus() {
    const firestoreReady = Boolean(
      process.env.FIRESTORE_EMULATOR_HOST ||
        (process.env.FIREBASE_ADMIN_ENABLED === "true" && process.env.FIREBASE_PROJECT_ID),
    );
    return {
      backend: this.filePath ? "file-atomic" : "memory-ephemeral",
      durable: Boolean(this.filePath),
      firestoreConfigured: firestoreReady,
      serverless: this.isServerless,
      workspaceCount: Object.keys(this.data.workspaces).length,
      lastPersistedAt: this.lastPersistedAt,
      lastError: this.lastError,
      warning:
        !this.filePath && !firestoreReady
          ? "Running on Vercel serverless without server-side Firestore configured; platform state is ephemeral per warm instance."
          : null,
    };
  }

  ensureWorkspace(workspaceId: string): WorkspacePlatformBucket {
    const cleanId = workspaceId.trim() || "default";
    if (!this.data.workspaces[cleanId]) {
      this.data.workspaces[cleanId] = createEmptyBucket(cleanId);
    }
    return this.data.workspaces[cleanId];
  }

  listWorkspaceIds(): string[] {
    return Object.keys(this.data.workspaces);
  }

  appendAudit(workspaceId: string, actor: string, action: string, detail: string): void {
    const bucket = this.ensureWorkspace(workspaceId);
    bucket.auditLogs.unshift({
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      at: new Date().toISOString(),
      actor,
      action,
      detail,
    });
    if (bucket.auditLogs.length > 200) bucket.auditLogs.length = 200;
  }

  getUsageBytes(workspaceId: string): number {
    const bucket = this.ensureWorkspace(workspaceId);
    return bucket.mediaAssets.reduce((sum, a) => sum + (a.sizeBytes || 0), 0);
  }
}

export const defaultPlatformStore = new WorkspacePlatformStore();
