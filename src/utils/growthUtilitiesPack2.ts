// Growth Utilities Pack 2 — Zero-Data-Loss Additive Engines:
// 1. Viral Hook & Script Library across 6 Industries (F&B, Fashion, Beauty/Spa, Real Estate, Home/Tech, B2B)
// 2. Structured Video AI Script Generator (Topic + Word Count + Context Tone + Language + Duration)
// 3. Team Content Review & Approval Queue (Submit -> Manager Review -> Approve to Scheduler / Request Revision)

import type { SocialPlatform } from "../types/app";

export const CUSTOM_HOOKS_KEY = "socialflow_custom_hooks_v1";
export const APPROVAL_QUEUE_KEY = "socialflow_approval_queue_v1";
export const APPROVAL_QUEUE_UPDATED_EVENT = "socialflow:approval-queue-updated";
export const VIDEO_STUDIO_INJECT_EVENT = "socialflow:inject-video-script";

export type HookIndustry =
  | "fnb"
  | "fashion"
  | "beauty"
  | "realestate"
  | "home-tech"
  | "b2b";

export type HookGoal = "reach" | "sales" | "story" | "trend";

export interface ViralHookItem {
  id: string;
  industry: HookIndustry;
  goal: HookGoal;
  hookHeadline: string;
  priceBadge: string;
  scriptLines: string[];
  ctaFooter: string;
  estDurationSec: number;
  isCustom?: boolean;
}

export const INDUSTRY_LABELS: Record<HookIndustry, string> = {
  fnb: "F&B & Cà Phê",
  fashion: "Thời Trang & Phụ Kiện",
  beauty: "Mỹ Phẩm & Spa",
  realestate: "Bất Động Sản & Nội Thất",
  "home-tech": "Gia Dụng & Công Nghệ",
  b2b: "B2B & Dịch Vụ / Đào Tạo",
};

export const GOAL_LABELS: Record<HookGoal, string> = {
  reach: "Kéo View Tự Nhiên",
  sales: "Chốt Đơn Nhanh",
  story: "Kể Chuyện Thương Hiệu",
  trend: "Bắt Trend / Review",
};

export const VIRAL_HOOK_SEEDS: ViralHookItem[] = [
  // F&B
  {
    id: "hk-fnb-1",
    industry: "fnb",
    goal: "reach",
    hookHeadline: "Đừng pha cà phê bằng nước sôi 100 độ nếu bạn muốn ly đậm vị không khét!",
    priceBadge: "MẸO PHA NGON",
    scriptLines: [
      "Nhiều người tưởng nước càng sôi pha cà phê càng thơm, nhưng sự thật hoàn toàn ngược lại.",
      "Nhiệt độ chuẩn nhất chỉ từ 92 đến 96 độ để giữ trọn hương thơm tự nhiên của hạt rang mộc.",
      "Thử áp dụng ngay sáng mai và nhắn bên dưới xem vị khác biệt thế nào nha!",
    ],
    ctaFooter: "Bấm Link Bio nhận công thức pha chuẩn quán",
    estDurationSec: 25,
  },
  {
    id: "hk-fnb-2",
    industry: "fnb",
    goal: "sales",
    hookHeadline: "Chỉ 4.000đ một ly cà phê rang mộc nguyên chất ngay tại nhà — tin được không?",
    priceBadge: "CHỈ TỪ 149.000đ",
    scriptLines: [
      "Mỗi sáng tốn 35 nghìn mua cà phê ngoài tiệm, một tháng hết hơn 1 triệu đồng.",
      "Gói 500g rang mới trong tuần pha được gần 35 ly đậm đà, thơm lừng cả văn phòng.",
      "Đặt combo 2 gói hôm nay được tặng phin inox và hỗ trợ giao nhanh tận nơi.",
    ],
    ctaFooter: "Bấm Link Bio đặt combo ưu đãi ngay hôm nay",
    estDurationSec: 30,
  },
  {
    id: "hk-fnb-3",
    industry: "fnb",
    goal: "story",
    hookHeadline: "5 giờ sáng trong xưởng rang: Tại sao chúng mình kiên quyết bỏ hạt lỗi bằng tay?",
    priceBadge: "HẬU TRƯỜNG",
    scriptLines: [
      "Chỉ cần lẫn 3 hạt cháy hoặc sâu, cả mẻ cà phê sẽ bị chát gắt cổ họng.",
      "Mỗi sáng tụi mình nhặt thủ công từng mẻ trước khi đóng túi van một chiều.",
      "Làm kỹ mất công hơn, nhưng khách uống một lần là nhớ mãi và quay lại suốt cả năm.",
    ],
    ctaFooter: "Theo dõi kênh để xem hành trình hạt rang sạch",
    estDurationSec: 30,
  },
  {
    id: "hk-fnb-4",
    industry: "fnb",
    goal: "trend",
    hookHeadline: "Review quán cà phê view chill giữa lòng thành phố mà chưa tới 45k một ly!",
    priceBadge: "REVIEW THỰC TẾ",
    scriptLines: [
      "Bước vào là nghe mùi cà phê rang xay thơm dịu, góc nào giơ máy lên cũng có ảnh đẹp.",
      "Điểm cộng lớn nhất là wifi khỏe, nhiều ổ điện và đồ uống ít ngọt cực kỳ dễ uống.",
      "Lưu lại ngay cuối tuần rủ bạn thân ghé check-in nhé!",
    ],
    ctaFooter: "Lưu video & xem địa chỉ tại trang cá nhân",
    estDurationSec: 20,
  },
  // Fashion
  {
    id: "hk-fas-1",
    industry: "fashion",
    goal: "sales",
    hookHeadline: "Cao dưới 1m58 mặc mẫu này tự động hack thêm 5cm cực gọn dáng!",
    priceBadge: "GIẢM 25% HÔM NAY",
    scriptLines: [
      "Bí quyết nằm ở phần cạp cao chiết eo và đường ly dọc giúp đôi chân trông dài hẳn ra.",
      "Chất vải đứng phom, ngồi làm việc cả ngày không nhăn nhàu khó chịu.",
      "Đủ size từ S đến XL, hỗ trợ đổi size miễn phí nếu mặc chưa vừa ý.",
    ],
    ctaFooter: "Bấm Link Bio xem đủ bảng màu & đặt ngay",
    estDurationSec: 25,
  },
  {
    id: "hk-fas-2",
    industry: "fashion",
    goal: "reach",
    hookHeadline: "3 lỗi phối đồ công sở khiến bạn trông già hơn 5 tuổi mà ít ai để ý!",
    priceBadge: "TIPS PHỐI ĐỒ",
    scriptLines: [
      "Lỗi đầu tiên là chọn áo quá rộng đi kèm quần ống suông mà không sơ vin gọn gàng.",
      "Lỗi thứ hai là phối quá 3 tông màu chói trên cùng một bộ trang phục.",
      "Chỉ cần giữ 2 màu trung tính và 1 điểm nhấn phụ kiện là tổng thể sang ngay lập tức.",
    ],
    ctaFooter: "Theo dõi để nhận thêm 10 công thức phối đồ đi làm",
    estDurationSec: 30,
  },
  {
    id: "hk-fas-3",
    industry: "fashion",
    goal: "story",
    hookHeadline: "Mất 14 lần chỉnh rập chỉ để chiếc áo sơ mi không bị hở cúc ngực!",
    priceBadge: "THIẾT KẾ RIÊNG",
    scriptLines: [
      "Chị em đi làm chắc chắn từng khó chịu vì áo sơ mi đẹp nhưng cứ ngồi xuống là bị hở.",
      "Đội thiết kế bên mình bổ sung khuy bấm ẩn tinh tế và chọn vải cotton mát nhẹ.",
      "Mặc từ sáng tới tối vẫn tự tin, lịch sự trong mọi cuộc họp.",
    ],
    ctaFooter: "Xem chi tiết sản phẩm tại giỏ hàng Bio",
    estDurationSec: 25,
  },
  // Beauty & Spa
  {
    id: "hk-bea-1",
    industry: "beauty",
    goal: "reach",
    hookHeadline: "Bôi kem chống nắng đủ 2 đốt ngón tay nhưng vẫn sạm da? Kiểm tra ngay bước này!",
    priceBadge: "CHĂM DA CHUẨN",
    scriptLines: [
      "Nhiều bạn bôi kem chống nắng xong ra đường ngay mà không chờ 15 phút để màng lọc ổn định.",
      "Hoặc chỉ bôi 1 lần buổi sáng trong khi ngồi cạnh cửa sổ cả ngày dài.",
      "Chỉ cần dặm lại nhẹ buổi trưa và làm sạch kỹ buổi tối, làn da sẽ sáng khỏe hơn rõ rệt.",
    ],
    ctaFooter: "Lưu ngay lịch chăm da tối giản tại Bio",
    estDurationSec: 30,
  },
  {
    id: "hk-bea-2",
    industry: "beauty",
    goal: "sales",
    hookHeadline: "Son kem lì màu đỏ gạch tôn da cực đỉnh, ăn uống nhẹ vẫn giữ màu đẹp!",
    priceBadge: "CHỈ 199.000đ",
    scriptLines: [
      "Chất son mịn như nhung, lướt nhẹ một đường đã lên chuẩn màu không gây khô môi.",
      "Tông đỏ gạch cực kỳ dễ dùng, mặt mộc đánh lòng môi cũng tươi tắn ngay tức thì.",
      "Ưu đãi giao nhanh trong ngày kèm quà tặng son dưỡng cho đơn đặt sớm hôm nay.",
    ],
    ctaFooter: "Bấm Link Bio chọn màu son hợp tông da bạn",
    estDurationSec: 25,
  },
  {
    id: "hk-bea-3",
    industry: "beauty",
    goal: "story",
    hookHeadline: "Liệu trình 45 phút thư giãn cổ vai gáy giúp dân văn phòng ngủ sâu hơn rõ rệt!",
    priceBadge: "ƯU ĐÃI TRẢI NGHIỆM",
    scriptLines: [
      "Ngồi máy tính 8 tiếng mỗi ngày khiến vai gáy căng cứng và hay đau đầu cuối chiều.",
      "Không gian spa yên tĩnh, tinh dầu thảo mộc dịu nhẹ giúp cơ thể thả lỏng hoàn toàn.",
      "Đặt lịch trước qua Bio để được giữ khung giờ riêng không phải chờ đợi.",
    ],
    ctaFooter: "Đặt lịch trải nghiệm ưu đãi tại Link Bio",
    estDurationSec: 25,
  },
  // Real Estate & Interior
  {
    id: "hk-re-1",
    industry: "realestate",
    goal: "trend",
    hookHeadline: "Căn hộ 55m2 thiết kế kiểu Nhật: Nhỏ nhưng rộng bất ngờ nhờ 3 chi tiết này!",
    priceBadge: "REVIEW NHÀ ĐẸP",
    scriptLines: [
      "Điểm thông minh đầu tiên là hệ tủ kịch trần âm tường giấu gọn toàn bộ đồ đạc.",
      "Phòng khách nối liền ban công đón gió tự nhiên giúp không gian luôn sáng và thoáng.",
      "Tổng chi phí hoàn thiện nội thất cực hợp lý cho gia đình trẻ mới ra ở riêng.",
    ],
    ctaFooter: "Bấm Bio nhận bản vẽ bố trí & bảng dự toán",
    estDurationSec: 30,
  },
  {
    id: "hk-re-2",
    industry: "realestate",
    goal: "reach",
    hookHeadline: "5 điều bắt buộc kiểm tra trên sổ hồng trước khi đặt cọc mua nhà lần đầu!",
    priceBadge: "KIẾN THỨC NHÀ ĐẤT",
    scriptLines: [
      "Đừng chỉ nhìn nhà đẹp mà bỏ qua thông tin quy hoạch lộ giới và diện tích công nhận.",
      "Kiểm tra kỹ tình trạng thế chấp và đối chiếu ranh đất thực tế với bản vẽ.",
      "Lưu lại video này để đi xem nhà cùng gia đình cho thật an tâm nhé!",
    ],
    ctaFooter: "Nhận bộ checklist mua nhà an toàn tại Bio",
    estDurationSec: 30,
  },
  // Home & Tech
  {
    id: "hk-ht-1",
    industry: "home-tech",
    goal: "sales",
    hookHeadline: "Bình giữ nhiệt cho dân văn phòng: Giữ đá lạnh 12 tiếng không đọng sương ra bàn!",
    priceBadge: "CHỈ 169.000đ",
    scriptLines: [
      "Lõi inox 304 an toàn sức khỏe, miệng bình rộng dễ cho đá và vệ sinh cực nhanh.",
      "Nắp bật một tay tiện lợi khi lái xe hoặc làm việc, không lo đổ nước ra laptop.",
      "Đang có chương trình khắc tên theo yêu cầu và giao nhanh toàn quốc hôm nay.",
    ],
    ctaFooter: "Bấm Link Bio chọn màu & đặt khắc tên ngay",
    estDurationSec: 25,
  },
  {
    id: "hk-ht-2",
    industry: "home-tech",
    goal: "trend",
    hookHeadline: "Món đồ dưới 200k giúp góc bàn làm việc gọn gàng gấp 3 lần chỉ sau 5 phút!",
    priceBadge: "GÓC SETUP GỌN",
    scriptLines: [
      "Trước đây dây sạc, củ sạc và sổ tay bày bừa khắp mặt bàn nhìn cực kỳ rối mắt.",
      "Gắn kệ đa năng này lên là có chỗ đặt màn hình ngang tầm mắt đỡ mỏi cổ hẳn.",
      "Mức giá sinh viên nhưng độ hoàn thiện cực chắc chắn, dùng bền nhiều năm.",
    ],
    ctaFooter: "Xem chi tiết sản phẩm tại Link Bio",
    estDurationSec: 20,
  },
  // B2B & Services
  {
    id: "hk-b2b-1",
    industry: "b2b",
    goal: "reach",
    hookHeadline: "Tại sao 80% chủ shop đăng bài đều mỗi ngày nhưng vẫn lẹt đẹt vài chục view?",
    priceBadge: "CHIẾN LƯỢC KÊNH",
    scriptLines: [
      "Vấn đề không nằm ở việc bạn lười đăng, mà ở 3 giây đầu tiên chưa đủ giữ chân người xem.",
      "Chỉ cần đổi mở đầu bằng một nỗi đau cụ thể và thêm phụ đề rõ chữ dễ đọc khi tắt tiếng.",
      "Áp dụng quy trình kéo view chéo đa kênh giúp lượt tiếp cận tự nhiên tăng rõ rệt.",
    ],
    ctaFooter: "Trải nghiệm công cụ quản trị đa kênh tại Bio",
    estDurationSec: 30,
  },
  {
    id: "hk-b2b-2",
    industry: "b2b",
    goal: "sales",
    hookHeadline: "Tiết kiệm 15 triệu tiền thuê dựng video mỗi tháng cho chủ shop vừa và nhỏ!",
    priceBadge: "GIẢI PHÁP TỐI ƯU",
    scriptLines: [
      "Chỉ cần có sẵn ảnh hoặc clip quay bằng điện thoại, bạn tự ghép phụ đề và giọng đọc trong 2 phút.",
      "Tích hợp sẵn CRM gom bình luận, mã giảm giá và tạo đơn in phiếu giao hàng đồng bộ.",
      "Đăng ký dùng thử ngay hôm nay để trải nghiệm trọn bộ quy trình tự động hóa.",
    ],
    ctaFooter: "Bấm Link Bio nhận ưu đãi dùng thử 7 ngày",
    estDurationSec: 30,
  },
];

export const QUICK_VIDEO_IDEAS = [
  "Giới thiệu bình giữ nhiệt cho dân văn phòng",
  "5 mẹo tiết kiệm tiền cho sinh viên",
  "Vì sao nên uống đủ nước mỗi ngày",
  "Review quán cà phê view đẹp & giá hợp lý",
  "Giới thiệu son kem lì màu đỏ gạch giá 199k",
  "Bí quyết xây kênh bán hàng tự nhiên cho chủ shop",
];

export function loadAllViralHooks(): ViralHookItem[] {
  if (typeof window === "undefined") return VIRAL_HOOK_SEEDS;
  try {
    const raw = window.localStorage.getItem(CUSTOM_HOOKS_KEY);
    const custom = raw ? (JSON.parse(raw) as ViralHookItem[]) : [];
    return [...(Array.isArray(custom) ? custom : []), ...VIRAL_HOOK_SEEDS];
  } catch {
    return VIRAL_HOOK_SEEDS;
  }
}

export function saveCustomHook(item: Omit<ViralHookItem, "id" | "isCustom">): ViralHookItem[] {
  const newItem: ViralHookItem = {
    ...item,
    id: `hk-custom-${Date.now()}`,
    isCustom: true,
  };
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(CUSTOM_HOOKS_KEY);
      const custom = raw ? (JSON.parse(raw) as ViralHookItem[]) : [];
      const next = [newItem, ...(Array.isArray(custom) ? custom : [])].slice(0, 40);
      window.localStorage.setItem(CUSTOM_HOOKS_KEY, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }
  return loadAllViralHooks();
}

export function deleteCustomHook(id: string): ViralHookItem[] {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(CUSTOM_HOOKS_KEY);
      const custom = raw ? (JSON.parse(raw) as ViralHookItem[]) : [];
      const next = (Array.isArray(custom) ? custom : []).filter((h) => h.id !== id);
      window.localStorage.setItem(CUSTOM_HOOKS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return loadAllViralHooks();
}

// ============================================================================
// 2. AI VIDEO SCRIPT GENERATOR (Matches Modal: Chủ đề + Số từ + Ngữ cảnh + Ngôn ngữ + Thời lượng)
// ============================================================================

export type ScriptContextTone =
  | "trang-trong"
  | "ban-hang"
  | "ke-chuyen"
  | "review"
  | "kien-thuc";

export interface GeneratedVideoScriptResult {
  hookHeadline: string;
  subtitleLines: string[];
  ctaFooter: string;
  estimatedWords: number;
}

export function generateStructuredVideoScript(params: {
  topic: string;
  wordCount: number;
  context: ScriptContextTone;
  language: "vi" | "en";
  durationSec: number;
}): GeneratedVideoScriptResult {
  const cleanTopic = params.topic.trim() || "Sản phẩm nổi bật hôm nay";
  const targetLines = Math.max(3, Math.min(18, Math.round(params.durationSec / 6)));

  if (params.language === "en") {
    const baseLines = [
      `Stop scrolling — here is what makes ${cleanTopic} stand out right now.`,
      `Most people overlook the small details that save both time and money every single day.`,
      `With a clean design and reliable everyday quality, ${cleanTopic} fits seamlessly into your routine.`,
      `Thousands of buyers switched after trying it once and noticed the difference immediately.`,
      `Ready to upgrade? Tap the link in bio today for the latest seasonal offer!`,
    ];
    const extra = [
      `Step one: focus on consistent quality rather than chasing short-lived hype.`,
      `Step two: compare the real value you get over 30 days of daily use.`,
      `Best of all, shipping is fast and customer support answers within minutes.`,
      `Save this video so you can come back whenever you need a quick reminder.`,
    ];
    const out = [...baseLines];
    let idx = 0;
    while (out.length < targetLines) {
      out.splice(out.length - 1, 0, extra[idx % extra.length]);
      idx += 1;
    }
    return {
      hookHeadline: `${cleanTopic}: Why Everyone Is Talking About It`,
      subtitleLines: out.slice(0, targetLines),
      ctaFooter: "Tap Link in Bio to Order Today",
      estimatedWords: out.join(" ").split(/\s+/).length,
    };
  }

  const toneTemplates: Record<
    ScriptContextTone,
    { hook: string; body: string[]; extras: string[]; cta: string }
  > = {
    "trang-trong": {
      hook: `Khám phá giải pháp tối ưu với ${cleanTopic}`,
      body: [
        `Kính chào quý khách, hôm nay chúng tôi giới thiệu chi tiết về ${cleanTopic}.`,
        `Được hoàn thiện tỉ mỉ từ khâu tuyển chọn nguyên liệu đến quy trình kiểm định chất lượng nghiêm ngặt.`,
        `Sản phẩm mang lại trải nghiệm ổn định, tiết kiệm thời gian và nâng tầm hiệu quả sử dụng hàng ngày.`,
        `Liên hệ ngay qua đường dẫn tại trang cá nhân để nhận tư vấn chi tiết và ưu đãi dành riêng cho bạn.`,
      ],
      extras: [
        `Mỗi chi tiết đều được tối ưu dựa trên phản hồi thực tế của hàng nghìn khách hàng trên toàn quốc.`,
        `Chính sách bảo hành minh bạch và hỗ trợ giao hàng nhanh giúp quý khách hoàn toàn an tâm.`,
        `Đây là lựa chọn đáng cân nhắc cho cả nhu cầu cá nhân lẫn quà tặng đối tác chuyên nghiệp.`,
      ],
      cta: "Xem thông tin chi tiết & đặt hàng tại Link Bio",
    },
    "ban-hang": {
      hook: `${cleanTopic} — Đừng bỏ lỡ ưu đãi cực tốt hôm nay!`,
      body: [
        `Ai đang tìm ${cleanTopic} chất lượng mà giá hợp lý thì dừng lại xem hết video này nhé!`,
        `Điểm ăn tiền nhất là thiết kế thực dụng, dùng sướng ngay từ lần đầu mà cực kỳ bền bỉ.`,
        `Nhiều khách đặt thử một lần xong quay lại mua thêm cho cả gia đình và đồng nghiệp.`,
        `Hôm nay đang có mã giảm giá kèm hỗ trợ giao nhanh tận nơi — bấm Link Bio chốt đơn ngay kẻo hết suất!`,
      ],
      extras: [
        `Kiểm tra hàng thoải mái trước khi nhận, hỗ trợ đổi trả linh hoạt nếu chưa ưng ý.`,
        `Số lượng ưu đãi trong ngày có hạn nên bạn tranh thủ đặt sớm để giữ mức giá tốt nhất.`,
        `Bình luận ngay bên dưới hoặc bấm vào Bio để xem đủ phiên bản đang còn sẵn kho.`,
      ],
      cta: "Bấm Link Bio nhận ưu đãi & đặt hàng ngay",
    },
    "ke-chuyen": {
      hook: `Câu chuyện thật đằng sau ${cleanTopic}`,
      body: [
        `Trước đây mình từng mất rất nhiều thời gian loay hoay cho đến khi biết đến ${cleanTopic}.`,
        `Ban đầu cũng hơi phân vân, nhưng khi tự tay trải nghiệm từng chi tiết nhỏ mới thấy sự khác biệt rõ rệt.`,
        `Mọi thứ trở nên nhẹ nhàng, gọn gàng và truyền cảm hứng hơn hẳn trong nhịp sống bận rộn mỗi ngày.`,
        `Nếu bạn cũng đang tìm một thay đổi tích cực như vậy, hãy lưu lại video và trải nghiệm thử nhé!`,
      ],
      extras: [
        `Có những điều tưởng chừng rất nhỏ nhưng lại quyết định sự thoải mái suốt cả ngày dài.`,
        `Đó cũng là lý do tụi mình luôn chia sẻ thật lòng những gì đã kiểm chứng kỹ càng.`,
        `Cảm ơn bạn đã lắng nghe đến giây này, hẹn gặp lại ở video tiếp theo nhé.`,
      ],
      cta: "Theo dõi kênh & xem chi tiết tại Link Bio",
    },
    review: {
      hook: `Review thật lòng ${cleanTopic} sau 7 ngày dùng thực tế!`,
      body: [
        `Hôm nay mình đánh giá nhanh ưu và nhược điểm của ${cleanTopic} để bạn dễ quyết định.`,
        `Điểm cộng lớn là độ hoàn thiện sắc nét, đúng mô tả và mang lại trải nghiệm vượt tầm giá.`,
        `Một lưu ý nhỏ là bạn nên chọn đúng phiên bản phù hợp nhu cầu để tận dụng tối đa công năng.`,
        `Tổng kết chấm 9 trên 10 — rất xứng đáng để thử, thông tin chi tiết mình để sẵn ở Bio nha!`,
      ],
      extras: [
        `Mình đã so sánh với hai lựa chọn phổ biến khác và thấy mẫu này tối ưu chi phí hơn hẳn.`,
        `Cảm giác cầm nắm và sử dụng hàng ngày rất dễ chịu, không bị lỗi vặt khó chịu.`,
        `Bạn nào đã dùng rồi hãy bình luận cảm nhận bên dưới để mọi người cùng tham khảo nhé.`,
      ],
      cta: "Xem sản phẩm đã review tại Link Bio",
    },
    "kien-thuc": {
      hook: `3 điều quan trọng nhất về ${cleanTopic} ít người chia sẻ!`,
      body: [
        `Nếu bạn muốn làm chủ ${cleanTopic} nhanh hơn, hãy nắm vững 3 nguyên tắc cốt lõi sau.`,
        `Thứ nhất, luôn tập trung vào giá trị thực tế và nhu cầu cụ thể thay vì chạy theo số đông.`,
        `Thứ hai, duy trì thói quen kiểm tra và tối ưu đều đặn mỗi tuần để thấy kết quả rõ rệt.`,
        `Thứ ba, lưu lại video này và áp dụng ngay hôm nay — đừng quên theo dõi để xem phần tiếp theo!`,
      ],
      extras: [
        `Rất nhiều người bỏ cuộc sớm chỉ vì thiếu một quy trình đơn giản, dễ thực hiện mỗi ngày.`,
        `Khi làm đúng ngay từ đầu, bạn tiết kiệm được cả thời gian lẫn chi phí thử sai.`,
        `Để lại câu hỏi của bạn bên dưới, mình sẽ làm video giải đáp chi tiết nhất.`,
      ],
      cta: "Lưu video & nhận tài liệu chi tiết tại Bio",
    },
  };

  const tpl = toneTemplates[params.context] || toneTemplates["ban-hang"];
  const lines = [...tpl.body];
  let extraIdx = 0;
  while (lines.length < targetLines) {
    lines.splice(lines.length - 1, 0, tpl.extras[extraIdx % tpl.extras.length]);
    extraIdx += 1;
  }

  // Respect requested wordCount approximate expansion if user asked for longer script (e.g. >= 250 words)
  while (lines.join(" ").split(/\s+/).length < Math.min(params.wordCount, 450) && lines.length < 18) {
    lines.splice(lines.length - 1, 0, tpl.extras[extraIdx % tpl.extras.length]);
    extraIdx += 1;
  }

  return {
    hookHeadline: tpl.hook,
    subtitleLines: lines,
    ctaFooter: tpl.cta,
    estimatedWords: lines.join(" ").split(/\s+/).length,
  };
}

// ============================================================================
// 3. TEAM CONTENT REVIEW & APPROVAL QUEUE
// ============================================================================

export type ApprovalStatus = "pending" | "approved" | "revision_requested";

export interface TeamApprovalItem {
  id: string;
  title: string;
  content: string;
  platform: SocialPlatform;
  contentType: "short_video" | "post" | "series";
  submittedBy: string;
  submittedAt: string;
  durationLabel?: string;
  policyScore: number;
  status: ApprovalStatus;
  reviewerNote?: string;
  reviewedAt?: string;
}

const SEED_APPROVAL_ITEMS: TeamApprovalItem[] = [
  {
    id: "apr-seed-1",
    title: "Video 9:16 — Review Bình Giữ Nhiệt Dân Văn Phòng (30s)",
    content:
      "Giữ đá lạnh 12 tiếng không đọng sương ra bàn làm việc. Lõi inox 304 an toàn sức khỏe, tặng khắc tên miễn phí cho đơn đặt hôm nay tại Link Bio!",
    platform: "tiktok",
    contentType: "short_video",
    submittedBy: "Minh Anh (Content)",
    submittedAt: "Hôm nay · 09:15",
    durationLabel: "00:30",
    policyScore: 100,
    status: "pending",
  },
  {
    id: "apr-seed-2",
    title: "Bài Facebook — 3 Mẹo Pha Cà Phê Rang Mộc Không Khét",
    content:
      "Nhiều người nghĩ nước sôi 100 độ pha cà phê mới đậm, nhưng nhiệt độ lý tưởng chỉ từ 92–96 độ C để giữ trọn hương thơm tự nhiên của hạt rang mộc Cầu Đất.",
    platform: "facebook",
    contentType: "post",
    submittedBy: "Quốc Bảo (Editor)",
    submittedAt: "Hôm nay · 10:05",
    policyScore: 100,
    status: "pending",
  },
];

export function loadApprovalQueue(): TeamApprovalItem[] {
  if (typeof window === "undefined") return SEED_APPROVAL_ITEMS;
  try {
    const raw = window.localStorage.getItem(APPROVAL_QUEUE_KEY);
    if (!raw) return SEED_APPROVAL_ITEMS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as TeamApprovalItem[])
      : SEED_APPROVAL_ITEMS;
  } catch {
    return SEED_APPROVAL_ITEMS;
  }
}

export function saveApprovalQueue(items: TeamApprovalItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(APPROVAL_QUEUE_KEY, JSON.stringify(items.slice(0, 60)));
    window.dispatchEvent(new CustomEvent(APPROVAL_QUEUE_UPDATED_EVENT));
  } catch {
    // ignore
  }
}

export function submitItemToApprovalQueue(
  draft: Omit<TeamApprovalItem, "id" | "submittedAt" | "status">,
): TeamApprovalItem[] {
  const existing = loadApprovalQueue();
  const nextItem: TeamApprovalItem = {
    ...draft,
    id: `apr-${Date.now()}`,
    submittedAt: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
    status: "pending",
  };
  const next = [nextItem, ...existing];
  saveApprovalQueue(next);
  return next;
}
