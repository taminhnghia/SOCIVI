import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  XCircle,
} from "lucide-react";
import { apiFetch } from "../utils/localApiRouter";
import type { Language } from "../types/app";

interface SystemHealthPayload {
  status: string;
  version: string;
  runtime: string;
  executionMode: "demo" | "live";
  workspaceTimezone: string;
  cronEnabled: boolean;
  persistence: {
    backend: string;
    code?: string;
    durable: boolean;
    configurationRequired?: boolean;
    filePath: string | null;
    databaseId?: string | null;
    emulatorActive?: boolean;
    lastPersistedAt: string | null;
    lastError: string | null;
    message?: string;
  };
  firestoreStatus?: string;
  scheduler: {
    lastSweepAt: string | null;
    lastSuccessfulCronAt: string | null;
    nextExpectedExecution?: string | null;
    overdueJobs?: number;
    schedulerDelayMs?: number | null;
    workerHealth?: string;
    schedulerMode?: string;
    ready24x7?: boolean;
    actualFrequencySeconds?: number | null;
    backlogRemaining?: number;
    stalled?: boolean;
    maxJobsPerSweep?: number;
    maxExecutionMs?: number;
    outboundWebhookConfigured: boolean;
    shippingWebhookConfigured: boolean;
    requireCronSecret: boolean;
    requireWebhookSecret: boolean;
    warning?: string | null;
  };
  counters: {
    totalDispatched: number;
    totalPublished: number;
    totalSimulated: number;
    totalRetries: number;
    pendingInboundEvents: number;
    pendingBankPayments: number;
    pendingShippingEvents: number;
  };
  jobSummary: Record<string, number>;
  integrations: {
    geminiApiKey: boolean;
    cronSecret: boolean;
    inboundWebhookSecret: boolean;
    facebookAppConfigured: boolean;
    tiktokClientConfigured: boolean;
    zaloAppConfigured: boolean;
  };
}

interface AutomationJobItem {
  id: string;
  title: string;
  platform: string;
  targetPage: string;
  scheduledAt: string;
  status: string;
  executionMode: "demo" | "live";
  attempts: number;
  maxAttempts: number;
  lastError?: string;
  lastOutcome?: string;
  externalPostId?: string;
}

interface StructuredLogItem {
  id: string;
  timestamp: string;
  level: string;
  module: string;
  action: string;
  result: string;
  message: string;
}

interface SocialCapabilityItem {
  provider: string;
  displayName: string;
  effectiveStatus: string;
  envConfigured: boolean;
  reviewRequired: boolean;
}

const JOB_STATUS_FILTERS = [
  "all",
  "queued",
  "simulated",
  "dispatched",
  "confirmation_pending",
  "published",
  "configuration_required",
  "retry_wait",
  "failed",
  "cancelled",
] as const;

export function SystemHealthPanel({ lang }: { lang: Language }) {
  const isVi = lang === "vi";
  const [health, setHealth] = useState<SystemHealthPayload | null>(null);
  const [jobs, setJobs] = useState<AutomationJobItem[]>([]);
  const [logs, setLogs] = useState<StructuredLogItem[]>([]);
  const [capabilities, setCapabilities] = useState<SocialCapabilityItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [hRes, jRes, lRes, cRes] = await Promise.all([
        apiFetch("/api/system/health"),
        apiFetch(`/api/automation/jobs?status=${encodeURIComponent(statusFilter)}`),
        apiFetch("/api/system/logs?limit=20"),
        apiFetch("/api/social/capabilities"),
      ]);
      if (hRes.ok) {
        setHealth((await hRes.json()) as SystemHealthPayload);
      } else {
        setErrorMsg(
          isVi
            ? "Endpoint /api/system/health chỉ khả dụng khi chạy kèm máy chủ Node/Express."
            : "/api/system/health requires the Node/Express backend.",
        );
      }
      if (jRes.ok) {
        const jData = (await jRes.json()) as { jobs?: AutomationJobItem[] };
        setJobs(Array.isArray(jData.jobs) ? jData.jobs : []);
      }
      if (lRes.ok) {
        const lData = (await lRes.json()) as { logs?: StructuredLogItem[] };
        setLogs(Array.isArray(lData.logs) ? lData.logs : []);
      }
      if (cRes.ok) {
        const cData = (await cRes.json()) as { platforms?: SocialCapabilityItem[] };
        setCapabilities(Array.isArray(cData.platforms) ? cData.platforms : []);
      }
    } catch {
      setErrorMsg(isVi ? "Không thể tải trạng thái hệ thống." : "Failed to load system status.");
    } finally {
      setLoading(false);
    }
  }, [isVi, statusFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleToggleMode = async (mode: "demo" | "live") => {
    setBusyAction(`mode-${mode}`);
    setNotice(null);
    try {
      const res = await apiFetch("/api/automation/mode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      if (res.ok) {
        setNotice(
          mode === "live"
            ? isVi
              ? "Đã chuyển sang LIVE MODE — hệ thống chỉ báo đã đăng khi có kết nối thật và xác nhận."
              : "Switched to LIVE MODE — publishing requires real connections."
            : isVi
              ? "Đã chuyển sang DEMO MODE — mọi tác vụ chạy mô phỏng an toàn."
              : "Switched to DEMO MODE — jobs run safely as simulated.",
        );
        await loadAll();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleJobAction = async (jobId: string, action: "retry" | "cancel") => {
    setBusyAction(`${action}-${jobId}`);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/automation/jobs/${encodeURIComponent(jobId)}/${action}`, {
        method: "POST",
      });
      if (res.ok) {
        setNotice(
          action === "retry"
            ? isVi
              ? `Đã xếp hàng thử lại tác vụ ${jobId}.`
              : `Re-queued job ${jobId}.`
            : isVi
              ? `Đã hủy tác vụ ${jobId}.`
              : `Cancelled job ${jobId}.`,
        );
        await loadAll();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const isLive = health?.executionMode === "live";

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Activity className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              {isVi ? "Sức khỏe Hệ thống & Hàng đợi V1.3" : "V1.3 System Health & Queue"}
            </h3>
            <p className="text-xs text-slate-500">
              {health
                ? `${health.runtime} · v${health.version} · ${health.workspaceTimezone}`
                : isVi
                  ? "Đọc trực tiếp từ backend thật (không dùng số liệu giả)"
                  : "Live backend diagnostics (no mock metrics)"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleToggleMode("demo")}
              className={`rounded-md px-3 py-1.5 transition ${
                !isLive ? "bg-amber-500 text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              DEMO MODE
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleToggleMode("live")}
              className={`rounded-md px-3 py-1.5 transition ${
                isLive ? "bg-emerald-600 text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              LIVE MODE
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {isVi ? "Làm mới" : "Refresh"}
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {health && (
        <>
          {(health.persistence.configurationRequired || health.scheduler.warning) && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="space-y-0.5">
                {health.persistence.configurationRequired && (
                  <p className="font-semibold">
                    {isVi
                      ? `Hàng đợi bền vững chưa sẵn sàng (${health.persistence.backend})`
                      : `Persistent queue not configured (${health.persistence.backend})`}
                  </p>
                )}
                <p>{health.scheduler.warning || health.persistence.message}</p>
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Database className="h-3.5 w-3.5" />
                {isVi ? "Lưu trữ hàng đợi" : "Queue Persistence"}
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-900">{health.persistence.backend}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {health.persistence.configurationRequired
                  ? isVi
                    ? "Cần cấu hình lưu trữ bền vững"
                    : "Configuration required"
                  : health.persistence.durable
                    ? isVi
                      ? "Bền vững qua restart"
                      : "Durable across restarts"
                    : isVi
                      ? "Tạm thời trên RAM (ephemeral)"
                      : "In-memory ephemeral"}
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Play className="h-3.5 w-3.5" />
                {isVi ? "Thực thi thật vs Mô phỏng" : "Live vs Simulated"}
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {health.counters.totalPublished} / {health.counters.totalDispatched} / {health.counters.totalSimulated}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                published · dispatched · simulated
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Shield className="h-3.5 w-3.5" />
                {isVi ? "Bảo mật Cron / Webhook" : "Cron / Webhook Auth"}
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {health.integrations.cronSecret ? "Cron ✓" : "Cron ○"} ·{" "}
                {health.integrations.inboundWebhookSecret ? "Webhook ✓" : "Webhook ○"}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Gemini: {health.integrations.geminiApiKey ? (isVi ? "Có key" : "Configured") : isVi ? "Chưa có key" : "Missing"}
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isVi ? "Lần quét Cron & Worker" : "Cron & Worker Health"}
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {health.scheduler.lastSuccessfulCronAt
                  ? new Date(health.scheduler.lastSuccessfulCronAt).toLocaleTimeString(isVi ? "vi-VN" : "en-US")
                  : isVi
                    ? "Chưa chạy"
                    : "Never"}
                {health.scheduler.workerHealth ? ` · ${health.scheduler.workerHealth}` : ""}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {health.scheduler.schedulerMode || "node-interval"} ·{" "}
                {isVi ? "Quá hạn" : "Overdue"}: {health.scheduler.overdueJobs ?? 0}
                {health.scheduler.schedulerDelayMs
                  ? ` (${Math.round(health.scheduler.schedulerDelayMs / 60_000)}m)`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
            <span>
              <strong>{isVi ? "Lần chạy kế tiếp" : "Next run"}:</strong>{" "}
              {health.scheduler.nextExpectedExecution
                ? new Date(health.scheduler.nextExpectedExecution).toLocaleString(isVi ? "vi-VN" : "en-US")
                : isVi
                  ? "Phụ thuộc external scheduler"
                  : "External scheduler"}
            </span>
            <span>
              <strong>{isVi ? "Lần thử lại" : "Retries"}:</strong> {health.counters.totalRetries}
            </span>
            <span>
              <strong>{isVi ? "24/7 Ready" : "24/7 Ready"}:</strong>{" "}
              <span className={health.scheduler.ready24x7 ? "font-semibold text-emerald-700" : "font-semibold text-amber-700"}>
                {health.scheduler.ready24x7 ? (isVi ? "Sẵn sàng" : "Yes") : isVi ? "Chưa sẵn sàng" : "No"}
              </span>
            </span>
            <span>
              <strong>{isVi ? "Mã lưu trữ" : "Storage code"}:</strong>{" "}
              {health.firestoreStatus || health.persistence.code || health.persistence.backend}
            </span>
            <span>
              <strong>{isVi ? "Backlog" : "Backlog"}:</strong> {health.scheduler.backlogRemaining ?? 0}
            </span>
            <span>
              <strong>{isVi ? "Chu kỳ thực tế" : "Actual cadence"}:</strong>{" "}
              {health.scheduler.actualFrequencySeconds ? `${health.scheduler.actualFrequencySeconds}s` : "—"}
            </span>
            <span>
              <strong>{isVi ? "Giới hạn lượt" : "Batch/Budget"}:</strong>{" "}
              {health.scheduler.maxJobsPerSweep ?? 5} / {Math.round((health.scheduler.maxExecutionMs ?? 20000) / 1000)}s
            </span>
          </div>

          {capabilities.length > 0 && (
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="mb-2 text-xs font-semibold text-slate-700">
                {isVi ? "Trạng thái cấu hình kết nối mạng xã hội chính thức" : "Official Social API Configuration"}
              </p>
              <div className="flex flex-wrap gap-2">
                {capabilities.map((cap) => (
                  <div
                    key={cap.provider}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-700"
                  >
                    <span className="font-semibold">{cap.displayName}</span>:{" "}
                    <span className={cap.envConfigured ? "text-emerald-700" : "text-amber-700"}>
                      {cap.effectiveStatus}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-700">
                {isVi ? `Hàng đợi tác vụ (${jobs.length})` : `Job Queue (${jobs.length})`}
              </p>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
              >
                {JOB_STATUS_FILTERS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            {jobs.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-3 py-3 text-center text-xs text-slate-500">
                {isVi ? "Chưa có tác vụ nào khớp bộ lọc." : "No jobs match the current filter."}
              </p>
            ) : (
              <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-[11px] text-slate-500">
                    <tr>
                      <th className="px-3 py-2">{isVi ? "Tác vụ" : "Job"}</th>
                      <th className="px-3 py-2">{isVi ? "Trạng thái" : "Status"}</th>
                      <th className="px-3 py-2">{isVi ? "Lần thử" : "Attempts"}</th>
                      <th className="px-3 py-2 text-right">{isVi ? "Thao tác" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {jobs.map((job) => (
                      <tr key={job.id}>
                        <td className="px-3 py-2">
                          <div className="font-medium text-slate-900">{job.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {job.platform} · {job.scheduledAt || "—"} · {job.executionMode.toUpperCase()}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <span className="font-mono text-[11px] font-medium text-slate-700">
                            {job.status}
                          </span>
                          {job.lastError && (
                            <div className="max-w-[200px] truncate text-[10px] text-rose-600">
                              {job.lastError}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {job.attempts}/{job.maxAttempts}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex gap-1">
                            {job.status !== "published" && job.status !== "processing" && (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => void handleJobAction(job.id, "retry")}
                                className="rounded border border-slate-200 px-1.5 py-1 text-[10px] text-slate-700 hover:bg-slate-50"
                                title={isVi ? "Thử lại" : "Retry"}
                              >
                                <RotateCcw className="h-3 w-3" />
                              </button>
                            )}
                            {job.status !== "published" && job.status !== "cancelled" && (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => void handleJobAction(job.id, "cancel")}
                                className="rounded border border-rose-200 px-1.5 py-1 text-[10px] text-rose-700 hover:bg-rose-50"
                                title={isVi ? "Hủy" : "Cancel"}
                              >
                                <XCircle className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {logs.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-700">
                {isVi ? "Log cấu trúc gần nhất" : "Recent Structured Logs"}
              </p>
              <div className="max-h-36 overflow-y-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
                {logs.map((entry) => (
                  <div key={entry.id} className="py-0.5">
                    <span className="text-slate-500">{entry.timestamp.slice(11, 19)}</span>{" "}
                    <span className={entry.level === "error" ? "text-rose-400" : entry.level === "warn" ? "text-amber-300" : "text-emerald-300"}>
                      [{entry.level}]
                    </span>{" "}
                    <span className="text-sky-300">{entry.module}.{entry.action}</span>: {entry.message}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
