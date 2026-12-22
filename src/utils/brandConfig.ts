// White-Label Custom Branding Studio Engine (Pro & Agency)
// Persists custom brand identity without touching any legacy storage keys.
// Automatically broadcasts live updates to Self-Order Portal, Mini-Catalog, Thermal Batch Print & Sidebar.

import { STUDIO_ASSETS } from "../data/seedData";
import { loadBankVietQrConfig, saveBankVietQrConfig } from "./vietQrGenerator";

export type BrandAccentTheme = "blue" | "emerald" | "amber" | "slate" | "rose" | "indigo";

export interface WhiteLabelBrandConfig {
  enabled: boolean;
  brandName: string;
  tagline: string;
  logoUrl: string;
  accentTheme: BrandAccentTheme;
  hotline: string;
  zaloUrl: string;
  websiteUrl: string;
  address: string;
  invoiceFooterNote: string;
  hidePoweredBySocialFlow: boolean;
  activeIndustryId: string;
  updatedAt: string;
}

export const BRAND_WHITELABEL_STORAGE_KEY = "socialflow_brand_whitelabel_v1";
export const BRAND_UPDATED_EVENT = "socialflow_brand_updated";

export const BRAND_ACCENT_META: Record<
  BrandAccentTheme,
  { labelVi: string; hex: string; btnClass: string; badgeClass: string }
> = {
  blue: {
    labelVi: "Xanh Hoàng Gia",
    hex: "#2563EB",
    btnClass: "bg-blue-600 hover:bg-blue-700 text-white",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
  },
  emerald: {
    labelVi: "Xanh Ngọc Lục",
    hex: "#059669",
    btnClass: "bg-emerald-600 hover:bg-emerald-700 text-white",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  amber: {
    labelVi: "Nâu Espresso / Hổ Phách",
    hex: "#D97706",
    btnClass: "bg-amber-600 hover:bg-amber-700 text-white",
    badgeClass: "bg-amber-50 text-amber-900 border-amber-200",
  },
  slate: {
    labelVi: "Đen Tối Giản (Noir)",
    hex: "#0F172A",
    btnClass: "bg-slate-900 hover:bg-slate-800 text-white",
    badgeClass: "bg-slate-100 text-slate-900 border-slate-300",
  },
  rose: {
    labelVi: "Đỏ Hồng Thời Trang",
    hex: "#E11D48",
    btnClass: "bg-rose-600 hover:bg-rose-700 text-white",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
  },
  indigo: {
    labelVi: "Tím Chàm Công Nghệ",
    hex: "#4F46E5",
    btnClass: "bg-indigo-600 hover:bg-indigo-700 text-white",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
  },
};

export const DEFAULT_BRAND_CONFIG: WhiteLabelBrandConfig = {
  enabled: false,
  brandName: "SocialFlow",
  tagline: "Tự Động Hóa Đa Kênh & CRM Chốt Đơn",
  logoUrl: STUDIO_ASSETS.logo,
  accentTheme: "blue",
  hotline: "0908 445 123",
  zaloUrl: "https://zalo.me/0908445123",
  websiteUrl: "https://www.roarcoffee.vn",
  address: "TP. Hồ Chí Minh, Việt Nam",
  invoiceFooterNote: "Cảm ơn quý khách đã tin tưởng! Quét mã QR trên phiếu để tra cứu đơn & đặt lại nhanh.",
  hidePoweredBySocialFlow: false,
  activeIndustryId: "coffee_fb",
  updatedAt: "",
};

export function loadWhiteLabelBrandConfig(): WhiteLabelBrandConfig {
  try {
    const raw = window.localStorage.getItem(BRAND_WHITELABEL_STORAGE_KEY);
    if (!raw) return DEFAULT_BRAND_CONFIG;
    const parsed = JSON.parse(raw) as Partial<WhiteLabelBrandConfig>;
    return {
      ...DEFAULT_BRAND_CONFIG,
      ...parsed,
      brandName: parsed.brandName?.trim() || DEFAULT_BRAND_CONFIG.brandName,
      logoUrl: parsed.logoUrl?.trim() || DEFAULT_BRAND_CONFIG.logoUrl,
    };
  } catch {
    return DEFAULT_BRAND_CONFIG;
  }
}

export function saveWhiteLabelBrandConfig(
  next: Partial<WhiteLabelBrandConfig>,
  bankPatch?: { bankBin?: string; bankShortName?: string; accountNo?: string; accountName?: string },
): WhiteLabelBrandConfig {
  const merged: WhiteLabelBrandConfig = {
    ...loadWhiteLabelBrandConfig(),
    ...next,
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(BRAND_WHITELABEL_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore quota errors
  }

  if (bankPatch && (bankPatch.accountNo || bankPatch.bankBin || bankPatch.accountName)) {
    const currentBank = loadBankVietQrConfig();
    saveBankVietQrConfig({
      ...currentBank,
      ...(bankPatch.bankBin ? { bankBin: bankPatch.bankBin } : {}),
      ...(bankPatch.bankShortName ? { bankShortName: bankPatch.bankShortName } : {}),
      ...(bankPatch.accountNo ? { accountNo: bankPatch.accountNo.trim() } : {}),
      ...(bankPatch.accountName ? { accountName: bankPatch.accountName.trim().toUpperCase() } : {}),
    });
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(BRAND_UPDATED_EVENT, { detail: merged }));
  }
  return merged;
}

export function resetWhiteLabelBrandConfig(): WhiteLabelBrandConfig {
  const fresh = { ...DEFAULT_BRAND_CONFIG, updatedAt: new Date().toISOString() };
  try {
    window.localStorage.setItem(BRAND_WHITELABEL_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // ignore
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(BRAND_UPDATED_EVENT, { detail: fresh }));
  }
  return fresh;
}
