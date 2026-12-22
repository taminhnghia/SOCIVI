import React, { useEffect, useState } from "react";
import { Check, Palette, RotateCcw, Upload, X } from "lucide-react";
import type { Language } from "../types/app";
import {
  BRAND_ACCENT_META,
  loadWhiteLabelBrandConfig,
  resetWhiteLabelBrandConfig,
  saveWhiteLabelBrandConfig,
  type BrandAccentTheme,
  type WhiteLabelBrandConfig,
} from "../utils/brandConfig";
import { loadBankVietQrConfig, VIETNAM_BANKS } from "../utils/vietQrGenerator";

interface BrandKitModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
  onSaved?: (cfg: WhiteLabelBrandConfig) => void;
}

export function BrandKitModal({ open, lang, onClose, onSaved }: BrandKitModalProps) {
  const [brandName, setBrandName] = useState("");
  const [tagline, setTagline] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [accentTheme, setAccentTheme] = useState<BrandAccentTheme>("blue");
  const [hotline, setHotline] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [address, setAddress] = useState("");
  const [bankBin, setBankBin] = useState("970422");
  const [bankShortName, setBankShortName] = useState("MBBank");
  const [accountNo, setAccountNo] = useState("");
  const [accountName, setAccountName] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!open) return;
    const cfg = loadWhiteLabelBrandConfig();
    const bank = loadBankVietQrConfig();
    setBrandName(cfg.brandName);
    setTagline(cfg.tagline);
    setLogoUrl(cfg.logoUrl);
    setAccentTheme(cfg.accentTheme);
    setHotline(cfg.hotline);
    setWebsiteUrl(cfg.websiteUrl);
    setAddress(cfg.address);
    setBankBin(bank.bankBin);
    setBankShortName(bank.bankShortName);
    setAccountNo(bank.accountNo);
    setAccountName(bank.accountName);
    setSavedNotice(false);
  }, [open]);

  if (!open) return null;

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          setLogoUrl(canvas.toDataURL("image/png"));
        }
      };
      if (typeof reader.result === "string") {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = saveWhiteLabelBrandConfig(
      {
        enabled: true,
        brandName: brandName.trim() || "SocialFlow",
        tagline: tagline.trim(),
        logoUrl,
        accentTheme,
        hotline: hotline.trim(),
        websiteUrl: websiteUrl.trim(),
        address: address.trim(),
      },
      {
        bankBin,
        bankShortName,
        accountNo: accountNo.trim(),
        accountName: accountName.trim().toUpperCase(),
      },
    );
    setSavedNotice(true);
    onSaved?.(updated);
    window.setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 650);
  };

  const handleReset = () => {
    const fresh = resetWhiteLabelBrandConfig();
    setBrandName(fresh.brandName);
    setTagline(fresh.tagline);
    setLogoUrl(fresh.logoUrl);
    setAccentTheme(fresh.accentTheme);
    setHotline(fresh.hotline);
    setWebsiteUrl(fresh.websiteUrl);
    setAddress(fresh.address);
    onSaved?.(fresh);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {lang === "vi" ? "Brand Kit Dùng Chung Toàn App" : "Shared App-Wide Brand Kit"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {lang === "vi"
                  ? "Đổi 1 lần — tự đồng bộ Logo, Hotline, Màu & VietQR sang mọi Studio, Báo cáo & Đơn hàng."
                  : "Edit once — sync Logo, Hotline, Color & VietQR across all Studios & Reports."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Logo + Brand Name */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="w-16 h-16 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
              {logoUrl ? (
                <img src={logoUrl} alt="Brand Logo" className="w-full h-full object-contain p-1" />
              ) : (
                <Palette className="w-6 h-6 text-slate-400" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {lang === "vi" ? "Logo thương hiệu (PNG/JPG nền trong)" : "Brand Logo (PNG/JPG)"}
              </div>
              <label className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>{lang === "vi" ? "Tải ảnh Logo lên" : "Upload Logo"}</span>
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
            </div>
          </div>

          {/* Core Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {lang === "vi" ? "Tên thương hiệu / Shop" : "Brand Name"}
              </label>
              <input
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="VD: ROAR Coffee Roastery"
                className="w-full min-h-[40px] px-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {lang === "vi" ? "Slogan / Mô tả ngắn" : "Tagline"}
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="VD: Cà Phê Rang Mộc 100% — Giao Nhanh 2H"
                className="w-full min-h-[40px] px-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Hotline / Zalo
              </label>
              <input
                type="text"
                value={hotline}
                onChange={(e) => setHotline(e.target.value)}
                placeholder="0908 445 123"
                className="w-full min-h-[40px] px-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Website / Link Bio
              </label>
              <input
                type="text"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://www.roarcoffee.vn"
                className="w-full min-h-[40px] px-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {lang === "vi" ? "Địa chỉ cửa hàng / xưởng" : "Store / Office Address"}
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh"
                className="w-full min-h-[40px] px-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Accent Color Swatches */}
          <div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              {lang === "vi" ? "Màu chủ đạo thương hiệu" : "Brand Accent Color"}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(Object.keys(BRAND_ACCENT_META) as BrandAccentTheme[]).map((key) => {
                const meta = BRAND_ACCENT_META[key];
                const active = accentTheme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAccentTheme(key)}
                    className={`min-h-[40px] px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors ${
                      active
                        ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200"
                        : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-black/10"
                      style={{ backgroundColor: meta.hex }}
                    />
                    <span className="truncate">{meta.labelVi}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Shared VietQR Bank Account */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {lang === "vi"
                ? "Tài khoản VietQR mặc định (Tự điền vào Đơn, Công nợ, Bảng giá & Hợp đồng)"
                : "Default VietQR Bank Account"}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {lang === "vi" ? "Ngân hàng" : "Bank"}
                </label>
                <select
                  value={bankBin}
                  onChange={(e) => {
                    const bin = e.target.value;
                    setBankBin(bin);
                    const found = VIETNAM_BANKS.find((b) => b.bin === bin);
                    if (found) setBankShortName(found.shortName);
                  }}
                  className="w-full min-h-[40px] px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {VIETNAM_BANKS.map((b) => (
                    <option key={b.bin} value={b.bin}>
                      {b.shortName} — {b.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {lang === "vi" ? "Số tài khoản" : "Account No."}
                </label>
                <input
                  type="text"
                  value={accountNo}
                  onChange={(e) => setAccountNo(e.target.value)}
                  placeholder="0908445123"
                  className="w-full min-h-[40px] px-2.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {lang === "vi" ? "Chủ tài khoản (không dấu)" : "Account Name"}
                </label>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value.toUpperCase())}
                  placeholder="NGUYEN VAN A"
                  className="w-full min-h-[40px] px-2.5 text-xs font-mono uppercase rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[40px] px-3.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Về mặc định" : "Reset"}</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
              >
                {lang === "vi" ? "Đóng" : "Cancel"}
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>
                  {savedNotice
                    ? lang === "vi"
                      ? "Đã đồng bộ toàn app!"
                      : "Synced!"
                    : lang === "vi"
                      ? "Lưu & Đồng Bộ Toàn App"
                      : "Save & Sync App-Wide"}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
