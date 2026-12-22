// Workspace Mode Presets — Auto-pin core daily tools & enable focused tab view for faster onboarding

import { PINNED_TOOLS_EVENT, PINNED_TOOLS_STORAGE_KEY } from "./pinnedTools";

export type WorkspacePresetId = "full" | "retail" | "wholesale" | "creator";

export const WORKSPACE_PRESET_KEY = "socialflow_workspace_preset_v1";
export const WORKSPACE_PRESET_EVENT = "socialflow_workspace_preset_changed";

export interface WorkspacePresetMeta {
  id: WorkspacePresetId;
  nameVi: string;
  nameEn: string;
  taglineVi: string;
  taglineEn: string;
  focusPinnedByDefault: boolean;
  pinnedToolIds: string[];
}

export const WORKSPACE_PRESETS: WorkspacePresetMeta[] = [
  {
    id: "retail",
    nameVi: "Shop Bán Lẻ & Online",
    nameEn: "Retail & Online Shop",
    taglineVi: "Gọn nhất cho chủ shop & sale trực page: Đơn VietQR, Việc Sale, Lãi lỗ sàn, Video 0đ, Bảng giá, Ca trực.",
    taglineEn: "Streamlined for retail operators: Orders, Daily Sales, E-Com Profit, Video, Price List, Shifts.",
    focusPinnedByDefault: true,
    pinnedToolIds: [
      "network-crm:orders",
      "network-crm:daily-tasks",
      "network-crm:ecom-profit",
      "network-crm:inbox",
      "network-crm:vouchers-loyalty",
      "ai-studio:video-studio",
      "ai-studio:menu-pricelist",
      "ai-studio:before-after",
      "ai-studio:multi-crop",
      "scheduler:campaign-hub",
      "scheduler:shift-kpi",
      "scheduler:schedule",
    ],
  },
  {
    id: "wholesale",
    nameVi: "Xưởng / Bán Sỉ B2B",
    nameEn: "B2B Wholesale & Factory",
    taglineVi: "Tập trung quản trị đại lý & dòng tiền: Công nợ B2B, Lô cận date, Hợp đồng cọc, Pipeline Sỉ, Lookbook, Tem QR.",
    taglineEn: "Focused on B2B cashflow & stock: Receivables, Batch Expiry, Contracts, Pipeline, Lookbook, QR Labels.",
    focusPinnedByDefault: true,
    pinnedToolIds: [
      "network-crm:b2b-receivables",
      "network-crm:batch-expiry",
      "network-crm:quick-contract",
      "network-crm:kanban",
      "network-crm:catalog",
      "network-crm:orders",
      "ai-studio:lookbook-pitch",
      "ai-studio:warranty-labels",
      "ai-studio:menu-pricelist",
      "ai-studio:gift-vip-card",
      "scheduler:touchpoint-qr",
      "scheduler:shift-kpi",
    ],
  },
  {
    id: "creator",
    nameVi: "Làm Video & Content Đa Kênh",
    nameEn: "Content & Video Studio",
    taglineVi: "Tối ưu đội sáng tạo nội dung: Video nội bộ 0đ, Carousel, Kho Hook, Trộn 27 kịch bản, Cắt ảnh 6 nền tảng, Lịch tháng.",
    taglineEn: "Optimized for creators: Internal Video, Carousel, Viral Hooks, 27-Script Remix, Cropper, Calendar.",
    focusPinnedByDefault: true,
    pinnedToolIds: [
      "ai-studio:video-studio",
      "ai-studio:carousel-studio",
      "ai-studio:hook-library",
      "ai-studio:voice-remix",
      "ai-studio:multi-crop",
      "ai-studio:policy-guard",
      "scheduler:month-calendar",
      "scheduler:schedule",
      "scheduler:ab-lab",
      "scheduler:campaign-hub",
      "network-crm:bio-minishop",
      "network-crm:vcard-qr",
    ],
  },
  {
    id: "full",
    nameVi: "Hiển Thị Đầy Đủ (Chế độ Quản Trị)",
    nameEn: "Full Workspace (All Tools)",
    taglineVi: "Hiện toàn bộ công cụ ở mọi phân hệ, giữ nguyên danh sách công cụ bạn đã tự ghim sao.",
    taglineEn: "Shows all tools across every workspace while preserving your custom starred pins.",
    focusPinnedByDefault: false,
    pinnedToolIds: [],
  },
];

export function loadWorkspacePresetId(): WorkspacePresetId {
  if (typeof window === "undefined") return "full";
  try {
    const val = window.localStorage.getItem(WORKSPACE_PRESET_KEY);
    if (val === "retail" || val === "wholesale" || val === "creator" || val === "full") {
      return val;
    }
    return "full";
  } catch {
    return "full";
  }
}

export function getWorkspacePresetMeta(id: WorkspacePresetId): WorkspacePresetMeta {
  return WORKSPACE_PRESETS.find((p) => p.id === id) || WORKSPACE_PRESETS[3];
}

export function applyWorkspacePreset(id: WorkspacePresetId): WorkspacePresetMeta {
  const meta = getWorkspacePresetMeta(id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(WORKSPACE_PRESET_KEY, id);
      if (meta.pinnedToolIds.length > 0) {
        window.localStorage.setItem(PINNED_TOOLS_STORAGE_KEY, JSON.stringify(meta.pinnedToolIds));
        window.dispatchEvent(new CustomEvent(PINNED_TOOLS_EVENT, { detail: meta.pinnedToolIds }));
      }
      window.dispatchEvent(new CustomEvent(WORKSPACE_PRESET_EVENT, { detail: id }));
    } catch {
      // ignore storage errors
    }
  }
  return meta;
}
