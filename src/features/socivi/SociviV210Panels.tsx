/**
 * SOCIVI V2.10.0-rc.1 — Flat Bilingual UI Panels (MP118, MP120, MP128, MP129, MP130).
 * Flat identity: #101C35 Navy, #2DD4BF Teal, #6366F1 Indigo, #F8FAFC Light. Zero gradients.
 */
import React, { useEffect, useState } from "react";
import { ShieldCheck, Power, CheckCircle2, AlertTriangle, Layers, Rocket } from "lucide-react";

interface V210Check {
  key: string;
  label: string;
  status: string;
  detail: string;
}

interface V210ReadinessResponse {
  version: string;
  billingEnabled: boolean;
  environment: string;
  killSwitch: { enabled: boolean; reason: string; updatedBy: string; source: string };
  schedulerHeartbeat: {
    lastExecutionAt: string;
    nextExpectedRunAt: string;
    backlogCount: number;
    deadLetterCount: number;
    runtimeVerified: boolean;
  } | null;
  checks: V210Check[];
  runbooks: string[];
}

interface V210PilotsResponse {
  version: string;
  billingEnabled: boolean;
  officialScheduleLoaded: boolean;
  autoPublishDemoContent: boolean;
  humanConfirmationRequiredBeforeFirstLivePublish: boolean;
  roar: {
    workspaceId: string;
    name: string;
    taglineVi: string;
    taglineEn: string;
    streams: string[];
    targetPilotChannel: string;
  };
  nexo: {
    workspaceId: string;
    name: string;
    capabilities: string[];
    targetPilotChannel: string;
  };
}

function statusColor(status: string): string {
  if (status === "IMPLEMENTED_AND_TESTED") return "text-teal-700";
  if (status === "IMPLEMENTED_NOT_LIVE_VERIFIED") return "text-[#6366F1]";
  if (status === "PERMISSION_REQUIRED" || status === "CONFIGURATION_REQUIRED") return "text-amber-700";
  return "text-rose-700";
}

export const SociviV210ReadinessPanel: React.FC<{ workspaceId: string; lang: "vi" | "en" }> = ({
  workspaceId,
  lang,
}) => {
  const [data, setData] = useState<V210ReadinessResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/socivi/v210/readiness`, { headers: { "x-workspace-id": workspaceId } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: V210ReadinessResponse) => {
        if (active) {
          setData(json);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load readiness.");
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  return (
    <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#2DD4BF]" />
          <h3 className="text-sm font-semibold text-[#101C35]">
            {lang === "vi"
              ? "Kiểm soát Sẵn sàng Vận hành & Go-Live (V2.10)"
              : "Go-Live Readiness & Control Dashboard (V2.10)"}
          </h3>
        </div>
        <span className="font-mono text-[11px] font-medium text-slate-500 tabular-nums">
          {data ? `${data.version} · billingEnabled=${String(data.billingEnabled)}` : "..."}
        </span>
      </div>

      {error && (
        <div className="rounded border border-rose-200 bg-rose-50 p-2.5 text-rose-700">{error}</div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-3">
              <div className="flex items-center gap-1.5 font-semibold text-[#101C35]">
                <Power className={`h-3.5 w-3.5 ${data.killSwitch.enabled ? "text-rose-600" : "text-teal-600"}`} />
                {lang === "vi" ? "Công tắc Dừng khẩn cấp (Kill Switch)" : "Live Publishing Kill Switch"}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-700">
                {data.killSwitch.enabled ? "ACTIVE (PAUSED)" : "INACTIVE (GUARDED)"} · source={data.killSwitch.source}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">{data.killSwitch.reason}</div>
            </div>

            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-3">
              <div className="font-semibold text-[#101C35]">
                {lang === "vi" ? "Nhịp tim Scheduler & Worker" : "Scheduler & Worker Heartbeat"}
              </div>
              {data.schedulerHeartbeat ? (
                <div className="mt-1 space-y-0.5 font-mono text-[11px] text-slate-700 tabular-nums">
                  <div>last: {data.schedulerHeartbeat.lastExecutionAt}</div>
                  <div>next: {data.schedulerHeartbeat.nextExpectedRunAt}</div>
                  <div>
                    backlog={data.schedulerHeartbeat.backlogCount} · dlq={data.schedulerHeartbeat.deadLetterCount}
                  </div>
                </div>
              ) : (
                <div className="mt-1 text-[11px] text-amber-700">
                  {lang === "vi"
                    ? "Chưa ghi nhận lượt chạy scheduler thực tế nào."
                    : "No runtime scheduler tick recorded yet."}
                </div>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">{lang === "vi" ? "Hạng mục" : "Subsystem"}</th>
                  <th className="py-2 pr-3">{lang === "vi" ? "Trạng thái" : "Status"}</th>
                  <th className="py-2">{lang === "vi" ? "Chi tiết" : "Detail"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.checks.map((c) => (
                  <tr key={c.key}>
                    <td className="py-2 pr-3 font-medium text-[#101C35]">{c.label}</td>
                    <td className={`py-2 pr-3 font-mono text-[11px] font-semibold ${statusColor(c.status)}`}>
                      {c.status}
                    </td>
                    <td className="py-2 font-mono text-[11px] text-slate-600 tabular-nums">{c.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <div className="text-[11px] font-semibold text-[#101C35]">
              {lang === "vi" ? "Danh mục Runbook Vận hành (9):" : "Operational Runbooks (9):"}
            </div>
            <div className="mt-1 text-[11px] text-slate-600">{data.runbooks.join(" · ")}</div>
          </div>
        </>
      )}
    </div>
  );
};

export const SociviV210PilotsPanel: React.FC<{ workspaceId: string; lang: "vi" | "en" }> = ({
  workspaceId,
  lang,
}) => {
  const [pilots, setPilots] = useState<V210PilotsResponse | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/socivi/v210/pilots`, { headers: { "x-workspace-id": workspaceId } })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: V210PilotsResponse | null) => {
        if (active && json) setPilots(json);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [workspaceId]);

  if (!pilots) return null;

  return (
    <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Rocket className="h-4 w-4 text-[#6366F1]" />
          <h3 className="text-sm font-semibold text-[#101C35]">
            {lang === "vi" ? "Pilot Nội bộ V2.10: ROAR Coffee & NEXO" : "V2.10 Internal Live Pilots: ROAR Coffee & NEXO"}
          </h3>
        </div>
        <span className="font-mono text-[11px] text-slate-500">
          officialScheduleLoaded={String(pilots.officialScheduleLoaded)}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
          <div className="font-semibold text-[#101C35]">{pilots.roar.name}</div>
          <div className="mt-0.5 text-[11px] text-slate-600">
            {lang === "vi" ? pilots.roar.taglineVi : pilots.roar.taglineEn}
          </div>
          <div className="mt-2 font-mono text-[11px] text-amber-700">{pilots.roar.targetPilotChannel}</div>
          <div className="mt-3 text-[11px] font-semibold text-[#101C35]">
            {lang === "vi" ? "8 Tuyến Nội dung:" : "8 Content Streams:"}
          </div>
          <ul className="mt-1 grid grid-cols-2 gap-1 text-[11px] text-slate-700">
            {pilots.roar.streams.map((s) => (
              <li key={s} className="flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3 shrink-0 text-[#2DD4BF]" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
          <div className="flex items-center gap-1.5 font-semibold text-[#101C35]">
            <Layers className="h-3.5 w-3.5 text-[#6366F1]" />
            <span>{pilots.nexo.name}</span>
          </div>
          <div className="mt-2 font-mono text-[11px] text-amber-700">{pilots.nexo.targetPilotChannel}</div>
          <ul className="mt-3 grid grid-cols-2 gap-1 text-[11px] text-slate-700">
            {pilots.nexo.capabilities.map((cap) => (
              <li key={cap} className="flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3 shrink-0 text-[#6366F1]" />
                <span>{cap}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>
          {lang === "vi"
            ? "Yêu cầu xác nhận của con người trước khi đăng live đầu tiên. Không tự động đăng nội dung mẫu/seed."
            : "Human confirmation is mandatory before the first live publish. Demo/seed content is never auto-published."}
        </span>
      </div>
    </div>
  );
};
