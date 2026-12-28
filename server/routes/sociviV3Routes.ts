/**
 * SOCIVI V3.0 Gate C API Router (`/api/socivi/v3/*`).
 * Protected with Bearer auth + RBAC + CSRF defense-in-depth + honest statuses.
 */
import express from "express";
import { createRateLimiter, resolveVerifiedWorkspace, verifyWorkspaceAccess } from "../middleware/workspaceGuard";
import type { CanonicalRole } from "../middleware/authMiddleware";
import { verifySameOriginMutation } from "../services/sociviV212Service";
import {
  AI_SALES_LOGICAL_ROLES,
  buildImmutableQuotation,
  evaluateOutboundConsentGate,
  evaluateSafeCustomerMerge,
  getOmnichannelCapabilityMatrix,
  queryBrandBrainWithTraceability,
  runV3AiSalesAgent,
  type AiExecutionPolicyMode,
  type ConsentChannel,
  type ConsentRecord,
  type CustomerIdentityRecord,
  type MessagePurpose,
  type SuppressionRecord,
} from "../services/sociviV3SalesOsService";

export const sociviV3Router = express.Router();

const V3_OPERATOR_ROLES: readonly CanonicalRole[] = [
  "super_admin",
  "organization_owner",
  "workspace_owner",
  "workspace_admin",
  "manager",
  "brand_manager",
];

sociviV3Router.use(createRateLimiter({ maxRequests: 180, windowMs: 60_000, prefix: "socivi_v3" }));
sociviV3Router.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (!verifySameOriginMutation(req)) {
    res.status(403).json({ ok: false, code: "CSRF_ORIGIN_MISMATCH", error: "Cross-origin mutation rejected." });
    return;
  }
  next();
});

function requireOperator(req: express.Request, res: express.Response): { workspaceId: string; actorEmail: string } | null {
  const access = verifyWorkspaceAccess(req, {
    requiredRoles: V3_OPERATOR_ROLES,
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

sociviV3Router.get("/capabilities", (req, res) => {
  const ws = resolveVerifiedWorkspace(req, res);
  if (!ws) return;
  res.json({
    ok: true,
    workspaceId: ws,
    version: "2.13.1",
    targetVersion: "3.0.0",
    billingEnabled: false,
    autoLivePublish: false,
    channels: getOmnichannelCapabilityMatrix(),
    aiRoles: AI_SALES_LOGICAL_ROLES,
  });
});

sociviV3Router.post("/consent/check", (req, res) => {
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
  res.json({ ok: true, result });
});

sociviV3Router.post("/customer360/merge-check", (req, res) => {
  const auth = requireOperator(req, res);
  if (!auth) return;
  const body = (req.body ?? {}) as {
    primary?: CustomerIdentityRecord;
    duplicate?: CustomerIdentityRecord;
  };
  if (!body.primary || !body.duplicate) {
    res.status(400).json({ ok: false, error: "primary and duplicate customer records are required." });
    return;
  }
  const result = evaluateSafeCustomerMerge(body.primary, body.duplicate, auth.actorEmail);
  res.status(result.allowed ? 200 : 409).json({ ok: result.allowed, ...result });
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
