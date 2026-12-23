/**
 * SOCIVI V2.2.0-rc.1 — MP18 Social Commerce & Attribution Service
 * Provides UTM link builder, SLA evaluation, opt-out guard, and honest attribution
 * metrics (never fabricates reach, clicks, revenue, or conversions).
 */

export interface UtmBuildInput {
  baseUrl: string;
  source: string;
  medium?: string;
  campaign: string;
  content?: string;
  term?: string;
}

export function buildUtmUrl(input: UtmBuildInput): { ok: true; url: string } | { ok: false; error: string } {
  try {
    const parsed = new URL(input.baseUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false, error: "Only http(s) URLs are supported for UTM tracking." };
    }
    const clean = (v: string) =>
      v.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "");
    parsed.searchParams.set("utm_source", clean(input.source) || "socivi");
    parsed.searchParams.set("utm_medium", clean(input.medium || "social"));
    parsed.searchParams.set("utm_campaign", clean(input.campaign) || "campaign");
    if (input.content?.trim()) parsed.searchParams.set("utm_content", clean(input.content));
    if (input.term?.trim()) parsed.searchParams.set("utm_term", clean(input.term));
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, error: "Invalid baseUrl supplied." };
  }
}

export interface LeadSlaStatus {
  leadId: string;
  createdAt: string;
  firstResponseAt: string | null;
  targetMinutes: number;
  elapsedMinutes: number;
  breached: boolean;
  status: "responded_on_time" | "responded_late" | "awaiting_response" | "overdue";
}

export function evaluateLeadSla(input: {
  leadId: string;
  createdAt: string;
  firstResponseAt?: string | null;
  targetMinutes?: number;
  nowMs?: number;
}): LeadSlaStatus {
  const createdMs = Date.parse(input.createdAt);
  const nowMs = input.nowMs ?? Date.now();
  const target = Math.max(1, input.targetMinutes ?? 30);
  const responseMs = input.firstResponseAt ? Date.parse(input.firstResponseAt) : NaN;
  const endMs = Number.isFinite(responseMs) ? responseMs : nowMs;
  const elapsedMinutes = Math.max(0, Math.round(((endMs - createdMs) / 60_000) * 10) / 10);
  const breached = elapsedMinutes > target;
  const status: LeadSlaStatus["status"] = Number.isFinite(responseMs)
    ? breached
      ? "responded_late"
      : "responded_on_time"
    : breached
      ? "overdue"
      : "awaiting_response";
  return {
    leadId: input.leadId,
    createdAt: input.createdAt,
    firstResponseAt: input.firstResponseAt ?? null,
    targetMinutes: target,
    elapsedMinutes,
    breached,
    status,
  };
}

export function canSendOutboundMessage(contact: {
  optedOut?: boolean;
  channelConsent?: boolean;
  hasHumanApproval?: boolean;
}): { allowed: boolean; reason: string | null } {
  if (contact.optedOut) {
    return { allowed: false, reason: "Contact has opted out — outbound messaging is strictly blocked." };
  }
  if (contact.channelConsent === false) {
    return { allowed: false, reason: "No explicit channel consent recorded for this contact." };
  }
  if (contact.hasHumanApproval === false) {
    return { allowed: false, reason: "Human approval is required before sending outbound sales messages." };
  }
  return { allowed: true, reason: null };
}

export interface AttributionSummary {
  dataStatus: "connected_analytics" | "unavailable_no_provider_metrics";
  postsTracked: number;
  reach: number | null;
  clicks: number | null;
  leads: number | null;
  orders: number | null;
  revenue: number | null;
  disclosure: string;
}

export function summarizeAttributionHonest(input: {
  postsTracked: number;
  measuredReach?: Array<number | null | undefined>;
  measuredClicks?: Array<number | null | undefined>;
  leadsCount?: number | null;
  ordersCount?: number | null;
  revenueTotal?: number | null;
}): AttributionSummary {
  const sumOrNull = (arr?: Array<number | null | undefined>) => {
    if (!arr) return null;
    const nums = arr.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    return nums.length > 0 ? nums.reduce((a, b) => a + b, 0) : null;
  };
  const reach = sumOrNull(input.measuredReach);
  const clicks = sumOrNull(input.measuredClicks);
  const hasAnyReal =
    reach !== null ||
    clicks !== null ||
    (typeof input.leadsCount === "number" && input.leadsCount > 0) ||
    (typeof input.ordersCount === "number" && input.ordersCount > 0);
  return {
    dataStatus: hasAnyReal ? "connected_analytics" : "unavailable_no_provider_metrics",
    postsTracked: input.postsTracked,
    reach,
    clicks,
    leads: typeof input.leadsCount === "number" ? input.leadsCount : null,
    orders: typeof input.ordersCount === "number" ? input.ordersCount : null,
    revenue: typeof input.revenueTotal === "number" ? input.revenueTotal : null,
    disclosure: hasAnyReal
      ? "Metrics shown strictly reflect recorded values; null indicates unmeasured fields."
      : "N/A — Connect official social/commerce analytics providers to populate real metrics. No simulated values are generated.",
  };
}
