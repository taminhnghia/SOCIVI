import type { B2BDealCard } from "../components/B2BSalesKanbanTab";
import type { ContactLead, Language, ScheduledPost } from "../types/app";
import { apiFetch } from "./localApiRouter";
import { getHotAlertSettings, getInMemoryTelegramToken } from "./hotLeadAlerts";
import { loadOrders, type RoarOrderRecord } from "./orderLabelsPdf";
import { formatVnd, loadProductCatalog, type CatalogProduct } from "./productCatalog";
import { consolidateDailyRoastBatches } from "./roastSheetPdf";

const RULES_STORAGE_KEY = "socialflow_auto_rules_v1";
const KANBAN_STORAGE_KEY = "socialflow_b2b_kanban_v1";

export interface AutonomousRulesConfig {
  lowStockEnabled: boolean;
  lowStockThreshold: number;
  b2bReorderEnabled: boolean;
  b2bReorderDays: number;
  evergreenAutoRefillEnabled: boolean;
  minScheduledQueue: number;
  viralAutoRecycleEnabled: boolean;
  viralReachThreshold: number;
  inboundAutoFulfillEnabled: boolean;
}

export const DEFAULT_AUTONOMOUS_RULES: AutonomousRulesConfig = {
  lowStockEnabled: true,
  lowStockThreshold: 25,
  b2bReorderEnabled: true,
  b2bReorderDays: 14,
  evergreenAutoRefillEnabled: true,
  minScheduledQueue: 3,
  viralAutoRecycleEnabled: true,
  viralReachThreshold: 30000,
  inboundAutoFulfillEnabled: true,
};

export function loadAutonomousRules(): AutonomousRulesConfig {
  if (typeof window === "undefined") return DEFAULT_AUTONOMOUS_RULES;
  try {
    const raw = window.localStorage.getItem(RULES_STORAGE_KEY);
    if (!raw) return DEFAULT_AUTONOMOUS_RULES;
    const parsed = JSON.parse(raw) as Partial<AutonomousRulesConfig>;
    return {
      lowStockEnabled: parsed.lowStockEnabled !== false,
      lowStockThreshold: Number(parsed.lowStockThreshold) || 25,
      b2bReorderEnabled: parsed.b2bReorderEnabled !== false,
      b2bReorderDays: Number(parsed.b2bReorderDays) || 14,
      evergreenAutoRefillEnabled: parsed.evergreenAutoRefillEnabled !== false,
      minScheduledQueue: Number(parsed.minScheduledQueue) || 3,
      viralAutoRecycleEnabled: parsed.viralAutoRecycleEnabled !== false,
      viralReachThreshold: Number(parsed.viralReachThreshold) || 30000,
      inboundAutoFulfillEnabled: parsed.inboundAutoFulfillEnabled !== false,
    };
  } catch {
    return DEFAULT_AUTONOMOUS_RULES;
  }
}

export function saveAutonomousRules(cfg: AutonomousRulesConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

export function loadKanbanDealsSafe(): B2BDealCard[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KANBAN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as B2BDealCard[]) : [];
  } catch {
    return [];
  }
}

export interface RulesEvaluationSnapshot {
  lowStockSkus: CatalogProduct[];
  overdueB2BDeals: B2BDealCard[];
  scheduledQueueCount: number;
  needsEvergreenRefill: boolean;
  viralWinners: ScheduledPost[];
  pendingRoastOrders: RoarOrderRecord[];
}

export function evaluateAutonomousRules(
  rules: AutonomousRulesConfig,
  posts: ScheduledPost[],
): RulesEvaluationSnapshot {
  const catalog = loadProductCatalog();
  const deals = loadKanbanDealsSafe();
  const orders = loadOrders();

  const lowStockSkus = catalog.filter(
    (item) => !item.inStock || item.stockQty < rules.lowStockThreshold,
  );
  const overdueB2BDeals = deals.filter(
    (d) =>
      d.stage === "recurring_wholesale" &&
      (d.daysSinceLastOrder >= Math.max(7, d.reorderCycleDays - 2) ||
        d.daysSinceLastOrder >= rules.b2bReorderDays),
  );
  const scheduledQueueCount = posts.filter((p) => p.status === "scheduled").length;
  const needsEvergreenRefill = scheduledQueueCount < rules.minScheduledQueue;
  const viralWinners = posts
    .filter((p) => p.estimatedReach >= rules.viralReachThreshold)
    .sort((a, b) => b.estimatedReach - a.estimatedReach)
    .slice(0, 4);
  const pendingRoastOrders = orders.filter((o) => o.status === "pending_roast");

  return {
    lowStockSkus,
    overdueB2BDeals,
    scheduledQueueCount,
    needsEvergreenRefill,
    viralWinners,
    pendingRoastOrders,
  };
}

export function buildMorningCeoDigest(params: {
  lang: Language;
  brandName: string;
  posts: ScheduledPost[];
  contacts: ContactLead[];
  rules: AutonomousRulesConfig;
}): string {
  const { lang, brandName, posts, contacts, rules } = params;
  const orders = loadOrders();
  const roastSummary = consolidateDailyRoastBatches(orders);
  const evalSnap = evaluateAutonomousRules(rules, posts);
  const today = new Date().toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US");

  const scheduledPosts = posts.filter((p) => p.status === "scheduled");
  const totalOrderRevenue = orders.reduce((s, o) => s + o.totalVnd, 0);

  if (lang === "en") {
    return [
      `☀️ MORNING CEO BRIEFING — ${brandName} (${today})`,
      ``,
      `🔥 1. ROASTERY & ORDERS TODAY`,
      `• Pending roast orders: ${roastSummary.pendingOrderCount} (${roastSummary.totalUnits} units)`,
      `• Output needed: ${roastSummary.totalRoastedKg.toFixed(2)} kg roasted (~${roastSummary.totalGreenBeanKg.toFixed(2)} kg green beans)`,
      `• Active ledger revenue: ${formatVnd(totalOrderRevenue)}`,
      ``,
      `📅 2. SOCIAL AUTOMATION QUEUE`,
      `• Scheduled posts ready: ${scheduledPosts.length} ${evalSnap.needsEvergreenRefill ? "(⚠️ Below threshold — Auto-Refill recommended)" : "(✅ Healthy)"}`,
      `• Viral posts eligible for recycle: ${evalSnap.viralWinners.length}`,
      ``,
      `🤝 3. B2B / HORECA & INVENTORY WATCH`,
      `• Total CRM contacts: ${contacts.length}`,
      `• Overdue B2B reorder accounts: ${evalSnap.overdueB2BDeals.length}${evalSnap.overdueB2BDeals.length > 0 ? ` (${evalSnap.overdueB2BDeals.map((d) => d.shopName).join(", ")})` : ""}`,
      `• Low-stock SKUs (<${rules.lowStockThreshold}): ${evalSnap.lowStockSkus.length}${evalSnap.lowStockSkus.length > 0 ? ` (${evalSnap.lowStockSkus.map((s) => `${s.sku}:${s.stockQty}`).join(", ")})` : " (All stocked)"}`,
    ].join("\n");
  }

  return [
    `☀️ BẢN TIN ĐIỀU HÀNH SÁNG 08:00 — ${brandName} (${today})`,
    ``,
    `🔥 1. XƯỞNG RANG & ĐƠN HÀNG HÔM NAY`,
    `• Đơn chờ rang mới: ${roastSummary.pendingOrderCount} đơn (${roastSummary.totalUnits} gói/hộp)`,
    `• Sản lượng cần rang: ${roastSummary.totalRoastedKg.toFixed(2)} kg thành phẩm (~${roastSummary.totalGreenBeanKg.toFixed(2)} kg hạt nhân xanh)`,
    `• Tổng doanh thu sổ đơn: ${formatVnd(totalOrderRevenue)}`,
    ``,
    `📅 2. LỊCH ĐĂNG TỰ ĐỘNG ĐA KÊNH`,
    `• Bài đang chờ lên sóng: ${scheduledPosts.length} bài ${evalSnap.needsEvergreenRefill ? "(⚠️ Sắp cạn lịch — nên tự nạp Evergreen)" : "(✅ Ổn định)"}`,
    `• Bài thắng (> ${(rules.viralReachThreshold / 1000).toFixed(0)}k reach) sẵn sàng tái chế: ${evalSnap.viralWinners.length} bài`,
    ``,
    `🤝 3. KHÁCH SỈ B2B & CẢNH BÁO TỒN KHO`,
    `• Tổng tệp CRM đang chăm sóc: ${contacts.length} liên hệ`,
    `• Khách sỉ đến hạn tái đặt: ${evalSnap.overdueB2BDeals.length} quán${evalSnap.overdueB2BDeals.length > 0 ? ` (${evalSnap.overdueB2BDeals.map((d) => d.shopName).join(", ")})` : ""}`,
    `• SKU tồn kho dưới ${rules.lowStockThreshold}: ${evalSnap.lowStockSkus.length} mã${evalSnap.lowStockSkus.length > 0 ? ` (${evalSnap.lowStockSkus.map((s) => `${s.sku} còn ${s.stockQty}`).join(", ")})` : " (Đủ hàng xuất xưởng)"}`,
  ].join("\n");
}

export async function sendCeoDigestNotification(digestText: string): Promise<{
  delivered: boolean;
  detail: string;
}> {
  const cfg = getHotAlertSettings();
  const botToken = getInMemoryTelegramToken();
  const results: string[] = [];
  let anyConfigured = false;
  let anySuccess = false;

  if (botToken && cfg.telegramChatId.trim()) {
    anyConfigured = true;
    try {
      const res = await apiFetch("/api/alerts/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          botToken,
          chatId: cfg.telegramChatId.trim(),
          message: digestText.slice(0, 3800),
        }),
      });
      const data = await res.json();
      if (res.ok && data.delivered) {
        anySuccess = true;
        results.push(`Telegram OK (#${data.messageId || "sent"})`);
      } else {
        results.push(`Telegram lỗi: ${data.error || "Không gửi được"}`);
      }
    } catch {
      results.push("Telegram: Lỗi mạng");
    }
  }

  if (cfg.zaloWebhookUrl.trim()) {
    anyConfigured = true;
    try {
      const res = await apiFetch("/api/webhooks/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: cfg.zaloWebhookUrl.trim(),
          event: "digest.morning_ceo",
          payload: { digestText },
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
        "Chưa gắn Telegram Bot / Zalo Webhook. Bạn vẫn có thể bấm Sao chép Bản tin ngay hoặc cấu hình tại mục Bảo mật & Đám mây.",
    };
  }

  return {
    delivered: anySuccess,
    detail: results.join(" · "),
  };
}
