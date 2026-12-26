/**
 * SOCIVI V2.11.0-rc.1 — Go-Live Center & Split Runtime Health Panel (MP132, MP135, MP140).
 * Flat identity: #101C35 Navy, #2DD4BF Teal, #6366F1 Indigo, #F8FAFC Light. Zero gradients.
 */
import React, { useEffect, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, Plug, RefreshCw, ShieldCheck } from "lucide-react";

type V211StatusCategory =
  | "NOT_CONFIGURED"
  | "CONFIGURED_NOT_VERIFIED"
  | "PERMISSION_REQUIRED"
  | "VERIFIED_LIVE"
  | "FAILED"
  | "DISABLED";

interface V211Check {
  key: string;
  label: string;
  status: V211StatusCategory;
  detail: string;
}

interface V211SplitHealth {
  schedulerHealth: {
    status: V211StatusCategory;
    lastExecutionAt: string | null;
    nextExpectedRunAt: string | null;
    backlogCount: number;
    deadLetterCount: number;
    note: string;
  };
  providerPublishingHealth: {
    status: V211StatusCategory;
    lastAttemptAt: string | null;
    lastSuccessAt: string | null;
    consecutiveFailures: number;
    lastError: string | null;
  };
}

interface V211GoLiveResponse {
  workspaceId: string;
  version: string;
  billingEnabled: boolean;
  metaGraphApiVersion: string;
  splitHealth: V211SplitHealth;
  checks: V211Check[];
}

interface V211MetaConfigResponse {
  version: string;
  configured: boolean;
  graphApiVersion: string;
  hasRedirectUri: boolean;
  missingEnvVars: string[];
  requiredScopes: string[];
  optionalScopes: string[];
}

function v211StatusTextClass(status: V211StatusCategory): string {
  switch (status) {
    case "VERIFIED_LIVE":
      return "text-teal-700 dark:text-[#2DD4BF]";
    case "CONFIGURED_NOT_VERIFIED":
      return "text-[#6366F1] dark:text-[#818CF8]";
    case "PERMISSION_REQUIRED":
    case "NOT_CONFIGURED":
      return "text-amber-700 dark:text-amber-400";
    case "DISABLED":
      return "text-slate-600 dark:text-slate-400";
    case "FAILED":
      return "text-rose-700 dark:text-rose-400";
  }
}

export const SociviV211GoLiveCenterPanel: React.FC<{ workspaceId: string; lang: "vi" | "en" }> = ({
  workspaceId,
  lang,
}) => {
  const [data, setData] = useState<V211GoLiveResponse | null>(null);
  const [metaCfg, setMetaCfg] = useState<V211MetaConfigResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [centerRes, metaRes] = await Promise.all([
        fetch("/api/socivi/v211/go-live-center", { headers: { "x-workspace-id": workspaceId } }),
        fetch("/api/socivi/v211/meta/config"),
      ]);
      if (!centerRes.ok) {
        throw new Error(`HTTP ${centerRes.status}`);
      }
      const centerJson = (await centerRes.json()) as V211GoLiveResponse;
      const metaJson = metaRes.ok ? ((await metaRes.json()) as V211MetaConfigResponse) : null;
      setData(centerJson);
      setMetaCfg(metaJson);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Go-Live Center.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [workspaceId]);

  const counts = data
    ? data.checks.reduce<Record<V211StatusCategory, number>>(
        (acc, c) => {
          acc[c.status] = (acc[c.status] ?? 0) + 1;
          return acc;
        },
        {
          NOT_CONFIGURED: 0,
          CONFIGURED_NOT_VERIFIED: 0,
          PERMISSION_REQUIRED: 0,
          VERIFIED_LIVE: 0,
          FAILED: 0,
          DISABLED: 0,
        },
      )
    : null;

  return (
    <div className="space-y-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#2DD4BF]" />
          <h3 className="text-sm font-semibold text-[#101C35] dark:text-slate-100">
            {lang === "vi"
              ? "Trung tâm Go-Live & Giám sát Tách biệt (V2.11)"
              : "Go-Live Center & Split Runtime Health (V2.11)"}
          </h3>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {data ? `${data.version} · billingEnabled=${String(data.billingEnabled)}` : "..."}
          </span>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-[#101C35] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            {lang === "vi" ? "Làm mới" : "Refresh"}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 p-2.5 text-rose-700 dark:text-rose-300">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {data && counts && (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {(
              [
                "VERIFIED_LIVE",
                "CONFIGURED_NOT_VERIFIED",
                "PERMISSION_REQUIRED",
                "NOT_CONFIGURED",
                "FAILED",
                "DISABLED",
              ] as V211StatusCategory[]
            ).map((statusKey) => (
              <div
                key={statusKey}
                className="rounded border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1220] p-2.5"
              >
                <div className="font-mono text-lg font-semibold text-[#101C35] dark:text-slate-100 tabular-nums">
                  {counts[statusKey]}
                </div>
                <div className={`font-mono text-[10px] font-semibold ${v211StatusTextClass(statusKey)}`}>
                  {statusKey}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="rounded border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1220] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-[#101C35] dark:text-slate-100">
                  <Activity className="h-3.5 w-3.5 text-[#6366F1]" />
                  <span>{lang === "vi" ? "Sức khỏe Scheduler (Lập lịch)" : "Scheduler Health"}</span>
                </div>
                <span className={`font-mono text-[11px] font-semibold ${v211StatusTextClass(data.splitHealth.schedulerHealth.status)}`}>
                  {data.splitHealth.schedulerHealth.status}
                </span>
              </div>
              <div className="mt-2 space-y-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300 tabular-nums">
                <div>last: {data.splitHealth.schedulerHealth.lastExecutionAt ?? "—"}</div>
                <div>next: {data.splitHealth.schedulerHealth.nextExpectedRunAt ?? "—"}</div>
                <div>
                  backlog={data.splitHealth.schedulerHealth.backlogCount} · dlq={data.splitHealth.schedulerHealth.deadLetterCount}
                </div>
              </div>
              <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                {lang === "vi"
                  ? "Nhịp tim scheduler không chứng minh bài viết đã đăng thành công trên nền tảng."
                  : data.splitHealth.schedulerHealth.note}
              </div>
            </div>

            <div className="rounded border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1220] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-[#101C35] dark:text-slate-100">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  <span>
                    {lang === "vi" ? "Sức khỏe Xuất bản Nhà cung cấp" : "Provider Publishing Health"}
                  </span>
                </div>
                <span className={`font-mono text-[11px] font-semibold ${v211StatusTextClass(data.splitHealth.providerPublishingHealth.status)}`}>
                  {data.splitHealth.providerPublishingHealth.status}
                </span>
              </div>
              <div className="mt-2 space-y-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300 tabular-nums">
                <div>lastAttempt: {data.splitHealth.providerPublishingHealth.lastAttemptAt ?? "—"}</div>
                <div>lastSuccess: {data.splitHealth.providerPublishingHealth.lastSuccessAt ?? "—"}</div>
                <div>failures={data.splitHealth.providerPublishingHealth.consecutiveFailures}</div>
              </div>
              {data.splitHealth.providerPublishingHealth.lastError && (
                <div className="mt-1.5 text-[11px] text-rose-700 dark:text-rose-400">
                  {data.splitHealth.providerPublishingHealth.lastError}
                </div>
              )}
            </div>
          </div>

          {metaCfg && (
            <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-[#101C35] dark:text-slate-100">
                  <Plug className="h-3.5 w-3.5 text-[#6366F1]" />
                  <span>
                    {lang === "vi" ? "Cấu hình Meta Graph API" : "Meta Graph API Configuration"}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  graph={metaCfg.graphApiVersion} · configured={String(metaCfg.configured)}
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-1 gap-1 text-[11px] text-slate-600 dark:text-slate-400 sm:grid-cols-2">
                <div>
                  {lang === "vi" ? "Quyền bắt buộc:" : "Required scopes:"}{" "}
                  <span className="font-mono text-[#101C35] dark:text-slate-200">{metaCfg.requiredScopes.join(", ")}</span>
                </div>
                <div>
                  {lang === "vi" ? "Biến môi trường thiếu:" : "Missing env vars:"}{" "}
                  <span className="font-mono text-amber-700 dark:text-amber-400">
                    {metaCfg.missingEnvVars.length > 0 ? metaCfg.missingEnvVars.join(", ") : "none"}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3">{lang === "vi" ? "Hạng mục kiểm tra" : "Check"}</th>
                  <th className="py-2 pr-3">{lang === "vi" ? "Trạng thái" : "Status"}</th>
                  <th className="py-2">{lang === "vi" ? "Bằng chứng / Chi tiết" : "Evidence / Detail"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.checks.map((c) => (
                  <tr key={c.key}>
                    <td className="py-2 pr-3 font-medium text-[#101C35] dark:text-slate-100">{c.label}</td>
                    <td className={`py-2 pr-3 font-mono text-[11px] font-semibold ${v211StatusTextClass(c.status)}`}>
                      {c.status}
                    </td>
                    <td className="py-2 font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">{c.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
