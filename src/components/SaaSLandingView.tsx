import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Cpu,
  Globe,
  Home,
  Layers,
  LogIn,
  Menu,
  Palette,
  QrCode,
  Repeat,
  Rss,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Tv,
  Users,
  Workflow,
  X,
  Zap,
} from "lucide-react";
const brandAvatarImg = "/icon.svg";
import founderRoarImg from "../assets/images/founder_roar_avatar_1796985525363.jpg";
import heroAutomationImg from "../assets/images/hero_automation_suite_1796980953343.jpg";
import bentoStudioImg from "../assets/images/bento_content_studio_1796980955959.jpg";
import { LangToggle } from "./LangToggle";
import type { Language } from "../types/app";
import { sendHotLeadAlert } from "../utils/hotLeadAlerts";
import { SOCIVI_COMMERCIAL_CONFIG } from "../config/brand";

interface SaaSLandingViewProps {
  lang: Language;
  isSignedIn: boolean;
  onToggleLang: () => void;
  onOpenLogin: () => void;
  onStartFreeTrial: (planName?: string) => void;
  onBackToApp?: () => void;
  onOpenWiki?: () => void;
}

interface PricingTier {
  id: "starter" | "pro" | "agency";
  code: string;
  name: string;
  audienceVi: string;
  audienceEn: string;
  monthlyVnd: number;
  recommended?: boolean;
  limitSummaryVi: string;
  limitSummaryEn: string;
  featuresVi: string[];
  featuresEn: string[];
}

type ModuleCategory =
  | "all"
  | "automation"
  | "publish"
  | "ai"
  | "design"
  | "crm"
  | "finance";

interface EcosystemModule {
  id: string;
  category: Exclude<ModuleCategory, "all">;
  icon: React.ElementType;
  code: string;
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  toolsVi: string[];
  toolsEn: string[];
}

const ECOSYSTEM_MODULES: EcosystemModule[] = [
  {
    id: "workflow-canvas",
    category: "automation",
    icon: Workflow,
    code: "01",
    titleVi: "Visual Workflow Canvas Đa Nhánh",
    titleEn: "Multi-Branch Visual Workflow Canvas",
    summaryVi:
      "Kéo thả Node tự do tọa độ X/Y, rẽ nhánh IF/Switch/Merge/Delay, chạy thử webhook thật kèm JSON đầu ra từng bước.",
    summaryEn:
      "Freeform X/Y drag-and-drop node graph with IF/Switch/Merge/Delay routing and live JSON payloads.",
    toolsVi: [
      "Canvas X/Y kéo thả + Đường nối Bezier nhánh TRUE / FALSE & Merge",
      "Lịch Cron Máy Chủ (GMT+7) & Link Webhook Đầu Vào riêng (/api/webhooks/in/...)",
      "Lịch sử thực thi Server & Hàng đợi Retry tự động 1 chạm",
      "Kho Credential Vault tập trung & Xuất/Nhập file .JSON chia sẻ luồng",
    ],
    toolsEn: [
      "Freeform X/Y node canvas with TRUE/FALSE Bezier branches & Merge",
      "Server Cron schedules (GMT+7) & dedicated Public Inbound Webhook URLs",
      "Server-side execution history log & 1-click automatic Retry",
      "Centralized Credential Vault & portable .JSON workflow export/import",
    ],
  },
  {
    id: "autonomous-ops",
    category: "automation",
    icon: Zap,
    code: "02",
    titleVi: "Autopilot 24/7, Anti-Ban & Webhook Vận Hành",
    titleEn: "24/7 Autonomous Ops, Anti-Ban & Webhooks",
    summaryVi:
      "Chạy nền 24/7 theo đồng hồ sinh học 5 mốc giờ/ngày, đối soát ngân hàng tự động & đồng bộ vận chuyển.",
    summaryEn:
      "Scheduled daily routines, randomized Anti-Ban pacing, bank reconciliation & shipping dispatch.",
    toolsVi: [
      "Full-Funnel Autopilot & Kéo view chéo Fanpage giãn cách 45–165s",
      "Đồng hồ sinh học 5 lịch trình ngày (07:30 · 08:00 · 12:00 · 17:00 · 20:00)",
      "Webhook đối soát chuyển khoản SePay / Casso & Vận đơn GHTK/GHN/VTP",
      "Policy Guard chống vi phạm chính sách & Kho kịch bản Mùa vụ (Tết/Lễ)",
    ],
    toolsEn: [
      "Full-funnel autopilot & 45–165s randomized Anti-Ban cross-sharing",
      "5 daily operational clock routines running automatically on server",
      "Inbound Bank transfer webhooks (SePay/Casso) & GHTK/GHN shipping sync",
      "Platform Policy Guard & Seasonal Campaign blueprints",
    ],
  },
  {
    id: "publish-hub",
    category: "publish",
    icon: Share2,
    code: "03",
    titleVi: "Publish Hub 6 Kênh, Auto-Plug & Evergreen",
    titleEn: "6-Channel Publish Hub, Auto-Plug & Evergreen",
    summaryVi:
      "Soạn 1 bài gốc → biến thể theo 6 nền tảng → gắn Auto-Plug bình luận đầu tiên → tự tái đăng theo chu kỳ.",
    summaryEn:
      "Compose once, adapt across 6 networks, attach delayed first-comment links, and recycle winners.",
    toolsVi: [
      "Xuất bản đồng loạt Facebook, TikTok, Instagram, YT Shorts, Threads, Zalo",
      "Auto-Plug tự thả link đặt hàng / VietQR ở bình luận 1 sau +1/+3/+10 phút",
      "Evergreen Auto-Repost tự nhân bản & tái đăng sau 7 / 14 / 30 ngày",
      "Hàng đợi Giờ Vàng (Auto-Slot GMT+7) tự xếp lịch không cần chọn giờ",
    ],
    toolsEn: [
      "Simultaneous publishing to Facebook, TikTok, Instagram, YT Shorts, Threads & Zalo",
      "Delayed +1/+3/+10m first-comment Auto-Plug protecting organic reach",
      "Automated +7/+14/+30 day Evergreen reposting for high-converting posts",
      "Golden-hour Auto-Slot queues with zero manual scheduling friction",
    ],
  },
  {
    id: "agency-approval",
    category: "publish",
    icon: ShieldCheck,
    code: "04",
    titleVi: "Cổng Duyệt Agency, Lịch Tuần & Bản Đồ Giờ Vàng",
    titleEn: "Agency Approval Portal, Calendar & Best-Time Heatmap",
    summaryVi:
      "Tạo link duyệt bài riêng không cần đăng nhập cho khách hàng/sếp, đo bản đồ nhiệt giờ vàng & tái chế bài Viral.",
    summaryEn:
      "No-login client review links, multi-tier team queues, engagement heatmaps & viral recycling.",
    toolsVi: [
      "Cổng Duyệt Khách Hàng (?approval=) — xem trước từng kênh, duyệt & góp ý",
      "Bản đồ nhiệt Giờ Vàng GMT+7 & Tái chế bài Top Viral (Remix 1 chạm)",
      "Lịch nội dung trực quan Tuần/Tháng & Hàng đợi duyệt đội ngũ 2 cấp",
      "Campaign Launch Hub điều phối đồng bộ các chiến dịch mở bán",
    ],
    toolsEn: [
      "Shareable no-login Client Approval Portal (?approval=) with live feedback",
      "Day × Hour Best-Time Heatmap & 1-click Viral Post Recycler",
      "Visual Content Calendar, Weekly Board & 2-tier Team Approval Queue",
      "Campaign Launch Hub synchronizing multi-channel product launches",
    ],
  },
  {
    id: "ai-content-rss",
    category: "ai",
    icon: Rss,
    code: "05",
    titleVi: "Trạm Thu Thập URL / RSS & AI Content Engine (1→6)",
    titleEn: "URL / RSS Harvester & AI Content Engine (1→6)",
    summaryVi:
      "Dán link bài báo, RSS ngành hàng hoặc YouTube để AI tự bóc ý chính và nhân bản ngay thành 6 tài sản đa kênh.",
    summaryEn:
      "Harvest articles, RSS feeds, or YouTube URLs and atomize 1 brief into 6 channel-ready assets.",
    toolsVi: [
      "Trạm URL / RSS / YouTube Harvester lưu danh sách nguồn tin chạy mỗi sáng",
      "1 Brief → Bài Facebook + Auto-Plug, TikTok 30s, Carousel 5 slide, Thread, Zalo, Email",
      "Lưu Brand Voice & 4 Trụ cột nội dung (40% Giá trị / 25% Proof / 20% Story / 15% Offer)",
      "A/B Headline Lab, Kho Viral Hook Library & Competitor Swipe File",
    ],
    toolsEn: [
      "URL / RSS / YouTube Harvester with saved morning feed subscriptions",
      "1 Brief → Facebook, 30s TikTok script, 5-slide Carousel, Thread, Zalo & Email",
      "Persistent Brand Voice & 4 balanced Content Pillars",
      "A/B Headline Lab, Viral Hook Library & Competitor Swipe File",
    ],
  },
  {
    id: "ai-voice-video",
    category: "ai",
    icon: Cpu,
    code: "06",
    titleVi: "Voice AI Song Ngữ Việt–Anh & Video AI Studio",
    titleEn: "Auto-Lang VN/EN Voice AI & Video Studio",
    summaryVi:
      "Tự nhận diện tiếng Việt và tiếng Anh theo từng câu để đọc chuẩn giọng, lồng tiếng video & nhắc chữ Livestream.",
    summaryEn:
      "Sentence-level VN/EN language detection Cloud TTS, 6-mode internal Video Studio & Teleprompter.",
    toolsVi: [
      "Voice AI tự phát hiện song ngữ Việt/Anh, xuất file .MP3/.WAV siêu nét",
      "Video AI Studio 6 chế độ nội bộ (chữ động, ghép ảnh, lồng tiếng, xuất MP4/WebM)",
      "Voice & Script Remix chuyển đổi nhanh giữa kịch bản ngắn & bài đọc báo",
      "Livestream Teleprompter (máy nhắc chữ cuộn mượt điều chỉnh tốc độ)",
    ],
    toolsEn: [
      "Auto-detecting Vietnamese/English Cloud TTS with MP3/WAV export",
      "6-mode internal Video Studio with narration dubbing & captions",
      "Voice & Script Remix for rapid short-form & editorial narration",
      "Smooth-scrolling Livestream Teleprompter with speed controls",
    ],
  },
  {
    id: "design-studio-1",
    category: "design",
    icon: Palette,
    code: "07",
    titleVi: "Kho Media Tự Nén & 6 Studio Thiết Kế Social",
    titleEn: "Smart Media Library & 6 Social Graphic Studios",
    summaryVi:
      "Lưu trữ tập trung, tự nén WebP/JPEG tiết kiệm 70% dung lượng và xử lý mọi ấn phẩm bán hàng ngay trong trình duyệt.",
    summaryEn:
      "Central WebP/JPEG asset compressor plus in-browser Carousel, Multi-Crop, Watermark & Feedback studios.",
    toolsVi: [
      "Kho Ảnh & Media Tập Trung tự nén WebP/JPG & gắn thẳng sang Publish Hub",
      "Carousel Studio thiết kế bộ ảnh trượt 5–8 slide chuẩn Facebook/Instagram",
      "Multi-Platform Crop cắt 1 ảnh gốc ra 1:1, 4:5, 9:16, 16:9 cùng lúc",
      "Batch Watermark · Before/After Feedback · Brand Card & Khung Avatar",
    ],
    toolsEn: [
      "Central Media Asset Library with WebP/JPEG compression & Publish handoff",
      "Carousel Studio for multi-slide Facebook/Instagram educational decks",
      "Multi-Platform Crop exporting 1:1, 4:5, 9:16 & 16:9 simultaneously",
      "Batch Watermark, Before/After Feedback Cards & Avatar Frame Builder",
    ],
  },
  {
    id: "design-print-2",
    category: "design",
    icon: Layers,
    code: "08",
    titleVi: "Bộ 5 Tiện Ích Bảng Giá, Lookbook & In Tem K80",
    titleEn: "5 Menu, Lookbook, Gift Card & K80 Print Utilities",
    summaryVi:
      "Xuất bản ấn phẩm bán hàng sỉ/lẻ tức thì: Menu bảng giá, Lookbook sỉ, Thẻ VIP, Danh thiếp VCard & Tem nhiệt.",
    summaryEn:
      "Instant commercial assets: Price Lists, Wholesale Lookbooks, VIP Cards, VCards & Thermal Labels.",
    toolsVi: [
      "Menu & Price List Builder tạo bảng giá sỉ/lẻ kèm QR đặt hàng",
      "Wholesale Lookbook xuất catalogue sỉ chuyên nghiệp gửi đối tác B2B",
      "Gift Card & VIP Pass · VCard Business Card (danh thiếp số QR)",
      "Warranty & Thermal Label K80 (in tem bảo hành, tem lô rang & đơn vận)",
    ],
    toolsEn: [
      "Menu & Price List Builder with embedded ordering QR codes",
      "Wholesale Lookbook generator for B2B distributors & partners",
      "Gift Card / VIP Pass Designer & Digital VCard Business Cards",
      "Warranty & K80 Thermal Label printer for lots and shipments",
    ],
  },
  {
    id: "crm-inbox-orders",
    category: "crm",
    icon: ShoppingBag,
    code: "09",
    titleVi: "CRM Hộp Thư Hợp Nhất, Chốt Đơn VietQR & RFM",
    titleEn: "Omnichannel CRM, VietQR Orders & RFM Retention",
    summaryVi:
      "Bắt bình luận hỏi giá, ẩn SĐT chống cướp khách, sinh mã VietQR động tự điền tiền & chăm sóc khách tái đặt.",
    summaryEn:
      "Capture comments, mask phones, generate dynamic VietQR checkout codes & automate reorders.",
    toolsVi: [
      "Unified Inbox hợp nhất tin nhắn & bình luận · Ẩn SĐT tự động chống đối thủ",
      "Đơn hàng + VietQR động chuẩn Napas + In phiếu K80 + Cảnh báo Telegram",
      "Phân khúc khách hàng RFM (VIP / Tiềm năng / Ngủ đông) & Care Queue dự báo",
      "Sales Playbook kịch bản chốt sale · Daily Sales Tasks · Voucher & Vòng Quay May Mắn",
    ],
    toolsEn: [
      "Unified Inbox with automatic phone masking against comment poaching",
      "Orders ledger with dynamic Napas VietQR, K80 print & Telegram alerts",
      "RFM Customer Segmentation & automated Care Queue reorder forecasting",
      "Sales Playbook, Daily Tasks, Loyalty Vouchers & Lucky Wheel Mini-Game",
    ],
  },
  {
    id: "b2b-operations",
    category: "crm",
    icon: Building2,
    code: "10",
    titleVi: "Quản Lý B2B, Xưởng Sản Xuất, Công Nợ & Nhân Sự",
    titleEn: "B2B Pipeline, Production Lots, Receivables & Shifts",
    summaryVi:
      "Đủ chiều sâu cho doanh nghiệp bán sỉ & chuỗi xưởng: Kanban B2B, báo giá, công nợ, hạn lô & ca trực KPI.",
    summaryEn:
      "Full wholesale & operations stack: B2B Kanban, quotations, receivables, lot expiry & shifts.",
    toolsVi: [
      "Tồn kho SKU thực tế · Cảnh báo sắp hết hàng Telegram & Giá trị vốn COGS",
      "B2B Sales Kanban · B2B Quotation Builder · Quản lý Công nợ phải thu",
      "Batch Expiry Radar cảnh báo hạn lô sản xuất · Supply & Đơn định kỳ",
      "Cổng Đánh giá (?review=) · Trang Flash Sale (?promo=) & Ca trực KPI",
    ],
    toolsEn: [
      "SKU Inventory ledger with Low-Stock Telegram alerts & COGS valuation",
      "B2B Sales Kanban, instant Quotations & Receivables reminders",
      "Batch Expiry Radar & Recurring Supply order schedules",
      "Customer Reviews (?review=), Flash Sale Builder (?promo=) & Shift KPI",
    ],
  },
  {
    id: "finance-analytics",
    category: "finance",
    icon: BarChart3,
    code: "11",
    titleVi: "Tài Chính P&L, Tính Giá Vốn COGS, ROAS & UTM",
    titleEn: "Mini P&L, COGS, ROAS Break-Even & UTM Attribution",
    summaryVi:
      "Nắm rõ lãi ròng thực tế trước khi chi tiền Ads: sổ quỹ thu chi, tính giá vốn COGS, hòa vốn ROAS & đo link UTM.",
    summaryEn:
      "Real unit economics before scaling ads: P&L ledger, COGS pricing, ROAS break-even & UTM tracking.",
    toolsVi: [
      "Mini P&L Ledger & Sổ Quỹ Thu Chi (Mini Cashbook) cập nhật tức thì",
      "COGS Pricing Calculator · Ecom Profit Simulator · ROAS Break-Even Calculator",
      "ROI Profit Analytics · UTM Campaign Tracker · Touchpoint QR/UTM điểm chạm",
      "Báo cáo Điều hành CEO xuất Word / Excel / PDF & Đồng bộ Google Sheets",
    ],
    toolsEn: [
      "Mini P&L Ledger & instant Mini Cashbook expense/revenue tracking",
      "COGS Pricing, E-Commerce Profit Simulator & ROAS Break-Even Calculator",
      "ROI Analytics, UTM Campaign Tracker & Offline Touchpoint QR/UTM",
      "Executive CEO Reports (Word/Excel/PDF) & Google Sheets sync",
    ],
  },
  {
    id: "executive-saas",
    category: "finance",
    icon: Tv,
    code: "12",
    titleVi: "War-Room TV, Quản Trị SaaS, White-Label & Bảo Mật",
    titleEn: "War-Room TV, SaaS Admin, White-Label & Security",
    summaryVi:
      "Màn hình điều hành thời gian thực cho xưởng/văn phòng, phân quyền RBAC, quản trị gói/credits & cài đặt PWA.",
    summaryEn:
      "Live TV War-Room, mobile operations view, Dual Auth RBAC, SaaS billing, White-Label & PWA.",
    toolsVi: [
      "War-Room TV Mode · Roaster Mobile View · Morning Action Radar đầu ngày",
      "Dual Auth (Google ID + Thành viên RBAC + 2FA) · SaaS CMS & Credits/Rate-Limit",
      "White-Label Brand Kit (đổi Logo, màu sắc, tên thương hiệu) & Affiliate CTV Portal",
      "Full Vault Backup/Restore · PWA cài App offline · Command Palette (Cmd+K) & Wiki",
    ],
    toolsEn: [
      "Live War-Room TV, Mobile Operations View & Morning Action Radar",
      "Dual Auth (Google ID + Member RBAC + 2FA) & SaaS Credits/CMS Admin",
      "White-Label Brand Kit & Affiliate/Reseller Commission Portal",
      "Full Vault Backup/Restore, Offline PWA, Command Palette (Cmd+K) & Wiki",
    ],
  },
];

const PUBLIC_PORTALS = [
  {
    param: "?approval=",
    demoHref: "?approval=demo-roar-pack",
    nameVi: "Cổng Duyệt Bài Agency",
    nameEn: "Client Approval Portal",
    descVi: "Khách xem trước 6 kênh & bấm Duyệt/Góp ý không cần đăng nhập",
    descEn: "No-login client review & sign-off for multi-channel packs",
  },
  {
    param: "?promo=",
    demoHref: "?promo=flash-sale-roar",
    nameVi: "Trang Flash Sale & Thu Lead",
    nameEn: "Flash Sale Promo Landing",
    descVi: "Trang ưu đãi có đếm ngược, chọn combo & đẩy Lead thẳng vào CRM/Workflow",
    descEn: "Countdown promo page with package picker synced to CRM & Workflows",
  },
  {
    param: "?review=",
    demoHref: "?review=demo-5star-roar",
    nameVi: "Cổng Đánh Giá & Quà Tặng",
    nameEn: "Customer Review Collector",
    descVi: "Khách chấm 1–5★ & up ảnh: 4–5★ xuất Card bán hàng, 1–3★ báo CSKH gấp",
    descEn: "Collect verified ratings: 4–5★ social cards, ≤3★ urgent support alert",
  },
  {
    param: "?order=1",
    demoHref: "?order=1",
    nameVi: "Cổng Tự Đặt Hàng QR",
    nameEn: "Self-Order QR Portal",
    descVi: "Khách quét QR tại bàn/bao bì tự đặt hàng kèm mã VietQR động",
    descEn: "Instant QR checkout with dynamic VietQR bank transfer",
  },
  {
    param: "?track=1",
    demoHref: "?track=1",
    nameVi: "Tra Cứu Đơn & Lô Hàng",
    nameEn: "Order & Lot Tracker",
    descVi: "Khách tự tra tiến độ sản xuất, mã lô & hành trình vận đơn",
    descEn: "Live batch traceability and shipping status lookup",
  },
  {
    param: "?catalog=1",
    demoHref: "?catalog=1",
    nameVi: "Mini-Shop Link Bio",
    nameEn: "Link-Bio Mini Catalog",
    descVi: "Trang catalogue di động gắn TikTok/FB Bio gom trọn sản phẩm & link đặt hàng",
    descEn: "Mobile storefront bio-link page aggregating your full catalog and orders",
  },
  {
    param: "?calc=1",
    demoHref: "?calc=1",
    nameVi: "Máy Tính Lợi Nhuận B2B",
    nameEn: "B2B Profit Calculator",
    descVi: "Công cụ kéo Lead sỉ tự tính giá vốn & biên lợi nhuận quán",
    descEn: "Lead-magnet COGS & margin calculator for B2B buyers",
  },
  {
    param: "?quiz=1",
    demoHref: "?quiz=1",
    nameVi: "Quiz Trải Nghiệm & Wiki",
    nameEn: "Taste Quiz & Wiki Docs",
    descVi: "Mini-app tư vấn chọn sản phẩm + Tài liệu hướng dẫn ?wiki=1",
    descEn: "Interactive product matcher + public Wiki (?wiki=1)",
  },
];

const PRICING_TIERS: PricingTier[] = [
  {
    id: "starter",
    code: "START",
    name: "Starter",
    audienceVi: "Chủ shop & Thương hiệu mới bắt đầu",
    audienceEn: "Solo founders & growing shops",
    monthlyVnd: 299_000,
    limitSummaryVi: "3 Fanpage · 30.000 Credits · Không Watermark",
    limitSummaryEn: "3 Pages · 30,000 Credits · No Watermark",
    featuresVi: [
      "Visual Workflow Canvas đa nhánh (5 luồng + Lịch Cron & Credential Vault)",
      "Publish Hub 6 kênh + Kho Ảnh Media tự nén + Auto-Plug & Hàng đợi Giờ Vàng",
      "AI Content Engine (1→6) + URL/RSS Harvester + Voice Việt/Anh song ngữ",
      "12 Studio Thiết kế/In K80 + Tồn kho SKU + CRM VietQR & Mini P&L",
    ],
    featuresEn: [
      "Visual Workflow Canvas (5 flows + Cron schedules & Credential Vault)",
      "6-Channel Publish Hub + Smart Media Library + Auto-Plug & Golden Queue",
      "AI Content Engine (1→6) + URL/RSS Harvester + Auto-Lang VN/EN Voice",
      "12 Design/Print Studios + SKU Inventory + VietQR CRM & Mini P&L",
    ],
  },
  {
    id: "pro",
    code: "PRO",
    name: "Pro Growth",
    audienceVi: "Doanh nghiệp SME, Xưởng & Chuỗi bán lẻ",
    audienceEn: "SMEs, roasteries & multi-branch brands",
    monthlyVnd: 699_000,
    recommended: true,
    limitSummaryVi: "15 Fanpage · 100.000 Credits · Full B2B & 8 Cổng Công Khai",
    limitSummaryEn: "15 Pages · 100,000 Credits · Full B2B & 8 Public Portals",
    featuresVi: [
      "Không giới hạn Workflow Canvas IF/Merge + Lịch Cron GMT+7 & Inbound Webhook",
      "Full Publish Hub + Kho Media + Evergreen Repost + Giờ Vàng & Tái chế Viral",
      "Trọn bộ 8 Cổng Công Khai (?approval, ?promo, ?review, ?order, ?track, ?catalog, ?calc, ?quiz)",
      "Tồn kho SKU cảnh báo Telegram, B2B Kanban, Công nợ, War-Room TV & 5 User",
    ],
    featuresEn: [
      "Unlimited Workflow Canvas IF/Merge + GMT+7 Cron & Inbound Webhooks",
      "Full Publish Hub + Media Compressor + Evergreen + Heatmap & Viral Remix",
      "All 8 Public Portals (Approvals, Flash Sale, Reviews, Orders, Bio Shop, Calc)",
      "SKU Low-Stock Alerts, B2B Kanban, Receivables, War-Room TV & 5 seats",
    ],
  },
  {
    id: "agency",
    code: "AGENCY",
    name: "Agency & Enterprise",
    audienceVi: "Agency đa khách hàng & Đối tác White-Label",
    audienceEn: "Agencies & White-Label software resellers",
    monthlyVnd: 1_990_000,
    limitSummaryVi: "Không giới hạn Page · 200.000 Credits · Quyền bán lại",
    limitSummaryEn: "Unlimited Pages · 200,000 Credits · Full Reseller Rights",
    featuresVi: [
      "Toàn bộ 12 phân hệ, 75+ tính năng & 8 cổng công khai không giới hạn số kênh",
      "Cổng Duyệt Bài, Trang Flash Sale & Đánh giá mang Logo & Domain riêng",
      "Admin SaaS CMS cấp gói, duyệt dùng thử, cấp Credits & Affiliate 30%",
      "Đào tạo 1-1 đội ngũ, cài đặt Webhook riêng & hỗ trợ kỹ thuật ưu tiên",
    ],
    featuresEn: [
      "All 12 suites, 75+ tools & 8 public portals with unlimited channels & flows",
      "Multi-brand Client Approvals, Flash Sales & Review portals on your brand",
      "SaaS Admin CMS for licensing, trial approvals, credits & 30% Affiliate",
      "Dedicated onboarding, custom webhooks & priority engineering support",
    ],
  },
];

const COMPARISON_ROWS = [
  {
    featureVi: "Workflow đa nhánh IF/Merge, Lịch Cron GMT+7, Inbound Webhook & Vault",
    featureEn: "Multi-branch IF/Merge Canvas, Cron GMT+7, Inbound Webhook & Vault",
    competitors: "Phần mềm Automation rời (~1,4tr/tháng)",
    socialFlow: "Tích hợp sẵn (Drag & Drop + Cron)",
  },
  {
    featureVi: "Đăng 6 kênh, Auto-Plug, Evergreen, Giờ Vàng & Cổng Duyệt Agency",
    featureEn: "6-Channel Publish, Auto-Plug, Heatmap & Client Approvals",
    competitors: "Công cụ lên lịch đăng đa kênh (~1,5tr/tháng)",
    socialFlow: "Tích hợp sẵn + Link ?approval=",
  },
  {
    featureVi: "URL/RSS Harvester → 1→6 Content, Voice Việt/Anh & Video Studio",
    featureEn: "URL/RSS Harvester → 1→6 Assets, VN/EN Voice & Video Studio",
    competitors: "Công cụ AI viết bài, Voice & Video (~1,8tr/tháng)",
    socialFlow: "1 chạm + Song ngữ tự phát hiện",
  },
  {
    featureVi: "Kho Ảnh Media nén tự động + 11 Studio Thiết kế, Menu, Tem K80",
    featureEn: "Smart Media Library + 11 Design, Menu & K80 Print Studios",
    competitors: "Phần mềm lưu ảnh, thiết kế & in tem (~900k/tháng)",
    socialFlow: "12 studio dựng sẵn nội bộ",
  },
  {
    featureVi: "Tồn kho SKU, CRM VietQR, Cổng Đánh giá, Flash Sale & 8 Cổng Công khai",
    featureEn: "SKU Inventory, VietQR CRM, Reviews, Flash Sales & 8 Public Portals",
    competitors: "Phần mềm Kho, Inbox, Landing Page & Bio (~2,9tr/th)",
    socialFlow: "Đồng bộ 1 dữ liệu + 0đ phí giao dịch",
  },
];

const HERO_ENGINE_PREVIEWS = [
  {
    id: "flow",
    labelVi: "1. Flow & Cron",
    labelEn: "1. Flow & Cron",
    titleVi: "Kéo thả Node X/Y · Lịch Cron GMT+7 · Webhook Đầu Vào · Vault",
    titleEn: "Freeform X/Y Nodes · GMT+7 Cron · Inbound Webhook · Vault",
    metric: "Cron + Webhook",
    steps: [
      { stage: "Trigger", detail: "Chạy tự động theo Lịch Cron GMT+7 hoặc Link /api/webhooks/in/..." },
      { stage: "IF / Merge", detail: "TRUE (có SĐT) → VietQR · FALSE → AI Inbox tư vấn" },
      { stage: "Vault & Log", detail: "Gọi Credential Vault · Ghi lịch sử HTTP + Retry 1 chạm" },
    ],
  },
  {
    id: "publish",
    labelVi: "2. Publish & Media",
    labelEn: "2. Publish & Media",
    titleVi: "6 Kênh + Kho Media Nén Ảnh + Link Duyệt Khách Hàng (?approval=)",
    titleEn: "6 Channels + Compressed Media Library + Client Approvals",
    metric: "6 kênh + Kho Ảnh",
    steps: [
      { stage: "6 Kênh", detail: "Soạn 1 lần, chọn thẳng ảnh đã nén từ Kho Media đăng 6 nền tảng" },
      { stage: "Approval", detail: "Xuất link ?approval= khách xem trước & duyệt không cần login" },
      { stage: "Viral Loop", detail: "Bản đồ nhiệt Giờ Vàng GMT+7 + Tái chế bài Top Viral" },
    ],
  },
  {
    id: "content",
    labelVi: "3. AI & RSS 1→6",
    labelEn: "3. AI & RSS 1→6",
    titleVi: "URL / RSS / YouTube Harvester → 6 Tài sản + Voice Việt/Anh",
    titleEn: "URL/RSS Harvester → 6 Assets + Auto-Lang VN/EN Voice",
    metric: "1 URL → 6 bài",
    steps: [
      { stage: "Harvester", detail: "Dán link báo/RSS/YouTube → AI bóc ý chính trong 3 giây" },
      { stage: "1 → 6 Assets", detail: "Bài FB, TikTok 30s, Carousel 5 slide, Thread, Zalo, Email" },
      { stage: "Voice & Video", detail: "Đọc song ngữ Việt/Anh tự nhận diện + Video Studio 6 chế độ" },
    ],
  },
  {
    id: "toolkit",
    labelVi: "4. Kho, CRM & 8 Cổng",
    labelEn: "4. Inventory & 8 Portals",
    titleVi: "Tồn Kho SKU + CRM VietQR + Cổng Đánh Giá (?review=) & Flash Sale (?promo=)",
    titleEn: "SKU Stock + VietQR CRM + Reviews (?review=) & Flash Sale (?promo=)",
    metric: "75+ tính năng thật",
    steps: [
      { stage: "Kho & CRM", detail: "Tồn kho SKU cảnh báo Telegram, Ẩn SĐT, VietQR động, B2B & Mini P&L" },
      { stage: "Đánh giá", detail: "Link ?review= tặng mã giảm giá: 4–5★ xuất PNG, 1–3★ báo CSKH gấp" },
      { stage: "8 Portals", detail: "?promo= · ?review= · ?approval= · ?order=1 · ?track=1 · ?catalog=1..." },
    ],
  },
] as const;

const FAQ_ITEMS = [
  {
    qVi: "SOCIVI có thật sự thay thế được các nhóm phần mềm rời rạc không?",
    aVi: "Có. SOCIVI tích hợp sẵn 12 phân hệ với các công cụ vận hành trong một giao diện duy nhất: Workflow Canvas đa nhánh + Lịch Cron GMT+7 + Webhook Đầu Vào, Publish Hub + Kho Media, Trạm URL/RSS → AI Content, studio thiết kế/in tem K80, Tồn kho SKU, Cổng Đánh giá (?review=), Trang Flash Sale (?promo=) và CRM VietQR + B2B + P&L.",
    qEn: "Does SOCIVI genuinely unify automation, publishing, AI content, inventory & CRM?",
    aEn: "Yes. All 12 suites and 8 public portals run inside one workspace: Workflow Canvas with GMT+7 Cron & Inbound Webhooks, Publish Hub + Media Library, URL/RSS AI Engine, SKU Inventory, Customer Reviews, Flash Sale Builder, and VietQR CRM + B2B ERP.",
  },
  {
    qVi: "8 Cổng công khai (?promo=, ?review=, ?approval=, ?order=...) hoạt động ra sao?",
    aVi: "Bạn tạo link ngay trong phần quản trị và gửi qua Zalo/Facebook/in mã QR lên bao bì. Khách hàng, đại lý hoặc sếp mở thẳng trên trình duyệt điện thoại không cần đăng nhập để duyệt bài, chấm 1–5★ nhận voucher, đăng ký ưu đãi Flash Sale đếm ngược hoặc tự đặt đơn VietQR — mọi dữ liệu đổ tự động về CRM và kích hoạt Workflow.",
    qEn: "How do the 8 no-login public portals work for buyers and agency clients?",
    aEn: "Generate a link in the dashboard and share it via chat or printed QR codes. Clients and buyers open it in any mobile browser without an account to approve posts, submit photo reviews, claim countdown Flash Sale combos, or place VietQR orders synced straight into CRM.",
  },
  {
    qVi: "Tính năng đọc giọng AI song ngữ Việt–Anh hoạt động thế nào?",
    aVi: "Hệ thống tự động tách từng câu/đoạn tiếng Việt và tiếng Anh trong cùng một kịch bản, tự chọn giọng đọc bản địa chuẩn Việt và chuẩn Anh tương ứng rồi ghép mượt thành audio MP3/WAV tải về hoặc lồng thẳng vào Video AI Studio.",
    qEn: "How does automatic Vietnamese–English voice detection work?",
    aEn: "The engine detects Vietnamese and English segments automatically per sentence and synthesizes native cloud voices seamlessly for article narration or video dubbing.",
  },
  {
    qVi: "Dữ liệu kinh doanh, Credential Vault và Webhook đầu vào có an toàn không?",
    aVi: "Toàn bộ dữ liệu tài khoản được tách biệt theo workspace trên hạ tầng đám mây Firebase, hỗ trợ phân quyền RBAC, kiểm soát consent/opt-out, xác thực khóa bí mật cho Webhook đầu vào, lọc chặt tệp tải lên và sao lưu toàn bộ Vault Backup 1 chạm.",
    qEn: "How are business records, webhooks and credentials protected?",
    aEn: "Workspace records are isolated on cloud Firestore with RBAC permissions, consent/opt-out enforcement, shared-secret Inbound Webhook checks, strict upload verification, and 1-click Vault backups.",
  },
];

const SAAS_BANK_CONFIG = {
  bankId: "MB",
  bankName: "MB Bank (Quân Đội)",
  accountNo: "0932070363",
  accountName: "SOCIVI OFFICIAL",
};

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(Math.round(amount))}đ`;
}

export function SaaSLandingView({
  lang,
  isSignedIn,
  onToggleLang,
  onOpenLogin,
  onStartFreeTrial,
  onBackToApp,
  onOpenWiki,
}: SaaSLandingViewProps) {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("annual");
  const [activePreviewId, setActivePreviewId] =
    useState<(typeof HERO_ENGINE_PREVIEWS)[number]["id"]>("flow");
  const [moduleFilter, setModuleFilter] = useState<ModuleCategory>("all");
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Interactive ROI Calculator State
  const [calcPages, setCalcPages] = useState<number>(6);
  const [calcStaff, setCalcStaff] = useState<number>(2);
  const [calcAdsMillion, setCalcAdsMillion] = useState<number>(18);

  // VietQR Checkout Modal State
  const [checkoutPlan, setCheckoutPlan] = useState<PricingTier | null>(null);
  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [buyerBrand, setBuyerBrand] = useState("");
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutSubmitted, setCheckoutSubmitted] = useState(false);
  const [copiedField, setCopiedField] = useState<"stk" | "memo" | null>(null);

  // Agency / CTV Partner Form State
  const [partnerName, setPartnerName] = useState("");
  const [partnerPhone, setPartnerPhone] = useState("");
  const [partnerEmail, setPartnerEmail] = useState("");
  const [partnerClients, setPartnerClients] = useState("5 - 15 khách hàng");
  const [partnerError, setPartnerError] = useState<string | null>(null);
  const [partnerSubmitted, setPartnerSubmitted] = useState(false);

  const filteredModules = useMemo(
    () =>
      moduleFilter === "all"
        ? ECOSYSTEM_MODULES
        : ECOSYSTEM_MODULES.filter((m) => m.category === moduleFilter),
    [moduleFilter],
  );

  const activePreview =
    HERO_ENGINE_PREVIEWS.find((p) => p.id === activePreviewId) ?? HERO_ENGINE_PREVIEWS[0];

  const roiCalc = useMemo(() => {
    const staffHoursSavedMonthly = calcPages * 14 + calcStaff * 20;
    const laborSavedVnd = staffHoursSavedMonthly * 65_000;
    const adsSavedVnd = Math.round(calcAdsMillion * 1_000_000 * 0.28);
    const saasReplacedVnd = 8_500_000;
    const totalMonthlySavedVnd = laborSavedVnd + adsSavedVnd + saasReplacedVnd;
    const totalYearlySavedVnd = totalMonthlySavedVnd * 12;
    const proPlanMonthly = 699_000;
    const paybackDays = Math.max(
      1,
      Math.ceil((proPlanMonthly / Math.max(1, totalMonthlySavedVnd)) * 30),
    );
    const roiMultiple = Math.max(1, Math.round(totalMonthlySavedVnd / proPlanMonthly));
    return {
      staffHoursSavedMonthly,
      laborSavedVnd,
      adsSavedVnd,
      saasReplacedVnd,
      totalMonthlySavedVnd,
      totalYearlySavedVnd,
      paybackDays,
      roiMultiple,
    };
  }, [calcPages, calcStaff, calcAdsMillion]);

  const getTierDisplayPrice = (tier: PricingTier) => {
    const monthly = billingCycle === "annual" ? Math.round(tier.monthlyVnd * 0.8) : tier.monthlyVnd;
    const totalDue = billingCycle === "annual" ? monthly * 12 : monthly;
    return { monthly, totalDue };
  };

  const checkoutPricing = checkoutPlan ? getTierDisplayPrice(checkoutPlan) : null;
  const cleanBuyerPhone = buyerPhone.replace(/[^0-9]/g, "");
  const transferMemo = checkoutPlan
    ? `SF${checkoutPlan.code}${cleanBuyerPhone ? cleanBuyerPhone.slice(-8) : "TRIAL"}`
    : "";

  const vietQrUrl =
    checkoutPlan && checkoutPricing
      ? `https://img.vietqr.io/image/${SAAS_BANK_CONFIG.bankId}-${SAAS_BANK_CONFIG.accountNo}-compact2.png?amount=${checkoutPricing.totalDue}&addInfo=${encodeURIComponent(transferMemo)}&accountName=${encodeURIComponent(SAAS_BANK_CONFIG.accountName)}`
      : "";

  const handleCopyText = (field: "stk" | "memo", value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 2000);
  };

  const handleConfirmCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    if (!checkoutPlan || !checkoutPricing) return;

    const trimmedName = buyerName.trim();
    if (trimmedName.length < 2) {
      setCheckoutError(
        lang === "vi" ? "Vui lòng nhập họ tên người đăng ký." : "Please enter your name.",
      );
      return;
    }
    if (cleanBuyerPhone.length < 9 || cleanBuyerPhone.length > 11) {
      setCheckoutError(
        lang === "vi"
          ? "Vui lòng nhập số điện thoại Việt Nam hợp lệ (9–11 chữ số)."
          : "Please enter a valid 9–11 digit phone number.",
      );
      return;
    }

    const record = {
      id: `saas-${Date.now()}`,
      planId: checkoutPlan.id,
      planName: checkoutPlan.name,
      cycle: billingCycle,
      amountVnd: checkoutPricing.totalDue,
      memo: transferMemo,
      buyerName: trimmedName,
      buyerPhone: cleanBuyerPhone,
      buyerBrand: buyerBrand.trim() || "Doanh nghiệp mới",
      createdAt: new Date().toISOString(),
    };

    try {
      const prevRaw = window.localStorage.getItem("socialflow_saas_orders_v1");
      const prev = prevRaw ? (JSON.parse(prevRaw) as unknown[]) : [];
      window.localStorage.setItem(
        "socialflow_saas_orders_v1",
        JSON.stringify([record, ...prev.slice(0, 49)]),
      );
    } catch {
      // ignore storage errors
    }

    void sendHotLeadAlert({
      authorName: `${trimmedName} (${record.buyerBrand})`,
      phone: cleanBuyerPhone,
      intentSummary: `Đăng ký gói SaaS ${checkoutPlan.name} (${billingCycle === "annual" ? "Năm -20%" : "Tháng"}) · ${formatVnd(checkoutPricing.totalDue)} · Nội dung CK: ${transferMemo}`,
      postTitle: "SOCIVI SaaS Landing Checkout",
    });

    setCheckoutSubmitted(true);
  };

  const handleSubmitPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setPartnerError(null);
    const digits = partnerPhone.replace(/[^0-9]/g, "");
    if (partnerName.trim().length < 2) {
      setPartnerError(
        lang === "vi" ? "Vui lòng nhập họ tên hoặc tên Agency." : "Please enter your name or agency.",
      );
      return;
    }
    if (digits.length < 9 || digits.length > 11) {
      setPartnerError(
        lang === "vi"
          ? "Vui lòng nhập số điện thoại / Zalo hợp lệ (9–11 số)."
          : "Please enter a valid 9–11 digit phone number.",
      );
      return;
    }

    const lead = {
      id: `partner-${Date.now()}`,
      name: partnerName.trim(),
      phone: digits,
      email: partnerEmail.trim(),
      portfolioSize: partnerClients,
      createdAt: new Date().toISOString(),
    };

    try {
      const prevRaw = window.localStorage.getItem("socialflow_partner_leads_v1");
      const prev = prevRaw ? (JSON.parse(prevRaw) as unknown[]) : [];
      window.localStorage.setItem(
        "socialflow_partner_leads_v1",
        JSON.stringify([lead, ...prev.slice(0, 49)]),
      );
    } catch {
      // ignore storage errors
    }

    void sendHotLeadAlert({
      authorName: `${lead.name} (Đối tác Agency/CTV)`,
      phone: digits,
      intentSummary: `Đăng ký Đối tác 25–30% hoa hồng · Email: ${lead.email} · Tệp khách: ${lead.portfolioSize}`,
      postTitle: "SOCIVI Partner Program",
    });

    setPartnerSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-white text-[#101C35] selection:bg-teal-100 selection:text-[#101C35]">
      {/* 1. BRIGHT LUMINOUS EXECUTIVE TOP BAR WITH VI/EN & MOBILE MENU */}
      <header className="sticky top-0 z-40 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-[0_1px_0_rgba(16,28,53,0.03)]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Brand Logo Avatar + Single-line Wordmark */}
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-base font-extrabold tracking-tight text-[#101C35] whitespace-nowrap shrink-0"
          >
            <img
              src={brandAvatarImg}
              alt="SOCIVI Logo"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg object-cover ring-1 ring-slate-200 shrink-0"
            />
            <span>SOCIVI</span>
          </a>

          {/* Zone 2: 5 concise single-line navigation links */}
          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6">
            {[
              { href: "#engines", vi: "3 Lõi Công Nghệ", en: "Core Engines" },
              { href: "#ecosystem", vi: "75+ Tính năng", en: "75+ Features" },
              { href: "#portals", vi: "8 Cổng QR", en: "8 Portals" },
              { href: "#roi", vi: "So sánh & ROI", en: "Compare & ROI" },
              { href: "#pricing", vi: "Bảng giá", en: "Pricing" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-xs font-medium text-slate-600 hover:text-[#101C35] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {lang === "vi" ? item.vi : item.en}
              </a>
            ))}
          </nav>

          {/* Zone 3: VI/EN Toggle + Primary CTA + Mobile Hamburger */}
          <div className="flex items-center gap-2 shrink-0">
            <LangToggle
              lang={lang}
              onChange={(next) => {
                if (next !== lang) onToggleLang();
              }}
              size="sm"
            />

            {isSignedIn && onBackToApp ? (
              <button
                type="button"
                onClick={onBackToApp}
                className="hidden sm:inline-flex min-h-[36px] px-4 py-1.5 text-xs font-semibold text-white bg-[#101C35] hover:bg-slate-800 rounded-xl items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{lang === "vi" ? "Vào ứng dụng" : "Open App"}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#2DD4BF]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="hidden sm:inline-flex min-h-[36px] px-4 py-1.5 text-xs font-semibold text-white bg-[#101C35] hover:bg-slate-800 rounded-xl items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 text-[#2DD4BF]" />
                <span>{lang === "vi" ? "Đăng nhập" : "Sign In"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label={mobileNavOpen ? (lang === "vi" ? "Đóng menu" : "Close menu") : (lang === "vi" ? "Mở menu" : "Open menu")}
              aria-expanded={mobileNavOpen}
              className="md:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#101C35] transition-colors shrink-0"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Down Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex flex-col">
          <div
            className="fixed inset-0 bg-[#101C35]/25 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 bg-white border-b border-slate-200 shadow-2xl rounded-b-3xl overflow-hidden max-h-[88dvh] flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100 shrink-0">
              <div className="inline-flex items-center gap-2.5 text-base font-extrabold tracking-tight text-[#101C35]">
                <img
                  src={brandAvatarImg}
                  alt="SOCIVI Logo"
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-lg object-cover ring-1 ring-slate-200 shrink-0"
                />
                <span>SOCIVI</span>
              </div>
              <div className="flex items-center gap-2">
                <LangToggle
                  lang={lang}
                  onChange={(next) => {
                    if (next !== lang) onToggleLang();
                  }}
                  size="sm"
                />
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label={lang === "vi" ? "Đóng menu" : "Close menu"}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-[#101C35] hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <nav aria-label="Mobile menu" className="p-3 space-y-1 overflow-y-auto">
              {[
                { href: "#engines", vi: "3 Lõi Công Nghệ", en: "3 Core Engines", descVi: "Workflow · AI 1→6 · Publish Hub", descEn: "Workflow · AI 1→6 · Publish Hub" },
                { href: "#ecosystem", vi: "12 Phân hệ & 75+ Tính năng", en: "12 Suites & 75+ Features", descVi: "Tự động hóa, thiết kế & CRM", descEn: "Automation, studios & CRM" },
                { href: "#portals", vi: "8 Cổng Công Khai & QR", en: "8 Public QR Portals", descVi: "Duyệt bài, Flash Sale, Đánh giá", descEn: "Approvals, Flash Sale & Reviews" },
                { href: "#roi", vi: "So sánh & Tính ROI", en: "Compare & ROI Calculator", descVi: "Ước tính chi phí tiết kiệm tháng", descEn: "Estimate monthly savings" },
                { href: "#pricing", vi: "Bảng giá tham khảo", en: "Reference Pricing", descVi: SOCIVI_COMMERCIAL_CONFIG.trialLabelVi, descEn: SOCIVI_COMMERCIAL_CONFIG.trialLabelEn },
                { href: "#partner", vi: "Đối tác & White-Label", en: "Partner & White-Label", descVi: "Hoa hồng 25–30% định kỳ", descEn: "25–30% recurring commission" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl hover:bg-slate-50 active:bg-slate-100 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#101C35]">
                      {lang === "vi" ? item.vi : item.en}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 truncate">
                      {lang === "vi" ? item.descVi : item.descEn}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </a>
              ))}
            </nav>

            <div className="p-4 bg-[#F8FAFC] border-t border-slate-100 grid grid-cols-2 gap-2.5 shrink-0">
              {onOpenWiki && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    onOpenWiki();
                  }}
                  className="min-h-[44px] px-3 text-xs font-semibold text-[#101C35] bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
                >
                  {lang === "vi" ? "Tài liệu Wiki" : "Wiki Guide"}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  if (isSignedIn && onBackToApp) onBackToApp();
                  else onOpenLogin();
                }}
                className={`${onOpenWiki ? "" : "col-span-2"} min-h-[44px] px-3 text-xs font-semibold text-[#101C35] bg-white border border-slate-200 rounded-xl hover:bg-slate-50 inline-flex items-center justify-center gap-1.5`}
              >
                <LogIn className="w-3.5 h-3.5 text-[#0D9488]" />
                <span>
                  {isSignedIn && onBackToApp
                    ? lang === "vi"
                      ? "Vào ứng dụng"
                      : "Open App"
                    : lang === "vi"
                      ? "Đăng nhập"
                      : "Sign In"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onStartFreeTrial(SOCIVI_COMMERCIAL_CONFIG.trialLabelVi);
                }}
                className="col-span-2 min-h-[46px] px-4 text-sm font-semibold text-white bg-[#101C35] hover:bg-slate-800 rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>{lang === "vi" ? SOCIVI_COMMERCIAL_CONFIG.trialLabelVi : SOCIVI_COMMERCIAL_CONFIG.trialLabelEn}</span>
                <ArrowRight className="w-4 h-4 text-[#2DD4BF]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. BRIGHT, AIRY & LUXURIOUS EXECUTIVE HERO */}
      <section id="top" className="bg-[#F8FAFC] text-[#101C35] pt-7 pb-9 sm:pt-11 sm:pb-12 border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
            {/* Left 7 cols */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-5">
              <div className="space-y-3.5">
                <div className="flex items-center gap-2.5 text-xs font-medium text-slate-600">
                  <img
                    src={brandAvatarImg}
                    alt="SOCIVI Brand Emblem"
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-md object-cover ring-1 ring-slate-200 shrink-0"
                  />
                  <span>
                    {lang === "vi"
                      ? "Workflow Cron & Webhook · Publish Hub & Kho Media · AI 1→6 + Voice · 8 Cổng QR"
                      : "Workflow Cron & Webhooks · Publish & Media Library · AI 1→6 · 8 QR Portals"}
                  </span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.12] text-[#101C35] [text-wrap:balance]">
                  {lang === "vi"
                    ? "Một hệ điều hành duy nhất thay trọn bộ 7 phần mềm Marketing, Tự động hóa, Kho & Bán hàng."
                    : "One unified operating system replacing 7 separate automation, publishing, inventory & CRM tools."}
                </h1>

                <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed max-w-2xl">
                  {lang === "vi"
                    ? "Hợp nhất 12 phân hệ với hơn 75 tính năng vận hành thật: Kéo thả Workflow Canvas (Cron GMT+7 & Inbound Webhook), đăng 6 kênh + Kho Ảnh Media tự nén, bóc tin URL/RSS thành 6 định dạng kèm giọng đọc Việt–Anh, quản lý tồn kho SKU, chốt đơn VietQR và 8 cổng công khai (?promo=, ?review=, ?approval=...)."
                    : "12 functional suites, 75+ live tools & 8 public portals in one workspace: Workflow Canvas with GMT+7 Cron & Inbound Webhooks, 6-channel Publish Hub + Media Compressor, URL/RSS AI atomization, SKU Inventory, Reviews, Flash Sales & VietQR CRM."}
                </p>
              </div>

              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onStartFreeTrial(SOCIVI_COMMERCIAL_CONFIG.trialLabelVi)}
                    className="min-h-[46px] px-5 py-2.5 text-sm font-semibold text-white bg-[#101C35] hover:bg-slate-800 rounded-xl inline-flex items-center gap-2 shadow-sm transition-colors whitespace-nowrap"
                  >
                    <span>
                      {lang === "vi" ? SOCIVI_COMMERCIAL_CONFIG.trialLabelVi : SOCIVI_COMMERCIAL_CONFIG.trialLabelEn}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#2DD4BF]" />
                  </button>
                  <a
                    href="#ecosystem"
                    className="min-h-[46px] px-4 py-2.5 text-sm font-medium text-[#101C35] bg-white hover:bg-slate-50 border border-slate-200 rounded-xl inline-flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
                  >
                    <span>{lang === "vi" ? "Khám phá 75+ tính năng" : "Explore All 75+ Features"}</span>
                  </a>
                  {onOpenWiki && (
                    <button
                      type="button"
                      onClick={onOpenWiki}
                      className="min-h-[46px] px-3 text-xs font-medium text-slate-600 hover:text-[#101C35] underline underline-offset-4 transition-colors whitespace-nowrap"
                    >
                      {lang === "vi" ? "Tài liệu Wiki" : "Wiki Guide"}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span>{lang === "vi" ? "Không cần thẻ tín dụng" : "No credit card required"}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lang === "vi" ? "Tặng 40 Credits dùng thử + 8 Cổng công khai" : "40 trial credits + 8 public portals"}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lang === "vi" ? "Hỗ trợ cài đặt 1-1 qua Zalo / VietQR" : "1-1 onboarding via Zalo / VietQR"}</span>
                </div>
              </div>
            </div>

            {/* Right 5 cols: Crisp Light Editorial Card + Interactive 4-Engine Preview Deck */}
            <div className="lg:col-span-5 flex flex-col justify-between bg-white border border-slate-200/90 rounded-2xl shadow-lg shadow-slate-900/[0.04] overflow-hidden">
              <div className="relative h-36 sm:h-40 w-full bg-slate-100 overflow-hidden">
                <img
                  src={heroAutomationImg}
                  alt="Không gian điều hành tự động hóa SOCIVI"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
                <div className="absolute bottom-2.5 left-4 right-4 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white">
                    {lang === "vi" ? "Bản xem nhanh 4 cụm lõi vận hành" : "Interactive 4-Engine Preview"}
                  </span>
                  <span className="font-mono font-semibold text-[#2DD4BF] tabular-nums">{activePreview.metric}</span>
                </div>
              </div>

              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 rounded-xl">
                  {HERO_ENGINE_PREVIEWS.map((tab) => {
                    const active = tab.id === activePreview.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActivePreviewId(tab.id)}
                        className={`px-2 py-1.5 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap truncate ${
                          active
                            ? "bg-white text-[#101C35] shadow-xs"
                            : "text-slate-600 hover:text-[#101C35]"
                        }`}
                      >
                        {lang === "vi" ? tab.labelVi : tab.labelEn}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#101C35]">
                    {lang === "vi" ? activePreview.titleVi : activePreview.titleEn}
                  </div>
                  <div className="divide-y divide-slate-200/80 border border-slate-200/80 rounded-xl bg-[#F8FAFC]">
                    {activePreview.steps.map((s) => (
                      <div key={s.stage} className="px-3.5 py-2 flex items-start gap-2.5 text-xs">
                        <span className="font-mono text-[11px] font-semibold text-[#0D9488] w-16 shrink-0">
                          {s.stage}
                        </span>
                        <span className="text-slate-600 leading-snug">{s.detail}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Crisp 4-Column Quantitative Proof Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-5 border-t border-slate-200/80">
            {[
              {
                num: "75+",
                labelVi: "Tính năng & Tiện ích thực chiến",
                labelEn: "Live features & utilities",
              },
              {
                num: "1 → 6",
                labelVi: "URL/RSS → 6 tài sản + Voice AI",
                labelEn: "URL/RSS → 6 assets + Voice AI",
              },
              {
                num: "8 Cổng",
                labelVi: "Link công khai không cần Login",
                labelEn: "No-login public portals",
              },
              {
                num: "16 Kênh",
                labelVi: "Registry chuẩn hóa (mặc định tắt)",
                labelEn: "Canonical registry (disabled by default)",
              },
            ].map((stat) => (
              <div key={stat.num} className="px-4 py-3 rounded-xl bg-white border border-slate-200/80 shadow-xs">
                <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#101C35]">
                  {stat.num}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {lang === "vi" ? stat.labelVi : stat.labelEn}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. ASYMMETRIC 3-ENGINE FLAGSHIP BENTO */}
      <section id="engines" className="py-7 sm:py-10 bg-slate-50 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-blue-700">
                {lang === "vi" ? "Kiến trúc 3 lõi tăng trưởng thế hệ mới" : "Three Flagship Growth Engines"}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                {lang === "vi"
                  ? "Visual Workflow Canvas + Publish Hub 6 Kênh + Trạm AI Content & RSS trong cùng một màn hình."
                  : "Visual Workflow Canvas + 6-Channel Publish Hub + AI Content & RSS inside one workspace."}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md">
              {lang === "vi"
                ? "Không phải ghép nối rời rạc bằng API thủ công — bài sinh từ RSS tự đi qua luồng duyệt khách hàng, đăng đa kênh và kéo thẳng đơn về CRM."
                : "No brittle glue code—content flows from RSS harvest to client sign-off, multi-channel publishing, and VietQR checkout."}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Engine 1: Visual Workflow Canvas */}
            <div className="lg:col-span-7 bg-white text-[#101C35] rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-[#0D9488] inline-flex items-center gap-1.5">
                    <Workflow className="w-4 h-4" />
                    <span>01. Visual Workflow Canvas</span>
                  </span>
                  <span className="font-mono">Drag &amp; Drop X/Y · Cron GMT+7 · Inbound Webhook</span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold leading-snug text-[#101C35]">
                  Tự kéo thả luồng IF/Switch/Merge, chạy ngầm theo Lịch Cron GMT+7 & mở Link Webhook nhận JSON trực tiếp.
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Tự động hóa trọn vòng đời: biểu mẫu Flash Sale, chuyển khoản ngân hàng hoặc lịch sáng 07:30 kích hoạt luồng rẽ nhánh TRUE/FALSE, ghi log trên máy chủ, gọi Credential Vault và tự retry khi lỗi mạng.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-100">
                {[
                  { step: "Canvas X/Y", desc: "Kéo thả tự do & Bezier" },
                  { step: "Cron GMT+7", desc: "Chạy ngầm theo giờ/phút" },
                  { step: "Inbound URL", desc: "Nhận JSON & xác thực Secret" },
                  { step: "Retry & Vault", desc: "Lịch sử HTTP & Két khóa" },
                ].map((node) => (
                  <div key={node.step} className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80">
                    <div className="text-[11px] font-mono font-semibold text-[#6366F1]">{node.step}</div>
                    <div className="text-xs text-slate-700 mt-0.5 leading-snug">{node.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Engine 2: AI Content Engine + URL/RSS Harvester */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between">
              <div className="relative h-32 w-full bg-slate-900">
                <img
                  src={bentoStudioImg}
                  alt="AI Content Engine và Phòng Thu Voice Việt Anh"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
                <div className="absolute bottom-2.5 left-4 right-4 text-xs font-semibold text-white">
                  02. Trạm URL / RSS → AI Content Engine (1→6) & Voice Việt–Anh
                </div>
              </div>
              <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Dán link báo, RSS ngành hàng hoặc YouTube → AI bóc ý chính thành 6 tài sản đồng bộ, tự nhận diện tiếng Việt/Anh theo từng câu để đọc lồng tiếng & đẩy vào Video Studio 6 chế độ.
                </p>
                <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100 text-[11px] font-medium text-slate-700">
                  <div className="p-1.5 rounded bg-slate-50 text-center">URL / RSS Feed</div>
                  <div className="p-1.5 rounded bg-slate-50 text-center">6 Định Dạng</div>
                  <div className="p-1.5 rounded bg-slate-50 text-center">Voice VN / EN</div>
                </div>
              </div>
            </div>

            {/* Engine 3: Publish Hub + Agency Approval Portal + Best-Time Viral Loop */}
            <div className="lg:col-span-12 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              <div className="md:col-span-5 space-y-1.5">
                <div className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1.5">
                  <Share2 className="w-4 h-4" />
                  <span>03. Publish Hub · Kho Media Nén Ảnh · Cổng Duyệt Agency</span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-950 leading-snug">
                  Chọn thẳng ảnh đã nén từ Kho Media, đăng 6 kênh, thả link bình luận 1 & gửi khách duyệt không cần đăng nhập.
                </h3>
              </div>
              <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                    <span>Link Duyệt ?approval=</span>
                  </div>
                  <p className="text-slate-600 leading-snug">
                    Khách hàng/Sếp mở link xem trước 6 kênh, duyệt hoặc góp ý ngay không cần tạo tài khoản.
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Auto-Plug & Heatmap</span>
                  </div>
                  <p className="text-slate-600 leading-snug">
                    Thả link VietQR ở bình luận 1 sau +3m + Bản đồ nhiệt GMT+7 tự chọn 4 khung giờ tốt nhất.
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Repeat className="w-3.5 h-3.5 text-amber-600" />
                    <span>Evergreen & Viral Remix</span>
                  </div>
                  <p className="text-slate-600 leading-snug">
                    Tự tái đăng sau 7/14/30 ngày và Remix 1 chạm các bài đạt lượt tiếp cận cao nhất tuần.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. COMPLETE 12-GROUP / 75+ FEATURES ECOSYSTEM & UTILITIES DIRECTORY */}
      <section id="ecosystem" className="py-7 sm:py-10 bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-blue-700">
                {lang === "vi"
                  ? "Bản đồ đầy đủ 12 phân hệ & 75+ tính năng vận hành thật"
                  : "Complete 12-Suite Directory · 75+ Live Features"}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                {lang === "vi"
                  ? "Mọi tính năng & tiện ích đã dựng sẵn — sẵn sàng bật chạy ngay"
                  : "Every built-in feature & utility—ready to run on day one"}
              </h2>
            </div>

            {/* Interactive Category Filter Buttons */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              {[
                { id: "all", vi: "Tất cả (12)", en: "All (12)" },
                { id: "automation", vi: "Luồng & Cron", en: "Flows & Cron" },
                { id: "publish", vi: "Publish & Duyệt", en: "Publish" },
                { id: "ai", vi: "AI, RSS & Voice", en: "AI & Voice" },
                { id: "design", vi: "12 Studio & Media", en: "12 Studios" },
                { id: "crm", vi: "Kho, CRM & B2B", en: "Stock & CRM" },
                { id: "finance", vi: "Tài chính & Admin", en: "Finance" },
              ].map((tab) => {
                const active = moduleFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setModuleFilter(tab.id as ModuleCategory)}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      active
                        ? "bg-white text-slate-950 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {lang === "vi" ? tab.vi : tab.en}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredModules.map((mod) => {
              const Icon = mod.icon;
              const tools = lang === "vi" ? mod.toolsVi : mod.toolsEn;
              return (
                <div
                  key={mod.id}
                  className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 flex flex-col justify-between gap-2.5 transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-blue-700">{mod.code}</span>
                      <Icon className="w-4 h-4 text-slate-700" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-950 leading-snug">
                      {lang === "vi" ? mod.titleVi : mod.titleEn}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {lang === "vi" ? mod.summaryVi : mod.summaryEn}
                    </p>
                    <ul className="space-y-1.5 pt-2 border-t border-slate-100 text-xs text-slate-700">
                      {tools.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 leading-snug">
                          <Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. COMPACT 8 PUBLIC PORTALS STRIP (4x2 Balanced Grid — Clickable Live Demos) */}
      <section id="portals" className="py-6 sm:py-8 bg-[#0D1320] text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-amber-400">
                8 Cổng Công Khai Tích Hợp Sẵn (Không cần đăng nhập)
              </div>
              <h2 className="text-lg sm:text-xl font-bold tracking-tight">
                Gửi thẳng link cho Khách hàng, Đại lý B2B & Sếp — bấm trực tiếp từng cổng bên dưới để xem thử ngay
              </h2>
            </div>
            <span className="text-xs text-slate-400 font-mono whitespace-nowrap">8 live shareable URLs</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {PUBLIC_PORTALS.map((portal) => (
              <a
                key={portal.param}
                href={portal.demoHref}
                className="group p-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-blue-400/50 flex flex-col justify-between gap-2 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white group-hover:text-amber-300 transition-colors">
                      {lang === "vi" ? portal.nameVi : portal.nameEn}
                    </span>
                    <span className="font-mono text-[11px] text-blue-400 shrink-0">{portal.param}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-snug">
                    {lang === "vi" ? portal.descVi : portal.descEn}
                  </p>
                </div>
                <div className="text-[11px] font-semibold text-blue-400 group-hover:text-blue-300 inline-flex items-center gap-1 pt-1">
                  <span>{lang === "vi" ? "Mở xem thử" : "Open live preview"}</span>
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 6. COMBINED STACK COMPARISON + LIVE ROI CALCULATOR */}
      <section id="roi" className="py-7 sm:py-10 bg-slate-50 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left 7 cols: Stack Consolidation Comparison */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-blue-700">
                {lang === "vi" ? "Tối ưu chi phí công cụ hàng tháng" : "SaaS Stack Consolidation"}
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-950">
                {lang === "vi"
                  ? "Thay thế 8,5 triệu/tháng phần mềm rời rạc bằng 1 nền tảng duy nhất"
                  : "Replace $350+/mo of disconnected SaaS subscriptions with 1 platform"}
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Hạng mục vận hành</th>
                    <th className="py-2 px-3 font-semibold">Mua rời các tool</th>
                    <th className="py-2 pl-3 font-semibold text-blue-700">SOCIVI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {COMPARISON_ROWS.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {lang === "vi" ? row.featureVi : row.featureEn}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">{row.competitors}</td>
                      <td className="py-2.5 pl-3 font-semibold text-emerald-700">{row.socialFlow}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                Ước tính chi phí công cụ rời (tham khảo):{" "}
                <strong className="font-mono text-slate-900">~8.500.000đ/tháng</strong>
              </span>
              <span className="font-semibold text-blue-700 font-mono">
                SOCIVI V3: Chưa bật thanh toán tự động (Pilot)
              </span>
            </div>
          </div>

          {/* Right 5 cols: Bright Architectural Live Interactive ROI Calculator */}
          <div className="lg:col-span-5 bg-[#F8FAFC] text-[#101C35] border border-slate-200/90 rounded-2xl shadow-sm p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[#0D9488]">
                {lang === "vi" ? "Ước tính ROI hoàn vốn theo quy mô của bạn" : "Estimate your monthly ROI"}
              </div>
              <h3 className="text-lg font-bold text-[#101C35]">
                {lang === "vi" ? "Kéo thanh trượt để tính tiền tiết kiệm mỗi tháng" : "Drag sliders to calculate monthly savings"}
              </h3>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-600">Số Fanpage / Kênh đang quản lý</span>
                  <span className="font-mono font-bold text-[#101C35] tabular-nums">{calcPages} kênh</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={30}
                  value={calcPages}
                  onChange={(e) => setCalcPages(Number(e.target.value))}
                  aria-label="Số Fanpage đang quản lý"
                  className="w-full accent-[#0D9488]"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-600">Nhân sự Content / Thiết kế / Trực page</span>
                  <span className="font-mono font-bold text-[#101C35] tabular-nums">{calcStaff} người</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={15}
                  value={calcStaff}
                  onChange={(e) => setCalcStaff(Number(e.target.value))}
                  aria-label="Số nhân sự Marketing"
                  className="w-full accent-[#0D9488]"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-600">Ngân sách Ads & Chi phí tool mỗi tháng</span>
                  <span className="font-mono font-bold text-[#101C35] tabular-nums">
                    {calcAdsMillion} triệu đ
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={2}
                  value={calcAdsMillion}
                  onChange={(e) => setCalcAdsMillion(Number(e.target.value))}
                  aria-label="Ngân sách quảng cáo tháng"
                  className="w-full accent-[#0D9488]"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-slate-600">Tổng tiết kiệm dự kiến / tháng</span>
                <span className="text-xl font-bold font-mono tabular-nums text-[#0D9488]">
                  {formatVnd(roiCalc.totalMonthlySavedVnd)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-slate-100 text-[11px]">
                <div>
                  <div className="text-slate-500">Giờ công tiết kiệm</div>
                  <div className="font-mono font-bold text-[#101C35] tabular-nums">
                    {roiCalc.staffHoursSavedMonthly}h/th
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Hoàn vốn sau</div>
                  <div className="font-mono font-bold text-[#6366F1] tabular-nums">
                    ~{roiCalc.paybackDays} ngày
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Hiệu suất ROI</div>
                  <div className="font-mono font-bold text-[#0D9488] tabular-nums">
                    {roiCalc.roiMultiple}x
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. COMPACT 3-TIER PRICING + QUOTA MATRIX */}
      <section id="pricing" className="py-7 sm:py-10 bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-blue-700">
                {lang === "vi" ? "Bảng giá minh bạch · Thanh toán VietQR kích hoạt ngay" : "Transparent Pricing"}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                {lang === "vi" ? "Chọn gói phù hợp quy mô doanh nghiệp" : "Plans tailored to your scale"}
              </h2>
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  billingCycle === "monthly" ? "bg-white text-slate-950 shadow-sm" : "text-slate-600"
                }`}
              >
                Trả theo tháng
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("annual")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  billingCycle === "annual" ? "bg-white text-slate-950 shadow-sm" : "text-slate-600"
                }`}
              >
                Trả theo năm (-20%)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
            {PRICING_TIERS.map((tier) => {
              const { monthly, totalDue } = getTierDisplayPrice(tier);
              const features = lang === "vi" ? tier.featuresVi : tier.featuresEn;
              return (
                <div
                  key={tier.id}
                  className={`rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 border ${
                    tier.recommended
                      ? "bg-white text-[#101C35] border-[#0D9488] ring-1 ring-[#0D9488]/25 shadow-lg shadow-slate-900/[0.06]"
                      : "bg-[#F8FAFC] text-[#101C35] border-slate-200/90"
                  }`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-[#101C35]">{tier.name}</h3>
                        <p className="text-xs mt-0.5 text-slate-500">
                          {lang === "vi" ? tier.audienceVi : tier.audienceEn}
                        </p>
                      </div>
                      {tier.recommended && (
                        <span className="text-[11px] font-semibold text-[#0D9488] whitespace-nowrap">
                          {lang === "vi" ? "Khuyên dùng" : "Popular"}
                        </span>
                      )}
                    </div>

                    <div className="pb-3 border-b border-slate-200/80">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-bold font-mono tabular-nums text-[#101C35]">{formatVnd(monthly)}</span>
                        <span className="text-xs text-slate-500">
                          /tháng
                        </span>
                      </div>
                      <div className="text-[11px] mt-1 font-mono tabular-nums text-slate-500">
                        {billingCycle === "annual"
                          ? `Thanh toán năm: ${formatVnd(totalDue)}`
                          : "Gia hạn linh hoạt từng tháng"}
                      </div>
                    </div>

                    <ul className="space-y-2 text-xs">
                      {features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2 leading-snug">
                          <Check
                            className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                              tier.recommended ? "text-[#0D9488]" : "text-[#6366F1]"
                            }`}
                          />
                          <span className="text-slate-700">
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutPlan(tier);
                      setCheckoutSubmitted(false);
                      setCheckoutError(null);
                    }}
                    className={`w-full min-h-[44px] px-4 text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors ${
                      tier.recommended
                        ? "bg-[#101C35] hover:bg-slate-800 text-white"
                        : "bg-white hover:bg-slate-100 text-[#101C35] border border-slate-300"
                    }`}
                  >
                    <QrCode className={`w-4 h-4 ${tier.recommended ? "text-[#2DD4BF]" : "text-[#101C35]"}`} />
                    <span>Đăng ký {tier.name} qua VietQR</span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Inline Credit & Limit Table */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-xs">
              <span className="font-bold text-slate-900">
                Hạn mức Credits & Tác vụ ngày (Tự động reset 00:00 GMT+7)
              </span>
              <span className="font-mono text-slate-500">
                1 Kịch bản/Voice = 1 credit · 1 Ảnh AI = 2 credits · 1 Video = 5 credits
              </span>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-y border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Hạng mục</th>
                  <th className="py-2 px-3 font-semibold">Dùng thử</th>
                  <th className="py-2 px-3 font-semibold">Starter</th>
                  <th className="py-2 px-3 font-semibold text-blue-700">Pro Growth</th>
                  <th className="py-2 pl-3 font-semibold">Agency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 text-slate-700">
                <tr>
                  <td className="py-2 pr-3 font-medium text-slate-900">Credits khởi tạo</td>
                  <td className="py-2 px-3 font-mono tabular-nums">40</td>
                  <td className="py-2 px-3 font-mono tabular-nums">30.000</td>
                  <td className="py-2 px-3 font-mono tabular-nums font-semibold text-blue-700">100.000</td>
                  <td className="py-2 pl-3 font-mono tabular-nums font-semibold">200.000</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-medium text-slate-900">Video AI / Voice AI ngày</td>
                  <td className="py-2 px-3 font-mono tabular-nums">2 video · 3 voice</td>
                  <td className="py-2 px-3 font-mono tabular-nums">60 video · 60 voice</td>
                  <td className="py-2 px-3 font-mono tabular-nums font-semibold text-blue-700">90 video · 80 voice</td>
                  <td className="py-2 pl-3 font-mono tabular-nums font-semibold">120 video · 100 voice</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-medium text-slate-900">Workflow Cron, 8 Cổng & Watermark</td>
                  <td className="py-2 px-3 text-amber-700">Demo + Watermark</td>
                  <td className="py-2 px-3 text-emerald-700">Sạch không Watermark</td>
                  <td className="py-2 px-3 text-emerald-700 font-semibold">Full Cron & Webhook + 8 Cổng + White-Label</td>
                  <td className="py-2 pl-3 text-emerald-700 font-semibold">Full + SaaS CMS + Bán lại</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 8. SIDE-BY-SIDE CASE STUDY (WITH BRAND AVATAR) + COMPACT FAQ */}
      <section className="py-7 sm:py-10 bg-slate-50 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 5 cols: ROAR COFFEE Customer Zero Pilot Status (Honest — No Fabricated Claims) */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="text-xs font-semibold text-amber-700">
              Customer Zero Pilot (Đang triển khai) · ROAR COFFEE®
            </div>
            <p className="text-sm sm:text-[15px] font-medium text-slate-900 leading-relaxed">
              ROAR Coffee (kênh P11 — ROAR Coffee World Menu) là doanh nghiệp thử nghiệm đầu tiên (Customer Zero) để kiểm chứng quy trình quản trị nội dung đa kênh, đồng bộ Google Sheets/Drive, bảo vệ chống đăng trùng (RWA001–RWA004) và trợ lý tư vấn AI theo chính sách consent trước khi mở rộng thương mại.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <img
                src={founderRoarImg}
                alt="Biểu trưng dự án Customer Zero ROAR COFFEE"
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover ring-2 ring-slate-200 shrink-0"
              />
              <div className="text-xs">
                <div className="font-bold text-slate-900">ROAR COFFEE® — Customer Zero</div>
                <div className="text-slate-500">Trạng thái: PILOT_IN_PROGRESS · Tự đăng thật đang TẮT</div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50">
                <div className="text-base font-bold font-mono tabular-nums text-slate-900">16</div>
                <div className="text-[11px] text-slate-500">Kênh đăng ký</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50">
                <div className="text-base font-bold font-mono tabular-nums text-blue-700">Dry-run</div>
                <div className="text-[11px] text-slate-500">Chế độ mặc định</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50">
                <div className="text-base font-bold font-mono tabular-nums text-amber-700">Pending</div>
                <div className="text-[11px] text-slate-500">Chưa chốt ROI</div>
              </div>
            </div>
          </div>

          {/* Right 7 cols: Compact FAQ */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
            <h2 className="text-base sm:text-lg font-bold text-slate-950 pb-2 border-b border-slate-100">
              {lang === "vi" ? "Câu hỏi thường gặp" : "Frequently Asked Questions"}
            </h2>
            <div className="divide-y divide-slate-100">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={idx} className="py-2.5">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full min-h-[36px] flex items-center justify-between gap-3 text-left"
                    >
                      <span className="text-xs sm:text-sm font-semibold text-slate-900">
                        {lang === "vi" ? item.qVi : item.qEn}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed pr-4">
                        {lang === "vi" ? item.aVi : item.aEn}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 9. BRIGHT EXECUTIVE PARTNER / WHITE-LABEL CONVERSION BAND */}
      <section id="partner" className="py-9 sm:py-12 bg-[#F8FAFC] text-[#101C35] border-t border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
          <div className="lg:col-span-6 space-y-3.5">
            <div className="text-xs font-semibold text-[#0D9488]">
              Chương trình Đối tác Agency &amp; White-Label
            </div>
            <h2 className="text-xl sm:text-3xl font-bold tracking-tight leading-snug text-[#101C35] [text-wrap:balance]">
              Nhận hoa hồng 25–30% trọn đời hoặc triển khai trọn bộ 12 phân hệ, 75+ tính năng &amp; 8 cổng công khai dưới thương hiệu riêng.
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Dành cho Agency Marketing, công ty phần mềm, chuyên gia setup F&amp;B/Bán lẻ và cộng tác viên triển khai hệ thống tự động hóa cho doanh nghiệp.
            </p>
            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-200/80 text-xs">
              <div>
                <div className="font-mono text-base font-bold text-[#0D9488]">25–30%</div>
                <div className="text-slate-500">Hoa hồng định kỳ</div>
              </div>
              <div>
                <div className="font-mono text-base font-bold text-[#101C35]">White-Label</div>
                <div className="text-slate-500">Logo &amp; Domain riêng</div>
              </div>
              <div>
                <div className="font-mono text-base font-bold text-[#6366F1]">24 giờ</div>
                <div className="text-slate-500">Bàn giao bộ Demo</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="bg-white text-[#101C35] border border-slate-200/90 shadow-md shadow-slate-900/[0.04] rounded-2xl p-5 sm:p-6">
              {partnerSubmitted ? (
                <div className="py-4 text-center space-y-2">
                  <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto" />
                  <h3 className="text-base font-bold text-slate-900">Đã nhận đăng ký Đối tác!</h3>
                  <p className="text-xs text-slate-600">
                    SOCIVI sẽ gửi bảng chiết khấu & tài khoản Demo cho {partnerName} qua Zalo{" "}
                    {partnerPhone} trong vòng 24h.
                  </p>
                  <button
                    type="button"
                    onClick={() => setPartnerSubmitted(false)}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Gửi thêm thông tin khác
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitPartner} className="space-y-3">
                  <div className="text-sm font-bold text-slate-950">
                    Đăng ký nhận chính sách Đại lý / White-Label
                  </div>
                  {partnerError && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      {partnerError}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={partnerName}
                      onChange={(e) => setPartnerName(e.target.value)}
                      placeholder="Họ tên / Tên Agency *"
                      className="w-full min-h-[40px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <input
                      type="tel"
                      required
                      value={partnerPhone}
                      onChange={(e) => setPartnerPhone(e.target.value)}
                      placeholder="Số điện thoại / Zalo *"
                      className="w-full min-h-[40px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <input
                      type="email"
                      required
                      value={partnerEmail}
                      onChange={(e) => setPartnerEmail(e.target.value)}
                      placeholder="Email nhận bảng giá *"
                      className="w-full min-h-[40px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <select
                      value={partnerClients}
                      onChange={(e) => setPartnerClients(e.target.value)}
                      aria-label="Quy mô tệp khách hàng"
                      className="w-full min-h-[40px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="Cộng tác viên cá nhân (1 - 5 khách)">
                        CTV cá nhân (1 – 5 khách)
                      </option>
                      <option value="5 - 15 khách hàng">Agency nhỏ (5 – 15 khách)</option>
                      <option value="Trên 15 khách hàng / White-Label">
                        Agency lớn (15+ khách · White-Label)
                      </option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full min-h-[42px] px-4 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Users className="w-4 h-4" />
                    <span>Gửi đăng ký nhận chính sách 25–30%</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 10. QUIET AIRY LIGHT FOOTER */}
      <footer className="pt-6 pb-20 md:pb-6 bg-white text-slate-600 border-t border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            <img
              src={brandAvatarImg}
              alt="SOCIVI"
              referrerPolicy="no-referrer"
              className="w-6 h-6 rounded-md object-cover ring-1 ring-slate-200 shrink-0"
            />
            <span className="font-bold text-[#101C35]">SOCIVI</span>
            <span className="rounded bg-[#101C35] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#2DD4BF]">
              v2.13.1
            </span>
            <span aria-hidden="true">·</span>
            <span>© {new Date().getFullYear()} AI Social Automation OS · One Platform. Infinite Possibilities.</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            {onOpenWiki && (
              <button type="button" onClick={onOpenWiki} className="hover:text-[#101C35] transition-colors">
                {lang === "vi" ? "Wiki Hướng dẫn" : "Wiki Guide"}
              </button>
            )}
            <a href="?privacy=1" className="hover:text-[#101C35] transition-colors">
              {lang === "vi" ? "Bảo mật" : "Privacy"}
            </a>
            <a href="?terms=1" className="hover:text-[#101C35] transition-colors">
              {lang === "vi" ? "Điều khoản" : "Terms"}
            </a>
            <LangToggle
              lang={lang}
              onChange={(next) => {
                if (next !== lang) onToggleLang();
              }}
              size="sm"
            />
          </div>
        </div>
      </footer>

      {/* Fixed Mobile Bottom Navigation Bar (Landing Page) */}
      <nav
        aria-label={lang === "vi" ? "Điều hướng nhanh trên di động" : "Mobile quick navigation"}
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/90 pb-safe shadow-[0_-4px_20px_rgba(16,28,53,0.05)]"
      >
        <div className="h-[56px] grid grid-cols-4 items-center px-1">
          <a
            href="#top"
            className="min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-[#101C35] active:scale-[0.97] transition-transform"
          >
            <Home className="w-[18px] h-[18px] text-[#0D9488]" />
            <span className="text-[10px] font-semibold whitespace-nowrap">
              {lang === "vi" ? "Trang chủ" : "Home"}
            </span>
          </a>
          <a
            href="#ecosystem"
            className="min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-slate-600 hover:text-[#101C35] active:scale-[0.97] transition-transform"
          >
            <Layers className="w-[18px] h-[18px]" />
            <span className="text-[10px] font-medium whitespace-nowrap">
              {lang === "vi" ? "Tính năng" : "Features"}
            </span>
          </a>
          <a
            href="#pricing"
            className="min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-slate-600 hover:text-[#101C35] active:scale-[0.97] transition-transform"
          >
            <Tag className="w-[18px] h-[18px]" />
            <span className="text-[10px] font-medium whitespace-nowrap">
              {lang === "vi" ? "Bảng giá" : "Pricing"}
            </span>
          </a>
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-slate-600 hover:text-[#101C35] active:scale-[0.97] transition-transform"
          >
            <Menu className="w-[18px] h-[18px]" />
            <span className="text-[10px] font-medium whitespace-nowrap">Menu</span>
          </button>
        </div>
      </nav>

      {/* VIETQR CHECKOUT MODAL */}
      {checkoutPlan && checkoutPricing && (
        <div className="fixed inset-0 z-50 bg-[#101C35]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="px-5 py-4 bg-[#F8FAFC] border-b border-slate-200 text-[#101C35] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src={brandAvatarImg}
                  alt="SOCIVI Checkout"
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-lg object-cover ring-1 ring-slate-200 shrink-0"
                />
                <div>
                  <div className="text-xs text-[#0D9488] font-semibold">
                    Kích hoạt gói {checkoutPlan.name} qua VietQR
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-[#101C35]">
                    {formatVnd(checkoutPricing.totalDue)}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      ({billingCycle === "annual" ? "Chu kỳ 12 tháng · Giảm 20%" : "Chu kỳ 1 tháng"})
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                aria-label="Đóng"
                className="p-2 rounded-xl text-slate-500 hover:text-[#101C35] hover:bg-slate-200/70 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {checkoutSubmitted ? (
              <div className="p-6 text-center space-y-3">
                <CheckCircle2 className="w-11 h-11 text-emerald-600 mx-auto" />
                <h3 className="text-lg font-bold text-slate-950">
                  Đã ghi nhận đơn đăng ký gói {checkoutPlan.name}!
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                  Mã nội dung chuyển khoản <strong className="font-mono">{transferMemo}</strong> đã
                  được gửi tới hệ thống duyệt gói. Bạn có thể đăng nhập vào ứng dụng ngay để trải
                  nghiệm trong lúc hệ thống đối soát.
                </p>
                <div className="flex justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutPlan(null);
                      onOpenLogin();
                    }}
                    className="min-h-[40px] px-5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                  >
                    Đăng nhập vào SOCIVI ngay
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckoutPlan(null)}
                    className="min-h-[40px] px-4 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-center space-y-2.5">
                  <img
                    src={vietQrUrl}
                    alt={`Mã VietQR thanh toán gói ${checkoutPlan.name}`}
                    referrerPolicy="no-referrer"
                    className="w-full max-w-[200px] mx-auto rounded-lg border border-slate-200 bg-white"
                  />
                  <div className="text-left space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-slate-500">Ngân hàng:</span>
                      <span className="font-semibold text-slate-900">{SAAS_BANK_CONFIG.bankName}</span>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-slate-500">Số TK:</span>
                      <button
                        type="button"
                        onClick={() => handleCopyText("stk", SAAS_BANK_CONFIG.accountNo)}
                        className="font-mono font-bold text-blue-700 inline-flex items-center gap-1"
                      >
                        <span>{SAAS_BANK_CONFIG.accountNo}</span>
                        <Copy className="w-3 h-3" />
                        {copiedField === "stk" && <span className="text-emerald-600">OK</span>}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-slate-500">Nội dung CK:</span>
                      <button
                        type="button"
                        onClick={() => handleCopyText("memo", transferMemo)}
                        className="font-mono font-bold text-amber-700 inline-flex items-center gap-1"
                      >
                        <span>{transferMemo}</span>
                        <Copy className="w-3 h-3" />
                        {copiedField === "memo" && <span className="text-emerald-600">OK</span>}
                      </button>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleConfirmCheckout} className="md:col-span-7 space-y-3">
                  <div className="text-sm font-bold text-slate-950">
                    Thông tin nhận tài khoản & kích hoạt
                  </div>
                  {checkoutError && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      {checkoutError}
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Họ và tên người đăng ký *"
                    className="w-full min-h-[40px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <input
                    type="tel"
                    required
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    placeholder="Số điện thoại / Zalo nhận kích hoạt *"
                    className="w-full min-h-[40px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <input
                    type="text"
                    value={buyerBrand}
                    onChange={(e) => setBuyerBrand(e.target.value)}
                    placeholder="Tên thương hiệu / Doanh nghiệp"
                    className="w-full min-h-[40px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <div className="text-[11px] text-slate-500 leading-relaxed">
                    Quét VietQR bên trái hoặc bấm xác nhận bên dưới để đội ngũ SOCIVI hỗ trợ kiểm tra đối soát thủ công (QR không tự xác nhận đã thanh toán).
                  </div>
                  <button
                    type="submit"
                    className="w-full min-h-[42px] px-4 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Xác nhận đã chuyển khoản / Đăng ký gói</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
