// Real-Time Hot-Lead Alert Dispatcher (Telegram Bot API + Zalo OA / Custom HTTPS Webhook)
import { apiFetch } from "./localApiRouter";

const ALERT_SETTINGS_KEY = "socialflow_hot_alert_cfg_v1";

export interface HotAlertSettings {
  telegramChatId: string;
  zaloWebhookUrl: string;
  autoAlertOnHotLead: boolean;
}

// Telegram Bot Token stays strictly in RAM memory (never persisted to localStorage)
let inMemoryTelegramBotToken = "";

export function getHotAlertSettings(): HotAlertSettings {
  if (typeof window === "undefined") {
    return { telegramChatId: "", zaloWebhookUrl: "", autoAlertOnHotLead: true };
  }
  try {
    const raw = window.localStorage.getItem(ALERT_SETTINGS_KEY);
    if (!raw) return { telegramChatId: "", zaloWebhookUrl: "", autoAlertOnHotLead: true };
    const parsed = JSON.parse(raw) as Partial<HotAlertSettings>;
    return {
      telegramChatId: typeof parsed.telegramChatId === "string" ? parsed.telegramChatId : "",
      zaloWebhookUrl: typeof parsed.zaloWebhookUrl === "string" ? parsed.zaloWebhookUrl : "",
      autoAlertOnHotLead: parsed.autoAlertOnHotLead !== false,
    };
  } catch {
    return { telegramChatId: "", zaloWebhookUrl: "", autoAlertOnHotLead: true };
  }
}

export function saveHotAlertSettings(settings: HotAlertSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ALERT_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function getInMemoryTelegramToken(): string {
  return inMemoryTelegramBotToken;
}

export function setInMemoryTelegramToken(token: string): void {
  inMemoryTelegramBotToken = token.trim();
}

export function clearInMemoryTelegramToken(): void {
  inMemoryTelegramBotToken = "";
}

export async function sendHotLeadAlert(payload: {
  authorName: string;
  phone?: string;
  intentSummary: string;
  postTitle?: string;
  suggestedQuote?: string;
}): Promise<{ delivered: boolean; detail: string }> {
  const cfg = getHotAlertSettings();
  const botToken = getInMemoryTelegramToken();
  const lines = [
    `🔥 KHÁCH NÓNG SOCIALFLOW`,
    `• Khách hàng: ${payload.authorName}`,
    `• SĐT: ${payload.phone || "Chưa để lại SĐT (Inbox ngay)"}`,
    `• Nhu cầu: ${payload.intentSummary}`,
    payload.postTitle ? `• Nguồn bài: ${payload.postTitle}` : "",
    payload.suggestedQuote ? `\n💬 Gợi ý báo giá:\n${payload.suggestedQuote.slice(0, 500)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const results: string[] = [];
  let anyConfigured = false;
  let anySuccess = false;

  // 1. Telegram Bot API
  if (botToken && cfg.telegramChatId.trim()) {
    anyConfigured = true;
    try {
      const res = await apiFetch("/api/alerts/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          botToken,
          chatId: cfg.telegramChatId.trim(),
          message: lines,
        }),
      });
      const data = await res.json();
      if (res.ok && data.delivered) {
        anySuccess = true;
        results.push(`Telegram OK (Msg #${data.messageId || "sent"})`);
      } else {
        results.push(`Telegram lỗi: ${data.error || "Không gửi được"}`);
      }
    } catch {
      results.push("Telegram: Lỗi mạng");
    }
  }

  // 2. Zalo OA / Make / n8n Webhook
  if (cfg.zaloWebhookUrl.trim()) {
    anyConfigured = true;
    try {
      const res = await apiFetch("/api/webhooks/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: cfg.zaloWebhookUrl.trim(),
          event: "lead.hot_detected",
          payload: {
            ...payload,
            formattedText: lines,
          },
        }),
      });
      const data = await res.json();
      if (res.ok && data.delivered) {
        anySuccess = true;
        results.push(`Zalo/Webhook OK (HTTP ${data.statusCode})`);
      } else {
        results.push(`Zalo/Webhook lỗi (${data.error || `HTTP ${data.statusCode}`})`);
      }
    } catch {
      results.push("Zalo/Webhook: Lỗi mạng");
    }
  }

  if (!anyConfigured) {
    return {
      delivered: false,
      detail:
        "Chưa kết nối Telegram Bot hoặc Zalo OA Webhook. Vào mục Bảo mật & Đám mây → Cảnh báo Khách Nóng Telegram/Zalo để bật nhận tin nhắn tức thì.",
    };
  }

  return {
    delivered: anySuccess,
    detail: results.join(" · "),
  };
}
