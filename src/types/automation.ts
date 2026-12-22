/**
 * Canonical SocialFlow V1.2 Automation Engine types, state machine transitions,
 * error taxonomy, backoff calculator, and UTC/workspace timezone helpers.
 */

export type AutomationJobStatus =
  | "draft"
  | "scheduled"
  | "queued"
  | "processing"
  | "dispatched"
  | "published"
  | "simulated"
  | "retry_wait"
  | "failed"
  | "cancelled"
  | "configuration_required"
  | "confirmation_pending";

export type ExecutionMode = "demo" | "live";

export type AutomationErrorCategory =
  | "temporary"
  | "permanent"
  | "rate_limited"
  | "configuration"
  | "authentication"
  | "timeout"
  | "unknown_delivery";

export const DEFAULT_WORKSPACE_TIMEZONE = "Asia/Ho_Chi_Minh";

export const AUTOMATION_STATUS_LABELS_VI: Record<AutomationJobStatus, string> = {
  draft: "Bản nháp",
  scheduled: "Đã lên lịch",
  queued: "Chờ xử lý",
  processing: "Đang xử lý",
  dispatched: "Đã gửi yêu cầu",
  published: "Đã xuất bản thật",
  simulated: "Chạy mô phỏng (Demo)",
  retry_wait: "Chờ thử lại",
  failed: "Thất bại",
  cancelled: "Đã hủy",
  configuration_required: "Cần cấu hình kết nối",
  confirmation_pending: "Chờ nền tảng xác nhận",
};

/**
 * Valid status transitions enforcing True Automation rules:
 * - A job cannot jump from queued/scheduled directly to published without confirmation.
 * - dispatched/confirmation_pending can transition to published ONLY upon explicit platform confirmation.
 * - simulated/cancelled/published are terminal for automatic workers.
 */
export const VALID_JOB_TRANSITIONS: Record<AutomationJobStatus, readonly AutomationJobStatus[]> = {
  draft: ["scheduled", "queued", "cancelled"],
  scheduled: ["queued", "processing", "cancelled", "configuration_required"],
  queued: ["processing", "cancelled", "configuration_required"],
  processing: [
    "dispatched",
    "published",
    "confirmation_pending",
    "simulated",
    "retry_wait",
    "failed",
    "configuration_required",
    "cancelled",
  ],
  dispatched: ["confirmation_pending", "published", "failed", "retry_wait"],
  confirmation_pending: ["published", "failed", "retry_wait"],
  published: [],
  simulated: ["queued", "cancelled"],
  retry_wait: ["queued", "processing", "failed", "cancelled", "configuration_required"],
  failed: ["queued", "cancelled", "configuration_required"],
  cancelled: ["queued", "draft"],
  configuration_required: ["queued", "cancelled", "processing"],
};

export function isValidJobTransition(
  from: AutomationJobStatus,
  to: AutomationJobStatus,
): boolean {
  if (from === to) return true;
  return VALID_JOB_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Terminal or non-auto-claimable statuses for automated sweeps.
 */
export function isClaimableJobStatus(status: AutomationJobStatus): boolean {
  return status === "scheduled" || status === "queued" || status === "retry_wait";
}

/**
 * Metrics helper ensuring simulated, dispatched, and confirmation_pending
 * are NEVER counted inside published.
 */
export function summarizeJobStatuses(jobs: ReadonlyArray<{ status: AutomationJobStatus }>): {
  total: number;
  draft: number;
  scheduled: number;
  queued: number;
  processing: number;
  dispatched: number;
  confirmationPending: number;
  published: number;
  simulated: number;
  retryWait: number;
  failed: number;
  cancelled: number;
  configurationRequired: number;
} {
  const counts = {
    total: jobs.length,
    draft: 0,
    scheduled: 0,
    queued: 0,
    processing: 0,
    dispatched: 0,
    confirmationPending: 0,
    published: 0,
    simulated: 0,
    retryWait: 0,
    failed: 0,
    cancelled: 0,
    configurationRequired: 0,
  };
  for (const job of jobs) {
    switch (job.status) {
      case "draft":
        counts.draft += 1;
        break;
      case "scheduled":
        counts.scheduled += 1;
        break;
      case "queued":
        counts.queued += 1;
        break;
      case "processing":
        counts.processing += 1;
        break;
      case "dispatched":
        counts.dispatched += 1;
        break;
      case "confirmation_pending":
        counts.confirmationPending += 1;
        break;
      case "published":
        counts.published += 1;
        break;
      case "simulated":
        counts.simulated += 1;
        break;
      case "retry_wait":
        counts.retryWait += 1;
        break;
      case "failed":
        counts.failed += 1;
        break;
      case "cancelled":
        counts.cancelled += 1;
        break;
      case "configuration_required":
        counts.configurationRequired += 1;
        break;
    }
  }
  return counts;
}

/**
 * Classify HTTP/network errors for retry policy decisions.
 */
export function classifyDeliveryError(params: {
  httpStatus?: number;
  errorMessage?: string;
  timedOut?: boolean;
}): AutomationErrorCategory {
  if (params.timedOut) return "unknown_delivery";
  const status = params.httpStatus ?? 0;
  const msg = String(params.errorMessage || "").toLowerCase();

  if (status === 429 || msg.includes("rate limit") || msg.includes("too many requests")) {
    return "rate_limited";
  }
  if (status === 401 || status === 403 || msg.includes("unauthorized") || msg.includes("invalid token")) {
    return "authentication";
  }
  if (status === 400 || status === 404 || status === 422) {
    return "permanent";
  }
  if (status >= 500 && status <= 599) {
    return "temporary";
  }
  if (msg.includes("abort") || msg.includes("timeout") || msg.includes("etimedout")) {
    return "unknown_delivery";
  }
  if (msg.includes("not configured") || msg.includes("configuration")) {
    return "configuration";
  }
  if (status === 0) {
    return "unknown_delivery";
  }
  return "temporary";
}

export function isRetryableErrorCategory(category: AutomationErrorCategory): boolean {
  return (
    category === "temporary" ||
    category === "rate_limited" ||
    category === "timeout"
  );
}

/**
 * Parse Retry-After header (either delta seconds or HTTP-date).
 */
export function parseRetryAfterMs(headerValue: string | null | undefined, nowMs = Date.now()): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (!Number.isFinite(seconds) || seconds < 0) return null;
    return Math.min(seconds * 1000, 60 * 60_000);
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isNaN(dateMs)) return null;
  return Math.min(Math.max(0, dateMs - nowMs), 60 * 60_000);
}

const BACKOFF_SCHEDULE_MINUTES = [1, 3, 10, 30] as const;

/**
 * Exponential backoff with bounded jitter:
 * attempt 1 -> ~1m, 2 -> ~3m, 3 -> ~10m, 4+ -> ~30m.
 * Respects Retry-After when provided.
 */
export function computeBackoffDelayMs(options: {
  attempt: number;
  retryAfterHeader?: string | null;
  jitterRatio?: number;
  randomFn?: () => number;
  nowMs?: number;
}): number {
  const retryAfterMs = parseRetryAfterMs(options.retryAfterHeader, options.nowMs);
  if (retryAfterMs !== null && retryAfterMs > 0) {
    return retryAfterMs;
  }
  const idx = Math.max(0, Math.min(BACKOFF_SCHEDULE_MINUTES.length - 1, Math.floor(options.attempt) - 1));
  const baseMs = BACKOFF_SCHEDULE_MINUTES[idx] * 60_000;
  const jitterRatio = Math.min(0.3, Math.max(0, options.jitterRatio ?? 0.15));
  const rand = options.randomFn ? options.randomFn() : Math.random();
  const jitterFactor = 1 + (rand * 2 - 1) * jitterRatio;
  return Math.round(Math.max(10_000, Math.min(baseMs * jitterFactor, 60 * 60_000)));
}

/**
 * Convert timezone name to fixed UTC offset minutes for known operational timezones.
 * Uses Intl.DateTimeFormat offset calculation when available.
 */
function getTimezoneOffsetMinutes(timezone: string, date: Date): number {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const parts = formatter.formatToParts(date);
    const map: Record<string, number> = {};
    for (const part of parts) {
      if (part.type !== "literal") map[part.type] = Number(part.value);
    }
    const asUtc = Date.UTC(
      map.year,
      (map.month || 1) - 1,
      map.day || 1,
      map.hour || 0,
      map.minute || 0,
      map.second || 0,
    );
    return Math.round((asUtc - date.getTime()) / 60_000);
  } catch {
    return 7 * 60; // Asia/Ho_Chi_Minh fallback (UTC+7)
  }
}

/**
 * Parse scheduledAt strings safely into UTC epoch ms:
 * - Full ISO strings with Z or ±HH:mm offset are parsed directly.
 * - Naive "YYYY-MM-DD HH:mm" or "YYYY-MM-DDTHH:mm" strings are interpreted in workspaceTimezone
 *   (default Asia/Ho_Chi_Minh, UTC+7) so UTC cloud servers do NOT drift by 7 hours.
 */
export function parseScheduledAtToUtcMs(
  raw: string,
  workspaceTimezone = DEFAULT_WORKSPACE_TIMEZONE,
): number | null {
  const input = String(raw || "").trim();
  if (!input) return null;

  if (/[Zz]$|[+-]\d{2}:?\d{2}$/.test(input)) {
    const parsed = Date.parse(input);
    return Number.isNaN(parsed) ? null : parsed;
  }

  const match = input.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] || "0");

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    return null;
  }

  const naiveUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  const offsetMinutes = getTimezoneOffsetMinutes(workspaceTimezone, new Date(naiveUtcMs));
  const actualUtcMs = naiveUtcMs - offsetMinutes * 60_000;
  // Verify date didn't roll over (e.g., Feb 30)
  const check = new Date(naiveUtcMs);
  if (check.getUTCMonth() + 1 !== month || check.getUTCDate() !== day) {
    return null;
  }
  return actualUtcMs;
}

export function getDateTimePartsInTimezone(
  now = new Date(),
  timezone = DEFAULT_WORKSPACE_TIMEZONE,
): { dateIso: string; hhmm: string } {
  const offsetMinutes = getTimezoneOffsetMinutes(timezone, now);
  const shifted = new Date(now.getTime() + offsetMinutes * 60_000);
  const yyyy = shifted.getUTCFullYear();
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(shifted.getUTCDate()).padStart(2, "0");
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const min = String(shifted.getUTCMinutes()).padStart(2, "0");
  return { dateIso: `${yyyy}-${mm}-${dd}`, hhmm: `${hh}:${min}` };
}
