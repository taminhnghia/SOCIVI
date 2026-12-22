import React, { useState } from "react";
import {
  CalendarCheck2,
  CalendarRange,
  CheckCircle2,
  Flame,
  Gift,
  Sparkles,
  Sun,
  Tag,
} from "lucide-react";
import type { FanpageAccount, Language, PersonaProfile, ScheduledPost } from "../types/app";
import { buildUtmUrl } from "../utils/publishBridge";

interface SeasonalCampaignsTabProps {
  lang: Language;
  fanpages: FanpageAccount[];
  persona: PersonaProfile;
  websiteUrl: string;
  onAddPost: (post: Omit<ScheduledPost, "id" | "ownerId">) => void;
}

interface SeasonalBlueprint {
  id: string;
  seasonNameVi: string;
  seasonNameEn: string;
  windowLabel: string;
  leadTimeVi: string;
  leadTimeEn: string;
  targetSegmentVi: string;
  targetSegmentEn: string;
  recommendedSkus: string[];
  accentClass: string;
  steps: {
    dayOffset: number;
    timeSlot: string;
    phaseVi: string;
    phaseEn: string;
    titleVi: string;
    titleEn: string;
    bodyVi: (websiteUtm: string, personaName: string) => string;
    bodyEn: (websiteUtm: string, personaName: string) => string;
    contentType: ScheduledPost["contentType"];
    estimatedReach: number;
  }[];
}

const SEASONAL_BLUEPRINTS: SeasonalBlueprint[] = [
  {
    id: "tet_nguyen_dan",
    seasonNameVi: "Tết Nguyên Đán — Quà Doanh Nghiệp & Gia Đình",
    seasonNameEn: "Lunar New Year — Corporate & Family Gift Sets",
    windowLabel: "Tháng 12 – Tháng 1",
    leadTimeVi: "Chạy trước 45 ngày",
    leadTimeEn: "Launch 45 days early",
    targetSegmentVi: "B2B Doanh nghiệp (50–500 hộp in logo) & B2C Quà biếu gia đình",
    targetSegmentEn: "B2B Corporate gifts (50–500 logo boxes) & B2C family sets",
    recommendedSkus: ["ROAR-GIFT-RES", "ROAR-ARABICA-CD", "ROAR-DRIP-10"],
    accentClass: "border-red-200 bg-red-50/50 text-red-900",
    steps: [
      {
        dayOffset: 1,
        timeSlot: "19:45",
        phaseVi: "Bước 1 · Teaser Hé Lộ Bộ Quà",
        phaseEn: "Step 1 · Gift Box Teaser",
        titleVi: "[Tết ROAR] Hé lộ Hộp Quà Cà Phê Rang Mộc In Logo Doanh Nghiệp",
        titleEn: "[ROAR Tet] Sneak Peek: Custom Logo Specialty Coffee Gift Box",
        bodyVi: (utm, persona) =>
          `Mùa biếu tặng cuối năm lại về. Thay vì giỏ bánh kẹo dễ trùng lặp, nhiều doanh nghiệp năm nay chọn Hộp Quà Cà Phê Rang Mộc 100% Cầu Đất + Phin khắc laser logo riêng từ ROAR COFFEE®.\n\n☕ Tặng nhau thức uống tỉnh táo mỗi sáng đầu năm mới — để lại chữ "QUÀ TẾT" bên dưới, ${persona} gửi ngay Catalogue & Báo giá PDF chiết khấu tới 15% cho đơn đặt sớm!\n\n👉 Xem mẫu hộp Tết: ${utm}\n#RoarCoffee #QuaTetDoanhNghiep #CaPheRangMoc`,
        bodyEn: (utm, persona) =>
          `Corporate gifting season is opening. Stand out with custom-engraved 100% highland craft roasted coffee gift boxes from ROAR COFFEE®.\n\nComment "TET GIFT" and ${persona} will send our early-bird B2B PDF quote (up to 15% off).\n\n👉 Preview sets: ${utm}`,
        contentType: "post",
        estimatedReach: 42000,
      },
      {
        dayOffset: 3,
        timeSlot: "11:45",
        phaseVi: "Bước 2 · Mở Bán & Gửi Báo Giá PDF B2B",
        phaseEn: "Step 2 · Early-Bird B2B Quote Open",
        titleVi: "Ưu đãi đặt sớm Hộp Quà Tết ROAR — Miễn phí thiết kế ép kim logo từ 30 hộp",
        titleEn: "Early-Bird Corporate Gift Offer — Free Logo Foil Stamping (30+ boxes)",
        bodyVi: (utm) =>
          `Bảng giá sỉ Quà Tết Doanh Nghiệp ROAR Signature Reserve đã mở cổng nhận đặt cọc giữ suất xưởng rang:\n✅ Miễn phí in ép kim logo công ty & thiệp chúc Tết riêng\n✅ Xuất hóa đơn VAT đầy đủ · Giao hàng tận văn phòng toàn quốc\n✅ Rang mới đúng tuần giao — giữ trọn hương thơm mộc nguyên bản\n\n👉 Tải báo giá & xem chi tiết: ${utm}\n#QuaTet2026 #RoarCoffeeVN #B2BGifting`,
        bodyEn: (utm) =>
          `Early-bird slots for ROAR Signature Reserve Corporate Boxes are live: free custom foil logo stamping, full VAT invoice, and roast-to-order freshness.\n\n👉 View quote tiers: ${utm}`,
        contentType: "post",
        estimatedReach: 38000,
      },
      {
        dayOffset: 5,
        timeSlot: "20:15",
        phaseVi: "Bước 3 · Hậu Trường Xưởng Rang & Đóng Gói",
        phaseEn: "Step 3 · Behind-the-Scenes Roastery Reel",
        titleVi: "[Reels] 1 ngày trong xưởng rang ROAR hoàn thiện 200 hộp quà Tết",
        titleEn: "[Reel] Inside ROAR Roastery: Roasting & Packing 200 Corporate Boxes",
        bodyVi: (utm) =>
          `Tiếng hạt Arabica Cầu Đất nổ crack đầu thơm lừng cả xưởng lúc 6 giờ sáng. Mỗi hộp quà ROAR rời xưởng đều có Tem Ngày Rang rõ ràng và mã QR hướng dẫn pha chuẩn gu.\n\nAnh/chị cần gửi mẫu thử trực tiếp tới văn phòng trước khi chốt số lượng lớn, nhắn tin ngay nhé!\n👉 Đặt mẫu thử tại: ${utm}\n#XuongRangCaPhe #RoarCoffee #BehindTheScenes`,
        bodyEn: (utm) =>
          `6 AM first-crack aroma in the ROAR roastery. Every gift box leaves with a Roast-Date Seal & QR Brew Guide.\n\n👉 Book an office tasting box: ${utm}`,
        contentType: "short_video",
        estimatedReach: 56000,
      },
      {
        dayOffset: 7,
        timeSlot: "19:30",
        phaseVi: "Bước 4 · Chốt Đơn Chặng Cuối (Last Call)",
        phaseEn: "Step 4 · Final Batch Last Call",
        titleVi: "Chặng cuối: Xưởng ROAR chỉ còn 120 suất đóng gói Hộp Quà Tết giao trước 23 Âm lịch",
        titleEn: "Last Call: Final 120 Corporate Gift Slots Before Holiday Cutoff",
        bodyVi: (utm) =>
          `Để đảm bảo 100% lô quà được rang mới và giao kịp lịch tiệc tất niên của quý doanh nghiệp, xưởng ROAR xin phép chốt sổ đợt in logo riêng sau 120 hộp cuối cùng.\n\nBình luận số lượng dự kiến hoặc bấm link bên dưới để giữ suất giao ưu tiên ngay hôm nay!\n👉 Giữ suất ngay: ${utm}\n#RoarCoffee #ChotDonQuaTet`,
        bodyEn: (utm) =>
          `Final 120 custom-logo gift slots remaining before our holiday roastery cutoff.\n\n👉 Reserve your delivery slot: ${utm}`,
        contentType: "post",
        estimatedReach: 35000,
      },
    ],
  },
  {
    id: "women_day_8_3",
    seasonNameVi: "Quốc Tế Phụ Nữ 8/3 — Bộ Quà Tinh Tế & Drip Bag",
    seasonNameEn: "Women's Day 8/3 — Elegant Drip Bag & Arabica Sets",
    windowLabel: "Cuối Tháng 2 – 8/3",
    leadTimeVi: "Chạy trước 18 ngày",
    leadTimeEn: "Launch 18 days early",
    targetSegmentVi: "Văn phòng, HR đặt tặng nhân viên nữ & khách nam mua quà tinh tế",
    targetSegmentEn: "Office HR teams & retail shoppers seeking refined wellness gifts",
    recommendedSkus: ["ROAR-DRIP-10", "ROAR-ARABICA-CD", "ROAR-GIFT-RES"],
    accentClass: "border-pink-200 bg-pink-50/50 text-pink-900",
    steps: [
      {
        dayOffset: 1,
        timeSlot: "12:00",
        phaseVi: "Bước 1 · Teaser Hương Hoa Arabica",
        phaseEn: "Step 1 · Floral Arabica Teaser",
        titleVi: "8/3 tặng gì vừa tinh tế, vừa đồng hành mỗi sáng cùng chị em văn phòng?",
        titleEn: "8/3 Gift Idea: Floral Highland Arabica Drip Bags for Her Morning",
        bodyVi: (utm) =>
          `Không đắng gắt — Arabica Cầu Đất rang sáng của ROAR COFFEE® mang hậu vị ngọt thanh và hương hoa dịu nhẹ, pha phin giấy Drip Bag chỉ 90 giây tại bàn làm việc.\n\n👉 Khám phá set quà 8/3 kèm thiệp viết tay: ${utm}\n#RoarCoffee #Qua8Thang3 #DripCoffee`,
        bodyEn: (utm) =>
          `Bright floral notes, silky sweetness, brewed in 90 seconds at her desk. Explore ROAR 8/3 Drip Bag gift sets.\n\n👉 Explore sets: ${utm}`,
        contentType: "post",
        estimatedReach: 29000,
      },
      {
        dayOffset: 3,
        timeSlot: "19:45",
        phaseVi: "Bước 2 · Combo HR Doanh Nghiệp",
        phaseEn: "Step 2 · Corporate HR Gift Bundle",
        titleVi: "Gói Quà 8/3 cho Team HR: Hộp Drip Bag ROAR + Thiệp in tên từng nhân sự nữ",
        titleEn: "HR 8/3 Bundle: Personalized ROAR Drip Bag Gift Boxes",
        bodyVi: (utm, persona) =>
          `Team HR đang tìm quà 8/3 ngân sách 165k – 350k/suất vừa sang trọng vừa thiết thực? ${persona} đã lên sẵn 3 combo tặng miễn phí thiệp chúc in tên riêng cho công ty từ 20 suất.\n\n👉 Nhận báo giá HR trong 3 phút: ${utm}\n#Qua83DoanhNghiep #RoarCoffee`,
        bodyEn: (utm, persona) =>
          `HR teams looking for thoughtful 8/3 sets? ${persona} prepared 3 tiers with complimentary personalized cards for 20+ boxes.\n\n👉 Get HR quote: ${utm}`,
        contentType: "post",
        estimatedReach: 31000,
      },
      {
        dayOffset: 5,
        timeSlot: "11:30",
        phaseVi: "Bước 3 · Video 90s Pha Drip Bag",
        phaseEn: "Step 3 · 90-Second Pour-Over Reel",
        titleVi: "[Reels] 90 giây tự thưởng ly Arabica thơm hương mật ong ngay góc làm việc",
        titleEn: "[Reel] 90-Second Honey-Note Arabica Ritual at Your Desk",
        bodyVi: (utm) =>
          `Chỉ cần nước nóng 92°C và 1 túi lọc ROAR Drip Bag — mở đầu ngày mới nhẹ nhàng đầy cảm hứng.\n👉 Đặt combo 2 hộp tặng kèm ly thủy tinh: ${utm}\n#DripBag #RoarCoffee #MorningRitual`,
        bodyEn: (utm) =>
          `Just 92°C water and one ROAR Drip Bag — effortless specialty coffee anywhere.\n👉 Shop the 8/3 duo: ${utm}`,
        contentType: "short_video",
        estimatedReach: 44000,
      },
      {
        dayOffset: 7,
        timeSlot: "20:00",
        phaseVi: "Bước 4 · Giao Hỏa Tốc Nội Thành",
        phaseEn: "Step 4 · Same-Day Express Delivery",
        titleVi: "Giao hỏa tốc 2h Set Quà 8/3 ROAR kèm thiệp viết tay tại TP.HCM & Hà Nội",
        titleEn: "2-Hour Express Delivery for 8/3 ROAR Gift Boxes",
        bodyVi: (utm) =>
          `Quên chuẩn bị quà sát ngày? ROAR COFFEE® hỗ trợ gói nơ lụa + viết tay lời chúc và ship hỏa tốc trong 2 giờ.\n👉 Đặt nhanh tại: ${utm}\n#Qua8Thang3 #GiaoHoaToc`,
        bodyEn: (utm) =>
          `Last-minute gifting? Enjoy ribbon wrapping, handwritten notes, and 2-hour express delivery.\n👉 Order now: ${utm}`,
        contentType: "post",
        estimatedReach: 27000,
      },
    ],
  },
  {
    id: "summer_cold_brew",
    seasonNameVi: "Mùa Hè Nắng Nóng — Cold Brew & Menu Giải Nhiệt Quán",
    seasonNameEn: "Peak Summer — Cold Brew & HORECA Iced Menu",
    windowLabel: "Tháng 4 – Tháng 6",
    leadTimeVi: "Chạy trước 15 ngày",
    leadTimeEn: "Launch 15 days early",
    targetSegmentVi: "Chủ quán cà phê (đổi menu mùa hè) & dân văn phòng thích Cold Brew ít chua",
    targetSegmentEn: "Cafe owners launching iced menus & home Cold Brew lovers",
    recommendedSkus: ["ROAR-ARABICA-CD", "ROAR-ESP-G500", "ROAR-DRIP-10"],
    accentClass: "border-amber-200 bg-amber-50/50 text-amber-900",
    steps: [
      {
        dayOffset: 1,
        timeSlot: "11:45",
        phaseVi: "Bước 1 · Công Thức Ủ Cold Brew Chuẩn Quán",
        phaseEn: "Step 1 · Cafe-Grade Cold Brew Recipe",
        titleVi: "Tỉ lệ vàng 1:10 ủ Cold Brew cam sả tại nhà & quán — Thơm ngọt không hề gắt",
        titleEn: "Golden 1:10 Orange Cold Brew Ratio — Smooth, Zero Bitterness",
        bodyVi: (utm) =>
          `Mùa nắng 38°C, khách tìm món giải nhiệt tăng gấp 3 lần! Lưu ngay công thức ủ Cold Brew 14 tiếng bằng hạt Arabica Cầu Đất rang Medium-Light của ROAR COFFEE®:\n- Tỉ lệ 100g hạt xay thô : 1000ml nước lọc mát\n- Lọc sạch, rót cùng lát cam vàng & 15ml syrup mật ong\n\n👉 Đặt hạt xay thô chuyên Cold Brew: ${utm}\n#ColdBrew #RoarCoffee #CongThucPhaChe`,
        bodyEn: (utm) =>
          `Beat the 38°C heat with our 14-hour 1:10 Highland Arabica Cold Brew formula.\n👉 Order coarse-ground Cold Brew beans: ${utm}`,
        contentType: "post",
        estimatedReach: 41000,
      },
      {
        dayOffset: 3,
        timeSlot: "14:00",
        phaseVi: "Bước 2 · Tối Ưu Cost Menu Mùa Hè Cho Chủ Quán",
        phaseEn: "Step 2 · HORECA Summer Cost Optimization",
        titleVi: "[Góc Chủ Quán] Tính nhanh giá vốn ly Cold Brew & Bạc Xỉu chỉ từ 4.800đ/ly",
        titleEn: "[Cafe Owners] Keep Iced Espresso & Cold Brew Cost Under 4,800 VND/Cup",
        bodyVi: (utm) =>
          `Mùa hè là thời điểm vàng kéo biên lợi nhuận nhờ các món đá xay, Espresso cam, Cold Brew đóng chai. ROAR Espresso Gold cho lớp crema dày, giữ mùi thơm đậm ngay cả khi pha nhiều đá.\n\nBình luận "COST QUÁN" để nhận bảng tính giá vốn & gói mẫu thử 500g từ xưởng!\n👉 Đăng ký mẫu thử sỉ: ${utm}\n#MoQuanCaPhe #RoarHoreca`,
        bodyEn: (utm) =>
          `Boost summer margins with ROAR Espresso Gold — rich crema that cuts cleanly through ice and milk.\n👉 Request a 500g wholesale sample: ${utm}`,
        contentType: "post",
        estimatedReach: 34000,
      },
      {
        dayOffset: 5,
        timeSlot: "19:30",
        phaseVi: "Bước 3 · Video ASMR Đổ Đá Cold Brew",
        phaseEn: "Step 3 · ASMR Iced Coffee Reel",
        titleVi: "[Reels ASMR] Tiếng đá lách tách & dòng Espresso vàng óng giải nhiệt chiều nay",
        titleEn: "[ASMR Reel] Crisp Ice & Golden Espresso Pour",
        bodyVi: (utm) =>
          `Chiều Sài Gòn nóng nực, chỉ cần 1 ly Espresso Tonic mát lạnh là bật lại năng lượng ngay!\n👉 Chọn hạt pha máy rang mới tuần này: ${utm}\n#EspressoTonic #RoarCoffee #ASMR`,
        bodyEn: (utm) =>
          `Instant afternoon recharge with an iced Espresso Tonic.\n👉 Shop fresh weekly roasts: ${utm}`,
        contentType: "short_video",
        estimatedReach: 59000,
      },
      {
        dayOffset: 7,
        timeSlot: "11:45",
        phaseVi: "Bước 4 · Combo Mùa Hè Tiết Kiệm",
        phaseEn: "Step 4 · Summer Combo Offer",
        titleVi: "Combo Giải Nhiệt Mùa Hè: Mua 2kg hạt ROAR tặng ngay bình ủ Cold Brew thủy tinh",
        titleEn: "Summer Bundle: Buy 2kg ROAR Beans, Get a Glass Cold Brew Carafe",
        bodyVi: (utm) =>
          `Ưu đãi riêng cho tháng nắng nóng — rang mới mỗi Thứ 2 & Thứ 5, hỗ trợ xay chuẩn cỡ Cold Brew / Pha Máy miễn phí.\n👉 Chốt combo mùa hè tại: ${utm}\n#RoarCoffee #ComboMuaHe`,
        bodyEn: (utm) =>
          `Freshly roasted twice weekly with free custom grinding for Cold Brew or Espresso.\n👉 Grab the summer bundle: ${utm}`,
        contentType: "post",
        estimatedReach: 32000,
      },
    ],
  },
  {
    id: "trung_thu",
    seasonNameVi: "Trung Thu Đoàn Viên — Cà Phê Rang Mộc Thưởng Bánh",
    seasonNameEn: "Mid-Autumn Festival — Coffee & Mooncake Pairing",
    windowLabel: "Tháng 8 – Tháng 9",
    leadTimeVi: "Chạy trước 30 ngày",
    leadTimeEn: "Launch 30 days early",
    targetSegmentVi: "Khách doanh nghiệp tặng đối tác & gia đình thích pairing cà phê - bánh Trung Thu",
    targetSegmentEn: "Corporate partners & modern Mid-Autumn gift buyers",
    recommendedSkus: ["ROAR-GIFT-RES", "ROAR-ARABICA-CD", "ROAR-PHIN-PRO"],
    accentClass: "border-orange-200 bg-orange-50/50 text-orange-900",
    steps: [
      {
        dayOffset: 1,
        timeSlot: "20:00",
        phaseVi: "Bước 1 · Xu Hướng Thưởng Bánh Kèm Cà Phê",
        phaseEn: "Step 1 · Coffee & Mooncake Pairing",
        titleVi: "Trung Thu hiện đại: Vị đắng ngọt cà phê Arabica Cầu Đất cân bằng hoàn hảo vị bánh nướng",
        titleEn: "Modern Mid-Autumn: Why Highland Arabica Pairs Best With Mooncakes",
        bodyVi: (utm) =>
          `Nếu trà nóng là nét truyền thống, thì một ly Arabica Pour-Over hay Phin mộc ROAR COFFEE® lại giúp cân bằng vị ngọt béo của bánh Trung Thu một cách cực kỳ tinh tế.\n\n👉 Xem bộ quà Trung Thu Đoàn Viên: ${utm}\n#TrungThu #RoarCoffee #QuaTangDoiTac`,
        bodyEn: (utm) =>
          `Balance rich mooncake flavors with crisp, aromatic Highland Arabica from ROAR COFFEE®.\n👉 Explore Mid-Autumn sets: ${utm}`,
        contentType: "post",
        estimatedReach: 33000,
      },
      {
        dayOffset: 3,
        timeSlot: "11:45",
        phaseVi: "Bước 2 · Quà Biếu Đối Tác Khắc Logo",
        phaseEn: "Step 2 · Partner Gifting Offer",
        titleVi: "Hộp Quà Trung Thu ROAR Reserve — In thiệp & logo doanh nghiệp lấy nhanh trong 48h",
        titleEn: "ROAR Reserve Mid-Autumn Boxes — 48h Custom Branding Turnaround",
        bodyVi: (utm) =>
          `Đặt từ 25 hộp nhận ngay chiết khấu sỉ 10–15%, miễn phí thiết kế sleeve hộp riêng theo nhận diện công ty.\n👉 Nhận báo giá PDF ngay: ${utm}\n#QuaTrungThuDoanhNghiep #RoarCoffee`,
        bodyEn: (utm) =>
          `Enjoy 10–15% volume discounts and 48-hour custom sleeve printing on 25+ boxes.\n👉 Request PDF quote: ${utm}`,
        contentType: "post",
        estimatedReach: 36000,
      },
      {
        dayOffset: 5,
        timeSlot: "19:45",
        phaseVi: "Bước 3 · Hậu Trường Unbox Hộp Quà",
        phaseEn: "Step 3 · Unboxing Reel",
        titleVi: "[Reels] Đập hộp Set Quà Trung Thu ROAR: Hộp cứng ép kim + 2 gói hạt rang mới",
        titleEn: "[Reel] Unboxing the ROAR Mid-Autumn Reserve Box",
        bodyVi: (utm) =>
          `Cầm nặng tay, sang trọng từ lớp hộp cứng đến hương cà phê rang mộc vừa mở van một chiều.\n👉 Đặt ngay giao toàn quốc: ${utm}\n#Unboxing #RoarCoffee`,
        bodyEn: (utm) =>
          `Tactile rigid packaging paired with valve-sealed freshly roasted highland beans.\n👉 Order nationwide: ${utm}`,
        contentType: "short_video",
        estimatedReach: 47000,
      },
      {
        dayOffset: 7,
        timeSlot: "20:15",
        phaseVi: "Bước 4 · Chốt Lô Rang Trung Thu",
        phaseEn: "Step 4 · Final Mid-Autumn Roast",
        titleVi: "Lô rang Trung Thu cuối cùng sẽ xuất xưởng Thứ 6 — Đặt ngay kẻo lỡ lịch biếu!",
        titleEn: "Final Mid-Autumn Roast Dispatches Friday — Lock Your Order",
        bodyVi: (utm) =>
          `Còn đúng 60 hộp Reserve sẵn kho cho tuần lễ Rằm Tháng 8. Nhắn tin số lượng để ROAR giữ suất giao hỏa tốc.\n👉 Chốt đơn nhanh: ${utm}\n#RoarCoffee #TrungThu2026`,
        bodyEn: (utm) =>
          `Only 60 Reserve boxes left for this festival week.\n👉 Reserve yours: ${utm}`,
        contentType: "post",
        estimatedReach: 30000,
      },
    ],
  },
  {
    id: "october_13_20",
    seasonNameVi: "Ngày Doanh Nhân 13/10 & Phụ Nữ VN 20/10",
    seasonNameEn: "Entrepreneurs' Day 13/10 & VN Women's Day 20/10",
    windowLabel: "Cuối Tháng 9 – 20/10",
    leadTimeVi: "Chạy trước 20 ngày",
    leadTimeEn: "Launch 20 days early",
    targetSegmentVi: "Quà tri ân CEO/Đối tác (13/10) & Quà văn phòng nữ (20/10)",
    targetSegmentEn: "Executive partner gifts (13/10) & women's office gifts (20/10)",
    recommendedSkus: ["ROAR-GIFT-RES", "ROAR-DRIP-10", "ROAR-ARABICA-CD"],
    accentClass: "border-indigo-200 bg-indigo-50/50 text-indigo-900",
    steps: [
      {
        dayOffset: 1,
        timeSlot: "08:30",
        phaseVi: "Bước 1 · Chiến Dịch 13/10 — Khơi Bản Lĩnh",
        phaseEn: "Step 1 · 13/10 Founder Gifting",
        titleVi: "13/10 Ngày Doanh Nhân: Tặng đối tác Hộp Quà ROAR — Khơi Bản Lĩnh. Đậm Chất Riêng.",
        titleEn: "13/10 Entrepreneurs' Day: Gift Bold Craft Coffee to Your Partners",
        bodyVi: (utm) =>
          `Mỗi quyết định lớn đều bắt đầu từ một ly cà phê tỉnh táo lúc sáng sớm. Hộp Quà ROAR Signature Reserve là lời chúc bản lĩnh & bứt phá tinh tế nhất dành tặng đối tác dịp 13/10.\n👉 Xem mẫu hộp doanh nhân: ${utm}\n#NgayDoanhNhan1310 #RoarCoffee`,
        bodyEn: (utm) =>
          `Great decisions start with a sharp morning cup. Celebrate 13/10 with ROAR Signature Reserve.\n👉 Explore executive gifts: ${utm}`,
        contentType: "post",
        estimatedReach: 34000,
      },
      {
        dayOffset: 3,
        timeSlot: "11:45",
        phaseVi: "Bước 2 · Combo Kép 13/10 + 20/10 Cho Doanh Nghiệp",
        phaseEn: "Step 2 · Dual 13/10 + 20/10 Corporate Offer",
        titleVi: "Đặt gộp quà 13/10 & 20/10 tại ROAR — Chiết khấu kép thêm 5% + Xuất VAT đủ",
        titleEn: "Bundle 13/10 & 20/10 Corporate Orders for an Extra 5% Off",
        bodyVi: (utm) =>
          `Tiết kiệm thời gian cho phòng Hành chính - Nhân sự: Chỉ 1 đầu mối đặt hàng cho cả 2 dịp lễ lớn tháng 10, giao làm 2 đợt rang mới hoàn toàn riêng biệt.\n👉 Nhận bảng giá gộp: ${utm}\n#Qua20Thang10 #HRVietnam`,
        bodyEn: (utm) =>
          `One streamlined order for both October holidays with separate fresh-roast deliveries.\n👉 Get bundled quote: ${utm}`,
        contentType: "post",
        estimatedReach: 31000,
      },
      {
        dayOffset: 5,
        timeSlot: "19:45",
        phaseVi: "Bước 3 · Quà 20/10 Cho Phái Đẹp",
        phaseEn: "Step 3 · 20/10 Gift Spotlight",
        titleVi: "20/10 dịu dàng với hương hoa Arabica Cầu Đất & hộp Drip Bag thiết kế riêng",
        titleEn: "20/10 Spotlight: Floral Arabica & Boutique Drip Bag Sets",
        bodyVi: (utm) =>
          `Gói sẵn nơ lụa & thiệp chúc mừng sang trọng, tặng vợ, mẹ hay đồng nghiệp nữ đều ghi điểm tuyệt đối.\n👉 Đặt quà 20/10 tại: ${utm}\n#Qua2010 #RoarCoffee`,
        bodyEn: (utm) =>
          `Ribbon-wrapped boutique coffee gift sets crafted for 20/10.\n👉 Order now: ${utm}`,
        contentType: "short_video",
        estimatedReach: 43000,
      },
      {
        dayOffset: 7,
        timeSlot: "12:00",
        phaseVi: "Bước 4 · Ship Hỏa Tốc Sát Lễ",
        phaseEn: "Step 4 · Express Holiday Dispatch",
        titleVi: "Freeship hỏa tốc cho đơn Hộp Quà 20/10 đặt trước 16h hôm nay",
        titleEn: "Free Express Shipping on 20/10 Gift Orders Before 4 PM",
        bodyVi: (utm) =>
          `Đội giao hàng ROAR chạy xuyên trưa đảm bảo quà tới tay chị em đúng giờ tiệc văn phòng.\n👉 Chốt nhanh: ${utm}\n#RoarCoffee #GiaoNhanh2H`,
        bodyEn: (utm) =>
          `Express midday dispatch so every office gift arrives right on time.\n👉 Order before 4 PM: ${utm}`,
        contentType: "post",
        estimatedReach: 28000,
      },
    ],
  },
  {
    id: "november_black_friday",
    seasonNameVi: "Tri Ân 20/11 & Siêu Sale Black Friday — Gom Sỉ & Combo Lẻ",
    seasonNameEn: "Teachers' Day 20/11 & Black Friday Mega Sale",
    windowLabel: "Tháng 11",
    leadTimeVi: "Chạy trước 14 ngày",
    leadTimeEn: "Launch 14 days early",
    targetSegmentVi: "Khách mua quà 20/11 & khách quen tích trữ cà phê năm cuối Black Friday",
    targetSegmentEn: "20/11 gift buyers & loyal retail/HORECA restockers",
    recommendedSkus: ["ROAR-PHIN-PRO", "ROAR-ESP-G500", "ROAR-ARABICA-CD"],
    accentClass: "border-slate-300 bg-slate-100/80 text-slate-900",
    steps: [
      {
        dayOffset: 1,
        timeSlot: "19:30",
        phaseVi: "Bước 1 · Quà Tri Ân Thầy Cô 20/11",
        phaseEn: "Step 1 · 20/11 Teachers' Day Gift",
        titleVi: "20/11 gửi tặng Thầy Cô hương vị cà phê Phin rang mộc ấm áp mỗi sáng lên lớp",
        titleEn: "20/11 Tribute: Craft Phin Coffee Sets for Teachers",
        bodyVi: (utm) =>
          `Món quà mộc mạc mà chân thành: Set 2 gói ROAR Phin Đậm Đà + Phin nhôm Anod cao cấp khắc lời chúc tri ân.\n👉 Chọn hộp quà 20/11: ${utm}\n#Qua20Thang11 #RoarCoffee`,
        bodyEn: (utm) =>
          `Warm, meaningful Phin coffee gift sets for Teachers' Day 20/11.\n👉 Shop 20/11 sets: ${utm}`,
        contentType: "post",
        estimatedReach: 30000,
      },
      {
        dayOffset: 3,
        timeSlot: "20:00",
        phaseVi: "Bước 2 · Hé Lộ Deal Black Friday Duy Nhất Năm",
        phaseEn: "Step 2 · Black Friday VIP Teaser",
        titleVi: "[BLACK FRIDAY] Năm chỉ có 1 lần: Mua 3kg tặng 500g hạt rang mới bất kỳ!",
        titleEn: "[BLACK FRIDAY] Once-a-Year Deal: Buy 3kg, Get 500g Fresh Roast Free",
        bodyVi: (utm) =>
          `Cơ hội vàng cho anh chị em nghiện cà phê rang mộc & các chủ quán gom nguồn hạt cho mùa cao điểm cuối năm. Áp dụng duy nhất 72 giờ Black Friday!\n👉 Đăng ký nhận mã ưu đãi VIP: ${utm}\n#BlackFridayCoffee #RoarCoffee`,
        bodyEn: (utm) =>
          `72 hours only: stock up on freshly roasted highland beans — Buy 3kg, get 500g free.\n👉 Unlock VIP access: ${utm}`,
        contentType: "post",
        estimatedReach: 48000,
      },
      {
        dayOffset: 5,
        timeSlot: "11:45",
        phaseVi: "Bước 3 · Livestream / Reels Bóc Mẻ Rang Black Friday",
        phaseEn: "Step 3 · Roastery Flash Reel",
        titleVi: "[Reels] Xưởng ROAR tăng ca 3 máy rang phục vụ đơn Black Friday — Rang tới đâu giao tới đó",
        titleEn: "[Reel] 3 Roasters Running Full Speed for Black Friday Orders",
        bodyVi: (utm) =>
          `Sale lớn nhưng KHÔNG bán hàng tồn kho! 100% đơn Black Friday đều được rang mới đúng tuần và dán tem ngày rang minh bạch.\n👉 Chốt đơn ngay: ${utm}\n#RoarCoffee #RangMoiMoiTuan`,
        bodyEn: (utm) =>
          `Big savings, zero stale stock — every Black Friday bag is roasted fresh to order.\n👉 Shop now: ${utm}`,
        contentType: "short_video",
        estimatedReach: 55000,
      },
      {
        dayOffset: 7,
        timeSlot: "21:00",
        phaseVi: "Bước 4 · Đếm Ngược 3 Giờ Cuối",
        phaseEn: "Step 4 · Final 3-Hour Countdown",
        titleVi: "Chỉ còn 3 giờ cuối kết thúc Black Friday ROAR — Chốt ngay kẻo về giá gốc!",
        titleEn: "Final 3 Hours of ROAR Black Friday Sale",
        bodyVi: (utm) =>
          `23:59 tối nay hệ thống tự đóng ưu đãi tặng 500g. Bấm link hoặc bình luận "BF" để giữ giá tốt nhất năm ngay nhé!\n👉 Đặt ngay: ${utm}\n#BlackFriday #LastChance`,
        bodyEn: (utm) =>
          `Bonus 500g ends at midnight tonight.\n👉 Order before 23:59: ${utm}`,
        contentType: "post",
        estimatedReach: 37000,
      },
    ],
  },
  {
    id: "christmas_year_end",
    seasonNameVi: "Giáng Sinh & Year-End Party — Warm Blend & Quà Cuối Năm",
    seasonNameEn: "Christmas & Year-End Party — Winter Blend & Gifting",
    windowLabel: "Tháng 12",
    leadTimeVi: "Chạy trước 21 ngày",
    leadTimeEn: "Launch 21 days early",
    targetSegmentVi: "Khách mua quà Secret Santa, quán chạy menu Noel & tiệc tổng kết công ty",
    targetSegmentEn: "Secret Santa shoppers, festive cafe menus & Year-End Parties",
    recommendedSkus: ["ROAR-DRIP-10", "ROAR-GIFT-RES", "ROAR-ESP-G500"],
    accentClass: "border-emerald-200 bg-emerald-50/50 text-emerald-900",
    steps: [
      {
        dayOffset: 1,
        timeSlot: "19:45",
        phaseVi: "Bước 1 · Ra Mắt Mẻ Rang Giáng Sinh",
        phaseEn: "Step 1 · Holiday Blend Launch",
        titleVi: "Noel về rồi: Thưởng thức hương Chocolate đen & Quế ấm từ mẻ rang mùa đông ROAR",
        titleEn: "Holiday Roast Is Here: Dark Chocolate & Spiced Nutty Notes",
        bodyVi: (utm) =>
          `Không khí se lạnh tháng 12 cực hợp với một tách Latte nóng pha từ ROAR Espresso Gold — hậu vị sô-cô-la đen béo ngậy, ngọt êm.\n👉 Đặt mẻ rang Noel giới hạn: ${utm}\n#ChristmasCoffee #RoarCoffee`,
        bodyEn: (utm) =>
          `Cozy up this December with dark chocolate & warm spice notes in every cup.\n👉 Shop Winter Roast: ${utm}`,
        contentType: "post",
        estimatedReach: 39000,
      },
      {
        dayOffset: 3,
        timeSlot: "11:45",
        phaseVi: "Bước 2 · Quà Secret Santa & Year-End Party",
        phaseEn: "Step 2 · Secret Santa & YEP Gifts",
        titleVi: "Quà Secret Santa dưới 200k siêu chất: Hộp Drip Bag ROAR phiên bản Giáng Sinh",
        titleEn: "Under-200k Secret Santa Hit: Festive ROAR Drip Bag Box",
        bodyVi: (utm) =>
          `Vừa đẹp để chụp check-in cây thông, vừa thực tế cho đồng nghiệp pha uống cả tháng 12!\n👉 Mua 5 hộp tặng 1 hộp cho team văn phòng: ${utm}\n#SecretSanta #QuaGiangSinh`,
        bodyEn: (utm) =>
          `Festive, practical, and desk-ready — Buy 5 office boxes, get 1 free.\n👉 Shop Holiday Drip Bags: ${utm}`,
        contentType: "post",
        estimatedReach: 35000,
      },
      {
        dayOffset: 5,
        timeSlot: "20:00",
        phaseVi: "Bước 3 · Video Công Thức Latte Quế Noel",
        phaseEn: "Step 3 · Cinnamon Holiday Latte Reel",
        titleVi: "[Reels] Tự pha Cinnamon Latte chuẩn quán 5 sao tại nhà chỉ với 2 phút",
        titleEn: "[Reel] 2-Minute Cafe-Style Cinnamon Holiday Latte at Home",
        bodyVi: (utm) =>
          `Lưu lại công thức chiêu đãi gia đình đêm Giáng Sinh cực ấm áp nhé!\n👉 Đặt hạt pha máy ROAR: ${utm}\n#HolidayLatte #RoarCoffee`,
        bodyEn: (utm) =>
          `Save this cozy 2-minute holiday latte recipe for Christmas Eve!\n👉 Shop espresso beans: ${utm}`,
        contentType: "short_video",
        estimatedReach: 52000,
      },
      {
        dayOffset: 7,
        timeSlot: "19:30",
        phaseVi: "Bước 4 · Chốt Quà Cuối Năm Chuyển Sang Mùa Tết",
        phaseEn: "Step 4 · Year-End Wrap & Tet Pre-Order",
        titleVi: "Khép lại năm cũ trọn vẹn — Đặt sớm Hộp Quà Tết ROAR ngay hôm nay để giữ chiết khấu cao nhất",
        titleEn: "Wrap Up the Year — Lock Peak Early-Bird Savings on Lunar New Year Boxes",
        bodyVi: (utm) =>
          `Cảm ơn hàng ngàn khách lẻ & chủ quán đã đồng hành cùng ROAR COFFEE® suốt năm qua. Cổng đặt sớm Quà Tết Doanh Nghiệp đã mở với ưu đãi tốt nhất năm!\n👉 Xem ưu đãi đặt sớm: ${utm}\n#RoarCoffee #YearEnd2026`,
        bodyEn: (utm) =>
          `Thank you for brewing with ROAR COFFEE® all year. Early-bird Lunar New Year corporate orders are now open!\n👉 Claim early-bird pricing: ${utm}`,
        contentType: "post",
        estimatedReach: 38000,
      },
    ],
  },
];

function computeScheduledDateStr(dayOffset: number, timeSlot: string): string {
  const base = new Date();
  base.setDate(base.getDate() + dayOffset);
  const yyyy = base.getFullYear();
  const mm = String(base.getMonth() + 1).padStart(2, "0");
  const dd = String(base.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${timeSlot}`;
}

export function SeasonalCampaignsTab({
  lang,
  fanpages,
  persona,
  websiteUrl,
  onAddPost,
}: SeasonalCampaignsTabProps) {
  const [selectedPageName, setSelectedPageName] = useState<string>(
    fanpages[0]?.name || "ROAR COFFEE® Vietnam",
  );
  const [scheduledCampaignIds, setScheduledCampaignIds] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const handleScheduleCampaign = (blueprint: SeasonalBlueprint) => {
    const primaryPage = fanpages.find((f) => f.name === selectedPageName) ?? fanpages[0];
    const targetName = primaryPage?.name || "ROAR COFFEE® Vietnam";
    const crossPages = fanpages
      .filter((f) => f.name !== targetName && f.crossShareEnabled)
      .slice(0, 2)
      .map((f) => f.name);

    blueprint.steps.forEach((step, idx) => {
      const utmUrl = buildUtmUrl({
        baseUrl: websiteUrl || "https://www.roarcoffee.vn",
        source: primaryPage?.platform || "facebook",
        medium: targetName,
        campaign: `season_${blueprint.id}_step${idx + 1}`,
      });
      onAddPost({
        title: lang === "vi" ? step.titleVi : step.titleEn,
        content:
          lang === "vi"
            ? step.bodyVi(utmUrl, persona.name)
            : step.bodyEn(utmUrl, persona.name),
        contentType: step.contentType,
        platform: primaryPage?.platform || "facebook",
        targetPage: targetName,
        scheduledAt: computeScheduledDateStr(step.dayOffset, step.timeSlot),
        crossSharePages: crossPages,
        status: "scheduled",
        estimatedReach: step.estimatedReach,
      });
    });

    setScheduledCampaignIds((prev) => ({ ...prev, [blueprint.id]: true }));
    setNotice(
      lang === "vi"
        ? `Đã xếp trọn chuỗi 4 bài chiến dịch "${blueprint.seasonNameVi}" vào Lịch đăng (${targetName}) kèm link UTM riêng cho từng bước!`
        : `Scheduled all 4 posts for "${blueprint.seasonNameEn}" on ${targetName} with unique step-by-step UTM tracking!`,
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Banner & Primary Target Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
            <CalendarRange className="w-5 h-5 text-blue-600" />
            <span>
              {lang === "vi"
                ? "Chiến Dịch Mùa Vụ & Lễ Hội Việt Nam (7 Mùa Doanh Thu Vàng)"
                : "Vietnam Seasonal & Holiday Campaign Blueprints (7 Peak Seasons)"}
            </span>
          </h2>
          <p className="text-xs text-slate-600">
            {lang === "vi"
              ? "Mỗi mùa vụ gồm trọn chuỗi 4 bài chuẩn phễu (Teaser → Mở bán/Báo giá PDF → Hậu trường xưởng rang → Chốt đơn chặng cuối) có sẵn link UTM đo đơn về roarcoffee.vn — 100% nội bộ 0đ."
              : "Each season deploys a full 4-post funnel (Teaser → Launch/B2B Quote → Roastery Reel → Last Call) with distinct UTM links — 100% local & free."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
            {lang === "vi" ? "Kênh đăng chính:" : "Primary channel:"}
          </label>
          <select
            value={selectedPageName}
            onChange={(e) => setSelectedPageName(e.target.value)}
            className="min-h-[40px] px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {fanpages.map((p) => (
              <option key={p.id} value={p.name}>
                {p.name} ({p.platform})
              </option>
            ))}
          </select>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 font-semibold shrink-0"
          >
            {lang === "vi" ? "Đóng" : "Dismiss"}
          </button>
        </div>
      )}

      {/* 7 Seasonal Campaign Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {SEASONAL_BLUEPRINTS.map((bp) => {
          const isScheduled = Boolean(scheduledCampaignIds[bp.id]);
          const totalEstReach = bp.steps.reduce((acc, s) => acc + s.estimatedReach, 0);
          return (
            <div
              key={bp.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors"
            >
              <div className="p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                      <span className={`px-2 py-0.5 rounded-md border ${bp.accentClass}`}>
                        {bp.windowLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 inline-flex items-center gap-1">
                        <Flame className="w-3 h-3 text-amber-600" />
                        {lang === "vi" ? bp.leadTimeVi : bp.leadTimeEn}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug pt-0.5">
                      {lang === "vi" ? bp.seasonNameVi : bp.seasonNameEn}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] font-semibold uppercase text-slate-400">
                      {lang === "vi" ? "Dự kiến Reach" : "Est. Reach"}
                    </div>
                    <div className="text-xs font-mono font-bold tabular-nums text-blue-700">
                      ~{totalEstReach.toLocaleString("vi-VN")}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-600 flex items-start gap-1.5">
                  <Gift className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>{lang === "vi" ? bp.targetSegmentVi : bp.targetSegmentEn}</span>
                </div>

                {/* Recommended SKUs */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 inline-flex items-center gap-1">
                    <Tag className="w-3 h-3" />
                    SKU:
                  </span>
                  {bp.recommendedSkus.map((sku) => (
                    <span
                      key={sku}
                      className="px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-700 bg-slate-100 rounded"
                    >
                      {sku}
                    </span>
                  ))}
                </div>

                {/* 4-Step Funnel Preview */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 space-y-1.5">
                  {bp.steps.map((st, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-xs">
                      <span className="font-mono text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded shrink-0">
                        N+{st.dayOffset} · {st.timeSlot}
                      </span>
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-800">
                          {lang === "vi" ? st.phaseVi : st.phaseEn}:
                        </span>{" "}
                        <span className="text-slate-600 line-clamp-1">
                          {lang === "vi" ? st.titleVi : st.titleEn}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  <span>
                    {lang === "vi"
                      ? "Tự gắn UTM + kéo chéo Fanpage"
                      : "Auto UTM + Cross-page share"}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => handleScheduleCampaign(bp)}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    isScheduled
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                      : "bg-slate-900 hover:bg-slate-800 text-white"
                  }`}
                >
                  {isScheduled ? (
                    <>
                      <CalendarCheck2 className="w-3.5 h-3.5" />
                      <span>
                        {lang === "vi" ? "Đã xếp (Xếp thêm lần nữa)" : "Scheduled (+ Queue Again)"}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {lang === "vi"
                          ? "Tự xếp chuỗi 4 bài vào Lịch"
                          : "Schedule 4-Post Funnel"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
