import type { QueueRepositoryStatus } from "../persistence/queueRepository";

export type SchedulerMode =
  | "node-interval"
  | "vercel-cron-daily"
  | "github-actions"
  | "external-cron"
  | "dedicated-worker"
  | "manual";

export const DEFAULT_SCHEDULER_TIMEZONE = "Asia/Ho_Chi_Minh";

export interface SchedulerAdapterConfig {
  mode: SchedulerMode;
  intervalMs: number | null;
  maxJobsPerSweep: number;
  maxExecutionMs: number;
  expectedFrequencySeconds: number | null;
  stallThresholdMs: number;
  defaultTimezone: string;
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
  defaultTimezone: string;
  actualFrequencySeconds: number | null;
  backlogRemaining: number;
  stalled: boolean;
  ready24x7: boolean;
  nextExpectedExecution: string | null;
  limitationDisclosure: string | null;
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
  const defaultTimezone = (process.env.DEFAULT_TIMEZONE || DEFAULT_SCHEDULER_TIMEZONE).trim() || DEFAULT_SCHEDULER_TIMEZONE;

  if (envMode === "github-actions") {
    const expectedSec = parseBoundedInt(process.env.EXPECTED_CRON_INTERVAL_SECONDS, 300, 300, 3600);
    return {
      mode: "github-actions",
      intervalMs: expectedSec * 1000,
      maxJobsPerSweep,
      maxExecutionMs,
      expectedFrequencySeconds: expectedSec,
      stallThresholdMs: expectedSec * 3 * 1000,
      defaultTimezone,
    };
  }

  if (envMode === "dedicated-worker") {
    const expectedSec = parseBoundedInt(process.env.EXPECTED_CRON_INTERVAL_SECONDS, 30, 10, 300);
    return {
      mode: "dedicated-worker",
      intervalMs: expectedSec * 1000,
      maxJobsPerSweep,
      maxExecutionMs,
      expectedFrequencySeconds: expectedSec,
      stallThresholdMs: expectedSec * 4 * 1000,
      defaultTimezone,
    };
  }

  if (envMode === "external-cron") {
    const expectedSec = parseBoundedInt(process.env.EXPECTED_CRON_INTERVAL_SECONDS, 300, 60, 3600);
    return {
      mode: "external-cron",
      intervalMs: expectedSec * 1000,
      maxJobsPerSweep,
      maxExecutionMs,
      expectedFrequencySeconds: expectedSec,
      stallThresholdMs: expectedSec * 3 * 1000,
      defaultTimezone,
    };
  }

  if (envMode === "manual") {
    return {
      mode: "manual",
      intervalMs: null,
      maxJobsPerSweep,
      maxExecutionMs,
      expectedFrequencySeconds: null,
      stallThresholdMs: Number.MAX_SAFE_INTEGER,
      defaultTimezone,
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
      defaultTimezone,
    };
  }

  return {
    mode: "node-interval",
    intervalMs: DEFAULT_NODE_INTERVAL_MS,
    maxJobsPerSweep,
    maxExecutionMs,
    expectedFrequencySeconds: 30,
    stallThresholdMs: 5 * 60_000,
    defaultTimezone,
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
  if (
    (cfg.mode === "node-interval" || cfg.mode === "dedicated-worker") &&
    cfg.intervalMs
  ) {
    const baseMs = input.lastCronExecution ? Date.parse(input.lastCronExecution) : nowMs;
    nextExpectedExecution = new Date((Number.isFinite(baseMs) ? baseMs : nowMs) + cfg.intervalMs).toISOString();
  } else if (
    (cfg.mode === "external-cron" || cfg.mode === "github-actions") &&
    cfg.intervalMs
  ) {
    const baseMs = input.lastSuccessfulExecution ? Date.parse(input.lastSuccessfulExecution) : nowMs;
    nextExpectedExecution = new Date((Number.isFinite(baseMs) ? baseMs : nowMs) + cfg.intervalMs).toISOString();
  } else if (cfg.mode === "vercel-cron-daily") {
    nextExpectedExecution = computeNextVercelDailyUtcIso(nowMs);
  }

  const lastOkMs = input.lastSuccessfulExecution ? Date.parse(input.lastSuccessfulExecution) : NaN;
  const stalled =
    input.workerStopped ||
    (Number.isFinite(lastOkMs) && nowMs - lastOkMs > cfg.stallThresholdMs);

  let limitationDisclosure: string | null = null;
  const warnings: string[] = [];
  if (input.queueStorage.configurationRequired || !input.queueStorage.durable) {
    warnings.push(
      `Queue storage is ${input.queueStorage.code} (not durably persisted across cold starts).`,
    );
  }
  if (cfg.mode === "vercel-cron-daily") {
    limitationDisclosure =
      "Vercel Hobby/default cron executes once daily (0 1 * * * UTC / 08:00 Asia/Ho_Chi_Minh). Sub-daily continuous publishing requires GitHub Actions, an external cron service, or a dedicated Node worker.";
    warnings.push(limitationDisclosure);
  } else if (cfg.mode === "github-actions") {
    limitationDisclosure =
      "GitHub Actions cron runs at best-effort ~5-minute intervals and requires SOCIVI_SCHEDULER_URL + CRON_SECRET secrets.";
    if (!input.lastSuccessfulExecution) {
      warnings.push("GitHub Actions scheduler has not yet triggered a successful tick.");
    }
  } else if (cfg.mode === "external-cron" && !input.lastSuccessfulExecution) {
    limitationDisclosure = "External cron adapter configured; awaiting first authenticated tick.";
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

  // Honest 24/7 Ready gate: requires BOTH durable storage AND a non-daily, non-manual active scheduler.
  const externalMode = cfg.mode === "external-cron" || cfg.mode === "github-actions";
  const ready24x7 =
    input.queueStorage.durable &&
    !input.queueStorage.configurationRequired &&
    !input.workerStopped &&
    !stalled &&
    cfg.mode !== "vercel-cron-daily" &&
    cfg.mode !== "manual" &&
    (!externalMode || Boolean(input.lastSuccessfulExecution));

  return {
    mode: cfg.mode,
    intervalMs: cfg.intervalMs,
    maxJobsPerSweep: cfg.maxJobsPerSweep,
    maxExecutionMs: cfg.maxExecutionMs,
    defaultTimezone: cfg.defaultTimezone,
    actualFrequencySeconds,
    backlogRemaining: input.backlogRemaining,
    stalled,
    ready24x7,
    nextExpectedExecution,
    limitationDisclosure,
    warning: warnings.length > 0 ? warnings.join(" ") : null,
  };
}

// ─── MP13: Autonomous Scheduler 2.0 Helpers ─────────────────────────────────
export const SELECTABLE_SCHEDULER_MODES = [
  { id: "vercel-cron-daily", label: "Vercel Daily", note: "Runs once daily (0 1 * * * UTC / 08:00 Asia/Ho_Chi_Minh)." },
  { id: "github-actions", label: "GitHub Actions", note: "Optional, secret-gated best-effort ~5m cadence (no guaranteed uptime)." },
  { id: "external-cron", label: "External Cron", note: "Authenticated external cron hitting /api/automation/cron/tick." },
  { id: "dedicated-worker", label: "Dedicated Worker", note: "Standalone Node worker (server/scheduler/worker.ts) outside Vercel." },
  { id: "manual", label: "Manual Execution", note: "On-demand execution only; zero background sweeps." },
] as const;

export function getLocalHourInTimezone(nowMs: number, timeZone = DEFAULT_SCHEDULER_TIMEZONE): number {
  try {
    const formatted = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "2-digit",
      hour12: false,
    }).format(new Date(nowMs));
    const h = Number(formatted);
    return Number.isFinite(h) ? (h === 24 ? 0 : h) : 0;
  } catch {
    return new Date(nowMs).getUTCHours();
  }
}

export function isWithinQuietHours(input: {
  nowMs?: number;
  timeZone?: string;
  quietStartHour?: number; // e.g., 22
  quietEndHour?: number;   // e.g., 7
}): boolean {
  const start = input.quietStartHour ?? 22;
  const end = input.quietEndHour ?? 7;
  if (start === end) return false;
  const hour = getLocalHourInTimezone(input.nowMs ?? Date.now(), input.timeZone ?? DEFAULT_SCHEDULER_TIMEZONE);
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

export function isWithinPublishingWindow(input: {
  nowMs?: number;
  timeZone?: string;
  windowStartHour: number;
  windowEndHour: number;
}): boolean {
  const hour = getLocalHourInTimezone(input.nowMs ?? Date.now(), input.timeZone ?? DEFAULT_SCHEDULER_TIMEZONE);
  return input.windowStartHour <= input.windowEndHour
    ? hour >= input.windowStartHour && hour <= input.windowEndHour
    : hour >= input.windowStartHour || hour <= input.windowEndHour;
}

export interface SchedulerPauseState {
  paused: boolean;
  pausedAt: string | null;
  reason: string | null;
}

let manualPauseState: SchedulerPauseState = { paused: false, pausedAt: null, reason: null };

export function setSchedulerPaused(paused: boolean, reason?: string): SchedulerPauseState {
  manualPauseState = paused
    ? { paused: true, pausedAt: new Date().toISOString(), reason: reason || "Paused by operator" }
    : { paused: false, pausedAt: null, reason: null };
  return { ...manualPauseState };
}

export function getSchedulerPauseState(): SchedulerPauseState {
  return { ...manualPauseState };
}
