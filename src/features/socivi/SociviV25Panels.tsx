/**
 * SOCIVI V2.5.0-rc.1 — Modular Domain Panels (MP46 / MP50 / MP52 / MP54).
 * Covers:
 * - SociviLifecycleStrip: Canonical content lifecycle breakdown (IDEA -> DRAFT -> IN_REVIEW -> APPROVED -> SCHEDULED -> PUBLISHED)
 * - SociviPlanningGapsPanel: 7/14/30-day content gap detector
 * - SociviManualAnalyticsPanel: Honest MANUAL_REPORTED metrics logger & table
 * - SociviPersistenceBackupPanel: Authoritative persistence matrix + secret-safe local backup export/import
 * - SociviTeamPermissionsPanel: Honest RBAC role matrix
 *
 * Uses SOCIVI V2.5 semantic design tokens (zero gradients, zero static pills).
 */
import React, { useCallback, useEffect, useState } from "react";
import { CalendarDays, Database, Download, ShieldCheck, Upload } from "lucide-react";
import {
  SociviButton,
  SociviCard,
  SociviEmptyState,
  SociviErrorState,
  SociviSectionHeader,
  SociviSkeleton,
  SociviToast,
} from "../../components/ui/SociviPrimitives";
import { createSanitizedBackupPayload, parseSanitizedBackupPayload } from "../../utils/localBackup";

export function SociviLifecycleStrip({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [counts, setCounts] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/socivi/v25/content/lifecycle-summary?workspaceId=${encodeURIComponent(workspaceId)}`, {
      headers: { "x-workspace-id": workspaceId },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.counts) setCounts(data.counts as Record<string, number>);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [workspaceId]);

  const stages = [
    { key: "IDEA", vi: "Ý tưởng", en: "Idea" },
    { key: "DRAFT", vi: "Nháp", en: "Draft" },
    { key: "IN_REVIEW", vi: "Chờ duyệt", en: "In Review" },
    { key: "APPROVED", vi: "Đã duyệt", en: "Approved" },
    { key: "SCHEDULED", vi: "Đã lên lịch", en: "Scheduled" },
    { key: "PUBLISHED", vi: "Đã đăng", en: "Published" },
  ];

  return (
    <SociviCard>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold text-[var(--socivi-text)]">
          {lang === "vi" ? "Vòng đời nội dung chuẩn (MP46)" : "Canonical Content Lifecycle (MP46)"}
        </h3>
        <span className="text-[11px] text-[var(--socivi-text-subtle)]">
          {lang === "vi" ? "Một bản ghi duy nhất xuyên suốt mọi mô-đun" : "One authoritative record across modules"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {stages.map((st, idx) => (
          <div key={st.key} className="border-t border-[var(--socivi-border-strong)] pt-2.5">
            <div className="text-[11px] text-[var(--socivi-text-subtle)]">
              {idx + 1}. {lang === "vi" ? st.vi : st.en}
            </div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[var(--socivi-text)]">
              {counts ? counts[st.key] ?? 0 : "—"}
            </div>
          </div>
        ))}
      </div>
    </SociviCard>
  );
}

export function SociviPlanningGapsPanel({
  workspaceId,
  lang,
  onCreatePost,
}: {
  workspaceId: string;
  lang: "vi" | "en";
  onCreatePost: () => void;
}) {
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const [data, setData] = useState<{ coveredDays: number; gapCount: number; gapDates: string[]; campaigns: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setErr(null);
    const controller = new AbortController();
    fetch(`/api/socivi/v25/planning/gaps?workspaceId=${encodeURIComponent(workspaceId)}&days=${days}`, {
      headers: { "x-workspace-id": workspaceId },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json) => setData(json))
      .catch(() => setErr(lang === "vi" ? "Không thể kiểm tra khoảng trống lịch." : "Unable to load content gaps."))
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [workspaceId, days, lang]);

  useEffect(() => {
    return load();
  }, [load]);

  return (
    <SociviCard className="space-y-4">
      <SociviSectionHeader
        kicker={lang === "vi" ? "Lập kế hoạch thông minh" : "Smart Planning"}
        title={lang === "vi" ? "Phát hiện ngày trống nội dung" : "Content Gap Detector"}
        description={
          lang === "vi"
            ? "Phân tích trực tiếp từ lịch xuất bản thực tế trong workspace để tìm ngày chưa có bài."
            : "Derived from scheduled items in this workspace to surface uncovered publishing days."
        }
        actions={
          <div className="inline-flex rounded-md border border-[var(--socivi-border)] bg-[var(--socivi-surface-muted)] p-0.5 text-xs">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`rounded px-2.5 py-1 font-medium ${
                  days === d ? "bg-[var(--socivi-surface)] text-[var(--socivi-text)]" : "text-[var(--socivi-text-muted)]"
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        }
      />
      {loading && <SociviSkeleton rows={2} />}
      {err && <SociviErrorState message={err} onRetry={load} />}
      {!loading && !err && data && (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-4 border-b border-[var(--socivi-border)] pb-3">
            <div>
              <div className="text-[var(--socivi-text-subtle)]">{lang === "vi" ? "Ngày đã phủ" : "Covered days"}</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[var(--socivi-success)]">{data.coveredDays}</div>
            </div>
            <div>
              <div className="text-[var(--socivi-text-subtle)]">{lang === "vi" ? "Ngày trống" : "Uncovered gaps"}</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[var(--socivi-warning)]">{data.gapCount}</div>
            </div>
            <div>
              <div className="text-[var(--socivi-text-subtle)]">{lang === "vi" ? "Chiến dịch" : "Campaigns"}</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[var(--socivi-text)]">{data.campaigns}</div>
            </div>
          </div>
          {data.gapDates.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[var(--socivi-text-muted)]">
                <CalendarDays className="mr-1.5 inline h-3.5 w-3.5" />
                {data.gapDates.slice(0, 6).join(" · ")}
                {data.gapDates.length > 6 ? ` · +${data.gapDates.length - 6}` : ""}
              </p>
              <SociviButton variant="primary" size="sm" onClick={onCreatePost}>
                {lang === "vi" ? "Lên lịch lấp khoảng trống" : "Fill Gap in OnePost"}
              </SociviButton>
            </div>
          ) : (
            <p className="text-[var(--socivi-success)]">
              {lang === "vi" ? "Tất cả ngày trong khung thời gian đã có lịch." : "Every day in this window has scheduled content."}
            </p>
          )}
        </div>
      )}
    </SociviCard>
  );
}

interface ManualReportRow {
  id: string;
  channel: string;
  periodLabel: string;
  reach: number | null;
  engagement: number | null;
  clicks: number | null;
  leads: number | null;
  source: string;
  recordedAt: string;
}

export function SociviManualAnalyticsPanel({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [items, setItems] = useState<ManualReportRow[]>([]);
  const [channel, setChannel] = useState("facebook_pages");
  const [periodLabel, setPeriodLabel] = useState("2026-W51");
  const [reach, setReach] = useState("");
  const [engagement, setEngagement] = useState("");
  const [clicks, setClicks] = useState("");
  const [leads, setLeads] = useState("");
  const [toast, setToast] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/socivi/v25/analytics/manual-report?workspaceId=${encodeURIComponent(workspaceId)}`, {
      headers: { "x-workspace-id": workspaceId },
    });
    if (res.ok) {
      const json = await res.json();
      setItems(json.items || []);
    }
  }, [workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    setToast(null);
    const toNum = (s: string) => (s.trim() === "" ? null : Number(s));
    const res = await fetch("/api/socivi/v25/analytics/manual-report", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({
        channel,
        periodLabel,
        reach: toNum(reach),
        engagement: toNum(engagement),
        clicks: toNum(clicks),
        leads: toNum(leads),
      }),
    });
    if (!res.ok) {
      setToast({ kind: "error", text: lang === "vi" ? "Không lưu được báo cáo thủ công." : "Failed to save manual report." });
      return;
    }
    setReach("");
    setEngagement("");
    setClicks("");
    setLeads("");
    setToast({ kind: "success", text: lang === "vi" ? "Đã lưu báo cáo MANUAL_REPORTED kèm dấu thời gian." : "Saved MANUAL_REPORTED entry with timestamp." });
    void load();
  };

  return (
    <SociviCard className="space-y-4">
      <SociviSectionHeader
        kicker="MANUAL_REPORTED"
        title={lang === "vi" ? "Báo cáo hiệu suất thủ công (khi chưa nối API)" : "Manual Analytics Reporting"}
        description={
          lang === "vi"
            ? "Mọi số liệu chưa đo tự động đều hiển thị N/A hoặc ghi rõ nguồn MANUAL_REPORTED kèm thời gian ghi nhận."
            : "Unmeasured external metrics show N/A. Logged entries are strictly labeled MANUAL_REPORTED with recorded timestamps."
        }
      />

      {toast && <SociviToast kind={toast.kind} message={toast.text} onDismiss={() => setToast(null)} />}

      <div className="grid grid-cols-2 gap-2 md:grid-cols-7">
        <select value={channel} onChange={(e) => setChannel(e.target.value)} className="socivi-input rounded-md px-2.5 py-2 text-xs">
          <option value="facebook_pages">Facebook</option>
          <option value="instagram_professional">Instagram</option>
          <option value="tiktok">TikTok</option>
          <option value="linkedin_org">LinkedIn</option>
          <option value="zalo_oa">Zalo OA</option>
        </select>
        <input value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} placeholder="2026-W51" className="socivi-input rounded-md px-2.5 py-2 text-xs" />
        <input value={reach} onChange={(e) => setReach(e.target.value)} type="number" min="0" placeholder="Reach" className="socivi-input rounded-md px-2.5 py-2 text-xs" />
        <input value={engagement} onChange={(e) => setEngagement(e.target.value)} type="number" min="0" placeholder="Engage" className="socivi-input rounded-md px-2.5 py-2 text-xs" />
        <input value={clicks} onChange={(e) => setClicks(e.target.value)} type="number" min="0" placeholder="Clicks" className="socivi-input rounded-md px-2.5 py-2 text-xs" />
        <input value={leads} onChange={(e) => setLeads(e.target.value)} type="number" min="0" placeholder="Leads" className="socivi-input rounded-md px-2.5 py-2 text-xs" />
        <SociviButton variant="primary" size="sm" onClick={() => void submit()}>
          {lang === "vi" ? "Ghi nhận" : "Log Entry"}
        </SociviButton>
      </div>

      {items.length === 0 ? (
        <SociviEmptyState
          title={lang === "vi" ? "Chưa có báo cáo thủ công" : "No manual reports logged yet"}
          description={lang === "vi" ? "Nhập số liệu thực tế từ nền tảng để theo dõi tiến độ trước khi kết nối OAuth." : "Log observed metrics from native platforms until live analytics APIs are configured."}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--socivi-border)] text-[11px] text-[var(--socivi-text-subtle)]">
                <th className="py-2 pr-3">{lang === "vi" ? "Kênh / Kỳ" : "Channel / Period"}</th>
                <th className="py-2 pr-3 text-right">Reach</th>
                <th className="py-2 pr-3 text-right">Engagement</th>
                <th className="py-2 pr-3 text-right">Clicks</th>
                <th className="py-2 pr-3 text-right">Leads</th>
                <th className="py-2">{lang === "vi" ? "Nguồn & Thời gian" : "Source & Time"}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className="border-b border-[var(--socivi-border)] last:border-0">
                  <td className="py-2 pr-3 font-medium text-[var(--socivi-text)]">
                    {row.channel} · {row.periodLabel}
                  </td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">{row.reach ?? "N/A"}</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">{row.engagement ?? "N/A"}</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">{row.clicks ?? "N/A"}</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">{row.leads ?? "N/A"}</td>
                  <td className="py-2 text-[11px] text-[var(--socivi-text-muted)]">
                    {row.source} · {row.recordedAt.slice(0, 10)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SociviCard>
  );
}

export function SociviPersistenceBackupPanel({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [matrix, setMatrix] = useState<{
    runtime: string;
    durableCloudReady: boolean;
    liveExecutionAllowed: boolean;
    disclosure: string;
    entities: Array<{ entity: string; authoritativeBackend: string; cloudMigrationTarget: string; durableHere: boolean }>;
  } | null>(null);
  const [toast, setToast] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/socivi/v25/persistence-matrix?workspaceId=${encodeURIComponent(workspaceId)}`, {
      headers: { "x-workspace-id": workspaceId },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setMatrix(d);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [workspaceId]);

  const exportSafeLocalBackup = () => {
    const payload = createSanitizedBackupPayload(workspaceId, {
      matrixSnapshot: matrix?.entities ?? [],
      exportedBy: "workspace_operator",
      note: "Manual mode safe local backup — secrets stripped automatically.",
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `socivi-${workspaceId}-safe-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    setToast({ kind: "success", text: lang === "vi" ? "Đã xuất bản sao lưu an toàn (đã loại bỏ secret)." : "Exported sanitized backup (secrets stripped)." });
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseSanitizedBackupPayload(String(reader.result || ""));
      if (!parsed.ok) {
        setToast({ kind: "error", text: parsed.error });
      } else {
        setToast({
          kind: "success",
          text:
            lang === "vi"
              ? `Tệp sao lưu hợp lệ (${parsed.payload.workspaceId}) · đã lọc khóa nhạy cảm.`
              : `Validated sanitized backup (${parsed.payload.workspaceId}).`,
        });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <SociviCard className="space-y-4">
      <SociviSectionHeader
        kicker="MP54"
        title={lang === "vi" ? "Ma trận lưu trữ chính thức & Sao lưu an toàn" : "Authoritative Persistence Matrix & Safe Backup"}
        description={matrix?.disclosure || (lang === "vi" ? "Kiểm tra nguồn lưu trữ chính của từng thực thể." : "Loading authoritative backend mapping...")}
        actions={
          <div className="flex flex-wrap gap-2">
            <SociviButton variant="secondary" size="sm" onClick={exportSafeLocalBackup}>
              <Download className="h-3.5 w-3.5" />
              <span>{lang === "vi" ? "Xuất bản sao lưu" : "Export Backup"}</span>
            </SociviButton>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--socivi-border-strong)] bg-[var(--socivi-surface)] px-3 py-1.5 text-xs font-medium text-[var(--socivi-text)] hover:bg-[var(--socivi-surface-muted)]">
              <Upload className="h-3.5 w-3.5" />
              <span>{lang === "vi" ? "Kiểm tra tệp sao lưu" : "Validate Backup"}</span>
              <input type="file" accept="application/json" onChange={handleImportBackup} className="hidden" />
            </label>
          </div>
        }
      />

      {toast && <SociviToast kind={toast.kind} message={toast.text} onDismiss={() => setToast(null)} />}

      {!matrix ? (
        <SociviSkeleton rows={4} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--socivi-border)] text-[11px] text-[var(--socivi-text-subtle)]">
                <th className="py-2 pr-3">Entity</th>
                <th className="py-2 pr-3">{lang === "vi" ? "Nguồn chính hiện tại" : "Authoritative Backend"}</th>
                <th className="py-2 pr-3">{lang === "vi" ? "Đích đám mây" : "Cloud Target"}</th>
                <th className="py-2">{lang === "vi" ? "Bền vững tại runtime này" : "Durable Here"}</th>
              </tr>
            </thead>
            <tbody>
              {matrix.entities.map((ent) => (
                <tr key={ent.entity} className="border-b border-[var(--socivi-border)] last:border-0">
                  <td className="py-2 pr-3 font-mono font-medium text-[var(--socivi-text)]">
                    <Database className="mr-1.5 inline h-3 w-3 text-[#6366F1]" />
                    {ent.entity}
                  </td>
                  <td className="py-2 pr-3 font-mono text-[var(--socivi-text-muted)]">{ent.authoritativeBackend}</td>
                  <td className="py-2 pr-3 font-mono text-[11px] text-[var(--socivi-text-subtle)]">{ent.cloudMigrationTarget}</td>
                  <td className={`py-2 font-medium ${ent.durableHere ? "text-[var(--socivi-success)]" : "text-[var(--socivi-warning)]"}`}>
                    {ent.durableHere ? (lang === "vi" ? "Có (runtime cục bộ)" : "Yes (local runtime)") : lang === "vi" ? "Không (tạm thời)" : "No (ephemeral)"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SociviCard>
  );
}

export function SociviTeamPermissionsPanel({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [roles, setRoles] = useState<Array<{ role: string; scope: string }>>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/socivi/v25/team/roles?workspaceId=${encodeURIComponent(workspaceId)}`, {
      headers: { "x-workspace-id": workspaceId },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.roles) setRoles(d.roles);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [workspaceId]);

  return (
    <SociviCard className="space-y-4">
      <SociviSectionHeader
        kicker={lang === "vi" ? "Bảo mật & Phân quyền" : "RBAC & Access Control"}
        title={lang === "vi" ? "Nhóm & Vai trò (Simple/Pro/Agency không bỏ qua quyền)" : "Team & Permissions"}
        description={
          lang === "vi"
            ? "Mọi yêu cầu API đều kiểm tra quyền thực tế trên máy chủ theo workspace."
            : "Every protected API route verifies workspace membership and role on the server."
        }
      />
      <div className="divide-y divide-[var(--socivi-border)] text-xs">
        {roles.map((r) => (
          <div key={r.role} className="flex flex-wrap items-start justify-between gap-2 py-3">
            <div className="inline-flex items-center gap-2 font-mono font-semibold uppercase text-[var(--socivi-text)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#2DD4BF]" />
              {r.role}
            </div>
            <p className="max-w-xl text-[var(--socivi-text-muted)]">{r.scope}</p>
          </div>
        ))}
      </div>
    </SociviCard>
  );
}
