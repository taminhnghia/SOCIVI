// Daily Mini Cashbook (Thu – Chi & Real Net Cashflow)
// Persisted locally under socialflow_cashbook_v1 and aggregated automatically into Executive Reports.

export const CASHBOOK_STORAGE_KEY = "socialflow_cashbook_v1";
export const CASHBOOK_EVENT = "socialflow_cashbook_changed";

export type CashEntryType = "in" | "out";
export type CashPaymentMethod = "bank" | "cash";

export interface CashbookEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: CashEntryType;
  category: string;
  amountVnd: number;
  method: CashPaymentMethod;
  note: string;
  createdAt: string;
}

export const INCOME_CATEGORIES = [
  "Thu tiền đơn hàng",
  "Thu công nợ B2B",
  "Thu tiền đặt cọc",
  "Hoàn tiền / Thu khác",
];

export const EXPENSE_CATEGORIES = [
  "Nạp Ads (FB / TikTok)",
  "Nhập hàng & Bao bì",
  "Bù ship & Vận chuyển",
  "Mặt bằng / Điện nước",
  "Lương & Thưởng nhân sự",
  "Chi vận hành khác",
];

function todayStr(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

const DEFAULT_CASHBOOK_SEED: CashbookEntry[] = [
  {
    id: "cb-seed-1",
    date: todayStr(0),
    type: "in",
    category: "Thu tiền đơn hàng",
    amountVnd: 3_450_000,
    method: "bank",
    note: "Tiền khách CK VietQR ca sáng (8 đơn lẻ)",
    createdAt: new Date().toISOString(),
  },
  {
    id: "cb-seed-2",
    date: todayStr(0),
    type: "out",
    category: "Nạp Ads (FB / TikTok)",
    amountVnd: 850_000,
    method: "bank",
    note: "Nạp ngân sách chạy video chốt đơn buổi tối",
    createdAt: new Date().toISOString(),
  },
  {
    id: "cb-seed-3",
    date: todayStr(-1),
    type: "out",
    category: "Nhập hàng & Bao bì",
    amountVnd: 620_000,
    method: "cash",
    note: "Mua thùng carton, băng keo & túi zip đóng hàng",
    createdAt: new Date().toISOString(),
  },
];

export function loadCashbookEntries(): CashbookEntry[] {
  if (typeof window === "undefined") return DEFAULT_CASHBOOK_SEED;
  try {
    const raw = window.localStorage.getItem(CASHBOOK_STORAGE_KEY);
    if (!raw) return DEFAULT_CASHBOOK_SEED;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CashbookEntry[]) : DEFAULT_CASHBOOK_SEED;
  } catch {
    return DEFAULT_CASHBOOK_SEED;
  }
}

export function saveCashbookEntries(entries: CashbookEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CASHBOOK_STORAGE_KEY, JSON.stringify(entries));
    window.dispatchEvent(new CustomEvent(CASHBOOK_EVENT));
  } catch {
    // ignore quota errors
  }
}

export function summarizeCashbook(daysWindow?: number): {
  totalIn: number;
  totalOut: number;
  netBalance: number;
  count: number;
} {
  const entries = loadCashbookEntries();
  const cutoffMs =
    typeof daysWindow === "number"
      ? Date.now() - daysWindow * 86_400_000
      : 0;
  let totalIn = 0;
  let totalOut = 0;
  let count = 0;
  for (const e of entries) {
    if (cutoffMs > 0) {
      const ms = Date.parse(e.date);
      if (!Number.isNaN(ms) && ms < cutoffMs) continue;
    }
    count += 1;
    if (e.type === "in") totalIn += Number(e.amountVnd || 0);
    else totalOut += Number(e.amountVnd || 0);
  }
  return {
    totalIn,
    totalOut,
    netBalance: totalIn - totalOut,
    count,
  };
}
