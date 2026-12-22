import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  Calculator,
  CalendarDays,
  CheckSquare,
  ClipboardCopy,
  ClipboardList,
  Crown,
  FileBarChart2,
  FileSpreadsheet,
  FileText,
  Film,
  Flame,
  FlaskConical,
  HardDriveDownload,
  History,
  Inbox,
  Kanban,
  Landmark,
  Mic,
  Package,
  Palette,
  Printer,
  QrCode,
  Radio,
  Repeat,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  Tag,
  Truck,
  Type,
  User,
  UserCog,
  Wallet,
  X,
} from "lucide-react";
import type { ContactLead, FanpageAccount, Language, NavSection, ScheduledPost } from "../types/app";
import {
  loadPinnedToolIds,
  normalizeVietnameseSearch,
  PINNED_TOOLS_EVENT,
  togglePinnedToolId,
} from "../utils/pinnedTools";
import { formatVnd, loadProductCatalog } from "../utils/productCatalog";

interface CommandPaletteModalProps {
  open: boolean;
  lang: Language;
  contacts: ContactLead[];
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  onClose: () => void;
  onJump: (section: NavSection, subTab?: string) => void;
  onOpenSelfOrderPortal?: (params?: { sku?: string; refCode?: string }) => void;
  onOpenMiniCatalog?: () => void;
  onOpenOrderTracker?: () => void;
  onOpenTasteQuiz?: () => void;
  onOpenBrewTimer?: () => void;
  onOpenB2bCalc?: () => void;
  onOpenWarRoom?: () => void;
  onOpenRoasterMode?: () => void;
  onOpenAccountModal?: () => void;
  onToggleDarkMode?: () => void;
  onOpenBrandKit?: () => void;
  onOpenBackup?: () => void;
  onOpenExecutiveReport?: () => void;
  onToggleFontScale?: () => void;
  onOpenWorkspacePresets?: () => void;
  onOpenCashbook?: () => void;
  onOpenSnippets?: () => void;
  onExportCeoWord?: () => void;
  onExportCeoPdf?: () => void;
  onExportCeoExcel?: () => void;
  onOpenSaaSLanding?: () => void;
  onRestoreDailySnapshot?: () => void;
}

interface CommandItem {
  id: string;
  pinKey?: string;
  group: string;
  title: string;
  subtitle: string;
  keywords: string;
  icon: React.ElementType;
  action: () => void;
}

export function CommandPaletteModal({
  open,
  lang,
  contacts,
  fanpages,
  posts,
  onClose,
  onJump,
  onOpenSelfOrderPortal,
  onOpenMiniCatalog,
  onOpenOrderTracker,
  onOpenTasteQuiz,
  onOpenBrewTimer,
  onOpenB2bCalc,
  onOpenWarRoom,
  onOpenRoasterMode,
  onOpenAccountModal,
  onToggleDarkMode,
  onOpenBrandKit,
  onOpenBackup,
  onOpenExecutiveReport,
  onToggleFontScale,
  onOpenWorkspacePresets,
  onOpenCashbook,
  onOpenSnippets,
  onExportCeoWord,
  onExportCeoPdf,
  onExportCeoExcel,
  onOpenSaaSLanding,
  onRestoreDailySnapshot,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => loadPinnedToolIds());
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const sync = () => setPinnedIds(loadPinnedToolIds());
    window.addEventListener(PINNED_TOOLS_EVENT, sync);
    return () => window.removeEventListener(PINNED_TOOLS_EVENT, sync);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setPinnedIds(loadPinnedToolIds());
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const go = (section: NavSection, subTab?: string) => {
      onJump(section, subTab);
      onClose();
    };

    const tools: CommandItem[] = [
      {
        id: "tool-wiki-guide",
        group: lang === "vi" ? "Tài liệu & Hỗ trợ" : "Docs & Help",
        title:
          lang === "vi"
            ? "Hướng Dẫn Sử Dụng Chi Tiết Toàn Bộ Phân Hệ (Wiki 11 Chương)"
            : "Complete User Guide & Feature Wiki (11 Chapters)",
        subtitle: "Tra cứu hướng dẫn từng bước, mẹo thực chiến, sao chép SOP & xử lý sự cố",
        keywords:
          "wiki huong dan su dung tai lieu sop tro giup faq phan he tinh nang bat dau nhanh",
        icon: BookOpen,
        action: () => go("wiki-guide"),
      },
      {
        id: "tool-social-connections",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title:
          lang === "vi"
            ? "Cấu Hình Kết Nối Các Trang Mạng Xã Hội (FB, TikTok, IG, YouTube, Zalo OA)"
            : "Social Network Connections Hub (FB, TikTok, IG, YouTube, Zalo OA)",
        subtitle: "Kết nối MXH · Gắn Webhook Make/n8n/Zapier, khung giờ vàng, Hashtag, UTM & Ping kiểm thử",
        keywords: "ket noi mxh mang xa hoi facebook tiktok instagram youtube threads zalo oa webhook make n8n zapier cau hinh trang vercel",
        icon: Radio,
        action: () => go("connections"),
      },
      {
        id: "tool-daily-sales-tasks",
        group: lang === "vi" ? "Tiện ích Bán hàng" : "Sales Utilities",
        title:
          lang === "vi"
            ? "Bảng Việc Cần Làm Hôm Nay cho Sale & Chúc Sinh Nhật VIP"
            : "Daily Sales Checklist & VIP Birthday Wishes",
        subtitle: "CRM & Báo Giá · Tự gom đơn chờ thu, khách sắp sinh nhật + mã giảm giá & lịch chăm lại",
        keywords: "viec sale hom nay daily tasks checklist sinh nhat vip chuc mung don cho thu",
        icon: CheckSquare,
        action: () => go("network-crm", "daily-tasks"),
      },
      {
        id: "tool-vouchers-loyalty",
        group: lang === "vi" ? "Tiện ích Bán hàng" : "Sales Utilities",
        title:
          lang === "vi"
            ? "Mã Giảm Giá (Voucher) & Tích Điểm Hạng Khách VIP (Member → Diamond)"
            : "Promo Vouchers & VIP Loyalty Tiers",
        subtitle: "CRM & Báo Giá · Tạo mã %, tiền mặt, freeship dùng ngay trên ?order=1 & theo dõi điểm VIP",
        keywords: "voucher ma giam gia khuyen mai freeship tich diem loyalty hang vip member silver gold diamond",
        icon: Tag,
        action: () => go("network-crm", "vouchers-loyalty"),
      },
      {
        id: "tool-batch-thermal-print",
        group: lang === "vi" ? "Tiện ích Bán hàng" : "Sales Utilities",
        title:
          lang === "vi"
            ? "In Hàng Loạt Phiếu Giao Hàng Nhiệt K80 & A6 (Có Mã Vạch + VietQR)"
            : "Batch Thermal Receipt & Shipping Label Print (K80 / A6)",
        subtitle: "Sổ Đơn · In liên tục nhiều đơn đã chọn khổ K80 hoặc A6 kèm logo White-Label & QR tra cứu",
        keywords: "in nhiet k80 a6 in hang loat phieu giao hang hoa don ma vach barcode thermal print",
        icon: Printer,
        action: () => go("network-crm", "orders"),
      },
      {
        id: "tool-mini-pnl-ledger",
        group: lang === "vi" ? "Tài chính & ROI" : "Finance & ROI",
        title:
          lang === "vi"
            ? "Sổ Thu–Chi & Bảng Lãi/Lỗ Thực Tế Theo Kênh (Mini P&L + ROAS + Excel)"
            : "Cashbook & Real Net Profit Mini P&L Ledger",
        subtitle: "Phân tích & ROI · Tự nối Doanh thu + COGS với chi phí FB/TikTok Ads, ship, bao bì & xuất .XLSX",
        keywords: "so thu chi pnl lai lo thuc te chi phi quang cao fb ads tiktok ads roas bien loi nhuan excel",
        icon: Wallet,
        action: () => go("analytics"),
      },
      {
        id: "tool-whitelabel-presets",
        group: lang === "vi" ? "Thương hiệu & Ngành hàng" : "Branding & Presets",
        title:
          lang === "vi"
            ? "Preset 6 Ngành Hàng 1-Chạm & White-Label Thương Hiệu Riêng (Pro/Agency)"
            : "1-Click 6-Industry Presets & Custom White-Label Studio",
        subtitle: "Bảo mật & Tích hợp · Đổi bộ SKU/Macros/Voucher theo ngành & thay Logo, màu, tên shop riêng",
        keywords: "white label thuong hieu rieng logo doi ten mau sac preset nganh hang thoi trang my pham spa fb",
        icon: Crown,
        action: () => go("security-cloud"),
      },
      {
        id: "tool-video-ai-6modes",
        pinKey: "ai-studio:video-studio",
        group: lang === "vi" ? "Tạo Video & Thiết Kế (0đ)" : "Video & Design (0đ)",
        title:
          lang === "vi"
            ? "Tạo Video Nội Bộ 6 Chế Độ (Ảnh, Upload, Clip AI, Cắt dài, Việt hoá, Trộn loạt)"
            : "Internal Video Studio — 6 Creation Modes",
        subtitle: "AI Studio · Ghi âm Mic, LUT màu, nhạc nền, logo & xuất 3 tỷ lệ 9:16/1:1/16:9",
        keywords: "tao video ai tu anh video tai len clip ai cat video dai viet hoa douyin tron clip hang loat webm ghi am mic",
        icon: Film,
        action: () => go("ai-studio", "video-studio"),
      },
      {
        id: "tool-carousel-studio",
        pinKey: "ai-studio:carousel-studio",
        group: lang === "vi" ? "Tạo Video & Thiết Kế (0đ)" : "Video & Design (0đ)",
        title: lang === "vi" ? "Thiết Kế Ảnh Carousel Nhiều Trang (FB / IG / TikTok)" : "Multi-Slide Carousel Studio",
        subtitle: "AI Studio · Tạo bộ slide vuốt ngang 4:5 / 1:1 & xuất trọn bộ PNG",
        keywords: "carousel anh nhieu trang slide vuot ngang facebook instagram tiktok",
        icon: Palette,
        action: () => go("ai-studio", "carousel-studio"),
      },
      {
        id: "tool-multi-crop",
        pinKey: "ai-studio:multi-crop",
        group: lang === "vi" ? "Tạo Video & Thiết Kế (0đ)" : "Video & Design (0đ)",
        title: lang === "vi" ? "Cắt Ảnh Đa Nền Tảng 1 Chạm (6 Chuẩn FB, TikTok, Shopee, Zalo, YouTube)" : "1-Tap 6-Format Image Cropper",
        subtitle: "AI Studio · Từ 1 ảnh gốc xuất đồng loạt 6 khung chuẩn không méo hình",
        keywords: "cat anh da nen tang crop fb cover avatar tiktok shopee zalo oa youtube thumbnail",
        icon: Palette,
        action: () => go("ai-studio", "multi-crop"),
      },
      {
        id: "tool-menu-pricelist",
        pinKey: "ai-studio:menu-pricelist",
        group: lang === "vi" ? "Tạo Video & Thiết Kế (0đ)" : "Video & Design (0đ)",
        title: lang === "vi" ? "Thiết Kế Menu & Bảng Giá Bán Hàng Kèm VietQR" : "Menu & Price-List VietQR Builder",
        subtitle: "AI Studio · Đồng bộ giá sỉ/lẻ từ Kho SP, xuất Poster 4:5 & Story 9:16 có QR thanh toán",
        keywords: "menu bang gia poster vietqr quan cafe tra sua gia si le",
        icon: FileSpreadsheet,
        action: () => go("ai-studio", "menu-pricelist"),
      },
      {
        id: "tool-before-after",
        pinKey: "ai-studio:before-after",
        group: lang === "vi" ? "Tạo Video & Thiết Kế (0đ)" : "Video & Design (0đ)",
        title: lang === "vi" ? "Studio Ảnh Trước–Sau & Feedback 5 Sao (Tự Che SĐT)" : "Before/After & 5-Star Feedback Studio",
        subtitle: "AI Studio · Ghép ảnh Before/After hoặc thẻ đánh giá khách hàng kèm che mờ SĐT bảo mật",
        keywords: "truoc sau before after feedback 5 sao danh gia khach hang che sdt lam mo",
        icon: Palette,
        action: () => go("ai-studio", "before-after"),
      },
      {
        id: "tool-warranty-labels",
        pinKey: "ai-studio:warranty-labels",
        group: lang === "vi" ? "Tạo Video & Thiết Kế (0đ)" : "Video & Design (0đ)",
        title: lang === "vi" ? "Phiếu Bảo Hành Điện Tử HD & Tem Nhãn QR In Nhiệt" : "Warranty Cards & Thermal QR Labels",
        subtitle: "AI Studio · Cấp phiếu bảo hành ảnh HD kèm sổ tra cứu Serial & in loạt tem 50×30/80×80/A6",
        keywords: "bao hanh dien tu serial tem nhan in nhiet 50x30 80x80 a6 qr ma vach",
        icon: QrCode,
        action: () => go("ai-studio", "warranty-labels"),
      },
      {
        id: "tool-lookbook-pitch",
        pinKey: "ai-studio:lookbook-pitch",
        group: lang === "vi" ? "Tạo Video & Thiết Kế (0đ)" : "Video & Design (0đ)",
        title: lang === "vi" ? "Lookbook & Slide Chào Hàng Đại Lý Toàn Màn Hình" : "Wholesale Lookbook & Pitch Deck",
        subtitle: "AI Studio · Trình chiếu catalog sỉ toàn màn hình trên iPad/Mobile & xuất trọn bộ slide PNG",
        keywords: "lookbook slide chao hang dai ly pitch deck catalog si chiet khau",
        icon: FileText,
        action: () => go("ai-studio", "lookbook-pitch"),
      },
      {
        id: "tool-gift-vip-card",
        pinKey: "ai-studio:gift-vip-card",
        group: lang === "vi" ? "Tạo Video & Thiết Kế (0đ)" : "Video & Design (0đ)",
        title: lang === "vi" ? "Studio Thẻ Quà Tặng (E-Gift Card) & Thẻ Thành Viên VIP" : "E-Gift Card & VIP Pass Studio",
        subtitle: "AI Studio · Cá nhân hóa tên khách, mệnh giá, hạn dùng & mã QR đổi ưu đãi gửi Zalo",
        keywords: "the qua tang gift card the vip thanh vien sinh nhat qr",
        icon: Crown,
        action: () => go("ai-studio", "gift-vip-card"),
      },
      {
        id: "tool-event-frame",
        pinKey: "ai-studio:event-frame",
        group: lang === "vi" ? "Tạo Video & Thiết Kế (0đ)" : "Video & Design (0đ)",
        title: lang === "vi" ? "Khung Avatar Chiến Dịch & Thiệp Mời Khai Trương QR" : "Campaign Avatar Frame & Event Invite",
        subtitle: "AI Studio · Tạo khung viền Avatar 1080×1080 đồng bộ đội ngũ & thiệp mời sự kiện có QR",
        keywords: "khung avatar chien dich thiep moi khai truong workshop su kien qr",
        icon: Sparkles,
        action: () => go("ai-studio", "event-frame"),
      },
      {
        id: "tool-ecom-profit",
        pinKey: "network-crm:ecom-profit",
        group: lang === "vi" ? "Tài chính & Vận hành" : "Finance & Ops",
        title: lang === "vi" ? "Máy Tính Lãi Lỗ Sàn (Shopee, TikTok Shop) & ROAS Hòa Vốn" : "E-Com & Ads Profit Simulator",
        subtitle: "CRM · Tự trừ phí sàn, tỷ lệ hoàn hàng, thuế & Ads để tìm ROAS hòa vốn và giá bán an toàn",
        keywords: "lai lo san shopee tiktok shop lazada roas hoa von cpa ads bien loi nhuan",
        icon: Calculator,
        action: () => go("network-crm", "ecom-profit"),
      },
      {
        id: "tool-b2b-receivables",
        pinKey: "network-crm:b2b-receivables",
        group: lang === "vi" ? "Tài chính & Vận hành" : "Finance & Ops",
        title: lang === "vi" ? "Sổ Công Nợ Đại Lý & Nhắc Thanh Toán VietQR 1 Chạm" : "B2B Receivables & VietQR Reminders",
        subtitle: "CRM · Theo dõi công nợ 7–30 ngày, lọc quá hạn & tạo tin nhắn nhắc khéo kèm VietQR",
        keywords: "cong no dai ly nhac thanh toan qua han vietqr thu no si",
        icon: Wallet,
        action: () => go("network-crm", "b2b-receivables"),
      },
      {
        id: "tool-batch-expiry",
        pinKey: "network-crm:batch-expiry",
        group: lang === "vi" ? "Tài chính & Vận hành" : "Finance & Ops",
        title: lang === "vi" ? "Quản Lý Lô Hàng & Cảnh Báo Cận Date (FEFO)" : "Inventory Batch & Expiry Radar",
        subtitle: "CRM · Lọc lô còn ≤15–60 ngày, đo vốn tồn đọng & tạo bài Flash Sale xả kho 1 chạm",
        keywords: "lo hang can date han su dung hsd fefo ton kho xa kho flash sale",
        icon: Package,
        action: () => go("network-crm", "batch-expiry"),
      },
      {
        id: "tool-quick-contract",
        pinKey: "network-crm:quick-contract",
        group: lang === "vi" ? "Tài chính & Vận hành" : "Finance & Ops",
        title: lang === "vi" ? "Biên Bản Đặt Cọc & Hợp Đồng Sỉ Ký Tay Trên Mobile" : "Quick Deposit Receipt & Contract Sign",
        subtitle: "CRM · Ký tay cảm ứng 2 bên trực tiếp trên màn hình & xuất bản A4 có QR xác thực",
        keywords: "bien ban dat coc hop dong si ky tay chu ky dien tu xac nhan thanh toan a4",
        icon: FileText,
        action: () => go("network-crm", "quick-contract"),
      },
      {
        id: "tool-rfm-segments",
        pinKey: "network-crm:rfm-segments",
        group: lang === "vi" ? "Tiện ích Bán hàng" : "Sales Utilities",
        title: lang === "vi" ? "Phân Tệp Khách Hàng Thông Minh RFM (VIP, Mới, Sắp Rời Bỏ)" : "RFM Customer Segmentation",
        subtitle: "CRM · Tự phân 4 tệp khách từ lịch sử đơn & copy kịch bản chăm sóc cá nhân hóa",
        keywords: "rfm phan tep khach hang vip sap roi bo cham lai csv",
        icon: User,
        action: () => go("network-crm", "rfm-segments"),
      },
      {
        id: "tool-vcard-qr",
        pinKey: "network-crm:vcard-qr",
        group: lang === "vi" ? "Tiện ích Bán hàng" : "Sales Utilities",
        title: lang === "vi" ? "Danh Thiếp Điện Tử & QR Lưu Danh Bạ 1 Chạm (vCard)" : "Digital Business Card & vCard QR",
        subtitle: "CRM · Xuất ảnh danh thiếp 4 phong cách + file .VCF quét là lưu thẳng vào điện thoại",
        keywords: "danh thiep dien tu vcard qr luu danh ba vcf business card",
        icon: QrCode,
        action: () => go("network-crm", "vcard-qr"),
      },
      {
        id: "tool-campaign-hub",
        pinKey: "scheduler:campaign-hub",
        group: lang === "vi" ? "Lịch & Chiến dịch" : "Schedule & Campaigns",
        title: lang === "vi" ? "Trung Tâm Điều Phối Chiến Dịch Sale & Đếm Ngược" : "Mega-Sale Launch Hub & Countdown",
        subtitle: "Lịch đăng · Đồng hồ đếm ngược 4 số, preset 12/12–Tết & checklist liên phòng ban",
        keywords: "dem nguoc sale mega sale chien dich countdown checklist tet 12/12",
        icon: Flame,
        action: () => go("scheduler", "campaign-hub"),
      },
      {
        id: "tool-shift-kpi",
        pinKey: "scheduler:shift-kpi",
        group: lang === "vi" ? "Lịch & Chiến dịch" : "Schedule & Campaigns",
        title: lang === "vi" ? "Chia Ca Trực Page & Tính Thưởng KPI Sales" : "Shift Roster & Sales KPI Tracker",
        subtitle: "Lịch đăng · Phân 21 ca trực/tuần, chấm công ca, cộng đơn chốt & xuất bảng lương CSV",
        keywords: "ca truc page cham cong kpi sale luong thuong hoa hong nhan su",
        icon: CalendarDays,
        action: () => go("scheduler", "shift-kpi"),
      },
      {
        id: "tool-touchpoint-qr",
        pinKey: "scheduler:touchpoint-qr",
        group: lang === "vi" ? "Lịch & Chiến dịch" : "Schedule & Campaigns",
        title: lang === "vi" ? "Trung Tâm Link UTM & Poster QR Đo Kênh Bán Hàng" : "UTM Links & Printable QR Touchpoints",
        subtitle: "Lịch đăng · Tạo link UTM & Poster QR cho Standee, Hộp giao hàng, TikTok Bio, Zalo OA",
        keywords: "utm link qr poster standee hop giao hang do kenh ban hang chuyen doi",
        icon: QrCode,
        action: () => go("scheduler", "touchpoint-qr"),
      },
      {
        id: "tool-voice-script-remix",
        pinKey: "ai-studio:voice-remix",
        group: lang === "vi" ? "Tạo Video & Thiết Kế (0đ)" : "Video & Design (0đ)",
        title:
          lang === "vi"
            ? "Phòng Thu Voice AI, Chuẩn Hóa Dấu Câu, Trộn 27 Kịch Bản & Series Drama"
            : "Voice AI Studio, 27-Variant Script Mixer & Series Drama",
        subtitle: "AI Studio · Tự thêm dấu ngắt nghỉ tiếng Việt, tải .SRT & nhân bản 27 biến thể Hook×CTA",
        keywords: "voice ai giong doc dau cau ngat nghi srt tron 27 kich ban hook body cta series drama",
        icon: Mic,
        action: () => go("ai-studio", "voice-remix"),
      },
      {
        id: "tool-saas-affiliate-portal",
        group: lang === "vi" ? "Kinh doanh SaaS" : "SaaS Storefront",
        title:
          lang === "vi"
            ? "Chương Trình CTV Bán Phần Mềm SaaS (Link ?ref= · Hoa hồng 25–30% VietQR)"
            : "SaaS Partner Affiliate Portal (25–30% Commission)",
        subtitle: "CRM & Báo Giá · Lấy link giới thiệu SocialFlow, theo dõi khách nâng gói & rút hoa hồng VietQR",
        keywords: "ctv ban phan mem saas affiliate hoa hong 25% 30% rut tien vietqr link gioi thieu",
        icon: Award,
        action: () => go("network-crm", "saas-affiliate"),
      },
      ...(onOpenTasteQuiz
        ? [
            {
              id: "tool-taste-quiz",
              group: lang === "vi" ? "Tiện ích WOW (0đ)" : "WOW Utilities",
              title: lang === "vi" ? "Trắc Nghiệm Tìm Gu Cà Phê 30 Giây (?quiz=1)" : "30s Coffee Taste Quiz (?quiz=1)",
              subtitle: "Phân tích hồ sơ vị giác 5 trục & gợi ý mẻ rang ROAR hợp gu kèm nút đặt 1 chạm",
              keywords: "tim gu ca phe quiz trac nghiem vi giac goi y hat qr",
              icon: Sparkles,
              action: () => {
                onClose();
                onOpenTasteQuiz();
              },
            },
          ]
        : []),
      ...(onOpenBrewTimer
        ? [
            {
              id: "tool-brew-timer",
              group: lang === "vi" ? "Tiện ích WOW (0đ)" : "WOW Utilities",
              title: lang === "vi" ? "Đồng Hồ Hướng Dẫn Pha Chế Tương Tác (?brew=1)" : "Interactive Brew Timer (?brew=1)",
              subtitle: "Tự tính lượng nước theo gram & đếm ngược từng nhịp rót (Phin, Espresso, V60, Cold Brew)",
              keywords: "dong ho pha che brew timer phin espresso v60 cold brew cong thuc",
              icon: FlaskConical,
              action: () => {
                onClose();
                onOpenBrewTimer();
              },
            },
          ]
        : []),
      ...(onOpenB2bCalc
        ? [
            {
              id: "tool-b2b-calc",
              group: lang === "vi" ? "Tiện ích WOW (0đ)" : "WOW Utilities",
              title: lang === "vi" ? "Máy Tính Giá Vốn Ly & Lợi Nhuận Mở Quán B2B (?calc=1)" : "B2B Cafe Profit Calculator (?calc=1)",
              subtitle: "Tính COGS từng ly, điểm hòa vốn, chiết khấu sỉ 5–10% & xuất PDF gửi Zalo chốt quán",
              keywords: "may tinh gia von ly loi nhuan mo quan b2b cogs pdf chiet khau si",
              icon: Calculator,
              action: () => {
                onClose();
                onOpenB2bCalc();
              },
            },
          ]
        : []),
      ...(onOpenWarRoom
        ? [
            {
              id: "tool-war-room",
              group: lang === "vi" ? "Tiện ích WOW (0đ)" : "WOW Utilities",
              title: lang === "vi" ? "Màn Hình TV Xưởng Rang & CEO War-Room (Toàn màn hình)" : "Live Roastery & CEO TV War-Room",
              subtitle: "Hiển thị đồng hồ lớn, tiến độ doanh thu tháng, hàng đợi xưởng rang & lịch đăng live",
              keywords: "tv mode war room man hinh lon xuong rang ceo dashboard truc quan",
              icon: BarChart3,
              action: () => {
                onClose();
                onOpenWarRoom();
              },
            },
          ]
        : []),
      {
        id: "tool-full-funnel-orchestrator",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title:
          lang === "vi"
            ? "Chạy Toàn Trình 1-Chạm: Tự Tìm Khách, Chăm Sóc & Lên Kịch Bản"
            : "1-Click Full-Funnel: Lead Hunt, Drip Care & Playbook",
        subtitle: "Tự động hóa · 6 pha tự vận hành: Săn Lead, Trích Comment, Chăm 1→3→14→30 ngày & Chạy toàn bộ",
        keywords: "toan trinh 1 cham chay toan bo tu tim khach san lead comment cham soc 1 3 14 30 ngay len kich ban playbook full funnel",
        icon: Flame,
        action: () => go("automation", "full-funnel"),
      },
      {
        id: "tool-growth-autopilot",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title:
          lang === "vi"
            ? "Tự Động Phát Triển MXH, Khách Hàng & Đồng Hồ 24/7"
            : "Social Growth, Lead Acquisition & 24/7 Daily Clock",
        subtitle: "Tự động hóa · Tự lấp lịch 7 ngày đa Fanpage, tìm khách mới & chăm +3 ngày 5 sao",
        keywords: "tang truong mxh phat trien khach hang fanpage dong ho 24/7 cham soc 5 sao review",
        icon: Sparkles,
        action: () => go("automation", "growth"),
      },
      {
        id: "tool-autonomous-247",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title:
          lang === "vi"
            ? "Cron 24/7, Auto-Bank VietQR & Cổng Vận Đơn GHTK/GHN"
            : "24/7 Cron, Auto-Bank VietQR & Carrier Sync",
        subtitle: "Tự động hóa · Đối soát SePay/Casso, đẩy vận đơn GHTK/GHN & Bản tin CEO",
        keywords: "cron webhook 24/7 tu van hanh luat neu thi ban tin ceo digest telegram bank sepay casso ghtk ghn van don",
        icon: Sparkles,
        action: () => go("automation", "autonomous"),
      },
      {
        id: "tool-supply-recurring",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title:
          lang === "vi"
            ? "Lịch Giao Định Kỳ Quán Sỉ & Kho Nhân Xanh (BOM + Auto-PO)"
            : "Recurring B2B/B2C Subscriptions & Green Bean BOM",
        subtitle: "CRM & Báo Giá · Tự sinh đơn định kỳ 7–30 ngày, tự trừ nhân xanh 18% & xuất PO PDF",
        keywords: "dinh ky subscription quan si kho nhan xanh bom bao bi po pdf nhap hang",
        icon: Repeat,
        action: () => go("network-crm", "supply-recurring"),
      },
      {
        id: "tool-brand-card",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title: lang === "vi" ? "Tạo Ảnh Card & Mã QR (.PNG 1:1 / 4:5)" : "Brand Visual Card & QR",
        subtitle: "Studio Nội dung & Media · Không cần Canva",
        keywords: "canva anh card qr png thiet ke roar",
        icon: Palette,
        action: () => go("ai-studio", "brand-card"),
      },
      {
        id: "tool-teleprompter",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title: lang === "vi" ? "Livestream & Màn Hình Chạy Chữ Teleprompter" : "Live & Teleprompter",
        subtitle: "Studio Nội dung & Media · Kịch bản 30–45 phút",
        keywords: "livestream live teleprompter chay chu kich ban",
        icon: Radio,
        action: () => go("ai-studio", "teleprompter"),
      },
      {
        id: "tool-pdf-quote",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title: lang === "vi" ? "Xuất Bảng Báo Giá B2B / Hộp Quà PDF" : "B2B Quotation PDF Builder",
        subtitle: "CRM & Báo Giá · Tự tính chiết khấu 5–15% & VAT",
        keywords: "bao gia pdf b2b hop qua chiet khau vat zalo",
        icon: FileText,
        action: () => go("network-crm", "catalog"),
      },
      {
        id: "tool-orders-labels",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title:
          lang === "vi"
            ? "Sổ Đơn, Lãi Ròng, Công Nợ, VietQR & Lệnh Rang Xưởng PDF"
            : "Orders, Net Margin, Receivables, VietQR & Roast Sheet",
        subtitle: "CRM & Báo Giá · Lãi ròng COGS, thu tiền VietQR, gộp mẻ rang & tem QR",
        keywords: "don hang phieu giao tem ngay rang vietqr lai rong cong no cogs lenh rang xuong k80",
        icon: Package,
        action: () => go("network-crm", "orders"),
      },
      {
        id: "tool-bank-sms-match",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title:
          lang === "vi"
            ? "Gạch Nợ Tự Động Từ Tin Nhắn SMS / Sao Kê Ngân Hàng"
            : "Smart Bank SMS & Statement Auto-Reconcile",
        subtitle: "Dán biến động số dư VCB/TCB/MB → tự bắt mã đơn & đánh dấu Đã thu tiền",
        keywords: "gach no bank sms sao ke ngan hang doi soat chuyen khoan vietqr",
        icon: Landmark,
        action: () => {
          window.sessionStorage?.setItem("sf_pending_order_modal", "bank_sms");
          window.dispatchEvent(new CustomEvent("socialflow_open_order_modal", { detail: "bank_sms" }));
          go("network-crm", "orders");
        },
      },
      {
        id: "tool-bulk-zalo-orders",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title:
          lang === "vi"
            ? "Nhập Đơn Hàng Loạt Từ Tin Nhắn Zalo Hoặc File Excel (.XLSX)"
            : "Bulk Order Importer (Zalo Paste / Excel)",
        subtitle: "Dán nhiều dòng chốt đơn cùng lúc hoặc tải Excel CTV để tạo hàng loạt đơn",
        keywords: "nhap don hang loat zalo excel xlsx csv bulk paste ctv",
        icon: ClipboardList,
        action: () => {
          window.sessionStorage?.setItem("sf_pending_order_modal", "bulk_paste");
          window.dispatchEvent(new CustomEvent("socialflow_open_order_modal", { detail: "bulk_paste" }));
          go("network-crm", "orders");
        },
      },
      {
        id: "tool-b2b-aging-statement",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title:
          lang === "vi"
            ? "Bảng Đối Soát Công Nợ Sỉ Theo Quán & 1 Mã VietQR Tổng (.PDF)"
            : "B2B Receivables Aging Statement & Unified VietQR PDF",
        subtitle: "Gom đơn công nợ 15 ngày từng quán, cảnh báo quá hạn & xuất PDF gửi Zalo",
        keywords: "cong no si b2b aging doi soat vietqr tong qua han pdf",
        icon: Building2,
        action: () => {
          window.sessionStorage?.setItem("sf_pending_order_modal", "b2b_statement");
          window.dispatchEvent(
            new CustomEvent("socialflow_open_order_modal", { detail: "b2b_statement" }),
          );
          go("network-crm", "orders");
        },
      },
      {
        id: "tool-affiliates",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title:
          lang === "vi"
            ? "CTV, Barista & Hoa Hồng Giới Thiệu (Affiliate Link & QR)"
            : "Affiliates, Referral Links & Commission CSV",
        subtitle: "CRM & Báo Giá · Tự tạo link ?ref=, QR đối tác & xuất CSV đối soát tháng",
        keywords: "ctv affiliate hoa hong gioi thieu barista ref qr csv doi soat",
        icon: Award,
        action: () => go("network-crm", "affiliates"),
      },
      ...(onOpenMiniCatalog
        ? [
            {
              id: "tool-mini-catalog",
              group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
              title:
                lang === "vi"
                  ? "Mở Trang Mini-Catalog Bio Link Công Khai (?catalog=1)"
                  : "Open Public Bio Link Mini-Catalog (?catalog=1)",
              subtitle: "Gắn Bio TikTok/Facebook/Zalo · Hiện đủ SKU, giá sỉ/lẻ & 1 chạm đặt ngay",
              keywords: "mini catalog bio link storefront menu san pham ban hang tiktok zalo",
              icon: Store,
              action: () => {
                onClose();
                onOpenMiniCatalog();
              },
            },
          ]
        : []),
      ...(onOpenRoasterMode
        ? [
            {
              id: "tool-roaster-mobile",
              group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
              title:
                lang === "vi"
                  ? "Mở Giao Diện Xưởng Rang & Đóng Gói (Mobile Staff Mode)"
                  : "Open Roastery & Packing Mobile Mode",
              subtitle: "Màn hình tối giản cho thợ rang: mẻ rang kg, in Tem QR, đẩy GHTK (ẩn doanh thu)",
              keywords: "xuong rang dong goi roaster mobile nhan vien staff an doanh thu",
              icon: Flame,
              action: () => {
                onClose();
                onOpenRoasterMode();
              },
            },
          ]
        : []),
      ...(onOpenOrderTracker
        ? [
            {
              id: "tool-order-tracker",
              group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
              title:
                lang === "vi"
                  ? "Mở Cổng Tra Cứu Đơn Hàng & Lô Rang (?track=1)"
                  : "Open Public Order & Roast Tracker (?track=1)",
              subtitle: "Khách tự nhập SĐT/mã đơn xem tiến độ rang, mã vận đơn & hướng dẫn pha chế",
              keywords: "tra cuu don hang track van don lo rang ghtk ghn huong dan pha",
              icon: Truck,
              action: () => {
                onClose();
                onOpenOrderTracker();
              },
            },
          ]
        : []),
      ...(onOpenSaaSLanding
        ? [
            {
              id: "tool-saas-landing",
              group: lang === "vi" ? "Kinh doanh SaaS" : "SaaS Storefront",
              title:
                lang === "vi"
                  ? "Mở Trang Kinh Doanh & Bảng Giá SaaS SocialFlow (?landing=1)"
                  : "Open SocialFlow SaaS Sales & Pricing Page (?landing=1)",
              subtitle: "Trang bán phần mềm · Máy tính ROI, bảng giá Starter/Pro/Agency, VietQR & Đại lý 25–30%",
              keywords: "saas landing ban hang bang gia vietqr dai ly ctv white label kinh doanh",
              icon: Store,
              action: () => {
                onClose();
                onOpenSaaSLanding();
              },
            },
          ]
        : []),
      {
        id: "tool-saas-customers",
        group: lang === "vi" ? "Kinh doanh SaaS" : "SaaS Storefront",
        title:
          lang === "vi"
            ? "Quản Lý Khách Hàng Mua Phần Mềm, License Key & Đại Lý SaaS"
            : "SaaS Customers, License Keys & Agency Partners CRM",
        subtitle: "Duyệt chuyển khoản VietQR, cấp mã bản quyền, gia hạn gói & xuất Word/Excel/PDF",
        keywords: "khach hang ban phan mem saas license key gia han vietqr dai ly ctv mrr arr",
        icon: Building2,
        action: () => go("admin-cms", "saas-customers"),
      },
      {
        id: "tool-user-rbac",
        group: lang === "vi" ? "Quản trị & Bảo mật" : "Admin & Security",
        title:
          lang === "vi"
            ? "Quản Lý User, Phân Quyền Admin & Ma Trận RBAC"
            : "User Management, Admin Roles & RBAC Matrix",
        subtitle: "Thêm User Google ID / Thành viên, cấp quyền Admin, tùy chỉnh 9 phân hệ, khóa & đổi mật khẩu",
        keywords: "user admin phan quyen rbac thanh vien nhan vien khoa tai khoan doi mat khau google id",
        icon: UserCog,
        action: () => go("admin-cms", "team"),
      },
      ...(onExportCeoWord
        ? [
            {
              id: "tool-ceo-word",
              group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
              title:
                lang === "vi"
                  ? "Xuất Báo Cáo Điều Hành Tháng CEO (.DOC Word)"
                  : "Export CEO Monthly Executive Report (.DOC Word)",
              subtitle: "File Word chuẩn tiếng Việt có dấu · Doanh thu, Lãi ròng, Top SKU, VIP & CTV",
              keywords: "bao cao ceo thang word doc doanh thu lai rong cong no cogs",
              icon: FileText,
              action: () => {
                onClose();
                onExportCeoWord();
              },
            },
          ]
        : []),
      ...(onExportCeoPdf
        ? [
            {
              id: "tool-ceo-pdf",
              group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
              title:
                lang === "vi"
                  ? "Xuất Báo Cáo Điều Hành Tháng CEO (.PDF)"
                  : "Export CEO Monthly Executive Report (.PDF)",
              subtitle: "Tổng hợp Doanh thu, Lãi ròng COGS, Công nợ, Top SKU, Khách VIP & Hoa hồng CTV",
              keywords: "bao cao ceo thang pdf doanh thu lai rong cong no cogs",
              icon: FileText,
              action: () => {
                onClose();
                onExportCeoPdf();
              },
            },
          ]
        : []),
      ...(onExportCeoExcel
        ? [
            {
              id: "tool-ceo-excel",
              group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
              title:
                lang === "vi"
                  ? "Xuất Sổ Kế Toán & Công Nợ Đa Sheet (.XLSX)"
                  : "Export Multi-Sheet Accounting Ledger (.XLSX)",
              subtitle: "File Excel gồm TongQuan_CEO, SoDonHang, KhachVIP & HoaHong_CTV (0đ offline)",
              keywords: "excel xlsx ke toan so don hang cong no ctv bao cao",
              icon: FileSpreadsheet,
              action: () => {
                onClose();
                onExportCeoExcel();
              },
            },
          ]
        : []),
      ...(onRestoreDailySnapshot
        ? [
            {
              id: "tool-restore-snapshot",
              group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
              title:
                lang === "vi"
                  ? "Khôi Phục Bản Chụp Tự Động Hôm Nay (Daily Snapshot)"
                  : "Restore Latest Daily Auto-Snapshot",
              subtitle: "Hoàn nguyên an toàn dữ liệu đơn hàng, lịch đăng & CRM nếu lỡ thao tác nhầm",
              keywords: "khoi phuc snapshot ban chup tu dong sao luu backup hoan tac",
              icon: History,
              action: () => {
                onClose();
                onRestoreDailySnapshot();
              },
            },
          ]
        : []),
      ...(onOpenWorkspacePresets
        ? [
            {
              id: "tool-workspace-presets",
              group: lang === "vi" ? "Tiện ích toàn app" : "App-Wide Utilities",
              title: lang === "vi" ? "Chế Độ Gọn Theo Vai Trò (Shop Lẻ / Sỉ B2B / Creator)" : "Focused Workspace Mode",
              subtitle: "Tự ghim sẵn 6–8 công cụ trọng tâm & thu gọn tab phụ cho nhân viên dễ thao tác",
              keywords: "che do gon preset vai tro shop le ban si b2b creator an tab focus",
              icon: SlidersHorizontal,
              action: () => {
                onClose();
                onOpenWorkspacePresets();
              },
            },
          ]
        : []),
      ...(onOpenCashbook
        ? [
            {
              id: "tool-mini-cashbook",
              group: lang === "vi" ? "Tiện ích toàn app" : "App-Wide Utilities",
              title: lang === "vi" ? "Sổ Thu – Chi & Dòng Tiền Thực Hằng Ngày (Mini Cashbook)" : "Daily Income & Expense Cashbook",
              subtitle: "Ghi nhanh nạp Ads, bao bì, ship, thu đơn · Tự cộng vào Báo cáo tuần/tháng",
              keywords: "so thu chi cashbook dong tien thuc nap ads bao bi bu ship tien mat loi nhuan",
              icon: Wallet,
              action: () => {
                onClose();
                onOpenCashbook();
              },
            },
          ]
        : []),
      ...(onOpenSnippets
        ? [
            {
              id: "tool-quick-snippets",
              group: lang === "vi" ? "Tiện ích toàn app" : "App-Wide Utilities",
              title: lang === "vi" ? "Ngăn Kéo Mẫu Copy Nhanh Zalo / Messenger" : "Quick Copy Snippets Drawer",
              subtitle: "Copy 1 chạm số tài khoản VietQR, địa chỉ, chính sách ship & mẫu xin 5 sao",
              keywords: "mau copy nhanh snippet zalo messenger stk vietqr chinh sach ship 5 sao",
              icon: ClipboardCopy,
              action: () => {
                onClose();
                onOpenSnippets();
              },
            },
          ]
        : []),
      ...(onOpenBrandKit
        ? [
            {
              id: "tool-shared-brand-kit",
              group: lang === "vi" ? "Tiện ích toàn app" : "App-Wide Utilities",
              title: lang === "vi" ? "Brand Kit Dùng Chung Toàn App (Logo · Màu · VietQR)" : "Shared App-Wide Brand Kit",
              subtitle: "Đổi 1 chỗ — tự đồng bộ Logo, Hotline, Địa chỉ & VietQR sang mọi Studio & Báo cáo",
              keywords: "brand kit logo mau thuong hieu hotline vietqr dong bo toan app",
              icon: Palette,
              action: () => {
                onClose();
                onOpenBrandKit();
              },
            },
          ]
        : []),
      ...(onOpenBackup
        ? [
            {
              id: "tool-backup-restore-json",
              group: lang === "vi" ? "Tiện ích toàn app" : "App-Wide Utilities",
              title: lang === "vi" ? "Sao Lưu & Chuyển Máy 1-Chạm (.JSON)" : "1-Click Backup & Device Transfer (.JSON)",
              subtitle: "Tải toàn bộ dữ liệu sản xuất về 1 file .json hoặc khôi phục sang máy mới tức thì",
              keywords: "sao luu backup chuyen may json khoi phuc restore du lieu du phong",
              icon: HardDriveDownload,
              action: () => {
                onClose();
                onOpenBackup();
              },
            },
          ]
        : []),
      ...(onOpenExecutiveReport
        ? [
            {
              id: "tool-executive-report-1page",
              group: lang === "vi" ? "Tiện ích toàn app" : "App-Wide Utilities",
              title: lang === "vi" ? "Báo Cáo Chốt Tuần / Chốt Tháng 1 Trang (PNG & PDF)" : "1-Page Weekly / Monthly Executive Report",
              subtitle: "Tự gom số liệu toàn app · Xuất ảnh PNG gửi Zalo hoặc in PDF A4 trình sếp/đối tác",
              keywords: "bao cao chot tuan chot thang 1 trang png pdf zalo tong hop doanh thu cong no",
              icon: FileBarChart2,
              action: () => {
                onClose();
                onOpenExecutiveReport();
              },
            },
          ]
        : []),
      ...(onToggleFontScale
        ? [
            {
              id: "tool-toggle-font-scale",
              group: lang === "vi" ? "Tiện ích toàn app" : "App-Wide Utilities",
              title: lang === "vi" ? "Bật / Tắt Chế Độ Cỡ Chữ Lớn (A+)" : "Toggle Large Readability Font Scale (A+)",
              subtitle: "Phóng chữ toàn app dễ nhìn cả ngày trên điện thoại & máy tính",
              keywords: "co chu lon font size a+ de doc phong to chu giao dien",
              icon: Type,
              action: () => {
                onClose();
                onToggleFontScale();
              },
            },
          ]
        : []),
      ...(onToggleDarkMode
        ? [
            {
              id: "tool-dark-mode",
              group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
              title:
                lang === "vi"
                  ? "Bật / Tắt Chế Độ Giao Diện Tối (Dark Mode)"
                  : "Toggle Dark / Light Theme",
              subtitle: "Giao diện dịu mắt cho nhân sự trực page & xưởng rang buổi tối",
              keywords: "dark mode toi sang giao dien theme ban dem",
              icon: Sparkles,
              action: () => {
                onClose();
                onToggleDarkMode();
              },
            },
          ]
        : []),
      ...(onOpenAccountModal
        ? [
            {
              id: "tool-account-rbac",
              group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
              title:
                lang === "vi"
                  ? "Chuyển Tài Khoản (Google ID / Thành viên) & Phân Quyền"
                  : "Switch Account (Google ID / Member) & RBAC",
              subtitle: "Đăng nhập Google ID, tài khoản Thành viên hoặc khởi tạo Quản trị viên",
              keywords: "tai khoan dang nhap google id thanh vien phan quyen rbac admin",
              icon: UserCog,
              action: () => {
                onClose();
                onOpenAccountModal();
              },
            },
          ]
        : []),
      {
        id: "tool-cogs-calc",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title:
          lang === "vi"
            ? "Máy Tính Giá Vốn COGS & Định Giá Sỉ/Lẻ Theo Mẻ Rang"
            : "COGS & Margin Pricing Calculator",
        subtitle: "CRM & Báo Giá → Kho & PDF · Hao hụt rang 18%, bao bì, CTV & áp dụng 1 chạm",
        keywords: "cogs gia von dinh gia si le bien lai hao hut rang 18%",
        icon: Calculator,
        action: () => go("network-crm", "catalog"),
      },
      ...(onOpenSelfOrderPortal
        ? [
            {
              id: "tool-self-order-portal",
              group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
              title:
                lang === "vi"
                  ? "Mở Cổng Khách Tự Đặt Hàng & Quét VietQR (?order=1)"
                  : "Open Customer Self-Order & QR Reorder Portal",
              subtitle: "Storefront công khai · Khách quét QR trên túi cà phê đặt lại trong 1 chạm",
              keywords: "self order tu dat hang portal storefront qr tai don vietqr",
              icon: QrCode,
              action: () => {
                onClose();
                onOpenSelfOrderPortal();
              },
            },
          ]
        : []),
      {
        id: "tool-kanban",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title: lang === "vi" ? "Pipeline Sỉ B2B Kanban & Nhắc Tái Đặt 14–21 Ngày" : "B2B Sales Kanban",
        subtitle: "CRM & Báo Giá · 5 chặng chốt sỉ chủ quán",
        keywords: "kanban pipeline si chu quan tai dat mau thu 500g",
        icon: Kanban,
        action: () => go("network-crm", "kanban"),
      },
      {
        id: "tool-inbox",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title: lang === "vi" ? "Hộp Thư Đa Kênh & Phím Tắt /Macros" : "Unified Inbox & /Macros",
        subtitle: "CRM & Báo Giá · Gõ /gia-si, /mau-thu, /qua-tet",
        keywords: "hop thu inbox macro phim tat gia si mau thu oem",
        icon: Inbox,
        action: () => go("network-crm", "inbox"),
      },
      {
        id: "tool-seasonal",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title: lang === "vi" ? "Chiến Dịch Mùa Vụ & Lễ Tết (Tết, 8/3, Trung Thu, 20/10)" : "Seasonal Campaigns",
        subtitle: "Lịch đăng & Fanpage · Sinh chuỗi 4 bài tự động",
        keywords: "mua vu le tet trung thu 8/3 20/10 giang sinh black friday",
        icon: CalendarDays,
        action: () => go("scheduler", "seasonal"),
      },
      {
        id: "tool-ab-lab",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title: lang === "vi" ? "Phòng Thử Nghiệm Tiêu Đề A/B & Khung Giờ Vàng" : "A/B Headline Lab",
        subtitle: "Lịch đăng & Fanpage · 3 biến thể UTM riêng biệt",
        keywords: "ab test tieu de khung gio vang utm",
        icon: FlaskConical,
        action: () => go("scheduler", "ab-lab"),
      },
      {
        id: "tool-evergreen",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title: lang === "vi" ? "Tái Chế Bài Thắng (Evergreen Auto-Recycle)" : "Evergreen Recycle",
        subtitle: "Lịch đăng & Fanpage · Đổi góc nhìn & xếp lịch +30 ngày",
        keywords: "tai che evergreen bai thang lap lich",
        icon: Repeat,
        action: () => go("scheduler", "evergreen"),
      },
      {
        id: "tool-roi",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title: lang === "vi" ? "Bảng Tính ROI & Tiền Quảng Cáo Tiết Kiệm" : "ROI & Ad-Spend Calculator",
        subtitle: "Phân tích & ROI · Biểu đồ doanh thu từng Fanpage",
        keywords: "roi doanh thu quang cao cpm phan tich bao cao",
        icon: BarChart3,
        action: () => go("analytics"),
      },
      {
        id: "tool-security",
        group: lang === "vi" ? "Công cụ nhanh" : "Quick Tools",
        title: lang === "vi" ? "Cảnh Báo Telegram/Zalo, Facebook Graph & Sao Lưu JSON" : "Alerts & JSON Backup",
        subtitle: "Bảo mật & Tích hợp · Kết nối trực tiếp & Backup toàn bộ",
        keywords: "telegram zalo webhook facebook token backup json sao luu",
        icon: ShieldCheck,
        action: () => go("security-cloud"),
      },
    ];

    const catalogItems: CommandItem[] = loadProductCatalog().map((p) => ({
      id: `sku-${p.id}`,
      group: lang === "vi" ? "Kho Sản Phẩm (SKU)" : "Product Catalog",
      title: `${p.sku} · ${p.name}`,
      subtitle: `Sỉ: ${formatVnd(p.wholesalePriceVnd)} · Lẻ: ${formatVnd(p.retailPriceVnd)} / ${p.unit}`,
      keywords: `${p.sku} ${p.name} ${p.category} ${p.keywords.join(" ")}`,
      icon: Package,
      action: () => go("network-crm", "catalog"),
    }));

    const contactItems: CommandItem[] = contacts.slice(0, 12).map((c) => ({
      id: `lead-${c.id}`,
      group: lang === "vi" ? "Khách hàng CRM" : "CRM Contacts",
      title: `${c.fullName} · ${c.phone}`,
      subtitle: `${c.city} · ${c.interest}`,
      keywords: `${c.fullName} ${c.phone} ${c.city} ${c.interest}`,
      icon: User,
      action: () => go("network-crm", "crm"),
    }));

    const pageItems: CommandItem[] = fanpages.slice(0, 8).map((p) => ({
      id: `page-${p.id}`,
      group: lang === "vi" ? "Fanpage & Kênh" : "Channels",
      title: p.name,
      subtitle: `${p.platform} · ${p.dailyViews.toLocaleString("vi-VN")} view/ngày`,
      keywords: `${p.name} ${p.platform} ${p.handle}`,
      icon: Sparkles,
      action: () => go("scheduler", "fanpages"),
    }));

    const postItems: CommandItem[] = posts.slice(0, 6).map((p) => ({
      id: `post-${p.id}`,
      group: lang === "vi" ? "Lịch bài đăng" : "Scheduled Posts",
      title: p.title,
      subtitle: `${p.targetPage} · ${p.scheduledAt}`,
      keywords: `${p.title} ${p.targetPage}`,
      icon: CalendarDays,
      action: () => go("scheduler", "schedule"),
    }));

    return [...tools, ...catalogItems, ...contactItems, ...pageItems, ...postItems];
  }, [
    lang,
    contacts,
    fanpages,
    posts,
    onClose,
    onJump,
    onOpenSelfOrderPortal,
    onOpenMiniCatalog,
    onOpenOrderTracker,
    onOpenRoasterMode,
    onOpenAccountModal,
    onToggleDarkMode,
    onExportCeoWord,
    onExportCeoPdf,
    onExportCeoExcel,
    onOpenSaaSLanding,
    onRestoreDailySnapshot,
  ]);

  const filtered = useMemo(() => {
    const q = normalizeVietnameseSearch(query.trim());
    if (!q) {
      // Float user-pinned tools to the very top when search is blank
      const pinned = items.filter((it) => it.pinKey && pinnedIds.includes(it.pinKey));
      const rest = items.filter((it) => !it.pinKey || !pinnedIds.includes(it.pinKey));
      return [...pinned, ...rest].slice(0, 18);
    }
    return items
      .filter((it) => {
        const hay = normalizeVietnameseSearch(`${it.title} ${it.subtitle} ${it.keywords} ${it.group}`);
        return hay.includes(q);
      })
      .slice(0, 18);
  }, [items, query, pinnedIds]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4">
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((i) =>
                  filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0,
                );
              } else if (e.key === "Enter" && filtered[activeIndex]) {
                e.preventDefault();
                filtered[activeIndex].action();
              } else if (e.key === "Escape") {
                onClose();
              }
            }}
            placeholder={
              lang === "vi"
                ? "Tìm công cụ, khách hàng, SKU (VD: cong no, can date, bao hanh, lai lo, video)..."
                : "Jump to tool, customer, phone, or SKU..."
            }
            className="flex-1 text-sm bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.length > 0 ? (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIndex;
              const isPinned = Boolean(item.pinKey && pinnedIds.includes(item.pinKey));
              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`w-full px-4 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                    selected
                      ? "bg-blue-50 dark:bg-blue-950/50"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <button
                    type="button"
                    onClick={item.action}
                    className="flex-1 text-left flex items-center gap-3 min-w-0 py-0.5"
                  >
                    <div
                      className={`p-2 rounded-lg shrink-0 ${
                        selected
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.pinKey && (
                      <button
                        type="button"
                        aria-label={isPinned ? "Bỏ ghim" : "Ghim lên đầu"}
                        title={isPinned ? "Bỏ ghim" : "Ghim công cụ yêu thích"}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPinnedIds(togglePinnedToolId(item.pinKey!));
                        }}
                        className="p-1.5 rounded-md text-slate-400 hover:text-amber-500"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            isPinned ? "fill-amber-500 text-amber-500" : ""
                          }`}
                        />
                      </button>
                    )}
                    <span className="text-[10px] font-medium text-slate-400 hidden sm:inline">
                      {item.group}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              {lang === "vi"
                ? `Không tìm thấy kết quả cho "${query}". Thử gõ "cong no", "can date", "bao hanh", "lai lo" hoặc "video".`
                : `No results for "${query}".`}
            </div>
          )}
        </div>

        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            {lang === "vi"
              ? "Bấm ngôi sao ★ để ghim công cụ yêu thích · Tìm không dấu cực nhanh"
              : "Star ★ to pin favorite tools · Accent-insensitive search"}
          </span>
          <span className="font-mono">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
}
