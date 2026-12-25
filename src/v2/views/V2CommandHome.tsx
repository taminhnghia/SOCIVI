/**
 * SOCIVI V2 (/v2) — Redesigned Command Home (MP141–MP145).
 * Reads exclusively from the shared real workspace state (posts, fanpages,
 * contacts, scenarios) and real Go-Live Center diagnostics. Zero fabricated KPIs.
 */
import React, { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, CheckSquare, Plus, ShieldCheck } from "lucide-react";
import type { SociviV2SharedProps } from "../types";

interface GoLiveSummary {
  version: string;
  verifiedCount: number;
  configRequiredCount: number;
  failedCount: number;
}

export const V2CommandHome: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, posts, fanpages, contacts, scenarios, workspaceNamespace, onNavigateV2 } = ctx;
  const [goLive, setGoLive] = useState<GoLiveSummary | null>(null);
  const [goLiveError, setGoLiveError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/socivi/v211/go-live-center", {
      headers: { "x-workspace-id": workspaceNamespace || "roar-coffee-pilot" },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: { version: string; checks: Array<{ status: string }> }) => {
        if (!active) return;
        setGoLive({
          version: data.version,
          verifiedCount: data.checks.filter((c) => c.status === "VERIFIED_LIVE").length,
          configRequiredCount: data.checks.filter(
            (c) => c.status === "NOT_CONFIGURED" || c.status === "CONFIGURED_NOT_VERIFIED" || c.status === "PERMISSION_REQUIRED",
          ).length,
          failedCount: data.checks.filter((c) => c.status === "FAILED").length,
        });
        setGoLiveError(null);
      })
      .catch((err) => {
        if (!active) return;
        setGoLiveError(err instanceof Error ? err.message : "Unavailable");
      });
    return () => {
      active = false;
    };
  }, [workspaceNamespace]);

  const draftCount = posts.filter((p) => p.status === "draft").length;
  const pendingApprovalCount = posts.filter((p) => p.status === "pending_approval").length;
  const scheduledCount = posts.filter((p) => p.status === "scheduled").length;
  const publishedCount = posts.filter((p) => p.status === "published").length;
  const activePages = fanpages.filter((f) => f.status === "active").length;
  const activeScenarios = scenarios.filter((s) => s.enabled).length;
  const upcomingPosts = posts
    .filter((p) => p.status === "scheduled" || p.status === "pending_approval")
    .slice(0, 6);

  const metrics = [
    {
      label: lang === "vi" ? "Đã lên lịch" : "Scheduled",
      value: scheduledCount,
      sub: lang === "vi" ? `${draftCount} bản nháp` : `${draftCount} drafts`,
      target: "queue" as const,
    },
    {
      label: lang === "vi" ? "Chờ kiểm duyệt" : "Pending approval",
      value: pendingApprovalCount,
      sub: lang === "vi" ? "Cần xác nhận trước đăng" : "Requires review before publish",
      target: "content" as const,
    },
    {
      label: lang === "vi" ? "Đã xuất bản" : "Published",
      value: publishedCount,
      sub: lang === "vi" ? `${activePages}/${fanpages.length} kênh đang bật` : `${activePages}/${fanpages.length} active channels`,
      target: "analytics" as const,
    },
    {
      label: lang === "vi" ? "Khách hàng / Leads" : "Contacts & leads",
      value: contacts.length,
      sub: lang === "vi" ? `${activeScenarios} luồng tự động bật` : `${activeScenarios} active flows`,
      target: "inbox" as const,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--v2-ink)]">
            {lang === "vi" ? "Không gian làm việc Social" : "Social Workspace Home"}
          </h1>
          <p className="text-sm text-[var(--v2-ink-muted)]">
            {lang === "vi"
              ? "Cùng chung dữ liệu, phiên đăng nhập và hàng đợi xuất bản với Classic Workspace."
              : "Sharing live workspace records, authentication, and publishing queues with Classic Workspace."}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigateV2("calendar")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--v2-border-strong)] bg-[var(--v2-surface)] px-3.5 py-2 text-xs font-medium text-[var(--v2-ink)] hover:bg-[var(--v2-surface-subtle)] whitespace-nowrap shrink-0 transition-colors"
          >
            <CalendarDays className="h-3.5 w-3.5" />
            {lang === "vi" ? "Mở lịch" : "Open calendar"}
          </button>
          <button
            type="button"
            onClick={() => onNavigateV2("composer")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            {lang === "vi" ? "Soạn bài mới" : "Compose post"}
          </button>
        </div>
      </div>

      {/* Real Workspace Metrics Row (tabular-nums, single elevation) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => (
          <button
            key={m.label}
            type="button"
            onClick={() => onNavigateV2(m.target)}
            className="v2-surface group rounded-lg p-5 text-left transition-colors hover:border-[#6366F1]/50"
          >
            <div className="text-xs font-medium text-[var(--v2-ink-muted)]">{m.label}</div>
            <div className="mt-2 font-mono text-3xl font-semibold tracking-tight text-[var(--v2-ink)] tabular-nums">
              {m.value}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-[var(--v2-ink-subtle)]">
              <span>{m.sub}</span>
              <ArrowRight className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Upcoming Queue Preview */}
        <section className="v2-surface rounded-lg lg:col-span-2">
          <div className="flex items-center justify-between border-b v2-hairline px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[var(--v2-ink)]">
              {lang === "vi" ? "Nội dung sắp xuất bản & chờ duyệt" : "Upcoming & awaiting approval"}
            </h2>
            <button
              type="button"
              onClick={() => onNavigateV2("queue")}
              className="text-xs font-medium text-[#6366F1] hover:underline whitespace-nowrap shrink-0"
            >
              {lang === "vi" ? "Xem toàn bộ hàng đợi" : "View queue"}
            </button>
          </div>
          {upcomingPosts.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-[var(--v2-ink-muted)]">
                {lang === "vi"
                  ? "Chưa có bài viết nào trong hàng đợi."
                  : "No posts scheduled or awaiting approval yet."}
              </p>
              <button
                type="button"
                onClick={() => onNavigateV2("composer")}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5]"
              >
                <Plus className="h-3.5 w-3.5" />
                {lang === "vi" ? "Tạo bài đầu tiên" : "Create first post"}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b v2-hairline text-[11px] font-medium text-[var(--v2-ink-subtle)]">
                    <th className="px-5 py-2.5">{lang === "vi" ? "Tiêu đề" : "Title"}</th>
                    <th className="px-3 py-2.5">{lang === "vi" ? "Kênh" : "Channel"}</th>
                    <th className="px-3 py-2.5">{lang === "vi" ? "Trạng thái" : "Status"}</th>
                    <th className="px-5 py-2.5 text-right">{lang === "vi" ? "Lịch" : "Scheduled"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y v2-hairline">
                  {upcomingPosts.map((post) => (
                    <tr
                      key={post.id}
                      onClick={() => onNavigateV2("content")}
                      className="cursor-pointer transition-colors hover:bg-[var(--v2-surface-subtle)]"
                    >
                      <td className="px-5 py-2.5 font-medium text-[var(--v2-ink)]">
                        <div className="max-w-[260px] truncate">{post.title}</div>
                      </td>
                      <td className="px-3 py-2.5 text-[var(--v2-ink-muted)]">
                        {post.platform} · {post.targetPage}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-[var(--v2-ink-muted)]">
                        {post.status === "pending_approval"
                          ? lang === "vi"
                            ? "Chờ duyệt"
                            : "Pending"
                          : lang === "vi"
                            ? "Đã lên lịch"
                            : "Scheduled"}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono text-[11px] text-[var(--v2-ink-subtle)] tabular-nums">
                        {post.scheduledAt || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Honest Operational Status & Quick Workflow */}
        <section className="v2-surface flex flex-col justify-between rounded-lg p-5 space-y-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--v2-ink)]">
              <ShieldCheck className="h-4 w-4 text-[#0F766E] dark:text-[#2DD4BF]" />
              <span>{lang === "vi" ? "Trạng thái vận hành thực" : "Live operational status"}</span>
            </div>

            {goLive ? (
              <dl className="divide-y v2-hairline text-xs">
                <div className="flex items-center justify-between py-2">
                  <dt className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Phiên bản backend" : "Release version"}</dt>
                  <dd className="font-mono font-medium text-[var(--v2-ink)] tabular-nums">{goLive.version}</dd>
                </div>
                <div className="flex items-center justify-between py-2">
                  <dt className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Đã xác minh live" : "Verified live"}</dt>
                  <dd className="font-mono font-semibold text-teal-700 dark:text-[#2DD4BF] tabular-nums">{goLive.verifiedCount}</dd>
                </div>
                <div className="flex items-center justify-between py-2">
                  <dt className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Cần cấu hình / quyền" : "Needs config / perms"}</dt>
                  <dd className="font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">{goLive.configRequiredCount}</dd>
                </div>
                <div className="flex items-center justify-between py-2">
                  <dt className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Lỗi hiện tại" : "Failed checks"}</dt>
                  <dd className="font-mono font-semibold text-[var(--v2-ink)] tabular-nums">{goLive.failedCount}</dd>
                </div>
              </dl>
            ) : goLiveError ? (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                {lang === "vi"
                  ? `Không tải được trạng thái Go-Live (${goLiveError}).`
                  : `Unable to load Go-Live summary (${goLiveError}).`}
              </p>
            ) : (
              <p className="text-xs text-[var(--v2-ink-subtle)]">
                {lang === "vi" ? "Đang kiểm tra Go-Live Center..." : "Checking Go-Live Center..."}
              </p>
            )}
          </div>

          <div className="space-y-2 border-t v2-hairline pt-4">
            <button
              type="button"
              onClick={() => onNavigateV2("settings")}
              className="w-full inline-flex items-center justify-between rounded-lg border border-[var(--v2-border-strong)] px-3 py-2 text-xs font-medium text-[var(--v2-ink)] hover:bg-[var(--v2-surface-subtle)] transition-colors"
            >
              <span>{lang === "vi" ? "Mở Go-Live Center" : "Open Go-Live Center"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateV2("content")}
              className="w-full inline-flex items-center justify-between rounded-lg border border-[var(--v2-border)] px-3 py-2 text-xs font-medium text-[var(--v2-ink-muted)] hover:bg-[var(--v2-surface-subtle)] hover:text-[var(--v2-ink)] transition-colors"
            >
              <span className="inline-flex items-center gap-1.5">
                <CheckSquare className="h-3.5 w-3.5" />
                {lang === "vi" ? "Duyệt hàng đợi bài viết" : "Review approval queue"}
              </span>
              <span className="font-mono tabular-nums">{pendingApprovalCount}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
