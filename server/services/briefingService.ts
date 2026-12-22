/**
 * SocialFlow V1.3 AI Daily Business Briefing Service.
 * Uses strictly backend-computed metrics — AI never invents financial numbers.
 * Falls back cleanly to Local Engine rule-based summary when Gemini is unavailable.
 */

export interface BriefingMetricsInput {
  workspaceId: string;
  yesterdayRevenueVnd: number | null;
  newCustomersCount: number;
  waitingInboxCount: number;
  failedPostsCount: number;
  unpaidOrdersCount: number;
  dueCareRemindersCount: number;
  lowStockSkusCount: number;
  activeCampaignName?: string;
}

export interface BriefingPriorityAction {
  priority: "high" | "medium" | "low";
  title: string;
  reason: string;
  sourceMetric: string;
  targetModule: "inbox" | "scheduler" | "orders" | "crm" | "inventory" | "analytics";
}

export interface DailyBriefingReport {
  workspaceId: string;
  generatedAt: string;
  engineUsed: "local_rules" | "gemini";
  headlineVi: string;
  summaryItems: Array<{ label: string; value: string; source: string }>;
  topThreePriorities: BriefingPriorityAction[];
}

export function buildDailyBusinessBriefing(input: BriefingMetricsInput): DailyBriefingReport {
  const revDisplay =
    input.yesterdayRevenueVnd === null
      ? "N/A (chưa có dữ liệu doanh thu đã xác nhận)"
      : `${Math.round(input.yesterdayRevenueVnd).toLocaleString("vi-VN")}đ`;

  const candidates: BriefingPriorityAction[] = [];

  if (input.failedPostsCount > 0) {
    candidates.push({
      priority: "high",
      title: `Xử lý ${input.failedPostsCount} bài đăng thất bại`,
      reason: "Tránh gián đoạn lịch chiến dịch và kiểm tra lại token/kết nối nền tảng.",
      sourceMetric: `failedPostsCount=${input.failedPostsCount}`,
      targetModule: "scheduler",
    });
  }
  if (input.waitingInboxCount > 0) {
    candidates.push({
      priority: "high",
      title: `Phản hồi ${input.waitingInboxCount} hội thoại đang chờ`,
      reason: "Giữ tốc độ phản hồi nhanh để hạn chế rơi rớt khách hàng tiềm năng.",
      sourceMetric: `waitingInboxCount=${input.waitingInboxCount}`,
      targetModule: "inbox",
    });
  }
  if (input.unpaidOrdersCount > 0) {
    candidates.push({
      priority: "high",
      title: `Đối soát ${input.unpaidOrdersCount} đơn hàng chưa thanh toán`,
      reason: "Kiểm tra sao kê chuyển khoản hoặc nhắc khách trước khi giao hàng.",
      sourceMetric: `unpaidOrdersCount=${input.unpaidOrdersCount}`,
      targetModule: "orders",
    });
  }
  if (input.lowStockSkusCount > 0) {
    candidates.push({
      priority: "medium",
      title: `Nhập bổ sung ${input.lowStockSkusCount} SKU sắp hết`,
      reason: "Ngăn tình trạng hết hàng làm AI Sales phải từ chối đơn.",
      sourceMetric: `lowStockSkusCount=${input.lowStockSkusCount}`,
      targetModule: "inventory",
    });
  }
  if (input.dueCareRemindersCount > 0) {
    candidates.push({
      priority: "medium",
      title: `Chăm sóc ${input.dueCareRemindersCount} khách đến chu kỳ mua lại`,
      reason: "Chỉ gửi thông điệp tới khách đã đồng ý nhận tiếp thị (opt-in).",
      sourceMetric: `dueCareRemindersCount=${input.dueCareRemindersCount}`,
      targetModule: "crm",
    });
  }

  if (candidates.length === 0) {
    candidates.push({
      priority: "low",
      title: "Rà soát kế hoạch nội dung 7 ngày tới",
      reason: "Không có cảnh báo tồn đọng khẩn cấp trong workspace.",
      sourceMetric: "allClear=true",
      targetModule: "analytics",
    });
  }

  const orderRank = { high: 0, medium: 1, low: 2 };
  candidates.sort((a, b) => orderRank[a.priority] - orderRank[b.priority]);

  return {
    workspaceId: input.workspaceId,
    generatedAt: new Date().toISOString(),
    engineUsed: "local_rules",
    headlineVi: `Bản tin điều hành ${input.workspaceId}: Doanh thu hôm qua ${revDisplay} · ${input.newCustomersCount} khách mới`,
    summaryItems: [
      { label: "Doanh thu hôm qua", value: revDisplay, source: "orders_ledger" },
      { label: "Khách hàng mới", value: String(input.newCustomersCount), source: "crm_contacts" },
      { label: "Hội thoại đang chờ", value: String(input.waitingInboxCount), source: "unified_inbox" },
      { label: "Bài đăng lỗi", value: String(input.failedPostsCount), source: "automation_queue" },
      { label: "Đơn chưa thanh toán", value: String(input.unpaidOrdersCount), source: "orders_ledger" },
      { label: "Khách đến lịch chăm sóc", value: String(input.dueCareRemindersCount), source: "crm_reminders" },
      { label: "SKU sắp hết", value: String(input.lowStockSkusCount), source: "inventory_skus" },
    ],
    topThreePriorities: candidates.slice(0, 3),
  };
}
