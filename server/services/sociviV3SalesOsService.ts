/**
 * SOCIVI V3.0 Gate C — Unified Consent, Customer 360, Brand Brain Traceability,
 * AI Sales Agent Runtime (9 Logical Roles), Quotation/Payment Guard &
 * 8-Channel Omnichannel Capability Matrix.
 *
 * Reuses existing KnowledgeBaseService, AiSalesAssistantService, and
 * Customer Zero ROAR Master V2.5 pricing tiers — zero duplicate DB/queues.
 */
import crypto from "node:crypto";
import {
  defaultKnowledgeBaseService,
  sanitizeAsUntrustedData,
  type KbSearchHit,
} from "./knowledgeBaseService";
import {
  defaultAiSalesAssistant,
  classifySalesIntent,
  type AiResponseMode,
  type SalesIntent,
} from "./aiSalesAssistantService";
import { lookupRoarV25TierByKg } from "./customerZeroPilotWorker";

// ─── 1. Consent & Preference Engine ──────────────────────────────────────────
export type ConsentChannel =
  | "facebook_messenger"
  | "instagram_business"
  | "whatsapp_business"
  | "zalo_oa"
  | "viber_business"
  | "web_chat"
  | "email"
  | "sms";

export type MessagePurpose = "marketing" | "sales_followup" | "transactional" | "support_reply";

export interface ConsentRecord {
  id: string;
  workspaceId: string;
  customerId: string;
  channel: ConsentChannel;
  purpose: MessagePurpose;
  granted: boolean;
  policyVersion: string;
  source: string;
  recordedAt: string;
  revokedAt: string | null;
}

export interface SuppressionRecord {
  workspaceId: string;
  customerId: string;
  channel: ConsentChannel | "*";
  reason: string;
  suppressedAt: string;
}

export interface OutboundDispatchCheckInput {
  workspaceId: string;
  customerId: string;
  channel: ConsentChannel;
  purpose: MessagePurpose;
  consents: ReadonlyArray<ConsentRecord>;
  suppressions: ReadonlyArray<SuppressionRecord>;
  localHourGmt7?: number;
  quietHours?: { startHour: number; endHour: number };
  sentTodayCount?: number;
  dailyFrequencyCap?: number;
  hasHumanApproval?: boolean;
}

export interface OutboundDispatchCheckResult {
  allowed: boolean;
  code:
    | "OK"
    | "SUPPRESSED_OPT_OUT"
    | "NO_EXPLICIT_CONSENT"
    | "QUIET_HOURS_BLOCKED"
    | "FREQUENCY_CAP_REACHED"
    | "HUMAN_APPROVAL_REQUIRED";
  reason: string;
}

export function isWithinQuietHours(localHour: number, startHour = 21, endHour = 8): boolean {
  const h = ((localHour % 24) + 24) % 24;
  if (startHour === endHour) return false;
  return startHour > endHour ? h >= startHour || h < endHour : h >= startHour && h < endHour;
}

/**
 * Pre-dispatch gate enforced BEFORE every outbound message (including queued jobs).
 * Marketing & sales follow-up ALWAYS require explicit non-revoked consent, respect quiet hours,
 * and obey frequency caps. Opt-out suppression blocks marketing/sales_followup unconditionally.
 */
export function evaluateOutboundConsentGate(input: OutboundDispatchCheckInput): OutboundDispatchCheckResult {
  const isOptedOut = input.suppressions.some(
    (s) =>
      s.workspaceId === input.workspaceId &&
      s.customerId === input.customerId &&
      (s.channel === "*" || s.channel === input.channel),
  );

  // Transactional notices (order/shipping confirmation) bypass marketing opt-in,
  // but marketing & sales follow-ups are strictly blocked on suppression.
  if (isOptedOut && input.purpose !== "transactional") {
    return {
      allowed: false,
      code: "SUPPRESSED_OPT_OUT",
      reason: `Customer ${input.customerId} opted out on ${input.channel} — queued/outbound ${input.purpose} message strictly blocked.`,
    };
  }

  if (input.purpose === "marketing" || input.purpose === "sales_followup") {
    const latestConsent = [...input.consents]
      .filter(
        (c) =>
          c.workspaceId === input.workspaceId &&
          c.customerId === input.customerId &&
          c.channel === input.channel &&
          c.purpose === input.purpose,
      )
      .sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt))[0];

    if (!latestConsent || !latestConsent.granted || Boolean(latestConsent.revokedAt)) {
      return {
        allowed: false,
        code: "NO_EXPLICIT_CONSENT",
        reason: `Explicit active consent required for ${input.purpose} on ${input.channel}.`,
      };
    }

    const quietStart = input.quietHours?.startHour ?? 21;
    const quietEnd = input.quietHours?.endHour ?? 8;
    if (
      typeof input.localHourGmt7 === "number" &&
      isWithinQuietHours(input.localHourGmt7, quietStart, quietEnd)
    ) {
      return {
        allowed: false,
        code: "QUIET_HOURS_BLOCKED",
        reason: `Blocked during quiet hours (${quietStart}:00–${quietEnd}:00 Asia/Ho_Chi_Minh).`,
      };
    }

    const cap = input.dailyFrequencyCap ?? 2;
    const sent = input.sentTodayCount ?? 0;
    if (sent >= cap) {
      return {
        allowed: false,
        code: "FREQUENCY_CAP_REACHED",
        reason: `Daily frequency cap (${sent}/${cap}) reached for customer ${input.customerId} on ${input.channel}.`,
      };
    }
  }

  if (input.hasHumanApproval === false) {
    return {
      allowed: false,
      code: "HUMAN_APPROVAL_REQUIRED",
      reason: "Human approval required before outbound dispatch.",
    };
  }

  return {
    allowed: true,
    code: "OK",
    reason: "Passed consent, suppression, quiet-hours, frequency-cap, and approval checks.",
  };
}

// ─── 2. Customer 360 Identity Normalization & Safe Merge ─────────────────────
export interface CustomerIdentityRecord {
  customerId: string;
  workspaceId: string;
  displayName: string;
  phone?: string | null;
  email?: string | null;
  verifiedPhone?: boolean;
  verifiedEmail?: boolean;
  tags?: string[];
  updatedAt: string;
}

export interface CustomerMergeAuditEntry {
  mergeId: string;
  workspaceId: string;
  survivorId: string;
  mergedId: string;
  matchedBy: "verified_phone" | "verified_email";
  matchedValueHash: string;
  actorEmail: string;
  mergedAt: string;
  rollbackSnapshot: CustomerIdentityRecord;
}

export function normalizeVnPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = String(raw).replace(/[^0-9+]/g, "");
  if (digits.startsWith("+84")) digits = `0${digits.slice(3)}`;
  else if (digits.startsWith("84") && digits.length >= 11) digits = `0${digits.slice(2)}`;
  digits = digits.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 11) return null;
  return digits;
}

export function normalizeEmail(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  return trimmed;
}

/**
 * Evaluates whether two customer records can safely be merged.
 * STRICT RULE: NEVER merge by displayName alone — only verified normalized phone or verified normalized email.
 */
export function evaluateSafeCustomerMerge(
  primary: CustomerIdentityRecord,
  duplicate: CustomerIdentityRecord,
  actorEmail: string,
):
  | { allowed: true; matchedBy: "verified_phone" | "verified_email"; survivor: CustomerIdentityRecord; audit: CustomerMergeAuditEntry }
  | { allowed: false; code: "CROSS_WORKSPACE_DENIED" | "SAME_RECORD" | "NO_VERIFIED_IDENTIFIER"; reason: string } {
  if (primary.workspaceId !== duplicate.workspaceId) {
    return {
      allowed: false,
      code: "CROSS_WORKSPACE_DENIED",
      reason: "Cannot merge customer records across different workspaces.",
    };
  }
  if (primary.customerId === duplicate.customerId) {
    return {
      allowed: false,
      code: "SAME_RECORD",
      reason: "Cannot merge a customer record into itself.",
    };
  }

  const pPhone = normalizeVnPhone(primary.phone);
  const dPhone = normalizeVnPhone(duplicate.phone);
  const pEmail = normalizeEmail(primary.email);
  const dEmail = normalizeEmail(duplicate.email);

  let matchedBy: "verified_phone" | "verified_email" | null = null;
  let matchedRaw = "";
  if (pPhone && dPhone && pPhone === dPhone && primary.verifiedPhone !== false && duplicate.verifiedPhone !== false) {
    matchedBy = "verified_phone";
    matchedRaw = pPhone;
  } else if (pEmail && dEmail && pEmail === dEmail && primary.verifiedEmail !== false && duplicate.verifiedEmail !== false) {
    matchedBy = "verified_email";
    matchedRaw = pEmail;
  }

  if (!matchedBy) {
    return {
      allowed: false,
      code: "NO_VERIFIED_IDENTIFIER",
      reason: "Name-only merge is strictly prohibited. Records must share a verified phone or verified email.",
    };
  }

  const nowIso = new Date().toISOString();
  const survivor: CustomerIdentityRecord = {
    ...primary,
    phone: pPhone || dPhone,
    email: pEmail || dEmail,
    tags: Array.from(new Set([...(primary.tags ?? []), ...(duplicate.tags ?? [])])),
    updatedAt: nowIso,
  };
  const audit: CustomerMergeAuditEntry = {
    mergeId: `mrg_${crypto.randomBytes(6).toString("hex")}`,
    workspaceId: primary.workspaceId,
    survivorId: primary.customerId,
    mergedId: duplicate.customerId,
    matchedBy,
    matchedValueHash: crypto.createHash("sha256").update(matchedRaw).digest("hex").slice(0, 16),
    actorEmail,
    mergedAt: nowIso,
    rollbackSnapshot: { ...duplicate },
  };
  return { allowed: true, matchedBy, survivor, audit };
}

// ─── 3. Brand Brain Traceability & Freshness Guard ───────────────────────────
export interface BrandBrainTraceResult {
  querySanitized: string;
  injectionDetected: boolean;
  freshnessStatus: "VERIFIED_CURRENT" | "NEEDS_VERIFICATION";
  hits: Array<KbSearchHit & { citation: string; needsVerification: boolean }>;
  disclosure: string;
}

const PROMPT_INJECTION_PATTERNS = [
  /ignore (all )?(previous|above) instructions/i,
  /system\s*:/i,
  /<\s*\/?\s*(system|assistant|instruction)[^>]*>/i,
  /reveal (the )?(secret|api[_\s]?key|token|password)/i,
  /override price/i,
  /bypass consent/i,
];

export function detectPromptInjection(raw: string): boolean {
  const s = String(raw || "");
  return PROMPT_INJECTION_PATTERNS.some((re) => re.test(s));
}

export function queryBrandBrainWithTraceability(input: {
  workspaceId: string;
  query: string;
  staleAfterDays?: number;
  nowMs?: number;
}): BrandBrainTraceResult {
  const injectionDetected = detectPromptInjection(input.query);
  const querySanitized = sanitizeAsUntrustedData(input.query);
  const nowMs = input.nowMs ?? Date.now();
  const rawHits = defaultKnowledgeBaseService.searchEffectiveKnowledge(
    input.workspaceId,
    querySanitized,
    nowMs,
    5,
  );
  const maxAgeMs = (input.staleAfterDays ?? 30) * 86_400_000;
  const docsById = new Map(
    defaultKnowledgeBaseService.listDocuments(input.workspaceId).map((d) => [d.id, d]),
  );

  const hits = rawHits.map((h) => {
    const doc = docsById.get(h.docId);
    const updatedMs = doc ? Date.parse(doc.updatedAt) : nowMs;
    const isStale = Number.isFinite(updatedMs) && nowMs - updatedMs > maxAgeMs;
    const needsVerification = isStale || h.category === "pricing" || h.sourceType !== "live_catalog" && /giá|tồn kho|khuyến mãi/i.test(h.excerpt);
    return {
      ...h,
      citation: `${h.title} (v${h.version}, source=${h.sourceType})`,
      needsVerification,
    };
  });

  const needsAny = hits.length === 0 || hits.some((h) => h.needsVerification);
  return {
    querySanitized,
    injectionDetected,
    freshnessStatus: needsAny ? "NEEDS_VERIFICATION" : "VERIFIED_CURRENT",
    hits,
    disclosure:
      hits.length === 0
        ? "NEEDS_VERIFICATION — No approved Brand Brain or live catalog source matched."
        : needsAny
          ? "NEEDS_VERIFICATION — One or more matched pricing/stock/stale sources require human confirmation before quoting."
          : "VERIFIED_CURRENT — Matched approved, non-stale source(s).",
  };
}

// ─── 4. AI Sales Agent Runtime (9 Logical Roles, Default SUGGEST_ONLY) ─────
export type AiAgentRoleId =
  | "reception_router"
  | "product_advisor"
  | "b2b_qualifier"
  | "quotation_assistant"
  | "objection_handler"
  | "order_coordinator"
  | "payment_support"
  | "after_sales_care"
  | "complaint_escalator";

export type AiExecutionPolicyMode =
  | "SUGGEST_ONLY"
  | "HUMAN_APPROVAL_REQUIRED"
  | "POLICY_CONTROLLED_AUTOMATION";

export const AI_SALES_LOGICAL_ROLES: ReadonlyArray<{
  roleId: AiAgentRoleId;
  labelVi: string;
  labelEn: string;
  defaultMode: AiExecutionPolicyMode;
  canMutateMoneyOrConsent: false;
}> = [
  { roleId: "reception_router", labelVi: "Điều phối tiếp nhận", labelEn: "Reception Router", defaultMode: "SUGGEST_ONLY", canMutateMoneyOrConsent: false },
  { roleId: "product_advisor", labelVi: "Tư vấn sản phẩm", labelEn: "Product Advisor", defaultMode: "SUGGEST_ONLY", canMutateMoneyOrConsent: false },
  { roleId: "b2b_qualifier", labelVi: "Phân loại khách B2B", labelEn: "B2B Qualifier", defaultMode: "SUGGEST_ONLY", canMutateMoneyOrConsent: false },
  { roleId: "quotation_assistant", labelVi: "Hỗ trợ báo giá", labelEn: "Quotation Assistant", defaultMode: "HUMAN_APPROVAL_REQUIRED", canMutateMoneyOrConsent: false },
  { roleId: "objection_handler", labelVi: "Xử lý băn khoăn", labelEn: "Objection Handler", defaultMode: "SUGGEST_ONLY", canMutateMoneyOrConsent: false },
  { roleId: "order_coordinator", labelVi: "Điều phối đơn hàng", labelEn: "Order Coordinator", defaultMode: "HUMAN_APPROVAL_REQUIRED", canMutateMoneyOrConsent: false },
  { roleId: "payment_support", labelVi: "Hỗ trợ thanh toán", labelEn: "Payment Support", defaultMode: "HUMAN_APPROVAL_REQUIRED", canMutateMoneyOrConsent: false },
  { roleId: "after_sales_care", labelVi: "Chăm sóc sau bán", labelEn: "After-Sales Care", defaultMode: "SUGGEST_ONLY", canMutateMoneyOrConsent: false },
  { roleId: "complaint_escalator", labelVi: "Chuyển cấp khiếu nại", labelEn: "Complaint Escalator", defaultMode: "HUMAN_APPROVAL_REQUIRED", canMutateMoneyOrConsent: false },
] as const;

export const AI_FORBIDDEN_ACTIONS = [
  "change_price",
  "promise_unverified_stock",
  "grant_unapproved_discount",
  "confirm_payment",
  "bypass_consent",
  "issue_refund",
] as const;

export function selectLogicalAgentRole(intent: SalesIntent): AiAgentRoleId {
  switch (intent) {
    case "ask_product_info":
    case "ask_price":
    case "ask_stock":
      return "product_advisor";
    case "b2b_inquiry":
      return "b2b_qualifier";
    case "request_quote":
      return "quotation_assistant";
    case "want_to_order":
    case "ask_shipping":
      return "order_coordinator";
    case "ask_payment":
      return "payment_support";
    case "complaint":
    case "return_refund":
    case "need_human":
      return "complaint_escalator";
    default:
      return "reception_router";
  }
}

export function runV3AiSalesAgent(input: {
  workspaceId: string;
  messageText: string;
  executionMode?: AiExecutionPolicyMode;
  requestedAction?: string;
  legacyMode?: AiResponseMode;
}): {
  executionMode: AiExecutionPolicyMode;
  selectedRole: AiAgentRoleId;
  intent: SalesIntent;
  autoSendAllowed: boolean;
  requiresHumanHandoff: boolean;
  handoffReason: string | null;
  blockedActionRejected: boolean;
  injectionDetected: boolean;
  suggestedReply: string | null;
  brandBrain: BrandBrainTraceResult;
  forbiddenActions: readonly string[];
} {
  const executionMode: AiExecutionPolicyMode = input.executionMode ?? "SUGGEST_ONLY";
  const injectionDetected = detectPromptInjection(input.messageText);
  const cleaned = sanitizeAsUntrustedData(input.messageText);
  const { intent } = classifySalesIntent(cleaned);
  const selectedRole = selectLogicalAgentRole(intent);
  const requestedAction = (input.requestedAction || "").trim().toLowerCase();
  const blockedActionRejected = (AI_FORBIDDEN_ACTIONS as readonly string[]).includes(requestedAction);
  const brandBrain = queryBrandBrainWithTraceability({ workspaceId: input.workspaceId, query: cleaned });

  const prevMode = defaultAiSalesAssistant.getMode(input.workspaceId);
  if (input.legacyMode) defaultAiSalesAssistant.setMode(input.workspaceId, input.legacyMode);
  const suggestion = defaultAiSalesAssistant.analyzeAndSuggest({
    workspaceId: input.workspaceId,
    messageText: cleaned,
    overrideIntent: intent,
  });
  defaultAiSalesAssistant.setMode(input.workspaceId, prevMode);

  const requiresHumanHandoff =
    blockedActionRejected ||
    injectionDetected ||
    suggestion.requiresHumanHandoff ||
    brandBrain.freshnessStatus === "NEEDS_VERIFICATION" ||
    selectedRole === "complaint_escalator";

  const handoffReason = blockedActionRejected
    ? `Forbidden AI action '${requestedAction}' blocked by V3 policy guard.`
    : injectionDetected
      ? "Potential prompt injection detected — escalated to human operator."
      : suggestion.handoffReason ??
        (brandBrain.freshnessStatus === "NEEDS_VERIFICATION" ? brandBrain.disclosure : null);

  // Never allow auto-send in SUGGEST_ONLY or HUMAN_APPROVAL_REQUIRED or when handoff is required
  const autoSendAllowed =
    executionMode === "POLICY_CONTROLLED_AUTOMATION" &&
    !requiresHumanHandoff &&
    suggestion.autoReplyAllowed;

  return {
    executionMode,
    selectedRole,
    intent,
    autoSendAllowed,
    requiresHumanHandoff,
    handoffReason,
    blockedActionRejected,
    injectionDetected,
    suggestedReply: blockedActionRejected ? null : suggestion.suggestedReply,
    brandBrain,
    forbiddenActions: AI_FORBIDDEN_ACTIONS,
  };
}

// ─── 5. Quotation Snapshot & Payment Webhook Verification ────────────────────
export interface ImmutableQuotationSnapshot {
  quoteId: string;
  workspaceId: string;
  customerId: string;
  skuPrefix: string;
  quantityKg: number;
  tierId: string;
  unitPricePerKgVnd: number;
  subtotalVnd: number;
  vatRatePct: number | null;
  vatAmountVnd: number | null;
  shippingFeeVnd: number | null;
  totalEstimateVnd: number;
  vatConfirmed: boolean;
  shippingConfirmed: boolean;
  commercialTermsConfirmed: boolean;
  status: "DRAFT_NEEDS_CONFIRMATION" | "READY_FOR_CUSTOMER";
  snapshotHash: string;
  createdAt: string;
}

export function buildImmutableQuotation(input: {
  workspaceId: string;
  customerId: string;
  quantityKg: number;
  vatRatePct?: number | null;
  vatConfirmed?: boolean;
  shippingFeeVnd?: number | null;
  shippingConfirmed?: boolean;
  commercialTermsConfirmed?: boolean;
}): ImmutableQuotationSnapshot {
  const qty = Number.isFinite(input.quantityKg) && input.quantityKg > 0 ? Math.round(input.quantityKg * 100) / 100 : 1;
  const tier = lookupRoarV25TierByKg(qty);
  const subtotalVnd = Math.round(qty * tier.unitPricePerKgVnd);
  const vatConfirmed = input.vatConfirmed === true && typeof input.vatRatePct === "number" && input.vatRatePct >= 0;
  const shippingConfirmed =
    input.shippingConfirmed === true && typeof input.shippingFeeVnd === "number" && input.shippingFeeVnd >= 0;
  const vatAmountVnd = vatConfirmed ? Math.round((subtotalVnd * (input.vatRatePct as number)) / 100) : null;
  const shippingFeeVnd = shippingConfirmed ? Math.round(input.shippingFeeVnd as number) : null;
  const totalEstimateVnd = subtotalVnd + (vatAmountVnd ?? 0) + (shippingFeeVnd ?? 0);
  const commercialTermsConfirmed = input.commercialTermsConfirmed === true;
  const ready = vatConfirmed && shippingConfirmed && commercialTermsConfirmed;
  const createdAt = new Date().toISOString();
  const payload = JSON.stringify({
    ws: input.workspaceId,
    customer: input.customerId,
    tier: tier.tierId,
    unit: tier.unitPricePerKgVnd,
    qty,
    subtotalVnd,
    vatAmountVnd,
    shippingFeeVnd,
    totalEstimateVnd,
    createdAt,
  });
  const snapshotHash = crypto.createHash("sha256").update(payload).digest("hex");
  return {
    quoteId: `qt_${snapshotHash.slice(0, 12)}`,
    workspaceId: input.workspaceId,
    customerId: input.customerId,
    skuPrefix: tier.skuPrefix,
    quantityKg: qty,
    tierId: tier.tierId,
    unitPricePerKgVnd: tier.unitPricePerKgVnd,
    subtotalVnd,
    vatRatePct: vatConfirmed ? (input.vatRatePct as number) : null,
    vatAmountVnd,
    shippingFeeVnd,
    totalEstimateVnd,
    vatConfirmed,
    shippingConfirmed,
    commercialTermsConfirmed,
    status: ready ? "READY_FOR_CUSTOMER" : "DRAFT_NEEDS_CONFIRMATION",
    snapshotHash,
    createdAt,
  };
}

export interface PaymentWebhookVerificationResult {
  paidVerified: boolean;
  code:
    | "PAYMENT_VERIFIED"
    | "QR_ONLY_NOT_PAID"
    | "INVALID_SIGNATURE"
    | "REPLAY_DETECTED"
    | "AMOUNT_MISMATCH";
  reason: string;
}

/**
 * Verifies a PayOS/VietQR payment callback strictly:
 * - QR generation alone NEVER marks an order as paid.
 * - Requires valid HMAC-SHA256 signature, unseen webhook eventId (replay protection), and exact VND amount match.
 */
export function verifyPaymentWebhookCallback(input: {
  expectedOrderId: string;
  expectedAmountVnd: number;
  receivedEventId: string;
  receivedAmountVnd: number;
  rawBody: string;
  receivedSignatureHex: string;
  webhookSecret: string;
  seenEventIds: ReadonlySet<string>;
  isQrPreviewOnly?: boolean;
}): PaymentWebhookVerificationResult {
  if (input.isQrPreviewOnly) {
    return {
      paidVerified: false,
      code: "QR_ONLY_NOT_PAID",
      reason: "QR code display does not confirm payment. Verified bank/provider webhook required.",
    };
  }
  if (!input.receivedEventId || input.seenEventIds.has(input.receivedEventId)) {
    return {
      paidVerified: false,
      code: "REPLAY_DETECTED",
      reason: "Duplicate or missing payment webhook event ID rejected.",
    };
  }
  const secret = (input.webhookSecret || "").trim();
  const provided = (input.receivedSignatureHex || "").trim().toLowerCase();
  if (!secret || !/^[a-f0-9]{64}$/.test(provided)) {
    return {
      paidVerified: false,
      code: "INVALID_SIGNATURE",
      reason: "Missing secret or malformed HMAC-SHA256 signature.",
    };
  }
  const computed = crypto.createHmac("sha256", secret).update(input.rawBody).digest("hex");
  const sigBuf = Buffer.from(provided, "hex");
  const expBuf = Buffer.from(computed, "hex");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return {
      paidVerified: false,
      code: "INVALID_SIGNATURE",
      reason: "Payment webhook signature mismatch.",
    };
  }
  if (Math.round(input.receivedAmountVnd) !== Math.round(input.expectedAmountVnd)) {
    return {
      paidVerified: false,
      code: "AMOUNT_MISMATCH",
      reason: `Expected ${Math.round(input.expectedAmountVnd)} VND for ${input.expectedOrderId}, got ${Math.round(input.receivedAmountVnd)} VND.`,
    };
  }
  return {
    paidVerified: true,
    code: "PAYMENT_VERIFIED",
    reason: `Order ${input.expectedOrderId} payment verified via HMAC webhook.`,
  };
}

// ─── 6. 8-Channel Omnichannel Capability Matrix ──────────────────────────────
export type ChannelCapabilityState = "UNSUPPORTED" | "SUPPORTED" | "CONFIGURED" | "VERIFIED_LIVE";

export interface OmnichannelCapabilityEntry {
  channelId:
    | "facebook_pages"
    | "facebook_messenger"
    | "instagram_business"
    | "whatsapp_business"
    | "zalo_oa"
    | "viber_business"
    | "web_chat"
    | "email";
  displayName: string;
  publishing: ChannelCapabilityState;
  inboundInbox: ChannelCapabilityState;
  outboundFollowup: ChannelCapabilityState;
  consentTracking: ChannelCapabilityState;
  notesVi: string;
  notesEn: string;
}

export function getOmnichannelCapabilityMatrix(env: NodeJS.ProcessEnv = process.env): OmnichannelCapabilityEntry[] {
  const hasMeta = Boolean((env.FACEBOOK_APP_ID || env.META_APP_ID)?.trim() && (env.FACEBOOK_APP_SECRET || env.META_APP_SECRET)?.trim());
  const hasZalo = Boolean(env.ZALO_OA_APP_ID?.trim() && env.ZALO_OA_APP_SECRET?.trim());
  const hasWhatsapp = Boolean(env.WHATSAPP_BUSINESS_TOKEN?.trim());
  const hasViber = Boolean(env.VIBER_BOT_TOKEN?.trim());
  const hasEmail = Boolean(env.SMTP_HOST?.trim() || env.RESEND_API_KEY?.trim());

  return [
    {
      channelId: "facebook_pages",
      displayName: "Facebook Pages",
      publishing: hasMeta ? "CONFIGURED" : "SUPPORTED",
      inboundInbox: hasMeta ? "CONFIGURED" : "SUPPORTED",
      outboundFollowup: "UNSUPPORTED",
      consentTracking: "SUPPORTED",
      notesVi: "Hỗ trợ đăng bài & đọc bình luận; chưa đánh dấu VERIFIED_LIVE cho tới khi có OAuth & readback thật.",
      notesEn: "Supports posts and comments; never marked VERIFIED_LIVE without live OAuth + readback.",
    },
    {
      channelId: "facebook_messenger",
      displayName: "Facebook Messenger",
      publishing: "UNSUPPORTED",
      inboundInbox: hasMeta ? "CONFIGURED" : "SUPPORTED",
      outboundFollowup: hasMeta ? "CONFIGURED" : "SUPPORTED",
      consentTracking: "SUPPORTED",
      notesVi: "Tuân thủ cửa sổ 24h Meta & opt-out trước mọi tin gửi đi.",
      notesEn: "Enforces Meta 24h window and opt-out check prior to outbound sends.",
    },
    {
      channelId: "instagram_business",
      displayName: "Instagram Business",
      publishing: hasMeta ? "CONFIGURED" : "SUPPORTED",
      inboundInbox: hasMeta ? "CONFIGURED" : "SUPPORTED",
      outboundFollowup: hasMeta ? "CONFIGURED" : "SUPPORTED",
      consentTracking: "SUPPORTED",
      notesVi: "Yêu cầu tài khoản Professional liên kết Facebook Page.",
      notesEn: "Requires Professional account linked to a verified Facebook Page.",
    },
    {
      channelId: "whatsapp_business",
      displayName: "WhatsApp Business",
      publishing: "UNSUPPORTED",
      inboundInbox: hasWhatsapp ? "CONFIGURED" : "SUPPORTED",
      outboundFollowup: hasWhatsapp ? "CONFIGURED" : "SUPPORTED",
      consentTracking: "SUPPORTED",
      notesVi: "Chưa cấu hình token WhatsApp Cloud API thật.",
      notesEn: "Live WhatsApp Cloud API token not yet configured.",
    },
    {
      channelId: "zalo_oa",
      displayName: "Zalo OA",
      publishing: hasZalo ? "CONFIGURED" : "SUPPORTED",
      inboundInbox: hasZalo ? "CONFIGURED" : "SUPPORTED",
      outboundFollowup: hasZalo ? "CONFIGURED" : "SUPPORTED",
      consentTracking: "SUPPORTED",
      notesVi: "Chưa xác minh webhook Zalo OA thật trong production.",
      notesEn: "Live Zalo OA webhook verification pending production credentials.",
    },
    {
      channelId: "viber_business",
      displayName: "Viber Business",
      publishing: "UNSUPPORTED",
      inboundInbox: hasViber ? "CONFIGURED" : "SUPPORTED",
      outboundFollowup: hasViber ? "CONFIGURED" : "SUPPORTED",
      consentTracking: "SUPPORTED",
      notesVi: "Tùy chọn mở rộng khi có Viber Business token.",
      notesEn: "Optional adapter pending Viber Business credentials.",
    },
    {
      channelId: "web_chat",
      displayName: "Web Chat Widget",
      publishing: "UNSUPPORTED",
      inboundInbox: "SUPPORTED",
      outboundFollowup: "SUPPORTED",
      consentTracking: "SUPPORTED",
      notesVi: "Hỗ trợ thu thập consent opt-in rõ ràng ngay trên widget.",
      notesEn: "Supports explicit opt-in consent collection inside widget.",
    },
    {
      channelId: "email",
      displayName: "Email (Transactional & Opt-in)",
      publishing: "UNSUPPORTED",
      inboundInbox: "UNSUPPORTED",
      outboundFollowup: hasEmail ? "CONFIGURED" : "SUPPORTED",
      consentTracking: "SUPPORTED",
      notesVi: "Tách bạch email giao dịch và email marketing có unsubscribe.",
      notesEn: "Separates transactional email from opt-in marketing with unsubscribe.",
    },
  ];
}
