/**
 * SOCIVI V2 (/v2) — MP163 Complete Command Home Dashboard.
 * Reads exclusively from real shared workspace records and real backend APIs:
 * - /api/socivi/v211/go-live-center
 * - /api/automation/jobs
 * - /api/socivi/v210/calendar/conflicts
 * Zero fabricated KPIs or fake green status indicators.
 */
import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckSquare,
  Plus,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type { SocialPlatform } from "../../types/app";
import type { SociviV2SharedProps } from "../types";
import {
  V2Banner,
  V2Card,
  V2EmptyState,
  V2LoadingSkeleton,
  V2PageHeader,
  V2StatCard,
  V2StatusText,
  v2BtnPrimary,
  v2BtnSecondary,
} from "../components/V2Primitives";
import {
  PLATFORM_OPTIONS,
  detectScheduleConflicts,
  statusLabelViEn,
} from "../utils/v2Helpers";
import { V2CustomerZeroHub } from "../components/V2CustomerZeroHub";

interface GoLiveSummary {
  version: string;
  verifiedCount: number;
  configRequiredCount: number;
  failedCount: number;
}

interface FailedJobSummary {
  id: string;
  title?: string;
  platform?: string;
  status: string;
  error?: string;
  lastError?: string;
  scheduledAt?: string;
}

interface ApiConflictSummary {
  count: number;
}

export const V2CommandHome: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const {
    lang,
    posts,
    fanpages,
    contacts,
    scenarios,
    workspaceNamespace,
    onNavigateV2,
    onUpdatePostStatus,
  } = ctx;

  const [platformFilter, setPlatformFilter] = useState<"all" | SocialPlatform>("all");
  const [channelFilter, setChannelFilter] = useState<string>("all");
  const [goLive, setGoLive] = useState<GoLiveSummary | null>(null);
  const [failedJobs, setFailedJobs] = useState<FailedJobSummary[]>([]);
  const [apiConflictCount, setApiConflictCount] = useState<number | null>(null);
  const [loadingOps, setLoadingOps] = useState(true);
  const [opsError, setOpsError] = useState<string | null>(null);

  const loadDiagnostics = async () => {
    setLoadingOps(true);
    setOpsError(null);
    const wsHeader = { "x-workspace-id": workspaceNamespace || "roar-coffee-pilot" };
    try {
      const [glRes, jobsRes, confRes] = await Promise.allSettled([
        fetch("/api/socivi/v211/go-live-center", { headers: wsHeader }),
        fetch("/api/automation/jobs", { headers: wsHeader }),
        fetch("/api/socivi/v210/calendar/conflicts", { headers: wsHeader }),
      ]);

      const errors: string[] = [];

      if (glRes.status === "fulfilled" && glRes.value.ok) {
        const data = (await glRes.value.json()) as {
          version: string;
          checks: Array<{ status: string }>;
        };
        setGoLive({
          version: data.version,
          verifiedCount: data.checks.filter((c) => c.status === "VERIFIED_LIVE").length,
          configRequiredCount: data.checks.filter(
            (c) =>
              c.status === "NOT_CONFIGURED" ||
              c.status === "CONFIGURED_NOT_VERIFIED" ||
              c.status === "PERMISSION_REQUIRED",
          ).length,
          failedCount: data.checks.filter((c) => c.status === "FAILED").length,
        });
      } else {
        errors.push("go-live-center");
      }

      if (jobsRes.status === "fulfilled" && jobsRes.value.ok) {
        const data = (await jobsRes.value.json()) as { jobs?: FailedJobSummary[] } | FailedJobSummary[];
        const list = Array.isArray(data) ? data : data.jobs ?? [];
        setFailedJobs(
          list.filter((j) =>
            ["failed", "dead_letter", "error"].includes(String(j.status || "").toLowerCase()),
          ),
        );
      } else {
        errors.push("automation/jobs");
      }

      if (confRes.status === "fulfilled" && confRes.value.ok) {
        const data = (await confRes.value.json()) as ApiConflictSummary & { conflicts?: unknown[] };
        setApiConflictCount(
          typeof data.count === "number"
            ? data.count
            : Array.isArray(data.conflicts)
              ? data.conflicts.length
              : 0,
        );
      }

      if (errors.length > 0) {
        setOpsError(
          lang === "vi"
            ? `Một số chỉ số vận hành chưa truy cập được: ${errors.join(", ")}.`
            : `Some live diagnostics were unavailable: ${errors.join(", ")}.`,
        );
      }
    } catch (err) {
      setOpsError(err instanceof Error ? err.message : "Failed to load diagnostics.");
    } finally {
      setLoadingOps(false);
    }
  };

  useEffect(() => {
    void loadDiagnostics();
  }, [workspaceNamespace]);

  const channelNames = useMemo(
    () => Array.from(new Set([...fanpages.map((f) => f.name), ...posts.map((p) => p.targetPage)])).filter(Boolean),
    [fanpages, posts],
  );

  const filteredPosts = useMemo(
    () =>
      posts.filter((p) => {
        if (platformFilter !== "all" && p.platform !== platformFilter) return false;
        if (channelFilter !== "all" && p.targetPage !== channelFilter) return false;
        return true;
      }),
    [posts, platformFilter, channelFilter],
  );

  const draftCount = filteredPosts.filter((p) => p.status === "draft").length;
  const pendingApprovalCount = filteredPosts.filter((p) => p.status === "pending_approval").length;
  const scheduledCount = filteredPosts.filter((p) => p.status === "scheduled").length;
  const publishedCount = filteredPosts.filter((p) => p.status === "published").length;
  const activePages = fanpages.filter((f) => f.status === "active").length;
  const activeScenarios = scenarios.filter((s) => s.enabled).length;

  const localConflicts = useMemo(() => detectScheduleConflicts(filteredPosts), [filteredPosts]);
  const totalConflicts = Math.max(localConflicts.length, apiConflictCount ?? 0);

  const upcomingTasks = useMemo(
    () =>
      filteredPosts
        .filter((p) => p.status === "pending_approval" || p.status === "scheduled" || p.status === "draft")
        .sort((a, b) => (a.scheduledAt || "9999").localeCompare(b.scheduledAt || "9999"))
        .slice(0, 8),
    [filteredPosts],
  );

  return (
    <div className="space-y-6">
      <V2PageHeader
        meta={`${workspaceNamespace || "default"} · ${activePages}/${fanpages.length} ${lang === "vi" ? "kênh hoạt động" : "active channels"}`}
        title={lang === "vi" ? "Tổng quan vận hành Social" : "Social Operations Home"}
        subtitle={
          lang === "vi"
            ? "Dữ liệu thời gian thực dùng chung với Classic Workspace: bài viết, lịch đăng, hàng đợi và trạng thái nhà cung cấp."
            : "Real-time shared workspace metrics across posts, calendar, publishing queue, and live provider health."
        }
        actions={
          <>
            <button type="button" onClick={() => void loadDiagnostics()} className={v2BtnSecondary} disabled={loadingOps}>
              <RefreshCw className={`h-3.5 w-3.5 ${loadingOps ? "animate-spin" : ""}`} />
              {lang === "vi" ? "Làm mới" : "Refresh"}
            </button>
            <button type="button" onClick={() => onNavigateV2("calendar")} className={v2BtnSecondary}>
              <CalendarDays className="h-3.5 w-3.5" />
              {lang === "vi" ? "Mở lịch" : "Planner"}
            </button>
            <button type="button" onClick={() => onNavigateV2("composer")} className={v2BtnPrimary}>
              <Plus className="h-3.5 w-3.5" />
              {lang === "vi" ? "Soạn bài mới" : "Compose post"}
            </button>
          </>
        }
      />

      <V2CustomerZeroHub ctx={ctx} />

      {/* Brand & Platform Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label={lang === "vi" ? "Lọc theo nền tảng" : "Filter by platform"}
          value={platformFilter}
          onChange={(e) => setPlatformFilter(e.target.value as "all" | SocialPlatform)}
          className="v2-input rounded-lg px-3 py-2 text-xs"
        >
          <option value="all">{lang === "vi" ? "Tất cả nền tảng" : "All platforms"}</option>
          {PLATFORM_OPTIONS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select
          aria-label={lang === "vi" ? "Lọc theo kênh / thương hiệu" : "Filter by channel"}
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className="v2-input rounded-lg px-3 py-2 text-xs"
        >
          <option value="all">{lang === "vi" ? "Tất cả kênh / trang" : "All brands & channels"}</option>
          {channelNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        {(platformFilter !== "all" || channelFilter !== "all") && (
          <button
            type="button"
            onClick={() => {
              setPlatformFilter("all");
              setChannelFilter("all");
            }}
            className="text-xs font-medium text-[#6366F1] hover:underline"
          >
            {lang === "vi" ? "Xóa bộ lọc" : "Clear filters"}
          </button>
        )}
      </div>

      {opsError && <V2Banner tone="warning" message={opsError} />}

      {/* Alerts Row (Publishing Failures + Calendar Conflicts) */}
      {(failedJobs.length > 0 || totalConflicts > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {failedJobs.length > 0 && (
            <V2Banner
              tone="error"
              title={
                lang === "vi"
                  ? `${failedJobs.length} tác vụ xuất bản bị lỗi`
                  : `${failedJobs.length} publishing job(s) failed`
              }
              message={
                failedJobs[0]?.lastError ||
                failedJobs[0]?.error ||
                (lang === "vi" ? "Kiểm tra hàng đợi để xem mã lỗi nhà cung cấp." : "Inspect the queue for provider error details.")
              }
              action={
                <button type="button" onClick={() => onNavigateV2("queue")} className={v2BtnSecondary}>
                  {lang === "vi" ? "Mở hàng đợi" : "Open queue"}
                </button>
              }
            />
          )}
          {totalConflicts > 0 && (
            <V2Banner
              tone="warning"
              title={
                lang === "vi"
                  ? `Phát hiện ${totalConflicts} xung đột lịch đăng`
                  : `${totalConflicts} schedule conflict(s) detected`
              }
              message={
                localConflicts[0]
                  ? `${localConflicts[0].targetPage} · ${localConflicts[0].day} ${localConflicts[0].hourSlot} (${localConflicts[0].posts.length} ${lang === "vi" ? "bài trùng khung giờ" : "overlapping posts"})`
                  : lang === "vi"
                    ? "Mở lịch nội dung để dời khung giờ trùng lặp."
                    : "Open Planner to stagger overlapping time slots."
              }
              action={
                <button type="button" onClick={() => onNavigateV2("calendar")} className={v2BtnSecondary}>
                  {lang === "vi" ? "Xử lý trên lịch" : "Resolve in Planner"}
                </button>
              }
            />
          )}
        </div>
      )}

      {/* Real Workspace Metrics Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <V2StatCard
          label={lang === "vi" ? "Đã lên lịch" : "Scheduled"}
          value={scheduledCount}
          detail={lang === "vi" ? `${draftCount} bản nháp đang lưu` : `${draftCount} drafts in hub`}
          tone="accent"
          onClick={() => onNavigateV2("queue")}
        />
        <V2StatCard
          label={lang === "vi" ? "Chờ kiểm duyệt" : "Pending approval"}
          value={pendingApprovalCount}
          detail={lang === "vi" ? "Cần xác nhận trước đăng" : "Requires review before publish"}
          tone={pendingApprovalCount > 0 ? "warning" : "default"}
          onClick={() => onNavigateV2("content")}
        />
        <V2StatCard
          label={lang === "vi" ? "Đã xuất bản" : "Published"}
          value={publishedCount}
          detail={
            lang === "vi"
              ? `${activePages}/${fanpages.length} kênh đang bật`
              : `${activePages}/${fanpages.length} active channels`
          }
          tone="teal"
          onClick={() => onNavigateV2("analytics")}
        />
        <V2StatCard
          label={lang === "vi" ? "Leads & Tự động hóa" : "Leads & automation"}
          value={contacts.length}
          detail={lang === "vi" ? `${activeScenarios} luồng tự động bật` : `${activeScenarios} active workflows`}
          onClick={() => onNavigateV2("inbox")}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Upcoming Tasks & Approvals */}
        <V2Card padding="none" className="lg:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between border-b v2-hairline px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[var(--v2-ink)]">
              {lang === "vi" ? "Tác vụ sắp tới & chờ duyệt" : "Upcoming tasks & approvals"}
            </h2>
            <button
              type="button"
              onClick={() => onNavigateV2("content")}
              className="text-xs font-medium text-[#6366F1] hover:underline whitespace-nowrap"
            >
              {lang === "vi" ? "Mở Kho nội dung" : "Open Content Hub"}
            </button>
          </div>
          {upcomingTasks.length === 0 ? (
            <V2EmptyState
              icon={<CheckSquare className="h-6 w-6" />}
              title={lang === "vi" ? "Không có bài viết nào đang chờ" : "No upcoming tasks yet"}
              description={
                lang === "vi"
                  ? "Tạo bài viết mới hoặc đổi bộ lọc để xem lịch nội dung của bạn."
                  : "Compose a post or clear filters to populate your upcoming publishing schedule."
              }
              action={
                <button type="button" onClick={() => onNavigateV2("composer")} className={v2BtnPrimary}>
                  <Plus className="h-3.5 w-3.5" />
                  {lang === "vi" ? "Tạo bài đầu tiên" : "Create first post"}
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b v2-hairline text-[11px] font-medium text-[var(--v2-ink-subtle)]">
                    <th className="px-5 py-2.5">{lang === "vi" ? "Tiêu đề" : "Title"}</th>
                    <th className="px-3 py-2.5">{lang === "vi" ? "Kênh" : "Channel"}</th>
                    <th className="px-3 py-2.5">{lang === "vi" ? "Trạng thái" : "Status"}</th>
                    <th className="px-3 py-2.5 text-right">{lang === "vi" ? "Lịch" : "Scheduled"}</th>
                    <th className="px-5 py-2.5 text-right">{lang === "vi" ? "Thao tác" : "Action"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y v2-hairline">
                  {upcomingTasks.map((post) => {
                    const st = statusLabelViEn(post.status, lang);
                    return (
                      <tr key={post.id} className="hover:bg-[var(--v2-surface-subtle)] transition-colors">
                        <td className="px-5 py-2.5 font-medium text-[var(--v2-ink)]">
                          <div className="max-w-[230px] truncate">{post.title}</div>
                        </td>
                        <td className="px-3 py-2.5 text-[var(--v2-ink-muted)] whitespace-nowrap">
                          {post.platform} · {post.targetPage}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <V2StatusText label={st.label} tone={st.tone} />
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[11px] text-[var(--v2-ink-subtle)] tabular-nums whitespace-nowrap">
                          {post.scheduledAt || "—"}
                        </td>
                        <td className="px-5 py-2.5 text-right whitespace-nowrap">
                          {post.status === "pending_approval" || post.status === "draft" ? (
                            <button
                              type="button"
                              onClick={() => onUpdatePostStatus(post.id, "scheduled")}
                              className="text-[11px] font-semibold text-[#6366F1] hover:underline"
                            >
                              {lang === "vi" ? "Duyệt lịch" : "Approve"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onNavigateV2("calendar")}
                              className="text-[11px] font-medium text-[var(--v2-ink-muted)] hover:text-[var(--v2-ink)]"
                            >
                              {lang === "vi" ? "Xem lịch" : "View"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </V2Card>

        {/* Honest Operational Readiness Card */}
        <V2Card className="flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--v2-ink)]">
              <ShieldCheck className="h-4 w-4 text-[var(--v2-teal)]" />
              <span>{lang === "vi" ? "Sức khỏe vận hành thực" : "Operational readiness"}</span>
            </div>

            {loadingOps ? (
              <V2LoadingSkeleton rows={3} />
            ) : goLive ? (
              <dl className="divide-y v2-hairline text-xs">
                <div className="flex items-center justify-between py-2">
                  <dt className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Phiên bản" : "Release"}</dt>
                  <dd className="font-mono font-medium text-[var(--v2-ink)] tabular-nums">{goLive.version}</dd>
                </div>
                <div className="flex items-center justify-between py-2">
                  <dt className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Đã xác minh live" : "Verified live"}</dt>
                  <dd className="font-mono font-semibold text-[var(--v2-teal)] tabular-nums">
                    {goLive.verifiedCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2">
                  <dt className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Cần cấu hình / quyền" : "Needs config / perms"}</dt>
                  <dd className="font-mono font-semibold text-[var(--v2-warning)] tabular-nums">
                    {goLive.configRequiredCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2">
                  <dt className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Tác vụ lỗi" : "Failed jobs"}</dt>
                  <dd
                    className={`font-mono font-semibold tabular-nums ${
                      failedJobs.length > 0 ? "text-[var(--v2-danger)]" : "text-[var(--v2-ink)]"
                    }`}
                  >
                    {failedJobs.length}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2">
                  <dt className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Xung đột lịch" : "Schedule conflicts"}</dt>
                  <dd
                    className={`font-mono font-semibold tabular-nums ${
                      totalConflicts > 0 ? "text-[var(--v2-warning)]" : "text-[var(--v2-ink)]"
                    }`}
                  >
                    {totalConflicts}
                  </dd>
                </div>
              </dl>
            ) : (
              <div className="flex items-center gap-2 text-xs text-[var(--v2-warning)]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  {lang === "vi"
                    ? "Không tải được báo cáo Go-Live Center."
                    : "Unable to load Go-Live Center snapshot."}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2 border-t v2-hairline pt-4">
            <button
              type="button"
              onClick={() => onNavigateV2("settings")}
              className="flex w-full items-center justify-between rounded-lg border border-[var(--v2-border-strong)] px-3 py-2 text-xs font-medium text-[var(--v2-ink)] hover:bg-[var(--v2-surface-subtle)]"
            >
              <span>{lang === "vi" ? "Mở Go-Live Center" : "Open Go-Live Center"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateV2("connections")}
              className="flex w-full items-center justify-between rounded-lg border border-[var(--v2-border)] px-3 py-2 text-xs font-medium text-[var(--v2-ink-muted)] hover:bg-[var(--v2-surface-subtle)] hover:text-[var(--v2-ink)]"
            >
              <span>{lang === "vi" ? "Kiểm tra kết nối kênh" : "Manage channel connections"}</span>
              <span className="font-mono tabular-nums">{fanpages.length}</span>
            </button>
          </div>
        </V2Card>
      </div>
    </div>
  );
};
