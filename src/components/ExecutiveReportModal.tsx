import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileBarChart2,
  Printer,
  X,
} from "lucide-react";
import type {
  ContactLead,
  FanpageAccount,
  Language,
  ScheduledPost,
} from "../types/app";
import { BRAND_ACCENT_META, loadWhiteLabelBrandConfig } from "../utils/brandConfig";
import { summarizeCashbook } from "../utils/miniCashbook";

interface ExecutiveReportModalProps {
  open: boolean;
  lang: Language;
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  contacts: ContactLead[];
  onClose: () => void;
}

interface ReportMetrics {
  periodLabel: string;
  generatedAtText: string;
  totalDailyViews: number;
  estimatedPeriodReach: number;
  totalFollowers: number;
  publishedPosts: number;
  pendingPosts: number;
  totalContacts: number;
  hotLeads: number;
  ordersCount: number;
  ordersRevenue: number;
  receivablesUnpaid: number;
  receivablesOverdueCount: number;
  expiringSoonCount: number;
  staffActualRevenue: number;
  staffTargetRevenue: number;
  activeCampaignName: string;
  activeCampaignProgress: number;
  cashIn: number;
  cashOut: number;
  cashNet: number;
}

function formatVndShort(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "0đ";
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(".", ",")} triệu đ`;
  }
  return `${Math.round(amount).toLocaleString("vi-VN")}đ`;
}

function readJsonSafe<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function ExecutiveReportModal({
  open,
  lang,
  fanpages,
  posts,
  contacts,
  onClose,
}: ExecutiveReportModalProps) {
  const [period, setPeriod] = useState<"week" | "month">("week");
  const [executiveNote, setExecutiveNote] = useState(
    "Ưu tiên đẩy đơn sỉ định kỳ, thu hồi công nợ quá hạn và giải phóng lô hàng cận date trong 7 ngày tới.",
  );
  const [copied, setCopied] = useState(false);

  const brand = useMemo(() => loadWhiteLabelBrandConfig(), [open]);
  const accentHex = BRAND_ACCENT_META[brand.accentTheme]?.hex || "#2563EB";

  const metrics = useMemo<ReportMetrics>(() => {
    const now = new Date();
    const totalDailyViews = fanpages.reduce((s, f) => s + (f.dailyViews || 0), 0);
    const totalFollowers = fanpages.reduce((s, f) => s + (f.followers || 0), 0);
    const publishedPosts = posts.filter((p) => p.status === "published").length;
    const pendingPosts = posts.filter((p) => p.status !== "published").length;
    const hotLeads = contacts.filter(
      (c) => c.friendStatus === "connected" || c.friendStatus === "nurturing",
    ).length;

    const orders = readJsonSafe<Array<{ totalAmount?: number; total?: number }>>(
      "socialflow_orders_v1",
      [],
    );
    const ordersCount = Array.isArray(orders) ? orders.length : 0;
    const ordersRevenue = Array.isArray(orders)
      ? orders.reduce((s, o) => s + Number(o.totalAmount || o.total || 0), 0)
      : 0;

    const receivables = readJsonSafe<
      Array<{
        totalVnd?: number;
        paidVnd?: number;
        totalAmount?: number;
        paidAmount?: number;
        dueDate?: string;
        status?: string;
      }>
    >("socialflow_b2b_receivables_v1", []);
    let receivablesUnpaid = 0;
    let receivablesOverdueCount = 0;
    const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (Array.isArray(receivables)) {
      for (const r of receivables) {
        const total = Number(r.totalVnd ?? r.totalAmount ?? 0);
        const paid = Number(r.paidVnd ?? r.paidAmount ?? 0);
        const unpaid = Math.max(0, total - paid);
        if (unpaid > 0 && r.status !== "paid") {
          receivablesUnpaid += unpaid;
          const dueMs = r.dueDate ? Date.parse(r.dueDate) : NaN;
          if (!Number.isNaN(dueMs) && dueMs < todayMs) {
            receivablesOverdueCount += 1;
          }
        }
      }
    }

    const batches = readJsonSafe<
      Array<{
        expDate?: string;
        expiryDate?: string;
        qtyRemaining?: number;
        remainingQty?: number;
      }>
    >("socialflow_batch_expiry_v1", []);
    let expiringSoonCount = 0;
    if (Array.isArray(batches)) {
      for (const b of batches) {
        const qty = b.qtyRemaining ?? b.remainingQty ?? 1;
        const exp = b.expDate || b.expiryDate;
        if (qty <= 0 || !exp) continue;
        const diffDays = Math.ceil((Date.parse(exp) - todayMs) / (1000 * 60 * 60 * 24));
        if (Number.isFinite(diffDays) && diffDays <= 30) expiringSoonCount += 1;
      }
    }

    const roster = readJsonSafe<{
      staff?: Array<{ actualRevenue?: number; targetRevenue?: number }>;
    } | null>("socialflow_shift_roster_v1", null);
    const staffList = Array.isArray(roster?.staff) ? roster.staff : [];
    const staffActualRevenue = staffList.reduce((s, m) => s + Number(m.actualRevenue || 0), 0);
    const staffTargetRevenue = staffList.reduce((s, m) => s + Number(m.targetRevenue || 0), 0);

    const campaigns = readJsonSafe<
      Array<{ name?: string; tasks?: Array<{ done?: boolean }> }>
    >("socialflow_campaign_hub_v1", []);
    const activeCamp = Array.isArray(campaigns) && campaigns.length > 0 ? campaigns[0] : null;
    const campTasks = Array.isArray(activeCamp?.tasks) ? activeCamp.tasks : [];
    const campProgress =
      campTasks.length > 0
        ? Math.round((campTasks.filter((t) => t.done).length / campTasks.length) * 100)
        : 0;

    const daysMult = period === "week" ? 7 : 30;
    const cashSummary = summarizeCashbook(daysMult);
    return {
      periodLabel:
        period === "week"
          ? lang === "vi"
            ? "BÁO CÁO CHỐT TUẦN (7 NGÀY)"
            : "WEEKLY EXECUTIVE REPORT"
          : lang === "vi"
            ? "BÁO CÁO CHỐT THÁNG (30 NGÀY)"
            : "MONTHLY EXECUTIVE REPORT",
      generatedAtText: now.toLocaleDateString("vi-VN"),
      totalDailyViews,
      estimatedPeriodReach: totalDailyViews * daysMult,
      totalFollowers,
      publishedPosts,
      pendingPosts,
      totalContacts: contacts.length,
      hotLeads,
      ordersCount,
      ordersRevenue,
      receivablesUnpaid,
      receivablesOverdueCount,
      expiringSoonCount,
      staffActualRevenue,
      staffTargetRevenue,
      activeCampaignName: activeCamp?.name || "Chưa tạo chiến dịch Mega-Sale",
      activeCampaignProgress: campProgress,
      cashIn: cashSummary.totalIn,
      cashOut: cashSummary.totalOut,
      cashNet: cashSummary.netBalance,
    };
  }, [fanpages, posts, contacts, period, lang, open]);

  if (!open) return null;

  const staffPct =
    metrics.staffTargetRevenue > 0
      ? Math.min(100, Math.round((metrics.staffActualRevenue / metrics.staffTargetRevenue) * 100))
      : 0;

  const buildZaloSummaryText = (): string => {
    return [
      `📊 ${metrics.periodLabel} — ${brand.brandName.toUpperCase()} (${metrics.generatedAtText})`,
      `━━━━━━━━━━━━━━━━━━`,
      `📣 Kênh & Nội dung:`,
      `• Lượt tiếp cận ước tính: ${metrics.estimatedPeriodReach.toLocaleString("vi-VN")} (${fanpages.length} kênh · ${metrics.totalFollowers.toLocaleString("vi-VN")} follower)`,
      `• Bài đã đăng: ${metrics.publishedPosts} | Đang chờ lịch: ${metrics.pendingPosts}`,
      ``,
      `💼 Kinh doanh & CRM:`,
      `• Tổng khách hàng: ${metrics.totalContacts} (Tương tác nóng/chốt: ${metrics.hotLeads})`,
      `• Sổ đơn ghi nhận: ${metrics.ordersCount} đơn (${formatVndShort(metrics.ordersRevenue)})`,
      `• KPI Doanh số đội ngũ: ${formatVndShort(metrics.staffActualRevenue)} / ${formatVndShort(metrics.staffTargetRevenue)} (${staffPct}%)`,
      ``,
      `⚠️ Vận hành & Dòng tiền:`,
      `• Sổ Thu–Chi thực: Thu +${formatVndShort(metrics.cashIn)} | Chi -${formatVndShort(metrics.cashOut)} | Ròng ${metrics.cashNet >= 0 ? "+" : "-"}${formatVndShort(Math.abs(metrics.cashNet))}`,
      `• Công nợ B2B chưa thu: ${formatVndShort(metrics.receivablesUnpaid)} (${metrics.receivablesOverdueCount} khoản quá hạn)`,
      `• Lô hàng cận date (≤30 ngày): ${metrics.expiringSoonCount} lô cần đẩy xả`,
      `• Chiến dịch: ${metrics.activeCampaignName} (${metrics.activeCampaignProgress}% tiến độ)`,
      ``,
      `📝 Ghi chú hành động: ${executiveNote}`,
    ].join("\n");
  };

  const handleCopyZalo = async () => {
    try {
      await navigator.clipboard.writeText(buildZaloSummaryText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportPng = () => {
    const W = 1200;
    const H = 1600;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clean crisp white executive sheet
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(0, 0, W, H);

    // Top Header Banner
    ctx.fillStyle = "#0F172A";
    ctx.fillRect(0, 0, W, 240);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 232, W, 8);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 22px system-ui, sans-serif";
    ctx.fillText(metrics.periodLabel, 64, 78);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 48px system-ui, sans-serif";
    ctx.fillText(brand.brandName.slice(0, 32), 64, 142);

    ctx.fillStyle = "#CBD5E1";
    ctx.font = "500 22px system-ui, sans-serif";
    ctx.fillText(
      `Ngày lập: ${metrics.generatedAtText}  •  Hotline: ${brand.hotline || "—"}`,
      64,
      192,
    );

    // Helper for KPI Cards
    const drawCard = (
      x: number,
      y: number,
      w: number,
      h: number,
      label: string,
      value: string,
      sub: string,
      barColor: string,
    ) => {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 20);
      ctx.fill();
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = barColor;
      ctx.fillRect(x, y + 24, 6, h - 48);

      ctx.fillStyle = "#64748B";
      ctx.font = "600 22px system-ui, sans-serif";
      ctx.fillText(label, x + 28, y + 54);

      ctx.fillStyle = "#0F172A";
      ctx.font = "800 42px system-ui, sans-serif";
      ctx.fillText(value, x + 28, y + 114);

      ctx.fillStyle = "#475569";
      ctx.font = "500 20px system-ui, sans-serif";
      ctx.fillText(sub, x + 28, y + 156);
    };

    const colW = 516;
    const cardH = 190;
    drawCard(
      64,
      284,
      colW,
      cardH,
      "LƯỢT TIẾP CẬN ƯỚC TÍNH",
      metrics.estimatedPeriodReach.toLocaleString("vi-VN"),
      `${fanpages.length} kênh · ${metrics.totalFollowers.toLocaleString("vi-VN")} người theo dõi`,
      accentHex,
    );
    drawCard(
      620,
      284,
      colW,
      cardH,
      "DOANH SỐ SỔ ĐƠN & CRM",
      formatVndShort(metrics.ordersRevenue),
      `${metrics.ordersCount} đơn hàng · ${metrics.totalContacts} khách (${metrics.hotLeads} chốt/nóng)`,
      "#059669",
    );
    drawCard(
      64,
      504,
      colW,
      cardH,
      "CÔNG NỢ B2B CHƯA THU",
      formatVndShort(metrics.receivablesUnpaid),
      `${metrics.receivablesOverdueCount} khoản quá hạn cần gửi VietQR nhắc ngay`,
      metrics.receivablesOverdueCount > 0 ? "#DC2626" : "#059669",
    );
    drawCard(
      620,
      504,
      colW,
      cardH,
      "KPI DOANH SỐ ĐỘI NGŨ",
      `${staffPct}% mục tiêu`,
      `${formatVndShort(metrics.staffActualRevenue)} / ${formatVndShort(metrics.staffTargetRevenue)}`,
      "#D97706",
    );

    // Operations Health Panel
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(64, 734, W - 128, 360, 24);
    ctx.fill();
    ctx.strokeStyle = "#E2E8F0";
    ctx.stroke();

    ctx.fillStyle = "#0F172A";
    ctx.font = "700 28px system-ui, sans-serif";
    ctx.fillText("TÌNH TRẠNG VẬN HÀNH & KHO HÀNG", 96, 792);

    const rows = [
      ["Nội dung đa kênh", `${metrics.publishedPosts} bài đã đăng  •  ${metrics.pendingPosts} bài đang chờ lịch`],
      [
        "Sổ Thu – Chi thực tế",
        `Thu +${formatVndShort(metrics.cashIn)}  •  Chi -${formatVndShort(metrics.cashOut)}  •  Ròng ${metrics.cashNet >= 0 ? "+" : "-"}${formatVndShort(Math.abs(metrics.cashNet))}`,
      ],
      ["Kho lô hàng cận date (≤30 ngày)", `${metrics.expiringSoonCount} lô hàng cần ưu tiên đẩy combo/xả kho`],
      ["Chiến dịch Mega-Sale trọng điểm", `${metrics.activeCampaignName} (${metrics.activeCampaignProgress}% hoàn tất)`],
    ];
    let ry = 856;
    for (const [k, v] of rows) {
      ctx.fillStyle = "#64748B";
      ctx.font = "600 22px system-ui, sans-serif";
      ctx.fillText(k, 96, ry);
      ctx.fillStyle = "#0F172A";
      ctx.font = "700 22px system-ui, sans-serif";
      ctx.fillText(v.slice(0, 56), 490, ry);
      ctx.strokeStyle = "#F1F5F9";
      ctx.beginPath();
      ctx.moveTo(96, ry + 20);
      ctx.lineTo(W - 96, ry + 20);
      ctx.stroke();
      ry += 62;
    }

    // Action Note Box
    ctx.fillStyle = "#EFF6FF";
    ctx.beginPath();
    ctx.roundRect(64, 1134, W - 128, 280, 24);
    ctx.fill();
    ctx.strokeStyle = "#BFDBFE";
    ctx.stroke();

    ctx.fillStyle = "#1E40AF";
    ctx.font = "700 26px system-ui, sans-serif";
    ctx.fillText("ĐỊNH HƯỚNG & HÀNH ĐỘNG KỲ TỚI", 96, 1190);

    ctx.fillStyle = "#1E293B";
    ctx.font = "500 24px system-ui, sans-serif";
    const words = executiveNote.split(" ");
    let line = "";
    let ly = 1244;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > W - 196) {
        ctx.fillText(line, 96, ly);
        line = word;
        ly += 38;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 96, ly);

    // Footer
    ctx.fillStyle = "#64748B";
    ctx.font = "500 20px system-ui, sans-serif";
    ctx.fillText(
      `${brand.brandName} · Báo cáo tự động tổng hợp nội bộ · ${metrics.generatedAtText}`,
      64,
      1530,
    );

    const link = document.createElement("a");
    link.download = `BaoCao_${period === "week" ? "Tuan" : "Thang"}_${new Date().toISOString().slice(0, 10)}.png`;
    link.href = canvas.toDataURL("image/png");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintPdf = () => {
    const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>${metrics.periodLabel} - ${brand.brandName}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 28px; color: #0f172a; }
  .head { border-bottom: 3px solid ${accentHex}; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end; }
  .title { font-size: 22px; font-weight: 800; margin: 4px 0 0; }
  .sub { font-size: 12px; color: #64748b; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 20px; }
  .card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 14px; }
  .k { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; }
  .v { font-size: 22px; font-weight: 800; margin: 6px 0 4px; }
  .note { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 14px; margin-top: 16px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
  td { padding: 8px 6px; border-bottom: 1px solid #e2e8f0; }
  @media print { body { margin: 12mm; } }
</style>
</head>
<body>
  <div class="head">
    <div>
      <div class="sub">${metrics.periodLabel}</div>
      <div class="title">${brand.brandName}</div>
    </div>
    <div class="sub">Ngày lập: ${metrics.generatedAtText}<br/>Hotline: ${brand.hotline || "—"}</div>
  </div>
  <div class="grid">
    <div class="card"><div class="k">Lượt tiếp cận ước tính</div><div class="v">${metrics.estimatedPeriodReach.toLocaleString("vi-VN")}</div><div class="sub">${fanpages.length} kênh · ${metrics.totalFollowers.toLocaleString("vi-VN")} follower</div></div>
    <div class="card"><div class="k">Doanh số sổ đơn & CRM</div><div class="v">${formatVndShort(metrics.ordersRevenue)}</div><div class="sub">${metrics.ordersCount} đơn · ${metrics.totalContacts} khách</div></div>
    <div class="card"><div class="k">Công nợ B2B chưa thu</div><div class="v">${formatVndShort(metrics.receivablesUnpaid)}</div><div class="sub">${metrics.receivablesOverdueCount} khoản quá hạn</div></div>
    <div class="card"><div class="k">KPI Doanh số đội ngũ</div><div class="v">${staffPct}% mục tiêu</div><div class="sub">${formatVndShort(metrics.staffActualRevenue)} / ${formatVndShort(metrics.staffTargetRevenue)}</div></div>
  </div>
  <table>
    <tr><td><b>Sổ Thu – Chi thực tế</b></td><td>Thu +${formatVndShort(metrics.cashIn)} · Chi -${formatVndShort(metrics.cashOut)} · <b>Ròng ${metrics.cashNet >= 0 ? "+" : "-"}${formatVndShort(Math.abs(metrics.cashNet))}</b></td></tr>
    <tr><td><b>Nội dung đã đăng / chờ lịch</b></td><td>${metrics.publishedPosts} đã đăng · ${metrics.pendingPosts} chờ lịch</td></tr>
    <tr><td><b>Lô hàng cận date (≤30 ngày)</b></td><td>${metrics.expiringSoonCount} lô hàng cần ưu tiên xả</td></tr>
    <tr><td><b>Chiến dịch Mega-Sale</b></td><td>${metrics.activeCampaignName} (${metrics.activeCampaignProgress}% tiến độ)</td></tr>
    <tr><td><b>Địa chỉ & Website</b></td><td>${brand.address || "—"} · ${brand.websiteUrl || "—"}</td></tr>
  </table>
  <div class="note">
    <div class="k">Ghi chú & Hành động kỳ tới</div>
    <p style="margin:6px 0 0;font-size:13px;line-height:1.5">${executiveNote.replace(/</g, "&lt;")}</p>
  </div>
</body>
</html>`;
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.srcdoc = html;
    document.body.appendChild(iframe);
    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1500);
      }
    };
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center shrink-0">
              <FileBarChart2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {lang === "vi"
                  ? "Báo Cáo Chốt Tuần / Chốt Tháng 1 Trang"
                  : "1-Page Weekly / Monthly Executive Report"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {lang === "vi"
                  ? "Tự động tổng hợp số liệu thực tế từ toàn app · Tải ảnh PNG gửi Zalo hoặc in PDF A4."
                  : "Live aggregated snapshot across all modules · Export PNG or Print A4 PDF."}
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

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Period Switcher + Export Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setPeriod("week")}
                className={`min-h-[36px] px-3.5 text-xs font-semibold rounded-lg transition-colors ${
                  period === "week"
                    ? "bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {lang === "vi" ? "Chốt Tuần (7 ngày)" : "Weekly (7d)"}
              </button>
              <button
                type="button"
                onClick={() => setPeriod("month")}
                className={`min-h-[36px] px-3.5 text-xs font-semibold rounded-lg transition-colors ${
                  period === "month"
                    ? "bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {lang === "vi" ? "Chốt Tháng (30 ngày)" : "Monthly (30d)"}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyZalo}
                className="min-h-[38px] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? (lang === "vi" ? "Đã copy!" : "Copied!") : "Copy Zalo"}</span>
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="min-h-[38px] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === "vi" ? "In / PDF A4" : "Print PDF"}</span>
              </button>
              <button
                type="button"
                onClick={handleExportPng}
                className="min-h-[38px] px-3.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === "vi" ? "Tải Ảnh PNG" : "Export PNG"}</span>
              </button>
            </div>
          </div>

          {/* Live 1-Page Executive Sheet Preview */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-950/60">
            <div className="px-5 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 border-b-4" style={{ borderColor: accentHex }}>
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                  {metrics.periodLabel}
                </div>
                <div className="text-lg font-bold">{brand.brandName}</div>
              </div>
              <div className="text-right text-xs text-slate-300">
                <div>{metrics.generatedAtText}</div>
                <div>{brand.hotline}</div>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {lang === "vi" ? "Lượt tiếp cận ước tính" : "Estimated Reach"}
                  </div>
                  <div className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {metrics.estimatedPeriodReach.toLocaleString("vi-VN")}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {fanpages.length} {lang === "vi" ? "kênh" : "pages"} ·{" "}
                    {metrics.totalFollowers.toLocaleString("vi-VN")} follower
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {lang === "vi" ? "Doanh số sổ đơn & CRM" : "Orders & CRM"}
                  </div>
                  <div className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatVndShort(metrics.ordersRevenue)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {metrics.ordersCount} đơn · {metrics.totalContacts} khách ({metrics.hotLeads} nóng)
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {lang === "vi" ? "Công nợ B2B chưa thu" : "B2B Receivables"}
                  </div>
                  <div
                    className={`mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums ${
                      metrics.receivablesOverdueCount > 0
                        ? "text-red-600 dark:text-red-400"
                        : "text-slate-900 dark:text-slate-100"
                    }`}
                  >
                    {formatVndShort(metrics.receivablesUnpaid)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {metrics.receivablesOverdueCount}{" "}
                    {lang === "vi" ? "khoản quá hạn" : "overdue invoices"}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {lang === "vi" ? "KPI doanh số đội ngũ" : "Team Sales KPI"}
                  </div>
                  <div className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                    {staffPct}%
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatVndShort(metrics.staffActualRevenue)} /{" "}
                    {formatVndShort(metrics.staffTargetRevenue)}
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">
                    {lang === "vi" ? "Sổ Thu – Chi thực (Mini Cashbook)" : "Real Net Cashflow"}
                  </span>
                  <span
                    className={`font-bold font-mono tabular-nums ${
                      metrics.cashNet >= 0
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    Thu +{formatVndShort(metrics.cashIn)} · Chi -{formatVndShort(metrics.cashOut)} · Ròng{" "}
                    {metrics.cashNet >= 0 ? "+" : "-"}
                    {formatVndShort(Math.abs(metrics.cashNet))}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">
                    {lang === "vi" ? "Nội dung đa kênh" : "Content status"}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {metrics.publishedPosts} đã đăng · {metrics.pendingPosts} chờ lịch
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">
                    {lang === "vi" ? "Kho lô hàng cận date (≤30 ngày)" : "Expiring batches"}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {metrics.expiringSoonCount} lô
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">
                    {lang === "vi" ? "Chiến dịch Mega-Sale" : "Active Launch Hub"}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {metrics.activeCampaignName} ({metrics.activeCampaignProgress}%)
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === "vi"
                    ? "Ghi chú & Hành động tuần/tháng tới (in trực tiếp lên ảnh/PDF)"
                    : "Executive action note (printed on PNG/PDF)"}
                </label>
                <textarea
                  rows={2}
                  value={executiveNote}
                  onChange={(e) => setExecutiveNote(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
