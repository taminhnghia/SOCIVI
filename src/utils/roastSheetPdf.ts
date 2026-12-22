import { jsPDF } from "jspdf";
import type { GrindType, RoarOrderRecord } from "./orderLabelsPdf";
import { formatVnd } from "./productCatalog";

export interface RoastBatchRow {
  key: string;
  sku: string;
  productName: string;
  grindType: GrindType;
  unit: string;
  orderCount: number;
  totalUnits: number;
  roastedKg: number;
  greenBeanKg: number; // ~18% roast weight loss -> roastedKg / 0.82
  orderCodes: string[];
  batchCodes: string[];
}

export interface DailyRoastSummary {
  dateLabel: string;
  pendingOrderCount: number;
  totalUnits: number;
  totalRoastedKg: number;
  totalGreenBeanKg: number;
  totalValueVnd: number;
  rows: RoastBatchRow[];
}

function estimateKgPerUnit(unit: string, productName: string): number {
  const combined = `${unit} ${productName}`.toLowerCase();
  const kgMatch = combined.match(/(\d+(?:[.,]\d+)?)\s*kg/);
  if (kgMatch) return parseFloat(kgMatch[1].replace(",", ".")) || 1;
  const gramMatch = combined.match(/(\d{2,4})\s*g/);
  if (gramMatch) {
    const g = parseFloat(gramMatch[1]);
    if (g > 0) return g / 1000;
  }
  if (combined.includes("drip") || combined.includes("túi lọc")) return 0.15;
  if (combined.includes("hộp quà") || combined.includes("box")) return 0.5;
  return 0.5;
}

export function consolidateDailyRoastBatches(orders: RoarOrderRecord[]): DailyRoastSummary {
  const pending = orders.filter((o) => o.status === "pending_roast");
  const map = new Map<string, RoastBatchRow>();

  for (const order of pending) {
    const key = `${order.sku}__${order.grindType}`;
    const kgPerUnit = estimateKgPerUnit(order.unit, order.productName);
    const roastedKg = Number((order.qty * kgPerUnit).toFixed(2));
    const greenBeanKg = Number((roastedKg / 0.82).toFixed(2));

    const existing = map.get(key);
    if (existing) {
      existing.orderCount += 1;
      existing.totalUnits += order.qty;
      existing.roastedKg = Number((existing.roastedKg + roastedKg).toFixed(2));
      existing.greenBeanKg = Number((existing.greenBeanKg + greenBeanKg).toFixed(2));
      existing.orderCodes.push(order.orderCode);
      if (!existing.batchCodes.includes(order.batchCode)) {
        existing.batchCodes.push(order.batchCode);
      }
    } else {
      map.set(key, {
        key,
        sku: order.sku,
        productName: order.productName,
        grindType: order.grindType,
        unit: order.unit,
        orderCount: 1,
        totalUnits: order.qty,
        roastedKg,
        greenBeanKg,
        orderCodes: [order.orderCode],
        batchCodes: [order.batchCode],
      });
    }
  }

  const rows = Array.from(map.values()).sort((a, b) => b.roastedKg - a.roastedKg);
  const totalRoastedKg = Number(rows.reduce((s, r) => s + r.roastedKg, 0).toFixed(2));
  const totalGreenBeanKg = Number(rows.reduce((s, r) => s + r.greenBeanKg, 0).toFixed(2));
  const totalUnits = rows.reduce((s, r) => s + r.totalUnits, 0);
  const totalValueVnd = pending.reduce((s, o) => s + o.totalVnd, 0);

  return {
    dateLabel: new Date().toISOString().slice(0, 10),
    pendingOrderCount: pending.length,
    totalUnits,
    totalRoastedKg,
    totalGreenBeanKg,
    totalValueVnd,
    rows,
  };
}

function stripDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

export function exportDailyRoastSheetPdf(summary: DailyRoastSummary, roasterName: string): void {
  const doc = new jsPDF({ unit: "pt", format: "a4" });

  // Dark Header Band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 595, 84, "F");
  doc.setTextColor(251, 191, 36);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("ROAR COFFEE® - LENH RANG XUONG TRONG NGAY", 40, 38);
  doc.setTextColor(226, 232, 240);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `Ngay: ${summary.dateLabel}  |  Phu trach: ${stripDiacritics(roasterName)}  |  Hao hut rang du tinh: 18%`,
    40,
    60,
  );

  // Summary KPI Strip
  let y = 108;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(40, y, 515, 54, 6, 6, "FD");
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(`Tong don cho rang: ${summary.pendingOrderCount}`, 54, y + 22);
  doc.text(`Tong san luong: ${summary.totalUnits} goi/hop`, 200, y + 22);
  doc.setTextColor(180, 83, 9);
  doc.text(`Thanh pham: ${summary.totalRoastedKg.toFixed(2)} kg`, 54, y + 42);
  doc.setTextColor(21, 128, 61);
  doc.text(`Hat nhan xanh can can: ${summary.totalGreenBeanKg.toFixed(2)} kg`, 200, y + 42);
  doc.setTextColor(37, 99, 235);
  doc.text(
    `Gia tri: ${stripDiacritics(formatVnd(summary.totalValueVnd))}`,
    415,
    y + 42,
  );

  // Table Header
  y += 78;
  doc.setFillColor(241, 245, 249);
  doc.rect(40, y, 515, 26, "F");
  doc.setTextColor(51, 65, 85);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("SKU & SAN PHAM", 48, y + 16);
  doc.text("CO XAY", 255, y + 16);
  doc.text("SL", 365, y + 16, { align: "right" });
  doc.text("THANH PHAM", 448, y + 16, { align: "right" });
  doc.text("NHAN XANH", 545, y + 16, { align: "right" });

  y += 40;
  for (const row of summary.rows) {
    if (y > 740) {
      doc.addPage();
      y = 56;
    }
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    const titleLines = doc.splitTextToSize(`[${row.sku}] ${stripDiacritics(row.productName)}`, 195);
    doc.text(titleLines, 48, y);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(stripDiacritics(row.grindType), 255, y);
    doc.text(`${row.totalUnits}`, 365, y, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.text(`${row.roastedKg.toFixed(2)} kg`, 448, y, { align: "right" });
    doc.setTextColor(21, 128, 61);
    doc.text(`${row.greenBeanKg.toFixed(2)} kg`, 545, y, { align: "right" });

    const blockHeight = Math.max(26, titleLines.length * 12 + 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Don gop: ${row.orderCodes.join(", ")}`, 48, y + blockHeight - 6);

    y += blockHeight + 8;
    doc.setDrawColor(226, 232, 240);
    doc.line(40, y - 4, 555, y - 4);
  }

  y += 26;
  if (y > 760) {
    doc.addPage();
    y = 60;
  }
  doc.setTextColor(51, 65, 85);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("THO RANG XAC NHAN (ROAST MASTER)", 135, y, { align: "center" });
  doc.text("QUAN LY XUONG / DONG GOI", 445, y, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("(Ky ten & ghi gio hoan tat me)", 135, y + 15, { align: "center" });
  doc.text("(Da kiem du so goi & dan tem QR)", 445, y + 15, { align: "center" });

  doc.save(`LenhRangXuong-${summary.dateLabel}.pdf`);
}
