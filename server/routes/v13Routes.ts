/**
 * SocialFlow V1.3 Express API Router (/api/v13/*).
 * Keeps server.ts lean while exposing workspace-scoped V1.3 endpoints:
 * - Social Connect Hub (/social/*)
 * - Unified Social Inbox (/inbox/*)
 * - Business Knowledge Base (/kb/*)
 * - AI Sales Assistant (/ai-sales/*)
 * - Daily Business Briefing (/briefing/daily)
 */
import express from "express";
import { resolveVerifiedWorkspace } from "../middleware/workspaceGuard";
import { defaultSocialHubService } from "../integrations/social/socialService";
import type { SocialProviderId } from "../integrations/social/types";
import { defaultInboxService, type ConversationStatus } from "../services/inboxService";
import { defaultKnowledgeBaseService, type KbCategory } from "../services/knowledgeBaseService";
import {
  defaultAiSalesAssistant,
  type AiResponseMode,
  type SalesIntent,
} from "../services/aiSalesAssistantService";
import { buildDailyBusinessBriefing } from "../services/briefingService";

export const v13Router = express.Router();

function requireWs(req: express.Request, res: express.Response): string | null {
  return resolveVerifiedWorkspace(req, res);
}

// ─── Social Connect Hub ─────────────────────────────────────────────────────
v13Router.get("/social/providers", (_req, res) => {
  res.json({
    version: "1.3.0-rc.1",
    providers: defaultSocialHubService.getProviderCatalog(),
  });
});

v13Router.get("/social/accounts", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  res.json({ workspaceId, accounts: defaultSocialHubService.listAccounts(workspaceId) });
});

v13Router.post("/social/accounts/connect", async (req, res) => {
  try {
    const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
    const body = req.body as {
      provider?: SocialProviderId;
      displayName?: string;
      externalAccountId?: string;
      accountType?: "page" | "professional" | "oa" | "channel" | "creator" | "organization";
      grantedScopes?: string[];
      accessToken?: string;
      tokenExpiresAt?: string | null;
    };
    if (!body.provider || !body.displayName || !body.externalAccountId) {
      res.status(400).json({ error: "Thiếu provider, displayName hoặc externalAccountId." });
      return;
    }
    const account = await defaultSocialHubService.connectAccount({
      workspaceId,
      provider: body.provider,
      displayName: body.displayName,
      externalAccountId: body.externalAccountId,
      accountType: body.accountType,
      grantedScopes: body.grantedScopes,
      accessToken: body.accessToken,
      tokenExpiresAt: body.tokenExpiresAt,
    });
    res.status(201).json({ account });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Connect failed" });
  }
});

v13Router.post("/social/accounts/:id/test", async (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  const account = await defaultSocialHubService.testConnection(workspaceId, req.params.id);
  if (!account) {
    res.status(404).json({ error: "Không tìm thấy tài khoản trong workspace." });
    return;
  }
  res.json({ account });
});

v13Router.post("/social/accounts/:id/disconnect", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  const account = defaultSocialHubService.disconnectAccount(workspaceId, req.params.id);
  if (!account) {
    res.status(404).json({ error: "Không tìm thấy tài khoản trong workspace." });
    return;
  }
  res.json({ account });
});

v13Router.post("/social/publish", async (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  const body = req.body as {
    campaignId?: string;
    accountIds?: string[];
    content?: string;
    perAccountContent?: Record<string, string>;
    mediaType?: "text" | "image" | "video" | "short_video";
    mediaUrl?: string;
    idempotencyKey?: string;
    executionMode?: "demo" | "live";
    onlyFailedRetry?: boolean;
  };
  if (!body.campaignId || !Array.isArray(body.accountIds) || body.accountIds.length === 0 || !body.content) {
    res.status(400).json({ error: "Thiếu campaignId, accountIds hoặc content." });
    return;
  }
  const results = await defaultSocialHubService.publishToAccounts({
    workspaceId,
    campaignId: body.campaignId,
    accountIds: body.accountIds,
    content: body.content,
    perAccountContent: body.perAccountContent,
    mediaType: body.mediaType,
    mediaUrl: body.mediaUrl,
    idempotencyKey: body.idempotencyKey,
    executionMode: body.executionMode === "live" ? "live" : "demo",
    onlyFailedRetry: Boolean(body.onlyFailedRetry),
  });
  res.json({ workspaceId, campaignId: body.campaignId, results });
});

// ─── Unified Social Inbox ───────────────────────────────────────────────────
v13Router.get("/inbox/conversations", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  const conversations = defaultInboxService.listConversations(workspaceId, {
    provider: typeof req.query.provider === "string" ? (req.query.provider as SocialProviderId) : undefined,
    unreadOnly: req.query.unreadOnly === "true",
    unansweredOnly: req.query.unansweredOnly === "true",
    query: typeof req.query.q === "string" ? req.query.q : undefined,
  });
  res.json({ workspaceId, conversations });
});

v13Router.post("/inbox/webhook", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  const body = req.body as {
    eventId?: string;
    accountId?: string;
    provider?: SocialProviderId;
    customerExternalId?: string;
    customerName?: string;
    text?: string;
    timestampMs?: number;
    isComment?: boolean;
  };
  if (!body.eventId || !body.accountId || !body.provider || !body.customerExternalId || !body.text) {
    res.status(400).json({ error: "Thiếu trường bắt buộc của inbox webhook event." });
    return;
  }
  const result = defaultInboxService.ingestWebhookEvent({
    eventId: body.eventId,
    workspaceId,
    accountId: body.accountId,
    provider: body.provider,
    customerExternalId: body.customerExternalId,
    customerName: body.customerName || body.customerExternalId,
    text: body.text,
    timestampMs: typeof body.timestampMs === "number" ? body.timestampMs : Date.now(),
    isComment: Boolean(body.isComment),
  });
  res.status(result.duplicate ? 200 : 201).json(result);
});

v13Router.post("/inbox/conversations/:id/status", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  const status = String((req.body as { status?: string }).status || "") as ConversationStatus;
  const conv = defaultInboxService.updateStatus(workspaceId, decodeURIComponent(req.params.id), status);
  if (!conv) {
    res.status(404).json({ error: "Không tìm thấy hội thoại." });
    return;
  }
  res.json({ conversation: conv });
});

v13Router.post("/inbox/conversations/:id/notes", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  const body = req.body as { author?: string; text?: string };
  if (!body.text?.trim()) {
    res.status(400).json({ error: "Nội dung ghi chú không được trống." });
    return;
  }
  const conv = defaultInboxService.addInternalNote(
    workspaceId,
    decodeURIComponent(req.params.id),
    body.author || "Staff",
    body.text.trim(),
  );
  if (!conv) {
    res.status(404).json({ error: "Không tìm thấy hội thoại." });
    return;
  }
  res.json({ conversation: conv });
});

// ─── Business Knowledge Base ────────────────────────────────────────────────
v13Router.get("/kb", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  res.json({ workspaceId, documents: defaultKnowledgeBaseService.listDocuments(workspaceId) });
});

v13Router.post("/kb", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  const body = req.body as {
    id?: string;
    title?: string;
    category?: KbCategory;
    content?: string;
    status?: "draft" | "approved" | "archived";
    createdBy?: string;
    effectiveFrom?: string;
    effectiveTo?: string;
  };
  if (!body.id || !body.title || !body.category || !body.content) {
    res.status(400).json({ error: "Thiếu id, title, category hoặc content." });
    return;
  }
  const doc = defaultKnowledgeBaseService.upsertDocument({
    id: body.id,
    workspaceId,
    title: body.title,
    category: body.category,
    content: body.content,
    status: body.status ?? "draft",
    createdBy: body.createdBy || "owner",
    effectiveFrom: body.effectiveFrom,
    effectiveTo: body.effectiveTo,
  });
  res.status(201).json({ document: doc });
});

v13Router.post("/kb/:id/approve", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  const approvedBy = String((req.body as { approvedBy?: string }).approvedBy || "owner");
  const doc = defaultKnowledgeBaseService.approveDocument(workspaceId, req.params.id, approvedBy);
  if (!doc) {
    res.status(404).json({ error: "Không tìm thấy tài liệu KB." });
    return;
  }
  res.json({ document: doc });
});

v13Router.get("/kb/search", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  const q = typeof req.query.q === "string" ? req.query.q : "";
  res.json({ workspaceId, query: q, hits: defaultKnowledgeBaseService.searchEffectiveKnowledge(workspaceId, q) });
});

// ─── AI Sales Assistant ─────────────────────────────────────────────────────
v13Router.get("/ai-sales/mode", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  res.json({ workspaceId, mode: defaultAiSalesAssistant.getMode(workspaceId) });
});

v13Router.post("/ai-sales/mode", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  const rawMode = String((req.body as { mode?: string }).mode || "").toUpperCase();
  if (rawMode !== "OFF" && rawMode !== "ASSIST" && rawMode !== "AUTO_FAQ") {
    res.status(400).json({ error: "Mode chỉ chấp nhận OFF | ASSIST | AUTO_FAQ." });
    return;
  }
  const mode = defaultAiSalesAssistant.setMode(workspaceId, rawMode as AiResponseMode);
  res.json({ workspaceId, mode });
});

v13Router.post("/ai-sales/analyze", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  const body = req.body as {
    messageText?: string;
    overrideIntent?: SalesIntent;
    hasOrderModificationRequest?: boolean;
  };
  if (!body.messageText?.trim()) {
    res.status(400).json({ error: "Thiếu messageText." });
    return;
  }
  const suggestion = defaultAiSalesAssistant.analyzeAndSuggest({
    workspaceId,
    messageText: body.messageText,
    overrideIntent: body.overrideIntent,
    hasOrderModificationRequest: Boolean(body.hasOrderModificationRequest),
  });
  res.json({ workspaceId, suggestion });
});

// ─── AI Daily Business Briefing ─────────────────────────────────────────────
v13Router.get("/briefing/daily", (req, res) => {
  const workspaceId = requireWs(req, res);
  if (!workspaceId) return;
  const waitingInboxCount = defaultInboxService.listConversations(workspaceId, { unansweredOnly: true }).length;
  const briefing = buildDailyBusinessBriefing({
    workspaceId,
    yesterdayRevenueVnd: null,
    newCustomersCount: 0,
    waitingInboxCount,
    failedPostsCount: 0,
    unpaidOrdersCount: 0,
    dueCareRemindersCount: 0,
    lowStockSkusCount: 0,
  });
  res.json(briefing);
});
