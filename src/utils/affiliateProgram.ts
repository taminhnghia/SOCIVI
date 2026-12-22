import type { RoarOrderRecord } from "./orderLabelsPdf";

export interface AffiliatePartner {
  id: string;
  code: string; // e.g., BARISTA_KHOA
  name: string;
  phone: string;
  role: "Barista / Trainer" | "Chủ Quán Đối Tác" | "Khách Ruột VIP" | "CTV Online";
  commissionRatePct: number; // e.g., 10 = 10%
  bankInfo: string;
  createdAtLabel: string;
}

const AFFILIATES_STORAGE_KEY = "socialflow_affiliates_v1";

export const INITIAL_AFFILIATES: AffiliatePartner[] = [
  {
    id: "aff-1",
    code: "BARISTA_KHOA",
    name: "Lê Đăng Khoa",
    phone: "0909551204",
    role: "Barista / Trainer",
    commissionRatePct: 10,
    bankInfo: "TCB · 190344551209",
    createdAtLabel: "01/11/2026",
  },
  {
    id: "aff-2",
    code: "MOC_ESPRESSO",
    name: "Nguyễn Hoàng Long (Mộc Espresso)",
    phone: "0908445123",
    role: "Chủ Quán Đối Tác",
    commissionRatePct: 8,
    bankInfo: "VCB · 007100128899",
    createdAtLabel: "10/11/2026",
  },
  {
    id: "aff-3",
    code: "THU_VIP",
    name: "Trần Minh Thư",
    phone: "0912889456",
    role: "Khách Ruột VIP",
    commissionRatePct: 12,
    bankInfo: "MB · 0912889456",
    createdAtLabel: "22/11/2026",
  },
];

export function loadAffiliates(): AffiliatePartner[] {
  if (typeof window === "undefined") return INITIAL_AFFILIATES;
  try {
    const raw = window.localStorage.getItem(AFFILIATES_STORAGE_KEY);
    if (!raw) return INITIAL_AFFILIATES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as AffiliatePartner[])
      : INITIAL_AFFILIATES;
  } catch {
    return INITIAL_AFFILIATES;
  }
}

export function saveAffiliates(list: AffiliatePartner[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AFFILIATES_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export function sanitizeRefCode(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .toUpperCase()
    .slice(0, 24);
}

export function buildSelfOrderPortalUrl(params?: {
  refCode?: string;
  sku?: string;
  lot?: string;
}): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://www.roarcoffee.vn";
  const search = new URLSearchParams();
  search.set("order", "1");
  if (params?.refCode) search.set("ref", sanitizeRefCode(params.refCode));
  if (params?.sku) search.set("sku", params.sku);
  if (params?.lot) search.set("lot", params.lot);
  return `${origin}/?${search.toString()}`;
}

export interface AffiliatePayoutRow {
  partner: AffiliatePartner;
  ordersCount: number;
  grossRevenueVnd: number;
  commissionTotalVnd: number;
  paidOrderCommissionVnd: number;
  pendingOrderCommissionVnd: number;
}

export function computeAffiliatePayouts(
  partners: AffiliatePartner[],
  orders: RoarOrderRecord[],
): AffiliatePayoutRow[] {
  return partners.map((partner) => {
    const code = partner.code.toUpperCase();
    const matched = orders.filter((o) => (o.refCode || "").toUpperCase() === code);
    const grossRevenueVnd = matched.reduce((s, o) => s + o.totalVnd, 0);
    const rate = partner.commissionRatePct / 100;
    const paidOrders = matched.filter((o) => o.paymentStatus === "paid");
    const paidOrderCommissionVnd = Math.round(
      paidOrders.reduce((s, o) => s + o.totalVnd, 0) * rate,
    );
    const commissionTotalVnd = Math.round(grossRevenueVnd * rate);
    return {
      partner,
      ordersCount: matched.length,
      grossRevenueVnd,
      commissionTotalVnd,
      paidOrderCommissionVnd,
      pendingOrderCommissionVnd: Math.max(0, commissionTotalVnd - paidOrderCommissionVnd),
    };
  });
}

export function exportAffiliateSettlementCsv(rows: AffiliatePayoutRow[]): void {
  const headers = [
    "Ma CTV",
    "Ho Ten",
    "Vai Tro",
    "SDT",
    "Tai Khoan Nhan Hoa Hong",
    "Ty Le (%)",
    "So Don",
    "Doanh Thu Mang Ve (VND)",
    "Hoa Hong Duoc Duyet - Don Da Thu (VND)",
    "Hoa Hong Cho Thu Tien (VND)",
  ];

  const escapeCsv = (val: string | number) => {
    const s = String(val).replace(/"/g, '""');
    return `"${s}"`;
  };

  const lines = [
    headers.map(escapeCsv).join(","),
    ...rows.map((r) =>
      [
        r.partner.code,
        r.partner.name,
        r.partner.role,
        r.partner.phone,
        r.partner.bankInfo,
        r.partner.commissionRatePct,
        r.ordersCount,
        r.grossRevenueVnd,
        r.paidOrderCommissionVnd,
        r.pendingOrderCommissionVnd,
      ]
        .map(escapeCsv)
        .join(","),
    ),
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `DoiSoatHoaHongCTV-${new Date().toISOString().slice(0, 7)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
