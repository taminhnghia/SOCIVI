// SaaS Affiliate Program Engine (CTV bán phần mềm SocialFlow — 25% đến 30% hoa hồng)
// Persists referral profile, referred SaaS signups, commission calculation & VietQR payout requests.

export interface SaasAffiliateReferral {
  id: string;
  customerName: string;
  customerEmail: string;
  planName: string;
  orderValueVnd: number;
  commissionRatePct: number;
  commissionVnd: number;
  status: "trial" | "paid" | "withdrawn";
  createdAtLabel: string;
}

export interface SaasPayoutRequest {
  id: string;
  amountVnd: number;
  bankName: string;
  accountNo: string;
  accountOwner: string;
  status: "pending" | "paid";
  requestedAtLabel: string;
}

export interface SaasAffiliatePortalState {
  partnerCode: string;
  partnerName: string;
  bankName: string;
  accountNo: string;
  accountOwner: string;
  clicksCount: number;
  referrals: SaasAffiliateReferral[];
  payouts: SaasPayoutRequest[];
}

export const SAAS_AFFILIATE_PORTAL_KEY = "socialflow_saas_affiliate_portal_v1";

function buildDefaultState(partnerName = "Đối tác SocialFlow"): SaasAffiliatePortalState {
  const cleanCode = partnerName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 8);
  return {
    partnerCode: `SF_${cleanCode || "PARTNER"}26`,
    partnerName,
    bankName: "Vietcombank",
    accountNo: "",
    accountOwner: partnerName.toUpperCase(),
    clicksCount: 142,
    referrals: [
      {
        id: "ref-seed-1",
        customerName: "Cửa hàng Mộc Trà Coffee",
        customerEmail: "moctra.coffee@gmail.com",
        planName: "Pro Growth (1 năm)",
        orderValueVnd: 2_990_000,
        commissionRatePct: 25,
        commissionVnd: 747_500,
        status: "paid",
        createdAtLabel: "10 ngày trước",
      },
      {
        id: "ref-seed-2",
        customerName: "Linh Beauty Studio",
        customerEmail: "linhbeauty.spa@gmail.com",
        planName: "Starter (1 năm)",
        orderValueVnd: 999_000,
        commissionRatePct: 25,
        commissionVnd: 249_750,
        status: "paid",
        createdAtLabel: "4 ngày trước",
      },
      {
        id: "ref-seed-3",
        customerName: "Shop Thời Trang An Nhiên",
        customerEmail: "annhien.fashion@gmail.com",
        planName: "Đang dùng thử 7 ngày",
        orderValueVnd: 0,
        commissionRatePct: 25,
        commissionVnd: 0,
        status: "trial",
        createdAtLabel: "Hôm nay",
      },
    ],
    payouts: [],
  };
}

export function loadSaasAffiliateState(partnerName?: string): SaasAffiliatePortalState {
  try {
    const raw = window.localStorage.getItem(SAAS_AFFILIATE_PORTAL_KEY);
    if (!raw) return buildDefaultState(partnerName);
    const parsed = JSON.parse(raw) as Partial<SaasAffiliatePortalState>;
    return {
      ...buildDefaultState(partnerName),
      ...parsed,
      referrals: Array.isArray(parsed.referrals) ? parsed.referrals : buildDefaultState(partnerName).referrals,
      payouts: Array.isArray(parsed.payouts) ? parsed.payouts : [],
    };
  } catch {
    return buildDefaultState(partnerName);
  }
}

export function saveSaasAffiliateState(state: SaasAffiliatePortalState): void {
  try {
    window.localStorage.setItem(SAAS_AFFILIATE_PORTAL_KEY, JSON.stringify(state));
  } catch {
    // ignore quota
  }
}

export function computeAffiliateCommissionTier(paidCount: number): number {
  return paidCount >= 5 ? 30 : 25;
}

export function buildSaasReferralLink(partnerCode: string): string {
  const origin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : "https://socialflow-v1-1.vercel.app";
  return `${origin}/?landing=1&ref=${encodeURIComponent(partnerCode.trim().toUpperCase())}`;
}
