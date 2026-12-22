import type { NavSection } from "../types/app";

export const PINNED_TOOLS_STORAGE_KEY = "socialflow_pinned_tools_v1";
export const PINNED_TOOLS_EVENT = "socialflow_pinned_tools_changed";

export interface PinnedToolEntry {
  id: string;
  section: NavSection;
  subTab: string;
  labelVi: string;
  labelEn: string;
}

export const ALL_QUICK_TOOLS: PinnedToolEntry[] = [
  // AI Studio
  { id: "ai-studio:video-studio", section: "ai-studio", subTab: "video-studio", labelVi: "Tạo Video Nội Bộ", labelEn: "Internal Video Studio" },
  { id: "ai-studio:carousel-studio", section: "ai-studio", subTab: "carousel-studio", labelVi: "Ảnh Carousel", labelEn: "Carousel Studio" },
  { id: "ai-studio:multi-crop", section: "ai-studio", subTab: "multi-crop", labelVi: "Cắt Ảnh 6 Nền Tảng", labelEn: "Multi-Platform Crop" },
  { id: "ai-studio:menu-pricelist", section: "ai-studio", subTab: "menu-pricelist", labelVi: "Menu & Bảng Giá VietQR", labelEn: "Menu & Price List" },
  { id: "ai-studio:before-after", section: "ai-studio", subTab: "before-after", labelVi: "Ảnh Trước–Sau & Feedback", labelEn: "Before/After & Reviews" },
  { id: "ai-studio:warranty-labels", section: "ai-studio", subTab: "warranty-labels", labelVi: "Bảo Hành & Tem QR", labelEn: "Warranty & QR Labels" },
  { id: "ai-studio:lookbook-pitch", section: "ai-studio", subTab: "lookbook-pitch", labelVi: "Lookbook Chào Hàng Sỉ", labelEn: "Wholesale Lookbook" },
  { id: "ai-studio:gift-vip-card", section: "ai-studio", subTab: "gift-vip-card", labelVi: "Thẻ Quà Tặng & VIP QR", labelEn: "Gift & VIP Pass" },
  { id: "ai-studio:event-frame", section: "ai-studio", subTab: "event-frame", labelVi: "Khung Avatar & Thiệp Mời", labelEn: "Avatar Frame & Invite" },
  { id: "ai-studio:batch-watermark", section: "ai-studio", subTab: "batch-watermark", labelVi: "Đóng Dấu & Khung Ảnh", labelEn: "Batch Watermark" },
  { id: "ai-studio:hook-library", section: "ai-studio", subTab: "hook-library", labelVi: "Kho Hook Theo Ngành", labelEn: "Viral Hook Library" },
  { id: "ai-studio:competitor-swipe", section: "ai-studio", subTab: "competitor-swipe", labelVi: "Thư Viện Đối Thủ", labelEn: "Competitor Swipe" },
  { id: "ai-studio:voice-remix", section: "ai-studio", subTab: "voice-remix", labelVi: "Voice & Trộn 27 Kịch Bản", labelEn: "Voice & Script Remix" },
  { id: "ai-studio:policy-guard", section: "ai-studio", subTab: "policy-guard", labelVi: "Quét Policy TikTok/FB", labelEn: "Policy Guard" },

  // Network & CRM
  { id: "network-crm:orders", section: "network-crm", subTab: "orders", labelVi: "Sổ Đơn & VietQR", labelEn: "Orders & VietQR" },
  { id: "network-crm:ecom-profit", section: "network-crm", subTab: "ecom-profit", labelVi: "Lãi Lỗ Sàn & Ads", labelEn: "E-Com Profit & ROAS" },
  { id: "network-crm:b2b-receivables", section: "network-crm", subTab: "b2b-receivables", labelVi: "Công Nợ & Nhắc QR", labelEn: "B2B Receivables" },
  { id: "network-crm:batch-expiry", section: "network-crm", subTab: "batch-expiry", labelVi: "Lô Hàng & Cận Date", labelEn: "Batch & Expiry" },
  { id: "network-crm:quick-contract", section: "network-crm", subTab: "quick-contract", labelVi: "Đặt Cọc & Hợp Đồng", labelEn: "Contract & Sign" },
  { id: "network-crm:rfm-segments", section: "network-crm", subTab: "rfm-segments", labelVi: "Phân Tệp RFM", labelEn: "RFM Segments" },
  { id: "network-crm:vcard-qr", section: "network-crm", subTab: "vcard-qr", labelVi: "Danh Thiếp QR", labelEn: "vCard QR" },
  { id: "network-crm:lucky-wheel", section: "network-crm", subTab: "lucky-wheel", labelVi: "Vòng Quay & Thẻ Cào", labelEn: "Lucky Wheel" },
  { id: "network-crm:sales-playbook", section: "network-crm", subTab: "sales-playbook", labelVi: "Kịch Bản Chốt Sales", labelEn: "Sales Playbook" },
  { id: "network-crm:bio-minishop", section: "network-crm", subTab: "bio-minishop", labelVi: "Link Bio Mini-Shop", labelEn: "Bio Mini-Shop" },
  { id: "network-crm:daily-tasks", section: "network-crm", subTab: "daily-tasks", labelVi: "Việc Sale Hôm Nay", labelEn: "Daily Tasks" },

  // Scheduler & Fanpage
  { id: "scheduler:campaign-hub", section: "scheduler", subTab: "campaign-hub", labelVi: "Đếm Ngược Sale", labelEn: "Launch Hub" },
  { id: "scheduler:shift-kpi", section: "scheduler", subTab: "shift-kpi", labelVi: "Ca Trực & KPI Sale", labelEn: "Shifts & KPI" },
  { id: "scheduler:touchpoint-qr", section: "scheduler", subTab: "touchpoint-qr", labelVi: "Link UTM & Poster QR", labelEn: "UTM & QR Posters" },
  { id: "scheduler:month-calendar", section: "scheduler", subTab: "month-calendar", labelVi: "Lịch Tháng", labelEn: "Month Calendar" },
  { id: "scheduler:team-approval", section: "scheduler", subTab: "team-approval", labelVi: "Duyệt Đội Nhóm", labelEn: "Team Approval" },
];

const DEFAULT_PINNED_IDS = [
  "ai-studio:video-studio",
  "ai-studio:menu-pricelist",
  "network-crm:orders",
  "network-crm:ecom-profit",
  "network-crm:b2b-receivables",
  "network-crm:batch-expiry",
  "scheduler:campaign-hub",
  "scheduler:shift-kpi",
];

export function loadPinnedToolIds(): string[] {
  if (typeof window === "undefined") return DEFAULT_PINNED_IDS;
  try {
    const raw = window.localStorage.getItem(PINNED_TOOLS_STORAGE_KEY);
    if (!raw) return DEFAULT_PINNED_IDS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PINNED_IDS;
  } catch {
    return DEFAULT_PINNED_IDS;
  }
}

export function togglePinnedToolId(id: string): string[] {
  const current = loadPinnedToolIds();
  const next = current.includes(id)
    ? current.filter((x) => x !== id)
    : [id, ...current].slice(0, 14);
  try {
    window.localStorage.setItem(PINNED_TOOLS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PINNED_TOOLS_EVENT, { detail: next }));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function normalizeVietnameseSearch(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}
