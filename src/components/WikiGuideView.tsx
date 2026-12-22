import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Copy,
  Layers,
  Lightbulb,
  Printer,
  RotateCcw,
  Search,
  Square,
  X,
} from "lucide-react";
import { WIKI_CHAPTERS, WIKI_GROUPS, type WikiChapter } from "../data/wikiDocs";
import type { Language, NavSection, UserRole } from "../types/app";

interface WikiGuideViewProps {
  lang: Language;
  currentRole: UserRole;
  canAccessTarget: (section: NavSection) => boolean;
  onDeepJump: (section: NavSection, subTab?: string) => void;
}

const CHECKLIST_STORAGE_KEY = "socialflow_wiki_checklist_v1";

function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s/?+.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function loadCheckedSteps(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function WikiGuideView({
  lang,
  currentRole,
  canAccessTarget,
  onDeepJump,
}: WikiGuideViewProps) {
  const [activeChapterId, setActiveChapterId] = useState<string>(WIKI_CHAPTERS[0].id);
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>(() =>
    loadCheckedSteps(),
  );
  const articleTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedSteps));
    } catch {
      // Ignore storage quota errors
    }
  }, [checkedSteps]);

  const activeIndex = useMemo(
    () => Math.max(0, WIKI_CHAPTERS.findIndex((c) => c.id === activeChapterId)),
    [activeChapterId],
  );
  const activeChapter = WIKI_CHAPTERS[activeIndex] ?? WIKI_CHAPTERS[0];
  const prevChapter = activeIndex > 0 ? WIKI_CHAPTERS[activeIndex - 1] : null;
  const nextChapter =
    activeIndex < WIKI_CHAPTERS.length - 1 ? WIKI_CHAPTERS[activeIndex + 1] : null;

  const totalStepsCount = useMemo(
    () => WIKI_CHAPTERS.reduce((sum, ch) => sum + ch.steps.length, 0),
    [],
  );
  const completedStepsCount = useMemo(
    () =>
      WIKI_CHAPTERS.reduce(
        (sum, ch) => sum + ch.steps.filter((st) => Boolean(checkedSteps[st.id])).length,
        0,
      ),
    [checkedSteps],
  );

  const searchResults = useMemo(() => {
    const q = normalizeVietnamese(searchQuery);
    if (!q) return [];
    const tokens = q.split(" ").filter(Boolean);

    return WIKI_CHAPTERS.map((ch) => {
      const chapterHaystack = normalizeVietnamese(
        [
          ch.titleVi,
          ch.titleEn,
          ch.summaryVi,
          ch.summaryEn,
          ch.purposeVi,
          ch.keywords,
          ch.rolesVi,
          ...ch.steps.map((s) => `${s.titleVi} ${s.detailVi} ${s.titleEn} ${s.detailEn}`),
          ...ch.subFeatures.map(
            (sf) => `${sf.nameVi} ${sf.summaryVi} ${sf.howToUseVi} ${sf.nameEn}`,
          ),
          ...ch.proTipsVi,
        ].join(" "),
      );

      const matchesAll = tokens.every((tk) => chapterHaystack.includes(tk));
      if (!matchesAll) return null;

      const matchedSteps = ch.steps.filter((st) => {
        const hay = normalizeVietnamese(`${st.titleVi} ${st.detailVi} ${st.titleEn} ${st.detailEn}`);
        return tokens.some((tk) => hay.includes(tk));
      });
      const matchedFeatures = ch.subFeatures.filter((sf) => {
        const hay = normalizeVietnamese(`${sf.nameVi} ${sf.summaryVi} ${sf.howToUseVi} ${sf.nameEn}`);
        return tokens.some((tk) => hay.includes(tk));
      });

      return {
        chapter: ch,
        matchedSteps: matchedSteps.slice(0, 2),
        matchedFeatures: matchedFeatures.slice(0, 2),
      };
    }).filter((item): item is NonNullable<typeof item> => item !== null);
  }, [searchQuery]);

  const selectChapter = (chapterId: string) => {
    setActiveChapterId(chapterId);
    setSearchQuery("");
    articleTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const toggleStep = (stepId: string) => {
    setCheckedSteps((prev) => ({
      ...prev,
      [stepId]: !prev[stepId],
    }));
  };

  const handleCopyChapterSop = async (chapter: WikiChapter) => {
    const isVi = lang === "vi";
    const lines: string[] = [
      `SOCIALFLOW WIKI · ${isVi ? `CHƯƠNG ${chapter.order}` : `CHAPTER ${chapter.order}`}`,
      isVi ? chapter.titleVi : chapter.titleEn,
      "========================================",
      `${isVi ? "Đối tượng sử dụng" : "Audience"}: ${isVi ? chapter.rolesVi : chapter.rolesEn}`,
      `${isVi ? "Mục đích" : "Purpose"}: ${isVi ? chapter.purposeVi : chapter.purposeEn}`,
      "",
      isVi ? "HƯỚNG DẪN TỪNG BƯỚC:" : "STEP-BY-STEP GUIDE:",
      ...chapter.steps.map(
        (s, idx) =>
          `${idx + 1}. ${isVi ? s.titleVi : s.titleEn}\n   ${isVi ? s.detailVi : s.detailEn}`,
      ),
    ];

    if (chapter.subFeatures.length > 0) {
      lines.push("", isVi ? "CHI TIẾT TIỆN ÍCH CON:" : "SUB-FEATURES:");
      chapter.subFeatures.forEach((sf) => {
        lines.push(
          `- ${isVi ? sf.nameVi : sf.nameEn}: ${isVi ? sf.summaryVi : sf.summaryEn}\n  ${
            isVi ? "Cách dùng" : "How to use"
          }: ${isVi ? sf.howToUseVi : sf.howToUseEn}`,
        );
      });
    }

    const tips = isVi ? chapter.proTipsVi : chapter.proTipsEn;
    if (tips.length > 0) {
      lines.push("", isVi ? "MẸO THỰC CHIẾN:" : "PRO TIPS:");
      tips.forEach((tip) => lines.push(`* ${tip}`));
    }

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedId(chapter.id);
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      // Fallback ignored in restricted frames
    }
  };

  const isVi = lang === "vi";
  const chapterCheckedCount = activeChapter.steps.filter((s) => checkedSteps[s.id]).length;
  const canOpenChapterTarget =
    activeChapter.targetSection !== undefined && canAccessTarget(activeChapter.targetSection);

  return (
    <div ref={articleTopRef} className="space-y-5">
      {/* Top Wiki Header & Instant Search */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-400">
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>
                {isVi
                  ? "Trung tâm Tài liệu & Hướng dẫn Sử dụng (Wiki)"
                  : "SocialFlow Knowledge Base & User Wiki"}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isVi
                ? "Hướng dẫn sử dụng toàn bộ phân hệ & tính năng SocialFlow"
                : "Complete Guide to Every SocialFlow Module & Feature"}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {isVi
                ? `11 chương hướng dẫn chi tiết từng bước · Vai trò hiện tại: ${currentRole.toUpperCase()} · Hoàn thành thực hành `
                : `11 detailed step-by-step chapters · Current role: ${currentRole.toUpperCase()} · Practice progress `}
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {completedStepsCount}/{totalStepsCount}
              </span>
              {isVi ? " bước" : " steps"}
            </p>
          </div>

          <div className="w-full lg:w-[380px] shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isVi
                    ? "Tìm nhanh: VietQR, đổi MK, duyệt 7 ngày, B2B, PWA..."
                    : "Search: VietQR, reset password, 7-day trial, B2B..."
                }
                aria-label={isVi ? "Tìm kiếm trong Wiki" : "Search Wiki"}
                className="w-full pl-10 pr-9 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span>{isVi ? "Gợi ý nhanh:" : "Try:"}</span>
              {(isVi
                ? ["duyệt 7 ngày", "đổi MK", "VietQR", "COGS", "AI 0đ", "PWA"]
                : ["7-day trial", "password", "VietQR", "COGS", "PWA"]
              ).map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setSearchQuery(term)}
                  className="font-medium text-blue-700 dark:text-blue-400 hover:underline"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Search Results Panel */}
        {searchQuery.trim() && (
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>
                {isVi
                  ? `Tìm thấy ${searchResults.length} chương khớp từ khóa "${searchQuery.trim()}"`
                  : `Found ${searchResults.length} chapters matching "${searchQuery.trim()}"`}
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="font-semibold text-blue-700 dark:text-blue-400 hover:underline"
              >
                {isVi ? "Đóng kết quả" : "Close results"}
              </button>
            </div>

            {searchResults.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {searchResults.map(({ chapter, matchedSteps, matchedFeatures }) => (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => selectChapter(chapter.id)}
                    className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:border-blue-400 dark:hover:border-blue-500 transition-colors space-y-1.5"
                  >
                    <div className="text-[11px] font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                      {isVi ? `Chương ${String(chapter.order).padStart(2, "0")}` : `Chapter ${String(chapter.order).padStart(2, "0")}`}{" "}
                      · {isVi ? chapter.groupVi : chapter.groupEn}
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {isVi ? chapter.titleVi : chapter.titleEn}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {isVi ? chapter.summaryVi : chapter.summaryEn}
                    </p>
                    {(matchedSteps.length > 0 || matchedFeatures.length > 0) && (
                      <div className="pt-1 text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                        {matchedSteps.map((st) => (
                          <div key={st.id} className="truncate">
                            → {isVi ? st.titleVi : st.titleEn}
                          </div>
                        ))}
                        {matchedFeatures.map((sf) => (
                          <div key={sf.id} className="truncate">
                            → {isVi ? sf.nameVi : sf.nameEn}
                          </div>
                        ))}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-sm text-slate-600 dark:text-slate-400">
                {isVi
                  ? `Không tìm thấy mục nào cho "${searchQuery.trim()}". Thử tìm với từ ngắn hơn như "VietQR", "Admin", "Lịch đăng" hoặc "B2B".`
                  : `No matches found for "${searchQuery.trim()}". Try broader keywords like "VietQR", "Admin", or "B2B".`}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mobile & Tablet Chapter Picker */}
      <div className="lg:hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
        <label
          htmlFor="wiki-mobile-chapter"
          className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
        >
          {isVi ? "Chọn chương hướng dẫn (11 chương)" : "Select Wiki Chapter (11 chapters)"}
        </label>
        <select
          id="wiki-mobile-chapter"
          value={activeChapter.id}
          onChange={(e) => selectChapter(e.target.value)}
          className="w-full px-3 py-2.5 text-sm font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
        >
          {WIKI_CHAPTERS.map((ch) => (
            <option key={ch.id} value={ch.id}>
              {isVi ? ch.shortTitleVi : ch.shortTitleEn} — {isVi ? ch.groupVi : ch.groupEn}
            </option>
          ))}
        </select>
      </div>

      {/* Main 3-Zone Wiki Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_220px] gap-5 items-start">
        {/* Left Sticky Table of Contents */}
        <aside className="hidden lg:block sticky top-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isVi ? "Mục lục 11 chương" : "11-Chapter Index"}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {completedStepsCount}/{totalStepsCount}
            </span>
          </div>

          <nav className="space-y-4 max-h-[calc(100vh-220px)] overflow-y-auto pr-1">
            {WIKI_GROUPS.map((grp) => {
              const items = WIKI_CHAPTERS.filter((c) => c.groupId === grp.id);
              if (items.length === 0) return null;
              return (
                <div key={grp.id} className="space-y-1">
                  <div className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {isVi ? grp.labelVi : grp.labelEn}
                  </div>
                  {items.map((ch) => {
                    const isActive = ch.id === activeChapter.id;
                    const doneCount = ch.steps.filter((s) => checkedSteps[s.id]).length;
                    const allDone = doneCount === ch.steps.length && ch.steps.length > 0;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => selectChapter(ch.id)}
                        className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 ${
                          isActive
                            ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold"
                            : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        <span className="truncate">{isVi ? ch.shortTitleVi : ch.shortTitleEn}</span>
                        <span
                          className={`text-[10px] font-mono tabular-nums shrink-0 ${
                            allDone
                              ? "text-emerald-600 dark:text-emerald-400 font-bold"
                              : "text-slate-400 dark:text-slate-500"
                          }`}
                        >
                          {doneCount}/{ch.steps.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Center Wiki Article */}
        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8 space-y-8 min-w-0">
          {/* Article Header */}
          <header className="space-y-4 border-b border-slate-200 dark:border-slate-800 pb-6">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>Wiki SocialFlow</span>
              <span>/</span>
              <span>{isVi ? activeChapter.groupVi : activeChapter.groupEn}</span>
              <span>/</span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 font-semibold">
                {isVi
                  ? `Chương ${String(activeChapter.order).padStart(2, "0")}`
                  : `Chapter ${String(activeChapter.order).padStart(2, "0")}`}
              </span>
            </div>

            <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
              {isVi ? activeChapter.titleVi : activeChapter.titleEn}
            </h2>

            <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {isVi ? activeChapter.summaryVi : activeChapter.summaryEn}
            </p>

            {/* Clean Zero-Pill Metadata Row */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span>
                {isVi ? "Vai trò:" : "Roles:"}{" "}
                <strong className="font-semibold text-slate-800 dark:text-slate-200">
                  {isVi ? activeChapter.rolesVi : activeChapter.rolesEn}
                </strong>
              </span>
              <span>·</span>
              <span className="font-mono tabular-nums">
                {activeChapter.readMinutes} {isVi ? "phút đọc" : "min read"}
              </span>
              <span>·</span>
              <span className="font-mono tabular-nums">
                {isVi ? "Đã thực hành" : "Completed"} {chapterCheckedCount}/
                {activeChapter.steps.length}
              </span>
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              {activeChapter.targetSection && (
                <button
                  type="button"
                  disabled={!canOpenChapterTarget}
                  onClick={() =>
                    activeChapter.targetSection &&
                    onDeepJump(activeChapter.targetSection, activeChapter.targetSubTab)
                  }
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    canOpenChapterTarget
                      ? "bg-blue-600 hover:bg-blue-700 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed"
                  }`}
                >
                  <span>
                    {canOpenChapterTarget
                      ? isVi
                        ? "Mở phân hệ này ngay"
                        : "Open this module now"
                      : isVi
                        ? "Phân hệ cần quyền cao hơn"
                        : "Requires higher role/plan"}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleCopyChapterSop(activeChapter)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
              >
                {copiedId === activeChapter.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {isVi ? "Đã sao chép SOP" : "Copied SOP"}
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{isVi ? "Sao chép hướng dẫn gửi nhân viên" : "Copy SOP for Team"}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{isVi ? "In / Lưu PDF" : "Print / PDF"}</span>
              </button>
            </div>
          </header>

          {/* Section 1: Purpose */}
          <section id="wiki-sec-purpose" className="space-y-2.5 scroll-mt-24">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {isVi ? "1. Mục đích & Giá trị thực tế" : "1. Purpose & Business Outcome"}
            </h3>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {isVi ? activeChapter.purposeVi : activeChapter.purposeEn}
            </div>
          </section>

          {/* Section 2: Interactive Step-by-Step Guide */}
          <section id="wiki-sec-steps" className="space-y-3.5 scroll-mt-24">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isVi ? "2. Hướng dẫn thao tác từng bước" : "2. Step-by-Step Walkthrough"}
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isVi ? "Tích vào từng bước sau khi thực hành" : "Check off steps as you learn"}
              </span>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {activeChapter.steps.map((step, idx) => {
                const checked = Boolean(checkedSteps[step.id]);
                return (
                  <div
                    key={step.id}
                    className={`p-4 sm:p-5 flex items-start gap-3.5 transition-colors ${
                      checked
                        ? "bg-emerald-50/40 dark:bg-emerald-950/20"
                        : "bg-white dark:bg-slate-900"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleStep(step.id)}
                      aria-label={isVi ? "Đánh dấu hoàn thành bước" : "Toggle step done"}
                      className="mt-0.5 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 shrink-0"
                    >
                      {checked ? (
                        <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Square className="w-5 h-5" />
                      )}
                    </button>
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-xs font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400 shrink-0">
                          {isVi ? `Bước ${idx + 1}` : `Step ${idx + 1}`}
                        </span>
                        <h4
                          className={`text-sm sm:text-[15px] font-bold ${
                            checked
                              ? "text-emerald-900 dark:text-emerald-200 line-through decoration-emerald-400/70"
                              : "text-slate-900 dark:text-white"
                          }`}
                        >
                          {isVi ? step.titleVi : step.titleEn}
                        </h4>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {isVi ? step.detailVi : step.detailEn}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 3: Sub-Features & Utilities */}
          {activeChapter.subFeatures.length > 0 && (
            <section id="wiki-sec-features" className="space-y-3.5 scroll-mt-24">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-slate-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isVi ? "3. Chi tiết các Tab & Tiện ích bên trong" : "3. Detailed Tabs & Sub-Features"}
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-3.5">
                {activeChapter.subFeatures.map((sf) => {
                  const canJumpSf = sf.targetSection ? canAccessTarget(sf.targetSection) : false;
                  return (
                    <div
                      key={sf.id}
                      className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {isVi ? sf.nameVi : sf.nameEn}
                        </h4>
                        {sf.targetSection && (
                          <button
                            type="button"
                            disabled={!canJumpSf}
                            onClick={() =>
                              sf.targetSection && onDeepJump(sf.targetSection, sf.targetSubTab)
                            }
                            className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${
                              canJumpSf
                                ? "text-blue-700 dark:text-blue-400 hover:underline"
                                : "text-slate-400 cursor-not-allowed"
                            }`}
                          >
                            <span>{isVi ? "Mở tiện ích" : "Open tool"}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                        {isVi ? sf.summaryVi : sf.summaryEn}
                      </p>
                      <div className="text-xs text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
                        <strong className="text-slate-800 dark:text-slate-200">
                          {isVi ? "Thao tác nhanh: " : "Quick action: "}
                        </strong>
                        {isVi ? sf.howToUseVi : sf.howToUseEn}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Section 4: Pro Tips & Important Warnings */}
          <section id="wiki-sec-tips" className="space-y-4 scroll-mt-24">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {isVi ? "4. Mẹo thực chiến & Lưu ý quan trọng" : "4. Pro Tips & Important Notes"}
            </h3>

            <div className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                <Lightbulb className="w-4 h-4 shrink-0" />
                <span>{isVi ? "Mẹo tối ưu hiệu quả" : "Practical Pro Tips"}</span>
              </div>
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5 leading-relaxed">
                {(isVi ? activeChapter.proTipsVi : activeChapter.proTipsEn).map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>

            {((isVi && activeChapter.warningsVi && activeChapter.warningsVi.length > 0) ||
              (!isVi && activeChapter.warningsEn && activeChapter.warningsEn.length > 0)) && (
              <div className="p-4 sm:p-5 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{isVi ? "Lưu ý an toàn" : "Important Caution"}</span>
                </div>
                <ul className="space-y-1.5 text-sm text-amber-950 dark:text-amber-200 list-disc pl-5 leading-relaxed">
                  {(isVi ? activeChapter.warningsVi || [] : activeChapter.warningsEn || []).map(
                    (warn, i) => (
                      <li key={i}>{warn}</li>
                    ),
                  )}
                </ul>
              </div>
            )}
          </section>

          {/* Previous / Next Chapter Navigation */}
          <footer className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {prevChapter ? (
              <button
                type="button"
                onClick={() => selectChapter(prevChapter.id)}
                className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500 transition-colors flex items-center gap-3"
              >
                <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isVi ? "Chương trước" : "Previous chapter"}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {isVi ? prevChapter.shortTitleVi : prevChapter.shortTitleEn}
                  </div>
                </div>
              </button>
            ) : (
              <div />
            )}

            {nextChapter && (
              <button
                type="button"
                onClick={() => selectChapter(nextChapter.id)}
                className="text-right p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500 transition-colors flex items-center justify-end gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isVi ? "Chương tiếp theo" : "Next chapter"}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {isVi ? nextChapter.shortTitleVi : nextChapter.shortTitleEn}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            )}
          </footer>
        </article>

        {/* Right Sticky On-Page Outline */}
        <aside className="hidden xl:block sticky top-20 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isVi ? "Trong chương này" : "On this page"}
            </div>
            <nav className="space-y-1.5 text-xs">
              <a
                href="#wiki-sec-purpose"
                className="block py-1 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
              >
                {isVi ? "1. Mục đích & Giá trị" : "1. Purpose & Outcome"}
              </a>
              <a
                href="#wiki-sec-steps"
                className="block py-1 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
              >
                {isVi
                  ? `2. Các bước thực hiện (${activeChapter.steps.length})`
                  : `2. Walkthrough (${activeChapter.steps.length})`}
              </a>
              {activeChapter.subFeatures.length > 0 && (
                <a
                  href="#wiki-sec-features"
                  className="block py-1 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
                >
                  {isVi
                    ? `3. Tab & Tiện ích (${activeChapter.subFeatures.length})`
                    : `3. Sub-Features (${activeChapter.subFeatures.length})`}
                </a>
              )}
              <a
                href="#wiki-sec-tips"
                className="block py-1 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
              >
                {isVi ? "4. Mẹo & Lưu ý" : "4. Tips & Notes"}
              </a>
            </nav>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {isVi ? "Tiến độ làm chủ app" : "Mastery Progress"}
              </span>
              <span className="font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
                {totalStepsCount > 0 ? Math.round((completedStepsCount / totalStepsCount) * 100) : 0}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{
                  width: `${
                    totalStepsCount > 0 ? Math.round((completedStepsCount / totalStepsCount) * 100) : 0
                  }%`,
                }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {isVi
                ? `Đã hoàn thành ${completedStepsCount}/${totalStepsCount} bước thực hành trong 11 chương.`
                : `Completed ${completedStepsCount}/${totalStepsCount} hands-on steps across 11 chapters.`}
            </p>
            {completedStepsCount > 0 && (
              <button
                type="button"
                onClick={() => setCheckedSteps({})}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isVi ? "Đặt lại checklist" : "Reset checklist"}</span>
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
