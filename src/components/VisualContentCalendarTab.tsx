import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Repeat,
  Sparkles,
} from "lucide-react";
import type { FanpageAccount, Language, ScheduledPost } from "../types/app";

interface VisualContentCalendarTabProps {
  lang: Language;
  posts: ScheduledPost[];
  fanpages: FanpageAccount[];
  onAddPost: (post: Omit<ScheduledPost, "id" | "ownerId">) => void;
}

const WEEKDAYS_VI = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export function VisualContentCalendarTab({
  lang,
  posts,
  fanpages,
  onAddPost,
}: VisualContentCalendarTabProps) {
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDayStr, setSelectedDayStr] = useState<string>(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [quickTitle, setQuickTitle] = useState("");
  const [quickSlot, setQuickSlot] = useState("19:30");
  const [notice, setNotice] = useState<string | null>(null);

  const calendarDays = useMemo(() => {
    const first = new Date(monthCursor.year, monthCursor.month, 1);
    const daysInMonth = new Date(monthCursor.year, monthCursor.month + 1, 0).getDate();
    // Monday-first offset (0 = Mon ... 6 = Sun)
    const startOffset = (first.getDay() + 6) % 7;
    const cells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startOffset; i += 1) cells.push({ dateStr: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d += 1) {
      const mm = String(monthCursor.month + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ dateStr: `${monthCursor.year}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [monthCursor]);

  const postsByDate = useMemo(() => {
    const map = new Map<string, ScheduledPost[]>();
    for (const p of posts) {
      const match = p.scheduledAt.match(/\d{4}-\d{2}-\d{2}/);
      if (!match) continue;
      const key = match[0];
      const arr = map.get(key) || [];
      arr.push(p);
      map.set(key, arr);
    }
    return map;
  }, [posts]);

  const emptyDaysThisMonth = useMemo(() => {
    return calendarDays.filter((c) => c.dateStr && !postsByDate.has(c.dateStr)).length;
  }, [calendarDays, postsByDate]);

  const topEvergreenPost = useMemo(() => {
    return [...posts].sort((a, b) => (b.estimatedReach || 0) - (a.estimatedReach || 0))[0] || null;
  }, [posts]);

  const selectedDayPosts = postsByDate.get(selectedDayStr) || [];

  const shiftMonth = (delta: number) => {
    setMonthCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const handleQuickAddToDay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    const targetPage = fanpages[0]?.name || "Fanpage Chính";
    onAddPost({
      title: quickTitle.trim(),
      content: `${quickTitle.trim()}\n\nKhung giờ vàng ${quickSlot} — tối ưu kéo tương tác tự nhiên.`,
      contentType: "short_video",
      platform: fanpages[0]?.platform || "facebook",
      targetPage,
      scheduledAt: `${selectedDayStr} ${quickSlot}`,
      crossSharePages: fanpages
        .filter((f) => f.crossShareEnabled && f.name !== targetPage)
        .slice(0, 2)
        .map((f) => f.name),
      status: "scheduled",
      estimatedReach: 34000,
    });
    setQuickTitle("");
    setNotice(`Đã lên lịch bài mới vào ${selectedDayStr} lúc ${quickSlot}!`);
    window.setTimeout(() => setNotice(null), 3000);
  };

  const handleRecycleToDay = () => {
    if (!topEvergreenPost) return;
    onAddPost({
      title: `[Tái chế] ${topEvergreenPost.title}`,
      content: topEvergreenPost.content,
      contentType: topEvergreenPost.contentType,
      platform: topEvergreenPost.platform,
      targetPage: topEvergreenPost.targetPage,
      scheduledAt: `${selectedDayStr} 19:30`,
      crossSharePages: topEvergreenPost.crossSharePages,
      status: "scheduled",
      estimatedReach: topEvergreenPost.estimatedReach,
    });
    setNotice(`Đã nhân bản bài top view vào ngày trống ${selectedDayStr} (19:30)!`);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const monthLabel = `Tháng ${monthCursor.month + 1} / ${monthCursor.year}`;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi"
                ? "Lịch Nội Dung Tháng & Dự Báo Khung Giờ Vàng"
                : "Monthly Visual Content Calendar"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi mật độ đăng bài toàn tháng, phát hiện ngày trống và tái chế bài top view chỉ với 1 chạm.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Tháng trước"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold font-mono text-slate-900 dark:text-white min-w-[110px] text-center">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Tháng sau"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Gap Alert Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs">
        <span className="inline-flex items-center gap-1.5 text-amber-900 dark:text-amber-200 font-medium">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Tháng này còn <strong className="font-mono">{emptyDaysThisMonth} ngày trống bài</strong> · Khung giờ vàng đề xuất: <strong>11:30 · 19:30 · 20:30</strong>
          </span>
        </span>
        {topEvergreenPost && (
          <button
            type="button"
            onClick={handleRecycleToDay}
            className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
          >
            <Repeat className="w-3 h-3" />
            <span>Tái chế bài top view vào {selectedDayStr.slice(5)}</span>
          </button>
        )}
      </div>

      {notice && (
        <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 font-medium">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Monthly Grid (8 cols) */}
        <div className="lg:col-span-8 space-y-1.5">
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-500">
            {WEEKDAYS_VI.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarDays.map((cell, idx) => {
              if (!cell.dateStr) {
                return <div key={`empty-${idx}`} className="h-14 sm:h-20 rounded-lg bg-slate-50/40 dark:bg-slate-800/20" />;
              }
              const dayPosts = postsByDate.get(cell.dateStr) || [];
              const selected = selectedDayStr === cell.dateStr;
              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDayStr(cell.dateStr!)}
                  className={`h-14 sm:h-20 p-1.5 rounded-lg border text-left flex flex-col justify-between transition-colors ${
                    selected
                      ? "bg-blue-50 dark:bg-blue-950/50 border-blue-500 ring-1 ring-blue-400/50"
                      : dayPosts.length > 0
                        ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-blue-300"
                        : "bg-slate-50/60 dark:bg-slate-950/40 border-dashed border-slate-200 dark:border-slate-800 hover:border-slate-400"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold text-slate-800 dark:text-slate-200">
                      {cell.dayNum}
                    </span>
                    {dayPosts.length > 0 && (
                      <span className="text-[10px] font-mono font-bold px-1 rounded bg-blue-600 text-white">
                        {dayPosts.length}
                      </span>
                    )}
                  </div>
                  <div className="space-y-0.5 overflow-hidden">
                    {dayPosts.slice(0, 2).map((p) => (
                      <div
                        key={p.id}
                        className="text-[9px] sm:text-[10px] truncate px-1 rounded bg-blue-100/80 dark:bg-blue-900/50 text-blue-900 dark:text-blue-200"
                      >
                        {p.title}
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Inspector + Quick Schedule Form (4 cols) */}
        <div className="lg:col-span-4 p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              Ngày {selectedDayStr}
            </h3>
            <span className="text-[11px] font-mono text-slate-500">
              {selectedDayPosts.length} bài
            </span>
          </div>

          {selectedDayPosts.length === 0 ? (
            <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 text-center">
              Chưa có bài nào trong ngày này — hãy lên lịch khung giờ vàng bên dưới!
            </div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {selectedDayPosts.map((p) => (
                <div
                  key={p.id}
                  className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1"
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">
                    {p.title}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 flex items-center justify-between">
                    <span>{p.platform.toUpperCase()}</span>
                    <span>{p.scheduledAt.slice(11, 16) || "19:30"}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleQuickAddToDay} className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700">
            <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Lên lịch nhanh vào ngày {selectedDayStr.slice(5)}</span>
            </div>
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Tiêu đề video / bài đăng..."
              className="w-full min-h-[38px] px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <div className="flex items-center gap-2">
              <select
                value={quickSlot}
                onChange={(e) => setQuickSlot(e.target.value)}
                className="min-h-[38px] px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="08:00">08:00 (Sáng)</option>
                <option value="11:30">11:30 (Giờ vàng trưa)</option>
                <option value="19:30">19:30 (Giờ vàng tối)</option>
                <option value="20:30">20:30 (Cao điểm Reels)</option>
              </select>
              <button
                type="submit"
                className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm lịch</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
