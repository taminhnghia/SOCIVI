import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Download, Palette, QrCode, RefreshCw } from "lucide-react";
import type { Language, PersonaProfile } from "../types/app";
import {
  formatVnd,
  loadProductCatalog,
  type CatalogProduct,
} from "../utils/productCatalog";
import { buildUtmUrl } from "../utils/publishBridge";

interface BrandCardDesignerTabProps {
  lang: Language;
  persona: PersonaProfile;
}

type CardAspect = "1:1" | "4:5";
type CardThemeId = "obsidian_gold" | "roastery_cream" | "editorial_slate";

const THEMES: Record<
  CardThemeId,
  {
    nameVi: string;
    nameEn: string;
    bgTop: string;
    bgBottom: string;
    accent: string;
    titleColor: string;
    bodyColor: string;
    mutedColor: string;
    cardBoxBg: string;
    cardBoxBorder: string;
  }
> = {
  obsidian_gold: {
    nameVi: "Đen Nhám & Vàng Đồng (ROAR Signature)",
    nameEn: "Obsidian & Copper Gold (ROAR Signature)",
    bgTop: "#0F172A",
    bgBottom: "#1E1B18",
    accent: "#F59E0B",
    titleColor: "#FFFFFF",
    bodyColor: "#E2E8F0",
    mutedColor: "#94A3B8",
    cardBoxBg: "rgba(255,255,255,0.06)",
    cardBoxBorder: "rgba(245,158,11,0.35)",
  },
  roastery_cream: {
    nameVi: "Kem Xưởng Rang & Nâu Espresso",
    nameEn: "Roastery Cream & Espresso",
    bgTop: "#FFFBEB",
    bgBottom: "#F5EFE6",
    accent: "#92400E",
    titleColor: "#1C1917",
    bodyColor: "#44403C",
    mutedColor: "#78716C",
    cardBoxBg: "#FFFFFF",
    cardBoxBorder: "#E7D8C5",
  },
  editorial_slate: {
    nameVi: "Xanh Than Tối Giản (B2B Corporate)",
    nameEn: "Editorial Slate (B2B Corporate)",
    bgTop: "#0B1220",
    bgBottom: "#1E293B",
    accent: "#38BDF8",
    titleColor: "#F8FAFC",
    bodyColor: "#CBD5E1",
    mutedColor: "#94A3B8",
    cardBoxBg: "rgba(255,255,255,0.05)",
    cardBoxBorder: "rgba(56,189,248,0.3)",
  },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export function BrandCardDesignerTab({ lang, persona }: BrandCardDesignerTabProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [catalog] = useState<CatalogProduct[]>(() => loadProductCatalog());
  const [selectedSkuId, setSelectedSkuId] = useState<string>(catalog[0]?.id || "custom");
  const [aspect, setAspect] = useState<CardAspect>("1:1");
  const [themeId, setThemeId] = useState<CardThemeId>("obsidian_gold");

  const initialProd = catalog[0];
  const [kicker, setKicker] = useState("ROAR COFFEE® · BẢNG GIÁ & ƯU ĐÃI MẺ RANG MỚI");
  const [headline, setHeadline] = useState(
    initialProd?.name || "ROAR Espresso Gold — Crema Dày Đậm Gu Việt",
  );
  const [subcopy, setSubcopy] = useState(
    initialProd?.shortNote ||
      "100% rang mộc trong 48h, hỗ trợ mẫu thử 500g cho chủ quán & chiết khấu sỉ bậc thang.",
  );
  const [priceLine, setPriceLine] = useState(
    initialProd
      ? `Sỉ B2B: ${formatVnd(initialProd.wholesalePriceVnd)}/${initialProd.unit}  ·  Lẻ: ${formatVnd(initialProd.retailPriceVnd)}`
      : "Sỉ B2B: 175.000đ/500g · Lẻ: 245.000đ",
  );
  const [qrTargetUrl, setQrTargetUrl] = useState(() =>
    buildUtmUrl({
      baseUrl: "https://www.roarcoffee.vn",
      source: "brand_card",
      medium: "qr_png",
      campaign: initialProd?.sku.toLowerCase() || "roar_card",
    }),
  );
  const [footerTag, setFooterTag] = useState("Khơi Bản Lĩnh. Đậm Chất Riêng. · www.roarcoffee.vn");
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  const handleSelectSku = (skuId: string) => {
    setSelectedSkuId(skuId);
    const found = catalog.find((p) => p.id === skuId);
    if (!found) return;
    setKicker(`ROAR COFFEE® · ${found.category.toUpperCase()} · ${found.sku}`);
    setHeadline(found.name);
    setSubcopy(found.shortNote);
    setPriceLine(
      `Sỉ B2B: ${formatVnd(found.wholesalePriceVnd)}/${found.unit}  ·  Lẻ: ${formatVnd(found.retailPriceVnd)}`,
    );
    setQrTargetUrl(
      buildUtmUrl({
        baseUrl: "https://www.roarcoffee.vn",
        source: "brand_card",
        medium: "qr_png",
        campaign: found.sku.toLowerCase(),
      }),
    );
  };

  const renderCard = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setRendering(true);
    try {
      const width = 1080;
      const height = aspect === "1:1" ? 1080 : 1350;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const theme = THEMES[themeId];

      // Background Gradient
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, theme.bgTop);
      grad.addColorStop(1, theme.bgBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Subtle architectural geometric accent rings
      ctx.strokeStyle = theme.cardBoxBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(width - 90, 120, 210, 0, Math.PI * 2);
      ctx.stroke();

      // Outer Frame Line
      ctx.strokeStyle = theme.cardBoxBorder;
      ctx.lineWidth = 3;
      ctx.strokeRect(46, 46, width - 92, height - 92);

      // Top Brand Bar
      ctx.fillStyle = theme.accent;
      ctx.fillRect(92, 98, 72, 6);

      ctx.fillStyle = theme.accent;
      ctx.font = "700 26px system-ui, -apple-system, sans-serif";
      ctx.fillText(kicker.toUpperCase(), 92, 150);

      // Main Headline
      ctx.fillStyle = theme.titleColor;
      ctx.font = "800 60px system-ui, -apple-system, sans-serif";
      const headlineLines = wrapCanvasText(ctx, headline, width - 184, 3);
      let cursorY = 250;
      headlineLines.forEach((line) => {
        ctx.fillText(line, 92, cursorY);
        cursorY += 76;
      });

      // Subcopy
      cursorY += 18;
      ctx.fillStyle = theme.bodyColor;
      ctx.font = "400 32px system-ui, -apple-system, sans-serif";
      const subLines = wrapCanvasText(ctx, subcopy, width - 184, 4);
      subLines.forEach((line) => {
        ctx.fillText(line, 92, cursorY);
        cursorY += 48;
      });

      // Price Highlight Box
      const boxY = Math.max(cursorY + 34, height - 430);
      ctx.fillStyle = theme.cardBoxBg;
      ctx.strokeStyle = theme.cardBoxBorder;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(92, boxY, width - 184, 120, 20);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = theme.accent;
      ctx.font = "700 34px ui-monospace, SFMono-Regular, monospace";
      const priceLines = wrapCanvasText(ctx, priceLine, width - 240, 2);
      priceLines.forEach((pLine, idx) => {
        ctx.fillText(pLine, 124, boxY + 52 + idx * 42);
      });

      // Bottom QR & Brand Footer Block
      const qrSize = 186;
      const qrX = width - 92 - qrSize;
      const qrY = height - 92 - qrSize;

      // White crisp frame behind QR for effortless scanning
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(qrX - 14, qrY - 14, qrSize + 28, qrSize + 28, 16);
      ctx.fill();

      const qrDataUrl = await QRCode.toDataURL(qrTargetUrl || "https://www.roarcoffee.vn", {
        width: qrSize,
        margin: 1,
        color: { dark: "#0F172A", light: "#FFFFFF" },
      });

      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = qrDataUrl;
      });

      // Left Footer Text next to QR
      ctx.fillStyle = theme.accent;
      ctx.font = "700 24px system-ui, -apple-system, sans-serif";
      ctx.fillText("QUÉT MÃ QR ĐẶT MẪU THỬ & BÁO GIÁ NGAY", 92, qrY + 42);

      ctx.fillStyle = theme.titleColor;
      ctx.font = "700 28px system-ui, -apple-system, sans-serif";
      ctx.fillText(persona.name, 92, qrY + 90);

      ctx.fillStyle = theme.mutedColor;
      ctx.font = "500 24px system-ui, -apple-system, sans-serif";
      const footLines = wrapCanvasText(ctx, footerTag, width - 350, 2);
      footLines.forEach((fLine, idx) => {
        ctx.fillText(fLine, 92, qrY + 132 + idx * 34);
      });

      setPreviewDataUrl(canvas.toDataURL("image/png"));
    } finally {
      setRendering(false);
    }
  };

  useEffect(() => {
    void renderCard();
  }, [aspect, themeId, kicker, headline, subcopy, priceLine, qrTargetUrl, footerTag, persona.name]);

  const handleDownloadPng = () => {
    if (!previewDataUrl) return;
    const link = document.createElement("a");
    link.href = previewDataUrl;
    link.download = `ROAR-BrandCard-${aspect.replace(":", "x")}-${Date.now().toString().slice(-4)}.png`;
    link.click();
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <canvas ref={canvasRef} className="hidden" />

      {/* Left Controls */}
      <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4 self-start">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
            <Palette className="w-4 h-4 text-amber-600" />
            <span>
              {lang === "vi"
                ? "Xưởng Tạo Ảnh Bài Đăng & Thẻ Báo Giá Có Mã QR (Không Cần Canva)"
                : "1-Click Brand Visual Card & Scannable QR Exporter (.PNG)"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {lang === "vi"
              ? "Chọn nhanh sản phẩm từ Kho Giá hoặc nhập thông điệp riêng → tự xuất ảnh 1080px chuẩn sắc nét kèm mã QR trỏ về roarcoffee.vn có gắn UTM."
              : "Pick a SKU from your catalog or write custom copy to export sharp 1080px social graphics with a real scannable UTM QR code."}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {lang === "vi" ? "Nạp nhanh từ Kho Sản Phẩm" : "Load from Product Catalog"}
            </label>
            <select
              value={selectedSkuId}
              onChange={(e) => handleSelectSku(e.target.value)}
              className="w-full min-h-[40px] px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white"
            >
              {catalog.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name}
                </option>
              ))}
              <option value="custom">{lang === "vi" ? "Tự nhập nội dung tự do" : "Custom Copy"}</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {lang === "vi" ? "Khung hình xuất ảnh (.PNG)" : "Export Aspect Ratio"}
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(["1:1", "4:5"] as const).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspect(ratio)}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    aspect === ratio
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {ratio === "1:1" ? "1:1 Vuông (FB/Zalo)" : "4:5 Dọc (IG/Feed)"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
            {lang === "vi" ? "Bảng màu thương hiệu" : "Brand Visual Theme"}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(Object.keys(THEMES) as CardThemeId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setThemeId(id)}
                className={`p-2.5 text-left rounded-lg border text-xs font-medium transition-colors ${
                  themeId === id
                    ? "border-blue-600 bg-blue-50 text-blue-900"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {lang === "vi" ? THEMES[id].nameVi : THEMES[id].nameEn}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {lang === "vi" ? "Dòng nhãn trên cùng" : "Top Kicker"}
            </label>
            <input
              type="text"
              value={kicker}
              onChange={(e) => setKicker(e.target.value)}
              className="w-full min-h-[38px] px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {lang === "vi" ? "Tiêu đề nổi bật" : "Main Headline"}
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full min-h-[38px] px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {lang === "vi" ? "Mô tả điểm mạnh sản phẩm" : "Highlight Description"}
            </label>
            <textarea
              rows={2}
              value={subcopy}
              onChange={(e) => setSubcopy(e.target.value)}
              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {lang === "vi" ? "Khung giá / Ưu đãi nổi bật" : "Price / Promo Banner"}
            </label>
            <input
              type="text"
              value={priceLine}
              onChange={(e) => setPriceLine(e.target.value)}
              className="w-full min-h-[38px] px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1 inline-flex items-center gap-1">
                <QrCode className="w-3 h-3 text-blue-600" />
                <span>{lang === "vi" ? "Link đích cho mã QR (UTM)" : "QR Code Target URL"}</span>
              </label>
              <input
                type="url"
                value={qrTargetUrl}
                onChange={(e) => setQrTargetUrl(e.target.value)}
                className="w-full min-h-[38px] px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                {lang === "vi" ? "Chân trang / Slogan" : "Footer Tagline"}
              </label>
              <input
                type="text"
                value={footerTag}
                onChange={(e) => setFooterTag(e.target.value)}
                className="w-full min-h-[38px] px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={!previewDataUrl}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg"
          >
            <Download className="w-4 h-4" />
            <span>
              {lang === "vi"
                ? `Tải ảnh chuẩn HD (${aspect === "1:1" ? "1080×1080" : "1080×1350"} .PNG)`
                : `Download HD PNG (${aspect})`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void renderCard()}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${rendering ? "animate-spin" : ""}`} />
            <span>{lang === "vi" ? "Làm mới" : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Right Live Canvas Preview */}
      <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col items-center justify-center space-y-3">
        <div className="w-full flex items-center justify-between text-xs text-slate-500">
          <span className="font-semibold text-slate-800">
            {lang === "vi" ? "Xem trước bản xuất thực tế (Có mã QR quét được ngay)" : "Live HD Output Preview"}
          </span>
          <span className="font-mono">{aspect === "1:1" ? "1080 × 1080 px" : "1080 × 1350 px"}</span>
        </div>
        {previewDataUrl ? (
          <img
            src={previewDataUrl}
            alt="ROAR COFFEE Brand Visual Card Preview"
            className="w-full max-w-[440px] rounded-2xl border border-slate-200 shadow-sm"
          />
        ) : (
          <div className="w-full max-w-[440px] aspect-square rounded-2xl bg-slate-100 flex items-center justify-center text-xs text-slate-500">
            {lang === "vi" ? "Đang dựng khung hình & mã QR..." : "Rendering preview..."}
          </div>
        )}
      </div>
    </div>
  );
}
