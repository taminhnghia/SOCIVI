/**
 * SOCIVI V2 (/v2) — Core Content, Calendar, Fast Composer & Queue Views (MP146–MP153).
 * All reads and mutations execute directly against the shared App.tsx state and
 * backend persistence — zero duplicate publishing queues or databases.
 */
import React, { useMemo, useState } from "react";
import { CalendarDays, Check, Plus, Search, Trash2 } from "lucide-react";
import type { ScheduledPost, SocialPlatform } from "../../types/app";
import type { SociviV2SharedProps } from "../types";

const PLATFORM_OPTIONS: SocialPlatform[] = ["facebook", "instagram", "tiktok", "youtube", "threads", "group"];

const STATUS_LABELS: Record<ScheduledPost["status"], { vi: string; en: string; cls: string }> = {
  draft: { vi: "Nháp", en: "Draft", cls: "text-[var(--v2-ink-subtle)]" },
  pending_approval: { vi: "Chờ duyệt", en: "Pending approval", cls: "text-amber-700 dark:text-amber-400" },
  scheduled: { vi: "Đã lên lịch", en: "Scheduled", cls: "text-[#6366F1] dark:text-[#818CF8]" },
  published: { vi: "Đã xuất bản", en: "Published", cls: "text-teal-700 dark:text-[#2DD4BF]" },
};

export const V2ComposerView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, fanpages, onAddPost, onNavigateV2, onNotify } = ctx;
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [platform, setPlatform] = useState<SocialPlatform>("facebook");
  const [targetPage, setTargetPage] = useState(fanpages[0]?.name || "ROAR COFFEE Vietnam");
  const [contentType, setContentType] = useState<ScheduledPost["contentType"]>("post");
  const [scheduledAt, setScheduledAt] = useState(() => {
    const d = new Date(Date.now() + 3600_000);
    return d.toISOString().slice(0, 16);
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (status: ScheduledPost["status"]) => {
    if (!title.trim() && !content.trim()) {
      onNotify(lang === "vi" ? "Vui lòng nhập tiêu đề hoặc nội dung bài viết." : "Enter a title or caption first.");
      return;
    }
    setSaving(true);
    try {
      await onAddPost({
        title: title.trim() || content.trim().slice(0, 72),
        content: content.trim() || title.trim(),
        contentType,
        platform,
        targetPage: targetPage.trim() || fanpages[0]?.name || "ROAR COFFEE Vietnam",
        scheduledAt: scheduledAt.replace("T", " "),
        crossSharePages: [],
        status,
        estimatedReach: 0,
      });
      setTitle("");
      setContent("");
      onNavigateV2("queue");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--v2-ink)]">
          {lang === "vi" ? "Soạn bài nhanh" : "Fast Social Composer"}
        </h1>
        <p className="mt-1 text-sm text-[var(--v2-ink-muted)]">
          {lang === "vi"
            ? "Bài tạo ở đây ghi trực tiếp vào cùng hàng đợi với Classic Workspace."
            : "Posts created here save directly into the same shared queue used by Classic Workspace."}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="v2-surface rounded-lg p-5 space-y-4 lg:col-span-2">
          <div>
            <label className="block text-xs font-medium text-[var(--v2-ink-muted)] mb-1.5">
              {lang === "vi" ? "Tiêu đề bài viết" : "Post title"}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={lang === "vi" ? "Ví dụ: Giới thiệu mẻ rang mới tuần này" : "e.g. Introducing this week's roast"}
              className="v2-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[var(--v2-ink-muted)] mb-1.5">
                {lang === "vi" ? "Nền tảng" : "Platform"}
              </label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as SocialPlatform)}
                className="v2-input w-full rounded-lg px-3 py-2 text-sm"
              >
                {PLATFORM_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--v2-ink-muted)] mb-1.5">
                {lang === "vi" ? "Định dạng" : "Format"}
              </label>
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value as ScheduledPost["contentType"])}
                className="v2-input w-full rounded-lg px-3 py-2 text-sm"
              >
                <option value="post">{lang === "vi" ? "Bài đăng chuẩn" : "Standard post"}</option>
                <option value="image_series">{lang === "vi" ? "Chuỗi ảnh" : "Image series"}</option>
                <option value="short_video">{lang === "vi" ? "Video ngắn" : "Short video"}</option>
                <option value="group_post">{lang === "vi" ? "Bài nhóm" : "Group post"}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--v2-ink-muted)] mb-1.5">
                {lang === "vi" ? "Kênh đích" : "Target account"}
              </label>
              {fanpages.length > 0 ? (
                <select
                  value={targetPage}
                  onChange={(e) => setTargetPage(e.target.value)}
                  className="v2-input w-full rounded-lg px-3 py-2 text-sm"
                >
                  {fanpages.map((f) => (
                    <option key={f.id} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={targetPage}
                  onChange={(e) => setTargetPage(e.target.value)}
                  className="v2-input w-full rounded-lg px-3 py-2 text-sm"
                />
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--v2-ink-muted)] mb-1.5">
              {lang === "vi" ? "Nội dung (Caption)" : "Caption"}
            </label>
            <textarea
              rows={7}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={lang === "vi" ? "Viết nội dung bài đăng tại đây..." : "Write your post caption here..."}
              className="v2-input w-full rounded-lg px-3 py-2 text-sm leading-relaxed"
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--v2-ink-subtle)] font-mono tabular-nums">
              <span>{content.length} chars</span>
              <span>{content.trim() ? content.trim().split(/\s+/).length : 0} words</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--v2-ink-muted)] mb-1.5">
              {lang === "vi" ? "Thời gian dự kiến" : "Scheduled time"}
            </label>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="v2-input rounded-lg px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 border-t v2-hairline pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmit("draft")}
              className="rounded-lg border border-[var(--v2-border-strong)] px-4 py-2 text-xs font-medium text-[var(--v2-ink)] hover:bg-[var(--v2-surface-subtle)] disabled:opacity-50"
            >
              {lang === "vi" ? "Lưu nháp" : "Save draft"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmit("pending_approval")}
              className="rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-50"
            >
              {lang === "vi" ? "Gửi kiểm duyệt" : "Submit for approval"}
            </button>
          </div>
        </div>

        {/* Live Preview Column */}
        <aside className="v2-surface rounded-lg p-5 space-y-3 h-fit">
          <div className="text-xs font-semibold text-[var(--v2-ink-muted)]">
            {lang === "vi" ? "Xem trước bài đăng" : "Live preview"}
          </div>
          <div className="border-t v2-hairline pt-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--v2-ink)] truncate">{targetPage || "SOCIVI Page"}</span>
              <span className="text-[11px] font-mono text-[var(--v2-ink-subtle)]">{platform}</span>
            </div>
            <div className="text-[11px] font-mono text-[var(--v2-ink-subtle)] tabular-nums">
              {scheduledAt.replace("T", " ")} · {contentType}
            </div>
            <div className="text-sm font-semibold text-[var(--v2-ink)]">
              {title.trim() || (lang === "vi" ? "Tiêu đề sẽ hiển thị ở đây" : "Your title appears here")}
            </div>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--v2-ink-muted)]">
              {content.trim() || (lang === "vi" ? "Nội dung xem trước cập nhật theo thời gian thực." : "Preview updates live as you write.")}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};

export const V2ContentLibraryView: React.FC<{ ctx: SociviV2SharedProps; queueOnly?: boolean }> = ({
  ctx,
  queueOnly = false,
}) => {
  const { lang, posts, onUpdatePostStatus, onDeletePost, onNavigateV2 } = ctx;
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ScheduledPost["status"]>(queueOnly ? "scheduled" : "all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.targetPage.toLowerCase().includes(q) ||
        p.platform.toLowerCase().includes(q)
      );
    });
  }, [posts, query, statusFilter]);

  const filterTabs: Array<{ id: "all" | ScheduledPost["status"]; label: string }> = [
    { id: "all", label: lang === "vi" ? "Tất cả" : "All" },
    { id: "pending_approval", label: lang === "vi" ? "Chờ duyệt" : "Pending" },
    { id: "scheduled", label: lang === "vi" ? "Đã lên lịch" : "Scheduled" },
    { id: "draft", label: lang === "vi" ? "Nháp" : "Draft" },
    { id: "published", label: lang === "vi" ? "Đã đăng" : "Published" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--v2-ink)]">
            {queueOnly
              ? lang === "vi"
                ? "Hàng đợi xuất bản"
                : "Publishing Queue"
              : lang === "vi"
                ? "Kho nội dung"
                : "Content Library"}
          </h1>
          <p className="mt-1 text-sm text-[var(--v2-ink-muted)]">
            {lang === "vi"
              ? "Mọi thao tác duyệt, đổi trạng thái và xóa đồng bộ tức thời với Classic Workspace."
              : "Approvals, status updates, and deletions sync instantly with Classic Workspace."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateV2("composer")}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          {lang === "vi" ? "Soạn bài mới" : "Compose"}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border v2-hairline bg-[var(--v2-surface-subtle)] p-1">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === tab.id
                  ? "bg-[var(--v2-surface)] text-[var(--v2-ink)]"
                  : "text-[var(--v2-ink-muted)] hover:text-[var(--v2-ink)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--v2-ink-subtle)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === "vi" ? "Tìm tiêu đề, kênh..." : "Search title, channel..."}
            className="v2-input w-full rounded-lg py-1.5 pl-9 pr-3 text-xs"
          />
        </div>
      </div>

      <div className="v2-surface rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[var(--v2-ink-muted)]">
            {lang === "vi" ? "Không tìm thấy bài viết phù hợp." : "No matching posts found."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b v2-hairline text-[11px] font-medium text-[var(--v2-ink-subtle)]">
                  <th className="px-5 py-2.5">{lang === "vi" ? "Bài viết" : "Post"}</th>
                  <th className="px-3 py-2.5">{lang === "vi" ? "Nền tảng / Kênh" : "Platform / Channel"}</th>
                  <th className="px-3 py-2.5">{lang === "vi" ? "Trạng thái" : "Status"}</th>
                  <th className="px-3 py-2.5 text-right">{lang === "vi" ? "Lịch" : "Scheduled"}</th>
                  <th className="px-5 py-2.5 text-right">{lang === "vi" ? "Thao tác" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y v2-hairline">
                {filtered.map((post) => {
                  const st = STATUS_LABELS[post.status];
                  return (
                    <tr key={post.id} className="hover:bg-[var(--v2-surface-subtle)] transition-colors">
                      <td className="px-5 py-2.5">
                        <div className="max-w-[300px] truncate font-medium text-[var(--v2-ink)]">{post.title}</div>
                        <div className="max-w-[300px] truncate text-[11px] text-[var(--v2-ink-subtle)]">
                          {post.content}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-[var(--v2-ink-muted)]">
                        {post.platform} · {post.targetPage}
                      </td>
                      <td className={`px-3 py-2.5 font-mono text-[11px] font-medium ${st.cls}`}>
                        {lang === "vi" ? st.vi : st.en}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-[11px] text-[var(--v2-ink-subtle)] tabular-nums">
                        {post.scheduledAt || "—"}
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {(post.status === "draft" || post.status === "pending_approval") && (
                            <button
                              type="button"
                              onClick={() => onUpdatePostStatus(post.id, "scheduled")}
                              title={lang === "vi" ? "Duyệt & lên lịch" : "Approve & schedule"}
                              className="inline-flex items-center gap-1 rounded border border-[var(--v2-border-strong)] px-2 py-1 text-[11px] font-medium text-[var(--v2-ink)] hover:bg-[var(--v2-surface)]"
                            >
                              <Check className="h-3 w-3 text-[#0F766E] dark:text-[#2DD4BF]" />
                              {lang === "vi" ? "Duyệt" : "Approve"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeletePost(post.id)}
                            title={lang === "vi" ? "Xóa bài viết" : "Delete post"}
                            className="inline-flex items-center rounded border border-[var(--v2-border)] p-1 text-[var(--v2-ink-subtle)] hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const V2CalendarView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, posts, onNavigateV2, onReschedulePost } = ctx;

  const grouped = useMemo(() => {
    const map = new Map<string, ScheduledPost[]>();
    for (const post of posts) {
      const dayKey = (post.scheduledAt || "Unscheduled").split(" ")[0];
      const list = map.get(dayKey) ?? [];
      list.push(post);
      map.set(dayKey, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [posts]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--v2-ink)]">
            {lang === "vi" ? "Lịch nội dung" : "Content Calendar"}
          </h1>
          <p className="mt-1 text-sm text-[var(--v2-ink-muted)]">
            {lang === "vi"
              ? "Theo dõi lịch đăng theo ngày và dời lịch nhanh trực tiếp trên dữ liệu chung."
              : "Track scheduled posts by day and reschedule directly on the shared workspace queue."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateV2("composer")}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          {lang === "vi" ? "Thêm lịch đăng" : "Schedule post"}
        </button>
      </div>

      {grouped.length === 0 ? (
        <div className="v2-surface rounded-lg px-6 py-12 text-center">
          <CalendarDays className="mx-auto h-6 w-6 text-[var(--v2-ink-subtle)]" />
          <p className="mt-2 text-sm text-[var(--v2-ink-muted)]">
            {lang === "vi" ? "Chưa có bài viết nào được lên lịch." : "No scheduled entries yet."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([day, items]) => (
            <section key={day} className="v2-surface rounded-lg overflow-hidden">
              <div className="flex items-center justify-between border-b v2-hairline px-5 py-2.5 bg-[var(--v2-surface-subtle)]">
                <h2 className="font-mono text-xs font-semibold text-[var(--v2-ink)] tabular-nums">{day}</h2>
                <span className="font-mono text-[11px] text-[var(--v2-ink-subtle)] tabular-nums">
                  {items.length} {lang === "vi" ? "bài" : items.length === 1 ? "post" : "posts"}
                </span>
              </div>
              <div className="divide-y v2-hairline">
                {items.map((post) => (
                  <div
                    key={post.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-[var(--v2-ink)] truncate">{post.title}</div>
                      <div className="mt-0.5 text-[11px] text-[var(--v2-ink-subtle)]">
                        {post.platform} · {post.targetPage} · {STATUS_LABELS[post.status][lang]}
                      </div>
                    </div>
                    <input
                      type="datetime-local"
                      defaultValue={post.scheduledAt ? post.scheduledAt.replace(" ", "T").slice(0, 16) : ""}
                      onBlur={(e) => {
                        if (e.target.value) onReschedulePost(post.id, e.target.value.replace("T", " "));
                      }}
                      className="v2-input rounded-md px-2 py-1 text-[11px] font-mono tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
