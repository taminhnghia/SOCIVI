import React, { useMemo, useState } from "react";
import { Check, Copy, Plus, QrCode, Search, Trash2 } from "lucide-react";
import type { Language } from "../types/app";
import {
  interpolatePlaybookText,
  loadSalesPlaybook,
  saveSalesPlaybook,
  type PlaybookStage,
  type SalesPlaybookSnippet,
} from "../utils/internalSuitePack3";
import { loadBankVietQrConfig, renderVietQrDataUrl } from "../utils/vietQrGenerator";

interface SalesPlaybookTabProps {
  lang: Language;
}

const STAGE_LABELS: Record<PlaybookStage, string> = {
  pricing: "Báo giá & Giao hàng",
  objection: "Xử lý từ chối",
  closing: "Chốt đơn & Chuyển khoản",
  aftercare: "Chăm sóc sau bán",
};

export function SalesPlaybookTab({ lang }: SalesPlaybookTabProps) {
  const [snippets, setSnippets] = useState<SalesPlaybookSnippet[]>(() => loadSalesPlaybook());
  const [stageFilter, setStageFilter] = useState<PlaybookStage | "all">("all");
  const [query, setQuery] = useState("");
  const [customerName, setCustomerName] = useState("Chị Minh");
  const [productName, setProductName] = useState("Combo Sản Phẩm Chủ Lực");
  const [priceText, setPriceText] = useState("249.000đ");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrPreview, setQrPreview] = useState<{ title: string; dataUrl: string; bankInfo: string } | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [newShortcut, setNewShortcut] = useState("/");
  const [newTitle, setNewTitle] = useState("");
  const [newStage, setNewStage] = useState<PlaybookStage>("objection");
  const [newBody, setNewBody] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snippets.filter((s) => {
      const matchStage = stageFilter === "all" || s.stage === stageFilter;
      const matchQ =
        !q ||
        s.shortcut.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.body.toLowerCase().includes(q);
      return matchStage && matchQ;
    });
  }, [snippets, stageFilter, query]);

  const handleCopySnippet = (snippet: SalesPlaybookSnippet) => {
    const rendered = interpolatePlaybookText(snippet.body, {
      customerName,
      productName,
      priceText,
    });
    void navigator.clipboard?.writeText(rendered);
    setCopiedId(snippet.id);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const handleGenerateQrForSnippet = async (snippet: SalesPlaybookSnippet) => {
    const numericPrice = Number(priceText.replace(/\D/g, "")) || 0;
    const bankCfg = loadBankVietQrConfig();
    const res = await renderVietQrDataUrl({
      cfg: bankCfg,
      amountVnd: numericPrice,
      description: `THANH TOAN ${customerName}`.slice(0, 36),
      width: 220,
    });
    setQrPreview({
      title: `${snippet.title} · ${customerName}`,
      dataUrl: res.dataUrl,
      bankInfo: `${bankCfg.bankShortName} · ${bankCfg.accountNo} · ${bankCfg.accountName}`,
    });
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;
    const cleanShortcut = newShortcut.trim().startsWith("/")
      ? newShortcut.trim().toLowerCase()
      : `/${newShortcut.trim().toLowerCase() || "mau"}`;
    const nextItem: SalesPlaybookSnippet = {
      id: `pb-custom-${Date.now()}`,
      shortcut: cleanShortcut,
      title: newTitle.trim(),
      stage: newStage,
      body: newBody.trim(),
      isCustom: true,
    };
    const next = [nextItem, ...snippets];
    setSnippets(next);
    saveSalesPlaybook(next);
    setNewShortcut("/");
    setNewTitle("");
    setNewBody("");
    setShowAdd(false);
  };

  const handleDeleteCustom = (id: string) => {
    const next = snippets.filter((s) => s.id !== id);
    setSnippets(next);
    saveSalesPlaybook(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {lang === "vi" ? "Kho Kịch Bản Chốt Sales & Xử Lý Từ Chối Nhanh" : "Sales Quick-Reply Playbook"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Gõ phím tắt (/gia, /ship, /che-dat...) để điền sẵn tên khách + sản phẩm + VietQR và Copy 1 chạm cho nhân viên trực page.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{showAdd ? "Đóng form" : "Thêm mẫu trả lời"}</span>
        </button>
      </div>

      {/* Live Variable Auto-Fill Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Tên khách hàng ({"{{ten_khach}}"})
          </label>
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="w-full min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Sản phẩm đang tư vấn ({"{{san_pham}}"})
          </label>
          <input
            type="text"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            className="w-full min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Giá ưu đãi ({"{{gia}}"})
          </label>
          <input
            type="text"
            value={priceText}
            onChange={(e) => setPriceText(e.target.value)}
            className="w-full min-h-[38px] px-3 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAddCustom}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={newShortcut}
              onChange={(e) => setNewShortcut(e.target.value)}
              placeholder="Phím tắt (VD: /baohanh)"
              className="min-h-[38px] px-3 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Tên tình huống chốt đơn..."
              className="min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <select
              value={newStage}
              onChange={(e) => setNewStage(e.target.value as PlaybookStage)}
              className="min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              {(Object.keys(STAGE_LABELS) as PlaybookStage[]).map((st) => (
                <option key={st} value={st}>
                  {STAGE_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={3}
            required
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            placeholder="Nội dung trả lời (có thể dùng {{ten_khach}}, {{san_pham}}, {{gia}})..."
            className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <button
            type="submit"
            className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 rounded-lg"
          >
            Lưu mẫu trả lời nhanh
          </button>
        </form>
      )}

      {/* Search & Stage Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Gõ /gia, /che-dat, /ship hoặc tìm theo nội dung..."
            className="w-full min-h-[40px] pl-9 pr-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setStageFilter("all")}
            className={`min-h-[32px] px-2.5 text-xs font-medium rounded-md whitespace-nowrap ${
              stageFilter === "all"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Tất cả ({snippets.length})
          </button>
          {(Object.keys(STAGE_LABELS) as PlaybookStage[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStageFilter(st)}
              className={`min-h-[32px] px-2.5 text-xs font-medium rounded-md whitespace-nowrap ${
                stageFilter === st
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {STAGE_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      {/* Optional Instant VietQR Card */}
      {qrPreview && (
        <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={qrPreview.dataUrl}
              alt="VietQR chốt đơn"
              className="w-24 h-24 rounded-lg bg-white p-1 border border-slate-200"
            />
            <div className="space-y-1 text-xs">
              <div className="font-bold text-slate-900 dark:text-white">{qrPreview.title}</div>
              <div className="font-mono text-slate-600 dark:text-slate-300">{qrPreview.bankInfo}</div>
              <a
                href={qrPreview.dataUrl}
                download={`vietqr-${customerName.replace(/\s+/g, "-").toLowerCase()}.png`}
                className="inline-block text-blue-700 dark:text-blue-400 font-semibold hover:underline"
              >
                Tải ảnh VietQR gửi khách (.PNG)
              </a>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setQrPreview(null)}
            className="text-xs text-slate-500 hover:text-slate-900"
          >
            Đóng QR
          </button>
        </div>
      )}

      {/* Snippets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.map((item) => {
          const previewText = interpolatePlaybookText(item.body, {
            customerName,
            productName,
            priceText,
          });
          return (
            <div
              key={item.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                    {item.shortcut}
                  </span>
                  <span className="text-[11px] text-slate-500">{STAGE_LABELS[item.stage]}</span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.title}</h3>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {previewText}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopySnippet(item)}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 rounded-lg whitespace-nowrap"
                  >
                    {copiedId === item.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === item.id ? "Đã Copy" : "Copy 1 chạm"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleGenerateQrForSnippet(item)}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 rounded-lg whitespace-nowrap"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Kèm VietQR</span>
                  </button>
                </div>
                {item.isCustom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustom(item.id)}
                    aria-label="Xóa mẫu"
                    className="text-slate-400 hover:text-red-600 p-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
