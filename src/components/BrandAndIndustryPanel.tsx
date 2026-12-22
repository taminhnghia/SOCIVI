import React, { useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Layers,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
} from "lucide-react";
import type { Language } from "../types/app";
import {
  BRAND_ACCENT_META,
  loadWhiteLabelBrandConfig,
  resetWhiteLabelBrandConfig,
  saveWhiteLabelBrandConfig,
  type BrandAccentTheme,
  type WhiteLabelBrandConfig,
} from "../utils/brandConfig";
import {
  applyIndustryPresetPack,
  INDUSTRY_PRESET_PACKS,
} from "../utils/industryPresets";
import { loadBankVietQrConfig, VIETNAM_BANKS } from "../utils/vietQrGenerator";

interface BrandAndIndustryPanelProps {
  lang: Language;
  onNotify?: (msg: string) => void;
}

export function BrandAndIndustryPanel({ lang, onNotify }: BrandAndIndustryPanelProps) {
  const isVi = lang === "vi";
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [brand, setBrand] = useState<WhiteLabelBrandConfig>(() => loadWhiteLabelBrandConfig());
  const initialBank = loadBankVietQrConfig();
  const [bankBin, setBankBin] = useState(initialBank.bankBin);
  const [bankAccountNo, setBankAccountNo] = useState(initialBank.accountNo);
  const [bankAccountName, setBankAccountName] = useState(initialBank.accountName);

  // Industry Preset Options
  const [selectedIndustryId, setSelectedIndustryId] = useState<string>(
    brand.activeIndustryId || "coffee_fb",
  );
  const [replaceCatalog, setReplaceCatalog] = useState(true);
  const [mergeMacros, setMergeMacros] = useState(true);
  const [addSampleVoucher, setAddSampleVoucher] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setStatusMsg(msg);
    onNotify?.(msg);
    window.setTimeout(() => setStatusMsg(null), 3500);
  };

  const handleSaveBrand = (e: React.FormEvent) => {
    e.preventDefault();
    const matchedBank = VIETNAM_BANKS.find((b) => b.bin === bankBin);
    const saved = saveWhiteLabelBrandConfig(brand, {
      bankBin,
      bankShortName: matchedBank?.shortName || initialBank.bankShortName,
      accountNo: bankAccountNo,
      accountName: bankAccountName,
    });
    setBrand(saved);
    showNotice(
      isVi
        ? `Đã lưu cấu hình White-Label "${saved.brandName}" & đồng bộ sang Cổng đặt hàng, Phiếu in K80/A6 và VietQR!`
        : `Saved White-Label branding for "${saved.brandName}"!`,
    );
  };

  const handleUploadLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 300_000) {
      showNotice(
        isVi
          ? "Vui lòng chọn ảnh Logo nhỏ hơn 300KB (PNG/JPG/SVG) để đồng bộ mượt."
          : "Please choose a logo under 300KB.",
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setBrand((prev) => ({ ...prev, logoUrl: reader.result as string, enabled: true }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyIndustryPreset = () => {
    const result = applyIndustryPresetPack(selectedIndustryId, {
      replaceCatalog,
      mergeMacros,
      addSampleVoucher,
    });
    setBrand((prev) => ({ ...prev, activeIndustryId: result.preset.id }));
    showNotice(
      isVi
        ? `Đã nạp Preset "${result.preset.nameVi}": ${
            replaceCatalog ? `${result.catalogCount} sản phẩm mẫu · ` : ""
          }+${result.macrosAdded} mẫu /Macros xử lý từ chối${
            addSampleVoucher ? ` · Mã ${result.preset.samplePromoCode}` : ""
          }!`
        : `Applied "${result.preset.nameEn}" preset pack!`,
    );
  };

  const activePreset =
    INDUSTRY_PRESET_PACKS.find((p) => p.id === selectedIndustryId) ?? INDUSTRY_PRESET_PACKS[0];

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="px-4 py-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* 1. 1-CLICK MULTI-INDUSTRY PRESET PACKS */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-600" />
              <span>
                {isVi
                  ? "Preset Ngành Hàng 1-Chạm (Đa ngành cho khách SaaS)"
                  : "1-Click Multi-Industry Preset Packs"}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isVi
                ? "Chọn đúng lĩnh vực kinh doanh để tự nạp sẵn kho sản phẩm mẫu, bộ /Macros xử lý từ chối và mã khuyến mãi khởi đầu."
                : "Choose your business industry to preload sample SKUs, objection-handling /Macros, and starter promo codes."}
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">
            {isVi ? "6 ngành sẵn có" : "6 presets ready"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {INDUSTRY_PRESET_PACKS.map((pack) => {
            const selected = pack.id === selectedIndustryId;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => setSelectedIndustryId(pack.id)}
                className={`text-left p-4 rounded-xl border transition-colors space-y-1.5 ${
                  selected
                    ? "border-blue-500 bg-blue-50/60"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    {isVi ? pack.nameVi : pack.nameEn}
                  </span>
                  {selected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isVi ? pack.taglineVi : pack.taglineEn}
                </p>
                <div className="pt-1 text-[11px] font-mono text-slate-500">
                  {pack.catalog.length} SKU · {pack.macros.length} /Macros · Mã {pack.samplePromoCode}
                </div>
              </button>
            );
          })}
        </div>

        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-800">
              {isVi
                ? `Tùy chọn khi nạp ngành "${activePreset.nameVi}":`
                : `Options for "${activePreset.nameEn}":`}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={replaceCatalog}
                  onChange={(e) => setReplaceCatalog(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>{isVi ? `Nạp ${activePreset.catalog.length} sản phẩm mẫu` : "Load sample SKUs"}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mergeMacros}
                  onChange={(e) => setMergeMacros(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>{isVi ? `Thêm ${activePreset.macros.length} mẫu /Macros xử lý từ chối` : "Add objection /Macros"}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addSampleVoucher}
                  onChange={(e) => setAddSampleVoucher(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>{isVi ? `Tạo mã ${activePreset.samplePromoCode}` : `Add ${activePreset.samplePromoCode}`}</span>
              </label>
            </div>
          </div>

          <button
            type="button"
            onClick={handleApplyIndustryPreset}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isVi ? "Áp dụng ngành hàng này ngay" : "Apply Industry Pack"}</span>
          </button>
        </div>
      </section>

      {/* 2. WHITE-LABEL CUSTOM BRAND STUDIO */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Palette className="w-4 h-4 text-indigo-600" />
              <span>
                {isVi
                  ? "White-Label Thương Hiệu Riêng (Gói Pro & Agency)"
                  : "White-Label Custom Branding Studio (Pro & Agency)"}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isVi
                ? "Tự đổi Tên thương hiệu, Logo, Màu chủ đạo, Hotline, Tài khoản VietQR & Chân trang in — đồng bộ ngay lên Menu, Cổng Tự Đặt (?order=1) và Phiếu in nhiệt K80/A6."
                : "Customize Brand Name, Logo, Accent Theme, Hotline, VietQR account & Invoice Footer across the entire workspace and public portals."}
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={brand.enabled}
              onChange={(e) => setBrand((prev) => ({ ...prev, enabled: e.target.checked }))}
              className="w-4 h-4 rounded border-slate-300"
            />
            <span>{isVi ? "Bật thương hiệu riêng" : "Enable White-Label"}</span>
          </label>
        </div>

        <form onSubmit={handleSaveBrand} className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-5">
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isVi ? "Tên thương hiệu hiển thị" : "Brand Display Name"}
                </label>
                <input
                  type="text"
                  value={brand.brandName}
                  onChange={(e) =>
                    setBrand((prev) => ({ ...prev, brandName: e.target.value, enabled: true }))
                  }
                  placeholder="VD: ROAR COFFEE® hoặc An Nhiên Spa"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isVi ? "Khẩu hiệu (Tagline)" : "Tagline"}
                </label>
                <input
                  type="text"
                  value={brand.tagline}
                  onChange={(e) => setBrand((prev) => ({ ...prev, tagline: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isVi ? "Hotline / SĐT Zalo" : "Hotline / Zalo"}
                </label>
                <input
                  type="text"
                  value={brand.hotline}
                  onChange={(e) => setBrand((prev) => ({ ...prev, hotline: e.target.value }))}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isVi ? "Địa chỉ cửa hàng / xưởng" : "Address"}
                </label>
                <input
                  type="text"
                  value={brand.address}
                  onChange={(e) => setBrand((prev) => ({ ...prev, address: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            {/* Logo URL or Upload */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isVi ? "Logo thương hiệu (Dán link ảnh hoặc Tải ảnh <300KB)" : "Brand Logo"}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={brand.logoUrl}
                  onChange={(e) =>
                    setBrand((prev) => ({ ...prev, logoUrl: e.target.value, enabled: true }))
                  }
                  className="flex-1 px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadLogoFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isVi ? "Tải Logo" : "Upload"}</span>
                </button>
              </div>
            </div>

            {/* VietQR Bank Sync */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isVi ? "Ngân hàng VietQR" : "VietQR Bank"}
                </label>
                <select
                  value={bankBin}
                  onChange={(e) => setBankBin(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  {VIETNAM_BANKS.map((b) => (
                    <option key={b.bin} value={b.bin}>
                      {b.shortName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isVi ? "Số tài khoản" : "Account No"}
                </label>
                <input
                  type="text"
                  value={bankAccountNo}
                  onChange={(e) => setBankAccountNo(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isVi ? "Chủ tài khoản" : "Account Holder"}
                </label>
                <input
                  type="text"
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  className="w-full px-3 py-2 text-xs uppercase border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isVi ? "Lời nhắn cuối Phiếu giao hàng K80 / A6 & Hóa đơn" : "Invoice Footer Note"}
              </label>
              <input
                type="text"
                value={brand.invoiceFooterNote}
                onChange={(e) =>
                  setBrand((prev) => ({ ...prev, invoiceFooterNote: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={brand.hidePoweredBySocialFlow}
                onChange={(e) =>
                  setBrand((prev) => ({ ...prev, hidePoweredBySocialFlow: e.target.checked }))
                }
                className="rounded border-slate-300"
              />
              <span>
                {isVi
                  ? "Ẩn dòng 'In bởi SocialFlow' trên phiếu giao hàng & cổng khách (White-Label hoàn toàn)"
                  : "Hide 'Powered by SocialFlow' footer on printed labels & customer portals"}
              </span>
            </label>
          </div>

          {/* Right: Accent Palette & Live Preview Card */}
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-slate-600">
                {isVi ? "Màu nhận diện chủ đạo" : "Brand Accent Color"}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(BRAND_ACCENT_META) as BrandAccentTheme[]).map((themeKey) => {
                  const meta = BRAND_ACCENT_META[themeKey];
                  const active = brand.accentTheme === themeKey;
                  return (
                    <button
                      key={themeKey}
                      type="button"
                      onClick={() =>
                        setBrand((prev) => ({ ...prev, accentTheme: themeKey, enabled: true }))
                      }
                      className={`px-3 py-2 rounded-lg border text-left text-xs font-medium flex items-center gap-2 ${
                        active
                          ? "border-slate-900 bg-slate-50 font-semibold"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0"
                        style={{ backgroundColor: meta.hex }}
                      />
                      <span className="truncate">{meta.labelVi}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Brand Preview */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {isVi ? "Xem trước hiển thị thương hiệu" : "Live Brand Preview"}
              </div>
              <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <img
                    src={brand.logoUrl}
                    alt={brand.brandName}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {brand.brandName}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{brand.tagline}</div>
                  </div>
                </div>
                <div className="text-[11px] text-slate-600">
                  Hotline: <span className="font-mono font-semibold">{brand.hotline}</span> ·{" "}
                  {brand.address}
                </div>
                <div
                  className="px-3 py-2 rounded-lg text-xs font-semibold text-white text-center"
                  style={{ backgroundColor: BRAND_ACCENT_META[brand.accentTheme].hex }}
                >
                  {isVi ? "Nút Đặt Hàng Trên Cổng Khách (?order=1)" : "Sample Portal Action Button"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>{isVi ? "Lưu Thương Hiệu Riêng" : "Save White-Label"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setBrand(resetWhiteLabelBrandConfig());
                  showNotice(isVi ? "Đã khôi phục thương hiệu mặc định." : "Reset to default brand.");
                }}
                title={isVi ? "Khôi phục mặc định" : "Reset"}
                className="p-2.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
