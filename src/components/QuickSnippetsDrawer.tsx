import React, { useEffect, useMemo, useState } from "react";
import { Check, ClipboardCopy, Plus, Search, Trash2, X } from "lucide-react";
import type { Language } from "../types/app";
import { normalizeVietnameseSearch } from "../utils/pinnedTools";
import {
  hydrateSnippetText,
  loadQuickSnippets,
  saveQuickSnippets,
  type QuickSnippetItem,
} from "../utils/quickSnippets";

interface QuickSnippetsDrawerProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
  onCopied?: (title: string) => void;
}

export function QuickSnippetsDrawer({
  open,
  lang,
  onClose,
  onCopied,
}: QuickSnippetsDrawerProps) {
  const [items, setItems] = useState<QuickSnippetItem[]>(() => loadQuickSnippets());
  const [query, setQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<QuickSnippetItem["category"]>("Chốt đơn");
  const [newBody, setNewBody] = useState("");

  useEffect(() => {
    if (open) setItems(loadQuickSnippets());
  }, [open]);

  const filtered = useMemo(() => {
    const q = normalizeVietnameseSearch(query);
    if (!q) return items;
    return items.filter(
      (i) =>
        normalizeVietnameseSearch(i.title).includes(q) ||
        normalizeVietnameseSearch(i.body).includes(q) ||
        normalizeVietnameseSearch(i.category).includes(q),
    );
  }, [items, query]);

  if (!open) return null;

  const handleCopy = async (item: QuickSnippetItem) => {
    const hydrated = hydrateSnippetText(item.body);
    try {
      await navigator.clipboard.writeText(hydrated);
      setCopiedId(item.id);
      onCopied?.(item.title);
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;
    const created: QuickSnippetItem = {
      id: `custom-${Date.now()}`,
      category: newCategory,
      title: newTitle.trim(),
      body: newBody.trim(),
    };
    const next = [created, ...items];
    setItems(next);
    saveQuickSnippets(next);
    setNewTitle("");
    setNewBody("");
    setShowAdd(false);
  };

  const handleDelete = (id: string) => {
    const next = items.filter((i) => i.id !== id);
    setItems(next);
    saveQuickSnippets(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <ClipboardCopy className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {lang === "vi" ? "Kho Mẫu Copy Nhanh (Zalo / FB)" : "Quick Copy Snippets"}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {lang === "vi"
                  ? "Chạm 1 cái copy ngay · Tự điền Hotline & VietQR từ Brand Kit."
                  : "1-tap copy · Auto-fills Brand Kit & VietQR details."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === "vi" ? "Tìm mẫu (vd: vietqr, ship, 5 sao)..." : "Search snippets..."}
                className="w-full min-h-[38px] pl-8 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="min-h-[38px] px-3 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 rounded-lg inline-flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Thêm mẫu" : "Add"}</span>
            </button>
          </div>

          {showAdd && (
            <form
              onSubmit={handleAdd}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2"
            >
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Tên mẫu ngắn..."
                  className="col-span-2 min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as QuickSnippetItem["category"])}
                  className="min-h-[36px] px-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="Chốt đơn">Chốt đơn</option>
                  <option value="Thanh toán">Thanh toán</option>
                  <option value="CSKH">CSKH</option>
                  <option value="Khác">Khác</option>
                </select>
              </div>
              <textarea
                rows={3}
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="Nội dung mẫu... (Có thể dùng {{brandName}}, {{hotline}}, {{accountNo}})"
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="min-h-[34px] px-3 text-xs text-slate-600 dark:text-slate-300"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[34px] px-3.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  Lưu mẫu
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filtered.map((item) => {
            const preview = hydrateSnippetText(item.body);
            const isCopied = copiedId === item.id;
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                      {item.category}
                    </span>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!item.isSystem && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label="Delete snippet"
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopy(item)}
                      className={`min-h-[34px] px-3 text-xs font-semibold rounded-lg inline-flex items-center gap-1 transition-colors ${
                        isCopied
                          ? "bg-emerald-600 text-white"
                          : "bg-blue-600 hover:bg-blue-700 text-white"
                      }`}
                    >
                      {isCopied ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                      <span>{isCopied ? "Đã copy!" : "Copy"}</span>
                    </button>
                  </div>
                </div>
                <pre className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400 whitespace-pre-wrap font-sans bg-slate-50 dark:bg-slate-900 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                  {preview}
                </pre>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
