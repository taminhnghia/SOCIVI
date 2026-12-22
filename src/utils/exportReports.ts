import { jsPDF } from "jspdf";
import * as XLSX from "xlsx";
import type { ContactLead, FanpageAccount, ScheduledPost } from "../types/app";

function removeVietnameseDiacriticsForPdf(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

export function exportPerformancePdf(params: {
  timeframe: string;
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  contactsCount: number;
  aiSummary?: string;
}) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const totalFollowers = params.fanpages.reduce((sum, p) => sum + p.followers, 0);
  const totalDailyViews = params.fanpages.reduce((sum, p) => sum + p.dailyViews, 0);
  const avgSafety =
    params.fanpages.length > 0
      ? Math.round(params.fanpages.reduce((sum, p) => sum + p.safetyScore, 0) / params.fanpages.length)
      : 100;

  let y = 52;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("SOCIALFLOW - MULTI-PLATFORM GROWTH REPORT", 44, y);
  y += 22;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(80, 90, 105);
  doc.text(
    `Generated: ${new Date().toLocaleString("en-GB")}  |  Timeframe: ${params.timeframe.toUpperCase()}`,
    44,
    y,
  );
  y += 26;

  doc.setDrawColor(220, 226, 234);
  doc.line(44, y, 550, y);
  y += 24;

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("1. Executive KPI Summary", 44, y);
  y += 20;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Total Managed Fanpages & Channels: ${params.fanpages.length}`, 56, y);
  y += 16;
  doc.text(`Combined Followers: ${totalFollowers.toLocaleString("en-US")}`, 56, y);
  y += 16;
  doc.text(`Daily Cross-Platform Views: ${totalDailyViews.toLocaleString("en-US")}`, 56, y);
  y += 16;
  doc.text(`Scheduled / Published Content Items: ${params.posts.length}`, 56, y);
  y += 16;
  doc.text(`CRM Friend Network Contacts: ${params.contactsCount}`, 56, y);
  y += 16;
  doc.text(`Average Account Protection Score: ${avgSafety}/100`, 56, y);
  y += 28;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("2. Managed Fanpages & Cross-View Channels", 44, y);
  y += 20;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  params.fanpages.forEach((page, index) => {
    const line = `${index + 1}. ${removeVietnameseDiacriticsForPdf(page.name)} (${page.platform.toUpperCase()}) - Followers: ${page.followers.toLocaleString("en-US")} | Daily Views: ${page.dailyViews.toLocaleString("en-US")} | ER: ${page.engagementRate}% | Safety: ${page.safetyScore}%`;
    const wrapped = doc.splitTextToSize(line, 495);
    doc.text(wrapped, 52, y);
    y += wrapped.length * 14 + 4;
    if (y > 740) {
      doc.addPage();
      y = 52;
    }
  });

  if (params.aiSummary) {
    y += 16;
    if (y > 700) {
      doc.addPage();
      y = 52;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("3. AI Growth Strategy Insight", 44, y);
    y += 18;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    const wrappedAi = doc.splitTextToSize(removeVietnameseDiacriticsForPdf(params.aiSummary), 495);
    doc.text(wrappedAi, 52, y);
  }

  doc.save(`SocialFlow-Report-${params.timeframe}-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportPerformanceExcel(params: {
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  contacts: ContactLead[];
}) {
  const wb = XLSX.utils.book_new();

  const pagesSheet = XLSX.utils.json_to_sheet(
    params.fanpages.map((p) => ({
      "Tên Fanpage / Kênh": p.name,
      "Nền tảng": p.platform,
      Handle: p.handle,
      "Người theo dõi": p.followers,
      "Lượt xem / ngày": p.dailyViews,
      "Tỷ lệ tương tác (%)": p.engagementRate,
      "Điểm an toàn": p.safetyScore,
      "Kéo view chéo": p.crossShareEnabled ? "Bật" : "Tắt",
      "Trạng thái": p.status,
    })),
  );
  XLSX.utils.book_append_sheet(wb, pagesSheet, "Fanpages");

  const postsSheet = XLSX.utils.json_to_sheet(
    params.posts.map((post) => ({
      "Tiêu đề": post.title,
      "Loại nội dung": post.contentType,
      "Nền tảng": post.platform,
      "Kênh đích": post.targetPage,
      "Khung giờ đăng": post.scheduledAt,
      "Kéo chéo tới": post.crossSharePages.join(", "),
      "Trạng thái": post.status,
      "Dự kiến tiếp cận": post.estimatedReach,
    })),
  );
  XLSX.utils.book_append_sheet(wb, postsSheet, "LichDangBai");

  const contactsSheet = XLSX.utils.json_to_sheet(
    params.contacts.map((c) => ({
      "Họ và tên": c.fullName,
      "Số điện thoại": c.phone,
      "Tỉnh / Thành": c.city,
      "Sở thích / Ngành": c.interest,
      "Nguồn hội nhóm": c.sourceGroup,
      "Trạng thái kết bạn": c.friendStatus,
      "Ghi nhớ tương tác AI": c.lastInteractionSummary,
    })),
  );
  XLSX.utils.book_append_sheet(wb, contactsSheet, "DanhBaKetBan");

  XLSX.writeFile(wb, `SocialFlow-Analytics-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function escapeHtml(input: string): string {
  return String(input || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function downloadWordHtmlDocument(filename: string, title: string, bodyHtml: string): void {
  const safeName = filename.endsWith(".doc") ? filename : `${filename}.doc`;
  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40"
      lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 20mm 18mm; }
    body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; font-size: 11pt; line-height: 1.5; }
    h1 { font-size: 18pt; color: #1e3a8a; margin: 0 0 4pt 0; }
    h2 { font-size: 13pt; color: #0f172a; border-bottom: 1.5pt solid #e2e8f0; padding-bottom: 4pt; margin: 18pt 0 8pt 0; }
    .meta { color: #64748b; font-size: 9.5pt; margin-bottom: 14pt; }
    table { width: 100%; border-collapse: collapse; margin: 8pt 0 14pt 0; font-size: 10pt; }
    th { background: #f1f5f9; color: #0f172a; text-align: left; padding: 6pt 8pt; border: 1px solid #cbd5e1; font-weight: 700; }
    td { padding: 6pt 8pt; border: 1px solid #e2e8f0; vertical-align: top; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .kpi-box { background: #f8fafc; border: 1px solid #cbd5e1; padding: 8pt 10pt; }
    .kpi-label { font-size: 8.5pt; color: #475569; text-transform: uppercase; font-weight: 700; }
    .kpi-val { font-size: 14pt; color: #1e3a8a; font-weight: 700; margin-top: 2pt; }
    .note { background: #eff6ff; border: 1px solid #bfdbfe; padding: 10pt; font-size: 10pt; color: #1e3a8a; }
    .footer { margin-top: 22pt; padding-top: 8pt; border-top: 1px solid #e2e8f0; font-size: 9pt; color: #64748b; }
  </style>
</head>
<body>
  ${bodyHtml}
  <div class="footer">
    Báo cáo được xuất tự động từ hệ thống <strong>SocialFlow — ROAR COFFEE®</strong> lúc ${escapeHtml(new Date().toLocaleString("vi-VN"))}.
  </div>
</body>
</html>`;

  const blob = new Blob(["\ufeff", html], {
    type: "application/msword;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportPerformanceWord(params: {
  timeframe: string;
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  contacts: ContactLead[];
  aiSummary?: string;
}) {
  const totalFollowers = params.fanpages.reduce((sum, p) => sum + p.followers, 0);
  const totalDailyViews = params.fanpages.reduce((sum, p) => sum + p.dailyViews, 0);
  const avgSafety =
    params.fanpages.length > 0
      ? Math.round(params.fanpages.reduce((sum, p) => sum + p.safetyScore, 0) / params.fanpages.length)
      : 100;

  const pageRowsHtml = params.fanpages
    .map(
      (p, i) => `<tr>
        <td>${i + 1}</td>
        <td><strong>${escapeHtml(p.name)}</strong><br/><span style="color:#64748b;font-size:9pt;">${escapeHtml(p.handle)}</span></td>
        <td>${escapeHtml(p.platform.toUpperCase())}</td>
        <td class="num">${p.followers.toLocaleString("vi-VN")}</td>
        <td class="num">${p.dailyViews.toLocaleString("vi-VN")}</td>
        <td class="num">${p.engagementRate}%</td>
        <td class="num">${p.safetyScore}%</td>
        <td>${p.crossShareEnabled ? "Đang bật" : "Tạm tắt"}</td>
      </tr>`,
    )
    .join("");

  const postRowsHtml = params.posts
    .slice(0, 15)
    .map(
      (post, i) => `<tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(post.title)}</td>
        <td>${escapeHtml(post.targetPage)}</td>
        <td>${escapeHtml(post.scheduledAt)}</td>
        <td>${escapeHtml(post.status)}</td>
        <td class="num">${post.estimatedReach.toLocaleString("vi-VN")}</td>
      </tr>`,
    )
    .join("");

  const bodyHtml = `
    <h1>BÁO CÁO HIỆU SUẤT &amp; TĂNG TRƯỞNG ĐA KÊNH — SOCIALFLOW</h1>
    <div class="meta">
      Kỳ báo cáo: <strong>${escapeHtml(params.timeframe.toUpperCase())}</strong> &nbsp;|&nbsp;
      Ngày xuất: <strong>${escapeHtml(new Date().toLocaleString("vi-VN"))}</strong>
    </div>

    <h2>1. Chỉ số Tổng quan (KPI Điều hành)</h2>
    <table>
      <tr>
        <td class="kpi-box"><div class="kpi-label">Số kênh đang quản lý</div><div class="kpi-val">${params.fanpages.length} kênh</div></td>
        <td class="kpi-box"><div class="kpi-label">Tổng người theo dõi</div><div class="kpi-val">${totalFollowers.toLocaleString("vi-VN")}</div></td>
        <td class="kpi-box"><div class="kpi-label">Lượt xem / ngày</div><div class="kpi-val">${totalDailyViews.toLocaleString("vi-VN")}</div></td>
        <td class="kpi-box"><div class="kpi-label">Điểm an toàn TB</div><div class="kpi-val">${avgSafety}/100</div></td>
      </tr>
      <tr>
        <td class="kpi-box" colspan="2"><div class="kpi-label">Bài viết đã lên lịch / đăng</div><div class="kpi-val">${params.posts.length} bài</div></td>
        <td class="kpi-box" colspan="2"><div class="kpi-label">Khách hàng trong CRM</div><div class="kpi-val">${params.contacts.length} liên hệ</div></td>
      </tr>
    </table>

    <h2>2. Danh sách Fanpage &amp; Hiệu suất Kéo View Chéo</h2>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Tên Fanpage / Kênh</th>
          <th>Nền tảng</th>
          <th class="num">Follow</th>
          <th class="num">View/ngày</th>
          <th class="num">ER</th>
          <th class="num">An toàn</th>
          <th>Kéo chéo</th>
        </tr>
      </thead>
      <tbody>${pageRowsHtml}</tbody>
    </table>

    <h2>3. Lịch Đăng Bài Gần Nhất (${Math.min(15, params.posts.length)}/${params.posts.length} bài)</h2>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Tiêu đề bài viết</th>
          <th>Kênh đích</th>
          <th>Khung giờ</th>
          <th>Trạng thái</th>
          <th class="num">Tiếp cận dự kiến</th>
        </tr>
      </thead>
      <tbody>${postRowsHtml}</tbody>
    </table>

    ${
      params.aiSummary
        ? `<h2>4. Nhận định &amp; Đề xuất Chiến lược AI</h2>
           <div class="note">${escapeHtml(params.aiSummary)}</div>`
        : ""
    }
  `;

  downloadWordHtmlDocument(
    `SocialFlow-BaoCao-${params.timeframe}-${new Date().toISOString().slice(0, 10)}.doc`,
    "Báo cáo Hiệu suất SocialFlow",
    bodyHtml,
  );
}

export function exportRoiReport(
  format: "word" | "excel" | "pdf",
  params: {
    cpmVnd: number;
    avgOrderVnd: number;
    closeRatePct: number;
    monthlyOrganicViews: number;
    adCostSavedVnd: number;
    estOrdersPerMonth: number;
    estCrmRevenueVnd: number;
    totalMonthlyValueVnd: number;
    perPageBreakdown: { fullName: string; adSavedTr: number; revenueTr: number }[];
  },
) {
  const dateStamp = new Date().toISOString().slice(0, 10);

  if (format === "excel") {
    const wb = XLSX.utils.book_new();
    const summaryRows = [
      { "Chỉ số ROI": "Ngày lập báo cáo", "Giá trị": dateStamp },
      { "Chỉ số ROI": "CPM Quảng cáo tham chiếu (VND / 1.000 view)", "Giá trị": params.cpmVnd },
      { "Chỉ số ROI": "Giá trị đơn trung bình (VND)", "Giá trị": params.avgOrderVnd },
      { "Chỉ số ROI": "Tỷ lệ chốt phễu CRM (%)", "Giá trị": `${params.closeRatePct}%` },
      { "Chỉ số ROI": "Tổng lượt xem tự nhiên / tháng", "Giá trị": params.monthlyOrganicViews },
      { "Chỉ số ROI": "Tiền quảng cáo tiết kiệm / tháng (VND)", "Giá trị": params.adCostSavedVnd },
      { "Chỉ số ROI": "Số đơn chốt dự kiến / tháng", "Giá trị": params.estOrdersPerMonth },
      { "Chỉ số ROI": "Doanh thu dự kiến từ CRM / tháng (VND)", "Giá trị": params.estCrmRevenueVnd },
      { "Chỉ số ROI": "Tổng giá trị tạo ra / tháng (VND)", "Giá trị": params.totalMonthlyValueVnd },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), "TongHop_ROI");

    const breakdownRows = params.perPageBreakdown.map((p) => ({
      "Kênh / Fanpage": p.fullName,
      "Tiết kiệm Ads (Triệu VND)": p.adSavedTr,
      "Doanh thu CRM (Triệu VND)": p.revenueTr,
      "Tổng giá trị (Triệu VND)": Number((p.adSavedTr + p.revenueTr).toFixed(2)),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(breakdownRows), "ChiTietTheoKenh");
    XLSX.writeFile(wb, `SocialFlow-BaoCao-ROI-${dateStamp}.xlsx`);
    return;
  }

  if (format === "word") {
    const rowsHtml = params.perPageBreakdown
      .map(
        (p, idx) => `<tr>
          <td>${idx + 1}</td>
          <td>${escapeHtml(p.fullName)}</td>
          <td class="num">${p.adSavedTr.toFixed(2)} tr đ</td>
          <td class="num">${p.revenueTr.toFixed(2)} tr đ</td>
          <td class="num"><strong>${(p.adSavedTr + p.revenueTr).toFixed(2)} tr đ</strong></td>
        </tr>`,
      )
      .join("");

    const bodyHtml = `
      <h1>BÁO CÁO HIỆU QUẢ ĐẦU TƯ (ROI) &amp; TIẾT KIỆM QUẢNG CÁO</h1>
      <div class="meta">Ngày lập: <strong>${escapeHtml(new Date().toLocaleString("vi-VN"))}</strong> &nbsp;|&nbsp; Tham chiếu CPM: ${params.cpmVnd.toLocaleString("vi-VN")} đ &nbsp;|&nbsp; Tỷ lệ chốt CRM: ${params.closeRatePct}%</div>
      <h2>1. Tổng hợp Giá trị Hàng tháng</h2>
      <table>
        <tr>
          <td class="kpi-box"><div class="kpi-label">Tiết kiệm quảng cáo / tháng</div><div class="kpi-val">${params.adCostSavedVnd.toLocaleString("vi-VN")} đ</div></td>
          <td class="kpi-box"><div class="kpi-label">Doanh thu dự kiến CRM</div><div class="kpi-val">${params.estCrmRevenueVnd.toLocaleString("vi-VN")} đ</div></td>
          <td class="kpi-box"><div class="kpi-label">Tổng giá trị tạo ra / tháng</div><div class="kpi-val">${params.totalMonthlyValueVnd.toLocaleString("vi-VN")} đ</div></td>
        </tr>
      </table>
      <h2>2. Đóng góp ROI theo từng Fanpage / Kênh</h2>
      <table>
        <thead>
          <tr><th>#</th><th>Tên kênh</th><th class="num">Tiết kiệm Ads</th><th class="num">Doanh thu CRM</th><th class="num">Tổng giá trị</th></tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
    downloadWordHtmlDocument(`SocialFlow-BaoCao-ROI-${dateStamp}.doc`, "Báo cáo ROI SocialFlow", bodyHtml);
    return;
  }

  // PDF export
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  let y = 52;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("SOCIALFLOW - MONTHLY ROI & AD-SPEND SAVED REPORT", 44, y);
  y += 22;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(80, 90, 105);
  doc.text(
    `Date: ${dateStamp} | CPM: ${params.cpmVnd.toLocaleString("en-US")} VND | Avg Order: ${params.avgOrderVnd.toLocaleString("en-US")} VND | Close Rate: ${params.closeRatePct}%`,
    44,
    y,
  );
  y += 28;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("1. Monthly Financial Impact", 44, y);
  y += 20;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.text(`Monthly Organic Views: ${params.monthlyOrganicViews.toLocaleString("en-US")}`, 56, y);
  y += 17;
  doc.text(`Estimated Ad-Spend Saved: ${params.adCostSavedVnd.toLocaleString("en-US")} VND`, 56, y);
  y += 17;
  doc.text(`Projected CRM Orders: ${params.estOrdersPerMonth} orders / month`, 56, y);
  y += 17;
  doc.text(`Projected CRM Revenue: ${params.estCrmRevenueVnd.toLocaleString("en-US")} VND`, 56, y);
  y += 17;
  doc.setFont("helvetica", "bold");
  doc.text(`Total Monthly ROI Value: ${params.totalMonthlyValueVnd.toLocaleString("en-US")} VND`, 56, y);
  y += 30;

  doc.setFontSize(12);
  doc.text("2. Per-Channel ROI Breakdown (Million VND)", 44, y);
  y += 20;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  params.perPageBreakdown.forEach((p, idx) => {
    doc.text(
      `${idx + 1}. ${removeVietnameseDiacriticsForPdf(p.fullName)} — Ad Saved: ${p.adSavedTr.toFixed(2)}M | CRM Rev: ${p.revenueTr.toFixed(2)}M | Total: ${(p.adSavedTr + p.revenueTr).toFixed(2)}M VND`,
      52,
      y,
    );
    y += 16;
  });
  doc.save(`SocialFlow-BaoCao-ROI-${dateStamp}.pdf`);
}

export interface SaaSCustomerExportRow {
  customerName: string;
  phone: string;
  brand: string;
  planName: string;
  cycle: "monthly" | "annual";
  amountVnd: number;
  statusLabel: string;
  licenseKey: string;
  memo: string;
  expiresAt: string;
  domain?: string;
}

export function exportSaaSCustomersReport(
  format: "word" | "excel" | "pdf",
  rows: SaaSCustomerExportRow[],
  summary: {
    totalCustomers: number;
    activeCount: number;
    pendingCount: number;
    mrrVnd: number;
    totalCollectedVnd: number;
  },
) {
  const dateStamp = new Date().toISOString().slice(0, 10);

  if (format === "excel") {
    const wb = XLSX.utils.book_new();
    const kpiRows = [
      { "Chỉ số kinh doanh SaaS": "Ngày xuất báo cáo", "Giá trị": dateStamp },
      { "Chỉ số kinh doanh SaaS": "Tổng khách hàng phần mềm", "Giá trị": summary.totalCustomers },
      { "Chỉ số kinh doanh SaaS": "Đang hoạt động (Active)", "Giá trị": summary.activeCount },
      { "Chỉ số kinh doanh SaaS": "Chờ duyệt chuyển khoản VietQR", "Giá trị": summary.pendingCount },
      { "Chỉ số kinh doanh SaaS": "Doanh thu định kỳ tháng (MRR - VND)", "Giá trị": summary.mrrVnd },
      { "Chỉ số kinh doanh SaaS": "Tổng doanh thu đã ghi nhận (VND)", "Giá trị": summary.totalCollectedVnd },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(kpiRows), "TongHop_SaaS");

    const listRows = rows.map((r, i) => ({
      STT: i + 1,
      "Khách hàng": r.customerName,
      "SĐT / Zalo": r.phone,
      "Thương hiệu / Cửa hàng": r.brand,
      "Gói phần mềm": r.planName,
      "Chu kỳ": r.cycle === "annual" ? "Năm (-20%)" : "Tháng",
      "Giá trị đơn (VND)": r.amountVnd,
      "Trạng thái": r.statusLabel,
      "Mã bản quyền (License)": r.licenseKey || "Chưa cấp",
      "Mã đối soát VietQR": r.memo,
      "Hạn sử dụng": r.expiresAt,
      "Tên miền riêng": r.domain || "",
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(listRows), "KhachHang_SaaS");
    XLSX.writeFile(wb, `SocialFlow-KhachHang-SaaS-${dateStamp}.xlsx`);
    return;
  }

  if (format === "word") {
    const tableRows = rows
      .map(
        (r, i) => `<tr>
          <td>${i + 1}</td>
          <td><strong>${escapeHtml(r.customerName)}</strong><br/><span style="color:#64748b;font-size:9pt;">${escapeHtml(r.brand)}</span></td>
          <td>${escapeHtml(r.phone)}</td>
          <td><strong>${escapeHtml(r.planName)}</strong> (${r.cycle === "annual" ? "Năm" : "Tháng"})</td>
          <td class="num">${r.amountVnd.toLocaleString("vi-VN")} đ</td>
          <td>${escapeHtml(r.statusLabel)}</td>
          <td><code>${escapeHtml(r.licenseKey || "Chờ kích hoạt")}</code></td>
          <td>${escapeHtml(r.expiresAt)}</td>
        </tr>`,
      )
      .join("");

    const bodyHtml = `
      <h1>BÁO CÁO QUẢN LÝ KHÁCH HÀNG &amp; BẢN QUYỀN PHẦN MỀM SOCIALFLOW</h1>
      <div class="meta">Ngày xuất: <strong>${escapeHtml(new Date().toLocaleString("vi-VN"))}</strong> &nbsp;|&nbsp; Tổng khách hàng: <strong>${summary.totalCustomers}</strong></div>
      <h2>1. Tổng hợp Doanh thu SaaS</h2>
      <table>
        <tr>
          <td class="kpi-box"><div class="kpi-label">Doanh thu định kỳ / tháng (MRR)</div><div class="kpi-val">${summary.mrrVnd.toLocaleString("vi-VN")} đ</div></td>
          <td class="kpi-box"><div class="kpi-label">Tổng doanh thu ghi nhận</div><div class="kpi-val">${summary.totalCollectedVnd.toLocaleString("vi-VN")} đ</div></td>
          <td class="kpi-box"><div class="kpi-label">Đang hoạt động / Chờ VietQR</div><div class="kpi-val">${summary.activeCount} / ${summary.pendingCount}</div></td>
        </tr>
      </table>
      <h2>2. Danh sách Khách hàng &amp; Mã Bản Quyền</h2>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Khách hàng &amp; Thương hiệu</th>
            <th>SĐT / Zalo</th>
            <th>Gói &amp; Chu kỳ</th>
            <th class="num">Giá trị</th>
            <th>Trạng thái</th>
            <th>License Key</th>
            <th>Hết hạn</th>
          </tr>
        </thead>
        <tbody>${tableRows || '<tr><td colspan="8">Chưa có khách hàng SaaS.</td></tr>'}</tbody>
      </table>
    `;
    downloadWordHtmlDocument(
      `SocialFlow-KhachHang-SaaS-${dateStamp}.doc`,
      "Danh sách Khách hàng SaaS SocialFlow",
      bodyHtml,
    );
    return;
  }

  // PDF Export
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  let y = 48;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("SOCIALFLOW - SAAS CUSTOMERS & LICENSES REPORT", 40, y);
  y += 20;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(80, 90, 105);
  doc.text(
    `Date: ${dateStamp} | Total: ${summary.totalCustomers} | Active: ${summary.activeCount} | Pending VietQR: ${summary.pendingCount} | MRR: ${summary.mrrVnd.toLocaleString("en-US")} VND`,
    40,
    y,
  );
  y += 24;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("Customer Subscriptions & License Directory", 40, y);
  y += 18;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  rows.forEach((r, idx) => {
    const line = `${idx + 1}. ${removeVietnameseDiacriticsForPdf(r.customerName)} (${removeVietnameseDiacriticsForPdf(r.brand)}) | ${r.phone} | ${r.planName} (${r.cycle}) | ${r.amountVnd.toLocaleString("en-US")} VND | ${removeVietnameseDiacriticsForPdf(r.statusLabel)} | Key: ${r.licenseKey || "Pending"} | Exp: ${r.expiresAt}`;
    const wrapped = doc.splitTextToSize(line, 510);
    doc.text(wrapped, 42, y);
    y += wrapped.length * 13 + 5;
    if (y > 760) {
      doc.addPage();
      y = 48;
    }
  });

  doc.save(`SocialFlow-KhachHang-SaaS-${dateStamp}.pdf`);
}

export function downloadPhoneImportTemplate() {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    {
      fullName: "Nguyễn Minh Tuấn",
      phone: "0909123456",
      city: "TP. Hồ Chí Minh",
      interest: "Kinh doanh thời trang",
      sourceGroup: "Tệp SĐT Khách hàng VIP",
    },
    {
      fullName: "Hoàng Thị Ngọc Anh",
      phone: "0912876543",
      city: "Hà Nội",
      interest: "Cà phê đặc sản & Decor",
      sourceGroup: "Tệp SĐT Sự kiện Q4",
    },
  ];
  const sheet = XLSX.utils.json_to_sheet(sampleRows);
  XLSX.utils.book_append_sheet(wb, sheet, "MauNhapSDT");
  XLSX.writeFile(wb, "SocialFlow-Mau-Danh-Sach-SDT.xlsx");
}

export async function parsePhoneContactsFile(file: File, ownerId: string): Promise<ContactLead[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);

  return rows
    .map((row, idx): ContactLead | null => {
      const fullName = String(
        row.fullName ?? row["Họ và tên"] ?? row["Ho ten"] ?? row.name ?? row.Name ?? "",
      ).trim();
      const phone = String(
        row.phone ?? row["Số điện thoại"] ?? row["SDT"] ?? row.Phone ?? "",
      ).trim();

      if (!fullName && !phone) return null;

      return {
        id: `import-${Date.now()}-${idx}`,
        ownerId,
        fullName: fullName || `Liên hệ ${phone}`,
        phone: phone || "Chưa có SĐT",
        city: String(row.city ?? row["Tỉnh / Thành"] ?? row["Thanh pho"] ?? "Việt Nam").trim(),
        interest: String(
          row.interest ?? row["Sở thích / Ngành"] ?? row["Nganh"] ?? "Khách hàng tiềm năng",
        ).trim(),
        sourceGroup: String(row.sourceGroup ?? row["Nguồn"] ?? file.name).trim(),
        friendStatus: "discovered",
        lastInteractionSummary: "Vừa nhập từ tệp dữ liệu SĐT; sẵn sàng quét hồ sơ & kết bạn tự động.",
      };
    })
    .filter((item): item is ContactLead => item !== null)
    .slice(0, 100);
}
