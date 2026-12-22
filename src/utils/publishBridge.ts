import type { ScheduledPost } from "../types/app";
import { apiFetch } from "./localApiRouter";
import { loadSocialConnections } from "./socialConnectionsStore";

const WEBHOOK_STORAGE_KEY = "socialflow_auto_webhook_v1";

export interface AutoPublishConfig {
  webhookUrl: string;
  autoDispatchWebhook: boolean;
  defaultWebsiteUrl: string;
}

// Strictly in-memory Facebook Page publishing credentials (never persisted to localStorage)
let inMemoryFbPageId = "";
let inMemoryFbPageToken = "";

export function getAutoPublishConfig(): AutoPublishConfig {
  if (typeof window === "undefined") {
    return {
      webhookUrl: "",
      autoDispatchWebhook: false,
      defaultWebsiteUrl: "https://www.roarcoffee.vn",
    };
  }
  try {
    const raw = window.localStorage.getItem(WEBHOOK_STORAGE_KEY);
    if (!raw) {
      return {
        webhookUrl: "",
        autoDispatchWebhook: false,
        defaultWebsiteUrl: "https://www.roarcoffee.vn",
      };
    }
    const parsed = JSON.parse(raw) as Partial<AutoPublishConfig>;
    return {
      webhookUrl: typeof parsed.webhookUrl === "string" ? parsed.webhookUrl : "",
      autoDispatchWebhook: Boolean(parsed.autoDispatchWebhook),
      defaultWebsiteUrl:
        typeof parsed.defaultWebsiteUrl === "string" && parsed.defaultWebsiteUrl.trim()
          ? parsed.defaultWebsiteUrl
          : "https://www.roarcoffee.vn",
    };
  } catch {
    return {
      webhookUrl: "",
      autoDispatchWebhook: false,
      defaultWebsiteUrl: "https://www.roarcoffee.vn",
    };
  }
}

export function saveAutoPublishConfig(config: AutoPublishConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WEBHOOK_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function getInMemoryFacebookBridge(): { pageId: string; pageAccessToken: string } {
  return {
    pageId: inMemoryFbPageId,
    pageAccessToken: inMemoryFbPageToken,
  };
}

export function setInMemoryFacebookBridge(pageId: string, pageAccessToken: string): void {
  inMemoryFbPageId = pageId.trim();
  inMemoryFbPageToken = pageAccessToken.trim();
}

export function clearInMemoryFacebookBridge(): void {
  inMemoryFbPageId = "";
  inMemoryFbPageToken = "";
}

export function buildUtmUrl(params: {
  baseUrl: string;
  source: string;
  medium: string;
  campaign: string;
  content?: string;
}): string {
  try {
    const normalized = params.baseUrl.trim().startsWith("http")
      ? params.baseUrl.trim()
      : `https://${params.baseUrl.trim()}`;
    const url = new URL(normalized);
    const slug = (v: string) =>
      v
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "")
        .slice(0, 48);

    url.searchParams.set("utm_source", slug(params.source || "facebook"));
    url.searchParams.set("utm_medium", slug(params.medium || "socialflow"));
    url.searchParams.set("utm_campaign", slug(params.campaign || "organic_growth"));
    if (params.content && params.content.trim()) {
      url.searchParams.set("utm_content", slug(params.content));
    }
    return url.toString();
  } catch {
    return params.baseUrl;
  }
}

export type PublishDispatchStatus =
  | "published"
  | "dispatched"
  | "configuration_required"
  | "failed"
  | "simulated";

export async function dispatchLivePublish(post: ScheduledPost): Promise<{
  channelSummary: string;
  externalOk: boolean;
  status: PublishDispatchStatus;
}> {
  const cfg = getAutoPublishConfig();
  const fb = getInMemoryFacebookBridge();
  const connections = loadSocialConnections();
  const matchedChannel =
    connections.find(
      (c) =>
        c.name.trim().toLowerCase() === post.targetPage.trim().toLowerCase() ||
        (c.platform === post.platform && c.autoPublish && c.webhookUrl.trim()),
    ) || connections.find((c) => c.platform === post.platform);

  const enrichedParts = [post.content.trim()];
  if (matchedChannel?.defaultFooter?.trim() && !post.content.includes(matchedChannel.defaultFooter.trim())) {
    enrichedParts.push(matchedChannel.defaultFooter.trim());
  }
  if (matchedChannel?.autoAppendUtm && cfg.defaultWebsiteUrl && !post.content.includes("utm_source=")) {
    const utm = buildUtmUrl({
      baseUrl: cfg.defaultWebsiteUrl,
      source: post.platform,
      medium: matchedChannel.handle || post.targetPage,
      campaign: "socialflow_auto",
    });
    enrichedParts.push(`👉 ${utm}`);
  }
  if (matchedChannel?.defaultHashtags?.trim() && !post.content.includes(matchedChannel.defaultHashtags.split(" ")[0])) {
    enrichedParts.push(matchedChannel.defaultHashtags.trim());
  }
  const finalContent = enrichedParts.filter(Boolean).join("\n\n");

  const notes: string[] = [];
  let anyExternal = false;
  let allOk = true;
  let confirmedPublished = false;

  // 1. Direct Facebook Graph API publish if session token is connected and post is Facebook
  if (fb.pageId && fb.pageAccessToken && (post.platform === "facebook" || post.platform === "group")) {
    anyExternal = true;
    try {
      const res = await apiFetch("/api/social/publish-facebook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pageId: fb.pageId,
          pageAccessToken: fb.pageAccessToken,
          message: `${post.title}\n\n${finalContent}`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.published && data.postId) {
        confirmedPublished = true;
        notes.push(`Facebook Graph API OK (ID: ${data.postId})`);
      } else {
        allOk = false;
        notes.push(`Facebook API: ${data.error || data.detail || "Chưa được xác nhận xuất bản"}`);
      }
    } catch {
      allOk = false;
      notes.push("Facebook API: Lỗi kết nối mạng");
    }
  }

  // 2. Per-channel dedicated Webhook (configured in Kết nối MXH)
  const channelWebhook =
    matchedChannel?.connectionMode === "webhook" && matchedChannel.webhookUrl.trim()
      ? matchedChannel.webhookUrl.trim()
      : "";

  if (channelWebhook) {
    anyExternal = true;
    try {
      const res = await apiFetch("/api/webhooks/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: channelWebhook,
          event: `social.${post.platform}.dispatch`,
          channel: {
            id: matchedChannel?.id,
            name: matchedChannel?.name,
            handle: matchedChannel?.handle,
            externalId: matchedChannel?.externalId,
            profileUrl: matchedChannel?.profileUrl,
          },
          payload: {
            postId: post.id,
            title: post.title,
            content: finalContent,
            platform: post.platform,
            targetPage: post.targetPage,
            scheduledAt: post.scheduledAt,
            crossSharePages: post.crossSharePages,
          },
        }),
      });
      const data = await res.json();
      if (res.ok && data.delivered) {
        notes.push(`Kênh ${matchedChannel?.name}: Đã gửi Webhook (HTTP ${data.statusCode || 200}) — chờ xác nhận từ nền tảng`);
      } else {
        allOk = false;
        notes.push(`Kênh ${matchedChannel?.name}: Chưa gửi được (${data.error || data.detail || `HTTP ${data.statusCode || res.status}`})`);
      }
    } catch {
      allOk = false;
      notes.push(`Kênh ${matchedChannel?.name}: Không kết nối được Webhook`);
    }
  }

  // 3. Auto-dispatch Global HTTPS Webhook if configured and different from channel webhook
  if (
    cfg.autoDispatchWebhook &&
    cfg.webhookUrl.trim() &&
    cfg.webhookUrl.trim() !== channelWebhook
  ) {
    anyExternal = true;
    try {
      const res = await apiFetch("/api/webhooks/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: cfg.webhookUrl.trim(),
          event: "post.dispatch",
          payload: {
            postId: post.id,
            title: post.title,
            content: finalContent,
            platform: post.platform,
            targetPage: post.targetPage,
            scheduledAt: post.scheduledAt,
            crossSharePages: post.crossSharePages,
          },
        }),
      });
      const data = await res.json();
      if (res.ok && data.delivered) {
        notes.push(`Webhook tổng: Đã gửi (HTTP ${data.statusCode || 200}) — chờ xác nhận nền tảng`);
      } else {
        allOk = false;
        notes.push(`Webhook tổng lỗi (${data.error || data.detail || `HTTP ${data.statusCode || res.status}`})`);
      }
    } catch {
      allOk = false;
      notes.push("Webhook tổng: Không thể kết nối endpoint");
    }
  }

  if (!anyExternal) {
    return {
      channelSummary:
        "Chưa cấu hình kết nối xuất bản thật (Facebook Graph API hoặc Webhook HTTPS). Vui lòng vào mục Kết nối MXH để cấu hình trước khi đăng thật.",
      externalOk: false,
      status: "configuration_required",
    };
  }

  if (!allOk) {
    return {
      channelSummary: notes.join(" · "),
      externalOk: false,
      status: confirmedPublished ? "dispatched" : "failed",
    };
  }

  return {
    channelSummary: notes.join(" · "),
    externalOk: true,
    status: confirmedPublished ? "published" : "dispatched",
  };
}
