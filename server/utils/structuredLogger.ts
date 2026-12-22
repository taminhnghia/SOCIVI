/**
 * Structured logger with automatic secret/token redaction and bounded in-memory ring buffer
 * for real-time System Health diagnostics.
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface StructuredLogRecord {
  id: string;
  timestamp: string;
  level: LogLevel;
  module: string;
  action: string;
  workspaceId: string;
  correlationId?: string;
  durationMs?: number;
  result: "ok" | "error" | "skipped" | "pending" | "simulated";
  errorCode?: string;
  message: string;
}

const MAX_RETAINED_LOGS = 200;
const logBuffer: StructuredLogRecord[] = [];

const SECRET_PATTERNS = [
  /(bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi,
  /(api[_-]?key["']?\s*[:=]\s*["']?)[^\s"',}]+/gi,
  /(token["']?\s*[:=]\s*["']?)[^\s"',}]+/gi,
  /(secret["']?\s*[:=]\s*["']?)[^\s"',}]+/gi,
  /(password["']?\s*[:=]\s*["']?)[^\s"',}]+/gi,
  /AIza[0-9A-Za-z\-_]{20,}/g,
  /sk-[0-9A-Za-z\-_]{16,}/g,
];

export function redactSensitiveText(input: string): string {
  let out = String(input || "");
  for (const regex of SECRET_PATTERNS) {
    out = out.replace(regex, (match, prefix?: string) => {
      if (prefix && typeof prefix === "string" && match.startsWith(prefix)) {
        return `${prefix}[REDACTED]`;
      }
      return "[REDACTED]";
    });
  }
  return out.slice(0, 500);
}

export function logStructured(entry: Omit<StructuredLogRecord, "id" | "timestamp">): StructuredLogRecord {
  const safeRecord: StructuredLogRecord = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    level: entry.level,
    module: entry.module.slice(0, 48),
    action: entry.action.slice(0, 64),
    workspaceId: (entry.workspaceId || "default").slice(0, 64),
    correlationId: entry.correlationId?.slice(0, 64),
    durationMs: typeof entry.durationMs === "number" ? Math.max(0, Math.round(entry.durationMs)) : undefined,
    result: entry.result,
    errorCode: entry.errorCode?.slice(0, 48),
    message: redactSensitiveText(entry.message),
  };

  logBuffer.unshift(safeRecord);
  if (logBuffer.length > MAX_RETAINED_LOGS) {
    logBuffer.length = MAX_RETAINED_LOGS;
  }

  if (process.env.NODE_ENV !== "test") {
    const line = JSON.stringify(safeRecord);
    if (safeRecord.level === "error") console.error(line);
    else if (safeRecord.level === "warn") console.warn(line);
    else console.log(line);
  }

  return safeRecord;
}

export function getRecentStructuredLogs(filter?: {
  level?: LogLevel;
  module?: string;
  limit?: number;
}): StructuredLogRecord[] {
  const limit = Math.min(200, Math.max(1, filter?.limit ?? 50));
  return logBuffer
    .filter((entry) => {
      if (filter?.level && entry.level !== filter.level) return false;
      if (filter?.module && entry.module !== filter.module) return false;
      return true;
    })
    .slice(0, limit);
}

export function clearStructuredLogsForTest(): void {
  if (process.env.NODE_ENV === "test") {
    logBuffer.length = 0;
  }
}
