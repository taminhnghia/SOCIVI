/**
 * SocialFlow V1.2 Order, Payment & Shipping Reliability helpers.
 * - Server-side integer VNĐ pricing calculations (zero floating-point drift).
 * - Strict order & payment status transition tables.
 * - Idempotency tracking for orders, bank transfer references, and shipping callbacks.
 */

export type CanonicalOrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "ready_to_ship"
  | "shipping"
  | "delivered"
  | "cancelled"
  | "returned";

export type CanonicalPaymentStatus =
  | "unpaid"
  | "pending_verification"
  | "partially_paid"
  | "paid"
  | "failed"
  | "refunded";

export const ORDER_STATUS_TRANSITIONS: Record<CanonicalOrderStatus, readonly CanonicalOrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "ready_to_ship", "cancelled"],
  processing: ["ready_to_ship", "cancelled"],
  ready_to_ship: ["shipping", "cancelled"],
  shipping: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

const ORDER_STATUS_RANK: Record<CanonicalOrderStatus, number> = {
  pending: 1,
  confirmed: 2,
  processing: 3,
  ready_to_ship: 4,
  shipping: 5,
  delivered: 6,
  returned: 7,
  cancelled: 7,
};

export function isValidOrderTransition(
  from: CanonicalOrderStatus,
  to: CanonicalOrderStatus,
): boolean {
  if (from === to) return true;
  return ORDER_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isOutOfOrderShippingEvent(
  current: CanonicalOrderStatus,
  incoming: CanonicalOrderStatus,
): boolean {
  if (current === "cancelled" || current === "returned") return true;
  return ORDER_STATUS_RANK[incoming] < ORDER_STATUS_RANK[current];
}

export function isValidPaymentTransition(
  from: CanonicalPaymentStatus,
  to: CanonicalPaymentStatus,
): boolean {
  if (from === to) return true;
  const map: Record<CanonicalPaymentStatus, readonly CanonicalPaymentStatus[]> = {
    unpaid: ["pending_verification", "partially_paid", "paid", "failed"],
    pending_verification: ["partially_paid", "paid", "failed", "unpaid"],
    partially_paid: ["paid", "refunded"],
    paid: ["refunded"],
    failed: ["pending_verification", "partially_paid", "paid", "unpaid"],
    refunded: [],
  };
  return map[from]?.includes(to) ?? false;
}

export interface OrderLineItemInput {
  sku: string;
  unitPriceVnd: number;
  qty: number;
}

export interface CalculatedOrderTotals {
  subtotalVnd: number;
  discountVnd: number;
  shippingFeeVnd: number;
  totalVnd: number;
  itemCount: number;
}

/**
 * Compute authoritative integer VNĐ totals on the backend.
 * Clamps invalid/negative values so client tampering cannot produce negative totals.
 */
export function calculateServerOrderTotals(params: {
  items: ReadonlyArray<OrderLineItemInput>;
  discountVnd?: number;
  shippingFeeVnd?: number;
}): CalculatedOrderTotals {
  let subtotalVnd = 0;
  let itemCount = 0;

  for (const item of params.items) {
    const unitPrice = Math.max(0, Math.round(Number(item.unitPriceVnd) || 0));
    const qty = Math.max(0, Math.min(10_000, Math.round(Number(item.qty) || 0)));
    if (qty === 0) continue;
    subtotalVnd += unitPrice * qty;
    itemCount += qty;
  }

  const shippingFeeVnd = Math.max(0, Math.round(Number(params.shippingFeeVnd) || 0));
  const rawDiscount = Math.max(0, Math.round(Number(params.discountVnd) || 0));
  const discountVnd = Math.min(subtotalVnd, rawDiscount);
  const totalVnd = Math.max(0, subtotalVnd - discountVnd + shippingFeeVnd);

  return {
    subtotalVnd,
    discountVnd,
    shippingFeeVnd,
    totalVnd,
    itemCount,
  };
}

export function normalizeIdempotencyKey(raw: unknown): string {
  return String(raw || "")
    .trim()
    .replace(/[^A-Za-z0-9:_-]/g, "")
    .slice(0, 80);
}

/**
 * Simple bounded idempotency registry for deduplicating duplicate orders,
 * bank payment webhooks, and shipping callbacks.
 */
export class IdempotencyRegistry<T = string> {
  private readonly entries = new Map<string, { value: T; recordedAtMs: number }>();
  private readonly maxEntries: number;
  private readonly ttlMs: number;

  constructor(options?: { maxEntries?: number; ttlMs?: number }) {
    this.maxEntries = options?.maxEntries ?? 1000;
    this.ttlMs = options?.ttlMs ?? 24 * 60 * 60_000;
  }

  get(key: string, nowMs = Date.now()): T | undefined {
    if (!key) return undefined;
    const hit = this.entries.get(key);
    if (!hit) return undefined;
    if (nowMs - hit.recordedAtMs > this.ttlMs) {
      this.entries.delete(key);
      return undefined;
    }
    return hit.value;
  }

  set(key: string, value: T, nowMs = Date.now()): void {
    if (!key) return;
    if (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest) this.entries.delete(oldest);
    }
    this.entries.set(key, { value, recordedAtMs: nowMs });
  }

  has(key: string, nowMs = Date.now()): boolean {
    return this.get(key, nowMs) !== undefined;
  }

  clear(): void {
    this.entries.clear();
  }
}
