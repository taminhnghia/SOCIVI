import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Phone,
  QrCode,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
} from "lucide-react";
import type { Language } from "../types/app";
import { loadWhiteLabelBrandConfig } from "../utils/brandConfig";
import {
  loadBioMiniShopConfig,
  sanitizeExternalUrl,
  saveBioMiniShopConfig,
  type BioMiniShopConfig,
} from "../utils/mediaVaultAndPolicy";
import { formatVnd, type CatalogProduct } from "../utils/productCatalog";
import { renderVietQrDataUrl } from "../utils/vietQrGenerator";

interface LinkBioMiniShopTabProps {
  lang: Language;
  catalog: CatalogProduct[];
  onOpenSelfOrderPortal?: (params?: { sku?: string }) => void;
  onFeedback?: (msg: string) => void;
}

const THEME_CLASSES: Record<
  BioMiniShopConfig["themeStyle"],
  { label: string; bg: string; card: string; accent: string }
> = {
  "clean-blue": {
    label: "Xanh Hiện Đại",
    bg: "bg-gradient-to-b from-blue-600 via-blue-700 to-slate-900",
    card: "bg-white/95 text-slate-900",
    accent: "bg-blue-600 hover:bg-blue-700 text-white",
  },
  midnight: {
    label: "Đen Studio",
    bg: "bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950",
    card: "bg-slate-900/95 border border-slate-800 text-white",
    accent: "bg-sky-500 hover:bg-sky-400 text-slate-950",
  },
  espresso: {
    label: "Nâu Cà Phê",
    bg: "bg-gradient-to-b from-stone-900 via-amber-950 to-stone-950",
    card: "bg-stone-50 text-stone-900",
    accent: "bg-amber-600 hover:bg-amber-700 text-white",
  },
  emerald: {
    label: "Xanh Organic",
    bg: "bg-gradient-to-b from-emerald-700 via-emerald-800 to-slate-900",
    card: "bg-white/95 text-slate-900",
    accent: "bg-emerald-600 hover:bg-emerald-700 text-white",
  },
};

export function LinkBioMiniShopTab({
  lang,
  catalog,
  onOpenSelfOrderPortal,
  onFeedback,
}: LinkBioMiniShopTabProps) {
  const brand = loadWhiteLabelBrandConfig();
  const [cfg, setCfg] = useState<BioMiniShopConfig>(() => {
    const loaded = loadBioMiniShopConfig();
    if (brand.enabled && loaded.shopName === "SocialFlow Official Store") {
      return { ...loaded, shopName: brand.brandName, avatarUrl: brand.logoUrl || loaded.avatarUrl };
    }
    return loaded;
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [qrProduct, setQrProduct] = useState<CatalogProduct | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const shareBioUrl = useMemo(() => {
    if (typeof window === "undefined") return "https://socialflow-v1-1.vercel.app/?portal=order&utm_source=bio_minishop";
    return `${window.location.origin}/?portal=order&utm_source=bio_minishop`;
  }, []);

  const displayedProducts = useMemo(() => {
    if (cfg.featuredSkus.length > 0) {
      const picked = catalog.filter((p) => cfg.featuredSkus.includes(p.sku));
      if (picked.length > 0) return picked;
    }
    return catalog.slice(0, 6);
  }, [catalog, cfg.featuredSkus]);

  useEffect(() => {
    if (!qrProduct) {
      setQrDataUrl(null);
      return;
    }
    let active = true;
    void renderVietQrDataUrl({
      amountVnd: qrProduct.retailPriceVnd,
      description: `BIO ${qrProduct.sku}`,
      width: 240,
    }).then((res) => {
      if (active) setQrDataUrl(res.dataUrl);
    });
    return () => {
      active = false;
    };
  }, [qrProduct]);

  const updateCfg = (patch: Partial<BioMiniShopConfig>) => {
    setCfg((prev) => {
      const next = { ...prev, ...patch };
      saveBioMiniShopConfig(next);
      return next;
    });
  };

  const toggleFeaturedSku = (sku: string) => {
    const exists = cfg.featuredSkus.includes(sku);
    const nextSkus = exists
      ? cfg.featuredSkus.filter((s) => s !== sku)
      : [...cfg.featuredSkus, sku].slice(0, 8);
    updateCfg({ featuredSkus: nextSkus });
  };

  const copyValue = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    onFeedback?.(lang === "vi" ? "Đã sao chép liên kết Link Bio Mini-Shop!" : "Copied Bio Mini-Shop URL!");
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const theme = THEME_CLASSES[cfg.themeStyle] || THEME_CLASSES["clean-blue"];
  const isDarkCard = cfg.themeStyle === "midnight";

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left: Mini-Shop Customizer (7 cols) */}
      <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-blue-600" />
              <span>{lang === "vi" ? "Link Bio Mini-Shop Di Động" : "Mobile Link-in-Bio Mini-Shop"}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Gom sản phẩm, mã giảm giá, nút Zalo/Messenger & VietQR vào 1 đường link gọn đẹp gắn Bio TikTok/Facebook.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => copyValue("bio-link", shareBioUrl)}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
            >
              {copiedKey === "bio-link" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === "bio-link" ? "Đã chép Link" : "Sao chép Link Bio"}</span>
            </button>
            {onOpenSelfOrderPortal && (
              <button
                type="button"
                onClick={() => onOpenSelfOrderPortal()}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Mở toàn màn hình</span>
              </button>
            )}
          </div>
        </div>

        {/* Brand Identity & Theme */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tên Shop hiển thị trên Bio
            </label>
            <input
              type="text"
              value={cfg.shopName}
              onChange={(e) => updateCfg({ shopName: e.target.value })}
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Giao diện màu sắc Mini-Shop
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(THEME_CLASSES) as BioMiniShopConfig["themeStyle"][]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => updateCfg({ themeStyle: k })}
                  className={`min-h-[36px] px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                    cfg.themeStyle === k
                      ? "bg-blue-50 border-blue-400 text-blue-700"
                      : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {THEME_CLASSES[k].label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Câu giới thiệu ngắn (Tagline)
          </label>
          <input
            type="text"
            value={cfg.tagline}
            onChange={(e) => updateCfg({ tagline: e.target.value })}
            className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>

        {/* Contact Channels */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Link Zalo OA / Cá nhân
            </label>
            <input
              type="text"
              value={cfg.zaloUrl}
              onChange={(e) => updateCfg({ zaloUrl: e.target.value })}
              placeholder="https://zalo.me/..."
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Link Messenger Fanpage
            </label>
            <input
              type="text"
              value={cfg.messengerUrl}
              onChange={(e) => updateCfg({ messengerUrl: e.target.value })}
              placeholder="https://m.me/..."
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Hotline đặt nhanh
            </label>
            <input
              type="text"
              value={cfg.hotline}
              onChange={(e) => updateCfg({ hotline: e.target.value })}
              placeholder="0909 123 456"
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
        </div>

        {/* Highlight Voucher */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
          <div>
            <label className="block text-xs font-semibold text-amber-900 dark:text-amber-200 mb-1">
              Mã Voucher ghim đầu trang
            </label>
            <input
              type="text"
              value={cfg.highlightVoucherCode}
              onChange={(e) => updateCfg({ highlightVoucherCode: e.target.value.toUpperCase() })}
              className="w-full min-h-[38px] px-2.5 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-amber-900 dark:text-amber-200 mb-1">
              Mô tả ưu đãi cho khách Bio
            </label>
            <input
              type="text"
              value={cfg.highlightVoucherNote}
              onChange={(e) => updateCfg({ highlightVoucherNote: e.target.value })}
              className="w-full min-h-[38px] px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg"
            />
          </div>
        </div>

        {/* Product Selection from Catalog */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              Chọn sản phẩm hiển thị từ Kho giá ({displayedProducts.length} SKU đang hiện)
            </span>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.showVietQrCheckout}
                onChange={(e) => updateCfg({ showVietQrCheckout: e.target.checked })}
                className="rounded text-blue-600"
              />
              <span>Hiện nút VietQR chuyển khoản nhanh</span>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
            {catalog.map((p) => {
              const checked =
                cfg.featuredSkus.length === 0
                  ? displayedProducts.some((d) => d.sku === p.sku)
                  : cfg.featuredSkus.includes(p.sku);
              return (
                <button
                  key={p.sku}
                  type="button"
                  onClick={() => toggleFeaturedSku(p.sku)}
                  className={`min-h-[44px] p-2.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                    checked
                      ? "bg-blue-50/70 dark:bg-blue-950/30 border-blue-300 dark:border-blue-700"
                      : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {p.name}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500">
                      {p.sku} · {formatVnd(p.retailPriceVnd)}
                    </div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                      checked ? "bg-blue-600 text-white" : "border border-slate-300"
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Live Mobile Mini-Shop Interactive Preview (5 cols) */}
      <div className="xl:col-span-5 flex justify-center">
        <div className={`w-full max-w-[380px] rounded-[28px] p-4 shadow-xl border border-slate-800/40 ${theme.bg} text-white space-y-3.5`}>
          {/* Profile Header */}
          <div className="text-center space-y-1.5 pt-1">
            <img
              src={cfg.avatarUrl}
              alt={cfg.shopName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-2xl object-cover mx-auto ring-2 ring-white/40 shadow-md"
            />
            <h3 className="text-base font-bold tracking-tight text-white">{cfg.shopName}</h3>
            <p className="text-[11px] text-white/80 leading-relaxed px-2">{cfg.tagline}</p>
          </div>

          {/* 3 Direct Chat / Call Quick Actions */}
          <div className="grid grid-cols-3 gap-2">
            <a
              href={sanitizeExternalUrl(cfg.zaloUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-xs flex items-center justify-center gap-1.5 text-xs font-semibold text-white transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Zalo</span>
            </a>
            <a
              href={sanitizeExternalUrl(cfg.messengerUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-xs flex items-center justify-center gap-1.5 text-xs font-semibold text-white transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Inbox</span>
            </a>
            <a
              href={`tel:${cfg.hotline.replace(/[^\d+]/g, "")}`}
              className="min-h-[40px] rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-xs flex items-center justify-center gap-1.5 text-xs font-semibold text-white transition-colors"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Gọi ngay</span>
            </a>
          </div>

          {/* Voucher Highlight Card */}
          {cfg.highlightVoucherCode.trim() && (
            <button
              type="button"
              onClick={() => copyValue("voucher", cfg.highlightVoucherCode)}
              className="w-full p-3 rounded-2xl bg-amber-400 text-slate-950 text-left flex items-center justify-between gap-2 shadow-sm active:scale-[0.99]"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                  <Tag className="w-3 h-3" />
                  <span>Mã ưu đãi Bio · Chạm để chép</span>
                </div>
                <div className="text-sm font-black font-mono tracking-wide mt-0.5">
                  {cfg.highlightVoucherCode}
                </div>
                <div className="text-[11px] leading-snug opacity-90 truncate">
                  {cfg.highlightVoucherNote}
                </div>
              </div>
              <span className="px-2.5 py-1.5 rounded-lg bg-slate-950 text-white text-[11px] font-bold shrink-0">
                {copiedKey === "voucher" ? "Đã chép" : "Lấy mã"}
              </span>
            </button>
          )}

          {/* Mini-Shop Product Cards */}
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
            {displayedProducts.map((item) => (
              <div
                key={item.sku}
                className={`p-3 rounded-2xl flex items-center justify-between gap-2.5 shadow-xs ${theme.card}`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold leading-snug line-clamp-1">{item.name}</div>
                  <div className={`text-[11px] mt-0.5 ${isDarkCard ? "text-slate-400" : "text-slate-500"}`}>
                    {item.unit} ·{" "}
                    <strong className={`font-mono tabular-nums ${isDarkCard ? "text-sky-400" : "text-blue-700"}`}>
                      {formatVnd(item.retailPriceVnd)}
                    </strong>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {cfg.showVietQrCheckout && (
                    <button
                      type="button"
                      onClick={() => setQrProduct(qrProduct?.sku === item.sku ? null : item)}
                      title="Quét VietQR chuyển khoản nhanh"
                      className={`min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center border ${
                        isDarkCard
                          ? "border-slate-700 text-slate-200 hover:bg-slate-800"
                          : "border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <QrCode className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenSelfOrderPortal?.({ sku: item.sku })}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap ${theme.accent}`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Đặt</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Instant VietQR Quick-Pay Drawer inside Mini-Shop */}
          {qrProduct && qrDataUrl && (
            <div className="p-3 rounded-2xl bg-white text-slate-900 space-y-2 text-center shadow-lg">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold truncate">VietQR: {qrProduct.name}</span>
                <button
                  type="button"
                  onClick={() => setQrProduct(null)}
                  className="text-slate-500 hover:text-slate-900 font-semibold"
                >
                  Đóng
                </button>
              </div>
              <img src={qrDataUrl} alt="VietQR" className="w-40 h-40 mx-auto rounded-lg" />
              <div className="text-xs font-mono font-bold text-blue-700">
                {formatVnd(qrProduct.retailPriceVnd)} · ND: BIO {qrProduct.sku}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
