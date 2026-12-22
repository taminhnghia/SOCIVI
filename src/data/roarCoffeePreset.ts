import type {
  AutomationScenario,
  ContactLead,
  FanpageAccount,
  PersonaProfile,
  ScheduledPost,
} from "../types/app";

export const ROAR_COFFEE_PERSONA: PersonaProfile = {
  name: "ROAR COFFEE®",
  roleTitle: "Khơi Bản Lĩnh. Đậm Chất Riêng · roarcoffee.vn",
  tone: "Bản lĩnh, am hiểu sâu hạt cà phê Tây Nguyên (Đắk Lắk, Cầu Đất, Sơn La), chia sẻ thực chiến, gần gũi và sắc nét.",
  writingPrinciples:
    "Mở đầu bằng tình huống thực tế của người gu cà phê đậm hoặc chủ quán F&B; ưu tiên trao mẹo pha chế (Phin, Espresso 9-bar, V60, Cold Brew) và kiến thức rang mộc trước, khéo léo dẫn về roarcoffee.vn mà không bán hàng thô.",
  memoryNotes: [
    "Thế mạnh lõi: 27-SKU hạt nhân xanh (S14/S16/S18 Natural, Honey, Washed) và các dòng rang mộc ROAR Espresso, Espresso Gold, Robusta House Blend, Arabica Cầu Đất, Drip Bag & Hộp quà doanh nghiệp.",
    "Khách B2C thích công thức pha Phin/Espresso đậm gu tại nhà; khách B2B/HORECA quan tâm giá sỉ ổn định, mẫu thử và gia công OEM.",
    "Website chính thức: https://www.roarcoffee.vn · Hotline/B2B: b2b@roarcoffee.vn",
  ],
};

export function createRoarCoffeePreset(ownerId: string): {
  persona: PersonaProfile;
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  contacts: ContactLead[];
  scenarios: AutomationScenario[];
} {
  const fanpages: FanpageAccount[] = [
    {
      id: "fp-roar-main",
      ownerId,
      name: "ROAR COFFEE® Vietnam",
      platform: "facebook",
      handle: "@roarcoffee.vn",
      followers: 42800,
      dailyViews: 31500,
      engagementRate: 6.8,
      safetyScore: 99,
      crossShareEnabled: true,
      autoInteractEnabled: true,
      status: "active",
    },
    {
      id: "fp-roar-b2c",
      ownerId,
      name: "Nghiện Cà Phê Rang Mộc",
      platform: "facebook",
      handle: "@nghiencapherangmoc",
      followers: 68400,
      dailyViews: 49200,
      engagementRate: 7.9,
      safetyScore: 98,
      crossShareEnabled: true,
      autoInteractEnabled: true,
      status: "active",
    },
    {
      id: "fp-roar-b2b",
      ownerId,
      name: "Giải Pháp Nguồn Cà Phê Chủ Quán",
      platform: "facebook",
      handle: "@nguoncaphechuquan",
      followers: 29100,
      dailyViews: 22400,
      engagementRate: 6.4,
      safetyScore: 98,
      crossShareEnabled: true,
      autoInteractEnabled: true,
      status: "active",
    },
    {
      id: "fp-roar-tiktok",
      ownerId,
      name: "ROAR Coffee Lab & Brew",
      platform: "tiktok",
      handle: "@roarcoffee.lab",
      followers: 91200,
      dailyViews: 78600,
      engagementRate: 8.6,
      safetyScore: 99,
      crossShareEnabled: true,
      autoInteractEnabled: true,
      status: "active",
    },
    {
      id: "fp-roar-group",
      ownerId,
      name: "Hội Chủ Quán & Gu Cà Phê Đậm Việt Nam",
      platform: "group",
      handle: "fb.com/groups/gucaphedamvn",
      followers: 53600,
      dailyViews: 26800,
      engagementRate: 9.2,
      safetyScore: 96,
      crossShareEnabled: true,
      autoInteractEnabled: true,
      status: "warmup",
    },
  ];

  const posts: ScheduledPost[] = [
    {
      id: "roar-post-01",
      ownerId,
      title: "3 lỗi pha Phin buổi sáng khiến cà phê rang mộc Cầu Đất bị đắng khét mất hậu ngọt",
      content:
        "Nhiều anh em mua hạt rang mộc xịn nhưng pha Phin vẫn thấy gắt cổ. Thực tế 80% do 3 chi tiết nhỏ: nhiệt nước quá 96°C, nén gài quá chặt làm tắc dòng chảy, và bỏ qua 30 giây ủ nở (bloom).\n\nThử đổi đúng tỷ lệ 25g bột – 95ml nước 92°C với dòng ROAR House Blend, lớp crema nâu cánh gián và hậu ngọt dịu hiện ra ngay từ giọt đầu tiên.\n\nAnh em đang pha tỷ lệ bao nhiêu gam mỗi sáng? Bình luận bên dưới ROAR gửi tặng bảng tỷ lệ pha chuẩn Coffee Lab tại roarcoffee.vn nhé!",
      contentType: "image_series",
      platform: "facebook",
      targetPage: "Nghiện Cà Phê Rang Mộc",
      scheduledAt: "2026-12-04 07:30",
      crossSharePages: ["ROAR COFFEE® Vietnam", "Hội Chủ Quán & Gu Cà Phê Đậm Việt Nam"],
      status: "scheduled",
      estimatedReach: 44800,
    },
    {
      id: "roar-post-02",
      ownerId,
      title: "Video 45s: Chiết xuất Espresso 9-bar chuẩn gu Việt với ROAR Espresso Gold",
      content:
        "[Hook 0-3s] Tại sao ly cà phê sữa đá quán đông khách luôn thơm dày dù tan đá?\nBí mật nằm ở tỷ lệ phối trộn Robusta Honey Đắk Lắk và Arabica Cầu Đất rang chuẩn hồ sơ nhiệt.\nXem trọn 4 bước cân chỉnh áp suất 9-bar và nhận mẫu thử B2B tại roarcoffee.vn!",
      contentType: "short_video",
      platform: "tiktok",
      targetPage: "ROAR Coffee Lab & Brew",
      scheduledAt: "2026-12-04 12:15",
      crossSharePages: ["ROAR COFFEE® Vietnam", "Giải Pháp Nguồn Cà Phê Chủ Quán"],
      status: "scheduled",
      estimatedReach: 79400,
    },
    {
      id: "roar-post-03",
      ownerId,
      title: "Chủ quán mở mới cần biết: Ma trận 27 dòng nhân xanh S14–S18 & cách giữ ổn định giá vốn",
      content:
        "Giá cà phê Tây Nguyên biến động liên tục khiến nhiều chủ quán đau đầu chọn nguồn rang ổn định. Tại ROAR COFFEE®, chúng tôi phân tách rõ 27-SKU nhân xanh (Natural, Honey, Washed) và hỗ trợ phối trộn riêng (OEM/Private Label) đúng gu từng khu vực.\n\nChủ quán cần bảng giá sỉ HORECA & set mẫu thử 3 dòng bán chạy nhất cứ để lại bình luận 'MẪU THỬ' hoặc truy cập roarcoffee.vn nhé!",
      contentType: "post",
      platform: "facebook",
      targetPage: "Giải Pháp Nguồn Cà Phê Chủ Quán",
      scheduledAt: "2026-12-04 19:30",
      crossSharePages: ["ROAR COFFEE® Vietnam"],
      status: "pending_approval",
      estimatedReach: 34200,
    },
    {
      id: "roar-post-04",
      ownerId,
      title: "Hộp Quà Doanh Nghiệp ROAR Reserve: Khơi Bản Lĩnh — Đậm Chất Riêng",
      content:
        "Tặng đối tác một món quà họ thực sự dùng mỗi sáng và nhớ đến thương hiệu bạn mỗi ngày. Bộ quà tặng ROAR Signature Reserve kết hợp hạt rang mộc đặc sản & Drip Bag tiện lợi, hỗ trợ in ấn thương hiệu riêng.\n\nXem trọn bộ sưu tập quà tặng doanh nghiệp tại https://www.roarcoffee.vn",
      contentType: "image_series",
      platform: "facebook",
      targetPage: "ROAR COFFEE® Vietnam",
      scheduledAt: "2026-12-05 20:00",
      crossSharePages: ["Nghiện Cà Phê Rang Mộc"],
      status: "pending_approval",
      estimatedReach: 39600,
    },
  ];

  const contacts: ContactLead[] = [
    {
      id: "roar-lead-01",
      ownerId,
      fullName: "Trần Minh Quân",
      phone: "0909412886",
      city: "TP. Hồ Chí Minh",
      interest: "Chủ chuỗi 3 quán Espresso Take-away (B2B HORECA)",
      sourceGroup: "Giải Pháp Nguồn Cà Phê Chủ Quán",
      friendStatus: "nurturing",
      lastInteractionSummary:
        "Quan tâm dòng ROAR Espresso Gold lấy sỉ 45kg/tháng; đã hẹn gửi gói mẫu thử 500g đầu tuần.",
    },
    {
      id: "roar-lead-02",
      ownerId,
      fullName: "Lê Thị Ngọc Hân",
      phone: "0938771204",
      city: "TP. Hồ Chí Minh",
      interest: "Quà tặng Doanh nghiệp & Drip Bag văn phòng",
      sourceGroup: "ROAR COFFEE® Vietnam",
      friendStatus: "connected",
      lastInteractionSummary:
        "Phụ trách mua hàng công ty công nghệ Quận 2; đang khảo sát 120 hộp quà Tết cao cấp in logo.",
    },
    {
      id: "roar-lead-03",
      ownerId,
      fullName: "Nguyễn Văn Hùng",
      phone: "0975304119",
      city: "Đà Nẵng",
      interest: "Cà phê hạt OEM / Gia công thương hiệu riêng",
      sourceGroup: "Hội Chủ Quán & Gu Cà Phê Đậm Việt Nam",
      friendStatus: "nurturing",
      lastInteractionSummary:
        "Hỏi về quy trình rang gia công OEM và bảng phân loại hạt S18 Honey Đắk Lắk.",
    },
    {
      id: "roar-lead-04",
      ownerId,
      fullName: "Phạm Gia Huy",
      phone: "0914228901",
      city: "Hà Nội",
      interest: "Khách gu rang mộc pha Phin & V60 tại nhà",
      sourceGroup: "Nghiện Cà Phê Rang Mộc",
      friendStatus: "discovered",
      lastInteractionSummary:
        "Thường xuyên lưu các bài hướng dẫn pha Phin và Cold Brew; phù hợp phễu chăm sóc 7 ngày.",
    },
    {
      id: "roar-lead-05",
      ownerId,
      fullName: "Võ Thanh Tùng",
      phone: "0983119540",
      city: "Bình Dương",
      interest: "Mở quán cà phê máy quy mô 120m²",
      sourceGroup: "Giải Pháp Nguồn Cà Phê Chủ Quán",
      friendStatus: "requested",
      lastInteractionSummary:
        "Đang tìm nguồn cung cấp cà phê máy ổn định và tư vấn công thức pha chế cho nhân viên mới.",
    },
  ];

  const scenarios: AutomationScenario[] = [
    {
      id: "sc-roar-morning-cross",
      name: "Sóng Cà Phê Sáng & Kéo View Chéo ROAR COFFEE®",
      description:
        "07:30 đăng công thức pha Phin/Espresso trên page vệ tinh B2C → +45p kéo chéo về ROAR COFFEE® Vietnam → trưa thả video ngắn Coffee Lab.",
      category: "cross_view",
      cadence: "Hàng ngày · 07:30 – 20:15",
      nextRunSlot: "Hôm nay · 07:30",
      enabled: true,
      runsCompleted: 16,
      lastRunAt: "Hôm nay 07:35",
      steps: [
        {
          id: "roar-st-1",
          timeSlot: "07:30",
          actionTitle: "Đăng bài mẹo pha Phin / gu rang mộc buổi sáng",
          channel: "Nghiện Cà Phê Rang Mộc",
          detail: "Đánh đúng khung giờ dân văn phòng & người thích cà phê mở điện thoại sáng sớm.",
          delaySeconds: 45,
          status: "done",
        },
        {
          id: "roar-st-2",
          timeSlot: "07:35",
          actionTitle: "Kích hoạt Tổ đội Seeding 15 Phút Vàng (4 bình luận thật)",
          channel: "Nghiện Cà Phê Rang Mộc",
          detail: "Hỏi sâu về tỷ lệ nước, độ mịn bột và dẫn tự nhiên về công thức ROAR Coffee Lab.",
          delaySeconds: 85,
          status: "done",
        },
        {
          id: "roar-st-3",
          timeSlot: "08:15",
          actionTitle: "Kéo view chéo giãn cách 45p sang ROAR COFFEE® Vietnam",
          channel: "ROAR COFFEE® Vietnam",
          detail: "Chia sẻ kèm góc nhìn chuyên gia rang xay & gắn link UTM về roarcoffee.vn.",
          delaySeconds: 70,
          status: "pending",
        },
        {
          id: "roar-st-4",
          timeSlot: "12:15",
          actionTitle: "Thả Video ngắn 45s chiết xuất Espresso 9-bar",
          channel: "ROAR Coffee Lab & Brew (TikTok)",
          detail: "Tận dụng âm thanh máy pha & lớp crema để giữ chân 3 giây đầu.",
          delaySeconds: 55,
          status: "pending",
        },
        {
          id: "roar-st-5",
          timeSlot: "19:30",
          actionTitle: "Quét Lá chắn Comment-to-CRM ẩn SĐT & inbox chốt đơn",
          channel: "Đa Fanpage ROAR",
          detail: "Tự ẩn bình luận hỏi giá sỉ/để SĐT chống đối thủ cướp khách và mở inbox ngay.",
          delaySeconds: 60,
          status: "pending",
        },
      ],
    },
    {
      id: "sc-roar-b2b-horeca",
      name: "Phễu Săn Khách Sỉ Chủ Quán B2B & OEM (HORECA)",
      description:
        "Cập nhật giá cà phê Tây Nguyên & kiến thức phối trộn hạt, kết bạn đúng tệp chủ quán và chạy phễu tặng mẫu thử 7 ngày.",
      category: "friend_crm",
      cadence: "Thứ 2 – Thứ 7 · 09:00 – 20:30",
      nextRunSlot: "Hôm nay · 19:30",
      enabled: true,
      runsCompleted: 11,
      lastRunAt: "Hôm qua 20:15",
      steps: [
        {
          id: "roar-b2b-1",
          timeSlot: "09:00",
          actionTitle: "Đăng cập nhật giá hạt nhân xanh & phân tích phối trộn Robusta/Arabica",
          channel: "Giải Pháp Nguồn Cà Phê Chủ Quán",
          detail: "Khai thác thế mạnh 27-SKU nhân xanh (Natural/Honey/Washed) của ROAR COFFEE®.",
          delaySeconds: 50,
          status: "done",
        },
        {
          id: "roar-b2b-2",
          timeSlot: "10:30",
          actionTitle: "Rải 3 biến thể thảo luận chống spam vào Hội Chủ Quán Cà Phê",
          channel: "Hội Chủ Quán & Gu Cà Phê Đậm Việt Nam",
          detail: "Cách nhau 25 phút/nhóm, chia sẻ kinh nghiệm tối ưu cost ly cà phê máy.",
          delaySeconds: 120,
          status: "pending",
        },
        {
          id: "roar-b2b-3",
          timeSlot: "20:00",
          actionTitle: "Chạy phễu chăm sóc 7 ngày (Ngày 3 tặng bảng tỷ lệ pha & mời dùng thử)",
          channel: "CRM Khách Sỉ B2B",
          detail: "Tự dừng ngay khi chủ quán trả lời để đội ngũ tư vấn trực tiếp.",
          delaySeconds: 95,
          status: "pending",
        },
      ],
    },
  ];

  return {
    persona: ROAR_COFFEE_PERSONA,
    fanpages,
    posts,
    contacts,
    scenarios,
  };
}
