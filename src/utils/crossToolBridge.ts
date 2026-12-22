// Cross-Tool Workflow Bridge (1-Tap Handoffs across CRM, Inventory, Contracts, Menu & Video Studio)
// Keeps every tool loosely coupled via additive localStorage writes + custom window events.

import { VIDEO_STUDIO_INJECT_EVENT } from "./growthUtilitiesPack2";

export const CROSS_JUMP_EVENT = "socialflow_cross_jump";
export const MENU_HANDOFF_KEY = "socialflow_menu_handoff_v1";
export const MENU_HANDOFF_EVENT = "socialflow_menu_handoff_ready";

export interface CrossJumpPayload {
  section: "overview" | "ai-studio" | "network-crm" | "scheduler" | "automation";
  subTab?: string;
  toast?: string;
}

export function requestCrossJump(payload: CrossJumpPayload): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CROSS_JUMP_EVENT, { detail: payload }));
}

/** 1. Push an Order straight into B2B Receivables ledger (deduplicated by invoiceCode) */
export function handoffOrderToReceivables(input: {
  orderCode: string;
  customerName: string;
  customerPhone: string;
  totalAmountVnd: number;
  note?: string;
}): { added: boolean; invoiceCode: string } {
  const KEY = "socialflow_b2b_receivables_v1";
  const invoiceCode = input.orderCode || `DH-${Date.now().toString().slice(-5)}`;
  if (typeof window === "undefined") return { added: false, invoiceCode };

  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as Array<Record<string, unknown>>) : [];
    const safeList = Array.isArray(list) ? list : [];
    const exists = safeList.some((r) => String(r.invoiceCode || "") === invoiceCode);
    if (!exists) {
      const dueDate = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
      safeList.unshift({
        id: `rcv-${Date.now()}`,
        invoiceCode,
        partnerName: input.customerName || "Khách hàng",
        phone: input.customerPhone || "",
        totalVnd: Math.max(0, Math.round(input.totalAmountVnd)),
        paidVnd: 0,
        dueDate,
        termDays: 7,
        note: input.note || `Chuyển từ đơn hàng ${invoiceCode}`,
      });
      window.localStorage.setItem(KEY, JSON.stringify(safeList));
      return { added: true, invoiceCode };
    }
    return { added: false, invoiceCode };
  } catch {
    return { added: false, invoiceCode };
  }
}

/** 2. Push an Expiring Batch straight into Internal Video Studio with a ready flash-sale script */
export function handoffExpiryBatchToVideo(input: {
  productName: string;
  batchCode: string;
  expiryDate: string;
  remainingQty: number;
  unit: string;
  unitCostVnd: number;
  discountPct?: number;
}): void {
  const pct = input.discountPct ?? 30;
  const clearancePrice = Math.max(10_000, Math.round((input.unitCostVnd * 1.15) / 1000) * 1000);
  const script = [
    `FLASH SALE XẢ KHO CỰC SỐC — GIẢM NGAY ${pct}% CHO ${input.productName.toUpperCase()}!`,
    `Lô hàng ${input.batchCode} còn hạn dùng tới ${input.expiryDate}, chất lượng vẫn chuẩn ngon 100% nhưng kho chỉ còn đúng ${input.remainingQty} ${input.unit}.`,
    `Ưu đãi dọn kho cực hời chỉ từ ${clearancePrice.toLocaleString("vi-VN")}đ/${input.unit} — áp dụng duy nhất hôm nay cho khách chốt sớm.`,
    `Nhắn ngay bình luận hoặc bấm nút đặt hàng để giữ suất giá tốt trước khi hết kho nhé!`,
  ].join("\n");

  requestCrossJump({
    section: "ai-studio",
    subTab: "video-studio",
    toast: `Đã đẩy kịch bản xả kho "${input.productName}" sang Studio Video Nội Bộ!`,
  });

  window.setTimeout(() => {
    window.dispatchEvent(new CustomEvent(VIDEO_STUDIO_INJECT_EVENT, { detail: script }));
  }, 180);
}

/** 3. Push an Expiring Batch straight into Menu & Price-List Poster Builder */
export function handoffExpiryBatchToMenu(input: {
  productName: string;
  unit: string;
  clearancePriceVnd: number;
  discountPct: number;
}): void {
  if (typeof window === "undefined") return;
  try {
    const payload = {
      id: `flash-${Date.now()}`,
      name: `[XẢ KHO -${input.discountPct}%] ${input.productName}`,
      unit: input.unit || "Gói",
      priceVnd: Math.max(1000, Math.round(input.clearancePriceVnd)),
      highlight: true,
    };
    window.localStorage.setItem(MENU_HANDOFF_KEY, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent(MENU_HANDOFF_EVENT, { detail: payload }));
  } catch {
    // ignore
  }
  requestCrossJump({
    section: "ai-studio",
    subTab: "menu-pricelist",
    toast: `Đã thêm "${input.productName}" vào đầu Bảng Giá VietQR!`,
  });
}

/** 4. Credit a signed Contract / Deposit straight into Shift Roster Sales KPI */
export function handoffContractToShiftKpi(input: {
  revenueVnd: number;
  staffId?: string;
}): { staffName: string; updated: boolean } {
  const KEY = "socialflow_shift_roster_v1";
  if (typeof window === "undefined") return { staffName: "", updated: false };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { staffName: "", updated: false };
    const parsed = JSON.parse(raw) as {
      staff?: Array<{
        id: string;
        name: string;
        actualRevenue?: number;
        ordersClosed?: number;
      }>;
    };
    if (!parsed || !Array.isArray(parsed.staff) || parsed.staff.length === 0) {
      return { staffName: "", updated: false };
    }
    const target =
      (input.staffId ? parsed.staff.find((s) => s.id === input.staffId) : null) || parsed.staff[0];
    target.actualRevenue = Number(target.actualRevenue || 0) + Math.max(0, Math.round(input.revenueVnd));
    target.ordersClosed = Number(target.ordersClosed || 0) + 1;
    window.localStorage.setItem(KEY, JSON.stringify(parsed));
    return { staffName: target.name, updated: true };
  } catch {
    return { staffName: "", updated: false };
  }
}
