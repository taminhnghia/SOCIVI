import { jsPDF } from "jspdf";
import { formatVnd } from "./productCatalog";
import type { RoarOrderRecord } from "./orderLabelsPdf";

export interface RawMaterialItem {
  id: string;
  code: string;
  name: string;
  category: "green_bean" | "packaging";
  unit: "kg" | "cái";
  stockQty: number;
  reorderThreshold: number;
  suggestedOrderQty: number;
  unitCostVnd: number;
  supplierName: string;
  supplierPhone: string;
}

const RAW_MATERIALS_KEY = "socialflow_raw_materials_v1";

export const INITIAL_RAW_MATERIALS: RawMaterialItem[] = [
  {
    id: "rm-robusta-honey",
    code: "GB-ROB-HONEY",
    name: "Nhân Xanh Robusta Honey Đắk Lắk (Sàng 18)",
    category: "green_bean",
    unit: "kg",
    stockQty: 42,
    reorderThreshold: 50,
    suggestedOrderQty: 120,
    unitCostVnd: 132000,
    supplierName: "Nông Trại Cư M'gar Specialty",
    supplierPhone: "0914228901",
  },
  {
    id: "rm-arabica-cd",
    code: "GB-ARA-CAUDAT",
    name: "Nhân Xanh Arabica Cầu Đất Washed (1.500m)",
    category: "green_bean",
    unit: "kg",
    stockQty: 28,
    reorderThreshold: 35,
    suggestedOrderQty: 80,
    unitCostVnd: 205000,
    supplierName: "HTX Cà Phê Cầu Đất Farm",
    supplierPhone: "0908551234",
  },
  {
    id: "rm-zipper-500g",
    code: "PKG-ZIP-500",
    name: "Túi Zipper Đáy Bằng Van 1 Chiều (500g)",
    category: "packaging",
    unit: "cái",
    stockQty: 185,
    reorderThreshold: 250,
    suggestedOrderQty: 1000,
    unitCostVnd: 4800,
    supplierName: "Xưởng Bao Bì Xanh Sài Gòn",
    supplierPhone: "0933884120",
  },
  {
    id: "rm-gift-box",
    code: "PKG-BOX-GIFT",
    name: "Hộp Quà Cứng Ép Kim ROAR Reserve",
    category: "packaging",
    unit: "cái",
    stockQty: 34,
    reorderThreshold: 50,
    suggestedOrderQty: 150,
    unitCostVnd: 42000,
    supplierName: "In Ấn Hộp Cao Cấp Phú Nhuận",
    supplierPhone: "0909661742",
  },
  {
    id: "rm-qr-labels",
    code: "PKG-LBL-QR",
    name: "Cuộn Tem Nhiệt Ngày Rang & QR (100×70mm)",
    category: "packaging",
    unit: "cái",
    stockQty: 420,
    reorderThreshold: 300,
    suggestedOrderQty: 1500,
    unitCostVnd: 450,
    supplierName: "Vật Tư In Tem Tân Bình",
    supplierPhone: "0977331098",
  },
];

export function loadRawMaterials(): RawMaterialItem[] {
  if (typeof window === "undefined") return INITIAL_RAW_MATERIALS;
  try {
    const raw = window.localStorage.getItem(RAW_MATERIALS_KEY);
    if (!raw) return INITIAL_RAW_MATERIALS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as RawMaterialItem[])
      : INITIAL_RAW_MATERIALS;
  } catch {
    return INITIAL_RAW_MATERIALS;
  }
}

export function saveRawMaterials(items: RawMaterialItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RAW_MATERIALS_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

function estimateBagWeightKg(unitLabel: string): number {
  const lower = unitLabel.toLowerCase();
  if (lower.includes("1kg") || lower.includes("1 kg")) return 1.0;
  if (lower.includes("250g")) return 0.25;
  if (lower.includes("hộp") || lower.includes("set")) return 0.5;
  return 0.5;
}

/**
 * Automatically deducts green beans (+18% roast weight loss) and packaging BOM
 * when a daily roast batch transitions from pending_roast -> packing.
 */
export function deductBomForRoastedOrders(roastedOrders: RoarOrderRecord[]): {
  updatedMaterials: RawMaterialItem[];
  totalGreenBeanDeductedKg: number;
  totalBagsDeducted: number;
  lowStockAlerts: RawMaterialItem[];
} {
  const materials = loadRawMaterials();
  let robustaKg = 0;
  let arabicaKg = 0;
  let zipperBags = 0;
  let giftBoxes = 0;
  let qrLabels = 0;

  for (const order of roastedOrders) {
    const roastedKg = order.qty * estimateBagWeightKg(order.unit);
    const greenKg = Number((roastedKg * 1.18).toFixed(2));
    const skuUpper = order.sku.toUpperCase();

    if (skuUpper.includes("ARABICA")) {
      arabicaKg += greenKg;
    } else if (skuUpper.includes("ESP")) {
      robustaKg += Number((greenKg * 0.65).toFixed(2));
      arabicaKg += Number((greenKg * 0.35).toFixed(2));
    } else {
      robustaKg += greenKg;
    }

    if (skuUpper.includes("GIFT") || order.unit.toLowerCase().includes("hộp")) {
      giftBoxes += order.qty;
    } else {
      zipperBags += order.qty;
    }
    qrLabels += order.qty;
  }

  const updatedMaterials = materials.map((item) => {
    let delta = 0;
    if (item.code === "GB-ROB-HONEY") delta = robustaKg;
    if (item.code === "GB-ARA-CAUDAT") delta = arabicaKg;
    if (item.code === "PKG-ZIP-500") delta = zipperBags;
    if (item.code === "PKG-BOX-GIFT") delta = giftBoxes;
    if (item.code === "PKG-LBL-QR") delta = qrLabels;

    if (delta <= 0) return item;
    const nextQty = Math.max(0, Number((item.stockQty - delta).toFixed(2)));
    return { ...item, stockQty: nextQty };
  });

  saveRawMaterials(updatedMaterials);
  const lowStockAlerts = updatedMaterials.filter((m) => m.stockQty <= m.reorderThreshold);

  return {
    updatedMaterials,
    totalGreenBeanDeductedKg: Number((robustaKg + arabicaKg).toFixed(2)),
    totalBagsDeducted: zipperBags + giftBoxes,
    lowStockAlerts,
  };
}

function stripDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

export function buildSupplierPoZaloText(items: RawMaterialItem[], brandName: string): string {
  const lowItems = items.filter((i) => i.stockQty <= i.reorderThreshold);
  const target = lowItems.length > 0 ? lowItems : items.slice(0, 3);
  const lines = target.map(
    (m, idx) =>
      `${idx + 1}. ${m.name} (${m.code}): Đặt thêm ${m.suggestedOrderQty} ${m.unit} (~${formatVnd(m.suggestedOrderQty * m.unitCostVnd)}) — NCC: ${m.supplierName} (${m.supplierPhone})`,
  );
  const totalVnd = target.reduce((s, m) => s + m.suggestedOrderQty * m.unitCostVnd, 0);
  return `📦 ĐỀ NGHỊ NHẬP NGUYÊN LIỆU XƯỞNG RANG — ${brandName}\nNgày: ${new Date().toISOString().slice(0, 10)}\n\n${lines.join("\n")}\n\n💰 Tổng dự kiến: ${formatVnd(totalVnd)}\nNhờ anh/chị xác nhận lịch giao sớm giúp xưởng để kịp mẻ rang tuần này nhé!`;
}

export function exportSupplierAutoPoPdf(items: RawMaterialItem[], brandName: string): void {
  const lowItems = items.filter((i) => i.stockQty <= i.reorderThreshold);
  const target = lowItems.length > 0 ? lowItems : items;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const dateStr = new Date().toISOString().slice(0, 10);

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 595, 78, "F");
  doc.setTextColor(251, 191, 36);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(`${stripDiacritics(brandName)} - PHIEU DAT HANG NHA CUNG CAP (AUTO-PO)`, 42, 38);
  doc.setTextColor(226, 232, 240);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(`Ngay lap tu dong: ${dateStr}  |  So hang muc can nhap bo sung: ${target.length}`, 42, 58);

  let y = 108;
  doc.setFillColor(241, 245, 249);
  doc.rect(42, y, 511, 24, "F");
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("MA / NGUYEN LIEU", 50, y + 16);
  doc.text("TON KHO", 265, y + 16);
  doc.text("SL DAT THEM", 330, y + 16);
  doc.text("TAM TINH (VND)", 455, y + 16);
  y += 38;

  let grandTotal = 0;
  doc.setFont("helvetica", "normal");
  for (const m of target) {
    const sub = m.suggestedOrderQty * m.unitCostVnd;
    grandTotal += sub;
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.text(`[${m.code}] ${stripDiacritics(m.name).slice(0, 36)}`, 50, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8);
    doc.text(`NCC: ${stripDiacritics(m.supplierName)} - ${m.supplierPhone}`, 50, y + 12);
    doc.setFontSize(9);
    doc.setTextColor(185, 28, 28);
    doc.text(`${m.stockQty} ${stripDiacritics(m.unit)}`, 265, y + 4);
    doc.setTextColor(15, 23, 42);
    doc.text(`${m.suggestedOrderQty} ${stripDiacritics(m.unit)}`, 330, y + 4);
    doc.text(formatVnd(sub).replace("₫", "d"), 455, y + 4);
    doc.setDrawColor(226, 232, 240);
    doc.line(42, y + 20, 553, y + 20);
    y += 34;
  }

  y += 12;
  doc.setFillColor(236, 253, 245);
  doc.roundedRect(42, y, 511, 38, 6, 6, "F");
  doc.setTextColor(6, 95, 70);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    `TONG GIA TRI DON NHAP HANG DU KIEN: ${formatVnd(grandTotal).replace("₫", " VND")}`,
    56,
    y + 23,
  );

  doc.save(`AutoPO-NguyenLieu-${dateStr}.pdf`);
}
