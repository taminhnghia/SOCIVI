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
import {
  defaultV29Store,
  type V29DurableEnterpriseStore,
  type V29StoredRecord,
} from "../persistence/v29DurableStore";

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

// ─── 1B. Server-Side Durable Consent & Suppression Persistence (V2.14.1) ─────
interface StoredConsentDoc extends V29StoredRecord {
  recordKind: "v3_consent";
  consent: ConsentRecord;
}

interface StoredSuppressionDoc extends V29StoredRecord {
  recordKind: "v3_suppression";
  suppression: SuppressionRecord;
}

interface StoredOutboundApprovalDoc extends V29StoredRecord {
  recordKind: "v3_outbound_approval";
  customerId: string;
  channel: ConsentChannel;
  purpose: MessagePurpose;
  approved: boolean;
  approvedBy: string;
  approvedAt: string;
  expiresAt: string;
}

interface StoredOutboundDailyCountDoc extends V29StoredRecord {
  recordKind: "v3_outbound_daily_count";
  customerId: string;
  channel: ConsentChannel;
  dayKeyGmt7: string;
  count: number;
}

function hashIdPart(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 20);
}

export function getGmt7DayAndHour(date: Date = new Date()): { dayKey: string; hour: number } {
  const gmt7Ms = date.getTime() + 7 * 3_600_000;
  const shifted = new Date(gmt7Ms);
  const dayKey = shifted.toISOString().slice(0, 10);
  const hour = shifted.getUTCHours();
  return { dayKey, hour };
}

export async function recordConsentInStore(
  input: {
    workspaceId: string;
    customerId: string;
    channel: ConsentChannel;
    purpose: MessagePurpose;
    granted: boolean;
    policyVersion: string;
    source: string;
    revokedAt?: string | null;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<ConsentRecord> {
  const nowIso = new Date().toISOString();
  const id = `consent_${hashIdPart(`${input.workspaceId}:${input.customerId}:${input.channel}:${input.purpose}:${nowIso}:${crypto.randomBytes(4).toString("hex")}`)}`;
  const consent: ConsentRecord = {
    id,
    workspaceId: input.workspaceId,
    customerId: String(input.customerId).trim(),
    channel: input.channel,
    purpose: input.purpose,
    granted: input.granted === true,
    policyVersion: String(input.policyVersion || "v1").trim(),
    source: String(input.source || "server_verified").trim(),
    recordedAt: nowIso,
    revokedAt: input.revokedAt ?? (input.granted === true ? null : nowIso),
  };
  await store.put<StoredConsentDoc>(input.workspaceId, "auditEvents", {
    id,
    workspaceId: input.workspaceId,
    recordKind: "v3_consent",
    consent,
  });
  return consent;
}

export async function recordSuppressionInStore(
  input: {
    workspaceId: string;
    customerId: string;
    channel: ConsentChannel | "*";
    reason: string;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<SuppressionRecord> {
  const nowIso = new Date().toISOString();
  const customerId = String(input.customerId).trim();
  const id = `supp_${hashIdPart(`${input.workspaceId}:${customerId}:${input.channel}`)}`;
  const suppression: SuppressionRecord = {
    workspaceId: input.workspaceId,
    customerId,
    channel: input.channel,
    reason: String(input.reason || "opt_out").trim(),
    suppressedAt: nowIso,
  };
  await store.put<StoredSuppressionDoc>(input.workspaceId, "auditEvents", {
    id,
    workspaceId: input.workspaceId,
    recordKind: "v3_suppression",
    suppression,
  });
  return suppression;
}

export async function recordOutboundApprovalInStore(
  input: {
    workspaceId: string;
    customerId: string;
    channel: ConsentChannel;
    purpose: MessagePurpose;
    approvedBy: string;
    ttlHours?: number;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<StoredOutboundApprovalDoc> {
  const now = new Date();
  const ttlMs = Math.max(1, Math.min(72, input.ttlHours ?? 24)) * 3_600_000;
  const customerId = String(input.customerId).trim();
  const id = `appr_${hashIdPart(`${input.workspaceId}:${customerId}:${input.channel}:${input.purpose}`)}`;
  return store.put<StoredOutboundApprovalDoc>(input.workspaceId, "auditEvents", {
    id,
    workspaceId: input.workspaceId,
    recordKind: "v3_outbound_approval",
    customerId,
    channel: input.channel,
    purpose: input.purpose,
    approved: true,
    approvedBy: String(input.approvedBy || "unknown").trim(),
    approvedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ttlMs).toISOString(),
  });
}

export async function recordOutboundSendInStore(
  input: {
    workspaceId: string;
    customerId: string;
    channel: ConsentChannel;
    now?: Date;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<{ dayKeyGmt7: string; count: number }> {
  const { dayKey } = getGmt7DayAndHour(input.now ?? new Date());
  const customerId = String(input.customerId).trim();
  const id = `outbound_cnt_${hashIdPart(`${input.workspaceId}:${customerId}:${input.channel}:${dayKey}`)}`;
  return store.transact<{ dayKeyGmt7: string; count: number }>(
    input.workspaceId,
    "idempotencyRecords",
    async (tx) => {
      const existing = await tx.get<StoredOutboundDailyCountDoc>(id);
      const nextCount = (existing?.count ?? 0) + 1;
      const nextDoc: StoredOutboundDailyCountDoc = {
        id,
        workspaceId: input.workspaceId,
        version: (existing?.version ?? 0) + 1,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        recordKind: "v3_outbound_daily_count",
        customerId,
        channel: input.channel,
        dayKeyGmt7: dayKey,
        count: nextCount,
      };
      tx.set(nextDoc);
      return { dayKeyGmt7: dayKey, count: nextCount };
    },
  );
}

/**
 * Authoritative V2.14.1 Consent Check:
 * Reads consent, opt-out suppression, frequency cap, and human approval STRICTLY from
 * server-side durable persistence. Never trusts client-supplied flags.
 */
export async function checkOutboundConsentFromStore(
  input: {
    workspaceId: string;
    customerId: string;
    channel: ConsentChannel;
    purpose: MessagePurpose;
    dailyFrequencyCap?: number;
    quietHours?: { startHour: number; endHour: number };
    now?: Date;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<
  OutboundDispatchCheckResult & {
    authoritative: true;
    dryRun: false;
    source: "server_persistence";
    sentTodayCount: number;
    hasHumanApproval: boolean;
    localHourGmt7: number;
  }
> {
  const now = input.now ?? new Date();
  const { dayKey, hour } = getGmt7DayAndHour(now);
  const customerId = String(input.customerId).trim();

  const docs = await store.list<V29StoredRecord>(input.workspaceId, "auditEvents", {
    limit: 1000,
    filter: (d) =>
      d.recordKind === "v3_consent" ||
      d.recordKind === "v3_suppression" ||
      d.recordKind === "v3_outbound_approval",
  });

  const consents: ConsentRecord[] = [];
  const suppressions: SuppressionRecord[] = [];
  let hasHumanApproval = false;

  for (const doc of docs) {
    if (doc.recordKind === "v3_consent" && doc.consent) {
      consents.push(doc.consent as ConsentRecord);
    } else if (doc.recordKind === "v3_suppression" && doc.suppression) {
      suppressions.push(doc.suppression as SuppressionRecord);
    } else if (doc.recordKind === "v3_outbound_approval") {
      const a = doc as StoredOutboundApprovalDoc;
      if (
        a.customerId === customerId &&
        a.channel === input.channel &&
        a.purpose === input.purpose &&
        a.approved === true &&
        Date.parse(a.expiresAt) > now.getTime()
      ) {
        hasHumanApproval = true;
      }
    }
  }

  const countDocId = `outbound_cnt_${hashIdPart(`${input.workspaceId}:${customerId}:${input.channel}:${dayKey}`)}`;
  const countDoc = await store.get<StoredOutboundDailyCountDoc>(
    input.workspaceId,
    "idempotencyRecords",
    countDocId,
  );
  const sentTodayCount = countDoc?.count ?? 0;

  const gate = evaluateOutboundConsentGate({
    workspaceId: input.workspaceId,
    customerId,
    channel: input.channel,
    purpose: input.purpose,
    consents,
    suppressions,
    localHourGmt7: hour,
    quietHours: input.quietHours,
    sentTodayCount,
    dailyFrequencyCap: input.dailyFrequencyCap,
    hasHumanApproval,
  });

  return {
    ...gate,
    authoritative: true,
    dryRun: false,
    source: "server_persistence",
    sentTodayCount,
    hasHumanApproval,
    localHourGmt7: hour,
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

// ─── 2B. Server-Side Durable Customer 360 Identity & Safe Merge (V2.14.1) ────
interface StoredCustomerIdentityDoc extends V29StoredRecord {
  recordKind: "v3_customer_identity";
  identity: CustomerIdentityRecord;
}

function customerIdentityDocId(customerId: string): string {
  return `cust360_${hashIdPart(String(customerId).trim())}`;
}

export async function upsertCustomerIdentityInStore(
  input: {
    workspaceId: string;
    customerId: string;
    displayName: string;
    phone?: string | null;
    email?: string | null;
    verifiedPhone?: boolean;
    verifiedEmail?: boolean;
    tags?: string[];
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<CustomerIdentityRecord> {
  const customerId = String(input.customerId).trim();
  const identity: CustomerIdentityRecord = {
    customerId,
    workspaceId: input.workspaceId,
    displayName: String(input.displayName || "").trim(),
    phone: normalizeVnPhone(input.phone),
    email: normalizeEmail(input.email),
    verifiedPhone: input.verifiedPhone === true,
    verifiedEmail: input.verifiedEmail === true,
    tags: Array.isArray(input.tags) ? input.tags.map((t) => String(t).trim()).filter(Boolean) : [],
    updatedAt: new Date().toISOString(),
  };
  await store.put<StoredCustomerIdentityDoc>(input.workspaceId, "inboxThreads", {
    id: customerIdentityDocId(customerId),
    workspaceId: input.workspaceId,
    recordKind: "v3_customer_identity",
    identity,
  });
  return identity;
}

/**
 * Authoritative V2.14.1 Customer 360 Merge-Check:
 * Reads BOTH customer identities strictly from server-side verified persistence inside
 * the authenticated workspace. NEVER trusts client-supplied phone/email/verified flags.
 */
export async function evaluateSafeCustomerMergeFromStore(
  input: {
    workspaceId: string;
    primaryCustomerId: string;
    duplicateCustomerId: string;
    actorEmail: string;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<
  | {
      allowed: true;
      source: "server_persistence";
      matchedBy: "verified_phone" | "verified_email";
      survivor: CustomerIdentityRecord;
      audit: CustomerMergeAuditEntry;
    }
  | {
      allowed: false;
      source: "server_persistence";
      code: "CUSTOMER_NOT_FOUND" | "CROSS_WORKSPACE_DENIED" | "SAME_RECORD" | "NO_VERIFIED_IDENTIFIER";
      reason: string;
    }
> {
  const pId = String(input.primaryCustomerId || "").trim();
  const dId = String(input.duplicateCustomerId || "").trim();
  if (!pId || !dId) {
    return {
      allowed: false,
      source: "server_persistence",
      code: "CUSTOMER_NOT_FOUND",
      reason: "Both primaryCustomerId and duplicateCustomerId are required.",
    };
  }
  if (pId === dId) {
    return {
      allowed: false,
      source: "server_persistence",
      code: "SAME_RECORD",
      reason: "Cannot merge a customer record into itself.",
    };
  }

  const [primaryDoc, duplicateDoc] = await Promise.all([
    store.get<StoredCustomerIdentityDoc>(input.workspaceId, "inboxThreads", customerIdentityDocId(pId)),
    store.get<StoredCustomerIdentityDoc>(input.workspaceId, "inboxThreads", customerIdentityDocId(dId)),
  ]);

  if (!primaryDoc?.identity || !duplicateDoc?.identity) {
    return {
      allowed: false,
      source: "server_persistence",
      code: "CUSTOMER_NOT_FOUND",
      reason: "One or both customer IDs were not found in the authenticated workspace.",
    };
  }

  if (
    primaryDoc.identity.workspaceId !== input.workspaceId ||
    duplicateDoc.identity.workspaceId !== input.workspaceId
  ) {
    return {
      allowed: false,
      source: "server_persistence",
      code: "CROSS_WORKSPACE_DENIED",
      reason: "Cannot merge customer records belonging to another workspace.",
    };
  }

  const result = evaluateSafeCustomerMerge(
    {
      ...primaryDoc.identity,
      // Explicitly treat missing/false verification flags as UNVERIFIED (fail-closed)
      verifiedPhone: primaryDoc.identity.verifiedPhone === true,
      verifiedEmail: primaryDoc.identity.verifiedEmail === true,
    },
    {
      ...duplicateDoc.identity,
      verifiedPhone: duplicateDoc.identity.verifiedPhone === true,
      verifiedEmail: duplicateDoc.identity.verifiedEmail === true,
    },
    input.actorEmail,
  );
  if (!result.allowed) {
    return { ...result, source: "server_persistence" };
  }
  return { ...result, source: "server_persistence" };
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

// ─── 5B. Official PayOS Webhook Contract & Durable Atomic Replay (V2.14.1) ──
export interface PayOsWebhookData {
  orderCode: number;
  amount: number;
  description: string;
  accountNumber?: string;
  reference: string;
  transactionDateTime: string;
  currency: string;
  paymentLinkId?: string;
  code?: string;
  desc?: string;
  [key: string]: unknown;
}

export interface PayOsWebhookPayload {
  code: string;
  desc: string;
  success: boolean;
  data: PayOsWebhookData;
  signature: string;
}

export interface ServerOrderRecord extends V29StoredRecord {
  recordKind: "v3_payment_order";
  orderCode: number;
  customerId: string;
  amountVnd: number;
  currency: "VND";
  status: "pending" | "paid" | "cancelled";
  paidTransactionId: string | null;
  paidAt: string | null;
}

interface PayOsReplayMarkerRecord extends V29StoredRecord {
  recordKind: "v3_payos_replay_marker";
  orderCode: number;
  reference: string;
  amountVnd: number;
  currency: string;
  transactionDateTime: string;
  verifiedAt: string;
}

function stableSortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableSortValue);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = stableSortValue((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

/**
 * Official PayOS canonical string builder:
 * Sort `data` keys alphabetically, format `key=value` (null/undefined -> ""),
 * JSON-stringify arrays/objects with sorted keys, and join with `&`.
 */
export function buildPayOsCanonicalDataString(data: Record<string, unknown>): string {
  return Object.keys(data)
    .sort()
    .map((key) => {
      const raw = data[key];
      let val: string;
      if (raw === null || raw === undefined || raw === "undefined" || raw === "null") {
        val = "";
      } else if (Array.isArray(raw) || typeof raw === "object") {
        val = JSON.stringify(stableSortValue(raw));
      } else {
        val = String(raw);
      }
      return `${key}=${val}`;
    })
    .join("&");
}

export function computePayOsSignatureHex(data: Record<string, unknown>, checksumKey: string): string {
  const canonical = buildPayOsCanonicalDataString(data);
  return crypto.createHmac("sha256", checksumKey).update(canonical).digest("hex");
}

export async function createServerOrderInStore(
  input: {
    workspaceId: string;
    orderCode: number;
    customerId: string;
    amountVnd: number;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<ServerOrderRecord> {
  const orderCode = Math.trunc(Number(input.orderCode));
  const amountVnd = Math.round(Number(input.amountVnd));
  if (!Number.isSafeInteger(orderCode) || orderCode <= 0) {
    throw new Error("orderCode must be a positive safe integer.");
  }
  if (!Number.isFinite(amountVnd) || amountVnd <= 0) {
    throw new Error("amountVnd must be a positive amount in VND.");
  }
  const id = `order_${orderCode}`;
  return store.put<ServerOrderRecord>(input.workspaceId, "idempotencyRecords", {
    id,
    workspaceId: input.workspaceId,
    recordKind: "v3_payment_order",
    orderCode,
    customerId: String(input.customerId || "").trim(),
    amountVnd,
    currency: "VND",
    status: "pending",
    paidTransactionId: null,
    paidAt: null,
  });
}

export async function verifyAndProcessPayOsWebhookDurable(
  input: {
    workspaceId: string;
    payload: unknown;
    checksumKey?: string;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<
  | {
      paidVerified: true;
      code: "PAYMENT_VERIFIED";
      orderCode: number;
      transactionId: string;
      amountVnd: number;
      currency: "VND";
      reason: string;
    }
  | {
      paidVerified: false;
      code:
        | "CONFIGURATION_REQUIRED"
        | "INVALID_PAYLOAD"
        | "PAYMENT_NOT_SUCCESSFUL"
        | "INVALID_SIGNATURE"
        | "ORDER_NOT_FOUND"
        | "ORDER_ALREADY_PAID"
        | "AMOUNT_MISMATCH"
        | "CURRENCY_MISMATCH"
        | "REPLAY_DETECTED";
      reason: string;
    }
> {
  const secret = (input.checksumKey ?? process.env.PAYOS_CHECKSUM_KEY ?? "").trim();
  if (!secret) {
    return {
      paidVerified: false,
      code: "CONFIGURATION_REQUIRED",
      reason: "PAYOS_CHECKSUM_KEY is not configured on the server.",
    };
  }

  const p = input.payload as Partial<PayOsWebhookPayload> | null;
  if (!p || typeof p !== "object" || !p.data || typeof p.data !== "object" || typeof p.signature !== "string") {
    return {
      paidVerified: false,
      code: "INVALID_PAYLOAD",
      reason: "Payload must follow official PayOS webhook contract ({ code, desc, success, data, signature }).",
    };
  }

  // Verify official canonical HMAC-SHA256 signature FIRST
  const providedSig = p.signature.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(providedSig)) {
    return {
      paidVerified: false,
      code: "INVALID_SIGNATURE",
      reason: "Malformed PayOS HMAC-SHA256 signature.",
    };
  }
  const computedSig = computePayOsSignatureHex(p.data as Record<string, unknown>, secret);
  const sigBuf = Buffer.from(providedSig, "hex");
  const expBuf = Buffer.from(computedSig, "hex");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return {
      paidVerified: false,
      code: "INVALID_SIGNATURE",
      reason: "PayOS canonical data signature mismatch.",
    };
  }

  // Check official provider success status
  if (p.success !== true || String(p.code) !== "00" || (p.data.code !== undefined && String(p.data.code) !== "00")) {
    return {
      paidVerified: false,
      code: "PAYMENT_NOT_SUCCESSFUL",
      reason: `PayOS payload did not report success (code=${String(p.code)}, success=${String(p.success)}, data.code=${String(p.data.code ?? "")}).`,
    };
  }

  const orderCode = Number(p.data.orderCode);
  const reference = String(p.data.reference ?? "").trim();
  const amount = Number(p.data.amount);
  const currency = String(p.data.currency ?? "").trim().toUpperCase();
  const txDateTime = String(p.data.transactionDateTime ?? "").trim();

  if (!Number.isSafeInteger(orderCode) || orderCode <= 0 || !reference || !Number.isFinite(amount) || amount <= 0 || !txDateTime) {
    return {
      paidVerified: false,
      code: "INVALID_PAYLOAD",
      reason: "Verified PayOS data is missing valid orderCode, reference (transaction ID), amount, or transactionDateTime.",
    };
  }

  if (currency !== "VND") {
    return {
      paidVerified: false,
      code: "CURRENCY_MISMATCH",
      reason: `Expected currency VND, received ${currency || "empty"}.`,
    };
  }

  const orderDocId = `order_${orderCode}`;
  const replayDocId = `payos_tx_${orderCode}_${hashIdPart(reference)}`;

  // Atomic replay protection + order settlement against server-persisted order record
  return store.transact(input.workspaceId, "idempotencyRecords", async (tx) => {
    const existingReplay = await tx.get<PayOsReplayMarkerRecord>(replayDocId);
    if (existingReplay) {
      return {
        paidVerified: false as const,
        code: "REPLAY_DETECTED" as const,
        reason: `PayOS transaction reference ${reference} for order ${orderCode} was already processed.`,
      };
    }

    const order = await tx.get<ServerOrderRecord>(orderDocId);
    if (!order || order.recordKind !== "v3_payment_order") {
      return {
        paidVerified: false as const,
        code: "ORDER_NOT_FOUND" as const,
        reason: `Order ${orderCode} was not found in server persistence for this workspace.`,
      };
    }

    if (order.status === "paid") {
      return {
        paidVerified: false as const,
        code: "ORDER_ALREADY_PAID" as const,
        reason: `Order ${orderCode} is already settled (tx=${order.paidTransactionId ?? "unknown"}).`,
      };
    }

    if (order.currency !== currency) {
      return {
        paidVerified: false as const,
        code: "CURRENCY_MISMATCH" as const,
        reason: `Order ${orderCode} expects ${order.currency}, received ${currency}.`,
      };
    }

    if (Math.round(amount) !== Math.round(order.amountVnd)) {
      return {
        paidVerified: false as const,
        code: "AMOUNT_MISMATCH" as const,
        reason: `Order ${orderCode} expects ${order.amountVnd} VND, received ${Math.round(amount)} VND.`,
      };
    }

    const nowIso = new Date().toISOString();
    const replayDoc: PayOsReplayMarkerRecord = {
      id: replayDocId,
      workspaceId: input.workspaceId,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      recordKind: "v3_payos_replay_marker",
      orderCode,
      reference,
      amountVnd: Math.round(amount),
      currency,
      transactionDateTime: txDateTime,
      verifiedAt: nowIso,
    };
    const paidOrder: ServerOrderRecord = {
      ...order,
      version: (order.version ?? 1) + 1,
      updatedAt: nowIso,
      status: "paid",
      paidTransactionId: reference,
      paidAt: nowIso,
    };
    tx.set(replayDoc);
    tx.set(paidOrder);

    return {
      paidVerified: true as const,
      code: "PAYMENT_VERIFIED" as const,
      orderCode,
      transactionId: reference,
      amountVnd: Math.round(amount),
      currency: "VND" as const,
      reason: `Order ${orderCode} verified and settled atomically (tx=${reference}, ${Math.round(amount)} VND).`,
    };
  });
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
