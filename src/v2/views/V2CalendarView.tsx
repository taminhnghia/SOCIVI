/**
 * SOCIVI V2 (/v2/calendar) — MP163 Complete Planner & Drag-and-Drop Calendar.
 * Features Monthly, Weekly & Daily views, drag-and-drop rescheduling,
 * brand/platform/status filters, conflict detection, and slide-over quick editor.
 */
import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
} from "lucide-react";
import type { ScheduledPost, SocialPlatform } from "../../types/app";
import type { SociviV2SharedProps } from "../types";
import {
  V2Banner,
  V2Card,
  V2Drawer,
  V2EmptyState,
  V2Field,
  V2PageHeader,
  V2SegmentedTabs,
  V2StatusText,
  v2BtnDanger,
  v2BtnPrimary,
  v2BtnSecondary,
} from "../components/V2Primitives";
import {
  PLATFORM_OPTIONS,
  detectScheduleConflicts,
  extractDateKey,
  extractTimeKey,
  formatIsoDateLocal,
  statusLabelViEn,
} from "../utils/v2Helpers";

type CalendarMode = "month" | "week" | "day";

export const V2CalendarView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const {
    lang,
    posts,
    fanpages,
    onNavigateV2,
    onReschedulePost,
    onUpdatePostStatus,
    onDeletePost,
    onNotify,
  } = ctx;

  const [mode, setMode] = useState<CalendarMode>("month");
  const [cursor, setCursor] = useState<Date>(() => new Date());
  const [platformFilter, setPlatformFilter] = useState<"all" | SocialPlatform>("all");
  const [channelFilter, setChannelFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | ScheduledPost["status"]>("all");
  const [dragPostId, setDragPostId] = useState<string | null>(null);
  const [dropTargetDay, setDropTargetDay] = useState<string | null>(null);
  const [selectedPost, setSelectedPost] = useState<ScheduledPost | null>(null);
  const [drawerDatetime, setDrawerDatetime] = useState("");

  const channelNames = useMemo(
    () => Array.from(new Set([...fanpages.map((f) => f.name), ...posts.map((p) => p.targetPage)])).filter(Boolean),
    [fanpages, posts],
  );

  const filteredPosts = useMemo(
    () =>
      posts.filter((p) => {
        if (platformFilter !== "all" && p.platform !== platformFilter) return false;
        if (channelFilter !== "all" && p.targetPage !== channelFilter) return false;
        if (statusFilter !== "all" && p.status !== statusFilter) return false;
        return true;
      }),
    [posts, platformFilter, channelFilter, statusFilter],
  );

  const conflicts = useMemo(() => detectScheduleConflicts(filteredPosts), [filteredPosts]);
  const conflictPostIds = useMemo(() => {
    const s = new Set<string>();
    for (const c of conflicts) for (const p of c.posts) s.add(p.id);
    return s;
  }, [conflicts]);

  const postsByDay = useMemo(() => {
    const map = new Map<string, ScheduledPost[]>();
    for (const p of filteredPosts) {
      const k = extractDateKey(p.scheduledAt);
      if (!k) continue;
      const list = map.get(k) ?? [];
      list.push(p);
      map.set(k, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => extractTimeKey(a.scheduledAt).localeCompare(extractTimeKey(b.scheduledAt)));
    }
    return map;
  }, [filteredPosts]);

  const shiftPeriod = (dir: -1 | 1) => {
    const next = new Date(cursor);
    if (mode === "month") next.setMonth(next.getMonth() + dir);
    else if (mode === "week") next.setDate(next.getDate() + dir * 7);
    else next.setDate(next.getDate() + dir);
    setCursor(next);
  };

  const monthDays = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday start
    const gridStart = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 42 }).map((_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return {
        date: d,
        key: formatIsoDateLocal(d),
        inCurrentMonth: d.getMonth() === month,
      };
    });
  }, [cursor]);

  const weekDays = useMemo(() => {
    const d = new Date(cursor);
    const offset = (d.getDay() + 6) % 7;
    const monday = new Date(d);
    monday.setDate(d.getDate() - offset);
    return Array.from({ length: 7 }).map((_, i) => {
      const day = new Date(monday);
      day.setDate(monday.getDate() + i);
      return { date: day, key: formatIsoDateLocal(day) };
    });
  }, [cursor]);

  const activeDayKey = formatIsoDateLocal(cursor);
  const todayKey = formatIsoDateLocal(new Date());

  const handleDropToDay = (targetDay: string) => {
    setDropTargetDay(null);
    if (!dragPostId) return;
    const post = posts.find((p) => p.id === dragPostId);
    setDragPostId(null);
    if (!post) return;
    const timePart = extractTimeKey(post.scheduledAt);
    onReschedulePost(post.id, `${targetDay} ${timePart}`);
    onNotify(
      lang === "vi"
        ? `Đã dời "${post.title}" sang ${targetDay} ${timePart}.`
        : `Moved "${post.title}" to ${targetDay} ${timePart}.`,
    );
  };

  const openPostDrawer = (post: ScheduledPost) => {
    setSelectedPost(post);
    const normalized = post.scheduledAt ? post.scheduledAt.replace(" ", "T").slice(0, 16) : "";
    setDrawerDatetime(normalized);
  };

  const weekdayLabels =
    lang === "vi"
      ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const periodHeading = useMemo(() => {
    if (mode === "month") {
      return cursor.toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US", {
        month: "long",
        year: "numeric",
      });
    }
    if (mode === "week") {
      return `${weekDays[0].key} — ${weekDays[6].key}`;
    }
    return cursor.toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, [mode, cursor, lang, weekDays]);

  return (
    <div className="space-y-5">
      <V2PageHeader
        title={lang === "vi" ? "Lịch nội dung & Lập kế hoạch" : "Content Planner & Calendar"}
        subtitle={
          lang === "vi"
            ? "Kéo thả bài viết giữa các ngày để đổi lịch trực tiếp trên hàng đợi dùng chung."
            : "Drag and drop posts across days to reschedule directly on the shared publishing queue."
        }
        actions={
          <button type="button" onClick={() => onNavigateV2("composer")} className={v2BtnPrimary}>
            <Plus className="h-3.5 w-3.5" />
            {lang === "vi" ? "Thêm lịch đăng" : "Schedule post"}
          </button>
        }
      />

      {conflicts.length > 0 && (
        <V2Banner
          tone="warning"
          title={
            lang === "vi"
              ? `Phát hiện ${conflicts.length} khung giờ trùng lặp trên cùng kênh`
              : `${conflicts.length} overlapping channel time slot(s) detected`
          }
          message={conflicts
            .slice(0, 2)
            .map((c) => `${c.targetPage} · ${c.day} ${c.hourSlot} (${c.posts.length})`)
            .join(" — ")}
        />
      )}

      {/* Toolbar: Mode Switcher + Navigation + Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <V2SegmentedTabs<CalendarMode>
            ariaLabel={lang === "vi" ? "Chế độ xem lịch" : "Calendar view mode"}
            value={mode}
            onChange={setMode}
            options={[
              { id: "month", label: lang === "vi" ? "Tháng" : "Month" },
              { id: "week", label: lang === "vi" ? "Tuần" : "Week" },
              { id: "day", label: lang === "vi" ? "Ngày" : "Day" },
            ]}
          />
          <div className="inline-flex items-center gap-1 rounded-lg border v2-hairline bg-[var(--v2-surface)] p-1">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              aria-label={lang === "vi" ? "Kỳ trước" : "Previous"}
              className="rounded p-1.5 text-[var(--v2-ink-muted)] hover:bg-[var(--v2-surface-subtle)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCursor(new Date())}
              className="px-2.5 py-1 text-xs font-medium text-[var(--v2-ink)] hover:bg-[var(--v2-surface-subtle)] rounded"
            >
              {lang === "vi" ? "Hôm nay" : "Today"}
            </button>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              aria-label={lang === "vi" ? "Kỳ sau" : "Next"}
              className="rounded p-1.5 text-[var(--v2-ink-muted)] hover:bg-[var(--v2-surface-subtle)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <span className="text-sm font-semibold text-[var(--v2-ink)] capitalize">{periodHeading}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={lang === "vi" ? "Nền tảng" : "Platform"}
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as "all" | SocialPlatform)}
            className="v2-input rounded-lg px-2.5 py-1.5 text-xs"
          >
            <option value="all">{lang === "vi" ? "Mọi nền tảng" : "All platforms"}</option>
            {PLATFORM_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            aria-label={lang === "vi" ? "Kênh" : "Channel"}
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="v2-input rounded-lg px-2.5 py-1.5 text-xs"
          >
            <option value="all">{lang === "vi" ? "Mọi kênh" : "All channels"}</option>
            {channelNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <select
            aria-label={lang === "vi" ? "Trạng thái" : "Status"}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | ScheduledPost["status"])}
            className="v2-input rounded-lg px-2.5 py-1.5 text-xs"
          >
            <option value="all">{lang === "vi" ? "Mọi trạng thái" : "All statuses"}</option>
            <option value="draft">{lang === "vi" ? "Nháp" : "Draft"}</option>
            <option value="pending_approval">{lang === "vi" ? "Chờ duyệt" : "Pending approval"}</option>
            <option value="scheduled">{lang === "vi" ? "Đã lên lịch" : "Scheduled"}</option>
            <option value="published">{lang === "vi" ? "Đã xuất bản" : "Published"}</option>
          </select>
        </div>
      </div>

      {/* Month View */}
      {mode === "month" && (
        <V2Card padding="none" className="overflow-x-auto">
          <div className="min-w-[720px]">
            <div className="grid grid-cols-7 border-b v2-hairline bg-[var(--v2-surface-subtle)]">
              {weekdayLabels.map((lbl) => (
                <div key={lbl} className="px-3 py-2 text-xs font-medium text-[var(--v2-ink-subtle)]">
                  {lbl}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y v2-hairline">
              {monthDays.map(({ date, key, inCurrentMonth }) => {
                const items = postsByDay.get(key) ?? [];
                const isToday = key === todayKey;
                const isDropTarget = dropTargetDay === key;
                return (
                  <div
                    key={key}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDropTargetDay(key);
                    }}
                    onDragLeave={() => {
                      if (dropTargetDay === key) setDropTargetDay(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropToDay(key);
                    }}
                    className={`min-h-[116px] p-2 transition-colors ${
                      isDropTarget
                        ? "bg-[var(--v2-accent-soft)]"
                        : inCurrentMonth
                          ? "bg-[var(--v2-surface)]"
                          : "bg-[var(--v2-canvas)] opacity-60"
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setCursor(date);
                          setMode("day");
                        }}
                        className={`font-mono text-[11px] font-semibold tabular-nums rounded px-1.5 py-0.5 ${
                          isToday
                            ? "bg-[#6366F1] text-white"
                            : "text-[var(--v2-ink-muted)] hover:bg-[var(--v2-surface-subtle)]"
                        }`}
                      >
                        {date.getDate()}
                      </button>
                      {items.length > 0 && (
                        <span className="font-mono text-[10px] text-[var(--v2-ink-subtle)] tabular-nums">
                          {items.length}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      {items.slice(0, 3).map((post) => {
                        const isConflict = conflictPostIds.has(post.id);
                        return (
                          <button
                            key={post.id}
                            type="button"
                            draggable
                            onDragStart={() => setDragPostId(post.id)}
                            onDragEnd={() => {
                              setDragPostId(null);
                              setDropTargetDay(null);
                            }}
                            onClick={() => openPostDrawer(post)}
                            className={`w-full rounded border px-1.5 py-1 text-left text-[11px] transition-colors cursor-grab active:cursor-grabbing ${
                              isConflict
                                ? "border-amber-400 bg-[var(--v2-warning-soft)] text-[var(--v2-warning)]"
                                : "border-[var(--v2-border)] bg-[var(--v2-surface-subtle)] text-[var(--v2-ink)] hover:border-[#6366F1]/50"
                            }`}
                          >
                            <div className="flex items-center gap-1 truncate font-medium">
                              {isConflict && <AlertTriangle className="h-3 w-3 shrink-0" />}
                              <span className="font-mono text-[10px] text-[var(--v2-ink-subtle)] tabular-nums">
                                {extractTimeKey(post.scheduledAt)}
                              </span>
                              <span className="truncate">{post.title}</span>
                            </div>
                          </button>
                        );
                      })}
                      {items.length > 3 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCursor(date);
                            setMode("day");
                          }}
                          className="w-full px-1 text-left text-[10px] font-medium text-[#6366F1] hover:underline"
                        >
                          +{items.length - 3} {lang === "vi" ? "bài khác" : "more"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </V2Card>
      )}

      {/* Week View */}
      {mode === "week" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-7">
          {weekDays.map(({ date, key }) => {
            const items = postsByDay.get(key) ?? [];
            const isToday = key === todayKey;
            const isDropTarget = dropTargetDay === key;
            return (
              <section
                key={key}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropTargetDay(key);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropToDay(key);
                }}
                className={`v2-surface rounded-lg p-3 min-h-[220px] flex flex-col gap-2 transition-colors ${
                  isDropTarget ? "border-[#6366F1] bg-[var(--v2-accent-soft)]" : ""
                }`}
              >
                <div className="flex items-center justify-between border-b v2-hairline pb-2">
                  <div>
                    <div className="text-[11px] font-medium text-[var(--v2-ink-subtle)]">
                      {date.toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US", { weekday: "short" })}
                    </div>
                    <div
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        isToday ? "text-[#6366F1]" : "text-[var(--v2-ink)]"
                      }`}
                    >
                      {date.getDate()}/{date.getMonth() + 1}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--v2-ink-subtle)] tabular-nums">
                    {items.length}
                  </span>
                </div>
                {items.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-[11px] text-[var(--v2-ink-subtle)]">
                    {lang === "vi" ? "Trống" : "Open"}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {items.map((post) => {
                      const st = statusLabelViEn(post.status, lang);
                      const isConflict = conflictPostIds.has(post.id);
                      return (
                        <button
                          key={post.id}
                          type="button"
                          draggable
                          onDragStart={() => setDragPostId(post.id)}
                          onClick={() => openPostDrawer(post)}
                          className={`w-full rounded border p-2 text-left text-xs transition-colors cursor-grab ${
                            isConflict
                              ? "border-amber-400 bg-[var(--v2-warning-soft)]"
                              : "border-[var(--v2-border)] bg-[var(--v2-surface-subtle)] hover:border-[#6366F1]/50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 font-mono text-[10px] text-[var(--v2-ink-subtle)] tabular-nums">
                            <span>{extractTimeKey(post.scheduledAt)}</span>
                            <span>{post.platform}</span>
                          </div>
                          <div className="mt-1 font-medium text-[var(--v2-ink)] line-clamp-2">{post.title}</div>
                          <div className="mt-1">
                            <V2StatusText label={st.label} tone={st.tone} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Day View */}
      {mode === "day" && (
        <V2Card padding="none">
          <div className="flex items-center justify-between border-b v2-hairline px-5 py-3">
            <h2 className="font-mono text-xs font-semibold text-[var(--v2-ink)] tabular-nums">{activeDayKey}</h2>
            <span className="text-xs text-[var(--v2-ink-subtle)] tabular-nums">
              {(postsByDay.get(activeDayKey) ?? []).length} {lang === "vi" ? "bài" : "post(s)"}
            </span>
          </div>
          {(postsByDay.get(activeDayKey) ?? []).length === 0 ? (
            <V2EmptyState
              icon={<CalendarDays className="h-6 w-6" />}
              title={lang === "vi" ? "Không có bài viết nào trong ngày này" : "No posts scheduled for this day"}
              description={
                lang === "vi"
                  ? "Tạo bài viết mới hoặc kéo một bài từ chế độ xem Tuần/Tháng vào ngày này."
                  : "Compose a new post or drag one from Month/Week view onto this date."
              }
              action={
                <button type="button" onClick={() => onNavigateV2("composer")} className={v2BtnPrimary}>
                  <Plus className="h-3.5 w-3.5" />
                  {lang === "vi" ? "Soạn bài cho ngày này" : "Compose post"}
                </button>
              }
            />
          ) : (
            <div className="divide-y v2-hairline">
              {(postsByDay.get(activeDayKey) ?? []).map((post) => {
                const st = statusLabelViEn(post.status, lang);
                const isConflict = conflictPostIds.has(post.id);
                return (
                  <div
                    key={post.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs hover:bg-[var(--v2-surface-subtle)]"
                  >
                    <button
                      type="button"
                      onClick={() => openPostDrawer(post)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#6366F1] tabular-nums">
                          {extractTimeKey(post.scheduledAt)}
                        </span>
                        <span className="truncate font-semibold text-[var(--v2-ink)]">{post.title}</span>
                        {isConflict && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--v2-warning)]">
                            <AlertTriangle className="h-3 w-3" />
                            {lang === "vi" ? "Trùng giờ" : "Conflict"}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-[11px] text-[var(--v2-ink-subtle)]">
                        {post.platform} · {post.targetPage} · <V2StatusText label={st.label} tone={st.tone} />
                      </div>
                    </button>
                    <button type="button" onClick={() => openPostDrawer(post)} className={v2BtnSecondary}>
                      {lang === "vi" ? "Đổi lịch / Duyệt" : "Reschedule / Edit"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </V2Card>
      )}

      {/* Slide-over Post Detail & Reschedule Drawer */}
      <V2Drawer
        open={Boolean(selectedPost)}
        title={selectedPost?.title || ""}
        subtitle={selectedPost ? `${selectedPost.platform} · ${selectedPost.targetPage}` : ""}
        onClose={() => setSelectedPost(null)}
        footer={
          selectedPost && (
            <>
              <button
                type="button"
                onClick={() => {
                  onDeletePost(selectedPost.id);
                  setSelectedPost(null);
                }}
                className={v2BtnDanger}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {lang === "vi" ? "Xóa bài" : "Delete"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (drawerDatetime) {
                    onReschedulePost(selectedPost.id, drawerDatetime.replace("T", " "));
                    onNotify(lang === "vi" ? "Đã cập nhật lịch đăng." : "Schedule updated.");
                  }
                  setSelectedPost(null);
                }}
                className={v2BtnPrimary}
              >
                {lang === "vi" ? "Lưu lịch mới" : "Save schedule"}
              </button>
            </>
          )
        }
      >
        {selectedPost && (
          <div className="space-y-5 text-xs">
            <div className="space-y-1">
              <div className="font-medium text-[var(--v2-ink-subtle)]">
                {lang === "vi" ? "Trạng thái hiện tại" : "Current status"}
              </div>
              <V2StatusText
                label={statusLabelViEn(selectedPost.status, lang).label}
                tone={statusLabelViEn(selectedPost.status, lang).tone}
              />
            </div>

            <V2Field label={lang === "vi" ? "Dời sang ngày giờ mới" : "Reschedule date & time"}>
              <input
                type="datetime-local"
                value={drawerDatetime}
                onChange={(e) => setDrawerDatetime(e.target.value)}
                className="v2-input w-full rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </V2Field>

            <div className="space-y-2">
              <div className="font-medium text-[var(--v2-ink-muted)]">
                {lang === "vi" ? "Cập nhật trạng thái duyệt" : "Workflow status"}
              </div>
              <div className="flex flex-wrap gap-2">
                {(["draft", "pending_approval", "scheduled", "published"] as ScheduledPost["status"][]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        onUpdatePostStatus(selectedPost.id, st);
                        setSelectedPost({ ...selectedPost, status: st });
                      }}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        selectedPost.status === st
                          ? "border-[#6366F1] bg-[var(--v2-accent-soft)] text-[#4338CA] dark:text-[#A5B4FC]"
                          : "border-[var(--v2-border-strong)] text-[var(--v2-ink-muted)] hover:text-[var(--v2-ink)]"
                      }`}
                    >
                      {statusLabelViEn(st, lang).label}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className="border-t v2-hairline pt-4 space-y-1.5">
              <div className="font-medium text-[var(--v2-ink-muted)]">
                {lang === "vi" ? "Nội dung bài viết" : "Caption"}
              </div>
              <p className="whitespace-pre-wrap rounded-lg bg-[var(--v2-surface-subtle)] p-3 leading-relaxed text-[var(--v2-ink)]">
                {selectedPost.content}
              </p>
            </div>
          </div>
        )}
      </V2Drawer>
    </div>
  );
};
