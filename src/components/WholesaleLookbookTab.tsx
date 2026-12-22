import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Maximize2, Minimize2, Presentation } from "lucide-react";
import type { Language } from "../types/app";
import { loadWhiteLabelBrandConfig } from "../utils/brandConfig";
import { formatVnd, loadProductCatalog, type CatalogProduct } from "../utils/productCatalog";
import { renderVietQrDataUrl } from "../utils/vietQrGenerator";

interface WholesaleLookbookTabProps {
  lang: Language;
}

type LookbookThemeId = "minimal-light" | "luxury-dark" | "warm-cafe" | "corporate-blue";

interface DiscountTier {
  id: string;
  label: string;
  minOrderVnd: number;
  discountPct: number;
  perk: string;
}

const LOOKBOOK_THEMES: Record<
  LookbookThemeId,
  { nameVi: string; bg1: string; bg2: string; accent: string; text: string; muted: string; cardBg: string }
> = {
  "minimal-light": {
    nameVi: "Sáng Tối Giản",
    bg1: "#F8FAFC",
    bg2: "#E2E8F0",
    accent: "#0F172A",
    text: "#0F172A",
    muted: "#475569",
    cardBg: "#FFFFFF",
  },
  "luxury-dark": {
    nameVi: "Đen Sang Trọng",
    bg1: "#090D16",
    bg2: "#1E293B",
    accent: "#F59E0B",
    text: "#F8FAFC",
    muted: "#94A3B8",
    cardBg: "#131C2E",
  },
  "warm-cafe": {
    nameVi: "Ấm Áp F&B",
    bg1: "#FFFBEB",
    bg2: "#FDE68A",
    accent: "#B45309",
    text: "#1C1917",
    muted: "#57534E",
    cardBg: "#FFFFFF",
  },
  "corporate-blue": {
    nameVi: "Xanh Doanh Nghiệp",
    bg1: "#EFF6FF",
    bg2: "#DBEAFE",
    accent: "#1D4ED8",
    text: "#0F172A",
    muted: "#475569",
    cardBg: "#FFFFFF",
  },
};

const DEFAULT_TIERS: DiscountTier[] = [
  { id: "t1", label: "Đại lý Khởi điểm", minOrderVnd: 5_000_000, discountPct: 12, perk: "Hỗ trợ ảnh & video bán hàng" },
  { id: "t2", label: "Đại lý Cấp 1", minOrderVnd: 15_000_000, discountPct: 20, perk: "Freeship toàn quốc + Banner POSM" },
  { id: "t3", label: "Nhà Phân Phối Tỉnh", minOrderVnd: 40_000_000, discountPct: 28, perk: "Độc quyền khu vực + Công nợ 15 ngày" },
];

interface LookbookSlide {
  id: string;
  kind: "cover" | "product" | "tiers" | "contact";
  title: string;
  product?: CatalogProduct;
}

export function WholesaleLookbookTab({ lang }: WholesaleLookbookTabProps) {
  const brand = loadWhiteLabelBrandConfig();
  const catalog = useMemo(() => loadProductCatalog(), []);

  const [themeId, setThemeId] = useState<LookbookThemeId>("luxury-dark");
  const [deckTitle, setDeckTitle] = useState<string>(
    `Hồ Sơ Chào Hàng Đại Lý 2026 — ${brand.brandName || "SocialFlow"}`,
  );
  const [deckSubtitle, setDeckSubtitle] = useState<string>(
    "Sản phẩm chất lượng cao · Chiết khấu hấp dẫn · Đồng hành truyền thông & Video bán hàng trọn gói",
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    catalog.slice(0, 6).map((p) => p.id),
  );
  const [tiers, setTiers] = useState<DiscountTier[]>(DEFAULT_TIERS);
  const [activeSlideIdx, setActiveSlideIdx] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [exportingAll, setExportingAll] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const qrDataUrlRef = useRef<string | null>(null);

  const selectedProducts = useMemo<CatalogProduct[]>(() => {
    const picked = catalog.filter((p) => selectedIds.includes(p.id));
    if (picked.length > 0) return picked;
    return [
      {
        id: "sample-1",
        sku: "SF-01",
        name: "Sản Phẩm Chủ Lực Cao Cấp",
        category: "B2B HORECA / Sỉ",
        unit: "Hộp 500g",
        retailPriceVnd: 260000,
        wholesalePriceVnd: 175000,
        inStock: true,
        stockQty: 120,
        keywords: ["chủ lực", "sỉ"],
        productUrl: "https://socialflow.vn",
        shortNote: "Đóng gói sang trọng, tỷ lệ khách mua lại trên 65%",
      },
    ];
  }, [catalog, selectedIds]);

  const slides = useMemo<LookbookSlide[]>(() => {
    const list: LookbookSlide[] = [{ id: "cover", kind: "cover", title: "Trang Bìa" }];
    selectedProducts.forEach((p, idx) => {
      list.push({ id: `prod-${p.id}`, kind: "product", title: `SP ${idx + 1}: ${p.name}`, product: p });
    });
    list.push({ id: "tiers", kind: "tiers", title: "Chính Sách Chiết Khấu" });
    list.push({ id: "contact", kind: "contact", title: "Liên Hệ & Đặt Mẫu" });
    return list;
  }, [selectedProducts]);

  const safeIdx = Math.min(activeSlideIdx, Math.max(0, slides.length - 1));
  const currentSlide = slides[safeIdx];

  useEffect(() => {
    let active = true;
    void renderVietQrDataUrl({
      amountVnd: 0,
      description: `DAT MAU DAI LY ${brand.brandName || "SHOP"}`,
      width: 260,
    }).then((res) => {
      if (active && res?.dataUrl) {
        qrDataUrlRef.current = res.dataUrl;
      }
    });
    return () => {
      active = false;
    };
  }, [brand.brandName]);

  const renderSlideToCanvas = useCallback(
    async (canvas: HTMLCanvasElement, slide: LookbookSlide, slideIndex: number, totalSlides: number) => {
      const w = 1600;
      const h = 900;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const theme = LOOKBOOK_THEMES[themeId];
      const brandTitle = brand.brandName || "SocialFlow Official";
      const hotline = brand.hotline || "0909 000 888";
      const website = brand.websiteUrl || "https://socialflow.vn";
      const address = brand.address || "TP. Hồ Chí Minh, Việt Nam";

      // Background gradient
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, theme.bg1);
      grad.addColorStop(1, theme.bg2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle top accent bar
      ctx.fillStyle = theme.accent;
      ctx.fillRect(0, 0, w, 12);

      // Footer meta
      ctx.fillStyle = theme.muted;
      ctx.font = "600 22px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`${brandTitle} · Hotline: ${hotline}`, 80, h - 42);
      ctx.textAlign = "right";
      ctx.font = "600 22px 'JetBrains Mono', monospace";
      ctx.fillText(`${String(slideIndex + 1).padStart(2, "0")} / ${String(totalSlides).padStart(2, "0")}`, w - 80, h - 42);

      const drawWrapped = (text: string, x: number, startY: number, maxW: number, lineH: number, maxLines = 4) => {
        const words = text.split(/\s+/);
        let line = "";
        let y = startY;
        let count = 0;
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > maxW && line) {
            ctx.fillText(line, x, y);
            count += 1;
            if (count >= maxLines) return y + lineH;
            line = word;
            y += lineH;
          } else {
            line = test;
          }
        }
        if (line) {
          ctx.fillText(line, x, y);
          y += lineH;
        }
        return y;
      };

      if (slide.kind === "cover") {
        ctx.textAlign = "left";
        ctx.fillStyle = theme.accent;
        ctx.font = "700 26px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("CATALOGUE & CHÍNH SÁCH ĐẠI LÝ CHÍNH THỨC", 96, 200);

        ctx.fillStyle = theme.text;
        ctx.font = "800 68px 'Plus Jakarta Sans', sans-serif";
        const afterTitle = drawWrapped(deckTitle, 96, 290, 1280, 86, 3);

        ctx.fillStyle = theme.muted;
        ctx.font = "500 32px 'Plus Jakarta Sans', sans-serif";
        drawWrapped(deckSubtitle, 96, afterTitle + 32, 1180, 48, 3);

        // Quick highlight stats bar at bottom
        const stats = [
          { k: "Sản phẩm chủ lực", v: `${selectedProducts.length} mã hàng` },
          { k: "Chiết khấu tối đa", v: `Lên đến ${Math.max(...tiers.map((t) => t.discountPct), 0)}%` },
          { k: "Giao hàng", v: "Toàn quốc 24-48h" },
        ];
        stats.forEach((st, i) => {
          const sx = 96 + i * 470;
          ctx.fillStyle = theme.cardBg;
          ctx.beginPath();
          ctx.roundRect(sx, 630, 430, 146, 20);
          ctx.fill();

          ctx.fillStyle = theme.muted;
          ctx.font = "500 22px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(st.k, sx + 32, 682);

          ctx.fillStyle = theme.accent;
          ctx.font = "800 36px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(st.v, sx + 32, 736);
        });
        return;
      }

      if (slide.kind === "product" && slide.product) {
        const p = slide.product;
        const marginPct =
          p.retailPriceVnd > 0
            ? Math.round(((p.retailPriceVnd - p.wholesalePriceVnd) / p.retailPriceVnd) * 100)
            : 0;

        ctx.textAlign = "left";
        ctx.fillStyle = theme.accent;
        ctx.font = "700 24px 'JetBrains Mono', monospace";
        ctx.fillText(`SKU: ${p.sku || "SP"} · ${p.category || "Sản phẩm chủ lực"}`, 96, 130);

        ctx.fillStyle = theme.text;
        ctx.font = "800 58px 'Plus Jakarta Sans', sans-serif";
        const afterName = drawWrapped(p.name, 96, 210, 960, 72, 2);

        ctx.fillStyle = theme.muted;
        ctx.font = "500 28px 'Plus Jakarta Sans', sans-serif";
        drawWrapped(
          p.shortNote || "Đóng gói chuẩn thương hiệu, nguồn hàng ổn định quanh năm, hỗ trợ trọn bộ tư liệu ảnh & video chạy quảng cáo.",
          96,
          afterName + 26,
          880,
          44,
          4,
        );

        // Pricing comparison panel on right
        const panelX = 1040;
        ctx.fillStyle = theme.cardBg;
        ctx.beginPath();
        ctx.roundRect(panelX, 150, 470, 590, 24);
        ctx.fill();

        ctx.fillStyle = theme.muted;
        ctx.font = "600 22px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("GIÁ BÁN LẺ NIÊM YẾT", panelX + 40, 224);
        ctx.fillStyle = theme.text;
        ctx.font = "800 48px 'JetBrains Mono', monospace";
        ctx.fillText(formatVnd(p.retailPriceVnd), panelX + 40, 286);

        ctx.fillStyle = theme.muted;
        ctx.font = "600 22px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("GIÁ NHẬP SỈ ĐỀ XUẤT", panelX + 40, 386);
        ctx.fillStyle = theme.accent;
        ctx.font = "800 52px 'JetBrains Mono', monospace";
        ctx.fillText(formatVnd(p.wholesalePriceVnd), panelX + 40, 452);

        ctx.fillStyle = theme.muted;
        ctx.font = "600 24px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(`Đơn vị tính: ${p.unit || "Hộp / Gói"}`, panelX + 40, 540);
        ctx.fillText(`Tồn kho sẵn sàng: ${p.stockQty || 100} sp`, panelX + 40, 588);
        ctx.fillStyle = "#10B981";
        ctx.font = "700 28px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(`Biên lợi nhuận đại lý: ~${marginPct}%`, panelX + 40, 668);
        return;
      }

      if (slide.kind === "tiers") {
        ctx.textAlign = "left";
        ctx.fillStyle = theme.accent;
        ctx.font = "700 24px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("CHÍNH SÁCH CHIẾT KHẤU & ĐẶC QUYỀN ĐỐI TÁC", 96, 130);

        ctx.fillStyle = theme.text;
        ctx.font = "800 52px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("Bậc Nhập Hàng & Quyền Lợi Theo Doanh Số", 96, 200);

        tiers.forEach((tier, i) => {
          const cx = 96 + i * 480;
          ctx.fillStyle = theme.cardBg;
          ctx.beginPath();
          ctx.roundRect(cx, 260, 444, 510, 24);
          ctx.fill();

          ctx.fillStyle = theme.muted;
          ctx.font = "700 24px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(`BẬC 0${i + 1}`, cx + 36, 322);

          ctx.fillStyle = theme.text;
          ctx.font = "800 34px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(tier.label, cx + 36, 374);

          ctx.fillStyle = theme.accent;
          ctx.font = "800 72px 'JetBrains Mono', monospace";
          ctx.fillText(`-${tier.discountPct}%`, cx + 36, 480);

          ctx.fillStyle = theme.muted;
          ctx.font = "600 24px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(`Đơn tối thiểu: ${formatVnd(tier.minOrderVnd)}`, cx + 36, 554);

          ctx.fillStyle = theme.text;
          ctx.font = "500 24px 'Plus Jakarta Sans', sans-serif";
          drawWrapped(`Quyền lợi: ${tier.perk}`, cx + 36, 616, 372, 36, 4);
        });
        return;
      }

      // Contact & VietQR slide
      ctx.textAlign = "left";
      ctx.fillStyle = theme.accent;
      ctx.font = "700 26px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText("HỢP TÁC PHÂN PHỐI & ĐẶT HÀNG MẪU", 96, 170);

      ctx.fillStyle = theme.text;
      ctx.font = "800 60px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText("Sẵn Sàng Đồng Hành Cùng Đối Tác", 96, 256);

      ctx.fillStyle = theme.muted;
      ctx.font = "500 30px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(`Thương hiệu: ${brandTitle}`, 96, 370);
      ctx.fillText(`Hotline / Zalo sỉ: ${hotline}`, 96, 430);
      ctx.fillText(`Website: ${website}`, 96, 490);
      ctx.fillText(`Địa chỉ: ${address}`, 96, 550);

      if (qrDataUrlRef.current) {
        const img = await new Promise<HTMLImageElement | null>((resolve) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = () => resolve(null);
          im.src = qrDataUrlRef.current!;
        });
        if (img) {
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.roundRect(1120, 210, 380, 440, 24);
          ctx.fill();
          ctx.drawImage(img, 1150, 240, 320, 320);
          ctx.fillStyle = "#0F172A";
          ctx.textAlign = "center";
          ctx.font = "700 22px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText("Quét QR đặt hàng mẫu", 1310, 608);
        }
      }
    },
    [themeId, deckTitle, deckSubtitle, selectedProducts.length, tiers, brand.brandName, brand.hotline, brand.websiteUrl, brand.address],
  );

  useEffect(() => {
    if (!canvasRef.current || !currentSlide) return;
    void renderSlideToCanvas(canvasRef.current, currentSlide, safeIdx, slides.length);
  }, [currentSlide, safeIdx, slides.length, renderSlideToCanvas]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setActiveSlideIdx((i) => Math.min(slides.length - 1, i + 1));
      if (e.key === "ArrowLeft") setActiveSlideIdx((i) => Math.max(0, i - 1));
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen, slides.length]);

  const handleDownloadCurrent = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `lookbook-slide-${safeIdx + 1}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleDownloadAllSlides = async () => {
    setExportingAll(true);
    try {
      const offscreen = document.createElement("canvas");
      for (let i = 0; i < slides.length; i += 1) {
        await renderSlideToCanvas(offscreen, slides[i], i, slides.length);
        const link = document.createElement("a");
        link.download = `lookbook-slide-${String(i + 1).padStart(2, "0")}.png`;
        link.href = offscreen.toDataURL("image/png");
        link.click();
        await new Promise((r) => window.setTimeout(r, 220));
      }
    } finally {
      setExportingAll(false);
    }
  };

  const toggleProduct = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Presentation className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              {lang === "vi"
                ? "Lookbook & Slide Chào Hàng Đại Lý Toàn Màn Hình"
                : "Interactive Wholesale Lookbook & Pitch Deck"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Đồng bộ Kho sản phẩm để trình chiếu toàn màn hình khi gặp khách sỉ hoặc xuất trọn bộ {slides.length} slide PNG gửi Zalo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Trình chiếu toàn màn hình</span>
          </button>
          <button
            type="button"
            disabled={exportingAll}
            onClick={() => void handleDownloadAllSlides()}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {exportingAll ? "Đang xuất slide..." : `Tải trọn bộ ${slides.length} slide`}
            </span>
          </button>
        </div>
      </div>

      {/* Editor + Live Slide Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Config */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Phong cách Slide</span>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(LOOKBOOK_THEMES) as LookbookThemeId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setThemeId(id)}
                  className={`min-h-[40px] px-3 text-xs font-medium rounded-lg border text-left transition-colors ${
                    themeId === id
                      ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300"
                      : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {LOOKBOOK_THEMES[id].nameVi}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-slate-600 dark:text-slate-400">Tiêu đề trang bìa</span>
            <input
              type="text"
              value={deckTitle}
              onChange={(e) => setDeckTitle(e.target.value)}
              className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-slate-600 dark:text-slate-400">Thông điệp chào hàng</span>
            <textarea
              rows={2}
              value={deckSubtitle}
              onChange={(e) => setDeckSubtitle(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
            />
          </label>

          {/* Product Picker from Catalog */}
          <div className="space-y-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Chọn sản phẩm đưa vào Lookbook ({selectedIds.length})
            </span>
            <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
              {catalog.map((p) => {
                const checked = selectedIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 bg-slate-50 dark:bg-slate-800/60 rounded-lg cursor-pointer text-xs"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleProduct(p.id)}
                        className="accent-blue-600 shrink-0"
                      />
                      <span className="truncate text-slate-800 dark:text-slate-200">{p.name}</span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                      Sỉ {formatVnd(p.wholesalePriceVnd)}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Discount Tiers Quick Edit */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Bậc chiết khấu đại lý (%)
            </span>
            <div className="space-y-2">
              {tiers.map((t, idx) => (
                <div key={t.id} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={t.label}
                    onChange={(e) =>
                      setTiers((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)),
                      )
                    }
                    className="col-span-6 min-h-[36px] px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-md"
                  />
                  <input
                    type="number"
                    step={1_000_000}
                    value={t.minOrderVnd}
                    onChange={(e) =>
                      setTiers((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, minOrderVnd: Number(e.target.value) || 0 } : x,
                        ),
                      )
                    }
                    className="col-span-4 min-h-[36px] px-2 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-md"
                  />
                  <input
                    type="number"
                    min={0}
                    max={70}
                    value={t.discountPct}
                    onChange={(e) =>
                      setTiers((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, discountPct: Number(e.target.value) || 0 } : x,
                        ),
                      )
                    }
                    className="col-span-2 min-h-[36px] px-2 text-xs font-mono tabular-nums text-center bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-md"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Interactive Slide Preview */}
        <div
          className={
            isFullscreen
              ? "fixed inset-0 z-50 bg-slate-950 p-4 sm:p-8 flex flex-col items-center justify-center gap-4"
              : "lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4"
          }
        >
          {isFullscreen && (
            <div className="w-full max-w-5xl flex items-center justify-between text-white">
              <span className="text-xs font-medium text-slate-300">
                Slide {safeIdx + 1} / {slides.length} · {currentSlide?.title}
              </span>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded-lg"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Thoát toàn màn hình</span>
              </button>
            </div>
          )}

          <div className={isFullscreen ? "w-full max-w-5xl" : "w-full"}>
            <canvas
              ref={canvasRef}
              className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 shadow-xs"
            />
          </div>

          <div
            className={`w-full flex flex-wrap items-center justify-between gap-2 ${
              isFullscreen ? "max-w-5xl" : ""
            }`}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeIdx === 0}
                onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
                className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-lg disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Trước</span>
              </button>
              <span
                className={`text-xs font-mono tabular-nums ${
                  isFullscreen ? "text-slate-200" : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {safeIdx + 1} / {slides.length}
              </span>
              <button
                type="button"
                disabled={safeIdx >= slides.length - 1}
                onClick={() => setActiveSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
                className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-lg disabled:opacity-40"
              >
                <span>Tiếp</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {!isFullscreen && (
              <button
                type="button"
                onClick={handleDownloadCurrent}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải riêng slide này</span>
              </button>
            )}
          </div>

          {!isFullscreen && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mobile-scroll-tabs pt-1">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSlideIdx(idx)}
                  className={`min-h-[36px] px-3 py-1 text-xs rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    idx === safeIdx
                      ? "bg-slate-900 dark:bg-blue-600 text-white font-medium"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {idx + 1}. {s.title.slice(0, 22)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
