import { estimateUnitCostVnd, loadProductCatalog, saveProductCatalog } from "./productCatalog";
import { loadOrders, saveOrders, type GrindType, type RoarOrderRecord } from "./orderLabelsPdf";

export interface RecurringSubscription {
  id: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  sku: string;
  qty: number;
  grindType: GrindType;
  cadenceDays: 7 | 14 | 21 | 30;
  pricingTier: "wholesale" | "retail";
  paymentMode: "b2b_credit_15d" | "vietqr_prepay";
  nextRunDate: string; // YYYY-MM-DD
  active: boolean;
  totalGeneratedOrders: number;
  lastGeneratedAt?: string;
}

const SUBS_STORAGE_KEY = "socialflow_recurring_subs_v1";

function addDaysIso(baseIso: string, days: number): string {
  const dt = new Date(`${baseIso}T00:00:00`);
  if (Number.isNaN(dt.getTime())) {
    const fallback = new Date(Date.now() + days * 86_400_000);
    return fallback.toISOString().slice(0, 10);
  }
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

const todayIso = () => new Date().toISOString().slice(0, 10);

export const INITIAL_RECURRING_SUBSCRIPTIONS: RecurringSubscription[] = [
  {
    id: "sub-1",
    customerName: "Quán Mộc Espresso Thủ Đức",
    customerPhone: "0908445123",
    shippingAddress: "45 Võ Văn Ngân, TP. Thủ Đức, TP.HCM",
    sku: "ROAR-ESP-G500",
    qty: 20,
    grindType: "Nguyên hạt (Whole Bean)",
    cadenceDays: 14,
    pricingTier: "wholesale",
    paymentMode: "b2b_credit_15d",
    nextRunDate: todayIso(), // Due today so user can test 1-click auto-generation immediately!
    active: true,
    totalGeneratedOrders: 6,
    lastGeneratedAt: "14 ngày trước",
  },
  {
    id: "sub-2",
    customerName: "Văn Phòng TechHub Quận 1",
    customerPhone: "0912889456",
    shippingAddress: "Tầng 12, 72 Lê Thánh Tôn, Quận 1, TP.HCM",
    sku: "ROAR-ARABICA-CD",
    qty: 6,
    grindType: "Xay Pha Máy (Espresso)",
    cadenceDays: 30,
    pricingTier: "retail",
    paymentMode: "vietqr_prepay",
    nextRunDate: addDaysIso(todayIso(), 5),
    active: true,
    totalGeneratedOrders: 3,
    lastGeneratedAt: "25 ngày trước",
  },
  {
    id: "sub-3",
    customerName: "Chuỗi Kiosk Cà Phê Phin Sài Gòn",
    customerPhone: "0937612098",
    shippingAddress: "188 Phan Xích Long, Phú Nhuận, TP.HCM",
    sku: "ROAR-PHIN-H500",
    qty: 30,
    grindType: "Xay Pha Phin",
    cadenceDays: 7,
    pricingTier: "wholesale",
    paymentMode: "b2b_credit_15d",
    nextRunDate: todayIso(),
    active: true,
    totalGeneratedOrders: 12,
    lastGeneratedAt: "7 ngày trước",
  },
];

export function loadRecurringSubscriptions(): RecurringSubscription[] {
  if (typeof window === "undefined") return INITIAL_RECURRING_SUBSCRIPTIONS;
  try {
    const raw = window.localStorage.getItem(SUBS_STORAGE_KEY);
    if (!raw) return INITIAL_RECURRING_SUBSCRIPTIONS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as RecurringSubscription[])
      : INITIAL_RECURRING_SUBSCRIPTIONS;
  } catch {
    return INITIAL_RECURRING_SUBSCRIPTIONS;
  }
}

export function saveRecurringSubscriptions(items: RecurringSubscription[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SUBS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function runDueRecurringSubscriptions(forceSubId?: string): {
  generatedOrders: RoarOrderRecord[];
  updatedSubscriptions: RecurringSubscription[];
} {
  const subs = loadRecurringSubscriptions();
  const catalog = loadProductCatalog();
  const existingOrders = loadOrders();
  const today = todayIso();
  const mmdd = `${today.slice(5, 7)}${today.slice(8, 10)}`;

  const generatedOrders: RoarOrderRecord[] = [];
  const updatedSubscriptions = subs.map((sub) => {
    const isDue = forceSubId ? sub.id === forceSubId : sub.active && sub.nextRunDate <= today;
    if (!isDue) return sub;

    const skuIdx = catalog.findIndex((p) => p.sku.toUpperCase() === sub.sku.toUpperCase());
    const prod = skuIdx >= 0 ? catalog[skuIdx] : catalog[0];

    if (skuIdx >= 0) {
      const nextStock = Math.max(0, catalog[skuIdx].stockQty - sub.qty);
      catalog[skuIdx] = {
        ...catalog[skuIdx],
        stockQty: nextStock,
        inStock: nextStock > 0,
      };
    }

    const baseUnit = prod
      ? sub.pricingTier === "wholesale"
        ? prod.wholesalePriceVnd
        : prod.retailPriceVnd
      : 175000;
    const discountRate = sub.qty >= 50 ? 0.1 : sub.qty >= 20 ? 0.05 : 0;
    const totalVnd = Math.round(baseUnit * sub.qty * (1 - discountRate));
    const orderCode = `DH-SUB-${mmdd}-${String(Math.floor(100 + Math.random() * 900))}`;
    const shortSku = (prod?.sku || sub.sku).replace(/^ROAR-/, "").split("-")[0] || "ROAR";

    const newOrder: RoarOrderRecord = {
      id: `ord-sub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      orderCode,
      customerName: sub.customerName,
      customerPhone: sub.customerPhone,
      shippingAddress: sub.shippingAddress,
      sku: prod?.sku || sub.sku,
      productName: prod?.name || sub.sku,
      unit: prod?.unit || "Gói 500g",
      qty: sub.qty,
      unitPriceVnd: baseUnit,
      unitCostVnd: prod ? estimateUnitCostVnd(prod) : 105000,
      shippingFeeVnd: sub.pricingTier === "wholesale" ? 0 : 30000,
      totalVnd,
      paymentStatus: sub.paymentMode === "b2b_credit_15d" ? "b2b_credit_15d" : "unpaid",
      grindType: sub.grindType,
      roastDate: today,
      batchCode: `LOT-${shortSku}-${today.replace(/-/g, "").slice(2)}S`,
      status: "pending_roast",
      createdAtLabel: `Định kỳ ${sub.cadenceDays}d · ${new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      })}`,
    };

    generatedOrders.push(newOrder);

    return {
      ...sub,
      nextRunDate: addDaysIso(today, sub.cadenceDays),
      totalGeneratedOrders: sub.totalGeneratedOrders + 1,
      lastGeneratedAt: `${today} (${orderCode})`,
    };
  });

  if (generatedOrders.length > 0) {
    saveProductCatalog(catalog);
    saveOrders([...generatedOrders, ...existingOrders]);
    saveRecurringSubscriptions(updatedSubscriptions);
  }

  return { generatedOrders, updatedSubscriptions };
}
