import crypto from "crypto";
import {
  classifyDeliveryError,
  computeBackoffDelayMs,
  DEFAULT_WORKSPACE_TIMEZONE,
  getDateTimePartsInTimezone,
  isClaimableJobStatus,
  isRetryableErrorCategory,
  isValidJobTransition,
  parseScheduledAtToUtcMs,
  summarizeJobStatuses,
  type AutomationErrorCategory,
  type AutomationJobStatus,
  type ExecutionMode,
} from "../src/types/automation";
import {
  MemoryQueueRepository,
  resolveDefaultQueueRepository,
  type PersistedJobRecord,
  type PersistedWorkspaceSettings,
  type QueueRepository,
  type QueueRepositoryStatus,
} from "./persistence/queueRepository";
import {
  evaluateSchedulerAdapterStatus,
  resolveSchedulerAdapterConfig,
} from "./scheduler/schedulerAdapter";
import { IdempotencyRegistry, normalizeIdempotencyKey } from "./utils/orderReliability";
import { logStructured } from "./utils/structuredLogger";

export type { AutomationJobStatus, ExecutionMode };

export interface CronDispatchJob {
  id: string;
  jobId: string;
  workspaceId: string;
  ownerId: string;
  type: "social_post" | "routine" | "webhook";
  provider: string;
  title: string;
  content: string;
  targetPage: string;
  platform: string;
  scheduledAt: string; // Original schedule or UTC ISO
  scheduledAtUtcMs: number | null;
  status: AutomationJobStatus;
  executionMode: ExecutionMode;
  attempts: number;
  retryCount: number;
  maxAttempts: number;
  nextRetryAt?: string;
  leaseUntil?: string | null;
  workerId?: string | null;
  idempotencyKey: string;
  correlationId: string;
  externalPostId?: string;
  externalPostUrl?: string;
  lastError?: string;
  errorCategory?: AutomationErrorCategory;
  lastOutcome?: string;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  dispatchedAt?: string;
  publishedAt?: string;
  confirmedAt?: string;
  completedAt?: string;
}

export interface CronLogEntry {
  id: string;
  timestamp: string;
  level: "info" | "success" | "warn" | "error";
  message: string;
  correlationId?: string;
  workspaceId?: string;
}

export interface InboundWebhookEvent {
  id: string;
  receivedAt: string;
  source: string;
  customerName: string;
  phone: string;
  city: string;
  shippingAddress: string;
  sku: string;
  qty: number;
  grindType: string;
  refCode?: string;
  notes: string;
  ingested: boolean;
}

export interface BankPaymentEvent {
  id: string;
  receivedAt: string;
  bankName: string;
  bankRef: string;
  amountVnd: number;
  memo: string;
  matchedOrderCode: string | null;
  reconciled: boolean;
  duplicate?: boolean;
}

export type ShippingCarrier = "GHTK" | "GHN" | "ViettelPost";

export interface ShippingStatusEvent {
  id: string;
  receivedAt: string;
  carrier: ShippingCarrier;
  trackingCode: string;
  orderCode: string;
  nextStatus: "packing" | "shipping" | "completed";
  note: string;
  ingested: boolean;
  simulated?: boolean;
}

export type DailyRoutineId =
  | "roast_lock_0730"
  | "ceo_digest_0800"
  | "social_growth_1200"
  | "receivables_1700"
  | "care_evergreen_2000";

export interface DailyServerRoutine {
  id: DailyRoutineId;
  timeHHMM: string;
  labelVi: string;
  labelEn: string;
  enabled: boolean;
  lastRunDate: string | null;
  lastRunAt: string | null;
  runCount: number;
}

export type WorkerHealthState = "healthy" | "degraded" | "configuration_required" | "stopped";
export type SchedulerMode =
  | "node-interval"
  | "vercel-cron-daily"
  | "github-actions"
  | "external-cron"
  | "dedicated-worker"
  | "manual";

export interface SchedulerHealth {
  lastCronExecution: string | null;
  lastSuccessfulExecution: string | null;
  nextExpectedExecution: string | null;
  overdueJobs: number;
  schedulerDelayMs: number | null;
  workerHealth: WorkerHealthState;
  schedulerMode: SchedulerMode;
  intervalMs: number | null;
  workspaceCount: number;
  queueStorage: QueueRepositoryStatus;
  warning: string | null;
  ready24x7: boolean;
  actualFrequencySeconds: number | null;
  backlogRemaining: number;
  stalled: boolean;
  maxJobsPerSweep: number;
  maxExecutionMs: number;
}

export interface AutonomousRuntimeState {
  workspaceId: string;
  executionMode: ExecutionMode;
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
  jobs: CronDispatchJob[];
  logs: CronLogEntry[];
  inboundEvents: InboundWebhookEvent[];
  bankPayments: BankPaymentEvent[];
  shippingEvents: ShippingStatusEvent[];
  dailyRoutines: DailyServerRoutine[];
  jobSummary: ReturnType<typeof summarizeJobStatuses>;
  persistence: QueueRepositoryStatus;
  schedulerHealth: SchedulerHealth;
}

interface WorkspaceQueueBucket {
  workspaceId: string;
  executionMode: ExecutionMode;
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
  jobs: CronDispatchJob[];
  logs: CronLogEntry[];
  inboundEvents: InboundWebhookEvent[];
  bankPayments: BankPaymentEvent[];
  shippingEvents: ShippingStatusEvent[];
  dailyRoutines: DailyServerRoutine[];
}

/** Legacy V1.2.0 (schemaVersion 2) single-bucket disk snapshot shape */
interface LegacyV2Snapshot {
  schemaVersion?: number;
  executionMode?: ExecutionMode;
  workspaceTimezone?: string;
  cronEnabled?: boolean;
  outboundWebhookUrl?: string;
  shippingWebhookUrl?: string;
  lastSweepAt?: string | null;
  lastSuccessfulCronAt?: string | null;
  totalDispatched?: number;
  totalPublished?: number;
  totalSimulated?: number;
  totalRetries?: number;
  jobs?: CronDispatchJob[];
  logs?: CronLogEntry[];
  inboundEvents?: InboundWebhookEvent[];
  bankPayments?: BankPaymentEvent[];
  shippingEvents?: ShippingStatusEvent[];
  dailyRoutines?: DailyServerRoutine[];
}

/** V1.2.1 (schemaVersion 3) multi-workspace isolated snapshot shape */
export interface PersistedMultiWorkspaceSnapshot {
  schemaVersion: 3;
  lastCronExecution: string | null;
  lastSuccessfulExecution: string | null;
  workspaces: Record<string, WorkspaceQueueBucket>;
}

export const DEFAULT_WORKSPACE_ID = "default";
const MAX_JOBS = 200;
const MAX_LOGS = 120;
const MAX_EVENTS = 150;
const DEFAULT_MAX_ATTEMPTS = 4;
const WORKER_LEASE_MS = 60_000;
const NODE_SWEEP_INTERVAL_MS = 30_000;
const VERCEL_DAILY_INTERVAL_MS = 24 * 60 * 60_000;
const ALLOWED_CARRIERS = new Set<ShippingCarrier>(["GHTK", "GHN", "ViettelPost"]);
const ORDER_CODE_REGEX = /\b(DH-(?:ROAR|WEB|QR|SUB)-[A-Z0-9]{2,8}-[A-Z0-9]{2,6})\b/i;
const DEFAULT_WORKER_ID = `worker-${process.pid}-${crypto.randomBytes(3).toString("hex")}`;
const PROTECTED_SYNC_STATUSES = new Set<AutomationJobStatus>([
  "published",
  "dispatched",
  "confirmation_pending",
  "processing",
]);

const INITIAL_DAILY_ROUTINES: DailyServerRoutine[] = [
  {
    id: "roast_lock_0730",
    timeHHMM: "07:30",
    labelVi: "Chốt mẻ rang đêm qua & Tự sinh đơn định kỳ quán sỉ",
    labelEn: "Lock overnight roast batch & generate recurring B2B orders",
    enabled: true,
    lastRunDate: null,
    lastRunAt: null,
    runCount: 0,
  },
  {
    id: "ceo_digest_0800",
    timeHHMM: "08:00",
    labelVi: "Bắn Bản Tin Điều Hành CEO về Telegram / Zalo",
    labelEn: "Push 08:00 Morning CEO Briefing to Telegram / Zalo",
    enabled: true,
    lastRunDate: null,
    lastRunAt: null,
    runCount: 0,
  },
  {
    id: "social_growth_1200",
    timeHHMM: "12:00",
    labelVi: "Tự bơm bài MXH đa Fanpage, kéo view chéo & quét tệp khách mới",
    labelEn: "Auto-fill multi-page social queue, cross-share & discover target leads",
    enabled: true,
    lastRunDate: null,
    lastRunAt: null,
    runCount: 0,
  },
  {
    id: "receivables_1700",
    timeHHMM: "17:00",
    labelVi: "Đối soát công nợ sỉ 15 ngày & nhắc thu tiền VietQR",
    labelEn: "Sweep B2B Net-15 receivables & queue VietQR reminders",
    enabled: true,
    lastRunDate: null,
    lastRunAt: null,
    runCount: 0,
  },
  {
    id: "care_evergreen_2000",
    timeHHMM: "20:00",
    labelVi: "Gửi chăm sóc +3 ngày xin đánh giá 5 sao & Tái chế bài Evergreen",
    labelEn: "Dispatch +3d post-delivery review loop & recycle Evergreen posts",
    enabled: true,
    lastRunDate: null,
    lastRunAt: null,
    runCount: 0,
  },
];

let queueRepository: QueueRepository<PersistedMultiWorkspaceSnapshot> =
  resolveDefaultQueueRepository<PersistedMultiWorkspaceSnapshot>();

const bankRefRegistries = new Map<string, IdempotencyRegistry<string>>();
const shippingCallbackRegistries = new Map<string, IdempotencyRegistry<string>>();

function getBankRefRegistry(workspaceId: string): IdempotencyRegistry<string> {
  let reg = bankRefRegistries.get(workspaceId);
  if (!reg) {
    reg = new IdempotencyRegistry<string>({ maxEntries: 2000, ttlMs: 7 * 24 * 60 * 60_000 });
    bankRefRegistries.set(workspaceId, reg);
  }
  return reg;
}

function getShippingCallbackRegistry(workspaceId: string): IdempotencyRegistry<string> {
  let reg = shippingCallbackRegistries.get(workspaceId);
  if (!reg) {
    reg = new IdempotencyRegistry<string>({ maxEntries: 2000, ttlMs: 7 * 24 * 60 * 60_000 });
    shippingCallbackRegistries.set(workspaceId, reg);
  }
  return reg;
}

export function sanitizeWorkspaceId(raw?: string | null): string {
  const cleaned = String(raw || "").trim();
  if (/^[a-zA-Z0-9_-]{1,64}$/.test(cleaned)) {
    return cleaned;
  }
  return DEFAULT_WORKSPACE_ID;
}

function createDefaultBucket(workspaceId: string): WorkspaceQueueBucket {
  return {
    workspaceId,
    executionMode: "demo",
    workspaceTimezone: DEFAULT_WORKSPACE_TIMEZONE,
    cronEnabled: true,
    outboundWebhookUrl: "",
    shippingWebhookUrl: "",
    lastSweepAt: null,
    lastSuccessfulCronAt: null,
    totalDispatched: 0,
    totalPublished: 0,
    totalSimulated: 0,
    totalRetries: 0,
    jobs: [],
    logs: [
      {
        id: `cron-boot-${workspaceId}`,
        timestamp: new Date().toLocaleTimeString("vi-VN"),
        level: "info",
        workspaceId,
        message: `SocialFlow V1.2.1 Automation Engine khởi động cho workspace "${workspaceId}" (Chế độ mặc định: DEMO MODE).`,
      },
    ],
    inboundEvents: [],
    bankPayments: [],
    shippingEvents: [],
    dailyRoutines: INITIAL_DAILY_ROUTINES.map((r) => ({ ...r })),
  };
}

function createDefaultMultiSnapshot(): PersistedMultiWorkspaceSnapshot {
  return {
    schemaVersion: 3,
    lastCronExecution: null,
    lastSuccessfulExecution: null,
    workspaces: {
      [DEFAULT_WORKSPACE_ID]: createDefaultBucket(DEFAULT_WORKSPACE_ID),
    },
  };
}

function normalizeJobRecord(
  j: CronDispatchJob,
  fallbackWorkspaceId: string,
  timezone: string,
): CronDispatchJob {
  const ws = sanitizeWorkspaceId(j.workspaceId || fallbackWorkspaceId);
  const jobId = j.jobId || j.id;
  return {
    ...j,
    id: jobId,
    jobId,
    workspaceId: ws,
    ownerId: j.ownerId || "system",
    type: j.type || "social_post",
    provider: j.provider || (j.platform ? String(j.platform) : "webhook"),
    executionMode: (j.executionMode === "live" ? "live" : "demo") as ExecutionMode,
    retryCount:
      typeof j.retryCount === "number" ? j.retryCount : Math.max(0, (j.attempts || 1) - 1),
    maxAttempts: typeof j.maxAttempts === "number" ? j.maxAttempts : DEFAULT_MAX_ATTEMPTS,
    scheduledAtUtcMs:
      typeof j.scheduledAtUtcMs === "number"
        ? j.scheduledAtUtcMs
        : parseScheduledAtToUtcMs(j.scheduledAt, timezone || DEFAULT_WORKSPACE_TIMEZONE),
    idempotencyKey: j.idempotencyKey || `${ws}:${jobId}:${j.scheduledAt}`,
    correlationId: j.correlationId || crypto.randomUUID(),
    createdAt: j.createdAt || new Date().toISOString(),
    updatedAt: j.updatedAt || new Date().toISOString(),
  };
}

function normalizeBucket(
  raw: Partial<WorkspaceQueueBucket> | LegacyV2Snapshot,
  workspaceId: string,
): WorkspaceQueueBucket {
  const defaults = createDefaultBucket(workspaceId);
  const timezone = raw.workspaceTimezone || DEFAULT_WORKSPACE_TIMEZONE;
  const jobs = Array.isArray(raw.jobs)
    ? raw.jobs.map((j) => normalizeJobRecord(j, workspaceId, timezone))
    : [];

  const bankPayments = Array.isArray(raw.bankPayments) ? raw.bankPayments.slice(0, MAX_EVENTS) : [];
  const shippingEvents = Array.isArray(raw.shippingEvents)
    ? raw.shippingEvents.slice(0, MAX_EVENTS)
    : [];

  const bReg = getBankRefRegistry(workspaceId);
  for (const ev of bankPayments) {
    if (ev.bankRef) bReg.set(ev.bankRef, ev.id);
  }
  const sReg = getShippingCallbackRegistry(workspaceId);
  for (const ev of shippingEvents) {
    sReg.set(`${ev.carrier}:${ev.trackingCode}:${ev.orderCode}:${ev.nextStatus}`, ev.id);
  }

  return {
    workspaceId,
    executionMode: raw.executionMode === "live" ? "live" : "demo",
    workspaceTimezone: timezone,
    cronEnabled: typeof raw.cronEnabled === "boolean" ? raw.cronEnabled : true,
    outboundWebhookUrl: typeof raw.outboundWebhookUrl === "string" ? raw.outboundWebhookUrl : "",
    shippingWebhookUrl: typeof raw.shippingWebhookUrl === "string" ? raw.shippingWebhookUrl : "",
    lastSweepAt: raw.lastSweepAt || null,
    lastSuccessfulCronAt: raw.lastSuccessfulCronAt || null,
    totalDispatched: Number(raw.totalDispatched) || 0,
    totalPublished: Number(raw.totalPublished) || 0,
    totalSimulated: Number(raw.totalSimulated) || 0,
    totalRetries: Number(raw.totalRetries) || 0,
    jobs,
    logs: Array.isArray(raw.logs) && raw.logs.length > 0 ? raw.logs.slice(0, MAX_LOGS) : defaults.logs,
    inboundEvents: Array.isArray(raw.inboundEvents) ? raw.inboundEvents.slice(0, MAX_EVENTS) : [],
    bankPayments,
    shippingEvents,
    dailyRoutines:
      Array.isArray(raw.dailyRoutines) && raw.dailyRoutines.length > 0
        ? raw.dailyRoutines.map((r) => ({ ...r }))
        : defaults.dailyRoutines,
  };
}

function hydrateState(repo: QueueRepository<PersistedMultiWorkspaceSnapshot>): PersistedMultiWorkspaceSnapshot {
  bankRefRegistries.clear();
  shippingCallbackRegistries.clear();

  const defaults = createDefaultMultiSnapshot();
  const status = repo.getStatus();
  // Skip loading legacy disk snapshot only when explicitly running isolated test memory repo
  if (process.env.NODE_ENV === "test" && status.backend === "memory-ephemeral") {
    return defaults;
  }

  const loaded = repo.loadAll() as (PersistedMultiWorkspaceSnapshot | LegacyV2Snapshot | null);
  if (!loaded || typeof loaded !== "object") {
    return defaults;
  }

  // V1.2.1 schemaVersion 3 multi-workspace format
  if ("workspaces" in loaded && loaded.workspaces && typeof loaded.workspaces === "object") {
    const workspaces: Record<string, WorkspaceQueueBucket> = {};
    for (const [rawId, rawBucket] of Object.entries(loaded.workspaces)) {
      if (!rawBucket || typeof rawBucket !== "object") continue;
      const wsId = sanitizeWorkspaceId(rawId);
      workspaces[wsId] = normalizeBucket(rawBucket, wsId);
    }
    if (Object.keys(workspaces).length === 0) {
      workspaces[DEFAULT_WORKSPACE_ID] = createDefaultBucket(DEFAULT_WORKSPACE_ID);
    }
    return {
      schemaVersion: 3,
      lastCronExecution: loaded.lastCronExecution || null,
      lastSuccessfulExecution: loaded.lastSuccessfulExecution || null,
      workspaces,
    };
  }

  // Seamless migration from legacy V1.2.0 schemaVersion 2 single-bucket snapshot
  const legacy = loaded as LegacyV2Snapshot;
  const workspaces: Record<string, WorkspaceQueueBucket> = {};
  const legacyJobs = Array.isArray(legacy.jobs) ? legacy.jobs : [];
  const defaultBucket = normalizeBucket({ ...legacy, jobs: [] }, DEFAULT_WORKSPACE_ID);
  workspaces[DEFAULT_WORKSPACE_ID] = defaultBucket;

  for (const job of legacyJobs) {
    const wsId = sanitizeWorkspaceId(job.workspaceId || DEFAULT_WORKSPACE_ID);
    if (!workspaces[wsId]) {
      workspaces[wsId] = createDefaultBucket(wsId);
    }
    workspaces[wsId].jobs.push(normalizeJobRecord(job, wsId, workspaces[wsId].workspaceTimezone));
  }

  return {
    schemaVersion: 3,
    lastCronExecution: legacy.lastSweepAt || null,
    lastSuccessfulExecution: legacy.lastSuccessfulCronAt || null,
    workspaces,
  };
}

let rootState: PersistedMultiWorkspaceSnapshot = hydrateState(queueRepository);
let sweepInterval: NodeJS.Timeout | null = null;
let workerStopped = false;
let isSafeUrlValidator: (url: string) => boolean = () => false;

function getBucket(workspaceId?: string | null): WorkspaceQueueBucket {
  const wsId = sanitizeWorkspaceId(workspaceId);
  let bucket = rootState.workspaces[wsId];
  if (!bucket) {
    bucket = createDefaultBucket(wsId);
    rootState.workspaces[wsId] = bucket;
  }
  return bucket;
}

let recentRunTimestamps: number[] = [];
let lastBacklogRemaining = 0;
let lastPersistOk = true;
let lastPersistError: string | null = null;

function persist(): boolean {
  const status = queueRepository.getStatus();
  if (status.backend === "firestore") {
    // Firestore uses explicit async document writes; never fake synchronous success.
    return false;
  }
  const ok = queueRepository.saveAll(rootState);
  lastPersistOk = ok;
  lastPersistError = ok ? null : queueRepository.getStatus().lastError || "Persist failed";
  return ok;
}

function recordSweepTimestamp(nowMs: number): void {
  recentRunTimestamps.push(nowMs);
  if (recentRunTimestamps.length > 20) {
    recentRunTimestamps = recentRunTimestamps.slice(-20);
  }
}

function pushLog(
  bucket: WorkspaceQueueBucket,
  level: CronLogEntry["level"],
  message: string,
  correlationId?: string,
): void {
  bucket.logs.unshift({
    id: `clog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString("vi-VN"),
    level,
    workspaceId: bucket.workspaceId,
    message: message.slice(0, 320),
    correlationId,
  });
  if (bucket.logs.length > MAX_LOGS) {
    bucket.logs.length = MAX_LOGS;
  }
}

export function getSchedulerHealth(options?: {
  workspaceId?: string;
  nowMs?: number;
}): SchedulerHealth {
  const nowMs = options?.nowMs ?? Date.now();
  const storageStatus = queueRepository.getStatus();

  const targetBuckets = options?.workspaceId
    ? [getBucket(options.workspaceId)]
    : Object.values(rootState.workspaces);

  let overdueJobs = 0;
  let maxDelayMs = 0;

  for (const bucket of targetBuckets) {
    for (const job of bucket.jobs) {
      if (!isClaimableJobStatus(job.status)) continue;
      let dueMs: number | null = null;
      if (job.status === "retry_wait" && job.nextRetryAt) {
        const parsed = Date.parse(job.nextRetryAt);
        dueMs = Number.isFinite(parsed) ? parsed : null;
      } else {
        dueMs =
          typeof job.scheduledAtUtcMs === "number"
            ? job.scheduledAtUtcMs
            : parseScheduledAtToUtcMs(job.scheduledAt, bucket.workspaceTimezone);
      }
      if (dueMs !== null && dueMs <= nowMs) {
        overdueJobs += 1;
        const delay = nowMs - dueMs;
        if (delay > maxDelayMs) maxDelayMs = delay;
      }
    }
  }

  const adapterStatus = evaluateSchedulerAdapterStatus({
    lastCronExecution: rootState.lastCronExecution,
    lastSuccessfulExecution: rootState.lastSuccessfulExecution,
    previousRunTimestamps: recentRunTimestamps,
    overdueJobs,
    maxDelayMs,
    backlogRemaining: lastBacklogRemaining,
    workerStopped,
    queueStorage: storageStatus,
    nowMs,
  });

  let workerHealth: WorkerHealthState = "healthy";
  if (storageStatus.configurationRequired) {
    workerHealth = "configuration_required";
  } else if (workerStopped || adapterStatus.stalled) {
    workerHealth = "stopped";
  } else if (
    adapterStatus.mode === "vercel-cron-daily" ||
    !lastPersistOk ||
    (overdueJobs > 0 && maxDelayMs > 5 * 60_000)
  ) {
    workerHealth = "degraded";
  }

  const extraWarnings: string[] = [];
  if (adapterStatus.warning) extraWarnings.push(adapterStatus.warning);
  if (!lastPersistOk && lastPersistError) {
    extraWarnings.push(`Last persistence write failed: ${lastPersistError}`);
  }

  return {
    lastCronExecution: rootState.lastCronExecution,
    lastSuccessfulExecution: rootState.lastSuccessfulExecution,
    nextExpectedExecution: adapterStatus.nextExpectedExecution,
    overdueJobs,
    schedulerDelayMs: overdueJobs > 0 ? maxDelayMs : null,
    workerHealth,
    schedulerMode: adapterStatus.mode,
    intervalMs: adapterStatus.intervalMs,
    workspaceCount: Object.keys(rootState.workspaces).length,
    queueStorage: storageStatus,
    warning: extraWarnings.length > 0 ? extraWarnings.join(" ") : null,
    ready24x7: adapterStatus.ready24x7 && lastPersistOk,
    actualFrequencySeconds: adapterStatus.actualFrequencySeconds,
    backlogRemaining: adapterStatus.backlogRemaining,
    stalled: adapterStatus.stalled,
    maxJobsPerSweep: adapterStatus.maxJobsPerSweep,
    maxExecutionMs: adapterStatus.maxExecutionMs,
  };
}

function transitionJobStatus(job: CronDispatchJob, next: AutomationJobStatus): boolean {
  if (!isValidJobTransition(job.status, next)) {
    logStructured({
      level: "warn",
      module: "automation",
      action: "invalid_transition",
      workspaceId: job.workspaceId,
      correlationId: job.correlationId,
      result: "skipped",
      message: `Blocked invalid job transition ${job.status} -> ${next} for job ${job.id}`,
    });
    return false;
  }
  job.status = next;
  job.updatedAt = new Date().toISOString();
  return true;
}

/**
 * Atomic in-process lease claiming with expired-lease recovery so two workers
 * cannot concurrently process the same job.
 */
export function claimJobForWorker(
  job: CronDispatchJob,
  workerId = DEFAULT_WORKER_ID,
  nowMs = Date.now(),
  leaseMs = WORKER_LEASE_MS,
): boolean {
  if (job.status === "processing") {
    const leaseExpMs = job.leaseUntil ? Date.parse(job.leaseUntil) : 0;
    if (Number.isFinite(leaseExpMs) && leaseExpMs > nowMs) {
      return false; // actively leased by another worker
    }
    logStructured({
      level: "warn",
      module: "automation",
      action: "recover_expired_lease",
      workspaceId: job.workspaceId,
      correlationId: job.correlationId,
      result: "pending",
      message: `Recovering job ${job.id} after expired lease from worker ${job.workerId || "unknown"}`,
    });
  } else if (!isClaimableJobStatus(job.status)) {
    return false;
  }

  job.status = "processing";
  job.workerId = workerId;
  job.leaseUntil = new Date(nowMs + leaseMs).toISOString();
  job.startedAt = job.startedAt || new Date(nowMs).toISOString();
  job.updatedAt = new Date(nowMs).toISOString();
  return true;
}

function releaseLease(job: CronDispatchJob): void {
  job.leaseUntil = null;
  job.workerId = null;
  job.updatedAt = new Date().toISOString();
}

async function dispatchOutboundWebhook(
  url: string,
  eventName: string,
  payload: Record<string, unknown>,
  options?: { idempotencyKey?: string; correlationId?: string },
): Promise<{
  ok: boolean;
  status: number;
  retryAfterHeader: string | null;
  body: Record<string, unknown> | null;
  timedOut: boolean;
  networkError?: string;
}> {
  if (!url || !isSafeUrlValidator(url)) {
    return {
      ok: false,
      status: 0,
      retryAfterHeader: null,
      body: null,
      timedOut: false,
      networkError: "Webhook URL is not configured or failed HTTPS safety check",
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const upstream = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-SocialFlow-Event": eventName,
        ...(options?.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : {}),
        ...(options?.correlationId ? { "X-Correlation-Id": options.correlationId } : {}),
      },
      body: JSON.stringify({
        event: eventName,
        timestamp: new Date().toISOString(),
        ...payload,
      }),
      signal: controller.signal,
    });
    const retryAfterHeader = upstream.headers.get("retry-after");
    let body: Record<string, unknown> | null = null;
    try {
      const text = await upstream.text();
      if (text) {
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === "object") body = parsed as Record<string, unknown>;
      }
    } catch {
      body = null;
    }
    return { ok: upstream.ok, status: upstream.status, retryAfterHeader, body, timedOut: false };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      status: 0,
      retryAfterHeader: null,
      body: null,
      timedOut: isAbort,
      networkError: err instanceof Error ? err.message : "Network error",
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * True Automation Engine job dispatcher scoped strictly to the job's workspace bucket.
 */
export async function dispatchSingleJob(
  job: CronDispatchJob,
  options?: {
    workerId?: string;
    nowMs?: number;
    fetcher?: typeof dispatchOutboundWebhook;
  },
): Promise<CronDispatchJob> {
  const bucket = getBucket(job.workspaceId);
  const startedMs = options?.nowMs ?? Date.now();
  const claimed = claimJobForWorker(job, options?.workerId, startedMs);
  if (!claimed) return job;

  job.attempts += 1;
  job.retryCount = Math.max(0, job.attempts - 1);
  job.executionMode = bucket.executionMode;

  try {
    // 1. Explicit Demo Mode — never fakes live publishing
    if (bucket.executionMode === "demo") {
      transitionJobStatus(job, "simulated");
      job.completedAt = new Date(startedMs).toISOString();
      job.lastError = undefined;
      job.errorCategory = undefined;
      job.lastOutcome =
        "[DEMO MODE · Mô phỏng] Tác vụ đã chạy mô phỏng thành công. Không tác động tới tài khoản mạng xã hội thật.";
      bucket.totalSimulated += 1;
      pushLog(
        bucket,
        "info",
        `[DEMO · Mô phỏng] "${job.title.slice(0, 48)}" → simulated (không tính vào bài đã đăng thật).`,
        job.correlationId,
      );
      logStructured({
        level: "info",
        module: "automation",
        action: "dispatch_job",
        workspaceId: job.workspaceId,
        correlationId: job.correlationId,
        durationMs: Date.now() - startedMs,
        result: "simulated",
        message: `Job ${job.id} executed in demo mode`,
      });
      return job;
    }

    // 2. Live Mode requires configured & safe outbound connection for this workspace
    const hasWebhook = Boolean(
      bucket.outboundWebhookUrl && isSafeUrlValidator(bucket.outboundWebhookUrl),
    );
    if (!hasWebhook) {
      transitionJobStatus(job, "configuration_required");
      job.errorCategory = "configuration";
      job.lastError = "Chưa cấu hình URL Webhook hoặc kết nối nền tảng chính thức (LIVE MODE).";
      job.lastOutcome = "Cần cấu hình kết nối trước khi chạy thật — không tự đánh dấu đã xuất bản.";
      pushLog(
        bucket,
        "warn",
        `[Cần cấu hình] "${job.title.slice(0, 44)}" dừng ở configuration_required (LIVE MODE thiếu webhook/API).`,
        job.correlationId,
      );
      logStructured({
        level: "warn",
        module: "automation",
        action: "dispatch_job",
        workspaceId: job.workspaceId,
        correlationId: job.correlationId,
        result: "skipped",
        errorCode: "CONFIGURATION_REQUIRED",
        message: `Job ${job.id} requires outbound connection configuration`,
      });
      return job;
    }

    // 3. Live Outbound Dispatch with idempotency key & correlation ID
    const doFetch = options?.fetcher ?? dispatchOutboundWebhook;
    const result = await doFetch(
      bucket.outboundWebhookUrl,
      "cron.post_dispatched",
      {
        job: {
          jobId: job.jobId,
          workspaceId: job.workspaceId,
          provider: job.provider,
          title: job.title,
          content: job.content,
          targetPage: job.targetPage,
          platform: job.platform,
          scheduledAt: job.scheduledAt,
          executionMode: job.executionMode,
        },
      },
      { idempotencyKey: job.idempotencyKey, correlationId: job.correlationId },
    );

    if (result.ok) {
      const nowIso = new Date().toISOString();
      job.dispatchedAt = nowIso;
      job.lastError = undefined;
      job.errorCategory = undefined;
      bucket.totalDispatched += 1;

      const confirmedFlag = result.body?.confirmed === true;
      const extPostId =
        typeof result.body?.externalPostId === "string" && result.body.externalPostId.trim()
          ? result.body.externalPostId.trim().slice(0, 120)
          : typeof result.body?.postId === "string" && result.body.postId.trim()
            ? result.body.postId.trim().slice(0, 120)
            : undefined;
      const extPostUrl =
        typeof result.body?.externalPostUrl === "string" &&
        /^https:\/\//i.test(result.body.externalPostUrl)
          ? result.body.externalPostUrl.trim().slice(0, 300)
          : undefined;

      if (extPostId) job.externalPostId = extPostId;
      if (extPostUrl) job.externalPostUrl = extPostUrl;

      if (confirmedFlag && extPostId) {
        transitionJobStatus(job, "published");
        job.publishedAt = nowIso;
        job.confirmedAt = nowIso;
        job.completedAt = nowIso;
        job.lastOutcome = `Đã xuất bản thật & xác nhận từ nền tảng (ID: ${extPostId})`;
        bucket.totalPublished += 1;
        pushLog(
          bucket,
          "success",
          `[Đã xuất bản thật] "${job.title.slice(0, 44)}" (ID: ${extPostId}).`,
          job.correlationId,
        );
      } else {
        transitionJobStatus(job, "dispatched");
        job.lastOutcome = `Đã gửi yêu cầu tới Webhook (HTTP ${result.status}) — chờ nền tảng xác nhận cuối để chuyển sang published.`;
        pushLog(
          bucket,
          "info",
          `[Đã gửi yêu cầu] "${job.title.slice(0, 44)}" → Webhook HTTP ${result.status} (chưa ghi nhận published).`,
          job.correlationId,
        );
      }

      logStructured({
        level: "info",
        module: "automation",
        action: "dispatch_job",
        workspaceId: job.workspaceId,
        correlationId: job.correlationId,
        durationMs: Date.now() - startedMs,
        result: "ok",
        message: `Job ${job.id} reached status ${job.status} (HTTP ${result.status})`,
      });
      return job;
    }

    // 4. Error taxonomy & Retry / Unknown Delivery handling
    const category = classifyDeliveryError({
      httpStatus: result.status,
      errorMessage: result.networkError,
      timedOut: result.timedOut,
    });
    job.errorCategory = category;
    const reason = result.networkError || `HTTP ${result.status}`;
    job.lastError = reason;

    if (category === "unknown_delivery") {
      transitionJobStatus(job, "confirmation_pending");
      job.lastOutcome = `Kết quả gửi chưa xác định (${reason}) — tạm dừng ở confirmation_pending để đối soát trước khi thử lại.`;
      pushLog(
        bucket,
        "warn",
        `[Cần đối soát] "${job.title.slice(0, 42)}" chưa rõ kết quả gửi (${reason}). Tránh gửi lặp.`,
        job.correlationId,
      );
      return job;
    }

    if (category === "authentication" || category === "configuration") {
      transitionJobStatus(job, "configuration_required");
      job.lastOutcome = `Lỗi xác thực/cấu hình (${reason}). Vui lòng kiểm tra khóa kết nối.`;
      pushLog(
        bucket,
        "error",
        `[Lỗi cấu hình] "${job.title.slice(0, 44)}" (${reason}).`,
        job.correlationId,
      );
      return job;
    }

    if (isRetryableErrorCategory(category) && job.attempts < job.maxAttempts) {
      const delayMs = computeBackoffDelayMs({
        attempt: job.attempts,
        retryAfterHeader: result.retryAfterHeader,
        nowMs: startedMs,
      });
      const minutes = Math.max(1, Math.round(delayMs / 60_000));
      transitionJobStatus(job, "retry_wait");
      job.nextRetryAt = new Date(startedMs + delayMs).toISOString();
      job.lastOutcome = `Lỗi tạm thời (${category} · ${reason}) lần ${job.attempts}/${job.maxAttempts} — thử lại sau ~${minutes} phút.`;
      bucket.totalRetries += 1;
      pushLog(
        bucket,
        "warn",
        `[Retry ${job.attempts}/${job.maxAttempts}] "${job.title.slice(0, 40)}" (${reason}), hẹn sau ~${minutes}p.`,
        job.correlationId,
      );
    } else {
      transitionJobStatus(job, "failed");
      job.completedAt = new Date().toISOString();
      job.lastOutcome = `Thất bại (${category} · ${reason}) sau ${job.attempts}/${job.maxAttempts} lần thử.`;
      pushLog(
        bucket,
        "error",
        `[Thất bại] "${job.title.slice(0, 44)}" (${category}: ${reason}).`,
        job.correlationId,
      );
    }

    logStructured({
      level: "warn",
      module: "automation",
      action: "dispatch_job",
      workspaceId: job.workspaceId,
      correlationId: job.correlationId,
      durationMs: Date.now() - startedMs,
      result: "error",
      errorCode: category.toUpperCase(),
      message: `Job ${job.id} error: ${reason} -> ${job.status}`,
    });
    return job;
  } finally {
    releaseLease(job);
    persist();
  }
}

async function evaluateDailyBiologicalClock(
  bucket: WorkspaceQueueBucket,
  now = new Date(),
): Promise<DailyRoutineId[]> {
  const { dateIso, hhmm } = getDateTimePartsInTimezone(now, bucket.workspaceTimezone);
  const fired: DailyRoutineId[] = [];

  for (const routine of bucket.dailyRoutines) {
    if (!routine.enabled) continue;
    if (routine.lastRunDate === dateIso) continue;
    if (hhmm >= routine.timeHHMM) {
      routine.lastRunDate = dateIso;
      routine.lastRunAt = now.toISOString();
      routine.runCount += 1;
      fired.push(routine.id);
      const prefix = bucket.executionMode === "demo" ? "[DEMO · Đồng hồ 24/7" : "[Đồng hồ 24/7";
      pushLog(bucket, "info", `${prefix} · ${routine.timeHHMM}] Kích hoạt: ${routine.labelVi}.`);

      if (
        bucket.executionMode === "live" &&
        bucket.outboundWebhookUrl &&
        isSafeUrlValidator(bucket.outboundWebhookUrl)
      ) {
        void dispatchOutboundWebhook(bucket.outboundWebhookUrl, `routine.${routine.id}`, {
          workspaceId: bucket.workspaceId,
          routineId: routine.id,
          timeHHMM: routine.timeHHMM,
          label: routine.labelVi,
          dateIso,
        }).catch(() => {
          // Handled silently in background routine notification
        });
      }
    }
  }

  return fired;
}

export async function runCronSweep(options?: {
  workspaceId?: string;
  forceNextOne?: boolean;
  nowMs?: number;
  maxBatch?: number;
  workerId?: string;
}): Promise<{
  sweptAt: string;
  executionMode: ExecutionMode;
  dispatchedIds: string[];
  simulatedIds: string[];
  configRequiredIds: string[];
  firedRoutines: DailyRoutineId[];
  sweptWorkspaces: string[];
}> {
  const nowMs = options?.nowMs ?? Date.now();
  const nowDate = new Date(nowMs);
  const sweptAt = nowDate.toISOString();
  rootState.lastCronExecution = sweptAt;

  const targetBuckets = options?.workspaceId
    ? [getBucket(options.workspaceId)]
    : Object.values(rootState.workspaces);

  const dispatchedIds: string[] = [];
  const simulatedIds: string[] = [];
  const configRequiredIds: string[] = [];
  const firedRoutines: DailyRoutineId[] = [];
  const sweptWorkspaces: string[] = [];

  for (const bucket of targetBuckets) {
    bucket.lastSweepAt = sweptAt;
    sweptWorkspaces.push(bucket.workspaceId);

    if (!bucket.cronEnabled && !options?.forceNextOne) {
      continue;
    }

    const bucketFired = await evaluateDailyBiologicalClock(bucket, nowDate);
    firedRoutines.push(...bucketFired);

    const eligible = bucket.jobs.filter((job) => {
      if (job.status === "processing") {
        const leaseExp = job.leaseUntil ? Date.parse(job.leaseUntil) : 0;
        return !Number.isFinite(leaseExp) || leaseExp <= nowMs;
      }
      if (!isClaimableJobStatus(job.status)) return false;
      if (job.status === "retry_wait" && job.nextRetryAt) {
        return Date.parse(job.nextRetryAt) <= nowMs;
      }
      if (options?.forceNextOne) return true;
      const dueTs =
        typeof job.scheduledAtUtcMs === "number"
          ? job.scheduledAtUtcMs
          : parseScheduledAtToUtcMs(job.scheduledAt, bucket.workspaceTimezone);
      return dueTs !== null && dueTs <= nowMs;
    });

    const maxBatch = Math.min(20, Math.max(1, options?.maxBatch ?? (options?.forceNextOne ? 1 : 5)));
    const batch = eligible.slice(0, maxBatch);

    for (const job of batch) {
      await dispatchSingleJob(job, { workerId: options?.workerId, nowMs });
      if (job.status === "dispatched" || job.status === "published") {
        dispatchedIds.push(job.id);
      } else if (job.status === "simulated") {
        simulatedIds.push(job.id);
      } else if (job.status === "configuration_required") {
        configRequiredIds.push(job.id);
      }
    }

    bucket.lastSuccessfulCronAt = sweptAt;

    if (options?.forceNextOne && batch.length === 0) {
      pushLog(
        bucket,
        "info",
        "[Cron 24/7] Quét hàng đợi xong — chưa có bài đến hạn ở trạng thái chờ xử lý.",
      );
    }
  }

  rootState.lastSuccessfulExecution = sweptAt;
  persist();

  const primaryBucket = getBucket(options?.workspaceId);
  return {
    sweptAt,
    executionMode: primaryBucket.executionMode,
    dispatchedIds,
    simulatedIds,
    configRequiredIds,
    firedRoutines,
    sweptWorkspaces,
  };
}

export function registerSafeUrlValidator(urlValidator: (url: string) => boolean): void {
  isSafeUrlValidator = urlValidator;
}

export function startAutonomousCronWorker(urlValidator: (url: string) => boolean): void {
  registerSafeUrlValidator(urlValidator);
  workerStopped = false;
  // Never spawn setInterval on serverless or in automated test runs
  if (process.env.VERCEL || sweepInterval || process.env.NODE_ENV === "test") return;
  sweepInterval = setInterval(() => {
    void runCronSweep();
  }, NODE_SWEEP_INTERVAL_MS);
}

export function stopAutonomousCronWorker(): void {
  if (sweepInterval) {
    clearInterval(sweepInterval);
    sweepInterval = null;
  }
  workerStopped = true;
}

export function configureQueueRepository(
  repo: QueueRepository<PersistedMultiWorkspaceSnapshot>,
): void {
  queueRepository = repo;
  rootState = hydrateState(queueRepository);
}

export function setExecutionMode(
  mode: ExecutionMode,
  workspaceId?: string,
): AutonomousRuntimeState {
  const bucket = getBucket(workspaceId);
  bucket.executionMode = mode === "live" ? "live" : "demo";
  pushLog(
    bucket,
    "info",
    bucket.executionMode === "live"
      ? `Chuyển workspace "${bucket.workspaceId}" sang LIVE MODE — yêu cầu kết nối thật để gửi/xuất bản.`
      : `Chuyển workspace "${bucket.workspaceId}" sang DEMO MODE — mọi tác vụ chạy mô phỏng an toàn.`,
  );
  persist();
  return getAutonomousRuntimeStatus(bucket.workspaceId);
}

/**
 * Workspace-isolated queue synchronization.
 * Updating Workspace A never removes, alters, or touches Workspace B.
 * Existing protected jobs (published / dispatched / confirmation_pending / processing)
 * inside the target workspace are always preserved even when `posts` is empty.
 */
export function syncCronQueue(payload: {
  cronEnabled?: boolean;
  executionMode?: ExecutionMode;
  workspaceTimezone?: string;
  workspaceId?: string;
  ownerId?: string;
  outboundWebhookUrl?: string;
  shippingWebhookUrl?: string;
  posts?: {
    id: string;
    title: string;
    content: string;
    targetPage: string;
    platform: string;
    scheduledAt: string;
    status: string;
    idempotencyKey?: string;
  }[];
}): AutonomousRuntimeState {
  const workspaceId = sanitizeWorkspaceId(payload.workspaceId);
  const bucket = getBucket(workspaceId);

  if (typeof payload.cronEnabled === "boolean") {
    bucket.cronEnabled = payload.cronEnabled;
  }
  if (payload.executionMode === "demo" || payload.executionMode === "live") {
    bucket.executionMode = payload.executionMode;
  }
  if (typeof payload.workspaceTimezone === "string" && payload.workspaceTimezone.trim()) {
    bucket.workspaceTimezone = payload.workspaceTimezone.trim().slice(0, 64);
  }

  if (typeof payload.outboundWebhookUrl === "string") {
    const cleanUrl = payload.outboundWebhookUrl.trim();
    if (!cleanUrl) {
      bucket.outboundWebhookUrl = "";
    } else if (isSafeUrlValidator(cleanUrl)) {
      bucket.outboundWebhookUrl = cleanUrl.slice(0, 500);
    }
  }

  if (typeof payload.shippingWebhookUrl === "string") {
    const cleanShipUrl = payload.shippingWebhookUrl.trim();
    if (!cleanShipUrl) {
      bucket.shippingWebhookUrl = "";
    } else if (isSafeUrlValidator(cleanShipUrl)) {
      bucket.shippingWebhookUrl = cleanShipUrl.slice(0, 500);
    }
  }

  if (Array.isArray(payload.posts)) {
    const existingById = new Map(bucket.jobs.map((j) => [j.id, j]));
    const includedIds = new Set<string>();
    const nextJobs: CronDispatchJob[] = [];
    const ownerId = String(payload.ownerId || "system").slice(0, 64);
    const nowIso = new Date().toISOString();

    for (const p of payload.posts.slice(0, MAX_JOBS)) {
      const id = String(p.id || "").slice(0, 80);
      if (!id || includedIds.has(id)) continue;
      includedIds.add(id);

      const prev = existingById.get(id);
      if (prev && PROTECTED_SYNC_STATUSES.has(prev.status)) {
        nextJobs.push(prev);
        continue;
      }
      if (p.status === "published") continue;

      const scheduledAt = String(p.scheduledAt || "").slice(0, 40);
      const idempotencyKey =
        normalizeIdempotencyKey(p.idempotencyKey) || `${workspaceId}:${id}:${scheduledAt}`;

      nextJobs.push({
        id,
        jobId: id,
        workspaceId,
        ownerId: prev?.ownerId || ownerId,
        type: "social_post",
        provider: String(p.platform || "webhook").slice(0, 40),
        title: String(p.title || "Bài viết tự động").slice(0, 180),
        content: String(p.content || "").slice(0, 3000),
        targetPage: String(p.targetPage || "SocialFlow Page").slice(0, 120),
        platform: String(p.platform || "facebook").slice(0, 40),
        scheduledAt,
        scheduledAtUtcMs: parseScheduledAtToUtcMs(scheduledAt, bucket.workspaceTimezone),
        status: prev?.status || "queued",
        executionMode: bucket.executionMode,
        attempts: prev?.attempts || 0,
        retryCount: prev?.retryCount || 0,
        maxAttempts: prev?.maxAttempts || DEFAULT_MAX_ATTEMPTS,
        nextRetryAt: prev?.nextRetryAt,
        leaseUntil: prev?.leaseUntil ?? null,
        workerId: prev?.workerId ?? null,
        idempotencyKey,
        correlationId: prev?.correlationId || crypto.randomUUID(),
        externalPostId: prev?.externalPostId,
        externalPostUrl: prev?.externalPostUrl,
        lastError: prev?.lastError,
        errorCategory: prev?.errorCategory,
        lastOutcome: prev?.lastOutcome,
        createdAt: prev?.createdAt || nowIso,
        updatedAt: nowIso,
      });
    }

    // Never silently delete already-dispatched, published, processing, or confirmation_pending jobs
    // even when client sends an empty or partial sync payload.
    for (const prev of bucket.jobs) {
      if (!includedIds.has(prev.id) && PROTECTED_SYNC_STATUSES.has(prev.status)) {
        nextJobs.push(prev);
      }
    }

    bucket.jobs = nextJobs.slice(0, MAX_JOBS);
    pushLog(
      bucket,
      "info",
      `Đã đồng bộ ${bucket.jobs.length} tác vụ cho workspace "${workspaceId}" (${bucket.executionMode.toUpperCase()}).`,
    );
  }

  persist();
  return getAutonomousRuntimeStatus(workspaceId);
}

export function confirmJobPublished(
  jobId: string,
  payload: { externalPostId: string; externalPostUrl?: string },
  workspaceId?: string,
): CronDispatchJob | null {
  const bucket = getBucket(workspaceId);
  const job = bucket.jobs.find((j) => j.id === jobId || j.jobId === jobId);
  if (!job) return null;
  const cleanExtId = String(payload.externalPostId || "").trim().slice(0, 120);
  if (!cleanExtId) return null;

  if (!transitionJobStatus(job, "published")) return null;
  const nowIso = new Date().toISOString();
  job.externalPostId = cleanExtId;
  if (payload.externalPostUrl && /^https:\/\//i.test(payload.externalPostUrl.trim())) {
    job.externalPostUrl = payload.externalPostUrl.trim().slice(0, 300);
  }
  job.publishedAt = job.publishedAt || nowIso;
  job.confirmedAt = nowIso;
  job.completedAt = nowIso;
  job.lastError = undefined;
  job.errorCategory = undefined;
  job.lastOutcome = `Đã xác nhận xuất bản thật từ nền tảng (ID: ${cleanExtId}).`;
  bucket.totalPublished += 1;
  pushLog(
    bucket,
    "success",
    `[Xác nhận xuất bản thật] "${job.title.slice(0, 44)}" (ID: ${cleanExtId}).`,
    job.correlationId,
  );
  persist();
  return { ...job };
}

export function retryJobById(jobId: string, workspaceId?: string): CronDispatchJob | null {
  const bucket = getBucket(workspaceId);
  const job = bucket.jobs.find((j) => j.id === jobId || j.jobId === jobId);
  if (!job) return null;
  if (job.status === "published" || job.status === "processing") return null;
  job.status = "queued";
  job.nextRetryAt = undefined;
  job.leaseUntil = null;
  job.workerId = null;
  job.attempts = 0;
  job.retryCount = 0;
  job.lastError = undefined;
  job.errorCategory = undefined;
  job.lastOutcome = "Đã xếp hàng thử lại thủ công.";
  job.updatedAt = new Date().toISOString();
  pushLog(bucket, "info", `[Thử lại thủ công] "${job.title.slice(0, 44)}" → queued.`, job.correlationId);
  persist();
  return { ...job };
}

export function cancelJobById(jobId: string, workspaceId?: string): CronDispatchJob | null {
  const bucket = getBucket(workspaceId);
  const job = bucket.jobs.find((j) => j.id === jobId || j.jobId === jobId);
  if (!job) return null;
  if (job.status === "published") return null;
  job.status = "cancelled";
  job.leaseUntil = null;
  job.workerId = null;
  job.completedAt = new Date().toISOString();
  job.lastOutcome = "Đã hủy tác vụ theo yêu cầu quản trị viên.";
  job.updatedAt = job.completedAt;
  pushLog(bucket, "info", `[Đã hủy] "${job.title.slice(0, 44)}".`, job.correlationId);
  persist();
  return { ...job };
}

export function listJobsFiltered(filter?: {
  status?: string;
  workspaceId?: string;
}): CronDispatchJob[] {
  const buckets = filter?.workspaceId
    ? [getBucket(filter.workspaceId)]
    : Object.values(rootState.workspaces);

  const collected: CronDispatchJob[] = [];
  for (const bucket of buckets) {
    for (const job of bucket.jobs) {
      if (filter?.status && filter.status !== "all" && job.status !== filter.status) continue;
      collected.push({ ...job });
    }
  }
  return collected;
}

export async function dispatchJobById(
  jobId: string,
  options?: {
    workspaceId?: string;
    workerId?: string;
    nowMs?: number;
    fetcher?: typeof dispatchOutboundWebhook;
  },
): Promise<CronDispatchJob | null> {
  const bucket = getBucket(options?.workspaceId);
  const job = bucket.jobs.find((j) => j.id === jobId || j.jobId === jobId);
  if (!job) return null;
  await dispatchSingleJob(job, options);
  return { ...job };
}

export function updateDailyRoutine(payload: {
  id: string;
  workspaceId?: string;
  enabled?: boolean;
  timeHHMM?: string;
}): DailyServerRoutine | null {
  const bucket = getBucket(payload.workspaceId);
  const target = bucket.dailyRoutines.find((r) => r.id === payload.id);
  if (!target) return null;
  if (typeof payload.enabled === "boolean") {
    target.enabled = payload.enabled;
  }
  if (
    typeof payload.timeHHMM === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(payload.timeHHMM.trim())
  ) {
    target.timeHHMM = payload.timeHHMM.trim();
  }
  pushLog(
    bucket,
    "info",
    `[Đồng hồ 24/7] Cập nhật mốc ${target.timeHHMM} (${target.enabled ? "BẬT" : "TẮT"}): ${target.labelVi}.`,
  );
  persist();
  return { ...target };
}

export async function triggerDailyRoutineNow(
  id: string,
  workspaceId?: string,
): Promise<DailyServerRoutine | null> {
  const bucket = getBucket(workspaceId);
  const target = bucket.dailyRoutines.find((r) => r.id === id);
  if (!target) return null;
  const { dateIso } = getDateTimePartsInTimezone(new Date(), bucket.workspaceTimezone);
  target.lastRunDate = dateIso;
  target.lastRunAt = new Date().toISOString();
  target.runCount += 1;
  pushLog(
    bucket,
    bucket.executionMode === "demo" ? "info" : "success",
    `[${bucket.executionMode === "demo" ? "DEMO · " : ""}Đồng hồ 24/7 · Chạy tay] ${target.labelVi}.`,
  );

  if (
    bucket.executionMode === "live" &&
    bucket.outboundWebhookUrl &&
    isSafeUrlValidator(bucket.outboundWebhookUrl)
  ) {
    void dispatchOutboundWebhook(bucket.outboundWebhookUrl, `routine.${target.id}`, {
      workspaceId: bucket.workspaceId,
      routineId: target.id,
      timeHHMM: target.timeHHMM,
      label: target.labelVi,
      manual: true,
    }).catch(() => {
      // ignore webhook error
    });
  }
  persist();
  return { ...target };
}

export function verifyInboundWebhookSecret(providedHeader: string | undefined): boolean {
  const configuredSecret = (process.env.INBOUND_WEBHOOK_SECRET || "").trim();
  if (!configuredSecret) {
    return process.env.REQUIRE_WEBHOOK_SECRET !== "true";
  }
  const incoming = String(providedHeader || "").trim();
  if (!incoming) return false;
  const a = Buffer.from(configuredSecret, "utf8");
  const b = Buffer.from(incoming, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyCronSecret(authorizationHeader: string | undefined): boolean {
  const configuredSecret = (process.env.CRON_SECRET || "").trim();
  if (!configuredSecret) {
    return process.env.REQUIRE_CRON_SECRET !== "true" && !process.env.VERCEL;
  }
  const expected = `Bearer ${configuredSecret}`;
  const incoming = String(authorizationHeader || "").trim();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(incoming, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function recordInboundWebhookEvent(
  raw: Record<string, unknown>,
  workspaceId?: string,
): InboundWebhookEvent {
  const bucket = getBucket(workspaceId || (typeof raw.workspaceId === "string" ? raw.workspaceId : undefined));
  const qtyNum = Number(raw.qty);
  const safeQty = Number.isFinite(qtyNum) ? Math.min(2000, Math.max(1, Math.round(qtyNum))) : 5;
  const rawRef = String(raw.refCode || raw.ref || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 24);
  const event: InboundWebhookEvent = {
    id: `inb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    receivedAt: new Date().toISOString(),
    source: String(raw.source || "website").trim().slice(0, 80),
    customerName: String(raw.customerName || raw.name || "Khách đặt hàng Website")
      .trim()
      .slice(0, 100),
    phone: String(raw.phone || "")
      .replace(/[^\d+\s-]/g, "")
      .trim()
      .slice(0, 24),
    city: String(raw.city || "TP. Hồ Chí Minh").trim().slice(0, 80),
    shippingAddress: String(raw.shippingAddress || raw.address || "Giao theo địa chỉ xác nhận")
      .trim()
      .slice(0, 220),
    sku: String(raw.sku || "SKU-DEFAULT")
      .trim()
      .toUpperCase()
      .slice(0, 40),
    qty: safeQty,
    grindType: String(raw.grindType || "Mặc định").trim().slice(0, 60),
    refCode: rawRef || undefined,
    notes: String(raw.notes || "Đơn tự động đổ về từ Webhook").trim().slice(0, 240),
    ingested: false,
  };

  bucket.inboundEvents.unshift(event);
  if (bucket.inboundEvents.length > MAX_EVENTS) bucket.inboundEvents.length = MAX_EVENTS;
  pushLog(
    bucket,
    "info",
    `[Inbound Webhook · ${event.source}] Nhận đơn từ ${event.customerName} (${event.qty}× ${event.sku}).`,
  );
  persist();
  return event;
}

export function markInboundEventsIngested(ids: string[], workspaceId?: string): number {
  const bucket = getBucket(workspaceId);
  const idSet = new Set(ids.map((i) => String(i)));
  let count = 0;
  for (const ev of bucket.inboundEvents) {
    if (idSet.has(ev.id) && !ev.ingested) {
      ev.ingested = true;
      count += 1;
    }
  }
  if (count > 0) persist();
  return count;
}

/**
 * Bank transfer reconciliation with strict per-workspace idempotency deduplication by bankRef.
 */
export function recordBankPaymentEvent(
  raw: Record<string, unknown>,
  workspaceId?: string,
): BankPaymentEvent {
  const bucket = getBucket(workspaceId || (typeof raw.workspaceId === "string" ? raw.workspaceId : undefined));
  const bReg = getBankRefRegistry(bucket.workspaceId);

  const rawAmount = Number(raw.transferAmount ?? raw.amount ?? raw.amountVnd ?? 0);
  const safeAmount = Number.isFinite(rawAmount)
    ? Math.min(500_000_000, Math.max(1000, Math.round(rawAmount)))
    : 0;
  const memo = String(raw.content || raw.description || raw.memo || "")
    .trim()
    .slice(0, 240);
  const bankName = String(raw.gateway || raw.bankName || "VietQR NAPAS").trim().slice(0, 48);
  const bankRef = String(raw.referenceCode || raw.bankRef || `FT${Date.now().toString().slice(-8)}`)
    .replace(/[^A-Za-z0-9_-]/g, "")
    .slice(0, 36);

  const existingId = bReg.get(bankRef);
  if (existingId) {
    const existing = bucket.bankPayments.find((e) => e.id === existingId);
    if (existing) {
      return { ...existing, duplicate: true };
    }
  }

  const match = memo.match(ORDER_CODE_REGEX);
  const matchedOrderCode = match ? match[1].toUpperCase() : null;

  const event: BankPaymentEvent = {
    id: `bank-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    receivedAt: new Date().toISOString(),
    bankName,
    bankRef,
    amountVnd: safeAmount,
    memo,
    matchedOrderCode,
    reconciled: false,
  };

  bReg.set(bankRef, event.id);
  bucket.bankPayments.unshift(event);
  if (bucket.bankPayments.length > MAX_EVENTS) bucket.bankPayments.length = MAX_EVENTS;
  pushLog(
    bucket,
    "success",
    `[Bank Reconciliation · ${bankName}] +${safeAmount.toLocaleString("vi-VN")}đ · ${matchedOrderCode ? `Khớp ${matchedOrderCode}` : "Chờ khớp đơn"} (${bankRef}).`,
  );
  persist();
  return event;
}

export function markBankPaymentsReconciled(ids: string[], workspaceId?: string): number {
  const bucket = getBucket(workspaceId);
  const idSet = new Set(ids.map((i) => String(i)));
  let count = 0;
  for (const ev of bucket.bankPayments) {
    if (idSet.has(ev.id) && !ev.reconciled) {
      ev.reconciled = true;
      count += 1;
    }
  }
  if (count > 0) persist();
  return count;
}

/**
 * Shipping order dispatch scoped to workspace.
 */
export async function dispatchShippingOrder(payload: {
  workspaceId?: string;
  orderCode: string;
  carrier: string;
  customerName: string;
  phone: string;
  shippingAddress: string;
  codAmountVnd: number;
  weightGrams: number;
}): Promise<{
  status: "dispatched" | "simulated" | "configuration_required" | "failed";
  carrier: ShippingCarrier;
  trackingCode: string | null;
  dispatchedViaWebhook: boolean;
  simulated: boolean;
  message: string;
  event: ShippingStatusEvent | null;
}> {
  const bucket = getBucket(payload.workspaceId);
  const safeCarrier: ShippingCarrier = ALLOWED_CARRIERS.has(payload.carrier as ShippingCarrier)
    ? (payload.carrier as ShippingCarrier)
    : "GHTK";
  const cleanOrderCode = String(payload.orderCode || "DH-ORDER")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 36);
  const prefix = safeCarrier === "ViettelPost" ? "VTP" : safeCarrier;

  if (bucket.shippingWebhookUrl && isSafeUrlValidator(bucket.shippingWebhookUrl)) {
    const res = await dispatchOutboundWebhook(bucket.shippingWebhookUrl, "shipping.create_order", {
      workspaceId: bucket.workspaceId,
      carrier: safeCarrier,
      orderCode: cleanOrderCode,
      customerName: String(payload.customerName || "").slice(0, 100),
      phone: String(payload.phone || "").slice(0, 24),
      shippingAddress: String(payload.shippingAddress || "").slice(0, 220),
      codAmountVnd: Math.max(0, Math.round(Number(payload.codAmountVnd) || 0)),
      weightGrams: Math.max(100, Math.round(Number(payload.weightGrams) || 500)),
    });
    if (!res.ok) {
      pushLog(bucket, "error", `[Vận đơn ${safeCarrier}] Lỗi gửi ${cleanOrderCode} (HTTP ${res.status}).`);
      return {
        status: "failed",
        carrier: safeCarrier,
        trackingCode: null,
        dispatchedViaWebhook: false,
        simulated: false,
        message: `Cổng vận chuyển ${safeCarrier} từ chối yêu cầu (${res.networkError || `HTTP ${res.status}`}).`,
        event: null,
      };
    }

    const trackingCode =
      typeof res.body?.trackingCode === "string" && res.body.trackingCode.trim()
        ? res.body.trackingCode.trim().slice(0, 48)
        : null;
    const event: ShippingStatusEvent = {
      id: `ship-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      receivedAt: new Date().toISOString(),
      carrier: safeCarrier,
      trackingCode: trackingCode || "PENDING-CARRIER",
      orderCode: cleanOrderCode,
      nextStatus: "packing",
      note: trackingCode
        ? `Cổng ${safeCarrier} đã xác nhận mã vận đơn ${trackingCode}.`
        : `Đã gửi yêu cầu tạo vận đơn sang ${safeCarrier} — đang chờ mã vận đơn thật.`,
      ingested: true,
      simulated: false,
    };
    bucket.shippingEvents.unshift(event);
    if (bucket.shippingEvents.length > MAX_EVENTS) bucket.shippingEvents.length = MAX_EVENTS;
    pushLog(bucket, "success", `[Vận đơn ${safeCarrier}] ${cleanOrderCode} → ${event.trackingCode}.`);
    persist();
    return {
      status: "dispatched",
      carrier: safeCarrier,
      trackingCode,
      dispatchedViaWebhook: true,
      simulated: false,
      message: event.note,
      event,
    };
  }

  if (bucket.executionMode === "live") {
    pushLog(bucket, "warn", `[Vận đơn · Cần cấu hình] ${cleanOrderCode} chưa có URL webhook ${safeCarrier}.`);
    return {
      status: "configuration_required",
      carrier: safeCarrier,
      trackingCode: null,
      dispatchedViaWebhook: false,
      simulated: false,
      message: `Chưa cấu hình URL Webhook vận chuyển cho ${safeCarrier} trong LIVE MODE. Không tự sinh mã vận đơn giả.`,
      event: null,
    };
  }

  const demoCode = `DEMO-${prefix}-${cleanOrderCode.slice(-6)}`;
  const event: ShippingStatusEvent = {
    id: `ship-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    receivedAt: new Date().toISOString(),
    carrier: safeCarrier,
    trackingCode: demoCode,
    orderCode: cleanOrderCode,
    nextStatus: "packing",
    note: `[DEMO MODE · Mô phỏng] Mã vận đơn thử nghiệm ${demoCode} — không có đơn thật trên ${safeCarrier}.`,
    ingested: true,
    simulated: true,
  };
  bucket.shippingEvents.unshift(event);
  if (bucket.shippingEvents.length > MAX_EVENTS) bucket.shippingEvents.length = MAX_EVENTS;
  pushLog(bucket, "info", `[DEMO · Vận đơn] ${cleanOrderCode} → ${demoCode}.`);
  persist();
  return {
    status: "simulated",
    carrier: safeCarrier,
    trackingCode: demoCode,
    dispatchedViaWebhook: false,
    simulated: true,
    message: event.note,
    event,
  };
}

export function recordShippingStatusWebhook(
  raw: Record<string, unknown>,
  workspaceId?: string,
): ShippingStatusEvent & { duplicate?: boolean } {
  const bucket = getBucket(workspaceId || (typeof raw.workspaceId === "string" ? raw.workspaceId : undefined));
  const sReg = getShippingCallbackRegistry(bucket.workspaceId);

  const carrierRaw = String(raw.carrier || "GHTK");
  const safeCarrier: ShippingCarrier = ALLOWED_CARRIERS.has(carrierRaw as ShippingCarrier)
    ? (carrierRaw as ShippingCarrier)
    : "GHTK";
  const statusRaw = String(raw.status || "completed").toLowerCase();
  const nextStatus: ShippingStatusEvent["nextStatus"] =
    statusRaw === "packing"
      ? "packing"
      : statusRaw === "shipping" || statusRaw === "delivering"
        ? "shipping"
        : "completed";

  const orderCode = String(raw.orderCode || "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 36);
  const trackingCode = String(raw.trackingCode || `${safeCarrier}-AUTO`)
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 36);

  const dedupKey = `${safeCarrier}:${trackingCode}:${orderCode}:${nextStatus}`;
  const prevId = sReg.get(dedupKey);
  if (prevId) {
    const existing = bucket.shippingEvents.find((e) => e.id === prevId);
    if (existing) {
      return { ...existing, duplicate: true };
    }
  }

  const event: ShippingStatusEvent = {
    id: `ship-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    receivedAt: new Date().toISOString(),
    carrier: safeCarrier,
    trackingCode,
    orderCode,
    nextStatus,
    note: String(raw.note || `Cập nhật trạng thái từ ${safeCarrier}: ${nextStatus}`).slice(0, 200),
    ingested: false,
    simulated: false,
  };

  sReg.set(dedupKey, event.id);
  bucket.shippingEvents.unshift(event);
  if (bucket.shippingEvents.length > MAX_EVENTS) bucket.shippingEvents.length = MAX_EVENTS;
  pushLog(
    bucket,
    "success",
    `[Webhook Ship · ${safeCarrier}] Đơn ${orderCode || trackingCode} → ${nextStatus.toUpperCase()}.`,
  );
  persist();
  return event;
}

export function markShippingEventsIngested(ids: string[], workspaceId?: string): number {
  const bucket = getBucket(workspaceId);
  const idSet = new Set(ids.map((i) => String(i)));
  let count = 0;
  for (const ev of bucket.shippingEvents) {
    if (idSet.has(ev.id) && !ev.ingested) {
      ev.ingested = true;
      count += 1;
    }
  }
  if (count > 0) persist();
  return count;
}

export function getAutonomousRuntimeStatus(workspaceId?: string): AutonomousRuntimeState {
  const bucket = getBucket(workspaceId);
  const schedulerHealth = getSchedulerHealth({ workspaceId: bucket.workspaceId });
  return {
    workspaceId: bucket.workspaceId,
    executionMode: bucket.executionMode,
    workspaceTimezone: bucket.workspaceTimezone,
    cronEnabled: bucket.cronEnabled,
    outboundWebhookUrl: bucket.outboundWebhookUrl,
    shippingWebhookUrl: bucket.shippingWebhookUrl,
    lastSweepAt: bucket.lastSweepAt,
    lastSuccessfulCronAt: bucket.lastSuccessfulCronAt,
    totalDispatched: bucket.totalDispatched,
    totalPublished: bucket.totalPublished,
    totalSimulated: bucket.totalSimulated,
    totalRetries: bucket.totalRetries,
    jobs: bucket.jobs.map((j) => ({ ...j })),
    logs: [...bucket.logs],
    inboundEvents: [...bucket.inboundEvents],
    bankPayments: [...bucket.bankPayments],
    shippingEvents: [...bucket.shippingEvents],
    dailyRoutines: bucket.dailyRoutines.map((r) => ({ ...r })),
    jobSummary: summarizeJobStatuses(bucket.jobs),
    persistence: schedulerHealth.queueStorage,
    schedulerHealth,
  };
}

export function resetAutonomousRuntimeForTest(options?: {
  executionMode?: ExecutionMode;
  repository?: QueueRepository<PersistedMultiWorkspaceSnapshot>;
}): void {
  queueRepository = options?.repository ?? new MemoryQueueRepository<PersistedMultiWorkspaceSnapshot>("test");
  workerStopped = false;
  recentRunTimestamps = [];
  lastBacklogRemaining = 0;
  lastPersistOk = true;
  lastPersistError = null;
  rootState = options?.repository ? hydrateState(queueRepository) : createDefaultMultiSnapshot();
  if (!options?.repository) {
    bankRefRegistries.clear();
    shippingCallbackRegistries.clear();
  }
  if (options?.executionMode) {
    getBucket(DEFAULT_WORKSPACE_ID).executionMode = options.executionMode;
  }
}

// =====================================================================
// V1.2.2 ASYNC REPOSITORY-BACKED RUNTIME (FIRESTORE / FILE / MEMORY)
// =====================================================================

export function getActiveQueueRepository(): QueueRepository<PersistedMultiWorkspaceSnapshot> {
  return queueRepository;
}

function bucketToPersistedSettings(bucket: WorkspaceQueueBucket): PersistedWorkspaceSettings {
  return {
    workspaceId: bucket.workspaceId,
    executionMode: bucket.executionMode,
    workspaceTimezone: bucket.workspaceTimezone,
    cronEnabled: bucket.cronEnabled,
    outboundWebhookUrl: bucket.outboundWebhookUrl,
    shippingWebhookUrl: bucket.shippingWebhookUrl,
    lastSweepAt: bucket.lastSweepAt,
    lastSuccessfulCronAt: bucket.lastSuccessfulCronAt,
    totalDispatched: bucket.totalDispatched,
    totalPublished: bucket.totalPublished,
    totalSimulated: bucket.totalSimulated,
    totalRetries: bucket.totalRetries,
    updatedAt: new Date().toISOString(),
  };
}

function applyPersistedWorkspaceToBucket(
  bucket: WorkspaceQueueBucket,
  settings: PersistedWorkspaceSettings | null,
  jobs: PersistedJobRecord[],
  logs: CronLogEntry[],
): void {
  if (settings) {
    bucket.executionMode = settings.executionMode === "live" ? "live" : "demo";
    bucket.workspaceTimezone = settings.workspaceTimezone || DEFAULT_WORKSPACE_TIMEZONE;
    bucket.cronEnabled = typeof settings.cronEnabled === "boolean" ? settings.cronEnabled : true;
    bucket.outboundWebhookUrl = settings.outboundWebhookUrl || "";
    bucket.shippingWebhookUrl = settings.shippingWebhookUrl || "";
    bucket.lastSweepAt = settings.lastSweepAt || null;
    bucket.lastSuccessfulCronAt = settings.lastSuccessfulCronAt || null;
    bucket.totalDispatched = Number(settings.totalDispatched) || 0;
    bucket.totalPublished = Number(settings.totalPublished) || 0;
    bucket.totalSimulated = Number(settings.totalSimulated) || 0;
    bucket.totalRetries = Number(settings.totalRetries) || 0;
  }
  bucket.jobs = jobs.map((j) =>
    normalizeJobRecord(j as unknown as CronDispatchJob, bucket.workspaceId, bucket.workspaceTimezone),
  );
  if (logs.length > 0) {
    bucket.logs = logs.slice(0, MAX_LOGS);
  }
}

export async function initializeAutonomousRuntime(): Promise<QueueRepositoryStatus> {
  const status = await queueRepository.initialize();
  if (status.backend === "firestore" && status.durable) {
    const wsIds = await queueRepository.listWorkspaces();
    for (const wsId of wsIds.slice(0, 50)) {
      await hydrateWorkspaceFromRepository(wsId);
    }
  }
  return status;
}

export async function hydrateWorkspaceFromRepository(workspaceId?: string): Promise<WorkspaceQueueBucket> {
  const wsId = sanitizeWorkspaceId(workspaceId);
  const bucket = getBucket(wsId);
  const status = queueRepository.getStatus();
  if (status.backend === "firestore" && status.durable) {
    const loaded = await queueRepository.loadWorkspace(wsId);
    applyPersistedWorkspaceToBucket(bucket, loaded.settings, loaded.jobs, loaded.logs as CronLogEntry[]);
  }
  return bucket;
}

export async function getAutonomousRuntimeStatusAsync(workspaceId?: string): Promise<AutonomousRuntimeState> {
  const wsId = sanitizeWorkspaceId(workspaceId);
  if (queueRepository.getStatus().backend === "firestore") {
    await hydrateWorkspaceFromRepository(wsId);
  }
  return getAutonomousRuntimeStatus(wsId);
}

export async function listJobsFilteredAsync(filter?: {
  status?: string;
  workspaceId?: string;
}): Promise<CronDispatchJob[]> {
  if (queueRepository.getStatus().backend === "firestore") {
    if (filter?.workspaceId) {
      const wsId = sanitizeWorkspaceId(filter.workspaceId);
      const jobs = await queueRepository.listJobs(wsId, { status: filter.status });
      return jobs.map((j) =>
        normalizeJobRecord(j as unknown as CronDispatchJob, wsId, getBucket(wsId).workspaceTimezone),
      );
    }
    const wsIds = await queueRepository.listWorkspaces();
    const all: CronDispatchJob[] = [];
    for (const wsId of wsIds) {
      const jobs = await queueRepository.listJobs(wsId, { status: filter?.status });
      for (const j of jobs) {
        all.push(normalizeJobRecord(j as unknown as CronDispatchJob, wsId, getBucket(wsId).workspaceTimezone));
      }
    }
    return all;
  }
  return listJobsFiltered(filter);
}

export async function setExecutionModeAsync(
  mode: ExecutionMode,
  workspaceId?: string,
): Promise<{
  ok: boolean;
  errorCode?: string;
  error?: string;
  runtime: AutonomousRuntimeState;
}> {
  const wsId = sanitizeWorkspaceId(workspaceId);
  const storageStatus = queueRepository.getStatus();
  if (mode === "live" && (storageStatus.configurationRequired || (storageStatus.backend === "firestore" && !storageStatus.durable))) {
    return {
      ok: false,
      errorCode: "configuration_required",
      error: storageStatus.message,
      runtime: getAutonomousRuntimeStatus(wsId),
    };
  }
  const bucket = await hydrateWorkspaceFromRepository(wsId);
  bucket.executionMode = mode === "live" ? "live" : "demo";
  const logEntry: CronLogEntry = {
    id: `clog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString("vi-VN"),
    level: "info",
    workspaceId: wsId,
    message:
      bucket.executionMode === "live"
        ? `Chuyển workspace "${wsId}" sang LIVE MODE (yêu cầu kết nối & lưu trữ bền vững).`
        : `Chuyển workspace "${wsId}" sang DEMO MODE.`,
  };
  pushLog(bucket, "info", logEntry.message);
  if (storageStatus.backend === "firestore") {
    const saved = await queueRepository.saveWorkspaceSettings(wsId, bucketToPersistedSettings(bucket));
    if (!saved.ok) {
      lastPersistOk = false;
      lastPersistError = saved.error || saved.errorCode || "FIRESTORE_WRITE_FAILED";
      return {
        ok: false,
        errorCode: saved.errorCode || "FIRESTORE_WRITE_FAILED",
        error: saved.error || "Failed to persist workspace execution mode to Firestore.",
        runtime: getAutonomousRuntimeStatus(wsId),
      };
    }
    lastPersistOk = true;
    lastPersistError = null;
    await queueRepository.appendLog(wsId, logEntry);
  } else {
    persist();
  }
  return { ok: true, runtime: getAutonomousRuntimeStatus(wsId) };
}

export async function syncCronQueueAsync(payload: {
  cronEnabled?: boolean;
  executionMode?: ExecutionMode;
  workspaceTimezone?: string;
  workspaceId?: string;
  ownerId?: string;
  outboundWebhookUrl?: string;
  shippingWebhookUrl?: string;
  posts?: {
    id: string;
    title: string;
    content: string;
    targetPage: string;
    platform: string;
    scheduledAt: string;
    status: string;
    idempotencyKey?: string;
  }[];
}): Promise<{
  ok: boolean;
  errorCode?: string;
  error?: string;
  runtime: AutonomousRuntimeState;
}> {
  const wsId = sanitizeWorkspaceId(payload.workspaceId);
  const storageStatus = queueRepository.getStatus();
  const bucket = await hydrateWorkspaceFromRepository(wsId);
  const targetMode =
    payload.executionMode === "live" || payload.executionMode === "demo"
      ? payload.executionMode
      : bucket.executionMode;

  // Reject unpersisted Live Mode syncs honestly instead of pretending jobs are durably saved.
  if (
    targetMode === "live" &&
    (storageStatus.configurationRequired || (storageStatus.backend === "firestore" && !storageStatus.durable))
  ) {
    return {
      ok: false,
      errorCode: "configuration_required",
      error: `Cannot save LIVE MODE jobs without durable queue storage (${storageStatus.code}). ${storageStatus.message}`,
      runtime: getAutonomousRuntimeStatus(wsId),
    };
  }

  if (storageStatus.backend === "configuration_required" && Array.isArray(payload.posts) && payload.posts.length > 0) {
    return {
      ok: false,
      errorCode: "configuration_required",
      error: storageStatus.message,
      runtime: getAutonomousRuntimeStatus(wsId),
    };
  }

  // Apply settings updates in-bucket
  if (typeof payload.cronEnabled === "boolean") bucket.cronEnabled = payload.cronEnabled;
  if (payload.executionMode === "demo" || payload.executionMode === "live") {
    bucket.executionMode = payload.executionMode;
  }
  if (typeof payload.workspaceTimezone === "string" && payload.workspaceTimezone.trim()) {
    bucket.workspaceTimezone = payload.workspaceTimezone.trim().slice(0, 64);
  }
  if (typeof payload.outboundWebhookUrl === "string") {
    const cleanUrl = payload.outboundWebhookUrl.trim();
    if (!cleanUrl) bucket.outboundWebhookUrl = "";
    else if (isSafeUrlValidator(cleanUrl)) bucket.outboundWebhookUrl = cleanUrl.slice(0, 500);
  }
  if (typeof payload.shippingWebhookUrl === "string") {
    const cleanShipUrl = payload.shippingWebhookUrl.trim();
    if (!cleanShipUrl) bucket.shippingWebhookUrl = "";
    else if (isSafeUrlValidator(cleanShipUrl)) bucket.shippingWebhookUrl = cleanShipUrl.slice(0, 500);
  }

  if (storageStatus.backend === "firestore") {
    const settingsRes = await queueRepository.saveWorkspaceSettings(wsId, bucketToPersistedSettings(bucket));
    if (!settingsRes.ok) {
      lastPersistOk = false;
      lastPersistError = settingsRes.error || settingsRes.errorCode || "FIRESTORE_WRITE_FAILED";
      return {
        ok: false,
        errorCode: settingsRes.errorCode || "FIRESTORE_WRITE_FAILED",
        error: settingsRes.error || "Failed to save workspace settings to Firestore.",
        runtime: getAutonomousRuntimeStatus(wsId),
      };
    }

    if (Array.isArray(payload.posts)) {
      const ownerId = String(payload.ownerId || "system").slice(0, 64);
      const nowIso = new Date().toISOString();
      const incomingRecords: PersistedJobRecord[] = payload.posts
        .slice(0, MAX_JOBS)
        .filter((p) => Boolean(String(p.id || "").trim()))
        .map((p) => {
          const id = String(p.id).trim().slice(0, 80);
          const scheduledAt = String(p.scheduledAt || "").slice(0, 40);
          return {
            id,
            jobId: id,
            workspaceId: wsId,
            ownerId,
            type: "social_post",
            provider: String(p.platform || "webhook").slice(0, 40),
            title: String(p.title || "Bài viết tự động").slice(0, 180),
            content: String(p.content || "").slice(0, 3000),
            targetPage: String(p.targetPage || "SocialFlow Page").slice(0, 120),
            platform: String(p.platform || "facebook").slice(0, 40),
            scheduledAt,
            scheduledAtUtcMs: parseScheduledAtToUtcMs(scheduledAt, bucket.workspaceTimezone),
            status: p.status === "published" ? "published" : "queued",
            executionMode: bucket.executionMode,
            attempts: 0,
            retryCount: 0,
            maxAttempts: DEFAULT_MAX_ATTEMPTS,
            leaseUntil: null,
            workerId: null,
            idempotencyKey: normalizeIdempotencyKey(p.idempotencyKey) || `${wsId}:${id}:${scheduledAt}`,
            correlationId: crypto.randomUUID(),
            createdAt: nowIso,
            updatedAt: nowIso,
          };
        });

      const syncRes = await queueRepository.syncWorkspaceJobs(wsId, incomingRecords, {
        protectedStatuses: PROTECTED_SYNC_STATUSES,
      });
      if (!syncRes.ok) {
        lastPersistOk = false;
        lastPersistError = syncRes.error || syncRes.errorCode || "FIRESTORE_WRITE_FAILED";
        return {
          ok: false,
          errorCode: syncRes.errorCode || "FIRESTORE_WRITE_FAILED",
          error: syncRes.error || "Failed to sync jobs to Firestore.",
          runtime: getAutonomousRuntimeStatus(wsId),
        };
      }
      bucket.jobs = syncRes.jobs.map((j) =>
        normalizeJobRecord(j as unknown as CronDispatchJob, wsId, bucket.workspaceTimezone),
      );
      lastPersistOk = true;
      lastPersistError = null;
      await queueRepository.appendLog(wsId, {
        id: `clog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString("vi-VN"),
        level: "info",
        workspaceId: wsId,
        message: `Đã đồng bộ ${bucket.jobs.length} tác vụ xuống Firestore (${bucket.executionMode.toUpperCase()}).`,
      });
    }

    return { ok: true, runtime: getAutonomousRuntimeStatus(wsId) };
  }

  // File / Memory backend path
  const updated = syncCronQueue(payload);
  return {
    ok: lastPersistOk,
    errorCode: lastPersistOk ? undefined : "FILE_WRITE_FAILED",
    error: lastPersistOk ? undefined : lastPersistError || "Failed to persist queue",
    runtime: updated,
  };
}

/**
 * Authoritative async cron sweep using QueueRepository transactions.
 * NEVER holds a Firestore transaction open while performing outbound HTTP requests.
 */
export async function runCronSweepAsync(options?: {
  workspaceId?: string;
  forceNextOne?: boolean;
  nowMs?: number;
  maxBatch?: number;
  maxExecutionMs?: number;
  workerId?: string;
  fetcher?: typeof dispatchOutboundWebhook;
}): Promise<{
  sweptAt: string;
  executionMode: ExecutionMode;
  dispatchedIds: string[];
  simulatedIds: string[];
  configRequiredIds: string[];
  failedIds: string[];
  retryIds: string[];
  skippedLeaseIds: string[];
  firedRoutines: DailyRoutineId[];
  sweptWorkspaces: string[];
  backlogRemaining: number;
  storageCode: string;
}> {
  const storageStatus = queueRepository.getStatus();
  const cfg = resolveSchedulerAdapterConfig();
  const nowMs = options?.nowMs ?? Date.now();
  const startWallMs = Date.now();
  const sweptAt = new Date(nowMs).toISOString();
  const workerId = options?.workerId || DEFAULT_WORKER_ID;
  const maxBatch = Math.min(20, Math.max(1, options?.maxBatch ?? (options?.forceNextOne ? 1 : cfg.maxJobsPerSweep)));
  const maxExecutionMs = Math.max(1000, options?.maxExecutionMs ?? cfg.maxExecutionMs);

  rootState.lastCronExecution = sweptAt;
  recordSweepTimestamp(nowMs);

  if (storageStatus.backend !== "firestore") {
    const syncRes = await runCronSweep({
      workspaceId: options?.workspaceId,
      forceNextOne: options?.forceNextOne,
      nowMs,
      maxBatch,
      workerId,
    });
    return {
      ...syncRes,
      failedIds: [],
      retryIds: [],
      skippedLeaseIds: [],
      backlogRemaining: lastBacklogRemaining,
      storageCode: storageStatus.code,
    };
  }

  const dispatchedIds: string[] = [];
  const simulatedIds: string[] = [];
  const configRequiredIds: string[] = [];
  const failedIds: string[] = [];
  const retryIds: string[] = [];
  const skippedLeaseIds: string[] = [];
  const firedRoutines: DailyRoutineId[] = [];
  const sweptWorkspacesSet = new Set<string>();

  if (!storageStatus.durable) {
    return {
      sweptAt,
      executionMode: getBucket(options?.workspaceId).executionMode,
      dispatchedIds,
      simulatedIds,
      configRequiredIds,
      failedIds,
      retryIds,
      skippedLeaseIds,
      firedRoutines,
      sweptWorkspaces: [],
      backlogRemaining: 0,
      storageCode: storageStatus.code,
    };
  }

  // Pull up to maxBatch + 20 due jobs to measure remaining backlog accurately
  let candidates: PersistedJobRecord[] = [];
  if (options?.forceNextOne) {
    const wsId = sanitizeWorkspaceId(options.workspaceId);
    const wsJobs = await queueRepository.listJobs(wsId);
    candidates = wsJobs.filter((j) => isClaimableJobStatus(j.status as AutomationJobStatus));
  } else {
    candidates = await queueRepository.listDueJobs({
      nowMs,
      workspaceId: options?.workspaceId ? sanitizeWorkspaceId(options.workspaceId) : undefined,
      limit: maxBatch + 25,
    });
  }

  const toProcess = candidates.slice(0, maxBatch);
  let processedCount = 0;

  for (const candidate of toProcess) {
    if (Date.now() - startWallMs >= maxExecutionMs) {
      break;
    }
    const wsId = sanitizeWorkspaceId(candidate.workspaceId);
    sweptWorkspacesSet.add(wsId);

    // 1. Atomic Firestore transaction claim (never held during HTTP call!)
    const claim = await queueRepository.claimJobAtomic({
      workspaceId: wsId,
      jobId: candidate.jobId || candidate.id,
      workerId,
      nowMs,
      leaseMs: WORKER_LEASE_MS,
    });
    if (!claim.claimed || !claim.job) {
      skippedLeaseIds.push(candidate.jobId || candidate.id);
      continue;
    }

    processedCount += 1;
    const bucket = await hydrateWorkspaceFromRepository(wsId);
    if (!bucket.cronEnabled && !options?.forceNextOne) {
      await queueRepository.scheduleRetry({
        workspaceId: wsId,
        jobId: claim.job.jobId,
        workerId,
        nextRetryAt: new Date(nowMs + 60_000).toISOString(),
        error: "Workspace cron paused",
        nowMs,
      });
      continue;
    }

    const jobId = claim.job.jobId;
    const attempts = (Number(claim.job.attempts) || 0) + 1;
    const maxAttempts = Number(claim.job.maxAttempts) || DEFAULT_MAX_ATTEMPTS;

    // 2. Demo mode executes safely as `simulated`
    if (bucket.executionMode === "demo") {
      const done = await queueRepository.completeJob({
        workspaceId: wsId,
        jobId,
        workerId,
        nextStatus: "simulated",
        patch: {
          attempts,
          retryCount: Math.max(0, attempts - 1),
          executionMode: "demo",
          completedAt: new Date(nowMs).toISOString(),
          lastError: undefined,
          errorCategory: undefined,
          lastOutcome: "[DEMO MODE · Mô phỏng] Tác vụ đã chạy mô phỏng thành công.",
        },
        nowMs,
      });
      if (done.ok) {
        simulatedIds.push(jobId);
        bucket.totalSimulated += 1;
        await queueRepository.saveWorkspaceSettings(wsId, bucketToPersistedSettings(bucket));
      }
      continue;
    }

    // 3. Live mode requires configured outbound HTTPS webhook
    const hasWebhook = Boolean(bucket.outboundWebhookUrl && isSafeUrlValidator(bucket.outboundWebhookUrl));
    if (!hasWebhook) {
      const done = await queueRepository.completeJob({
        workspaceId: wsId,
        jobId,
        workerId,
        nextStatus: "configuration_required",
        patch: {
          attempts,
          retryCount: Math.max(0, attempts - 1),
          executionMode: "live",
          errorCategory: "configuration",
          lastError: "Chưa cấu hình URL Webhook hoặc kết nối nền tảng chính thức (LIVE MODE).",
          lastOutcome: "Cần cấu hình kết nối trước khi chạy thật.",
        },
        nowMs,
      });
      if (done.ok) configRequiredIds.push(jobId);
      continue;
    }

    // 4. Perform external HTTP request OUTSIDE any transaction
    const doFetch = options?.fetcher ?? dispatchOutboundWebhook;
    const res = await doFetch(
      bucket.outboundWebhookUrl,
      "cron.post_dispatched",
      {
        job: {
          jobId,
          workspaceId: wsId,
          title: claim.job.title,
          content: claim.job.content,
          targetPage: claim.job.targetPage,
          platform: claim.job.platform,
          scheduledAt: claim.job.scheduledAt,
          executionMode: "live",
        },
      },
      {
        idempotencyKey: typeof claim.job.idempotencyKey === "string" ? claim.job.idempotencyKey : `${wsId}:${jobId}`,
        correlationId: typeof claim.job.correlationId === "string" ? claim.job.correlationId : crypto.randomUUID(),
      },
    );

    const finishMs = Date.now();
    if (res.ok) {
      const confirmedFlag = res.body?.confirmed === true;
      const extPostId =
        typeof res.body?.externalPostId === "string" && res.body.externalPostId.trim()
          ? res.body.externalPostId.trim().slice(0, 120)
          : undefined;
      const extPostUrl =
        typeof res.body?.externalPostUrl === "string" && /^https:\/\//i.test(res.body.externalPostUrl)
          ? res.body.externalPostUrl.trim().slice(0, 300)
          : undefined;
      const finishIso = new Date(finishMs).toISOString();

      const nextStatus = confirmedFlag && extPostId ? "published" : "dispatched";
      const done = await queueRepository.completeJob({
        workspaceId: wsId,
        jobId,
        workerId,
        nextStatus,
        patch: {
          attempts,
          retryCount: Math.max(0, attempts - 1),
          executionMode: "live",
          dispatchedAt: finishIso,
          ...(extPostId ? { externalPostId: extPostId } : {}),
          ...(extPostUrl ? { externalPostUrl: extPostUrl } : {}),
          ...(nextStatus === "published"
            ? { publishedAt: finishIso, confirmedAt: finishIso, completedAt: finishIso }
            : {}),
          lastError: undefined,
          errorCategory: undefined,
          lastOutcome:
            nextStatus === "published"
              ? `Đã xuất bản thật & xác nhận từ nền tảng (ID: ${extPostId})`
              : `Đã gửi tới Webhook (HTTP ${res.status}) — chờ xác nhận cuối.`,
        },
        nowMs: finishMs,
      });
      if (done.ok) {
        dispatchedIds.push(jobId);
        bucket.totalDispatched += 1;
        if (nextStatus === "published") bucket.totalPublished += 1;
        await queueRepository.saveWorkspaceSettings(wsId, bucketToPersistedSettings(bucket));
      }
      continue;
    }

    const category = classifyDeliveryError({
      httpStatus: res.status,
      errorMessage: res.networkError,
      timedOut: res.timedOut,
    });
    const reason = res.networkError || `HTTP ${res.status}`;

    if (category === "unknown_delivery") {
      await queueRepository.completeJob({
        workspaceId: wsId,
        jobId,
        workerId,
        nextStatus: "confirmation_pending",
        patch: {
          attempts,
          retryCount: Math.max(0, attempts - 1),
          errorCategory: category,
          lastError: reason,
          lastOutcome: `Kết quả gửi chưa xác định (${reason}) — chờ đối soát.`,
        },
        nowMs: finishMs,
      });
    } else if (category === "authentication" || category === "configuration") {
      const done = await queueRepository.completeJob({
        workspaceId: wsId,
        jobId,
        workerId,
        nextStatus: "configuration_required",
        patch: {
          attempts,
          retryCount: Math.max(0, attempts - 1),
          errorCategory: category,
          lastError: reason,
          lastOutcome: `Lỗi xác thực/cấu hình (${reason}).`,
        },
        nowMs: finishMs,
      });
      if (done.ok) configRequiredIds.push(jobId);
    } else if (isRetryableErrorCategory(category) && attempts < maxAttempts) {
      const delayMs = computeBackoffDelayMs({
        attempt: attempts,
        retryAfterHeader: res.retryAfterHeader,
        nowMs: finishMs,
      });
      const retried = await queueRepository.scheduleRetry({
        workspaceId: wsId,
        jobId,
        workerId,
        nextRetryAt: new Date(finishMs + delayMs).toISOString(),
        error: reason,
        errorCategory: category,
        patch: { attempts, retryCount: Math.max(0, attempts - 1) },
        nowMs: finishMs,
      });
      if (retried.ok) {
        retryIds.push(jobId);
        bucket.totalRetries += 1;
        await queueRepository.saveWorkspaceSettings(wsId, bucketToPersistedSettings(bucket));
      }
    } else {
      const failed = await queueRepository.failJob({
        workspaceId: wsId,
        jobId,
        workerId,
        error: reason,
        errorCategory: category,
        patch: { attempts, retryCount: Math.max(0, attempts - 1) },
        nowMs: finishMs,
      });
      if (failed.ok) failedIds.push(jobId);
    }
  }

  lastBacklogRemaining = Math.max(0, candidates.length - processedCount);
  rootState.lastSuccessfulExecution = new Date().toISOString();

  return {
    sweptAt,
    executionMode: getBucket(options?.workspaceId).executionMode,
    dispatchedIds,
    simulatedIds,
    configRequiredIds,
    failedIds,
    retryIds,
    skippedLeaseIds,
    firedRoutines,
    sweptWorkspaces: Array.from(sweptWorkspacesSet),
    backlogRemaining: lastBacklogRemaining,
    storageCode: queueRepository.getStatus().code,
  };
}

export async function confirmJobPublishedAsync(
  jobId: string,
  payload: { externalPostId: string; externalPostUrl?: string },
  workspaceId?: string,
): Promise<CronDispatchJob | null> {
  const wsId = sanitizeWorkspaceId(workspaceId);
  if (queueRepository.getStatus().backend === "firestore") {
    const existing = await queueRepository.getJob(wsId, jobId);
    if (!existing) return null;
    const cleanExtId = String(payload.externalPostId || "").trim().slice(0, 120);
    if (!cleanExtId) return null;
    if (!isValidJobTransition(existing.status as AutomationJobStatus, "published")) return null;
    const nowIso = new Date().toISOString();
    const updated: PersistedJobRecord = {
      ...existing,
      status: "published",
      externalPostId: cleanExtId,
      ...(payload.externalPostUrl && /^https:\/\//i.test(payload.externalPostUrl.trim())
        ? { externalPostUrl: payload.externalPostUrl.trim().slice(0, 300) }
        : {}),
      publishedAt: existing.publishedAt || nowIso,
      confirmedAt: nowIso,
      completedAt: nowIso,
      workerId: null,
      leaseUntil: null,
      lastError: undefined,
      errorCategory: undefined,
      lastOutcome: `Đã xác nhận xuất bản thật từ nền tảng (ID: ${cleanExtId}).`,
      updatedAt: nowIso,
    };
    const res = await queueRepository.upsertJob(wsId, updated);
    if (!res.ok) return null;
    const bucket = await hydrateWorkspaceFromRepository(wsId);
    return bucket.jobs.find((j) => j.id === jobId) || null;
  }
  return confirmJobPublished(jobId, payload, wsId);
}

export async function retryJobByIdAsync(jobId: string, workspaceId?: string): Promise<CronDispatchJob | null> {
  const wsId = sanitizeWorkspaceId(workspaceId);
  if (queueRepository.getStatus().backend === "firestore") {
    const existing = await queueRepository.getJob(wsId, jobId);
    if (!existing || existing.status === "published" || existing.status === "processing") return null;
    const nowIso = new Date().toISOString();
    const res = await queueRepository.upsertJob(wsId, {
      ...existing,
      status: "queued",
      nextRetryAt: undefined,
      leaseUntil: null,
      workerId: null,
      attempts: 0,
      retryCount: 0,
      lastError: undefined,
      errorCategory: undefined,
      lastOutcome: "Đã xếp hàng thử lại thủ công.",
      updatedAt: nowIso,
    });
    if (!res.ok) return null;
    const bucket = await hydrateWorkspaceFromRepository(wsId);
    return bucket.jobs.find((j) => j.id === jobId) || null;
  }
  return retryJobById(jobId, wsId);
}

export async function cancelJobByIdAsync(jobId: string, workspaceId?: string): Promise<CronDispatchJob | null> {
  const wsId = sanitizeWorkspaceId(workspaceId);
  if (queueRepository.getStatus().backend === "firestore") {
    const existing = await queueRepository.getJob(wsId, jobId);
    if (!existing || existing.status === "published") return null;
    const nowIso = new Date().toISOString();
    const res = await queueRepository.upsertJob(wsId, {
      ...existing,
      status: "cancelled",
      leaseUntil: null,
      workerId: null,
      completedAt: nowIso,
      lastOutcome: "Đã hủy tác vụ theo yêu cầu quản trị viên.",
      updatedAt: nowIso,
    });
    if (!res.ok) return null;
    const bucket = await hydrateWorkspaceFromRepository(wsId);
    return bucket.jobs.find((j) => j.id === jobId) || null;
  }
  return cancelJobById(jobId, wsId);
}

