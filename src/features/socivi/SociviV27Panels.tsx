/**
 * SOCIVI V2.7.0-rc.1 — Live Operations & Product Experience UI Panels (MP71–MP83).
 *
 * Design rules:
 * - Semantic Light/Dark CSS tokens from src/index.css (zero gradients, zero static pills).
 * - Honest live diagnostics from /api/socivi/v27/* (zero fake connections, metrics, or AI calls).
 * - Tabular numerals on metrics/timestamps; explicit text status labels.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Calendar, Copy, FileCheck2, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import {
  SociviButton,
  SociviCard,
  SociviEmptyState,
  SociviErrorState,
  SociviSectionHeader,
  SociviSkeleton,
  SociviToast,
} from "../../components/ui/SociviPrimitives";

// ─── MP71 / MP72 / MP73: Infrastructure Readiness Panel ────────────────────
interface ReadinessPayload {
  workspaceId: string;
  billingEnabled: boolean;
  ci: {
    bunVersionFile: string;
    nodeVersionFile: string;
    lockfileVersion: number | null;
    ciBunVersions: string[];
    allCiBunAligned: boolean;
    frozenLockfileEnforced: boolean;
    firebaseToolsPinned: boolean;
    deployGateEnforced: boolean;
    schedulerConcurrencySafe: boolean;
    unknownLockfileVersionResolved: boolean;
  };
  vercel: {
    environment: string;
    apiRewritePresent: boolean;
    spaFallbackPresent: boolean;
    cronConfigured: boolean;
    crons: Array<{ path?: string; schedule?: string }>;
    ephemeralDiskRisk: boolean;
    deployHookConfigured: boolean;
    rollbackProcedure: string;
  };
  firebase: {
    filesPresent: {
      firebaseJson: boolean;
      firestoreRules: boolean;
      firestoreIndexes: boolean;
      clientConfig: boolean;
    };
    adminSdkEnabled: boolean;
    requireBackendAuth: boolean;
    requireDurableQueue: boolean;
    emulatorHostConfigured: boolean;
    liveModeAllowed: boolean;
    note: string;
  };
}

export function SociviReadinessV27Panel({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [data, setData] = useState<ReadinessPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setErr(null);
    const controller = new AbortController();
    fetch("/api/socivi/v27/readiness", {
      headers: { "x-workspace-id": workspaceId },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: ReadinessPayload) => setData(json))
      .catch((e) => {
        if (e?.name !== "AbortError") setErr(String(e?.message || "Failed to load readiness"));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [workspaceId]);

  useEffect(() => load(), [load]);

  const yn = (v: boolean) => (v ? "OK" : "MISSING");

  return (
    <SociviCard>
      <SociviSectionHeader
        kicker="MP71 · MP72 · MP73"
        title={lang === "vi" ? "Sẵn sàng CI/CD, Vercel & Firebase (V2.7)" : "CI/CD, Vercel & Firebase Readiness (V2.7)"}
        description={
          lang === "vi"
            ? "Đối chiếu thực tế Bun lockfile, cấu hình Vercel, quy tắc & index Firestore · Không hiển thị khóa bí mật"
            : "Live audit of Bun lockfile alignment, Vercel routing, and Firestore rules/indexes · Secret values hidden"
        }
        actions={
          <SociviButton variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{lang === "vi" ? "Kiểm tra lại" : "Re-check"}</span>
          </SociviButton>
        }
      />

      {err && <div className="mt-3"><SociviErrorState message={err} onRetry={load} /></div>}
      {loading && !data && <div className="mt-3"><SociviSkeleton rows={4} /></div>}

      {data && (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="space-y-2 rounded-md border border-[var(--socivi-border)] p-4">
            <h3 className="text-xs font-semibold text-[var(--socivi-text)]">CI/CD & Lockfile</h3>
            <dl className="space-y-1.5 text-[11px] tabular-nums">
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">Bun / Node</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{data.ci.bunVersionFile || "-"} / {data.ci.nodeVersionFile || "-"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">lockfileVersion</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{String(data.ci.lockfileVersion ?? "none")}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">CI Bun Aligned</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{yn(data.ci.allCiBunAligned)}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">Frozen Lockfile</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{yn(data.ci.frozenLockfileEnforced)}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">Firebase CLI Pinned</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{yn(data.ci.firebaseToolsPinned)}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">Deploy Gate</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{yn(data.ci.deployGateEnforced)}</dd></div>
            </dl>
          </div>

          <div className="space-y-2 rounded-md border border-[var(--socivi-border)] p-4">
            <h3 className="text-xs font-semibold text-[var(--socivi-text)]">Vercel Deployment</h3>
            <dl className="space-y-1.5 text-[11px] tabular-nums">
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">Environment</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{data.vercel.environment}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">API Rewrite</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{yn(data.vercel.apiRewritePresent)}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">SPA Fallback</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{yn(data.vercel.spaFallbackPresent)}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">Cron Jobs</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{data.vercel.crons.length}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">Deploy Hook</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{data.vercel.deployHookConfigured ? "SET" : "MANUAL"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">billingEnabled</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{String(data.billingEnabled)}</dd></div>
            </dl>
          </div>

          <div className="space-y-2 rounded-md border border-[var(--socivi-border)] p-4">
            <h3 className="text-xs font-semibold text-[var(--socivi-text)]">Firebase & Firestore</h3>
            <dl className="space-y-1.5 text-[11px] tabular-nums">
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">Rules / Indexes</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{yn(data.firebase.filesPresent.firestoreRules)} / {yn(data.firebase.filesPresent.firestoreIndexes)}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">Admin SDK</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{data.firebase.adminSdkEnabled ? "ENABLED" : "OFF"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[var(--socivi-text-muted)]">LIVE Mode Gate</dt><dd className="font-mono font-semibold text-[var(--socivi-text)]">{data.firebase.liveModeAllowed ? "OPEN" : "LOCKED"}</dd></div>
            </dl>
            <p className="border-t border-[var(--socivi-border)] pt-2 text-[11px] leading-relaxed text-[var(--socivi-text-muted)]">
              {data.firebase.note}
            </p>
          </div>
        </div>
      )}
    </SociviCard>
  );
}

// ─── MP74: 6-State Social Provider Matrix ───────────────────────────────────
interface MatrixPayload {
  allowedStates: string[];
  connectedCount: number;
  providers: Array<{
    providerId: string;
    displayName: string;
    officialApi: string;
    status: string;
    configured: boolean;
    missingEnvVars: string[];
    firstCommentSupported: boolean;
    supportedFormats: string[];
    maxChars: number;
  }>;
}

export function SociviSocialMatrixV27Panel({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [data, setData] = useState<MatrixPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setErr(null);
    const controller = new AbortController();
    fetch("/api/socivi/v27/connections/matrix", {
      headers: { "x-workspace-id": workspaceId },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: MatrixPayload) => setData(json))
      .catch((e) => {
        if (e?.name !== "AbortError") setErr(String(e?.message || "Failed to load connection matrix"));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [workspaceId]);

  useEffect(() => load(), [load]);

  return (
    <SociviCard>
      <SociviSectionHeader
        kicker="MP74"
        title={lang === "vi" ? "Ma trận Kết nối API Chính thức (6 Trạng thái)" : "Official API Connection Matrix (6 States)"}
        description={
          lang === "vi"
            ? "Phân biệt rõ CONNECTED, CONFIGURATION_REQUIRED, TOKEN_EXPIRED, PERMISSION_REQUIRED, MANUAL_ONLY, UNSUPPORTED"
            : "Honest separation across CONNECTED, CONFIGURATION_REQUIRED, TOKEN_EXPIRED, PERMISSION_REQUIRED, MANUAL_ONLY, UNSUPPORTED"
        }
        actions={
          <SociviButton variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{lang === "vi" ? "Làm mới" : "Refresh"}</span>
          </SociviButton>
        }
      />

      {err && <div className="mt-3"><SociviErrorState message={err} onRetry={load} /></div>}
      {loading && !data && <div className="mt-3"><SociviSkeleton rows={4} /></div>}

      {data && (
        <div className="mt-4 overflow-x-auto">
          <p className="mb-3 text-xs tabular-nums text-[var(--socivi-text-muted)]">
            {lang === "vi" ? "Đang kết nối thực:" : "Live connected:"}{" "}
            <strong className="font-mono text-[var(--socivi-text)]">{data.connectedCount}/{data.providers.length}</strong>
          </p>
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--socivi-border)] text-[11px] text-[var(--socivi-text-muted)]">
                <th className="py-2 pr-3 font-medium">{lang === "vi" ? "Nền tảng" : "Platform"}</th>
                <th className="py-2 pr-3 font-medium">API</th>
                <th className="py-2 pr-3 font-medium">{lang === "vi" ? "Trạng thái" : "State"}</th>
                <th className="py-2 pr-3 font-medium">{lang === "vi" ? "Giới hạn ký tự" : "Char Limit"}</th>
                <th className="py-2 pr-3 font-medium">{lang === "vi" ? "Định dạng" : "Formats"}</th>
                <th className="py-2 font-medium">{lang === "vi" ? "Cần cấu hình" : "Missing Env"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--socivi-border)]">
              {data.providers.map((p) => (
                <tr key={p.providerId}>
                  <td className="py-2.5 pr-3 font-medium text-[var(--socivi-text)]">{p.displayName}</td>
                  <td className="py-2.5 pr-3 text-[var(--socivi-text-muted)]">{p.officialApi}</td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] font-semibold text-[var(--socivi-text)]">{p.status}</td>
                  <td className="py-2.5 pr-3 font-mono tabular-nums text-[var(--socivi-text-muted)]">{p.maxChars.toLocaleString()}</td>
                  <td className="py-2.5 pr-3 text-[var(--socivi-text-muted)]">{p.supportedFormats.join(", ")}</td>
                  <td className="py-2.5 font-mono text-[11px] text-[var(--socivi-text-muted)]">
                    {p.missingEnvVars.length > 0 ? p.missingEnvVars.join(", ") : "None"}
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

// ─── MP75 / MP79: Smart Content Calendar Panel ─────────────────────────────
interface CalendarPayload {
  timezone: string;
  totalItems: number;
  scheduledCount: number;
  conflicts: Array<{ channel: string; hourBucket: string; contentCodes: string[] }>;
  gapDates: string[];
  items: Array<{
    contentId: string;
    contentCode: string;
    brandId: string;
    title: string;
    targetChannels: string[];
    scheduledAt: string | null;
    approvalStatus: string;
    publishStatus: string;
  }>;
}

export function SociviSmartCalendarV27Panel({
  workspaceId,
  lang,
  onMutated,
}: {
  workspaceId: string;
  lang: "vi" | "en";
  onMutated?: () => void;
}) {
  const [data, setData] = useState<CalendarPayload | null>(null);
  const [channelFilter, setChannelFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [rescheduleDrafts, setRescheduleDrafts] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    setLoading(true);
    setErr(null);
    const params = new URLSearchParams({ days: "14" });
    if (channelFilter) params.set("channel", channelFilter);
    if (statusFilter) params.set("status", statusFilter);
    const controller = new AbortController();
    fetch(`/api/socivi/v27/calendar?${params.toString()}`, {
      headers: { "x-workspace-id": workspaceId },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: CalendarPayload) => setData(json))
      .catch((e) => {
        if (e?.name !== "AbortError") setErr(String(e?.message || "Failed to load calendar"));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [workspaceId, channelFilter, statusFilter]);

  useEffect(() => load(), [load]);

  const handleReschedule = async (contentId: string) => {
    const val = rescheduleDrafts[contentId];
    if (!val) return;
    const res = await fetch(`/api/socivi/v27/calendar/${encodeURIComponent(contentId)}/reschedule`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({ scheduledAt: new Date(val).toISOString(), timezone: data?.timezone || "Asia/Ho_Chi_Minh" }),
    });
    if (res.ok) {
      setToast({ kind: "success", message: lang === "vi" ? "Đã cập nhật lịch đăng." : "Schedule updated." });
      load();
      onMutated?.();
    } else {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setToast({ kind: "error", message: json.error || "Reschedule failed." });
    }
  };

  const handleCancel = async (contentId: string) => {
    const res = await fetch(`/api/socivi/v27/calendar/${encodeURIComponent(contentId)}/schedule`, {
      method: "DELETE",
      headers: { "x-workspace-id": workspaceId },
    });
    if (res.ok) {
      setToast({ kind: "success", message: lang === "vi" ? "Đã hủy lịch đăng." : "Schedule cancelled." });
      load();
      onMutated?.();
    } else {
      setToast({ kind: "error", message: lang === "vi" ? "Không thể hủy lịch." : "Failed to cancel schedule." });
    }
  };

  const handleDuplicate = async (contentId: string) => {
    const res = await fetch(`/api/socivi/v27/studio/duplicate/${encodeURIComponent(contentId)}`, {
      method: "POST",
      headers: { "x-workspace-id": workspaceId },
    });
    if (res.ok) {
      setToast({ kind: "success", message: lang === "vi" ? "Đã nhân bản thành bản nháp." : "Duplicated as draft." });
      load();
      onMutated?.();
    } else {
      setToast({ kind: "error", message: "Duplicate failed." });
    }
  };

  return (
    <SociviCard>
      <SociviSectionHeader
        kicker="MP75 · MP79"
        title={lang === "vi" ? "Lịch Nội dung Thông minh & Phát hiện Xung đột" : "Smart Content Calendar & Conflict Detection"}
        description={
          lang === "vi"
            ? "Phát hiện trùng khung giờ theo kênh, khoảng trống 14 ngày, đổi lịch hoặc hủy lịch trực tiếp"
            : "Detects channel+hour collisions, 14-day schedule gaps, with direct reschedule, duplicate, and cancel actions"
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter channel"
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="socivi-input rounded-md px-2.5 py-1.5 text-xs"
            >
              <option value="">{lang === "vi" ? "Tất cả kênh" : "All channels"}</option>
              {["facebook_pages", "instagram_professional", "threads", "tiktok", "youtube", "linkedin_org", "x_twitter"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              aria-label="Filter status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="socivi-input rounded-md px-2.5 py-1.5 text-xs"
            >
              <option value="">{lang === "vi" ? "Tất cả trạng thái" : "All statuses"}</option>
              {["draft", "approved", "scheduled", "unscheduled", "published"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <SociviButton variant="secondary" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className="h-3.5 w-3.5" />
            </SociviButton>
          </div>
        }
      />

      {toast && <div className="mt-3"><SociviToast kind={toast.kind} message={toast.message} onDismiss={() => setToast(null)} /></div>}
      {err && <div className="mt-3"><SociviErrorState message={err} onRetry={load} /></div>}
      {loading && !data && <div className="mt-3"><SociviSkeleton rows={3} /></div>}

      {data && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 border-b border-[var(--socivi-border)] pb-3 text-xs sm:grid-cols-4">
            <div><div className="text-[var(--socivi-text-muted)]">{lang === "vi" ? "Tổng bài" : "Total Items"}</div><div className="font-mono text-base font-semibold tabular-nums text-[var(--socivi-text)]">{data.totalItems}</div></div>
            <div><div className="text-[var(--socivi-text-muted)]">{lang === "vi" ? "Đã lên lịch" : "Scheduled"}</div><div className="font-mono text-base font-semibold tabular-nums text-[var(--socivi-text)]">{data.scheduledCount}</div></div>
            <div><div className="text-[var(--socivi-text-muted)]">{lang === "vi" ? "Xung đột giờ" : "Collisions"}</div><div className="font-mono text-base font-semibold tabular-nums text-[var(--socivi-text)]">{data.conflicts.length}</div></div>
            <div><div className="text-[var(--socivi-text-muted)]">{lang === "vi" ? "Ngày trống (14d)" : "Gap Days (14d)"}</div><div className="font-mono text-base font-semibold tabular-nums text-[var(--socivi-text)]">{data.gapDates.length}</div></div>
          </div>

          {data.conflicts.length > 0 && (
            <div className="rounded-md border border-[#D97706]/40 bg-[var(--socivi-warning-bg)] px-3.5 py-2.5 text-xs text-[var(--socivi-warning)]">
              <strong>{lang === "vi" ? "Phát hiện trùng lịch:" : "Schedule collisions:"}</strong>{" "}
              {data.conflicts.map((c) => `${c.channel} @ ${c.hourBucket}: ${c.contentCodes.join(", ")}`).join(" | ")}
            </div>
          )}

          {data.items.length === 0 ? (
            <SociviEmptyState
              title={lang === "vi" ? "Chưa có bài viết nào trong bộ lọc" : "No content matches current filter"}
              description={lang === "vi" ? "Tạo bản nháp trong Publishing Studio hoặc xóa bộ lọc kênh/trạng thái." : "Create a draft in Publishing Studio or clear channel/status filters."}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--socivi-border)] text-[11px] text-[var(--socivi-text-muted)]">
                    <th className="py-2 pr-3 font-medium">Code</th>
                    <th className="py-2 pr-3 font-medium">{lang === "vi" ? "Tiêu đề" : "Title"}</th>
                    <th className="py-2 pr-3 font-medium">{lang === "vi" ? "Trạng thái" : "Status"}</th>
                    <th className="py-2 pr-3 font-medium">{lang === "vi" ? "Lịch đăng" : "Scheduled"}</th>
                    <th className="py-2 font-medium">{lang === "vi" ? "Hành động" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--socivi-border)]">
                  {data.items.slice(0, 20).map((item) => (
                    <tr key={item.contentId}>
                      <td className="py-2.5 pr-3 font-mono text-[11px] font-semibold text-[var(--socivi-text)]">{item.contentCode}</td>
                      <td className="py-2.5 pr-3 text-[var(--socivi-text)]">{item.title}</td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-[var(--socivi-text-muted)]">{item.approvalStatus} / {item.publishStatus}</td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] tabular-nums text-[var(--socivi-text-muted)]">
                        {item.scheduledAt ? item.scheduledAt.slice(0, 16).replace("T", " ") : "unscheduled"}
                      </td>
                      <td className="py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="datetime-local"
                            aria-label={`Reschedule ${item.contentCode}`}
                            value={rescheduleDrafts[item.contentId] || ""}
                            onChange={(e) => setRescheduleDrafts((prev) => ({ ...prev, [item.contentId]: e.target.value }))}
                            className="socivi-input rounded px-1.5 py-1 text-[11px]"
                          />
                          <SociviButton variant="secondary" size="sm" onClick={() => void handleReschedule(item.contentId)} disabled={!rescheduleDrafts[item.contentId]}>
                            <Calendar className="h-3 w-3" />
                            <span>{lang === "vi" ? "Lưu lịch" : "Move"}</span>
                          </SociviButton>
                          <SociviButton variant="ghost" size="sm" onClick={() => void handleDuplicate(item.contentId)} title="Duplicate as draft">
                            <Copy className="h-3 w-3" />
                          </SociviButton>
                          {item.scheduledAt && (
                            <SociviButton variant="ghost" size="sm" onClick={() => void handleCancel(item.contentId)} title="Cancel schedule">
                              <Trash2 className="h-3 w-3 text-[#DC2626]" />
                            </SociviButton>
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
      )}
    </SociviCard>
  );
}

// ─── MP77: Content Master Sync Dry-Run Preview ──────────────────────────────
interface SyncPreviewResult {
  dryRun: boolean;
  canonicalFields: string[];
  totalReceived: number;
  newCount: number;
  updateCandidateCount: number;
  protectedApprovedCount: number;
  invalidCount: number;
  actions: Array<{ contentCode: string; action: string; reason: string }>;
}

export function SociviContentMasterSyncPanel({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [rawJson, setRawJson] = useState(
    JSON.stringify(
      [{ contentCode: "CJ001", title: "Sample Roast Origin Story" }, { contentCode: "CJ999", title: "New Draft Post" }],
      null,
      2,
    ),
  );
  const [result, setResult] = useState<SyncPreviewResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const runPreview = async () => {
    setErr(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      setErr(lang === "vi" ? "JSON không hợp lệ." : "Invalid JSON payload.");
      return;
    }
    if (!Array.isArray(parsed)) {
      setErr(lang === "vi" ? "Vui lòng nhập mảng JSON các bản ghi." : "Please provide a JSON array of records.");
      return;
    }
    setRunning(true);
    try {
      const res = await fetch("/api/socivi/v27/content-master/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
        body: JSON.stringify({ rows: parsed }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setResult((await res.json()) as SyncPreviewResult);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Preview failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <SociviCard>
      <SociviSectionHeader
        kicker="MP77"
        title={lang === "vi" ? "Xem trước Đồng bộ Content Master (Dry-Run)" : "Content Master Sync Preview (Dry-Run)"}
        description={
          lang === "vi"
            ? "15 trường chuẩn hóa · Bảo vệ tuyệt đối bài đã duyệt (PROTECTED_APPROVED), không ghi đè ngầm"
            : "15 canonical fields · Approved content is strictly protected from silent overwrites"
        }
        actions={
          <SociviButton variant="primary" size="sm" onClick={() => void runPreview()} disabled={running}>
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>{lang === "vi" ? "Chạy xem trước" : "Preview Sync"}</span>
          </SociviButton>
        }
      />

      <div className="mt-4 space-y-3">
        <textarea
          rows={5}
          aria-label="Content Master JSON rows"
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          className="socivi-input w-full rounded-md p-3 font-mono text-xs"
        />
        {err && <SociviErrorState message={err} />}
        {result && (
          <div className="space-y-2 rounded-md border border-[var(--socivi-border)] p-3 text-xs">
            <div className="flex flex-wrap gap-4 font-mono tabular-nums text-[var(--socivi-text)]">
              <span>CREATE: <strong>{result.newCount}</strong></span>
              <span>UPDATE: <strong>{result.updateCandidateCount}</strong></span>
              <span>PROTECTED_APPROVED: <strong>{result.protectedApprovedCount}</strong></span>
              <span>INVALID: <strong>{result.invalidCount}</strong></span>
            </div>
            <ul className="divide-y divide-[var(--socivi-border)]">
              {result.actions.map((a, idx) => (
                <li key={`${a.contentCode}-${idx}`} className="flex flex-wrap justify-between gap-2 py-1.5 text-[11px]">
                  <span className="font-mono font-semibold text-[var(--socivi-text)]">{a.contentCode} → {a.action}</span>
                  <span className="text-[var(--socivi-text-muted)]">{a.reason}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </SociviCard>
  );
}

// ─── MP81: AI Content Factory (Draft-Only) ──────────────────────────────────
interface FactoryDraft {
  status: string;
  externalAiCalled: boolean;
  providerConfigured: boolean;
  providerMode: string;
  brandName: string;
  captionVi: string;
  captionEn: string;
  suggestedHashtags: string[];
  imagePrompt: string;
  videoScriptOutline: string[];
  disclosure: string;
}

export function SociviAiContentFactoryPanel({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [topic, setTopic] = useState("Hành trình rang cà phê đặc sản buổi sáng");
  const [draft, setDraft] = useState<FactoryDraft | null>(null);
  const [running, setRunning] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const generate = async () => {
    setRunning(true);
    setErr(null);
    try {
      const res = await fetch("/api/socivi/v27/ai-factory/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
        body: JSON.stringify({ topic }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setDraft((await res.json()) as FactoryDraft);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to build draft");
    } finally {
      setRunning(false);
    }
  };

  return (
    <SociviCard>
      <SociviSectionHeader
        kicker="MP81"
        title={lang === "vi" ? "Xưởng Nội dung AI (Bản nháp có kiểm duyệt)" : "AI Content Factory (Draft-Only)"}
        description={
          lang === "vi"
            ? "Soạn nhanh caption VI/EN, hashtag, prompt ảnh & kịch bản video theo Brand DNA · Bắt buộc duyệt trước khi đăng"
            : "Generates bilingual captions, hashtags, visual prompts, and video script outlines from Brand DNA · Always draft-only"
        }
      />

      <div className="mt-4 flex flex-wrap gap-2">
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder={lang === "vi" ? "Nhập chủ đề nội dung..." : "Enter content topic..."}
          className="socivi-input min-w-[240px] flex-1 rounded-md px-3 py-2 text-xs"
        />
        <SociviButton variant="accent" size="sm" onClick={() => void generate()} disabled={running || !topic.trim()}>
          <Sparkles className="h-3.5 w-3.5" />
          <span>{lang === "vi" ? "Tạo bản nháp" : "Generate Draft"}</span>
        </SociviButton>
      </div>

      {err && <div className="mt-3"><SociviErrorState message={err} /></div>}

      {draft && (
        <div className="mt-4 space-y-3 rounded-md border border-[var(--socivi-border)] p-4 text-xs">
          <div className="flex flex-wrap justify-between gap-2 font-mono text-[11px] text-[var(--socivi-text-muted)]">
            <span>mode: {draft.providerMode}</span>
            <span>externalAiCalled: {String(draft.externalAiCalled)}</span>
          </div>
          <div>
            <div className="font-semibold text-[var(--socivi-text)]">Caption (VI)</div>
            <p className="mt-0.5 text-[var(--socivi-text-muted)]">{draft.captionVi}</p>
          </div>
          <div>
            <div className="font-semibold text-[var(--socivi-text)]">Caption (EN)</div>
            <p className="mt-0.5 text-[var(--socivi-text-muted)]">{draft.captionEn}</p>
          </div>
          <div>
            <div className="font-semibold text-[var(--socivi-text)]">Image Prompt</div>
            <p className="mt-0.5 text-[var(--socivi-text-muted)]">{draft.imagePrompt}</p>
          </div>
          <div>
            <div className="font-semibold text-[var(--socivi-text)]">Video Script Outline</div>
            <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-[var(--socivi-text-muted)]">
              {draft.videoScriptOutline.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </div>
          <p className="border-t border-[var(--socivi-border)] pt-2 text-[11px] text-[var(--socivi-text-muted)]">
            {draft.disclosure}
          </p>
        </div>
      )}
    </SociviCard>
  );
}

// ─── MP82 / MP83: ROAR Coffee & 14-Brand NEXO Ecosystem Pilots ──────────────
interface PilotsPayload {
  roar: {
    workspaceId: string;
    isolatedUntilVerified: boolean;
    officialScheduleLoaded: boolean;
    requiredHashtags: string[];
    series: Array<{ code: string; name: string; cadence: string; format: string }>;
    contentCount: number;
  };
  nexoEcosystem: {
    workspaceId: string;
    totalBrands: number;
    brands: Array<{ pilotId: string; name: string; contentCodePrefix: string; domain: string; mode: string; connectionState: string }>;
    centralizedCampaigns: number;
    autoCreatedLiveAccounts: boolean;
  };
}

export function SociviPilotsV27Panel({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [data, setData] = useState<PilotsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setErr(null);
    const controller = new AbortController();
    fetch("/api/socivi/v27/pilots", {
      headers: { "x-workspace-id": workspaceId },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: PilotsPayload) => setData(json))
      .catch((e) => {
        if (e?.name !== "AbortError") setErr(String(e?.message || "Failed to load pilots"));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [workspaceId]);

  useEffect(() => load(), [load]);

  return (
    <SociviCard>
      <SociviSectionHeader
        kicker="MP82 · MP83"
        title={lang === "vi" ? "Thí điểm ROAR Coffee & Hệ sinh thái 14 Thương hiệu NEXO" : "ROAR Coffee & 14-Brand NEXO Ecosystem Pilots"}
        description={
          lang === "vi"
            ? "Cô lập an toàn · Tần suất có thể cấu hình · Không tự động tạo tài khoản live"
            : "Safely isolated · Configurable posting cadence · Zero auto-created live accounts"
        }
      />

      {err && <div className="mt-3"><SociviErrorState message={err} onRetry={load} /></div>}
      {loading && !data && <div className="mt-3"><SociviSkeleton rows={4} /></div>}

      {data && (
        <div className="mt-4 space-y-5">
          <div>
            <h3 className="mb-2 text-xs font-semibold text-[var(--socivi-text)]">
              ROAR Coffee (`{data.roar.workspaceId}` · {data.roar.series.length} series · {data.roar.contentCount} items)
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {data.roar.series.map((s) => (
                <div key={s.code} className="rounded-md border border-[var(--socivi-border)] p-3 text-xs">
                  <div className="font-mono font-semibold text-[#6366F1]">{s.code}</div>
                  <div className="mt-0.5 font-medium text-[var(--socivi-text)]">{s.name}</div>
                  <div className="mt-1 text-[11px] text-[var(--socivi-text-muted)]">{s.format} · {s.cadence}</div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold text-[var(--socivi-text)]">
              NEXO Ecosystem ({data.nexoEcosystem.totalBrands} brands · autoCreatedLiveAccounts={String(data.nexoEcosystem.autoCreatedLiveAccounts)})
            </h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {data.nexoEcosystem.brands.map((b) => (
                <div key={b.pilotId} className="rounded-md border border-[var(--socivi-border)] p-2.5 text-xs">
                  <div className="truncate font-medium text-[var(--socivi-text)]">{b.name}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-[var(--socivi-text-muted)]">{b.contentCodePrefix} · {b.mode}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </SociviCard>
  );
}
