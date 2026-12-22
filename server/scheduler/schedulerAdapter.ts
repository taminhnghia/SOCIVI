import type { QueueRepositoryStatus } from "../persistence/queueRepository";

export type SchedulerMode = "node-interval" | "vercel-cron-daily" | "external-cron";

export interface SchedulerAdapterConfig {
  mode: SchedulerMode;
  intervalMs: number | null;
  maxJobsPerSweep: number;
  maxExecutionMs: number;
  expectedFrequencySeconds: number | null;
  stallThresholdMs: number;
}

export interface SchedulerTelemetryInput {
  lastCronExecution: string | null;
  lastSuccessfulExecution: string | null;
  previousRunTimestamps: number[];
  overdueJobs: number;
  maxDelayMs: number;
  backlogRemaining: number;
  workerStopped: boolean;
  queueStorage: QueueRepositoryStatus;
  nowMs?: number;
}

export interface SchedulerAdapterStatus {
  mode: SchedulerMode;
  intervalMs: number | null;
  maxJobsPerSweep: number;
  maxExecutionMs: number;
  actualFrequencySeconds: number | null;
  backlogRemaining: number;
  stalled: boolean;
  ready24x7: boolean;
  nextExpectedExecution: string | null;
  warning: string | null;
}

const DEFAULT_NODE_INTERVAL_MS = 30_000;
const VERCEL_DAILY_INTERVAL_MS = 24 * 60 * 60_000;

function parseBoundedInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function resolveSchedulerAdapterConfig(): SchedulerAdapterConfig {
  const maxJobsPerSweep = parseBoundedInt(process.env.CRON_MAX_JOBS_PER_SWEEP, 5, 1, 20);
  // Keep execution safely inside Vercel Hobby/Pro 30s function timeout by default
  const maxExecutionMs = parseBoundedInt(process.env.CRON_MAX_EXECUTION_MS, 20_000, 2_000, 55_000);
  const envMode = (process.env.SCHEDULER_MODE || "").trim().toLowerCase();

  if (envMode === "external-cron") {
    const expectedSec = parseBoundedInt(process.env.EXPECTED_CRON_INTERVAL_SECONDS, 300, 60, 3600);
    return {
      mode: "external-cron",
      intervalMs: expectedSec * 1000,
      maxJobsPerSweep,
      maxExecutionMs,
      expectedFrequencySeconds: expectedSec,
      stallThresholdMs: expectedSec * 3 * 1000,
    };
  }

  if (process.env.VERCEL) {
    return {
      mode: "vercel-cron-daily",
      intervalMs: VERCEL_DAILY_INTERVAL_MS,
      maxJobsPerSweep,
      maxExecutionMs,
      expectedFrequencySeconds: 86_400,
      stallThresholdMs: 26 * 3600_000,
    };
  }

  return {
    mode: "node-interval",
    intervalMs: DEFAULT_NODE_INTERVAL_MS,
    maxJobsPerSweep,
    maxExecutionMs,
    expectedFrequencySeconds: 30,
    stallThresholdMs: 5 * 60_000,
  };
}

function computeNextVercelDailyUtcIso(nowMs: number): string {
  const d = new Date(nowMs);
  const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 1, 0, 0, 0));
  if (next.getTime() <= nowMs) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next.toISOString();
}

export function computeActualFrequencySeconds(runTimestamps: number[]): number | null {
  if (runTimestamps.length < 2) return null;
  const sorted = [...runTimestamps].sort((a, b) => a - b);
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i += 1) {
    const delta = sorted[i] - sorted[i - 1];
    if (delta > 0) gaps.push(delta);
  }
  if (gaps.length === 0) return null;
  const avgMs = gaps.reduce((sum, g) => sum + g, 0) / gaps.length;
  return Math.round((avgMs / 1000) * 10) / 10;
}

export function evaluateSchedulerAdapterStatus(
  input: SchedulerTelemetryInput,
): SchedulerAdapterStatus {
  const nowMs = input.nowMs ?? Date.now();
  const cfg = resolveSchedulerAdapterConfig();
  const actualFrequencySeconds = computeActualFrequencySeconds(input.previousRunTimestamps);

  let nextExpectedExecution: string | null = null;
  if (cfg.mode === "node-interval" && cfg.intervalMs) {
    const baseMs = input.lastCronExecution ? Date.parse(input.lastCronExecution) : nowMs;
    nextExpectedExecution = new Date((Number.isFinite(baseMs) ? baseMs : nowMs) + cfg.intervalMs).toISOString();
  } else if (cfg.mode === "external-cron" && cfg.intervalMs) {
    const baseMs = input.lastSuccessfulExecution ? Date.parse(input.lastSuccessfulExecution) : nowMs;
    nextExpectedExecution = new Date((Number.isFinite(baseMs) ? baseMs : nowMs) + cfg.intervalMs).toISOString();
  } else if (cfg.mode === "vercel-cron-daily") {
    nextExpectedExecution = computeNextVercelDailyUtcIso(nowMs);
  }

  const lastOkMs = input.lastSuccessfulExecution ? Date.parse(input.lastSuccessfulExecution) : NaN;
  const stalled =
    input.workerStopped ||
    (Number.isFinite(lastOkMs) && nowMs - lastOkMs > cfg.stallThresholdMs);

  const warnings: string[] = [];
  if (input.queueStorage.configurationRequired || !input.queueStorage.durable) {
    warnings.push(
      `Queue storage is ${input.queueStorage.code} (not durably persisted across cold starts).`,
    );
  }
  if (cfg.mode === "vercel-cron-daily") {
    warnings.push(
      "Vercel Cron is configured once daily (0 1 * * * UTC). Configure an external 1-5 minute scheduler or long-running Node worker for 24/7 sub-daily execution.",
    );
  }
  if (cfg.mode === "external-cron" && !input.lastSuccessfulExecution) {
    warnings.push("External scheduler has not yet triggered /api/automation/cron/tick.");
  }
  if (stalled) {
    warnings.push("Scheduler appears stalled (no recent successful execution within threshold).");
  }
  if (input.backlogRemaining > 0) {
    warnings.push(`Backlog detected: ${input.backlogRemaining} due job(s) waiting for subsequent sweeps.`);
  }
  if (input.overdueJobs > 0 && input.maxDelayMs > 5 * 60_000) {
    warnings.push(
      `${input.overdueJobs} overdue job(s) (max delay ~${Math.round(input.maxDelayMs / 60_000)}m).`,
    );
  }

  // Honest 24/7 Ready gate: requires BOTH durable storage AND a non-daily active scheduler.
  const ready24x7 =
    input.queueStorage.durable &&
    !input.queueStorage.configurationRequired &&
    !input.workerStopped &&
    !stalled &&
    cfg.mode !== "vercel-cron-daily" &&
    (cfg.mode !== "external-cron" || Boolean(input.lastSuccessfulExecution));

  return {
    mode: cfg.mode,
    intervalMs: cfg.intervalMs,
    maxJobsPerSweep: cfg.maxJobsPerSweep,
    maxExecutionMs: cfg.maxExecutionMs,
    actualFrequencySeconds,
    backlogRemaining: input.backlogRemaining,
    stalled,
    ready24x7,
    nextExpectedExecution,
    warning: warnings.length > 0 ? warnings.join(" ") : null,
  };
}
