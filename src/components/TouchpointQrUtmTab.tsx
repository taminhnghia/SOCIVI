import React, { useMemo, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Link2, Plus, QrCode, Trash2 } from "lucide-react";
import type { Language } from "../types/app";
import { loadWhiteLabelBrandConfig } from "../utils/brandConfig";

interface TouchpointQrUtmTabProps {
  lang: Language;
}

const TOUCHPOINT_KEY = "socialflow_touchpoint_qr_v1";

interface TouchpointItem {
  id: string;
  label: string;
  channelType: "Standee Tại Quán" | "Hộp Giao Hàng" | "Bio TikTok" | "Zalo OA" | "Facebook Group" | "Tờ Rơi";
  baseUrl: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  ctaHeadline: string;
  scansLogged: number;
  ordersLogged: number;
}

const DEFAULT_TOUCHPOINTS: TouchpointItem[] = [
  {
    id: "tp-1",
    label: "Standee Quầy Thu Ngân Q1",
    channelType: "Standee Tại Quán",
    baseUrl: "https://socialflow.vn/menu",
    utmSource: "offline_store",
    utmMedium: "standee_qr",
    utmCampaign: "khai_truong_t12",
    ctaHeadline: "QUÉT QR NHẬN VOUCHER 30K NGAY TẠI QUẦY",
    scansLogged: 142,
    ordersLogged: 38,
  },
  {
    id: "tp-2",
    label: "Thẻ Cảm Ơn Trong Hộp Ship COD",
    channelType: "Hộp Giao Hàng",
    baseUrl: "https://socialflow.vn/vip",
    utmSource: "package_insert",
    utmMedium: "thankyou_card",
    utmCampaign: "mua_lai_lan_2",
    ctaHeadline: "QUÉT ĐỂ KÍCH HOẠT BẢO HÀNH & GIẢM 15% ĐƠN SAU",
    scansLogged: 215,
    ordersLogged: 64,
  },
  {
    id: "tp-3",
    label: "Link Bio Kênh TikTok Chính",
    channelType: "Bio TikTok",
    baseUrl: "https://socialflow.vn/shop",
    utmSource: "tiktok",
    utmMedium: "bio_link",
    utmCampaign: "video_viral_t12",
    ctaHeadline: "ĐẶT HÀNG NHANH GIÁ ƯU ĐÃI ĐỘC QUYỀN TIKTOK",
    scansLogged: 490,
    ordersLogged: 82,
  },
];

function loadTouchpoints(): TouchpointItem[] {
  if (typeof window === "undefined") return DEFAULT_TOUCHPOINTS;
  try {
    const raw = window.localStorage.getItem(TOUCHPOINT_KEY);
    if (!raw) return DEFAULT_TOUCHPOINTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_TOUCHPOINTS;
  } catch {
    return DEFAULT_TOUCHPOINTS;
  }
}

function buildTrackedUrl(tp: TouchpointItem): string {
  try {
    const url = new URL(tp.baseUrl.startsWith("http") ? tp.baseUrl : `https://${tp.baseUrl}`);
    if (tp.utmSource) url.searchParams.set("utm_source", tp.utmSource);
    if (tp.utmMedium) url.searchParams.set("utm_medium", tp.utmMedium);
    if (tp.utmCampaign) url.searchParams.set("utm_campaign", tp.utmCampaign);
    return url.toString();
  } catch {
    return tp.baseUrl;
  }
}

export function TouchpointQrUtmTab({ lang }: TouchpointQrUtmTabProps) {
  const brand = loadWhiteLabelBrandConfig();
  const [items, setItems] = useState<TouchpointItem[]>(() => loadTouchpoints());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [renderingPosterId, setRenderingPosterId] = useState<string | null>(null);

  // Add form state
  const [label, setLabel] = useState("");
  const [channelType, setChannelType] = useState<TouchpointItem["channelType"]>("Standee Tại Quán");
  const [baseUrl, setBaseUrl] = useState(brand.websiteUrl || "https://socialflow.vn/order");
  const [utmCampaign, setUtmCampaign] = useState("sale_cuoi_nam");
  const [ctaHeadline, setCtaHeadline] = useState("QUÉT MÃ QR NHẬN ƯU ĐÃI ĐỘC QUYỀN HÔM NAY");

  const persist = (next: TouchpointItem[]) => {
    setItems(next);
    try {
      window.localStorage.setItem(TOUCHPOINT_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const totals = useMemo(() => {
    const scans = items.reduce((sum, x) => sum + x.scansLogged, 0);
    const orders = items.reduce((sum, x) => sum + x.ordersLogged, 0);
    const best = [...items].sort((a, b) => b.ordersLogged - a.ordersLogged)[0];
    return {
      scans,
      orders,
      cvr: scans > 0 ? (orders / scans) * 100 : 0,
      bestLabel: best ? best.label : "Chưa có dữ liệu",
    };
  }, [items]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    const slugMap: Record<TouchpointItem["channelType"], { s: string; m: string }> = {
      "Standee Tại Quán": { s: "offline_store", m: "standee_qr" },
      "Hộp Giao Hàng": { s: "package_insert", m: "box_qr" },
      "Bio TikTok": { s: "tiktok", m: "bio_link" },
      "Zalo OA": { s: "zalo_oa", m: "oa_menu" },
      "Facebook Group": { s: "fb_group", m: "seed_post" },
      "Tờ Rơi": { s: "flyer", m: "local_qr" },
    };
    const nextItem: TouchpointItem = {
      id: `tp-${Date.now()}`,
      label: label.trim(),
      channelType,
      baseUrl: baseUrl.trim() || "https://socialflow.vn",
      utmSource: slugMap[channelType].s,
      utmMedium: slugMap[channelType].m,
      utmCampaign: utmCampaign.trim().replace(/\s+/g, "_") || "campaign",
      ctaHeadline: ctaHeadline.trim() || "QUÉT QR ĐỂ ĐẶT HÀNG NGAY",
      scansLogged: 0,
      ordersLogged: 0,
    };
    persist([nextItem, ...items]);
    setLabel("");
  };

  const bumpCounter = (id: string, field: "scansLogged" | "ordersLogged", delta: number) => {
    persist(
      items.map((x) => (x.id === id ? { ...x, [field]: Math.max(0, x[field] + delta) } : x)),
    );
  };

  const handleCopyUrl = async (tp: TouchpointItem) => {
    try {
      await navigator.clipboard.writeText(buildTrackedUrl(tp));
      setCopiedId(tp.id);
      window.setTimeout(() => setCopiedId((p) => (p === tp.id ? null : p)), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadStandeePoster = async (tp: TouchpointItem) => {
    setRenderingPosterId(tp.id);
    try {
      const tracked = buildTrackedUrl(tp);
      const qrDataUrl = await QRCode.toDataURL(tracked, {
        width: 560,
        margin: 1,
        color: { dark: "#0F172A", light: "#FFFFFF" },
      });
      const qrImg = await new Promise<HTMLImageElement>((resolve) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.src = qrDataUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Clean Navy + White Standee Poster
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(0, 0, 1080, 1350);

      ctx.fillStyle = "#38BDF8";
      ctx.textAlign = "center";
      ctx.font = "700 28px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText((brand.brandName || "SocialFlow Official").toUpperCase(), 540, 104);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 48px 'Plus Jakarta Sans', sans-serif";
      const words = tp.ctaHeadline.split(/\s+/);
      let line = "";
      let y = 188;
      let count = 0;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > 900 && line) {
          ctx.fillText(line, 540, y);
          count += 1;
          if (count >= 2) break;
          line = word;
          y += 60;
        } else {
          line = test;
        }
      }
      if (line && count < 2) ctx.fillText(line, 540, y);

      // Center White QR Card
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(190, 320, 700, 740, 36);
      ctx.fill();

      ctx.drawImage(qrImg, 260, 380, 560, 560);

      ctx.fillStyle = "#0F172A";
      ctx.font = "700 28px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(`Điểm chạm: ${tp.label}`, 540, 996);

      ctx.fillStyle = "#94A3B8";
      ctx.font = "600 24px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(`Kênh: ${tp.channelType} · Chiến dịch: ${tp.utmCampaign}`, 540, 1146);
      ctx.fillStyle = "#E2E8F0";
      ctx.font = "700 28px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(`Hotline hỗ trợ: ${brand.hotline || "0909 000 888"}`, 540, 1210);

      const link = document.createElement("a");
      link.download = `poster-qr-${tp.utmSource}-${tp.utmCampaign}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } finally {
      setRenderingPosterId(null);
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ["Điểm chạm", "Kênh", "Link UTM đầy đủ", "Lượt quét/click", "Số đơn ghi nhận", "Tỷ lệ chốt (%)"],
      ...items.map((tp) => {
        const cvr = tp.scansLogged > 0 ? ((tp.ordersLogged / tp.scansLogged) * 100).toFixed(1) : "0";
        return [
          `"${tp.label.replace(/"/g, '""')}"`,
          `"${tp.channelType}"`,
          `"${buildTrackedUrl(tp)}"`,
          String(tp.scansLogged),
          String(tp.ordersLogged),
          cvr,
        ];
      }),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `do-luong-kenh-qr-utm-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Link2 className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              {lang === "vi"
                ? "Trung Tâm Link UTM & Poster QR Đo Kênh Bán Hàng"
                : "Campaign UTM Links & Printable QR Touchpoints"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tạo bộ link UTM và Poster QR in Standee/Hộp giao hàng riêng cho từng điểm chạm để biết chính xác kênh nào ra đơn tốt nhất.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg whitespace-nowrap shrink-0 self-start"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Xuất báo cáo kênh CSV</span>
        </button>
      </div>

      {/* 3 KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tổng lượt quét QR / Click UTM</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {totals.scans.toLocaleString("vi-VN")}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Trên {items.length} điểm chạm đang triển khai
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tổng đơn & Tỷ lệ chuyển đổi</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {totals.orders} đơn ({totals.cvr.toFixed(1)}%)
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Hiệu suất chuyển đổi trung bình toàn kênh
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Điểm chạm mang lại nhiều đơn nhất</p>
          <p className="mt-1.5 text-sm font-bold text-blue-700 dark:text-blue-400 truncate">
            {totals.bestLabel}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Gợi ý nhân bản điểm chạm này sang chi nhánh khác
          </p>
        </div>
      </div>

      {/* Add Touchpoint Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
      >
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Tạo điểm chạm QR & Link UTM mới
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            placeholder="Tên điểm chạm (VD: Standee Quán Q7)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <select
            value={channelType}
            onChange={(e) => setChannelType(e.target.value as TouchpointItem["channelType"])}
            className="min-h-[40px] px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          >
            <option value="Standee Tại Quán">Standee Tại Quán</option>
            <option value="Hộp Giao Hàng">Hộp Giao Hàng / Thẻ Cảm Ơn</option>
            <option value="Bio TikTok">Bio TikTok</option>
            <option value="Zalo OA">Zalo OA</option>
            <option value="Facebook Group">Facebook Group</option>
            <option value="Tờ Rơi">Tờ Rơi Khu Vực</option>
          </select>
          <input
            type="url"
            placeholder="Link đích (Website / Mini-Shop)"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            className="min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <input
            type="text"
            placeholder="Mã chiến dịch UTM"
            value={utmCampaign}
            onChange={(e) => setUtmCampaign(e.target.value)}
            className="min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="Câu kêu gọi in trên Poster QR (CTA)..."
            value={ctaHeadline}
            onChange={(e) => setCtaHeadline(e.target.value)}
            className="flex-1 min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <button
            type="submit"
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo điểm chạm</span>
          </button>
        </div>
      </form>

      {/* Touchpoints Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Điểm chạm · Link UTM</th>
                <th className="py-2.5 px-2 font-medium text-right">Quét / Click</th>
                <th className="py-2.5 px-2 font-medium text-right">Đơn · Tỷ lệ chốt</th>
                <th className="py-2.5 pl-2 text-right">Xuất Poster QR & Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((tp) => {
                const trackedUrl = buildTrackedUrl(tp);
                const cvr = tp.scansLogged > 0 ? (tp.ordersLogged / tp.scansLogged) * 100 : 0;
                return (
                  <tr key={tp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-3 max-w-sm">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {tp.label} · <span className="font-normal text-slate-500">{tp.channelType}</span>
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        {trackedUrl}
                      </p>
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 mr-2">
                        {tp.scansLogged}
                      </span>
                      <button
                        type="button"
                        onClick={() => bumpCounter(tp.id, "scansLogged", 10)}
                        className="px-2 py-0.5 text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded"
                      >
                        +10
                      </button>
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400 mr-2">
                        {tp.ordersLogged} ({cvr.toFixed(1)}%)
                      </span>
                      <button
                        type="button"
                        onClick={() => bumpCounter(tp.id, "ordersLogged", 1)}
                        className="px-2 py-0.5 text-[10px] bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 rounded"
                      >
                        +1 đơn
                      </button>
                    </td>
                    <td className="py-3 pl-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopyUrl(tp)}
                          className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md"
                        >
                          {copiedId === tp.id ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedId === tp.id ? "Đã copy" : "Copy UTM"}</span>
                        </button>
                        <button
                          type="button"
                          disabled={renderingPosterId === tp.id}
                          onClick={() => void handleDownloadStandeePoster(tp)}
                          className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 rounded-md"
                        >
                          <QrCode className="w-3 h-3" />
                          <span>{renderingPosterId === tp.id ? "Đang xuất..." : "Poster QR"}</span>
                        </button>
                        <button
                          type="button"
                          aria-label="Xóa điểm chạm"
                          onClick={() => persist(items.filter((x) => x.id !== tp.id))}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
