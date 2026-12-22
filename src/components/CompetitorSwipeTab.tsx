import React, { useMemo, useState } from "react";
import { ExternalLink, Film, Plus, Search, Trash2 } from "lucide-react";
import type { Language } from "../types/app";
import {
  loadCompetitorSwipes,
  saveCompetitorSwipes,
  type CompetitorSwipeItem,
  type SwipeTag,
} from "../utils/internalSuitePack3";
import type { ViralHookItem } from "../utils/growthUtilitiesPack2";

interface CompetitorSwipeTabProps {
  lang: Language;
  onCloneToVideoStudio?: (hook: ViralHookItem) => void;
}

const ALL_TAGS: SwipeTag[] = [
  "Hook mạnh",
  "Ưu đãi tốt",
  "Góc quay đẹp",
  "Caption chốt sale",
  "Định giá",
];

export function CompetitorSwipeTab({ lang, onCloneToVideoStudio }: CompetitorSwipeTabProps) {
  const [items, setItems] = useState<CompetitorSwipeItem[]>(() => loadCompetitorSwipes());
  const [search, setSearch] = useState("");
  const [selectedTag, setSelectedTag] = useState<SwipeTag | "ALL">("ALL");
  const [showForm, setShowForm] = useState(false);

  const [competitorName, setCompetitorName] = useState("");
  const [platform, setPlatform] = useState<CompetitorSwipeItem["platform"]>("TikTok");
  const [title, setTitle] = useState("");
  const [hookObserved, setHookObserved] = useState("");
  const [pricingNote, setPricingNote] = useState("");
  const [takeaway, setTakeaway] = useState("");
  const [referenceUrl, setReferenceUrl] = useState("");
  const [formTags, setFormTags] = useState<SwipeTag[]>(["Hook mạnh"]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      const matchTag = selectedTag === "ALL" || it.tags.includes(selectedTag);
      const matchQ =
        !q ||
        `${it.competitorName} ${it.title} ${it.hookObserved} ${it.takeaway} ${it.pricingNote}`
          .toLowerCase()
          .includes(q);
      return matchTag && matchQ;
    });
  }, [items, search, selectedTag]);

  const handleToggleFormTag = (tag: SwipeTag) => {
    setFormTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleAddSwipe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!competitorName.trim() || !title.trim()) return;
    const entry: CompetitorSwipeItem = {
      id: `sw-${Date.now()}`,
      competitorName: competitorName.trim(),
      platform,
      title: title.trim(),
      hookObserved: hookObserved.trim() || title.trim(),
      pricingNote: pricingNote.trim() || "Chưa ghi chú giá",
      takeaway: takeaway.trim() || "Nhân bản theo góc quay & thông điệp riêng của thương hiệu.",
      referenceUrl: referenceUrl.trim() || undefined,
      tags: formTags.length > 0 ? formTags : ["Hook mạnh"],
      savedAt: "Vừa lưu",
    };
    const next = [entry, ...items];
    setItems(next);
    saveCompetitorSwipes(next);
    setCompetitorName("");
    setTitle("");
    setHookObserved("");
    setPricingNote("");
    setTakeaway("");
    setReferenceUrl("");
    setShowForm(false);
  };

  const handleDelete = (id: string) => {
    const next = items.filter((it) => it.id !== id);
    setItems(next);
    saveCompetitorSwipes(next);
  };

  const handleClone = (item: CompetitorSwipeItem) => {
    if (!onCloneToVideoStudio) return;
    onCloneToVideoStudio({
      id: `clone-${item.id}`,
      industry: "fnb",
      goal: "sales",
      hookHeadline: item.hookObserved.replace(/[“”"]/g, ""),
      priceBadge: item.pricingNote.slice(0, 26),
      scriptLines: [
        item.hookObserved.replace(/[“”"]/g, ""),
        item.takeaway,
        "Trải nghiệm phiên bản nâng cấp của shop mình ngay hôm nay!",
      ],
      ctaFooter: "Bấm Link Bio hoặc nhắn tin nhận ưu đãi riêng",
      estDurationSec: 30,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {lang === "vi" ? "Thư Viện Theo Dõi Đối Thủ (Swipe File)" : "Competitor Swipe File"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Lưu mẫu video thắng lớn, bảng giá và hook hay của đối thủ để team phân tích & nhân bản sang Video AI 1 chạm.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{showForm ? "Đóng biểu mẫu" : "Lưu mẫu đối thủ mới"}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleAddSwipe}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={competitorName}
              onChange={(e) => setCompetitorName(e.target.value)}
              placeholder="Tên shop / kênh đối thủ..."
              className="min-h-[40px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as CompetitorSwipeItem["platform"])}
              className="min-h-[40px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              <option value="TikTok">TikTok</option>
              <option value="Facebook">Facebook</option>
              <option value="Instagram">Instagram</option>
              <option value="Shopee / Web">Shopee / Web</option>
            </select>
            <input
              type="text"
              value={pricingNote}
              onChange={(e) => setPricingNote(e.target.value)}
              placeholder="Mức giá & ưu đãi họ đang chạy..."
              className="min-h-[40px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mô tả ngắn bài đăng / video nổi bật..."
              className="min-h-[40px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <input
              type="text"
              value={hookObserved}
              onChange={(e) => setHookObserved(e.target.value)}
              placeholder="Câu Hook 3 giây đầu họ dùng..."
              className="min-h-[40px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <textarea
            rows={2}
            value={takeaway}
            onChange={(e) => setTakeaway(e.target.value)}
            placeholder="Bài học rút ra & cách shop mình làm tốt hơn..."
            className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {ALL_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleToggleFormTag(tag)}
                  className={`min-h-[32px] px-2.5 text-[11px] font-medium rounded-md border ${
                    formTags.includes(tag)
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 rounded-lg"
            >
              Lưu vào thư viện
            </button>
          </div>
        </form>
      )}

      {/* Search + Tag Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm đối thủ, câu hook hoặc mức giá..."
            className="w-full min-h-[40px] pl-9 pr-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setSelectedTag("ALL")}
            className={`min-h-[32px] px-2.5 text-xs font-medium rounded-md whitespace-nowrap ${
              selectedTag === "ALL"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Tất cả ({items.length})
          </button>
          {ALL_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(tag)}
              className={`min-h-[32px] px-2.5 text-xs font-medium rounded-md whitespace-nowrap ${
                selectedTag === tag
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Swipe Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {item.competitorName}
                </span>
                <span className="shrink-0">
                  {item.platform} · {item.savedAt}
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                {item.title}
              </h3>
              <p className="text-xs text-blue-700 dark:text-blue-400 font-medium leading-relaxed">
                Hook: {item.hookObserved}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {item.takeaway}
              </p>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                Giá tham chiếu: <strong className="text-slate-800 dark:text-slate-200">{item.pricingNote}</strong>
              </div>
              <div className="text-[11px] text-slate-500">
                {item.tags.join(" · ")}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {onCloneToVideoStudio && (
                <button
                  type="button"
                  onClick={() => handleClone(item)}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Nhân bản sang Video AI</span>
                </button>
              )}
              <div className="flex items-center gap-1.5 ml-auto">
                {item.referenceUrl && (
                  <a
                    href={item.referenceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-500 hover:text-blue-600"
                    aria-label="Mở link tham khảo"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-400 hover:text-red-600"
                  aria-label="Xóa mẫu"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
