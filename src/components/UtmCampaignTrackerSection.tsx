import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Link2,
  MousePointerClick,
  Plus,
  ShoppingBag,
  Trash2,
  TrendingUp,
} from "lucide-react";
import type { Language } from "../types/app";
import {
  buildUtmUrl,
  loadUtmLinks,
  saveUtmLinks,
  type UtmCampaignLink,
  type UtmPlatform,
} from "../utils/mediaVaultAndPolicy";
import { formatVnd } from "../utils/productCatalog";

interface UtmCampaignTrackerSectionProps {
  lang: Language;
}

const PLATFORM_OPTIONS: Array<{ id: UtmPlatform; label: string }> = [
  { id: "tiktok", label: "TikTok" },
  { id: "facebook", label: "Facebook" },
  { id: "youtube", label: "YouTube" },
  { id: "zalo", label: "Zalo OA" },
  { id: "instagram", label: "Instagram" },
];

export function UtmCampaignTrackerSection({ lang }: UtmCampaignTrackerSectionProps) {
  const [links, setLinks] = useState<UtmCampaignLink[]>(() => loadUtmLinks());
  const [title, setTitle] = useState("");
  const [baseUrl, setBaseUrl] = useState(() =>
    typeof window !== "undefined"
      ? `${window.location.origin}/?portal=order`
      : "https://socialflow-v1-1.vercel.app/?portal=order",
  );
  const [platform, setPlatform] = useState<UtmPlatform>("tiktok");
  const [medium, setMedium] = useState("short_video");
  const [campaign, setCampaign] = useState("chien_dich_thang_12");
  const [contentTag, setContentTag] = useState("video_hook_1");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const previewUrl = useMemo(
    () => buildUtmUrl(baseUrl, platform, medium, campaign, contentTag),
    [baseUrl, platform, medium, campaign, contentTag],
  );

  const totals = useMemo(() => {
    const clicks = links.reduce((s, l) => s + l.clicks, 0);
    const leads = links.reduce((s, l) => s + l.leads, 0);
    const orders = links.reduce((s, l) => s + l.orders, 0);
    const revenueVnd = links.reduce((s, l) => s + l.revenueVnd, 0);
    const cr = clicks > 0 ? ((orders / clicks) * 100).toFixed(1) : "0.0";
    return { clicks, leads, orders, revenueVnd, cr };
  }, [links]);

  const commitLinks = (next: UtmCampaignLink[]) => {
    setLinks(next);
    saveUtmLinks(next);
  };

  const handleCreateLink = (e: React.FormEvent) => {
    e.preventDefault();
    const item: UtmCampaignLink = {
      id: `utm-${Date.now()}`,
      title: title.trim() || `${platform.toUpperCase()} · ${campaign || "Chiến dịch mới"}`,
      baseUrl,
      platform,
      medium,
      campaign,
      contentTag,
      fullUrl: previewUrl,
      clicks: 0,
      leads: 0,
      orders: 0,
      revenueVnd: 0,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    commitLinks([item, ...links]);
    setTitle("");
  };

  const handleIncrementMetric = (
    id: string,
    field: "clicks" | "leads" | "orders",
    revenueDelta = 0,
  ) => {
    commitLinks(
      links.map((l) =>
        l.id === id
          ? {
              ...l,
              [field]: l[field] + 1,
              revenueVnd: l.revenueVnd + revenueDelta,
            }
          : l,
      ),
    );
  };

  const handleCopy = (id: string, url: string) => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Link2 className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi"
                ? "Báo cáo hiệu quả Link & Chiến dịch (UTM Tracker)"
                : "Campaign Link Attribution (UTM Tracker)"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Gắn mã theo dõi riêng cho từng video TikTok, Reels hay bài viết Facebook để đo chính xác kênh nào ra đơn mạnh nhất.
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
          <div className="text-[11px] text-slate-500">Tổng lượt nhấp (Clicks)</div>
          <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
            {totals.clicks.toLocaleString("vi-VN")}
          </div>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
          <div className="text-[11px] text-slate-500">Khách hỏi / Nhắn tin</div>
          <div className="text-lg font-bold font-mono tabular-nums text-blue-600 mt-0.5">
            {totals.leads.toLocaleString("vi-VN")}
          </div>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
          <div className="text-[11px] text-slate-500">Đơn chốt (Tỷ lệ {totals.cr}%)</div>
          <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 mt-0.5">
            {totals.orders.toLocaleString("vi-VN")} đơn
          </div>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
          <div className="text-[11px] text-slate-500">Doanh thu ghi nhận</div>
          <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
            {formatVnd(totals.revenueVnd)}
          </div>
        </div>
      </div>

      {/* Create New UTM Link Form */}
      <form
        onSubmit={handleCreateLink}
        className="p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tên video / bài viết (VD: Video 30s giới thiệu combo)"
            className="min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg sm:col-span-2"
          />
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value as UtmPlatform)}
            className="min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            {PLATFORM_OPTIONS.map((p) => (
              <option key={p.id} value={p.id}>
                Kênh: {p.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={campaign}
            onChange={(e) => setCampaign(e.target.value)}
            placeholder="Mã chiến dịch (utm_campaign)"
            className="min-h-[40px] px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="Link đích (Mini-Shop, Landing, Zalo...)"
            className="min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg sm:col-span-2"
          />
          <input
            type="text"
            value={contentTag}
            onChange={(e) => setContentTag(e.target.value)}
            placeholder="Thẻ nội dung (VD: hook_gia_149k)"
            className="min-h-[40px] px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
          <code className="text-[11px] font-mono text-blue-700 dark:text-blue-300 truncate block max-w-full">
            {previewUrl}
          </code>
          <button
            type="submit"
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo Link UTM</span>
          </button>
        </div>
      </form>

      {/* Campaign Performance Table (Mobile Card List + Desktop Table) */}
      <div className="space-y-2.5">
        {links.map((item) => {
          const cr = item.clicks > 0 ? ((item.orders / item.clicks) * 100).toFixed(1) : "0.0";
          return (
            <div
              key={item.id}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {item.platform}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {item.title}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">{item.createdAt}</span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 truncate">{item.fullUrl}</div>
              </div>

              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                  <span title="Clicks" className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                    <MousePointerClick className="w-3.5 h-3.5 text-slate-400" />
                    {item.clicks}
                  </span>
                  <span title="Đơn chốt" className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                    <ShoppingBag className="w-3.5 h-3.5" />
                    {item.orders} ({cr}%)
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {formatVnd(item.revenueVnd)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleIncrementMetric(item.id, "clicks")}
                    className="min-h-[34px] px-2 py-1 text-[11px] font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-md"
                    title="Ghi nhận +1 Click"
                  >
                    +1 Click
                  </button>
                  <button
                    type="button"
                    onClick={() => handleIncrementMetric(item.id, "orders", 350_000)}
                    className="min-h-[34px] px-2 py-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md inline-flex items-center gap-1"
                    title="Ghi nhận +1 Đơn (350k)"
                  >
                    <TrendingUp className="w-3 h-3" />
                    <span>+1 Đơn</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, item.fullUrl)}
                    className="min-h-[34px] px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md inline-flex items-center gap-1"
                  >
                    {copiedId === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId === item.id ? "Đã chép" : "Chép"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => commitLinks(links.filter((l) => l.id !== item.id))}
                    aria-label="Xóa link UTM"
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-400 hover:text-red-600 rounded-md"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
