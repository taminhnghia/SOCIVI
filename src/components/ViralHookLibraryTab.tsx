import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  Copy,
  Film,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { Language } from "../types/app";
import {
  deleteCustomHook,
  GOAL_LABELS,
  INDUSTRY_LABELS,
  loadAllViralHooks,
  saveCustomHook,
  type HookGoal,
  type HookIndustry,
  type ViralHookItem,
} from "../utils/growthUtilitiesPack2";

interface ViralHookLibraryTabProps {
  lang: Language;
  onUseHookInVideoStudio: (hook: ViralHookItem) => void;
}

export function ViralHookLibraryTab({
  lang,
  onUseHookInVideoStudio,
}: ViralHookLibraryTabProps) {
  const [hooks, setHooks] = useState<ViralHookItem[]>(() => loadAllViralHooks());
  const [industry, setIndustry] = useState<HookIndustry | "all">("all");
  const [goal, setGoal] = useState<HookGoal | "all">("all");
  const [query, setQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  // Add custom hook form
  const [newIndustry, setNewIndustry] = useState<HookIndustry>("fnb");
  const [newGoal, setNewGoal] = useState<HookGoal>("sales");
  const [newHook, setNewHook] = useState("");
  const [newBadge, setNewBadge] = useState("ƯU ĐÃI HÔM NAY");
  const [newScript, setNewScript] = useState("");
  const [newCta, setNewCta] = useState("Bấm Link Bio đặt hàng ngay");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hooks.filter((h) => {
      if (industry !== "all" && h.industry !== industry) return false;
      if (goal !== "all" && h.goal !== goal) return false;
      if (!q) return true;
      return (
        h.hookHeadline.toLowerCase().includes(q) ||
        h.scriptLines.some((l) => l.toLowerCase().includes(q)) ||
        h.priceBadge.toLowerCase().includes(q)
      );
    });
  }, [hooks, industry, goal, query]);

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHook.trim()) return;
    const lines = newScript
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const updated = saveCustomHook({
      industry: newIndustry,
      goal: newGoal,
      hookHeadline: newHook.trim(),
      priceBadge: newBadge.trim() || "HOT",
      scriptLines: lines.length ? lines : [newHook.trim()],
      ctaFooter: newCta.trim() || "Bấm Link Bio để đặt ngay",
      estDurationSec: Math.max(15, lines.length * 7),
    });
    setHooks(updated);
    setNewHook("");
    setNewScript("");
    setShowAdd(false);
  };

  const handleCopy = (h: ViralHookItem) => {
    const full = `${h.hookHeadline}\n\n${h.scriptLines.join("\n")}\n\n${h.ctaFooter}`;
    navigator.clipboard?.writeText(full).catch(() => {});
    setCopiedId(h.id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi"
                ? "Kho Kịch Bản & Hook 3 Giây Theo Ngành"
                : "Industry Viral Hook & Script Library"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Chọn mẫu mở đầu 3 giây theo ngành hàng và bấm 1 chạm để nạp thẳng vào phòng dựng Video AI.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Lưu mẫu Hook riêng</span>
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreateCustom}
          className="p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={newIndustry}
              onChange={(e) => setNewIndustry(e.target.value as HookIndustry)}
              className="min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              {(Object.keys(INDUSTRY_LABELS) as HookIndustry[]).map((k) => (
                <option key={k} value={k}>
                  {INDUSTRY_LABELS[k]}
                </option>
              ))}
            </select>
            <select
              value={newGoal}
              onChange={(e) => setNewGoal(e.target.value as HookGoal)}
              className="min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              {(Object.keys(GOAL_LABELS) as HookGoal[]).map((k) => (
                <option key={k} value={k}>
                  {GOAL_LABELS[k]}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newBadge}
              onChange={(e) => setNewBadge(e.target.value)}
              placeholder="Nhãn nổi bật (VD: CHỈ 149K)"
              className="min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <input
            type="text"
            required
            value={newHook}
            onChange={(e) => setNewHook(e.target.value)}
            placeholder="Câu Hook mở đầu 3 giây..."
            className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <textarea
            rows={3}
            value={newScript}
            onChange={(e) => setNewScript(e.target.value)}
            placeholder="Nội dung chi tiết từng câu (mỗi dòng 1 cảnh phụ đề)..."
            className="w-full p-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <div className="flex flex-col sm:flex-row gap-2 justify-between">
            <input
              type="text"
              value={newCta}
              onChange={(e) => setNewCta(e.target.value)}
              placeholder="Lời kêu gọi hành động (CTA)"
              className="flex-1 min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
            >
              Lưu vào Kho
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo từ khóa sản phẩm, ngành hàng..."
            className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
        <select
          value={industry}
          onChange={(e) => setIndustry(e.target.value as HookIndustry | "all")}
          className="min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="all">Tất cả ngành hàng ({hooks.length})</option>
          {(Object.keys(INDUSTRY_LABELS) as HookIndustry[]).map((k) => (
            <option key={k} value={k}>
              {INDUSTRY_LABELS[k]}
            </option>
          ))}
        </select>
        <select
          value={goal}
          onChange={(e) => setGoal(e.target.value as HookGoal | "all")}
          className="min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="all">Mọi mục tiêu</option>
          {(Object.keys(GOAL_LABELS) as HookGoal[]).map((k) => (
            <option key={k} value={k}>
              {GOAL_LABELS[k]}
            </option>
          ))}
        </select>
      </div>

      {/* Hook Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 flex flex-col justify-between gap-3"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 rounded">
                    {INDUSTRY_LABELS[item.industry]}
                  </span>
                  <span className="text-slate-500">{GOAL_LABELS[item.goal]}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-slate-500">~{item.estDurationSec}s</span>
                  {item.isCustom && (
                    <button
                      type="button"
                      onClick={() => setHooks(deleteCustomHook(item.id))}
                      aria-label="Xóa mẫu"
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                "{item.hookHeadline}"
              </h3>

              <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {item.scriptLines.map((line, i) => (
                  <p key={i}>• {line}</p>
                ))}
              </div>
              <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                CTA: {item.ctaFooter}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
              <button
                type="button"
                onClick={() => handleCopy(item)}
                className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 rounded-lg"
              >
                {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === item.id ? "Đã chép" : "Sao chép"}</span>
              </button>
              <button
                type="button"
                onClick={() => onUseHookInVideoStudio(item)}
                className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                <Film className="w-3.5 h-3.5" />
                <span>Nạp vào Video AI</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
