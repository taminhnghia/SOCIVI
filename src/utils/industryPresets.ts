// 1-Click Multi-Industry Preset Packs for SaaS Commercial Customers
// Populates industry-tailored SKUs, objection-handling /Macros, reorder cycles, and starter promo codes
// ONLY when explicitly applied by the user (never overwrites production data automatically).

import type { CatalogProduct } from "./productCatalog";
import { saveProductCatalog } from "./productCatalog";
import { saveWhiteLabelBrandConfig } from "./brandConfig";
import { upsertVoucherRecord } from "./vouchersLoyalty";

export interface IndustryMacroTemplate {
  id: string;
  shortcut: string;
  title: string;
  body: string;
}

export interface IndustryPresetPack {
  id: string;
  nameVi: string;
  nameEn: string;
  taglineVi: string;
  taglineEn: string;
  reorderCycleDays: number;
  personaRoleVi: string;
  personaToneVi: string;
  samplePromoCode: string;
  samplePromoTitleVi: string;
  samplePromoDiscountPct: number;
  catalog: CatalogProduct[];
  macros: IndustryMacroTemplate[];
}

const MACROS_STORAGE_KEY = "socialflow_quick_reply_macros_v1";

export const INDUSTRY_PRESET_PACKS: IndustryPresetPack[] = [
  {
    id: "coffee_fb",
    nameVi: "Cà phê Rang Xay & F&B",
    nameEn: "Specialty Coffee & F&B",
    taglineVi: "Hạt pha máy Espresso, Pha Phin rang mộc, Quà tặng doanh nghiệp & Giá sỉ HORECA.",
    taglineEn: "Espresso beans, Phin blends, corporate gifts & HORECA wholesale.",
    reorderCycleDays: 18,
    personaRoleVi: "Chuyên gia Rang Xay & Cố vấn Quán Cà Phê",
    personaToneVi: "Gần gũi, am hiểu kỹ thuật pha chế, minh bạch giá vốn từng ly, không nói quá.",
    samplePromoCode: "ROAR10",
    samplePromoTitleVi: "Giảm 10% đơn rang mộc mới cho khách lần đầu",
    samplePromoDiscountPct: 10,
    catalog: [
      {
        id: "prod-roar-espresso-gold",
        sku: "ROAR-ESP-G500",
        name: "Espresso Gold (Blend Robusta Honey + Arabica Cầu Đất)",
        category: "B2B HORECA / Sỉ",
        retailPriceVnd: 245000,
        wholesalePriceVnd: 175000,
        unitCostVnd: 112000,
        unit: "Gói 500g",
        inStock: true,
        stockQty: 180,
        keywords: ["espresso", "gold", "quán", "sỉ", "pha máy"],
        productUrl: "https://www.roarcoffee.vn/",
        shortNote: "Crema dày, đậm gu Việt, ổn định cho quán pha máy 9-bar.",
      },
      {
        id: "prod-roar-house-phin",
        sku: "ROAR-PHIN-500",
        name: "Robusta House Blend (Rang Mộc Pha Phin Đậm Gu)",
        category: "B2C Rang Mộc",
        retailPriceVnd: 185000,
        wholesalePriceVnd: 135000,
        unitCostVnd: 86000,
        unit: "Gói 500g",
        inStock: true,
        stockQty: 260,
        keywords: ["phin", "rang mộc", "robusta", "sữa đá"],
        productUrl: "https://www.roarcoffee.vn/",
        shortNote: "100% rang mộc không tẩm bơ, hậu ngọt dịu chuẩn cà phê sữa đá.",
      },
      {
        id: "prod-roar-gift",
        sku: "ROAR-GIFT-RES",
        name: "Hộp Quà Doanh Nghiệp Signature Reserve (In Logo)",
        category: "Quà Tặng",
        retailPriceVnd: 650000,
        wholesalePriceVnd: 520000,
        unitCostVnd: 315000,
        unit: "Hộp cao cấp",
        inStock: true,
        stockQty: 85,
        keywords: ["quà tặng", "doanh nghiệp", "tết", "logo"],
        productUrl: "https://www.roarcoffee.vn/",
        shortNote: "Hộp cứng nam châm, thiết kế thiệp & in logo miễn phí từ 20 hộp.",
      },
    ],
    macros: [
      {
        id: "m-fb-giacao",
        shortcut: "/gia-cao",
        title: "Xử lý từ chối: Giá cao hơn chỗ khác",
        body: "Dạ em cảm ơn {ten_khach} đã chia sẻ thẳng thắn ạ! Bên em 100% hạt tuyển sàng 18 rang mộc mới trong 48h, không độn bắp đậu nên pha ra số ly nhiều hơn ~15% (tính ra giá vốn chỉ ~4.200đ/ly). Anh/chị cho em gửi mẫu thử 500g test trực tiếp tại quán trước khi quyết định nhé!",
      },
      {
        id: "m-fb-freeship",
        shortcut: "/freeship",
        title: "Chính sách Freeship & Giao nhanh",
        body: "Dạ đơn từ 2 gói (hoặc đơn sỉ từ 5kg) bên em hỗ trợ Freeship toàn quốc và giao nhanh nội thành trong 2–4 giờ ạ. {ten_khach} nhắn em địa chỉ để em kiểm tra giờ giao gần nhất nhé!",
      },
      {
        id: "m-fb-suynghi",
        shortcut: "/suy-nghi",
        title: "Khách nói 'Để chị suy nghĩ thêm'",
        body: "Dạ vâng ạ, {ten_khach} cứ cân nhắc thoải mái nhé! Em gửi kèm bảng chiết khấu sỉ và mã giảm 10% (ROAR10) có hiệu lực trong 48h để lúc nào anh/chị cần đặt test là dùng được ngay ạ.",
      },
    ],
  },
  {
    id: "fashion_retail",
    nameVi: "Thời trang & Phụ kiện",
    nameEn: "Fashion & Accessories",
    taglineVi: "Quần áo thiết kế, Túi xách, Giày dép — chốt size nhanh, xử lý đổi trả & bán combo.",
    taglineEn: "Apparel, bags & accessories with sizing macros and bundle offers.",
    reorderCycleDays: 30,
    personaRoleVi: "Stylist Tư vấn Phối đồ & Chọn Size",
    personaToneVi: "Trẻ trung, nhiệt tình, tư vấn đúng dáng người và cam kết đổi size 7 ngày miễn phí.",
    samplePromoCode: "STYLE15",
    samplePromoTitleVi: "Giảm 15% khi mua combo từ 2 sản phẩm",
    samplePromoDiscountPct: 15,
    catalog: [
      {
        id: "prod-fash-blazer",
        sku: "FASH-BLZ-01",
        name: "Áo Blazer Linen Cao Cấp Form Hàn (S/M/L)",
        category: "B2C Rang Mộc",
        retailPriceVnd: 590000,
        wholesalePriceVnd: 390000,
        unitCostVnd: 245000,
        unit: "Chiếc",
        inStock: true,
        stockQty: 140,
        keywords: ["blazer", "áo khoác", "linen", "công sở", "size"],
        productUrl: "",
        shortNote: "Chất linen thoáng mát, đứng form, hỗ trợ đổi size trong 7 ngày.",
      },
      {
        id: "prod-fash-dress",
        sku: "FASH-DRS-02",
        name: "Đầm Midi Lụa Satin Dự Tiệc & Công Sở",
        category: "B2C Rang Mộc",
        retailPriceVnd: 495000,
        wholesalePriceVnd: 330000,
        unitCostVnd: 205000,
        unit: "Chiếc",
        inStock: true,
        stockQty: 115,
        keywords: ["đầm", "váy", "lụa", "dự tiệc"],
        productUrl: "",
        shortNote: "Tôn dáng eo, không nhăn, kèm túi vải bảo quản.",
      },
      {
        id: "prod-fash-combo",
        sku: "FASH-SET-03",
        name: "Set Combo 2 Món Công Sở + Túi Tote Da Mềm",
        category: "Quà Tặng",
        retailPriceVnd: 890000,
        wholesalePriceVnd: 640000,
        unitCostVnd: 410000,
        unit: "Set",
        inStock: true,
        stockQty: 60,
        keywords: ["combo", "set", "túi", "tiết kiệm"],
        productUrl: "",
        shortNote: "Tiết kiệm 195.000đ so với mua lẻ + Freeship toàn quốc.",
      },
    ],
    macros: [
      {
        id: "m-fa-size",
        shortcut: "/tu-van-size",
        title: "Hỏi chiều cao cân nặng chọn size chuẩn",
        body: "Chào {ten_khach}, mẫu này bên em có đủ size S (42–50kg), M (51–58kg), L (59–66kg). {ten_khach} cho em xin chiều cao & cân nặng để em chọn đúng size mặc vừa đẹp ngay, nhận hàng kiểm tra thoải mái và hỗ trợ đổi size 7 ngày ạ!",
      },
      {
        id: "m-fa-giacao",
        shortcut: "/gia-cao",
        title: "Xử lý từ chối: Giá cao",
        body: "Dạ mẫu này bên em may 2 lớp vải nhập, đường kim mũi chỉ chuẩn boutique chứ không phải hàng gia công mỏng ạ. Hôm nay bên em có mã STYLE15 giảm ngay 15% khi lấy từ 2 sản phẩm + Freeship, tính ra rất hời luôn ạ!",
      },
      {
        id: "m-fa-doitra",
        shortcut: "/doi-tra",
        title: "Chính sách kiểm hàng & đổi size",
        body: "Dạ bên em cho đồng kiểm trước khi thanh toán và hỗ trợ đổi size/đổi mẫu trong vòng 7 ngày tận nhà nên {ten_khach} hoàn toàn yên tâm nhé!",
      },
    ],
  },
  {
    id: "beauty_spa",
    nameVi: "Mỹ phẩm & Spa / Làm đẹp",
    nameEn: "Beauty, Cosmetics & Spa",
    taglineVi: "Serum, Kem chống nắng, Liệu trình chăm sóc da — nhắc tái mua đúng chu kỳ 28 ngày.",
    taglineEn: "Skincare, serums & spa packages with 28-day skin-cycle reminders.",
    reorderCycleDays: 28,
    personaRoleVi: "Chuyên viên Tư vấn Chăm sóc Da",
    personaToneVi: "Ân cần, chuyên nghiệp, hỏi rõ loại da trước khi tư vấn, cam kết chính hãng.",
    samplePromoCode: "GLOW12",
    samplePromoTitleVi: "Ưu đãi 12% cho khách chăm sóc da lần đầu",
    samplePromoDiscountPct: 12,
    catalog: [
      {
        id: "prod-spa-serum",
        sku: "SPA-SRM-30",
        name: "Serum Phục Hồi B5 + HA Cấp Ẩm Sâu 30ml",
        category: "B2C Rang Mộc",
        retailPriceVnd: 420000,
        wholesalePriceVnd: 280000,
        unitCostVnd: 155000,
        unit: "Chai 30ml",
        inStock: true,
        stockQty: 210,
        keywords: ["serum", "b5", "phục hồi", "cấp ẩm", "da nhạy cảm"],
        productUrl: "",
        shortNote: "Dịu nhẹ cho da nhạy cảm, không cồn, dùng sáng & tối.",
      },
      {
        id: "prod-spa-sun",
        sku: "SPA-SUN-50",
        name: "Kem Chống Nắng Nâng Tone Kiềm Dầu SPF50+ PA++++",
        category: "Tiện Lợi",
        retailPriceVnd: 345000,
        wholesalePriceVnd: 230000,
        unitCostVnd: 128000,
        unit: "Tuýp 50ml",
        inStock: true,
        stockQty: 240,
        keywords: ["chống nắng", "kiềm dầu", "nâng tone", "spf50"],
        productUrl: "",
        shortNote: "Ráo mịn không bết dính, không vón cục khi trang điểm.",
      },
      {
        id: "prod-spa-kit",
        sku: "SPA-KIT-VIP",
        name: "Bộ Liệu Trình Trẻ Hóa Da 3 Bước (Tặng Máy Rửa Mặt Mini)",
        category: "Quà Tặng",
        retailPriceVnd: 1150000,
        wholesalePriceVnd: 790000,
        unitCostVnd: 460000,
        unit: "Bộ 3 món",
        inStock: true,
        stockQty: 55,
        keywords: ["liệu trình", "combo", "trẻ hóa", "quà tặng"],
        productUrl: "",
        shortNote: "Liệu trình chuẩn spa tại nhà cho chu kỳ 28 ngày sáng mịn.",
      },
    ],
    macros: [
      {
        id: "m-sp-loaida",
        shortcut: "/hoi-da",
        title: "Hỏi tình trạng da trước khi tư vấn",
        body: "Chào {ten_khach}, để chọn đúng sản phẩm hợp da nhất, {ten_khach} cho em biết da mình thuộc nhóm da dầu, da khô hay da hỗn hợp nhạy cảm ạ? Em sẽ lên routine sáng/tối gọn nhẹ chỉ 3 phút mỗi ngày cho mình nhé!",
      },
      {
        id: "m-sp-chinhhang",
        shortcut: "/chinh-hang",
        title: "Cam kết chính hãng & Tem kiểm tra",
        body: "Dạ 100% sản phẩm bên em có tem phụ tiếng Việt, hóa đơn đầy đủ và mã QR kiểm tra lô sản xuất. Đặc biệt có bảo hành kích ứng 14 ngày nên {ten_khach} yên tâm trải nghiệm ạ!",
      },
      {
        id: "m-sp-giacao",
        shortcut: "/gia-cao",
        title: "Chia nhỏ chi phí theo ngày dùng",
        body: "Dạ 1 chai serum 30ml dùng đều đặn sáng tối được gần 2 tháng (tính ra chỉ khoảng 7.000đ/ngày) mà hiệu quả phục hồi da rõ rệt sau 14 ngày ạ. Em gửi tặng riêng {ten_khach} mã GLOW12 giảm 12% hôm nay nhé!",
      },
    ],
  },
  {
    id: "clean_food",
    nameVi: "Thực phẩm Sạch & Đặc sản Vùng miền",
    nameEn: "Organic Food & Local Specialties",
    taglineVi: "Hạt dinh dưỡng, Mật ong rừng, Thực phẩm Eat Clean & Giỏ quà sức khỏe.",
    taglineEn: "Healthy nuts, raw honey, clean eating packs & wellness gifts.",
    reorderCycleDays: 14,
    personaRoleVi: "Tư vấn Dinh dưỡng & Thực phẩm Sạch",
    personaToneVi: "Chân thành, rõ ràng nguồn gốc xuất xứ, hạn sử dụng mới nhất mỗi tuần.",
    samplePromoCode: "CLEAN10",
    samplePromoTitleVi: "Giảm 10% cho giỏ thực phẩm dinh dưỡng",
    samplePromoDiscountPct: 10,
    catalog: [
      {
        id: "prod-food-granola",
        sku: "FOOD-GRN-500",
        name: "Granola Siêu Hạt Không Đường (Óc Chó · Hạnh Nhân · Macca)",
        category: "B2C Rang Mộc",
        retailPriceVnd: 195000,
        wholesalePriceVnd: 140000,
        unitCostVnd: 92000,
        unit: "Hũ 500g",
        inStock: true,
        stockQty: 220,
        keywords: ["granola", "hạt", "eat clean", "giảm cân"],
        productUrl: "",
        shortNote: "Sấy giòn mới mỗi tuần, 70% hạt dinh dưỡng nguyên vị.",
      },
      {
        id: "prod-food-honey",
        sku: "FOOD-HNY-500",
        name: "Mật Ong Hoa Cà Phê Tây Nguyên Nguyên Chất 500ml",
        category: "B2C Rang Mộc",
        retailPriceVnd: 220000,
        wholesalePriceVnd: 155000,
        unitCostVnd: 98000,
        unit: "Chai 500ml",
        inStock: true,
        stockQty: 175,
        keywords: ["mật ong", "tây nguyên", "nguyên chất"],
        productUrl: "",
        shortNote: "Thu hoạch trực tiếp tại vườn, kiểm định 100% không pha đường.",
      },
      {
        id: "prod-food-gift",
        sku: "FOOD-GFT-01",
        name: "Giỏ Quà Sức Khỏe 4 Món Cao Cấp Biếu Tặng",
        category: "Quà Tặng",
        retailPriceVnd: 780000,
        wholesalePriceVnd: 590000,
        unitCostVnd: 390000,
        unit: "Giỏ quà",
        inStock: true,
        stockQty: 70,
        keywords: ["giỏ quà", "sức khỏe", "biếu", "doanh nghiệp"],
        productUrl: "",
        shortNote: "Xuất hóa đơn VAT đầy đủ cho đơn công ty, giao tận nơi.",
      },
    ],
    macros: [
      {
        id: "m-fd-date",
        shortcut: "/han-su-dung",
        title: "Báo ngày sản xuất mới nhất",
        body: "Dạ lô hàng tuần này bên em vừa đóng gói mới tinh trong vòng 3 ngày, hạn sử dụng 6 tháng (bảo quản ngăn mát giữ giòn lâu hơn ạ). {ten_khach} lấy mấy hũ để em chọn lô mới nhất gửi đi chiều nay nhé!",
      },
      {
        id: "m-fd-freeship",
        shortcut: "/freeship",
        title: "Freeship đơn từ 350k",
        body: "Dạ đơn từ 350.000đ bên em Freeship toàn quốc và đóng hộp chống sốc 2 lớp cẩn thận ạ. {ten_khach} thêm mã CLEAN10 để được giảm thêm 10% nhé!",
      },
    ],
  },
  {
    id: "smart_home",
    nameVi: "Gia dụng & Công nghệ Thông minh",
    nameEn: "Smart Home & Appliances",
    taglineVi: "Đồ gia dụng bếp, Thiết bị thông minh — bảo hành điện tử theo SĐT & bán sỉ đại lý.",
    taglineEn: "Kitchen & smart home gadgets with phone-linked warranty.",
    reorderCycleDays: 45,
    personaRoleVi: "Kỹ thuật viên Tư vấn Gia dụng Thông minh",
    personaToneVi: "Rõ thông số, hướng dẫn dễ hiểu, nhấn mạnh bảo hành 1 đổi 1 tận nơi.",
    samplePromoCode: "HOME100K",
    samplePromoTitleVi: "Giảm ngay 10% cho đơn thiết bị gia dụng",
    samplePromoDiscountPct: 10,
    catalog: [
      {
        id: "prod-home-kettle",
        sku: "HOME-KTL-01",
        name: "Ấm Đun Siêu Tốc Giữ Nhiệt Thông Minh 1.5L (Inox 304)",
        category: "B2C Rang Mộc",
        retailPriceVnd: 690000,
        wholesalePriceVnd: 490000,
        unitCostVnd: 340000,
        unit: "Chiếc",
        inStock: true,
        stockQty: 95,
        keywords: ["ấm đun", "inox 304", "giữ nhiệt", "gia dụng"],
        productUrl: "",
        shortNote: "Chỉnh 5 mức nhiệt độ pha trà/cà phê/sữa, bảo hành 12 tháng 1 đổi 1.",
      },
      {
        id: "prod-home-airfry",
        sku: "HOME-AFR-06",
        name: "Nồi Chiên Không Dầu Hơi Nước 6L Mặt Kính Cảm Ứng",
        category: "B2B HORECA / Sỉ",
        retailPriceVnd: 1890000,
        wholesalePriceVnd: 1420000,
        unitCostVnd: 1050000,
        unit: "Chiếc",
        inStock: true,
        stockQty: 45,
        keywords: ["nồi chiên", "không dầu", "bếp", "6l"],
        productUrl: "",
        shortNote: "Công suất 1700W, chống dính Ceramic an toàn, kèm sách 50 món ăn.",
      },
    ],
    macros: [
      {
        id: "m-hm-bh",
        shortcut: "/bao-hanh",
        title: "Chính sách bảo hành điện tử 1 đổi 1",
        body: "Dạ sản phẩm bảo hành điện tử tự động theo SĐT đặt hàng 12 tháng, lỗi kỹ thuật từ nhà sản xuất đổi mới 1-1 trong 30 ngày đầu tận nhà nên {ten_khach} yên tâm tuyệt đối ạ!",
      },
      {
        id: "m-hm-suynghi",
        shortcut: "/suy-nghi",
        title: "Gửi video thực tế & giữ ưu đãi",
        body: "Dạ em gửi {ten_khach} video test máy thực tế tại kho để mình xem kỹ hơn nhé. Hôm nay đang có mã HOME100K giảm 10% + Freeship toàn quốc, cần tư vấn thêm thông số nào cứ nhắn em ạ!",
      },
    ],
  },
  {
    id: "service_agency",
    nameVi: "Dịch vụ, Đào tạo & Marketing Agency",
    nameEn: "Services, Courses & Marketing Agency",
    taglineVi: "Gói chăm sóc Fanpage, Quay dựng Video ngắn, Tư vấn doanh nghiệp & Khóa học thực chiến.",
    taglineEn: "Retainer packages, content production, consulting & workshops.",
    reorderCycleDays: 30,
    personaRoleVi: "Cố vấn Tăng trưởng & Triển khai Dịch vụ",
    personaToneVi: "Chuyên gia, súc tích, tập trung vào KPI cam kết và quy trình triển khai rõ ràng.",
    samplePromoCode: "GROWTH15",
    samplePromoTitleVi: "Ưu đãi 15% tháng đầu tiên cho khách ký gói mới",
    samplePromoDiscountPct: 15,
    catalog: [
      {
        id: "prod-ag-fanpage",
        sku: "AG-FP-PRO",
        name: "Gói Chăm Sóc Fanpage & Kéo View Đa Kênh (20 Bài + 8 Video/Tháng)",
        category: "B2B HORECA / Sỉ",
        retailPriceVnd: 6500000,
        wholesalePriceVnd: 5500000,
        unitCostVnd: 2800000,
        unit: "Gói / Tháng",
        inStock: true,
        stockQty: 50,
        keywords: ["fanpage", "marketing", "video", "agency", "chăm sóc"],
        productUrl: "",
        shortNote: "Bao gồm kế hoạch nội dung, thiết kế hình ảnh, seeding & báo cáo ROI.",
      },
      {
        id: "prod-ag-course",
        sku: "AG-EDU-01",
        name: "Khóa Huấn Luyện In-House Tự Động Hóa Bán Hàng & AI (2 Ngày)",
        category: "Quà Tặng",
        retailPriceVnd: 4900000,
        wholesalePriceVnd: 3900000,
        unitCostVnd: 1200000,
        unit: "Khóa",
        inStock: true,
        stockQty: 30,
        keywords: ["đào tạo", "khóa học", "in-house", "ai"],
        productUrl: "",
        shortNote: "Cầm tay chỉ việc cho cả team Marketing & Sale, tặng bộ tài liệu SOP.",
      },
    ],
    macros: [
      {
        id: "m-ag-baogia",
        shortcut: "/bao-gia",
        title: "Gửi quy trình & báo giá dịch vụ",
        body: "Chào {ten_khach}, bên em có 2 gói triển khai phổ biến: Gói Chăm sóc Fanpage đa kênh (6.5tr/tháng) và Gói Huấn luyện In-House cho đội ngũ (4.9tr). {ten_khach} đang muốn ưu tiên tăng đơn lẻ hay tìm khách sỉ B2B để em gửi bản đề xuất chi tiết kèm KPI nhé?",
      },
      {
        id: "m-ag-camket",
        shortcut: "/cam-ket",
        title: "Cam kết KPI & Báo cáo minh bạch",
        body: "Dạ bên em ký hợp đồng rõ ràng, báo cáo chỉ số trực tiếp hàng tuần bằng file Word/Excel/PDF và hỗ trợ tối ưu liên tục. Tháng đầu tiên áp dụng mã GROWTH15 giảm 15% để anh/chị trải nghiệm hiệu quả thực tế ạ!",
      },
    ],
  },
];

export function getIndustryPresetById(id: string): IndustryPresetPack {
  return INDUSTRY_PRESET_PACKS.find((p) => p.id === id) ?? INDUSTRY_PRESET_PACKS[0];
}

/**
 * Applies a chosen industry preset pack explicitly triggered by user action.
 * Optionally updates catalog SKUs, appends industry objection macros, updates activeIndustryId, and registers starter voucher.
 */
export function applyIndustryPresetPack(
  presetId: string,
  options: {
    replaceCatalog: boolean;
    mergeMacros: boolean;
    addSampleVoucher: boolean;
  } = { replaceCatalog: true, mergeMacros: true, addSampleVoucher: true },
): { preset: IndustryPresetPack; catalogCount: number; macrosAdded: number } {
  const preset = getIndustryPresetById(presetId);

  if (options.replaceCatalog) {
    saveProductCatalog(preset.catalog);
  }

  let macrosAdded = 0;
  if (options.mergeMacros) {
    try {
      const raw = window.localStorage.getItem(MACROS_STORAGE_KEY);
      const existing: IndustryMacroTemplate[] = raw ? JSON.parse(raw) : [];
      const existingShortcuts = new Set(existing.map((m) => m.shortcut.toLowerCase()));
      const additions = preset.macros.filter(
        (m) => !existingShortcuts.has(m.shortcut.toLowerCase()),
      );
      macrosAdded = additions.length;
      const merged = [...additions, ...existing];
      window.localStorage.setItem(MACROS_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore storage error
    }
  }

  if (options.addSampleVoucher) {
    const expiresDate = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    upsertVoucherRecord({
      id: `vch-preset-${preset.id}`,
      code: preset.samplePromoCode,
      title: preset.samplePromoTitleVi,
      type: "percent",
      value: preset.samplePromoDiscountPct,
      minOrderVnd: 200000,
      maxDiscountVnd: 250000,
      maxUses: 200,
      usedCount: 0,
      expiresAt: expiresDate,
      active: true,
      createdAt: new Date().toISOString().slice(0, 10),
    });
  }

  saveWhiteLabelBrandConfig({
    activeIndustryId: preset.id,
  });

  return {
    preset,
    catalogCount: preset.catalog.length,
    macrosAdded,
  };
}
