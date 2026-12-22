/**
 * SocialFlow V1.3 Smart CRM & Customer 360 Engine.
 * - Customer 360 profile aggregator (never auto-merges by name alone).
 * - Duplicate candidate detector requiring explicit staff confirmation to merge.
 * - Configurable Lead Scoring (0–100) with transparent +/- reasons & no sensitive attributes.
 * - Dynamic segmentation & 9-stage Sales Pipeline with audit history.
 * - Marketing opt-out enforcement.
 */

export type PipelineStage =
  | "new_lead"
  | "contacted"
  | "consulting"
  | "quoted"
  | "considering"
  | "closing"
  | "won"
  | "re_care"
  | "lost";

export type CustomerSegment =
  | "new"
  | "first_time"
  | "repeat"
  | "vip"
  | "lapsed"
  | "b2b"
  | "dealer"
  | "needs_care";

export interface Customer360Record {
  customerId: string;
  workspaceId: string;
  fullName: string;
  phone?: string;
  email?: string;
  sourceChannel: string;
  stage: PipelineStage;
  isB2B?: boolean;
  isDealer?: boolean;
  marketingConsent: boolean;
  orderCount: number;
  totalSpentVnd: number;
  lastOrderAtMs: number | null;
  lastInteractionAtMs: number | null;
  askedPrice?: boolean;
  requestedQuote?: boolean;
  interestedProduct?: boolean;
  requestedOrder?: boolean;
  assignedStaff?: string;
  stageHistory: Array<{ from: PipelineStage; to: PipelineStage; by: string; at: string; note?: string }>;
}

export interface DuplicateCandidate {
  primaryId: string;
  candidateId: string;
  matchReason: "phone_exact" | "email_exact" | "name_only_review";
  autoMergeAllowed: false;
  requiresUserConfirmation: true;
}

export function detectDuplicateCandidates(customers: Customer360Record[]): DuplicateCandidate[] {
  const candidates: DuplicateCandidate[] = [];
  const normPhone = (p?: string) => (p || "").replace(/\D/g, "");
  const normEmail = (e?: string) => (e || "").trim().toLowerCase();
  const normName = (n: string) => n.trim().toLowerCase().replace(/\s+/g, " ");

  for (let i = 0; i < customers.length; i += 1) {
    for (let j = i + 1; j < customers.length; j += 1) {
      const a = customers[i];
      const b = customers[j];
      if (a.workspaceId !== b.workspaceId) continue;

      const pA = normPhone(a.phone);
      const pB = normPhone(b.phone);
      const eA = normEmail(a.email);
      const eB = normEmail(b.email);

      if (pA.length >= 8 && pA === pB) {
        candidates.push({
          primaryId: a.customerId,
          candidateId: b.customerId,
          matchReason: "phone_exact",
          autoMergeAllowed: false,
          requiresUserConfirmation: true,
        });
      } else if (eA && eA === eB) {
        candidates.push({
          primaryId: a.customerId,
          candidateId: b.customerId,
          matchReason: "email_exact",
          autoMergeAllowed: false,
          requiresUserConfirmation: true,
        });
      } else if (normName(a.fullName) === normName(b.fullName)) {
        // Strictly flagged for review — NEVER auto-merged by name alone!
        candidates.push({
          primaryId: a.customerId,
          candidateId: b.customerId,
          matchReason: "name_only_review",
          autoMergeAllowed: false,
          requiresUserConfirmation: true,
        });
      }
    }
  }
  return candidates;
}

export function mergeCustomersWithConfirmation(
  primary: Customer360Record,
  secondary: Customer360Record,
  confirmedByUser: boolean,
): Customer360Record {
  if (!confirmedByUser) {
    throw new Error("Không được phép tự động hợp nhất khách hàng khi người dùng chưa xác nhận.");
  }
  if (primary.workspaceId !== secondary.workspaceId) {
    throw new Error("Không thể hợp nhất khách hàng khác workspace.");
  }
  return {
    ...primary,
    phone: primary.phone || secondary.phone,
    email: primary.email || secondary.email,
    orderCount: primary.orderCount + secondary.orderCount,
    totalSpentVnd: primary.totalSpentVnd + secondary.totalSpentVnd,
    lastOrderAtMs:
      Math.max(primary.lastOrderAtMs ?? 0, secondary.lastOrderAtMs ?? 0) || null,
    lastInteractionAtMs:
      Math.max(primary.lastInteractionAtMs ?? 0, secondary.lastInteractionAtMs ?? 0) || null,
    // Conservative consent: if either opted out, honor opt-out unless re-consented
    marketingConsent: primary.marketingConsent && secondary.marketingConsent,
    stageHistory: [...primary.stageHistory, ...secondary.stageHistory],
  };
}

export interface LeadScoreWeights {
  askedPrice: number;
  requestedQuote: number;
  interestedProduct: number;
  requestedOrder: number;
  repeatBuyer: number;
  recentInteraction: number;
  inactivePenalty: number;
}

export const DEFAULT_LEAD_SCORE_WEIGHTS: LeadScoreWeights = {
  askedPrice: 15,
  requestedQuote: 25,
  interestedProduct: 10,
  requestedOrder: 30,
  repeatBuyer: 15,
  recentInteraction: 15,
  inactivePenalty: -10,
};

export function computeLeadScore(
  customer: Customer360Record,
  weights: LeadScoreWeights = DEFAULT_LEAD_SCORE_WEIGHTS,
  nowMs = Date.now(),
): { score: number; reasons: Array<{ signal: string; delta: number }> } {
  let raw = 0;
  const reasons: Array<{ signal: string; delta: number }> = [];

  if (customer.askedPrice) {
    raw += weights.askedPrice;
    reasons.push({ signal: "Khách chủ động hỏi giá", delta: weights.askedPrice });
  }
  if (customer.requestedQuote) {
    raw += weights.requestedQuote;
    reasons.push({ signal: "Yêu cầu báo giá", delta: weights.requestedQuote });
  }
  if (customer.interestedProduct) {
    raw += weights.interestedProduct;
    reasons.push({ signal: "Quan tâm sản phẩm cụ thể", delta: weights.interestedProduct });
  }
  if (customer.requestedOrder) {
    raw += weights.requestedOrder;
    reasons.push({ signal: "Chủ động yêu cầu đặt hàng", delta: weights.requestedOrder });
  }
  if (customer.orderCount >= 2) {
    raw += weights.repeatBuyer;
    reasons.push({ signal: "Có lịch sử mua lại", delta: weights.repeatBuyer });
  }
  if (customer.lastInteractionAtMs !== null) {
    const daysSince = (nowMs - customer.lastInteractionAtMs) / 86_400_000;
    if (daysSince <= 7) {
      raw += weights.recentInteraction;
      reasons.push({ signal: "Tương tác gần đây (<= 7 ngày)", delta: weights.recentInteraction });
    } else if (daysSince > 60) {
      raw += weights.inactivePenalty;
      reasons.push({ signal: "Lâu chưa tương tác (> 60 ngày)", delta: weights.inactivePenalty });
    }
  }

  return {
    score: Math.max(0, Math.min(100, raw)),
    reasons,
  };
}

export function classifyCustomerSegments(
  customer: Customer360Record,
  nowMs = Date.now(),
  vipThresholdVnd = 5_000_000,
): CustomerSegment[] {
  const segs: CustomerSegment[] = [];
  if (customer.orderCount === 0) segs.push("new");
  if (customer.orderCount === 1) segs.push("first_time");
  if (customer.orderCount >= 2) segs.push("repeat");
  if (customer.totalSpentVnd >= vipThresholdVnd) segs.push("vip");
  if (customer.lastOrderAtMs && (nowMs - customer.lastOrderAtMs) / 86_400_000 > 60) {
    segs.push("lapsed");
    segs.push("needs_care");
  }
  if (customer.isB2B) segs.push("b2b");
  if (customer.isDealer) segs.push("dealer");
  if (customer.stage === "re_care" && !segs.includes("needs_care")) segs.push("needs_care");
  return segs;
}

export function movePipelineStage(
  customer: Customer360Record,
  toStage: PipelineStage,
  actor: string,
  note?: string,
): Customer360Record {
  if (customer.stage === toStage) return customer;
  return {
    ...customer,
    stage: toStage,
    stageHistory: [
      ...customer.stageHistory,
      { from: customer.stage, to: toStage, by: actor, at: new Date().toISOString(), note },
    ],
  };
}

export function canSendMarketingMessage(customer: Customer360Record): { allowed: boolean; reasonVi: string } {
  if (!customer.marketingConsent) {
    return { allowed: false, reasonVi: "Khách hàng đã opt-out / chưa đồng ý nhận tiếp thị." };
  }
  return { allowed: true, reasonVi: "Có sự đồng ý nhận thông tin tiếp thị." };
}
