/**
 * SocialFlow V1.3 Revenue Attribution & Content Intelligence Engine.
 * - PII-free UTM tracking link builder.
 * - Safe AOV, Conversion Rate, Net Revenue, ROAS, ROI with zero-denominator guards.
 * - Deduplicates transactions by txId & attributes strictly once per order (no double-counting).
 * - Content Intelligence helper distinguishes missing data (`null` -> "N/A") from real `0`.
 */

export type AttributionModel = "first_touch" | "last_touch" | "manual" | "unattributed";

export interface TrackingLinkInput {
  baseUrl: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent?: string;
  campaignId?: string;
  postId?: string;
}

const PII_PARAM_PATTERNS = [/phone/i, /email/i, /name/i, /sdt/i, /cccd/i, /address/i, /token/i];

export function buildSafeTrackingLink(input: TrackingLinkInput): string {
  const url = new URL(input.baseUrl);
  // Strip any accidental PII parameters from baseUrl
  for (const key of [...url.searchParams.keys()]) {
    if (PII_PARAM_PATTERNS.some((p) => p.test(key))) {
      url.searchParams.delete(key);
    }
  }
  url.searchParams.set("utm_source", input.utmSource.trim());
  url.searchParams.set("utm_medium", input.utmMedium.trim());
  url.searchParams.set("utm_campaign", input.utmCampaign.trim());
  if (input.utmContent?.trim()) url.searchParams.set("utm_content", input.utmContent.trim());
  if (input.campaignId?.trim()) url.searchParams.set("campaign_id", input.campaignId.trim());
  if (input.postId?.trim()) url.searchParams.set("post_id", input.postId.trim());
  return url.toString();
}

export interface RevenueTransaction {
  txId: string;
  orderId: string;
  orderTotalVnd: number;
  paidAmountVnd: number;
  refundAmountVnd: number;
  costOfGoodsVnd?: number;
  firstTouchCampaignId?: string;
  lastTouchCampaignId?: string;
  manualCampaignId?: string;
}

export interface RevenueMetricsSummary {
  uniqueOrderCount: number;
  grossOrderValueVnd: number;
  paidRevenueVnd: number;
  refundedVnd: number;
  netRevenueVnd: number;
  aovVnd: number | null;
  conversionRatePct: number | null;
  roas: number | null;
  roiPct: number | null;
  revenueByCampaign: Record<string, number>;
  duplicateTxSkipped: number;
}

export function calculateRevenueAttribution(input: {
  transactions: RevenueTransaction[];
  model: AttributionModel;
  sessionsOrLeadsCount?: number;
  adSpendVnd?: number;
  totalInvestmentVnd?: number;
}): RevenueMetricsSummary {
  const seenTx = new Set<string>();
  const orderAllocated = new Set<string>();
  let duplicateTxSkipped = 0;

  let grossOrderValueVnd = 0;
  let paidRevenueVnd = 0;
  let refundedVnd = 0;
  let totalCostVnd = 0;
  let hasCostData = true;
  const revenueByCampaign: Record<string, number> = {};

  for (const tx of input.transactions) {
    if (seenTx.has(tx.txId)) {
      duplicateTxSkipped += 1;
      continue;
    }
    seenTx.add(tx.txId);

    // Count gross order value once per unique orderId even if partial payments create multiple txs
    if (!orderAllocated.has(tx.orderId)) {
      orderAllocated.add(tx.orderId);
      grossOrderValueVnd += Math.max(0, Math.round(tx.orderTotalVnd));
      if (typeof tx.costOfGoodsVnd === "number") {
        totalCostVnd += Math.max(0, Math.round(tx.costOfGoodsVnd));
      } else {
        hasCostData = false;
      }
    }

    const paid = Math.max(0, Math.round(tx.paidAmountVnd));
    const refunded = Math.max(0, Math.round(tx.refundAmountVnd));
    paidRevenueVnd += paid;
    refundedVnd += refunded;

    const netTx = Math.max(0, paid - refunded);
    let bucket = "unattributed";
    if (input.model === "first_touch") bucket = tx.firstTouchCampaignId || "unattributed";
    else if (input.model === "last_touch") bucket = tx.lastTouchCampaignId || "unattributed";
    else if (input.model === "manual") bucket = tx.manualCampaignId || "unattributed";

    revenueByCampaign[bucket] = (revenueByCampaign[bucket] ?? 0) + netTx;
  }

  const uniqueOrderCount = orderAllocated.size;
  const netRevenueVnd = Math.max(0, paidRevenueVnd - refundedVnd);
  const aovVnd = uniqueOrderCount > 0 ? Math.round(grossOrderValueVnd / uniqueOrderCount) : null;
  const conversionRatePct =
    input.sessionsOrLeadsCount && input.sessionsOrLeadsCount > 0
      ? Number(((uniqueOrderCount / input.sessionsOrLeadsCount) * 100).toFixed(2))
      : null;

  const attributedRevenue = Object.entries(revenueByCampaign)
    .filter(([k]) => k !== "unattributed")
    .reduce((acc, [, v]) => acc + v, 0);

  const roas =
    input.adSpendVnd && input.adSpendVnd > 0
      ? Number((attributedRevenue / input.adSpendVnd).toFixed(2))
      : null;

  const totalInvestment = input.totalInvestmentVnd && input.totalInvestmentVnd > 0 ? input.totalInvestmentVnd : null;
  const financialBenefit = hasCostData ? netRevenueVnd - totalCostVnd : netRevenueVnd;
  const roiPct =
    totalInvestment !== null && hasCostData
      ? Number((((financialBenefit - totalInvestment) / totalInvestment) * 100).toFixed(2))
      : null;

  return {
    uniqueOrderCount,
    grossOrderValueVnd,
    paidRevenueVnd,
    refundedVnd,
    netRevenueVnd,
    aovVnd,
    conversionRatePct,
    roas,
    roiPct,
    revenueByCampaign,
    duplicateTxSkipped,
  };
}

export function formatMetricOrNA(value: number | null | undefined, suffix = ""): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "N/A";
  return `${value.toLocaleString("vi-VN")}${suffix}`;
}
