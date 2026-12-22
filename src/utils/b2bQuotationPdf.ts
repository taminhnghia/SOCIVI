import { jsPDF } from "jspdf";
import type { CatalogProduct } from "./productCatalog";
import { formatVnd } from "./productCatalog";

export interface QuoteLineItem {
  product: CatalogProduct;
  qty: number;
  priceTier: "wholesale" | "retail";
}

export interface B2BQuotationPayload {
  quoteCode: string;
  customerName: string;
  customerPhone: string;
  customerCity: string;
  companyName?: string;
  salesRepName: string;
  websiteUrl: string;
  includeVat: boolean;
  vatRatePercent: number;
  items: QuoteLineItem[];
  customNote?: string;
}

export interface QuotationTotals {
  totalUnits: number;
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  afterDiscount: number;
  vatAmount: number;
  grandTotal: number;
}

function stripDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

function formatAsciiVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("en-US")} VND`;
}

export function calculateQuotationTotals(
  items: QuoteLineItem[],
  includeVat: boolean,
  vatRatePercent = 8,
): QuotationTotals {
  const validItems = items.filter((item) => item.qty > 0);
  const totalUnits = validItems.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = validItems.reduce((sum, item) => {
    const unitPrice =
      item.priceTier === "wholesale"
        ? item.product.wholesalePriceVnd
        : item.product.retailPriceVnd;
    return sum + unitPrice * item.qty;
  }, 0);

  // Automatic volume tier discount (ROAR COFFEE B2B / Corporate Gift policy)
  let discountPercent = 0;
  if (totalUnits >= 100) discountPercent = 15;
  else if (totalUnits >= 50) discountPercent = 10;
  else if (totalUnits >= 20) discountPercent = 5;

  const discountAmount = Math.round((subtotal * discountPercent) / 100);
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const vatAmount = includeVat ? Math.round((afterDiscount * vatRatePercent) / 100) : 0;
  const grandTotal = afterDiscount + vatAmount;

  return {
    totalUnits,
    subtotal,
    discountPercent,
    discountAmount,
    afterDiscount,
    vatAmount,
    grandTotal,
  };
}

export function buildZaloQuoteMessage(payload: B2BQuotationPayload): string {
  const totals = calculateQuotationTotals(
    payload.items,
    payload.includeVat,
    payload.vatRatePercent,
  );
  const firstName = payload.customerName.trim().split(/\s+/).slice(-1)[0] || "anh/chị";
  const lineTexts = payload.items
    .filter((it) => it.qty > 0)
    .map((it, idx) => {
      const unitPrice =
        it.priceTier === "wholesale" ? it.product.wholesalePriceVnd : it.product.retailPriceVnd;
      const lineSum = unitPrice * it.qty;
      return `${idx + 1}. ${it.product.name} (${it.product.sku})\n   SL: ${it.qty} ${it.product.unit} × ${formatVnd(unitPrice)} = ${formatVnd(lineSum)}`;
    });

  const discountLine =
    totals.discountPercent > 0
      ? `• Chiết khấu số lượng (${totals.discountPercent}%): -${formatVnd(totals.discountAmount)}\n`
      : "";
  const vatLine = payload.includeVat
    ? `• Thuế VAT (${payload.vatRatePercent}%): ${formatVnd(totals.vatAmount)}\n`
    : "• Giá chưa bao gồm VAT (hỗ trợ xuất hóa đơn VAT theo yêu cầu)\n";

  return `Chào ${firstName}, ${payload.salesRepName} gửi bảng báo giá chính thức mã #${payload.quoteCode} từ ROAR COFFEE® ạ:\n\n${lineTexts.join("\n")}\n\n• Tạm tính: ${formatVnd(totals.subtotal)}\n${discountLine}${vatLine}👉 TỔNG THANH TOÁN: ${formatVnd(totals.grandTotal)}\n\n• Cam kết: Hạt rang mộc mới trong 48h, hỗ trợ mẫu thử 500g cho chủ quán & ép kim logo hộp quà doanh nghiệp.\n• Website: ${payload.websiteUrl}\n${firstName} xem file PDF chi tiết em đính kèm, cần điều chỉnh số lượng nhắn em xử lý ngay nha!`;
}

export function exportB2BQuotationPdf(payload: B2BQuotationPayload): void {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const totals = calculateQuotationTotals(
    payload.items,
    payload.includeVat,
    payload.vatRatePercent,
  );

  const issueDate = new Date();
  const validUntil = new Date(issueDate.getTime() + 7 * 24 * 60 * 60 * 1000);

  // Header Brand Banner
  doc.setFillColor(15, 23, 42); // Slate-900
  doc.rect(0, 0, 595, 92, "F");

  doc.setTextColor(251, 191, 36); // Amber-400
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("ROAR COFFEE®", 42, 42);

  doc.setTextColor(226, 232, 240);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("Khoi Ban Linh. Dam Chat Rieng.  |  Specialty Roasted Coffee & B2B/OEM Solutions", 42, 60);
  doc.text(`Website: ${payload.websiteUrl}`, 42, 75);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("BANG BAO GIA / QUOTATION", 553, 42, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(`So: ${payload.quoteCode}`, 553, 60, { align: "right" });
  doc.text(
    `Ngay lap: ${issueDate.toLocaleDateString("en-GB")}  |  Hieu luc den: ${validUntil.toLocaleDateString("en-GB")}`,
    553,
    75,
    { align: "right" },
  );

  // Customer & Sender Info Grid
  let y = 118;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(42, y, 511, 74, 6, 6, "FD");

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("KINH GUI KHACH HANG / BILL TO:", 56, y + 20);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `Khach hang: ${stripDiacritics(payload.customerName)}${payload.companyName ? ` - ${stripDiacritics(payload.companyName)}` : ""}`,
    56,
    y + 37,
  );
  doc.text(
    `Dien thoai / Zalo: ${stripDiacritics(payload.customerPhone || "Lien he truc tiep")}  |  Khu vuc: ${stripDiacritics(payload.customerCity || "Viet Nam")}`,
    56,
    y + 53,
  );

  doc.setFont("helvetica", "bold");
  doc.text("PHU TRACH KINH DOANH:", 370, y + 20);
  doc.setFont("helvetica", "normal");
  doc.text(stripDiacritics(payload.salesRepName), 370, y + 37);
  doc.text("Chinh sach: Ho tro mau thu & VAT", 370, y + 53);

  y += 98;

  // Table Header
  doc.setFillColor(241, 245, 249);
  doc.rect(42, y, 511, 26, "F");
  doc.setDrawColor(203, 213, 225);
  doc.line(42, y + 26, 553, y + 26);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text("#", 50, y + 17);
  doc.text("SAN PHAM & MA SKU", 72, y + 17);
  doc.text("DVT", 315, y + 17);
  doc.text("SL", 370, y + 17, { align: "right" });
  doc.text("DON GIA", 455, y + 17, { align: "right" });
  doc.text("THANH TIEN", 545, y + 17, { align: "right" });

  y += 38;

  // Table Rows
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.2);
  const activeItems = payload.items.filter((i) => i.qty > 0);
  activeItems.forEach((item, index) => {
    const unitPrice =
      item.priceTier === "wholesale"
        ? item.product.wholesalePriceVnd
        : item.product.retailPriceVnd;
    const lineTotal = unitPrice * item.qty;

    const titleLines = doc.splitTextToSize(
      `${stripDiacritics(item.product.name)} [${item.product.sku}]`,
      230,
    );
    const tierTag = item.priceTier === "wholesale" ? "Gia Si B2B" : "Gia Le";

    if (y > 670) {
      doc.addPage();
      y = 56;
    }

    doc.setTextColor(15, 23, 42);
    doc.text(String(index + 1), 50, y);
    doc.setFont("helvetica", "bold");
    doc.text(titleLines, 72, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8);
    doc.text(
      `${tierTag} - ${stripDiacritics(item.product.shortNote).slice(0, 62)}`,
      72,
      y + titleLines.length * 12 + 2,
    );

    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text(stripDiacritics(item.product.unit), 315, y);
    doc.text(String(item.qty), 370, y, { align: "right" });
    doc.text(formatAsciiVnd(unitPrice), 455, y, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.text(formatAsciiVnd(lineTotal), 545, y, { align: "right" });
    doc.setFont("helvetica", "normal");

    const rowHeight = Math.max(30, titleLines.length * 12 + 18);
    doc.setDrawColor(226, 232, 240);
    doc.line(42, y + rowHeight - 8, 553, y + rowHeight - 8);
    y += rowHeight;
  });

  // Totals Summary Box
  y += 10;
  if (y > 640) {
    doc.addPage();
    y = 56;
  }

  const boxX = 310;
  const boxW = 243;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(boxX, y, boxW, 118, 6, 6, "FD");

  let sy = y + 22;
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Tam tinh (${totals.totalUnits} don vi):`, boxX + 14, sy);
  doc.setTextColor(15, 23, 42);
  doc.text(formatAsciiVnd(totals.subtotal), boxX + boxW - 14, sy, { align: "right" });

  sy += 20;
  doc.setTextColor(71, 85, 105);
  doc.text(`Chiet khau so luong (${totals.discountPercent}%):`, boxX + 14, sy);
  doc.setTextColor(22, 163, 74);
  doc.text(`- ${formatAsciiVnd(totals.discountAmount)}`, boxX + boxW - 14, sy, { align: "right" });

  sy += 20;
  doc.setTextColor(71, 85, 105);
  doc.text(
    payload.includeVat ? `Thue VAT (${payload.vatRatePercent}%):` : "Thue VAT (Khong ap dung):",
    boxX + 14,
    sy,
  );
  doc.setTextColor(15, 23, 42);
  doc.text(formatAsciiVnd(totals.vatAmount), boxX + boxW - 14, sy, { align: "right" });

  sy += 14;
  doc.setDrawColor(148, 163, 184);
  doc.line(boxX + 14, sy, boxX + boxW - 14, sy);

  sy += 22;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text("TONG CONG:", boxX + 14, sy);
  doc.setTextColor(37, 99, 235);
  doc.text(formatAsciiVnd(totals.grandTotal), boxX + boxW - 14, sy, { align: "right" });

  // Terms & Commitments on the Left of Summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text("DIEU KHOAN & CAM KET:", 42, y + 18);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const terms = [
    "- Chiet khau tu dong: >=20 don vi (-5%), >=50 (-10%), >=100 (-15%).",
    "- Ca phe rang moc moi trong 48 gio truoc khi giao.",
    "- Ho tro mau thu 500g cho chu quan & in logo hop qua tu 30 hop.",
    "- Giao hang toan quoc trong 1-3 ngay lam viec.",
    payload.customNote ? `- Ghi chu: ${stripDiacritics(payload.customNote)}` : "",
  ].filter(Boolean);
  let ty = y + 34;
  terms.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, 252);
    doc.text(wrapped, 42, ty);
    ty += wrapped.length * 12 + 3;
  });

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(42, 790, 553, 790);
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `ROAR COFFEE® | ${payload.websiteUrl} | Dai dien: ${stripDiacritics(payload.salesRepName)}`,
    297,
    808,
    { align: "center" },
  );

  doc.save(`BaoGia-${payload.quoteCode}.pdf`);
}
