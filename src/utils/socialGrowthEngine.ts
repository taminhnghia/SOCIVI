import type { ContactLead, FanpageAccount, Language, ScheduledPost, SocialPlatform } from "../types/app";
import { buildSelfOrderPortalUrl } from "./affiliateProgram";
import type { RoarOrderRecord } from "./orderLabelsPdf";

export interface SocialGrowthConfig {
  autoFillSocialQueue: boolean;
  targetPostsPerWeek: number;
  autoCrossShareSatellites: boolean;
  autoDiscoverDailyLeads: boolean;
  dailyLeadLimit: number;
  autoAdvanceNurtureFunnel: boolean;
  postDeliveryCareEnabled: boolean;
  postDeliveryDelayDays: number;
  comebackVoucherCode: string;
}

const GROWTH_CFG_KEY = "socialflow_social_growth_cfg_v1";
const CARE_LOG_KEY = "socialflow_post_care_v1";

export const DEFAULT_SOCIAL_GROWTH_CONFIG: SocialGrowthConfig = {
  autoFillSocialQueue: true,
  targetPostsPerWeek: 10,
  autoCrossShareSatellites: true,
  autoDiscoverDailyLeads: true,
  dailyLeadLimit: 8,
  autoAdvanceNurtureFunnel: true,
  postDeliveryCareEnabled: true,
  postDeliveryDelayDays: 3,
  comebackVoucherCode: "ROAR5OFF",
};

export function loadSocialGrowthConfig(): SocialGrowthConfig {
  if (typeof window === "undefined") return DEFAULT_SOCIAL_GROWTH_CONFIG;
  try {
    const raw = window.localStorage.getItem(GROWTH_CFG_KEY);
    if (!raw) return DEFAULT_SOCIAL_GROWTH_CONFIG;
    return { ...DEFAULT_SOCIAL_GROWTH_CONFIG, ...(JSON.parse(raw) as Partial<SocialGrowthConfig>) };
  } catch {
    return DEFAULT_SOCIAL_GROWTH_CONFIG;
  }
}

export function saveSocialGrowthConfig(cfg: SocialGrowthConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GROWTH_CFG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

export interface PostDeliveryCareRecord {
  id: string;
  orderId: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  sku: string;
  grindType: string;
  brewGuideMessage: string;
  reorderUrl: string;
  status: "ready" | "sent" | "reviewed_5star";
  sentAtLabel?: string;
}

export function loadPostDeliveryCareRecords(): PostDeliveryCareRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CARE_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PostDeliveryCareRecord[]) : [];
  } catch {
    return [];
  }
}

export function savePostDeliveryCareRecords(items: PostDeliveryCareRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CARE_LOG_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

const PROSPECT_POOL: {
  fullName: string;
  phone: string;
  city: string;
  interest: string;
  sourceGroup: string;
}[] = [
  {
    fullName: "Chủ Quán Kafe Đồi Thông",
    phone: "0905214890",
    city: "Đà Lạt",
    interest: "Sỉ Arabica Cầu Đất & Espresso Blend 30kg/tháng",
    sourceGroup: "Hội Chủ Quán Cà Phê & Barista Lâm Đồng",
  },
  {
    fullName: "Anh Minh Quân — The Corner Brew",
    phone: "0938114722",
    city: "TP. Hồ Chí Minh",
    interest: "Mẫu thử 500g ROAR Espresso Gold cho máy pha 2 group",
    sourceGroup: "Cộng đồng Mở Quán Cà Phê Thực Chiến SG",
  },
  {
    fullName: "Chị Hồng Nhung — HR TechCorp",
    phone: "0914887301",
    city: "Hà Nội",
    interest: "Hộp quà cà phê doanh nghiệp & Cà phê văn phòng định kỳ",
    sourceGroup: "Hội Hành Chính Nhân Sự & Quà Tặng Doanh Nghiệp HN",
  },
  {
    fullName: "Hoàng Gia Phát — Kiosk Take-Away",
    phone: "0979445210",
    city: "Bình Dương",
    interest: "Nguồn hạt Robusta Honey rang mộc đậm vị giá xưởng",
    sourceGroup: "Hội Cà Phê Mang Đi & Xe Đẩy F&B Việt Nam",
  },
  {
    fullName: "Barista Thanh Trúc",
    phone: "0909772384",
    city: "Đà Nẵng",
    interest: "Fine Robusta & Hợp tác CTV giới thiệu hạt rang mới",
    sourceGroup: "Vietnam Barista & Specialty Coffee Network",
  },
  {
    fullName: "Anh Đức Thịnh — Studio Kiến Trúc",
    phone: "0983556129",
    city: "TP. Hồ Chí Minh",
    interest: "Đặt định kỳ 4 gói Arabica Pour-Over mỗi tháng cho văn phòng",
    sourceGroup: "Cộng đồng Yêu Cà Phê Thủ Công V60 / Cold Brew",
  },
];

export function buildAutoGrowthPosts(params: {
  fanpages: FanpageAccount[];
  existingPosts: ScheduledPost[];
  brandName: string;
  count: number;
  autoCrossShare: boolean;
  lang: Language;
}): Omit<ScheduledPost, "id" | "ownerId">[] {
  const { fanpages, existingPosts, brandName, count, autoCrossShare, lang } = params;
  const activePages = fanpages.length > 0 ? fanpages : [
    {
      id: "default-fb",
      ownerId: "local",
      name: brandName || "ROAR COFFEE®",
      platform: "facebook" as SocialPlatform,
      handle: "@roarcoffee.vn",
      followers: 24500,
      dailyViews: 18500,
      engagementRate: 6.4,
      safetyScore: 98,
      crossShareEnabled: true,
      autoInteractEnabled: true,
      status: "active" as const,
    },
  ];

  const selfOrderUrl = buildSelfOrderPortalUrl({ sku: "ROAR-ESP-G500" });
  const existingTitles = new Set(existingPosts.map((p) => p.title.toLowerCase()));

  const templates =
    lang === "vi"
      ? [
          {
            pillar: "Hậu trường xưởng rang",
            title: "Mẻ rang mới 06:30 sáng tại xưởng ROAR — vì sao hạt nghỉ 72h mới dậy hương chuẩn?",
            content: `Nhiều chủ quán hỏi vì sao cùng là Robusta Honey + Arabica Cầu Đất nhưng chiết xuất mỗi nơi lại khác hẳn.\n\nBí quyết nằm ở độ tươi sau rang và đường cong nhiệt kiểm soát từng phút tại xưởng ${brandName}.\n\n✅ Rang mới mỗi tuần — in rõ Ngày Rang & Mã Lô trên từng túi\n✅ Quét mã QR trên túi để xem công thức pha & đặt lại trong 1 chạm\n\n👉 Đặt thử ngay tại cổng tự đặt 24/7: ${selfOrderUrl}`,
            contentType: "post" as const,
            timeSlot: "08:15",
            reach: 34200,
          },
          {
            pillar: "Bài toán chi phí chủ quán B2B",
            title: "Tính nhanh giá vốn 1 ly Espresso chuẩn quán chỉ từ 3.200đ nhờ nhập thẳng xưởng rang",
            content: `Mở quán cà phê muốn giữ khách quay lại thì ly cà phê sữa đá / Espresso buổi sáng phải ĐẬM — HẬU NGỌT — KHÔNG CHÁY KHÉT.\n\nTại ${brandName}, dòng ROAR Espresso Gold thiết kế riêng cho máy pha:\n• Crema dày vàng óng, cân sữa cực mượt\n• Chiết khấu sỉ tự động 5%–10% khi lấy từ 20 gói\n• Hỗ trợ giao định kỳ 14 ngày/lần, không bao giờ lo đứt hàng\n\n👉 Nhận bảng giá sỉ & đặt mẫu thử 500g: ${selfOrderUrl}`,
            contentType: "post" as const,
            timeSlot: "11:45",
            reach: 41800,
          },
          {
            pillar: "Video ngắn kéo Follow",
            title: "[Reels 45s] Khoảnh khắc xả mẻ rang nóng hổi & test shot Espresso crema dày",
            content: `HOOK 3s: "Đừng pha cà phê rang quá 60 ngày nếu bạn muốn quán đông khách buổi sáng!"\n\nCảnh 1: Cận cảnh hạt rơi xuống mâm làm nguội bốc khói thơm.\nCảnh 2: Chiết xuất dòng Espresso sánh mịn màu cánh gián.\nCTA: Quét QR hoặc bấm link cổng đặt hạt mới rang trong ngày: ${selfOrderUrl}`,
            contentType: "short_video" as const,
            timeSlot: "19:30",
            reach: 58400,
          },
          {
            pillar: "Cộng đồng & Tương tác",
            title: "Bạn thuộc team Cà phê Phin đậm đà hay Espresso máy pha hiện đại?",
            content: `Sáng nay bạn bắt đầu ngày mới bằng ly nào? Bình luận bên dưới để ${brandName} tặng ngay công thức canh tỷ lệ nước & cỡ xay chuẩn bar!\n\nMẹo nhỏ: Đặt tại cổng tự động bạn có thể chọn sẵn 4 cỡ xay (Nguyên hạt / Pha Máy / Pha Phin / V60) — xưởng xay ngay trước khi đóng gói:\n👉 ${selfOrderUrl}`,
            contentType: "post" as const,
            timeSlot: "20:15",
            reach: 29600,
          },
          {
            pillar: "Bằng chứng xã hội & Quà tặng",
            title: "Vì sao hơn 40 quán & doanh nghiệp chọn hộp quà và hạt rang định kỳ ROAR COFFEE®?",
            content: `Không chỉ là cà phê rang mộc 100% không tẩm bơ hương liệu — mỗi túi cà phê xuất xưởng đều có Tem Truy Xuất Lô Rang riêng.\n\n• Giao hỏa tốc toàn quốc, kiểm tra hương trước khi thanh toán\n• Tích hợp mã VietQR chuyển khoản 3 giây cực tiện lợi\n👉 Trải nghiệm đặt hàng 1 chạm tại: ${selfOrderUrl}`,
            contentType: "post" as const,
            timeSlot: "12:15",
            reach: 37900,
          },
        ]
      : [
          {
            pillar: "Roastery Craft",
            title: "06:30 AM Fresh Roast Drop — Why 72h degassing transforms your morning Espresso",
            content: `Every batch at ${brandName} is stamped with its exact Roast Date & QR Traceability Code.\n\nOrder fresh beans roasted this week in 1 tap: ${selfOrderUrl}`,
            contentType: "post" as const,
            timeSlot: "08:15",
            reach: 32000,
          },
          {
            pillar: "B2B Cafe Economics",
            title: "Cut your cafe's cost per Espresso shot while upgrading crema & sweetness",
            content: `Direct roastery wholesale pricing with automatic 5%–10% volume tiers & 14-day recurring delivery.\n\nOrder a 500g sample batch: ${selfOrderUrl}`,
            contentType: "post" as const,
            timeSlot: "11:45",
            reach: 41000,
          },
          {
            pillar: "Short Video Growth",
            title: "[45s Reel] Cooling tray bean drop + golden tiger-stripe Espresso pull",
            content: `3s Hook: "Stop serving 60-day stale beans if you want morning regulars!"\n\nScan or tap to reorder fresh roasted coffee: ${selfOrderUrl}`,
            contentType: "short_video" as const,
            timeSlot: "19:30",
            reach: 54000,
          },
        ];

  const result: Omit<ScheduledPost, "id" | "ownerId">[] = [];
  const today = new Date();

  for (let i = 0; i < count; i += 1) {
    const tpl = templates[i % templates.length];
    const targetPage = activePages[i % activePages.length];
    const dateObj = new Date(today.getTime() + (i + 1) * 86_400_000);
    const dateStr = dateObj.toISOString().slice(0, 10);
    const titleVariant =
      existingTitles.has(tpl.title.toLowerCase()) ? `${tpl.title} (#${i + 1})` : tpl.title;
    existingTitles.add(titleVariant.toLowerCase());

    const satellites = autoCrossShare
      ? activePages
          .filter((p) => p.crossShareEnabled && p.name !== targetPage.name)
          .slice(0, 2)
          .map((p) => p.name)
      : [];

    result.push({
      title: titleVariant,
      content: tpl.content,
      contentType: targetPage.platform === "tiktok" ? "short_video" : tpl.contentType,
      platform: targetPage.platform,
      targetPage: targetPage.name,
      scheduledAt: `${dateStr} ${tpl.timeSlot}`,
      crossSharePages: satellites,
      status: "scheduled",
      estimatedReach: tpl.reach,
    });
  }

  return result;
}

export function discoverFreshCustomerLeads(params: {
  existingContacts: ContactLead[];
  ownerId: string;
  limit: number;
}): ContactLead[] {
  const existingPhones = new Set(params.existingContacts.map((c) => c.phone));
  return PROSPECT_POOL.filter((p) => !existingPhones.has(p.phone))
    .slice(0, Math.max(1, params.limit))
    .map((p, idx) => ({
      id: `auto-lead-${Date.now()}-${idx}`,
      ownerId: params.ownerId,
      fullName: p.fullName,
      phone: p.phone,
      city: p.city,
      interest: p.interest,
      sourceGroup: `Auto-Growth · ${p.sourceGroup}`,
      friendStatus: "discovered",
      lastInteractionSummary:
        "Tự động phát hiện từ tệp khách tiềm năng ngành F&B / Cà phê — sẵn sàng gửi lời mời giãn cách Anti-Ban.",
    }));
}

export function buildBrewGuideAndReviewMessage(
  order: RoarOrderRecord,
  voucherCode: string,
  lang: Language,
): { message: string; reorderUrl: string } {
  const reorderUrl = buildSelfOrderPortalUrl({ sku: order.sku, lot: order.batchCode });
  const grindLower = order.grindType.toLowerCase();

  let brewTipVi = "Tỷ lệ 18g cà phê chiết xuất 36ml trong 27–30 giây ở 93°C để lớp crema dày mịn.";
  let brewTipEn = "Use 18g dose → 36g yield in 27–30s at 93°C for rich syrupy crema.";

  if (grindLower.includes("phin")) {
    brewTipVi = "Dùng 25g bột cà phê, ủ nở 30ml nước sôi 95°C trong 45 giây rồi châm thêm 55ml để cốt sánh đậm.";
    brewTipEn = "Bloom 25g ground coffee with 30ml 95°C water for 45s, then pour 55ml slowly for thick phin brew.";
  } else if (grindLower.includes("v60") || grindLower.includes("pour")) {
    brewTipVi = "Tỷ lệ 1:15 (15g cà phê : 225ml nước 91°C), rót 3 nhịp đều tay trong 2 phút 30 giây để dậy hương hoa quả.";
    brewTipEn = "Brew at 1:15 ratio (15g : 225ml at 91°C) in 3 gentle pours over 2m30s for crisp floral aroma.";
  }

  const message =
    lang === "vi"
      ? `Chào ${order.customerName} ☕! Hạt ${order.productName} (Lô ${order.batchCode}) chắc đã tới tay và sẵn sàng thưởng thức rồi ạ.\n\n✨ Mẹo pha chuẩn cho cỡ "${order.grindType}": ${brewTipVi}\n\n⭐ Nếu hài lòng hương vị rang mộc ROAR COFFEE®, nhờ bạn để lại 1 đánh giá 5 sao ủng hộ xưởng nhé!\n🎁 Tặng riêng mã ${voucherCode} giảm thêm cho lần tái đặt tiếp theo trong 1 chạm:\n👉 ${reorderUrl}`
      : `Hi ${order.customerName} ☕! Your ${order.productName} (Batch ${order.batchCode}) is ready to brew.\n\n✨ Brew tip (${order.grindType}): ${brewTipEn}\n\n⭐ Love the fresh roast? A quick 5-star review helps our roastery hugely!\n🎁 Use code ${voucherCode} on your 1-tap reorder:\n👉 ${reorderUrl}`;

  return { message, reorderUrl };
}

export function syncPostDeliveryCareQueue(
  orders: RoarOrderRecord[],
  existingCare: PostDeliveryCareRecord[],
  voucherCode: string,
  lang: Language,
): PostDeliveryCareRecord[] {
  const existingByOrderId = new Set(existingCare.map((c) => c.orderId));
  const additions: PostDeliveryCareRecord[] = [];

  for (const order of orders) {
    if (order.status !== "completed" && order.status !== "shipping") continue;
    if (existingByOrderId.has(order.id)) continue;
    const { message, reorderUrl } = buildBrewGuideAndReviewMessage(order, voucherCode, lang);
    additions.push({
      id: `care-${order.id}`,
      orderId: order.id,
      orderCode: order.orderCode,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      sku: order.sku,
      grindType: order.grindType,
      brewGuideMessage: message,
      reorderUrl,
      status: "ready",
    });
  }

  return [...additions, ...existingCare];
}
