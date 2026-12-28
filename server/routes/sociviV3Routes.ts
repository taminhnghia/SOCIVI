/**
 * SOCIVI V3.0 Gate C + V2.14.1 Production Hardening API Router (`/api/socivi/v3/*`).
 * Protected with Bearer auth + RBAC + CSRF defense-in-depth + server-verified persistence.
 */
import express from "express";
import { createRateLimiter, resolveVerifiedWorkspace, verifyWorkspaceAccess } from "../middleware/workspaceGuard";
import type { CanonicalRole } from "../middleware/authMiddleware";
import { verifySameOriginMutation } from "../services/sociviV212Service";
import {
  AI_SALES_LOGICAL_ROLES,
  buildImmutableQuotation,
  checkOutboundConsentFromStore,
  createServerOrderInStore,
  evaluateOutboundConsentGate,
  evaluateSafeCustomerMergeFromStore,
  getOmnichannelCapabilityMatrix,
  queryBrandBrainWithTraceability,
  recordConsentInStore,
  recordOutboundApprovalInStore,
  recordSuppressionInStore,
  runV3AiSalesAgent,
  upsertCustomerIdentityInStore,
  verifyAndProcessPayOsWebhookDurable,
  type AiExecutionPolicyMode,
  type ConsentChannel,
  type ConsentRecord,
  type MessagePurpose,
  type SuppressionRecord,
} from "../services/sociviV3SalesOsService";

export const sociviV3Router = express.Router();

const V3_ADMIN_ROLES: readonly CanonicalRole[] = [
  "super_admin",
  "organization_owner",
  "workspace_owner",
  "workspace_admin",
];

const V3_OPERATOR_ROLES: readonly CanonicalRole[] = [
  ...V3_ADMIN_ROLES,
  "manager",
  "brand_manager",
];

const VALID_CONSENT_CHANNELS = new Set<ConsentChannel>([
  "facebook_messenger",
  "instagram_business",
  "whatsapp_business",
  "zalo_oa",
  "viber_business",
  "web_chat",
  "email",
  "sms",
]);

const VALID_MESSAGE_PURPOSES = new Set<MessagePurpose>([
  "marketing",
  "sales_followup",
  "transactional",
  "support_reply",
]);

sociviV3Router.use(createRateLimiter({ maxRequests: 180, windowMs: 60_000, prefix: "socivi_v3" }));
sociviV3Router.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  // External server-to-server PayOS webhook uses official canonical HMAC-SHA256 signature verification.
  if (req.path === "/payments/payos/webhook") {
    next();
    return;
  }
  if (!verifySameOriginMutation(req)) {
    res.status(403).json({ ok: false, code: "CSRF_ORIGIN_MISMATCH", error: "Cross-origin mutation rejected." });
    return;
  }
  next();
});

function requireRole(
  req: express.Request,
  res: express.Response,
  roles: readonly CanonicalRole[],
): { workspaceId: string; actorEmail: string } | null {
  const access = verifyWorkspaceAccess(req, {
    requiredRoles: roles,
    allowPreviewWhenAuthOptional: false,
  });
  if (!access.ok) {
    res.status(access.status).json({ ok: false, code: access.code, error: access.error });
    return null;
  }
  return {
    workspaceId: access.workspaceId,
    actorEmail: access.authContext?.member.email || "unknown",
  };
}

function requireOperator(req: express.Request, res: express.Response): { workspaceId: string; actorEmail: string } | null {
  return requireRole(req, res, V3_OPERATOR_ROLES);
}

sociviV3Router.get("/capabilities", (req, res) => {
  const ws = resolveVerifiedWorkspace(req, res);
  if (!ws) return;
  res.json({
    ok: true,
    workspaceId: ws,
    version: "2.14.1",
    targetVersion: "3.0.0",
    billingEnabled: false,
    autoLivePublish: false,
    payosWebhookConfigured: Boolean(process.env.PAYOS_CHECKSUM_KEY?.trim()),
    channels: getOmnichannelCapabilityMatrix(),
    aiRoles: AI_SALES_LOGICAL_ROLES,
  });
});

// ─── Authoritative Consent Engine (reads strictly from server persistence) ───
sociviV3Router.post("/consent/check", async (req, res) => {
  const auth = requireOperator(req, res);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    customerId?: string;
    channel?: ConsentChannel;
    purpose?: MessagePurpose;
    dailyFrequencyCap?: number;
  };
  if (
    !body.customerId ||
    !body.channel ||
    !VALID_CONSENT_CHANNELS.has(body.channel) ||
    !body.purpose ||
    !VALID_MESSAGE_PURPOSES.has(body.purpose)
  ) {
    res.status(400).json({ ok: false, error: "Valid customerId, channel, and purpose are required." });
    return;
  }
  // Explicitly ignores any client-supplied consents, suppressions, sentTodayCount, or hasHumanApproval.
  const result = await checkOutboundConsentFromStore({
    workspaceId: auth.workspaceId,
    customerId: String(body.customerId),
    channel: body.channel,
    purpose: body.purpose,
    dailyFrequencyCap: typeof body.dailyFrequencyCap === "number" && body.dailyFrequencyCap > 0 ? Math.min(20, Math.floor(body.dailyFrequencyCap)) : undefined,
  });
  res.json({ ok: true, result });
});

sociviV3Router.post("/consent/record", async (req, res) => {
  const auth = requireOperator(req, res);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    customerId?: string;
    channel?: ConsentChannel;
    purpose?: MessagePurpose;
    granted?: boolean;
    policyVersion?: string;
    source?: string;
  };
  if (
    !body.customerId ||
    !body.channel ||
    !VALID_CONSENT_CHANNELS.has(body.channel) ||
    !body.purpose ||
    !VALID_MESSAGE_PURPOSES.has(body.purpose) ||
    typeof body.granted !== "boolean"
  ) {
    res.status(400).json({ ok: false, error: "customerId, valid channel/purpose, and boolean granted are required." });
    return;
  }
  const consent = await recordConsentInStore({
    workspaceId: auth.workspaceId,
    customerId: String(body.customerId),
    channel: body.channel,
    purpose: body.purpose,
    granted: body.granted,
    policyVersion: String(body.policyVersion || "v2.14.1"),
    source: `${String(body.source || "operator_recorded")}:${auth.actorEmail}`,
  });
  res.status(201).json({ ok: true, consent });
});

sociviV3Router.post("/consent/suppress", async (req, res) => {
  const auth = requireOperator(req, res);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    customerId?: string;
    channel?: ConsentChannel | "*";
    reason?: string;
  };
  if (
    !body.customerId ||
    !body.channel ||
    (body.channel !== "*" && !VALID_CONSENT_CHANNELS.has(body.channel))
  ) {
    res.status(400).json({ ok: false, error: "customerId and valid channel ('*' or channel ID) are required." });
    return;
  }
  const suppression = await recordSuppressionInStore({
    workspaceId: auth.workspaceId,
    customerId: String(body.customerId),
    channel: body.channel,
    reason: String(body.reason || "opt_out"),
  });
  res.status(201).json({ ok: true, suppression });
});

sociviV3Router.post("/consent/approve-outbound", async (req, res) => {
  const auth = requireOperator(req, res);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    customerId?: string;
    channel?: ConsentChannel;
    purpose?: MessagePurpose;
    ttlHours?: number;
  };
  if (
    !body.customerId ||
    !body.channel ||
    !VALID_CONSENT_CHANNELS.has(body.channel) ||
    !body.purpose ||
    !VALID_MESSAGE_PURPOSES.has(body.purpose)
  ) {
    res.status(400).json({ ok: false, error: "Valid customerId, channel, and purpose are required." });
    return;
  }
  const approval = await recordOutboundApprovalInStore({
    workspaceId: auth.workspaceId,
    customerId: String(body.customerId),
    channel: body.channel,
    purpose: body.purpose,
    approvedBy: auth.actorEmail,
    ttlHours: typeof body.ttlHours === "number" ? body.ttlHours : 24,
  });
  res.status(201).json({ ok: true, approval });
});

// Explicit non-authoritative simulation endpoint (clearly labeled dryRun: true, authoritative: false)
sociviV3Router.post("/consent/simulate-dry-run", (req, res) => {
  const auth = requireOperator(req, res);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    customerId?: string;
    channel?: ConsentChannel;
    purpose?: MessagePurpose;
    consents?: ConsentRecord[];
    suppressions?: SuppressionRecord[];
    localHourGmt7?: number;
    sentTodayCount?: number;
    dailyFrequencyCap?: number;
    hasHumanApproval?: boolean;
  };
  if (!body.customerId || !body.channel || !body.purpose) {
    res.status(400).json({ ok: false, error: "customerId, channel, and purpose are required." });
    return;
  }
  const result = evaluateOutboundConsentGate({
    workspaceId: auth.workspaceId,
    customerId: String(body.customerId),
    channel: body.channel,
    purpose: body.purpose,
    consents: Array.isArray(body.consents) ? body.consents : [],
    suppressions: Array.isArray(body.suppressions) ? body.suppressions : [],
    localHourGmt7: typeof body.localHourGmt7 === "number" ? body.localHourGmt7 : undefined,
    sentTodayCount: typeof body.sentTodayCount === "number" ? body.sentTodayCount : undefined,
    dailyFrequencyCap: typeof body.dailyFrequencyCap === "number" ? body.dailyFrequencyCap : undefined,
    hasHumanApproval: body.hasHumanApproval,
  });
  res.json({ ok: true, dryRun: true, authoritative: false, result });
});

// ─── Authoritative Customer 360 Identity & Safe Merge ────────────────────────
sociviV3Router.post("/customer360/identities", async (req, res) => {
  const auth = requireRole(req, res, V3_ADMIN_ROLES);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    customerId?: string;
    displayName?: string;
    phone?: string | null;
    email?: string | null;
    verifiedPhone?: boolean;
    verifiedEmail?: boolean;
    tags?: string[];
  };
  if (!body.customerId || !body.displayName) {
    res.status(400).json({ ok: false, error: "customerId and displayName are required." });
    return;
  }
  const identity = await upsertCustomerIdentityInStore({
    workspaceId: auth.workspaceId,
    customerId: String(body.customerId),
    displayName: String(body.displayName),
    phone: body.phone,
    email: body.email,
    verifiedPhone: body.verifiedPhone === true,
    verifiedEmail: body.verifiedEmail === true,
    tags: Array.isArray(body.tags) ? body.tags : undefined,
  });
  res.status(201).json({ ok: true, identity });
});

sociviV3Router.post("/customer360/merge-check", async (req, res) => {
  const auth = requireOperator(req, res);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    primaryCustomerId?: string;
    duplicateCustomerId?: string;
  };
  if (!body.primaryCustomerId || !body.duplicateCustomerId) {
    res.status(400).json({
      ok: false,
      code: "MISSING_CUSTOMER_IDS",
      error: "primaryCustomerId and duplicateCustomerId are required. Client-supplied identity records or verified flags are rejected.",
    });
    return;
  }
  const result = await evaluateSafeCustomerMergeFromStore({
    workspaceId: auth.workspaceId,
    primaryCustomerId: String(body.primaryCustomerId),
    duplicateCustomerId: String(body.duplicateCustomerId),
    actorEmail: auth.actorEmail,
  });
  const status = result.allowed
    ? 200
    : result.code === "CUSTOMER_NOT_FOUND"
      ? 404
      : result.code === "CROSS_WORKSPACE_DENIED"
        ? 403
        : 409;
  res.status(status).json({ ok: result.allowed, ...result });
});

sociviV3Router.post("/brand-brain/query", (req, res) => {
  const auth = requireOperator(req, res);
  if (!auth) return;
  const body = (req.body ?? {}) as { query?: string; staleAfterDays?: number };
  if (!body.query || !body.query.trim()) {
    res.status(400).json({ ok: false, error: "query is required." });
    return;
  }
  const result = queryBrandBrainWithTraceability({
    workspaceId: auth.workspaceId,
    query: body.query,
    staleAfterDays: typeof body.staleAfterDays === "number" ? body.staleAfterDays : 30,
  });
  res.json({ ok: true, ...result });
});

sociviV3Router.post("/ai-sales/suggest", (req, res) => {
  const auth = requireOperator(req, res);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    messageText?: string;
    executionMode?: AiExecutionPolicyMode;
    requestedAction?: string;
  };
  if (!body.messageText || !body.messageText.trim()) {
    res.status(400).json({ ok: false, error: "messageText is required." });
    return;
  }
  const result = runV3AiSalesAgent({
    workspaceId: auth.workspaceId,
    messageText: body.messageText,
    executionMode: body.executionMode ?? "SUGGEST_ONLY",
    requestedAction: body.requestedAction,
  });
  res.json({ ok: true, ...result });
});

sociviV3Router.post("/quotations/draft", (req, res) => {
  const auth = requireOperator(req, res);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    customerId?: string;
    quantityKg?: number;
    vatRatePct?: number | null;
    vatConfirmed?: boolean;
    shippingFeeVnd?: number | null;
    shippingConfirmed?: boolean;
    commercialTermsConfirmed?: boolean;
  };
  if (!body.customerId || typeof body.quantityKg !== "number" || body.quantityKg <= 0) {
    res.status(400).json({ ok: false, error: "customerId and positive quantityKg are required." });
    return;
  }
  const quote = buildImmutableQuotation({
    workspaceId: auth.workspaceId,
    customerId: String(body.customerId),
    quantityKg: body.quantityKg,
    vatRatePct: body.vatRatePct,
    vatConfirmed: body.vatConfirmed,
    shippingFeeVnd: body.shippingFeeVnd,
    shippingConfirmed: body.shippingConfirmed,
    commercialTermsConfirmed: body.commercialTermsConfirmed,
  });
  res.status(201).json({ ok: true, quote });
});

// ─── Official PayOS Server-Authoritative Orders & Webhook Verification ───────
sociviV3Router.post("/payments/orders", async (req, res) => {
  const auth = requireOperator(req, res);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    orderCode?: number;
    customerId?: string;
    amountVnd?: number;
  };
  if (
    !body.customerId ||
    typeof body.orderCode !== "number" ||
    !Number.isSafeInteger(body.orderCode) ||
    body.orderCode <= 0 ||
    typeof body.amountVnd !== "number" ||
    body.amountVnd <= 0
  ) {
    res.status(400).json({ ok: false, error: "Positive safe-integer orderCode, customerId, and positive amountVnd are required." });
    return;
  }
  const order = await createServerOrderInStore({
    workspaceId: auth.workspaceId,
    orderCode: body.orderCode,
    customerId: String(body.customerId),
    amountVnd: body.amountVnd,
  });
  res.status(201).json({ ok: true, order });
});

sociviV3Router.post("/payments/payos/webhook", async (req, res) => {
  if (!process.env.PAYOS_CHECKSUM_KEY?.trim()) {
    res.status(503).json({
      ok: false,
      paidVerified: false,
      code: "CONFIGURATION_REQUIRED",
      error: "PAYOS_CHECKSUM_KEY is not configured.",
    });
    return;
  }
  const workspaceId = String(req.query.workspaceId || req.headers["x-workspace-id"] || "").trim();
  if (!workspaceId || !/^[a-zA-Z0-9._:@-]{1,120}$/.test(workspaceId)) {
    res.status(400).json({ ok: false, paidVerified: false, code: "INVALID_WORKSPACE", error: "Valid workspaceId query parameter is required." });
    return;
  }
  const result = await verifyAndProcessPayOsWebhookDurable({
    workspaceId,
    payload: req.body,
  });
  const status = result.paidVerified
    ? 200
    : result.code === "CONFIGURATION_REQUIRED"
      ? 503
      : result.code === "INVALID_SIGNATURE"
        ? 401
        : result.code === "ORDER_NOT_FOUND"
          ? 404
          : result.code === "REPLAY_DETECTED" || result.code === "ORDER_ALREADY_PAID"
            ? 409
            : 400;
  res.status(status).json({ ok: result.paidVerified, ...result });
});
