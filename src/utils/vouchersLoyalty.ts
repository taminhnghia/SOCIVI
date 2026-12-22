// Voucher / Promo Code & Customer Loyalty VIP Points Engine
// - Manages promo codes (% discount, fixed VND, freeship) with validation & usage tracking
// - Computes live Loyalty points & VIP tiers (Member / Silver / Gold / Diamond) by customer phone
// - Tracks manual point adjustments/redemptions and customer birthdays for Daily CRM birthday alerts

import { loadOrders } from "./orderLabelsPdf";

export type VoucherType = "percent" | "fixed" | "freeship";

export interface VoucherRecord {
  id: string;
  code: string;
  title: string;
  type: VoucherType;
  value: number; // % for percent, VND for fixed, VND cap for freeship (e.g. 35000)
  minOrderVnd: number;
  maxDiscountVnd?: number;
  maxUses: number;
  usedCount: number;
  expiresAt: string; // YYYY-MM-DD
  active: boolean;
  createdAt: string;
}

export interface VoucherValidationResult {
  valid: boolean;
  voucher?: VoucherRecord;
  discountVnd: number;
  freeshipVnd: number;
  messageVi: string;
  messageEn: string;
}

export interface LoyaltyCustomerMeta {
  phone: string; // normalized digits
  customerName: string;
  birthdayMmDd?: string; // "MM-DD" e.g. "12-15"
  bonusPoints: number;
  redeemedPoints: number;
  note?: string;
  updatedAt: string;
}

export interface ComputedLoyaltyProfile {
  phone: string;
  customerName: string;
  ordersCount: number;
  totalSpentVnd: number;
  earnedPoints: number;
  bonusPoints: number;
  redeemedPoints: number;
  availablePoints: number;
  pointValueVnd: number; // 1 point = 500 VND
  tier: "member" | "silver" | "gold" | "diamond";
  tierLabelVi: string;
  tierLabelEn: string;
  tierDiscountPct: number;
  birthdayMmDd?: string;
  lastOrderDate?: string;
}

export const VOUCHERS_STORAGE_KEY = "socialflow_vouchers_v1";
export const LOYALTY_PROFILES_STORAGE_KEY = "socialflow_loyalty_profiles_v1";

export const VND_PER_POINT_EARN = 10_000; // 10,000đ chi tiêu = 1 điểm
export const VND_PER_POINT_REDEEM = 500; // 1 điểm = 500đ giảm giá

function defaultFutureDate(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export const INITIAL_VOUCHERS: VoucherRecord[] = [
  {
    id: "vch-welcome10",
    code: "CHAO10",
    title: "Giảm 10% đơn đầu tiên (tối đa 150.000đ)",
    type: "percent",
    value: 10,
    minOrderVnd: 200000,
    maxDiscountVnd: 150000,
    maxUses: 200,
    usedCount: 14,
    expiresAt: defaultFutureDate(45),
    active: true,
    createdAt: new Date().toISOString().slice(0, 10),
  },
  {
    id: "vch-vip50k",
    code: "VIP50K",
    title: "Giảm thẳng 50.000đ cho khách quay lại",
    type: "fixed",
    value: 50000,
    minOrderVnd: 350000,
    maxUses: 150,
    usedCount: 9,
    expiresAt: defaultFutureDate(60),
    active: true,
    createdAt: new Date().toISOString().slice(0, 10),
  },
  {
    id: "vch-freeship",
    code: "FREESHIP",
    title: "Miễn phí vận chuyển (hỗ trợ tối đa 35.000đ)",
    type: "freeship",
    value: 35000,
    minOrderVnd: 250000,
    maxUses: 500,
    usedCount: 27,
    expiresAt: defaultFutureDate(90),
    active: true,
    createdAt: new Date().toISOString().slice(0, 10),
  },
];

export function normalizePhoneKey(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function loadVouchers(): VoucherRecord[] {
  try {
    const raw = window.localStorage.getItem(VOUCHERS_STORAGE_KEY);
    if (!raw) return INITIAL_VOUCHERS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as VoucherRecord[]) : INITIAL_VOUCHERS;
  } catch {
    return INITIAL_VOUCHERS;
  }
}

export function saveVouchers(list: VoucherRecord[]): void {
  try {
    window.localStorage.setItem(VOUCHERS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function upsertVoucherRecord(voucher: VoucherRecord): VoucherRecord[] {
  const cleanCode = voucher.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const nextItem: VoucherRecord = { ...voucher, code: cleanCode };
  const current = loadVouchers();
  const idx = current.findIndex(
    (v) => v.id === nextItem.id || v.code.toUpperCase() === cleanCode,
  );
  const updated =
    idx >= 0
      ? current.map((v, i) => (i === idx ? { ...v, ...nextItem, usedCount: v.usedCount } : v))
      : [nextItem, ...current];
  saveVouchers(updated);
  return updated;
}

export function deleteVoucherRecord(id: string): VoucherRecord[] {
  const updated = loadVouchers().filter((v) => v.id !== id);
  saveVouchers(updated);
  return updated;
}

export function validateVoucherCode(
  rawCode: string,
  orderSubtotalVnd: number,
): VoucherValidationResult {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return {
      valid: false,
      discountVnd: 0,
      freeshipVnd: 0,
      messageVi: "Vui lòng nhập mã giảm giá.",
      messageEn: "Please enter a promo code.",
    };
  }
  const voucher = loadVouchers().find((v) => v.code.toUpperCase() === code);
  if (!voucher) {
    return {
      valid: false,
      discountVnd: 0,
      freeshipVnd: 0,
      messageVi: `Mã "${code}" không tồn tại.`,
      messageEn: `Promo code "${code}" not found.`,
    };
  }
  if (!voucher.active) {
    return {
      valid: false,
      discountVnd: 0,
      freeshipVnd: 0,
      messageVi: `Mã "${code}" đang tạm khóa.`,
      messageEn: `Promo code "${code}" is currently disabled.`,
    };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (voucher.expiresAt && voucher.expiresAt < today) {
    return {
      valid: false,
      discountVnd: 0,
      freeshipVnd: 0,
      messageVi: `Mã "${code}" đã hết hạn (${voucher.expiresAt}).`,
      messageEn: `Promo code "${code}" expired on ${voucher.expiresAt}.`,
    };
  }
  if (voucher.maxUses > 0 && voucher.usedCount >= voucher.maxUses) {
    return {
      valid: false,
      discountVnd: 0,
      freeshipVnd: 0,
      messageVi: `Mã "${code}" đã hết lượt sử dụng.`,
      messageEn: `Promo code "${code}" has reached its usage limit.`,
    };
  }
  if (orderSubtotalVnd < voucher.minOrderVnd) {
    return {
      valid: false,
      discountVnd: 0,
      freeshipVnd: 0,
      messageVi: `Đơn tối thiểu ${voucher.minOrderVnd.toLocaleString("vi-VN")}đ để dùng mã "${code}".`,
      messageEn: `Minimum order ${voucher.minOrderVnd.toLocaleString("vi-VN")} VND required.`,
    };
  }

  let discountVnd = 0;
  let freeshipVnd = 0;

  if (voucher.type === "percent") {
    discountVnd = Math.round((orderSubtotalVnd * voucher.value) / 100);
    if (voucher.maxDiscountVnd && voucher.maxDiscountVnd > 0) {
      discountVnd = Math.min(discountVnd, voucher.maxDiscountVnd);
    }
  } else if (voucher.type === "fixed") {
    discountVnd = Math.min(orderSubtotalVnd, voucher.value);
  } else if (voucher.type === "freeship") {
    freeshipVnd = voucher.value;
    discountVnd = Math.min(orderSubtotalVnd, voucher.value);
  }

  return {
    valid: true,
    voucher,
    discountVnd,
    freeshipVnd,
    messageVi:
      voucher.type === "freeship"
        ? `Áp dụng ${voucher.code}: Miễn phí vận chuyển (-${freeshipVnd.toLocaleString("vi-VN")}đ)`
        : `Áp dụng ${voucher.code}: Giảm ${discountVnd.toLocaleString("vi-VN")}đ`,
    messageEn: `Applied ${voucher.code}: -${discountVnd.toLocaleString("vi-VN")} VND`,
  };
}

export function markVoucherUsed(code: string): void {
  const clean = code.trim().toUpperCase();
  if (!clean) return;
  const list = loadVouchers();
  const updated = list.map((v) =>
    v.code.toUpperCase() === clean ? { ...v, usedCount: v.usedCount + 1 } : v,
  );
  saveVouchers(updated);
}

// --- LOYALTY PROFILES & VIP TIERS ---

function todayPlusDaysMmDd(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${mm}-${dd}`;
}

const DEFAULT_LOYALTY_META: LoyaltyCustomerMeta[] = [
  {
    phone: "0908445123",
    customerName: "Nguyễn Hoàng Long",
    birthdayMmDd: todayPlusDaysMmDd(2),
    bonusPoints: 40,
    redeemedPoints: 0,
    note: "Chủ quán Mộc Espresso · Khách sỉ định kỳ",
    updatedAt: new Date().toISOString().slice(0, 10),
  },
  {
    phone: "0912889456",
    customerName: "Trần Minh Thư",
    birthdayMmDd: todayPlusDaysMmDd(5),
    bonusPoints: 80,
    redeemedPoints: 20,
    note: "Đối tác Hộp Quà Doanh Nghiệp VIP",
    updatedAt: new Date().toISOString().slice(0, 10),
  },
];

export function loadLoyaltyMetaMap(): Record<string, LoyaltyCustomerMeta> {
  try {
    const raw = window.localStorage.getItem(LOYALTY_PROFILES_STORAGE_KEY);
    const list: LoyaltyCustomerMeta[] = raw ? JSON.parse(raw) : DEFAULT_LOYALTY_META;
    const map: Record<string, LoyaltyCustomerMeta> = {};
    for (const item of Array.isArray(list) ? list : DEFAULT_LOYALTY_META) {
      const k = normalizePhoneKey(item.phone);
      if (k) map[k] = { ...item, phone: k };
    }
    return map;
  } catch {
    return {};
  }
}

export function saveLoyaltyMeta(entry: LoyaltyCustomerMeta): void {
  const k = normalizePhoneKey(entry.phone);
  if (!k) return;
  const map = loadLoyaltyMetaMap();
  map[k] = { ...entry, phone: k, updatedAt: new Date().toISOString().slice(0, 10) };
  try {
    window.localStorage.setItem(LOYALTY_PROFILES_STORAGE_KEY, JSON.stringify(Object.values(map)));
  } catch {
    // ignore
  }
}

export function computeTierFromPoints(points: number): {
  tier: ComputedLoyaltyProfile["tier"];
  labelVi: string;
  labelEn: string;
  discountPct: number;
} {
  if (points >= 700) {
    return { tier: "diamond", labelVi: "Kim Cương VIP", labelEn: "Diamond VIP", discountPct: 8 };
  }
  if (points >= 300) {
    return { tier: "gold", labelVi: "Hạng Vàng", labelEn: "Gold", discountPct: 5 };
  }
  if (points >= 100) {
    return { tier: "silver", labelVi: "Hạng Bạc", labelEn: "Silver", discountPct: 2 };
  }
  return { tier: "member", labelVi: "Thành viên", labelEn: "Member", discountPct: 0 };
}

export function buildAllLoyaltyProfiles(): ComputedLoyaltyProfile[] {
  const orders = loadOrders();
  const metaMap = loadLoyaltyMetaMap();
  const agg = new Map<
    string,
    { name: string; count: number; spent: number; lastDate?: string }
  >();

  for (const ord of orders) {
    const k = normalizePhoneKey(ord.customerPhone);
    if (!k) continue;
    const cur = agg.get(k) ?? { name: ord.customerName, count: 0, spent: 0 };
    cur.count += 1;
    cur.spent += ord.totalVnd;
    if (!cur.name) cur.name = ord.customerName;
    if (!cur.lastDate || (ord.roastDate && ord.roastDate > cur.lastDate)) {
      cur.lastDate = ord.roastDate;
    }
    agg.set(k, cur);
  }

  for (const [k, meta] of Object.entries(metaMap)) {
    if (!agg.has(k)) {
      agg.set(k, { name: meta.customerName, count: 0, spent: 0 });
    }
  }

  const profiles: ComputedLoyaltyProfile[] = [];
  for (const [phone, stats] of agg.entries()) {
    const meta = metaMap[phone];
    const earnedPoints = Math.floor(stats.spent / VND_PER_POINT_EARN);
    const bonusPoints = meta?.bonusPoints ?? 0;
    const redeemedPoints = meta?.redeemedPoints ?? 0;
    const lifetimePoints = earnedPoints + bonusPoints;
    const availablePoints = Math.max(0, lifetimePoints - redeemedPoints);
    const tierInfo = computeTierFromPoints(lifetimePoints);

    profiles.push({
      phone,
      customerName: meta?.customerName || stats.name || phone,
      ordersCount: stats.count,
      totalSpentVnd: stats.spent,
      earnedPoints,
      bonusPoints,
      redeemedPoints,
      availablePoints,
      pointValueVnd: availablePoints * VND_PER_POINT_REDEEM,
      tier: tierInfo.tier,
      tierLabelVi: tierInfo.labelVi,
      tierLabelEn: tierInfo.labelEn,
      tierDiscountPct: tierInfo.discountPct,
      birthdayMmDd: meta?.birthdayMmDd,
      lastOrderDate: stats.lastDate,
    });
  }

  return profiles.sort((a, b) => b.totalSpentVnd - a.totalSpentVnd);
}

export function isBirthdayWithinNextDays(birthdayMmDd: string | undefined, days = 7): boolean {
  if (!birthdayMmDd || !/^\d{2}-\d{2}$/.test(birthdayMmDd)) return false;
  const now = new Date();
  for (let i = 0; i <= days; i += 1) {
    const d = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
    const key = `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (key === birthdayMmDd) return true;
  }
  return false;
}
