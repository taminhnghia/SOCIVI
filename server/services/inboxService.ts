/**
 * SocialFlow V1.3 Unified Social Inbox Service.
 * - Multi-workspace & multi-account isolated conversation store.
 * - Webhook event idempotency via eventId.
 * - Out-of-order message timestamp sorting.
 * - Unread count, assignment, tags, pinning, internal notes, and SLA response time tracking.
 */
import type { SocialProviderId } from "../integrations/social/types";

export type ConversationStatus =
  | "new"
  | "open"
  | "assigned"
  | "waiting_customer"
  | "waiting_staff"
  | "resolved"
  | "archived";

export interface InboxMessage {
  id: string;
  eventId: string;
  direction: "inbound" | "outbound" | "internal_note";
  senderName: string;
  text: string;
  timestampMs: number;
  createdAt: string;
  isComment?: boolean;
}

export interface InboxConversation {
  conversationId: string;
  workspaceId: string;
  accountId: string;
  provider: SocialProviderId;
  customerExternalId: string;
  customerName: string;
  status: ConversationStatus;
  unreadCount: number;
  assignedTo: string | null;
  tags: string[];
  pinned: boolean;
  messages: InboxMessage[];
  internalNotes: Array<{ id: string; author: string; text: string; createdAt: string }>;
  lastMessageAtMs: number;
  firstResponseTimeMs: number | null;
}

export interface InboundWebhookEvent {
  eventId: string;
  workspaceId: string;
  accountId: string;
  provider: SocialProviderId;
  customerExternalId: string;
  customerName: string;
  text: string;
  timestampMs: number;
  isComment?: boolean;
}

export class UnifiedInboxService {
  private readonly conversations = new Map<string, InboxConversation>();
  private readonly processedEventIds = new Set<string>();

  private convKey(workspaceId: string, accountId: string, customerExternalId: string): string {
    return `${workspaceId}::${accountId}::${customerExternalId}`;
  }

  private eventKey(workspaceId: string, eventId: string): string {
    return `${workspaceId}::${eventId}`;
  }

  ingestWebhookEvent(event: InboundWebhookEvent): { duplicate: boolean; conversation: InboxConversation } {
    const eKey = this.eventKey(event.workspaceId, event.eventId);
    const cKey = this.convKey(event.workspaceId, event.accountId, event.customerExternalId);

    if (this.processedEventIds.has(eKey)) {
      const existing = this.conversations.get(cKey)!;
      return { duplicate: true, conversation: existing };
    }
    this.processedEventIds.add(eKey);

    let conv = this.conversations.get(cKey);
    if (!conv) {
      conv = {
        conversationId: cKey,
        workspaceId: event.workspaceId,
        accountId: event.accountId,
        provider: event.provider,
        customerExternalId: event.customerExternalId,
        customerName: event.customerName,
        status: "new",
        unreadCount: 0,
        assignedTo: null,
        tags: [],
        pinned: false,
        messages: [],
        internalNotes: [],
        lastMessageAtMs: event.timestampMs,
        firstResponseTimeMs: null,
      };
      this.conversations.set(cKey, conv);
    }

    conv.messages.push({
      id: `msg_${event.eventId}`,
      eventId: event.eventId,
      direction: "inbound",
      senderName: event.customerName,
      text: event.text,
      timestampMs: event.timestampMs,
      createdAt: new Date(event.timestampMs).toISOString(),
      isComment: event.isComment,
    });
    // Sort chronologically to gracefully handle out-of-order webhooks
    conv.messages.sort((a, b) => a.timestampMs - b.timestampMs);
    conv.lastMessageAtMs = Math.max(conv.lastMessageAtMs, event.timestampMs);
    conv.unreadCount += 1;
    if (conv.status === "waiting_customer" || conv.status === "resolved") {
      conv.status = "waiting_staff";
    }

    return { duplicate: false, conversation: conv };
  }

  reply(
    workspaceId: string,
    conversationId: string,
    senderName: string,
    text: string,
    nowMs = Date.now(),
  ): InboxConversation | null {
    const conv = this.conversations.get(conversationId);
    if (!conv || conv.workspaceId !== workspaceId) return null;

    const firstInbound = conv.messages.find((m) => m.direction === "inbound");
    if (conv.firstResponseTimeMs === null && firstInbound) {
      conv.firstResponseTimeMs = Math.max(0, nowMs - firstInbound.timestampMs);
    }
    conv.messages.push({
      id: `reply_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
      eventId: `reply_${nowMs}`,
      direction: "outbound",
      senderName,
      text,
      timestampMs: nowMs,
      createdAt: new Date(nowMs).toISOString(),
    });
    conv.messages.sort((a, b) => a.timestampMs - b.timestampMs);
    conv.lastMessageAtMs = Math.max(conv.lastMessageAtMs, nowMs);
    conv.unreadCount = 0;
    conv.status = "waiting_customer";
    return conv;
  }

  addInternalNote(
    workspaceId: string,
    conversationId: string,
    author: string,
    text: string,
  ): InboxConversation | null {
    const conv = this.conversations.get(conversationId);
    if (!conv || conv.workspaceId !== workspaceId) return null;
    conv.internalNotes.push({
      id: `note_${Date.now()}_${conv.internalNotes.length + 1}`,
      author,
      text,
      createdAt: new Date().toISOString(),
    });
    return conv;
  }

  assign(workspaceId: string, conversationId: string, staffId: string): InboxConversation | null {
    const conv = this.conversations.get(conversationId);
    if (!conv || conv.workspaceId !== workspaceId) return null;
    conv.assignedTo = staffId;
    conv.status = "assigned";
    return conv;
  }

  updateStatus(workspaceId: string, conversationId: string, status: ConversationStatus): InboxConversation | null {
    const conv = this.conversations.get(conversationId);
    if (!conv || conv.workspaceId !== workspaceId) return null;
    conv.status = status;
    if (status === "resolved") conv.unreadCount = 0;
    return conv;
  }

  toggleTag(workspaceId: string, conversationId: string, tag: string): InboxConversation | null {
    const conv = this.conversations.get(conversationId);
    if (!conv || conv.workspaceId !== workspaceId) return null;
    if (conv.tags.includes(tag)) {
      conv.tags = conv.tags.filter((t) => t !== tag);
    } else {
      conv.tags.push(tag);
    }
    return conv;
  }

  listConversations(
    workspaceId: string,
    filters: {
      provider?: SocialProviderId;
      unreadOnly?: boolean;
      unansweredOnly?: boolean;
      query?: string;
    } = {},
  ): InboxConversation[] {
    const q = filters.query?.trim().toLowerCase() || "";
    return [...this.conversations.values()]
      .filter((c) => c.workspaceId === workspaceId)
      .filter((c) => !filters.provider || c.provider === filters.provider)
      .filter((c) => !filters.unreadOnly || c.unreadCount > 0)
      .filter((c) => {
        if (!filters.unansweredOnly) return true;
        const last = c.messages[c.messages.length - 1];
        return last?.direction === "inbound";
      })
      .filter((c) => {
        if (!q) return true;
        return (
          c.customerName.toLowerCase().includes(q) ||
          c.messages.some((m) => m.text.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.lastMessageAtMs - a.lastMessageAtMs;
      });
  }
}

export const defaultInboxService = new UnifiedInboxService();
