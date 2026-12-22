import fs from "fs";
import path from "path";
import {
  classifyFirestoreError,
  createFirebaseAdminFirestoreClient,
  type FirestoreHealthCode,
  type FirestoreTransactionClient,
  type FirestoreTransactionHandle,
} from "./firebaseAdmin";

export type { FirestoreHealthCode, FirestoreTransactionClient, FirestoreTransactionHandle };

export type QueueStorageBackend =
  | "firestore"
  | "file-atomic"
  | "memory-ephemeral"
  | "configuration_required";

export interface QueueRepositoryStatus {
  backend: QueueStorageBackend;
  code: FirestoreHealthCode | "FILE_READY" | "MEMORY_READY" | "FILE_WRITE_FAILED";
  durable: boolean;
  configurationRequired: boolean;
  filePath: string | null;
  databaseId: string | null;
  emulatorActive: boolean;
  lastPersistedAt: string | null;
  lastError: string | null;
  message: string;
}

export interface PersistedJobRecord {
  id: string;
  jobId: string;
  workspaceId: string;
  status: string;
  scheduledAt?: string;
  scheduledAtUtcMs?: number | null;
  nextRetryAt?: string;
  attempts?: number;
  retryCount?: number;
  maxAttempts?: number;
  leaseUntil?: string | null;
  workerId?: string | null;
  leaseVersion?: number;
  startedAt?: string;
  updatedAt: string;
  completedAt?: string;
  publishedAt?: string;
  confirmedAt?: string;
  dispatchedAt?: string;
  externalPostId?: string;
  externalPostUrl?: string;
  lastError?: string;
  errorCategory?: string;
  lastOutcome?: string;
  idempotencyKey?: string;
  [key: string]: unknown;
}

export interface PersistedLogRecord {
  id: string;
  timestamp: string;
  level: "info" | "success" | "warn" | "error";
  message: string;
  correlationId?: string;
  workspaceId?: string;
}

export interface PersistedWorkspaceSettings {
  workspaceId: string;
  executionMode: "demo" | "live";
  workspaceTimezone: string;
  cronEnabled: boolean;
  outboundWebhookUrl: string;
  shippingWebhookUrl: string;
  lastSweepAt: string | null;
  lastSuccessfulCronAt: string | null;
  totalDispatched: number;
  totalPublished: number;
  totalSimulated: number;
  totalRetries: number;
  updatedAt: string;
  [key: string]: unknown;
}

export interface WorkspaceLoadedData {
  workspaceId: string;
  settings: PersistedWorkspaceSettings | null;
  jobs: PersistedJobRecord[];
  logs: PersistedLogRecord[];
}

export interface LeaseMutationResult {
  ok: boolean;
  reason?: "not_found" | "lease_lost" | "already_published" | "configuration_required" | "write_failed";
  errorCode?: FirestoreHealthCode | "FILE_WRITE_FAILED";
  error?: string;
  job: PersistedJobRecord | null;
}

export interface QueueRepository<TSnapshot = unknown> {
  // Synchronous snapshot helpers kept for backward compatibility with V1.2/V1.2.1 callers & tests
  getStatus(): QueueRepositoryStatus;
  loadAll(): TSnapshot | null;
  saveAll(snapshot: TSnapshot): boolean;

  // Complete V1.2.2 async repository contract
  initialize(): Promise<QueueRepositoryStatus>;
  loadWorkspace(workspaceId: string): Promise<WorkspaceLoadedData>;
  saveWorkspaceSettings(workspaceId: string, settings: PersistedWorkspaceSettings): Promise<{
    ok: boolean;
    errorCode?: FirestoreHealthCode | "FILE_WRITE_FAILED";
    error?: string;
  }>;
  listWorkspaces(): Promise<string[]>;
  listJobs(workspaceId: string, filter?: { status?: string }): Promise<PersistedJobRecord[]>;
  getJob(workspaceId: string, jobId: string): Promise<PersistedJobRecord | null>;
  upsertJob(workspaceId: string, job: PersistedJobRecord): Promise<{
    ok: boolean;
    errorCode?: FirestoreHealthCode | "FILE_WRITE_FAILED";
    error?: string;
  }>;
  syncWorkspaceJobs(
    workspaceId: string,
    incomingJobs: PersistedJobRecord[],
    options?: { protectedStatuses?: ReadonlySet<string> },
  ): Promise<{
    ok: boolean;
    jobs: PersistedJobRecord[];
    errorCode?: FirestoreHealthCode | "FILE_WRITE_FAILED";
    error?: string;
  }>;
  listDueJobs(params: {
    nowMs: number;
    workspaceId?: string;
    limit?: number;
  }): Promise<PersistedJobRecord[]>;
  claimJobAtomic(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nowMs: number;
    leaseMs: number;
  }): Promise<{ claimed: boolean; job: PersistedJobRecord | null; errorCode?: FirestoreHealthCode; error?: string }>;
  renewLease(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nowMs: number;
    leaseMs: number;
  }): Promise<LeaseMutationResult>;
  completeJob(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nextStatus: "published" | "dispatched" | "simulated" | "confirmation_pending" | "configuration_required" | "cancelled";
    patch: Partial<PersistedJobRecord>;
    nowMs: number;
  }): Promise<LeaseMutationResult>;
  failJob(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    error: string;
    errorCategory?: string;
    patch?: Partial<PersistedJobRecord>;
    nowMs: number;
  }): Promise<LeaseMutationResult>;
  scheduleRetry(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nextRetryAt: string;
    error: string;
    errorCategory?: string;
    patch?: Partial<PersistedJobRecord>;
    nowMs: number;
  }): Promise<LeaseMutationResult>;
  appendLog(workspaceId: string, entry: PersistedLogRecord): Promise<{ ok: boolean; error?: string }>;
  getHealthStatus(): Promise<QueueRepositoryStatus>;
}

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), "data");
const DEFAULT_STORE_FILE = path.join(DEFAULT_DATA_DIR, "socialflow-runtime.json");
const DEFAULT_PROTECTED_STATUSES = new Set([
  "published",
  "dispatched",
  "confirmation_pending",
  "processing",
]);
const CLAIMABLE_STATUSES = new Set(["scheduled", "queued", "retry_wait"]);
const MAX_LOGS_PER_WORKSPACE = 120;

function isJobDue(job: PersistedJobRecord, nowMs: number): boolean {
  if (job.status === "published" || job.status === "cancelled" || job.status === "simulated" || job.status === "failed") {
    return false;
  }
  if (job.status === "processing") {
    const exp = job.leaseUntil ? Date.parse(job.leaseUntil) : 0;
    return !Number.isFinite(exp) || exp <= nowMs;
  }
  if (job.status === "retry_wait") {
    if (!job.nextRetryAt) return true;
    const retryMs = Date.parse(job.nextRetryAt);
    return Number.isFinite(retryMs) && retryMs <= nowMs;
  }
  if (!CLAIMABLE_STATUSES.has(job.status)) {
    return false;
  }
  const dueMs =
    typeof job.scheduledAtUtcMs === "number"
      ? job.scheduledAtUtcMs
      : job.scheduledAt
        ? Date.parse(job.scheduledAt)
        : null;
  return dueMs !== null && Number.isFinite(dueMs) && dueMs <= nowMs;
}

function isClaimableNow(existing: Record<string, unknown>, nowMs: number): boolean {
  const status = String(existing.status || "");
  if (CLAIMABLE_STATUSES.has(status)) {
    if (status === "retry_wait" && typeof existing.nextRetryAt === "string") {
      const retryMs = Date.parse(existing.nextRetryAt);
      if (Number.isFinite(retryMs) && retryMs > nowMs) return false;
    }
    return true;
  }
  if (status === "processing") {
    const leaseUntilRaw = typeof existing.leaseUntil === "string" ? existing.leaseUntil : "";
    const leaseExpMs = leaseUntilRaw ? Date.parse(leaseUntilRaw) : 0;
    return !Number.isFinite(leaseExpMs) || leaseExpMs <= nowMs;
  }
  return false;
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function isValidSegment(value: string): boolean {
  return /^[a-zA-Z0-9_-]{1,80}$/.test(value);
}

/**
 * In-memory shared workspace store helper used by MemoryQueueRepository and
 * FileQueueRepository for full async contract parity.
 */
interface LocalStoreEnvelope {
  settingsByWs: Record<string, PersistedWorkspaceSettings>;
  jobsByWs: Record<string, Record<string, PersistedJobRecord>>;
  logsByWs: Record<string, PersistedLogRecord[]>;
}

function emptyEnvelope(): LocalStoreEnvelope {
  return { settingsByWs: {}, jobsByWs: {}, logsByWs: {} };
}

/**
 * MemoryQueueRepository: strictly for automated unit tests and explicit demo/local usage.
 * Never claims durability across process restarts or serverless cold starts.
 */
export class MemoryQueueRepository<TSnapshot = unknown> implements QueueRepository<TSnapshot> {
  private snapshot: TSnapshot | null = null;
  private envelope: LocalStoreEnvelope = emptyEnvelope();
  private lastPersistedAt: string | null = null;

  constructor(private readonly purpose: "test" | "demo" = "demo") {}

  getStatus(): QueueRepositoryStatus {
    return {
      backend: "memory-ephemeral",
      code: "MEMORY_READY",
      durable: false,
      configurationRequired: false,
      filePath: null,
      databaseId: null,
      emulatorActive: false,
      lastPersistedAt: this.lastPersistedAt,
      lastError: null,
      message:
        this.purpose === "test"
          ? "In-memory test repository (ephemeral, non-durable)."
          : "In-memory demo repository — data resets on restart.",
    };
  }

  async initialize(): Promise<QueueRepositoryStatus> {
    return this.getStatus();
  }

  async getHealthStatus(): Promise<QueueRepositoryStatus> {
    return this.getStatus();
  }

  loadAll(): TSnapshot | null {
    return this.snapshot ? cloneJson(this.snapshot) : null;
  }

  saveAll(snapshot: TSnapshot): boolean {
    this.snapshot = cloneJson(snapshot);
    this.lastPersistedAt = new Date().toISOString();
    return true;
  }

  async loadWorkspace(workspaceId: string): Promise<WorkspaceLoadedData> {
    const wsJobs = this.envelope.jobsByWs[workspaceId] || {};
    return {
      workspaceId,
      settings: this.envelope.settingsByWs[workspaceId]
        ? cloneJson(this.envelope.settingsByWs[workspaceId])
        : null,
      jobs: Object.values(wsJobs).map(cloneJson),
      logs: cloneJson(this.envelope.logsByWs[workspaceId] || []),
    };
  }

  async saveWorkspaceSettings(workspaceId: string, settings: PersistedWorkspaceSettings) {
    this.envelope.settingsByWs[workspaceId] = cloneJson({ ...settings, workspaceId });
    this.lastPersistedAt = new Date().toISOString();
    return { ok: true };
  }

  async listWorkspaces(): Promise<string[]> {
    const ids = new Set<string>([
      ...Object.keys(this.envelope.settingsByWs),
      ...Object.keys(this.envelope.jobsByWs),
    ]);
    return Array.from(ids);
  }

  async listJobs(workspaceId: string, filter?: { status?: string }): Promise<PersistedJobRecord[]> {
    const wsJobs = Object.values(this.envelope.jobsByWs[workspaceId] || {});
    return wsJobs
      .filter((j) => !filter?.status || filter.status === "all" || j.status === filter.status)
      .map(cloneJson);
  }

  async getJob(workspaceId: string, jobId: string): Promise<PersistedJobRecord | null> {
    const found = this.envelope.jobsByWs[workspaceId]?.[jobId];
    return found ? cloneJson(found) : null;
  }

  async upsertJob(workspaceId: string, job: PersistedJobRecord) {
    if (!this.envelope.jobsByWs[workspaceId]) this.envelope.jobsByWs[workspaceId] = {};
    const id = job.jobId || job.id;
    this.envelope.jobsByWs[workspaceId][id] = cloneJson({ ...job, id, jobId: id, workspaceId });
    this.lastPersistedAt = new Date().toISOString();
    return { ok: true };
  }

  async syncWorkspaceJobs(
    workspaceId: string,
    incomingJobs: PersistedJobRecord[],
    options?: { protectedStatuses?: ReadonlySet<string> },
  ) {
    const protectedSet = options?.protectedStatuses ?? DEFAULT_PROTECTED_STATUSES;
    const existing = this.envelope.jobsByWs[workspaceId] || {};
    const next: Record<string, PersistedJobRecord> = {};

    for (const incoming of incomingJobs) {
      const id = incoming.jobId || incoming.id;
      if (!id) continue;
      const prev = existing[id];
      if (prev && protectedSet.has(prev.status)) {
        next[id] = prev;
        continue;
      }
      if (incoming.status === "published") continue;
      next[id] = cloneJson({ ...incoming, id, jobId: id, workspaceId });
    }

    for (const [id, prev] of Object.entries(existing)) {
      if (!next[id] && protectedSet.has(prev.status)) {
        next[id] = prev;
      }
    }

    this.envelope.jobsByWs[workspaceId] = next;
    this.lastPersistedAt = new Date().toISOString();
    return { ok: true, jobs: Object.values(next).map(cloneJson) };
  }

  async listDueJobs(params: { nowMs: number; workspaceId?: string; limit?: number }): Promise<PersistedJobRecord[]> {
    const workspaces = params.workspaceId
      ? [params.workspaceId]
      : await this.listWorkspaces();
    const out: PersistedJobRecord[] = [];
    for (const wsId of workspaces) {
      for (const job of Object.values(this.envelope.jobsByWs[wsId] || {})) {
        if (isJobDue(job, params.nowMs)) out.push(cloneJson(job));
      }
    }
    return params.limit ? out.slice(0, params.limit) : out;
  }

  async claimJobAtomic(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nowMs: number;
    leaseMs: number;
  }) {
    const existing = this.envelope.jobsByWs[params.workspaceId]?.[params.jobId];
    if (!existing) return { claimed: false, job: null };
    if (!isClaimableNow(existing, params.nowMs)) {
      return { claimed: false, job: cloneJson(existing) };
    }
    const nowIso = new Date(params.nowMs).toISOString();
    const updated: PersistedJobRecord = {
      ...existing,
      workspaceId: params.workspaceId,
      jobId: params.jobId,
      status: "processing",
      workerId: params.workerId,
      leaseUntil: new Date(params.nowMs + params.leaseMs).toISOString(),
      leaseVersion: (Number(existing.leaseVersion) || 0) + 1,
      startedAt: existing.startedAt || nowIso,
      updatedAt: nowIso,
    };
    this.envelope.jobsByWs[params.workspaceId][params.jobId] = updated;
    this.lastPersistedAt = nowIso;
    return { claimed: true, job: cloneJson(updated) };
  }

  async renewLease(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nowMs: number;
    leaseMs: number;
  }): Promise<LeaseMutationResult> {
    const existing = this.envelope.jobsByWs[params.workspaceId]?.[params.jobId];
    if (!existing) return { ok: false, reason: "not_found", job: null };
    if (existing.status !== "processing" || existing.workerId !== params.workerId) {
      return { ok: false, reason: "lease_lost", job: cloneJson(existing) };
    }
    const updated: PersistedJobRecord = {
      ...existing,
      leaseUntil: new Date(params.nowMs + params.leaseMs).toISOString(),
      updatedAt: new Date(params.nowMs).toISOString(),
    };
    this.envelope.jobsByWs[params.workspaceId][params.jobId] = updated;
    return { ok: true, job: cloneJson(updated) };
  }

  private mutateOwnedJob(
    workspaceId: string,
    jobId: string,
    workerId: string,
    mutate: (existing: PersistedJobRecord) => PersistedJobRecord,
  ): LeaseMutationResult {
    const existing = this.envelope.jobsByWs[workspaceId]?.[jobId];
    if (!existing) return { ok: false, reason: "not_found", job: null };
    if (existing.status === "published") {
      return { ok: false, reason: "already_published", job: cloneJson(existing) };
    }
    if (existing.status !== "processing" || existing.workerId !== workerId) {
      return { ok: false, reason: "lease_lost", job: cloneJson(existing) };
    }
    const updated = mutate(existing);
    this.envelope.jobsByWs[workspaceId][jobId] = updated;
    this.lastPersistedAt = updated.updatedAt;
    return { ok: true, job: cloneJson(updated) };
  }

  async completeJob(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nextStatus: "published" | "dispatched" | "simulated" | "confirmation_pending" | "configuration_required" | "cancelled";
    patch: Partial<PersistedJobRecord>;
    nowMs: number;
  }): Promise<LeaseMutationResult> {
    return this.mutateOwnedJob(params.workspaceId, params.jobId, params.workerId, (existing) => ({
      ...existing,
      ...params.patch,
      status: params.nextStatus,
      workerId: null,
      leaseUntil: null,
      updatedAt: new Date(params.nowMs).toISOString(),
    }));
  }

  async failJob(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    error: string;
    errorCategory?: string;
    patch?: Partial<PersistedJobRecord>;
    nowMs: number;
  }): Promise<LeaseMutationResult> {
    const nowIso = new Date(params.nowMs).toISOString();
    return this.mutateOwnedJob(params.workspaceId, params.jobId, params.workerId, (existing) => ({
      ...existing,
      ...params.patch,
      status: "failed",
      lastError: params.error,
      errorCategory: params.errorCategory,
      completedAt: nowIso,
      workerId: null,
      leaseUntil: null,
      updatedAt: nowIso,
    }));
  }

  async scheduleRetry(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nextRetryAt: string;
    error: string;
    errorCategory?: string;
    patch?: Partial<PersistedJobRecord>;
    nowMs: number;
  }): Promise<LeaseMutationResult> {
    const nowIso = new Date(params.nowMs).toISOString();
    return this.mutateOwnedJob(params.workspaceId, params.jobId, params.workerId, (existing) => ({
      ...existing,
      ...params.patch,
      status: "retry_wait",
      nextRetryAt: params.nextRetryAt,
      lastError: params.error,
      errorCategory: params.errorCategory,
      workerId: null,
      leaseUntil: null,
      updatedAt: nowIso,
    }));
  }

  async appendLog(workspaceId: string, entry: PersistedLogRecord) {
    const list = this.envelope.logsByWs[workspaceId] || [];
    list.unshift(cloneJson({ ...entry, workspaceId }));
    if (list.length > MAX_LOGS_PER_WORKSPACE) list.length = MAX_LOGS_PER_WORKSPACE;
    this.envelope.logsByWs[workspaceId] = list;
    return { ok: true };
  }
}

/**
 * FileQueueRepository: atomic temp-file + rename JSON snapshot persistence for
 * single-node long-running servers with persistent disk.
 */
export class FileQueueRepository<TSnapshot = unknown> implements QueueRepository<TSnapshot> {
  private readonly filePath: string;
  private lastPersistedAt: string | null = null;
  private lastError: string | null = null;
  private writable = true;

  constructor(options?: { filePath?: string }) {
    this.filePath = options?.filePath || DEFAULT_STORE_FILE;
  }

  getStatus(): QueueRepositoryStatus {
    return {
      backend: this.writable ? "file-atomic" : "configuration_required",
      code: this.writable ? "FILE_READY" : "FILE_WRITE_FAILED",
      durable: this.writable,
      configurationRequired: !this.writable,
      filePath: path.basename(this.filePath),
      databaseId: null,
      emulatorActive: false,
      lastPersistedAt: this.lastPersistedAt,
      lastError: this.lastError,
      message: this.writable
        ? "Atomic local JSON persistence active (suitable for single-node persistent server)."
        : `File persistence failed: ${this.lastError || "disk unavailable"}.`,
    };
  }

  async initialize(): Promise<QueueRepositoryStatus> {
    return this.getStatus();
  }

  async getHealthStatus(): Promise<QueueRepositoryStatus> {
    return this.getStatus();
  }

  loadAll(): TSnapshot | null {
    try {
      if (!fs.existsSync(this.filePath)) return null;
      const raw = fs.readFileSync(this.filePath, "utf8");
      if (!raw.trim()) return null;
      return JSON.parse(raw) as TSnapshot;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : "Failed to load queue snapshot";
      return null;
    }
  }

  saveAll(snapshot: TSnapshot): boolean {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), "utf8");
      fs.renameSync(tmpPath, this.filePath);
      this.writable = true;
      this.lastPersistedAt = new Date().toISOString();
      this.lastError = null;
      return true;
    } catch (err) {
      this.writable = false;
      this.lastError = err instanceof Error ? err.message : "Failed to persist queue snapshot";
      return false;
    }
  }

  private readWorkspaceMap(): {
    workspaces: Record<
      string,
      Partial<PersistedWorkspaceSettings> & {
        jobs?: PersistedJobRecord[];
        logs?: PersistedLogRecord[];
      }
    >;
    rawRoot: Record<string, unknown>;
  } {
    const raw = (this.loadAll() as Record<string, unknown> | null) || {};
    const workspaces =
      raw.workspaces && typeof raw.workspaces === "object"
        ? (raw.workspaces as Record<
            string,
            Partial<PersistedWorkspaceSettings> & {
              jobs?: PersistedJobRecord[];
              logs?: PersistedLogRecord[];
            }
          >)
        : {};
    return { workspaces, rawRoot: raw };
  }

  private writeWorkspaceMap(
    rawRoot: Record<string, unknown>,
    workspaces: Record<string, unknown>,
  ): { ok: boolean; errorCode?: "FILE_WRITE_FAILED"; error?: string } {
    const ok = this.saveAll({
      ...rawRoot,
      schemaVersion: 3,
      workspaces,
    } as TSnapshot);
    return ok ? { ok: true } : { ok: false, errorCode: "FILE_WRITE_FAILED", error: this.lastError || "Disk write failed" };
  }

  async loadWorkspace(workspaceId: string): Promise<WorkspaceLoadedData> {
    const { workspaces } = this.readWorkspaceMap();
    const bucket = workspaces[workspaceId];
    if (!bucket) return { workspaceId, settings: null, jobs: [], logs: [] };
    const { jobs = [], logs = [], ...rest } = bucket;
    const settings: PersistedWorkspaceSettings = {
      workspaceId,
      executionMode: rest.executionMode === "live" ? "live" : "demo",
      workspaceTimezone: rest.workspaceTimezone || "Asia/Ho_Chi_Minh",
      cronEnabled: typeof rest.cronEnabled === "boolean" ? rest.cronEnabled : true,
      outboundWebhookUrl: rest.outboundWebhookUrl || "",
      shippingWebhookUrl: rest.shippingWebhookUrl || "",
      lastSweepAt: rest.lastSweepAt || null,
      lastSuccessfulCronAt: rest.lastSuccessfulCronAt || null,
      totalDispatched: Number(rest.totalDispatched) || 0,
      totalPublished: Number(rest.totalPublished) || 0,
      totalSimulated: Number(rest.totalSimulated) || 0,
      totalRetries: Number(rest.totalRetries) || 0,
      updatedAt: rest.updatedAt || new Date().toISOString(),
    };
    return { workspaceId, settings, jobs: cloneJson(jobs), logs: cloneJson(logs) };
  }

  async saveWorkspaceSettings(workspaceId: string, settings: PersistedWorkspaceSettings) {
    const { rawRoot, workspaces } = this.readWorkspaceMap();
    const prev = workspaces[workspaceId] || {};
    workspaces[workspaceId] = { ...prev, ...settings, workspaceId };
    return this.writeWorkspaceMap(rawRoot, workspaces);
  }

  async listWorkspaces(): Promise<string[]> {
    return Object.keys(this.readWorkspaceMap().workspaces);
  }

  async listJobs(workspaceId: string, filter?: { status?: string }): Promise<PersistedJobRecord[]> {
    const data = await this.loadWorkspace(workspaceId);
    return data.jobs.filter((j) => !filter?.status || filter.status === "all" || j.status === filter.status);
  }

  async getJob(workspaceId: string, jobId: string): Promise<PersistedJobRecord | null> {
    const data = await this.loadWorkspace(workspaceId);
    return data.jobs.find((j) => j.jobId === jobId || j.id === jobId) || null;
  }

  async upsertJob(workspaceId: string, job: PersistedJobRecord) {
    const { rawRoot, workspaces } = this.readWorkspaceMap();
    const prev = workspaces[workspaceId] || { jobs: [] };
    const jobs = Array.isArray(prev.jobs) ? [...prev.jobs] : [];
    const id = job.jobId || job.id;
    const idx = jobs.findIndex((j) => j.jobId === id || j.id === id);
    const normalized = { ...job, id, jobId: id, workspaceId };
    if (idx >= 0) jobs[idx] = normalized;
    else jobs.push(normalized);
    workspaces[workspaceId] = { ...prev, jobs };
    return this.writeWorkspaceMap(rawRoot, workspaces);
  }

  async syncWorkspaceJobs(
    workspaceId: string,
    incomingJobs: PersistedJobRecord[],
    options?: { protectedStatuses?: ReadonlySet<string> },
  ) {
    const protectedSet = options?.protectedStatuses ?? DEFAULT_PROTECTED_STATUSES;
    const { rawRoot, workspaces } = this.readWorkspaceMap();
    const prev = workspaces[workspaceId] || { jobs: [] };
    const existingById = new Map((prev.jobs || []).map((j) => [j.jobId || j.id, j]));
    const included = new Set<string>();
    const nextJobs: PersistedJobRecord[] = [];

    for (const incoming of incomingJobs) {
      const id = incoming.jobId || incoming.id;
      if (!id || included.has(id)) continue;
      included.add(id);
      const old = existingById.get(id);
      if (old && protectedSet.has(old.status)) {
        nextJobs.push(old);
        continue;
      }
      if (incoming.status === "published") continue;
      nextJobs.push({ ...incoming, id, jobId: id, workspaceId });
    }
    for (const [id, old] of existingById.entries()) {
      if (!included.has(id) && protectedSet.has(old.status)) {
        nextJobs.push(old);
      }
    }
    workspaces[workspaceId] = { ...prev, jobs: nextJobs };
    const saved = this.writeWorkspaceMap(rawRoot, workspaces);
    return { ...saved, jobs: saved.ok ? cloneJson(nextJobs) : [] };
  }

  async listDueJobs(params: { nowMs: number; workspaceId?: string; limit?: number }): Promise<PersistedJobRecord[]> {
    const wsIds = params.workspaceId ? [params.workspaceId] : await this.listWorkspaces();
    const out: PersistedJobRecord[] = [];
    for (const wsId of wsIds) {
      const jobs = await this.listJobs(wsId);
      for (const job of jobs) {
        if (isJobDue(job, params.nowMs)) out.push(job);
      }
    }
    return params.limit ? out.slice(0, params.limit) : out;
  }

  async claimJobAtomic(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nowMs: number;
    leaseMs: number;
  }) {
    const { rawRoot, workspaces } = this.readWorkspaceMap();
    const bucket = workspaces[params.workspaceId];
    const jobs = Array.isArray(bucket?.jobs) ? [...bucket.jobs] : [];
    const idx = jobs.findIndex((j) => j.jobId === params.jobId || j.id === params.jobId);
    if (idx < 0) return { claimed: false, job: null };
    const existing = jobs[idx];
    if (!isClaimableNow(existing, params.nowMs)) {
      return { claimed: false, job: cloneJson(existing) };
    }
    const nowIso = new Date(params.nowMs).toISOString();
    const updated: PersistedJobRecord = {
      ...existing,
      workspaceId: params.workspaceId,
      jobId: params.jobId,
      status: "processing",
      workerId: params.workerId,
      leaseUntil: new Date(params.nowMs + params.leaseMs).toISOString(),
      leaseVersion: (Number(existing.leaseVersion) || 0) + 1,
      startedAt: existing.startedAt || nowIso,
      updatedAt: nowIso,
    };
    jobs[idx] = updated;
    workspaces[params.workspaceId] = { ...bucket, jobs };
    const saved = this.writeWorkspaceMap(rawRoot, workspaces);
    if (!saved.ok) return { claimed: false, job: null, error: saved.error };
    return { claimed: true, job: cloneJson(updated) };
  }

  private mutateFileJob(
    workspaceId: string,
    jobId: string,
    workerId: string,
    mutate: (existing: PersistedJobRecord) => PersistedJobRecord,
  ): LeaseMutationResult {
    const { rawRoot, workspaces } = this.readWorkspaceMap();
    const bucket = workspaces[workspaceId];
    const jobs = Array.isArray(bucket?.jobs) ? [...bucket.jobs] : [];
    const idx = jobs.findIndex((j) => j.jobId === jobId || j.id === jobId);
    if (idx < 0) return { ok: false, reason: "not_found", job: null };
    const existing = jobs[idx];
    if (existing.status === "published") return { ok: false, reason: "already_published", job: cloneJson(existing) };
    if (existing.status !== "processing" || existing.workerId !== workerId) {
      return { ok: false, reason: "lease_lost", job: cloneJson(existing) };
    }
    const updated = mutate(existing);
    jobs[idx] = updated;
    workspaces[workspaceId] = { ...bucket, jobs };
    const saved = this.writeWorkspaceMap(rawRoot, workspaces);
    if (!saved.ok) {
      return { ok: false, reason: "write_failed", errorCode: "FILE_WRITE_FAILED", error: saved.error, job: null };
    }
    return { ok: true, job: cloneJson(updated) };
  }

  async renewLease(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nowMs: number;
    leaseMs: number;
  }): Promise<LeaseMutationResult> {
    return this.mutateFileJob(params.workspaceId, params.jobId, params.workerId, (existing) => ({
      ...existing,
      leaseUntil: new Date(params.nowMs + params.leaseMs).toISOString(),
      updatedAt: new Date(params.nowMs).toISOString(),
    }));
  }

  async completeJob(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nextStatus: "published" | "dispatched" | "simulated" | "confirmation_pending" | "configuration_required" | "cancelled";
    patch: Partial<PersistedJobRecord>;
    nowMs: number;
  }): Promise<LeaseMutationResult> {
    return this.mutateFileJob(params.workspaceId, params.jobId, params.workerId, (existing) => ({
      ...existing,
      ...params.patch,
      status: params.nextStatus,
      workerId: null,
      leaseUntil: null,
      updatedAt: new Date(params.nowMs).toISOString(),
    }));
  }

  async failJob(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    error: string;
    errorCategory?: string;
    patch?: Partial<PersistedJobRecord>;
    nowMs: number;
  }): Promise<LeaseMutationResult> {
    const nowIso = new Date(params.nowMs).toISOString();
    return this.mutateFileJob(params.workspaceId, params.jobId, params.workerId, (existing) => ({
      ...existing,
      ...params.patch,
      status: "failed",
      lastError: params.error,
      errorCategory: params.errorCategory,
      completedAt: nowIso,
      workerId: null,
      leaseUntil: null,
      updatedAt: nowIso,
    }));
  }

  async scheduleRetry(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nextRetryAt: string;
    error: string;
    errorCategory?: string;
    patch?: Partial<PersistedJobRecord>;
    nowMs: number;
  }): Promise<LeaseMutationResult> {
    const nowIso = new Date(params.nowMs).toISOString();
    return this.mutateFileJob(params.workspaceId, params.jobId, params.workerId, (existing) => ({
      ...existing,
      ...params.patch,
      status: "retry_wait",
      nextRetryAt: params.nextRetryAt,
      lastError: params.error,
      errorCategory: params.errorCategory,
      workerId: null,
      leaseUntil: null,
      updatedAt: nowIso,
    }));
  }

  async appendLog(workspaceId: string, entry: PersistedLogRecord) {
    const { rawRoot, workspaces } = this.readWorkspaceMap();
    const prev = workspaces[workspaceId] || {};
    const logs = Array.isArray(prev.logs) ? [...prev.logs] : [];
    logs.unshift({ ...entry, workspaceId });
    if (logs.length > MAX_LOGS_PER_WORKSPACE) logs.length = MAX_LOGS_PER_WORKSPACE;
    workspaces[workspaceId] = { ...prev, logs };
    const saved = this.writeWorkspaceMap(rawRoot, workspaces);
    return { ok: saved.ok, error: saved.error };
  }
}

/**
 * FirestoreQueueRepository: production-grade, document-per-job persistent queue repository.
 *
 * Document structure:
 *   workspaces/{workspaceId}/automationJobs/{jobId}
 *   workspaces/{workspaceId}/automationLogs/{logId}
 *   workspaces/{workspaceId}/automationSettings/runtime
 *
 * Strictly enforces:
 * - No silent fallback to RAM when client is unconfigured or unavailable.
 * - Real transactional claiming & lease-ownership verification before completion/retry/fail.
 * - Never updates lastPersistedAt before Firestore confirms the write.
 */
export class FirestoreQueueRepository<TSnapshot = unknown> implements QueueRepository<TSnapshot> {
  private readonly client: FirestoreTransactionClient | null;
  private readonly databaseId: string | null;
  private readonly emulatorActive: boolean;
  private statusCode: FirestoreHealthCode;
  private lastPersistedAt: string | null = null;
  private lastError: string | null = null;

  constructor(
    client: FirestoreTransactionClient | null,
    options?: { databaseId?: string | null; emulatorActive?: boolean },
  ) {
    this.client = client;
    this.databaseId = options?.databaseId ?? (process.env.FIREBASE_DATABASE_ID || "(default)");
    this.emulatorActive = Boolean(options?.emulatorActive ?? process.env.FIRESTORE_EMULATOR_HOST);
    this.statusCode = client ? "FIRESTORE_READY" : "FIRESTORE_NOT_CONFIGURED";
    if (!client) {
      this.lastError = "FIRESTORE_NOT_CONFIGURED";
    }
  }

  private getJobDocPath(workspaceId: string, jobId: string): string {
    return `workspaces/${workspaceId}/automationJobs/${jobId}`;
  }

  private getLogDocPath(workspaceId: string, logId: string): string {
    return `workspaces/${workspaceId}/automationLogs/${logId}`;
  }

  private getSettingsDocPath(workspaceId: string): string {
    return `workspaces/${workspaceId}/automationSettings/runtime`;
  }

  private getWorkspaceRootDocPath(workspaceId: string): string {
    return `workspaces/${workspaceId}`;
  }

  private getJobsCollectionPath(workspaceId: string): string {
    return `workspaces/${workspaceId}/automationJobs`;
  }

  private getLogsCollectionPath(workspaceId: string): string {
    return `workspaces/${workspaceId}/automationLogs`;
  }

  private recordFailure(err: unknown): { code: FirestoreHealthCode; message: string } {
    const classified = classifyFirestoreError(err);
    this.statusCode = classified.code;
    this.lastError = `${classified.code}: ${classified.message}`;
    return classified;
  }

  private recordSuccess(): void {
    this.statusCode = "FIRESTORE_READY";
    this.lastPersistedAt = new Date().toISOString();
    this.lastError = null;
  }

  getStatus(): QueueRepositoryStatus {
    if (!this.client) {
      return {
        backend: "configuration_required",
        code: "FIRESTORE_NOT_CONFIGURED",
        durable: false,
        configurationRequired: true,
        filePath: null,
        databaseId: this.databaseId,
        emulatorActive: this.emulatorActive,
        lastPersistedAt: null,
        lastError: this.lastError || "FIRESTORE_NOT_CONFIGURED",
        message:
          "Serverless/production persistent queue requires a configured Firestore server client (FIREBASE_ADMIN_ENABLED=true + ADC roles/datastore.user or FIRESTORE_EMULATOR_HOST). Refusing to fall back to ephemeral RAM.",
      };
    }

    const healthy = this.statusCode === "FIRESTORE_READY";
    return {
      backend: "firestore",
      code: this.statusCode,
      durable: healthy,
      configurationRequired: this.statusCode === "FIRESTORE_NOT_CONFIGURED" || this.statusCode === "FIRESTORE_PERMISSION_ERROR",
      filePath: null,
      databaseId: this.databaseId,
      emulatorActive: this.emulatorActive,
      lastPersistedAt: this.lastPersistedAt,
      lastError: this.lastError,
      message: healthy
        ? this.emulatorActive
          ? "Firestore Emulator persistent queue ready (workspace-isolated, transactional)."
          : "Cloud Firestore persistent queue ready (workspace-isolated, transactional)."
        : `Firestore queue degraded (${this.statusCode}): ${this.lastError || "connectivity/write failure"}.`,
    };
  }

  async initialize(): Promise<QueueRepositoryStatus> {
    if (!this.client) {
      return this.getStatus();
    }
    try {
      if (this.client.ping) {
        await this.client.ping();
      } else {
        await this.client.getDoc("workspaces/_health/automationSettings/runtime");
      }
      this.statusCode = "FIRESTORE_READY";
      this.lastError = null;
    } catch (err) {
      this.recordFailure(err);
    }
    return this.getStatus();
  }

  async getHealthStatus(): Promise<QueueRepositoryStatus> {
    if (!this.client) return this.getStatus();
    return this.getStatus();
  }

  loadAll(): TSnapshot | null {
    // Firestore is strictly asynchronous; use initialize() and loadWorkspace() instead.
    return null;
  }

  saveAll(_snapshot: TSnapshot): boolean {
    // Never falsely report durable success synchronously on Firestore.
    if (!this.client) {
      this.statusCode = "FIRESTORE_NOT_CONFIGURED";
      this.lastError = "FIRESTORE_NOT_CONFIGURED";
      return false;
    }
    return false;
  }

  async saveJob(workspaceId: string, job: PersistedJobRecord): Promise<boolean> {
    const res = await this.upsertJob(workspaceId, job);
    return res.ok;
  }

  async listWorkspaceJobs(workspaceId: string): Promise<PersistedJobRecord[]> {
    return this.listJobs(workspaceId);
  }

  async loadWorkspace(workspaceId: string): Promise<WorkspaceLoadedData> {
    if (!this.client) {
      return { workspaceId, settings: null, jobs: [], logs: [] };
    }
    const [settingsRaw, jobs, logsRaw] = await Promise.all([
      this.client.getDoc(this.getSettingsDocPath(workspaceId)),
      this.listJobs(workspaceId),
      this.client.listDocs
        ? this.client.listDocs(this.getLogsCollectionPath(workspaceId), { limit: MAX_LOGS_PER_WORKSPACE })
        : Promise.resolve([]),
    ]);
    const logs = logsRaw
      .map((d) => d.data as unknown as PersistedLogRecord)
      .sort((a, b) => String(b.timestamp || "").localeCompare(String(a.timestamp || "")));
    return {
      workspaceId,
      settings: settingsRaw ? (settingsRaw as unknown as PersistedWorkspaceSettings) : null,
      jobs,
      logs,
    };
  }

  async saveWorkspaceSettings(workspaceId: string, settings: PersistedWorkspaceSettings) {
    if (!this.client) {
      return { ok: false, errorCode: "FIRESTORE_NOT_CONFIGURED" as const, error: "Firestore client not configured" };
    }
    if (!isValidSegment(workspaceId)) {
      return { ok: false, errorCode: "FIRESTORE_WRITE_FAILED" as const, error: "Invalid workspaceId" };
    }
    try {
      const payload = { ...settings, workspaceId, updatedAt: new Date().toISOString() };
      await this.client.setDoc(this.getSettingsDocPath(workspaceId), payload, { merge: true });
      await this.client.setDoc(
        this.getWorkspaceRootDocPath(workspaceId),
        { workspaceId, updatedAt: payload.updatedAt, automationEnabled: Boolean(settings.cronEnabled) },
        { merge: true },
      );
      this.recordSuccess();
      return { ok: true };
    } catch (err) {
      const f = this.recordFailure(err);
      return { ok: false, errorCode: f.code, error: f.message };
    }
  }

  async listWorkspaces(): Promise<string[]> {
    if (!this.client?.listDocs) return [];
    try {
      const docs = await this.client.listDocs("workspaces", { limit: 200 });
      return docs
        .map((d) => d.id)
        .filter((id) => id !== "_health" && isValidSegment(id));
    } catch (err) {
      this.recordFailure(err);
      return [];
    }
  }

  async listJobs(workspaceId: string, filter?: { status?: string }): Promise<PersistedJobRecord[]> {
    if (!this.client?.listDocs) return [];
    try {
      const docs = await this.client.listDocs(this.getJobsCollectionPath(workspaceId), { limit: 500 });
      return docs
        .map((d) => d.data as unknown as PersistedJobRecord)
        .filter((j) => !filter?.status || filter.status === "all" || j.status === filter.status);
    } catch (err) {
      this.recordFailure(err);
      throw err;
    }
  }

  async getJob(workspaceId: string, jobId: string): Promise<PersistedJobRecord | null> {
    if (!this.client) return null;
    try {
      const raw = await this.client.getDoc(this.getJobDocPath(workspaceId, jobId));
      return raw ? (raw as unknown as PersistedJobRecord) : null;
    } catch (err) {
      this.recordFailure(err);
      throw err;
    }
  }

  async upsertJob(workspaceId: string, job: PersistedJobRecord) {
    if (!this.client) {
      return { ok: false, errorCode: "FIRESTORE_NOT_CONFIGURED" as const, error: "Firestore client not configured" };
    }
    const id = job.jobId || job.id;
    if (!isValidSegment(workspaceId) || !isValidSegment(id)) {
      return { ok: false, errorCode: "FIRESTORE_WRITE_FAILED" as const, error: "Invalid workspaceId or jobId" };
    }
    try {
      const docPath = this.getJobDocPath(workspaceId, id);
      await this.client.setDoc(docPath, { ...job, id, jobId: id, workspaceId });
      await this.client.setDoc(
        this.getWorkspaceRootDocPath(workspaceId),
        { workspaceId, updatedAt: new Date().toISOString() },
        { merge: true },
      );
      this.recordSuccess();
      return { ok: true };
    } catch (err) {
      const f = this.recordFailure(err);
      return { ok: false, errorCode: f.code, error: f.message };
    }
  }

  async syncWorkspaceJobs(
    workspaceId: string,
    incomingJobs: PersistedJobRecord[],
    options?: { protectedStatuses?: ReadonlySet<string> },
  ) {
    if (!this.client) {
      return {
        ok: false,
        jobs: [],
        errorCode: "FIRESTORE_NOT_CONFIGURED" as const,
        error: "Firestore client not configured",
      };
    }
    const protectedSet = options?.protectedStatuses ?? DEFAULT_PROTECTED_STATUSES;
    try {
      const existingJobs = await this.listJobs(workspaceId);
      const existingById = new Map(existingJobs.map((j) => [j.jobId || j.id, j]));
      const resultJobs: PersistedJobRecord[] = [];
      const includedIds = new Set<string>();

      for (const incoming of incomingJobs) {
        const id = incoming.jobId || incoming.id;
        if (!id || includedIds.has(id) || !isValidSegment(id)) continue;
        includedIds.add(id);

        const prev = existingById.get(id);
        if (prev && protectedSet.has(prev.status)) {
          resultJobs.push(prev);
          continue;
        }
        if (incoming.status === "published") continue;

        // Transactional upsert protects against overwriting a job claimed by a worker mid-sync.
        const docPath = this.getJobDocPath(workspaceId, id);
        const saved = await this.client.runTransaction(async (tx) => {
          const latest = await tx.get(docPath);
          if (latest && protectedSet.has(String(latest.status || ""))) {
            return latest as unknown as PersistedJobRecord;
          }
          const next: PersistedJobRecord = {
            ...(latest ? (latest as unknown as PersistedJobRecord) : {}),
            ...incoming,
            id,
            jobId: id,
            workspaceId,
            status: latest?.status ? String(latest.status) : incoming.status || "queued",
            attempts: typeof latest?.attempts === "number" ? latest.attempts : incoming.attempts ?? 0,
            retryCount: typeof latest?.retryCount === "number" ? latest.retryCount : incoming.retryCount ?? 0,
            updatedAt: new Date().toISOString(),
          };
          tx.set(docPath, next);
          return next;
        });
        resultJobs.push(saved);
      }

      // Always keep existing protected jobs not present in client payload.
      for (const [id, prev] of existingById.entries()) {
        if (!includedIds.has(id) && protectedSet.has(prev.status)) {
          resultJobs.push(prev);
        }
      }

      await this.client.setDoc(
        this.getWorkspaceRootDocPath(workspaceId),
        { workspaceId, updatedAt: new Date().toISOString() },
        { merge: true },
      );

      this.recordSuccess();
      return { ok: true, jobs: resultJobs };
    } catch (err) {
      const f = this.recordFailure(err);
      return { ok: false, jobs: [], errorCode: f.code, error: f.message };
    }
  }

  async listDueJobs(params: {
    nowMs: number;
    workspaceId?: string;
    limit?: number;
  }): Promise<PersistedJobRecord[]> {
    if (!this.client) return [];
    const wsIds = params.workspaceId ? [params.workspaceId] : await this.listWorkspaces();
    const due: PersistedJobRecord[] = [];
    for (const wsId of wsIds) {
      const jobs = await this.listJobs(wsId);
      for (const job of jobs) {
        if (isJobDue(job, params.nowMs)) {
          due.push(job);
        }
      }
    }
    due.sort((a, b) => {
      const ta = typeof a.scheduledAtUtcMs === "number" ? a.scheduledAtUtcMs : Date.parse(a.scheduledAt || "") || 0;
      const tb = typeof b.scheduledAtUtcMs === "number" ? b.scheduledAtUtcMs : Date.parse(b.scheduledAt || "") || 0;
      return ta - tb;
    });
    return params.limit ? due.slice(0, params.limit) : due;
  }

  async claimJobAtomic(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nowMs: number;
    leaseMs: number;
  }): Promise<{ claimed: boolean; job: PersistedJobRecord | null; errorCode?: FirestoreHealthCode; error?: string }> {
    if (!this.client) {
      this.statusCode = "FIRESTORE_NOT_CONFIGURED";
      this.lastError = "FIRESTORE_NOT_CONFIGURED";
      return { claimed: false, job: null, errorCode: "FIRESTORE_NOT_CONFIGURED", error: "Firestore client not configured" };
    }
    const docPath = this.getJobDocPath(params.workspaceId, params.jobId);
    try {
      const result = await this.client.runTransaction(async (tx) => {
        const existing = await tx.get(docPath);
        if (!existing) {
          return { claimed: false, job: null };
        }
        if (!isClaimableNow(existing, params.nowMs)) {
          return { claimed: false, job: existing as unknown as PersistedJobRecord };
        }

        const nowIso = new Date(params.nowMs).toISOString();
        const prevLeaseVersion = typeof existing.leaseVersion === "number" ? existing.leaseVersion : 0;
        const updated: PersistedJobRecord = {
          ...(existing as unknown as PersistedJobRecord),
          id: params.jobId,
          workspaceId: params.workspaceId,
          jobId: params.jobId,
          status: "processing",
          workerId: params.workerId,
          leaseVersion: prevLeaseVersion + 1,
          leaseUntil: new Date(params.nowMs + params.leaseMs).toISOString(),
          startedAt: typeof existing.startedAt === "string" ? existing.startedAt : nowIso,
          updatedAt: nowIso,
        };
        tx.set(docPath, updated);
        return { claimed: true, job: updated };
      });

      if (result.claimed) {
        this.recordSuccess();
      }
      return result;
    } catch (err) {
      const f = this.recordFailure(err);
      return { claimed: false, job: null, errorCode: f.code, error: f.message };
    }
  }

  private async runOwnedJobTransaction(
    workspaceId: string,
    jobId: string,
    workerId: string,
    mutate: (existing: PersistedJobRecord) => PersistedJobRecord,
  ): Promise<LeaseMutationResult> {
    if (!this.client) {
      return {
        ok: false,
        reason: "configuration_required",
        errorCode: "FIRESTORE_NOT_CONFIGURED",
        error: "Firestore client not configured",
        job: null,
      };
    }
    const docPath = this.getJobDocPath(workspaceId, jobId);
    try {
      const out = await this.client.runTransaction(async (tx) => {
        const existingRaw = await tx.get(docPath);
        if (!existingRaw) {
          return { ok: false, reason: "not_found" as const, job: null };
        }
        const existing = existingRaw as unknown as PersistedJobRecord;
        if (existing.status === "published") {
          return { ok: false, reason: "already_published" as const, job: existing };
        }
        // Strict lease ownership guard: a stale worker whose lease expired and was reclaimed
        // by another worker MUST NOT overwrite the newer worker's result.
        if (existing.status !== "processing" || existing.workerId !== workerId) {
          return { ok: false, reason: "lease_lost" as const, job: existing };
        }
        const updated = mutate(existing);
        tx.set(docPath, updated);
        return { ok: true, job: updated };
      });
      if (out.ok) this.recordSuccess();
      return out;
    } catch (err) {
      const f = this.recordFailure(err);
      return { ok: false, reason: "write_failed", errorCode: f.code, error: f.message, job: null };
    }
  }

  async renewLease(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nowMs: number;
    leaseMs: number;
  }): Promise<LeaseMutationResult> {
    return this.runOwnedJobTransaction(params.workspaceId, params.jobId, params.workerId, (existing) => ({
      ...existing,
      leaseUntil: new Date(params.nowMs + params.leaseMs).toISOString(),
      updatedAt: new Date(params.nowMs).toISOString(),
    }));
  }

  async completeJob(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nextStatus: "published" | "dispatched" | "simulated" | "confirmation_pending" | "configuration_required" | "cancelled";
    patch: Partial<PersistedJobRecord>;
    nowMs: number;
  }): Promise<LeaseMutationResult> {
    return this.runOwnedJobTransaction(params.workspaceId, params.jobId, params.workerId, (existing) => ({
      ...existing,
      ...params.patch,
      status: params.nextStatus,
      workerId: null,
      leaseUntil: null,
      updatedAt: new Date(params.nowMs).toISOString(),
    }));
  }

  async failJob(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    error: string;
    errorCategory?: string;
    patch?: Partial<PersistedJobRecord>;
    nowMs: number;
  }): Promise<LeaseMutationResult> {
    const nowIso = new Date(params.nowMs).toISOString();
    return this.runOwnedJobTransaction(params.workspaceId, params.jobId, params.workerId, (existing) => ({
      ...existing,
      ...params.patch,
      status: "failed",
      lastError: params.error,
      errorCategory: params.errorCategory,
      completedAt: nowIso,
      workerId: null,
      leaseUntil: null,
      updatedAt: nowIso,
    }));
  }

  async scheduleRetry(params: {
    workspaceId: string;
    jobId: string;
    workerId: string;
    nextRetryAt: string;
    error: string;
    errorCategory?: string;
    patch?: Partial<PersistedJobRecord>;
    nowMs: number;
  }): Promise<LeaseMutationResult> {
    const nowIso = new Date(params.nowMs).toISOString();
    return this.runOwnedJobTransaction(params.workspaceId, params.jobId, params.workerId, (existing) => ({
      ...existing,
      ...params.patch,
      status: "retry_wait",
      nextRetryAt: params.nextRetryAt,
      lastError: params.error,
      errorCategory: params.errorCategory,
      workerId: null,
      leaseUntil: null,
      updatedAt: nowIso,
    }));
  }

  async appendLog(workspaceId: string, entry: PersistedLogRecord): Promise<{ ok: boolean; error?: string }> {
    if (!this.client) return { ok: false, error: "FIRESTORE_NOT_CONFIGURED" };
    if (!isValidSegment(workspaceId)) return { ok: false, error: "Invalid workspaceId" };
    try {
      const logId = isValidSegment(entry.id) ? entry.id : `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      await this.client.setDoc(this.getLogDocPath(workspaceId, logId), {
        ...entry,
        id: logId,
        workspaceId,
      });
      this.recordSuccess();
      return { ok: true };
    } catch (err) {
      const f = this.recordFailure(err);
      return { ok: false, error: `${f.code}: ${f.message}` };
    }
  }
}

export function resolveDefaultQueueRepository<TSnapshot = unknown>(options?: {
  filePath?: string;
  firestoreClient?: FirestoreTransactionClient | null;
}): QueueRepository<TSnapshot> {
  if (options?.firestoreClient) {
    return new FirestoreQueueRepository<TSnapshot>(options.firestoreClient);
  }
  if (process.env.NODE_ENV === "test") {
    return new MemoryQueueRepository<TSnapshot>("test");
  }
  // Automatically bind real Firebase Admin Firestore when explicitly opted in
  // via FIREBASE_ADMIN_ENABLED=true or when pointing at FIRESTORE_EMULATOR_HOST.
  if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_ADMIN_ENABLED === "true") {
    const adminResult = createFirebaseAdminFirestoreClient();
    if (adminResult.client) {
      return new FirestoreQueueRepository<TSnapshot>(adminResult.client, {
        databaseId: adminResult.config.databaseId,
        emulatorActive: Boolean(adminResult.config.emulatorHost),
      });
    }
    return new FirestoreQueueRepository<TSnapshot>(null, {
      databaseId: adminResult.config.databaseId,
      emulatorActive: Boolean(adminResult.config.emulatorHost),
    });
  }
  // On serverless / production Vercel without a configured Firestore server client,
  // explicitly report configuration_required instead of silently losing jobs in RAM.
  if (process.env.VERCEL || process.env.REQUIRE_DURABLE_QUEUE === "true") {
    return new FirestoreQueueRepository<TSnapshot>(null);
  }
  return new FileQueueRepository<TSnapshot>({ filePath: options?.filePath });
}
