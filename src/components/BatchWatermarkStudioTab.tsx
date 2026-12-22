import React, { useEffect, useRef, useState } from "react";
import { Download, ImagePlus, Layers, Shield, Trash2 } from "lucide-react";
import { STUDIO_ASSETS } from "../data/seedData";
import type { Language } from "../types/app";
import { loadWhiteLabelBrandConfig } from "../utils/brandConfig";

interface BatchWatermarkStudioTabProps {
  lang: Language;
}

type FrameStyle = "none" | "shopee-sale" | "luxury-border" | "tet-gold";
type WatermarkPos = "bottom-right" | "top-left" | "center-diagonal" | "tile-grid";
type OutputRatio = "original" | "1:1" | "4:5" | "9:16";

interface BatchPhotoItem {
  id: string;
  name: string;
  url: string;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image load failed"));
    img.src = src;
  });
}

async function renderWatermarkedCanvas(
  canvas: HTMLCanvasElement,
  photoUrl: string,
  opts: {
    brandText: string;
    promoRibbon: string;
    priceBadge: string;
    opacity: number;
    position: WatermarkPos;
    frameStyle: FrameStyle;
    outputRatio: OutputRatio;
  },
): Promise<void> {
  const img = await loadImg(photoUrl);
  let w = img.naturalWidth || 1080;
  let h = img.naturalHeight || 1080;
  if (opts.outputRatio === "1:1") {
    w = 1080;
    h = 1080;
  } else if (opts.outputRatio === "4:5") {
    w = 1080;
    h = 1350;
  } else if (opts.outputRatio === "9:16") {
    w = 1080;
    h = 1920;
  } else {
    const scale = Math.min(1, 1440 / Math.max(w, h));
    w = Math.round(w * scale);
    h = Math.round(h * scale);
  }

  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#0F172A";
  ctx.fillRect(0, 0, w, h);

  // Draw cover-fitted source photo
  const cover = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * cover;
  const dh = img.naturalHeight * cover;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);

  // Decorative E-commerce / Brand Frames
  if (opts.frameStyle === "shopee-sale") {
    const bw = Math.round(Math.min(w, h) * 0.032);
    ctx.strokeStyle = "#EA580C";
    ctx.lineWidth = bw;
    ctx.strokeRect(bw / 2, bw / 2, w - bw, h - bw);
    // Bottom promo banner
    const barH = Math.round(h * 0.11);
    const grad = ctx.createLinearGradient(0, h - barH, w, h);
    grad.addColorStop(0, "#DC2626");
    grad.addColorStop(1, "#F97316");
    ctx.fillStyle = grad;
    ctx.fillRect(0, h - barH, w, barH);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 ${Math.round(barH * 0.44)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText((opts.promoRibbon || "ƯU ĐÃI FLASH SALE").slice(0, 28), 32, h - barH * 0.34);
    if (opts.priceBadge.trim()) {
      ctx.textAlign = "right";
      ctx.fillStyle = "#FEF08A";
      ctx.fillText(opts.priceBadge.trim().slice(0, 18), w - 32, h - barH * 0.34);
    }
  } else if (opts.frameStyle === "luxury-border") {
    const pad = Math.round(Math.min(w, h) * 0.035);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 4;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    if (opts.priceBadge.trim()) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(pad + 16, h - pad - 76, 300, 56);
      ctx.fillStyle = "#F8FAFC";
      ctx.font = `700 28px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(opts.priceBadge.trim().slice(0, 22), pad + 34, h - pad - 38);
    }
  } else if (opts.frameStyle === "tet-gold") {
    const bw = Math.round(Math.min(w, h) * 0.035);
    ctx.strokeStyle = "#B91C1C";
    ctx.lineWidth = bw;
    ctx.strokeRect(bw / 2, bw / 2, w - bw, h - bw);
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 5;
    ctx.strokeRect(bw + 8, bw + 8, w - (bw + 8) * 2, h - (bw + 8) * 2);
    if (opts.promoRibbon.trim()) {
      ctx.fillStyle = "#991B1B";
      ctx.fillRect(0, 0, w, Math.round(h * 0.085));
      ctx.fillStyle = "#FDE047";
      ctx.font = `800 ${Math.round(h * 0.036)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(opts.promoRibbon.trim().slice(0, 32), w / 2, Math.round(h * 0.056));
    }
  }

  // Brand Copyright Watermark Layer
  const label = (opts.brandText || "SocialFlow").trim();
  if (label) {
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, Math.min(0.95, opts.opacity / 100));
    const fontSize = Math.round(Math.min(w, h) * 0.044);
    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "rgba(15, 23, 42, 0.72)";
    ctx.lineWidth = 4;

    if (opts.position === "bottom-right") {
      ctx.textAlign = "right";
      const yPos = opts.frameStyle === "shopee-sale" ? h - Math.round(h * 0.14) : h - 36;
      ctx.strokeText(`© ${label}`, w - 34, yPos);
      ctx.fillText(`© ${label}`, w - 34, yPos);
    } else if (opts.position === "top-left") {
      ctx.textAlign = "left";
      const yPos = opts.frameStyle === "tet-gold" ? Math.round(h * 0.14) : 56;
      ctx.strokeText(`© ${label}`, 34, yPos);
      ctx.fillText(`© ${label}`, 34, yPos);
    } else if (opts.position === "center-diagonal") {
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-Math.PI / 6);
      ctx.textAlign = "center";
      ctx.font = `800 ${Math.round(fontSize * 1.45)}px "Plus Jakarta Sans", sans-serif`;
      ctx.strokeText(label.toUpperCase(), 0, 0);
      ctx.fillText(label.toUpperCase(), 0, 0);
    } else if (opts.position === "tile-grid") {
      ctx.rotate(-Math.PI / 6);
      ctx.textAlign = "center";
      ctx.font = `700 ${Math.round(fontSize * 0.78)}px "Plus Jakarta Sans", sans-serif`;
      const stepX = Math.round(w * 0.42);
      const stepY = Math.round(h * 0.28);
      for (let gx = -w; gx < w * 1.8; gx += stepX) {
        for (let gy = -h; gy < h * 1.8; gy += stepY) {
          ctx.fillText(label.toUpperCase(), gx, gy);
        }
      }
    }
    ctx.restore();
  }
}

export function BatchWatermarkStudioTab({ lang }: BatchWatermarkStudioTabProps) {
  const brand = loadWhiteLabelBrandConfig();
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const [photos, setPhotos] = useState<BatchPhotoItem[]>([
    { id: "bw-1", name: "san-pham-01.jpg", url: STUDIO_ASSETS.saigonCoffee },
    { id: "bw-2", name: "san-pham-02.jpg", url: STUDIO_ASSETS.hanoiAlley },
    { id: "bw-3", name: "san-pham-03.jpg", url: STUDIO_ASSETS.creatorDesk },
  ]);
  const [selectedId, setSelectedId] = useState<string>("bw-1");
  const [brandText, setBrandText] = useState(brand.enabled ? brand.brandName : "SocialFlow Official");
  const [promoRibbon, setPromoRibbon] = useState("FREESHIP TOÀN QUỐC · CHÍNH HÃNG");
  const [priceBadge, setPriceBadge] = useState("CHỈ 149K");
  const [opacity, setOpacity] = useState<number>(60);
  const [position, setPosition] = useState<WatermarkPos>("bottom-right");
  const [frameStyle, setFrameStyle] = useState<FrameStyle>("shopee-sale");
  const [outputRatio, setOutputRatio] = useState<OutputRatio>("1:1");
  const [exporting, setExporting] = useState(false);
  const [exportedCount, setExportedCount] = useState<number | null>(null);

  const activePhoto = photos.find((p) => p.id === selectedId) || photos[0];

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas || !activePhoto) return;
    void renderWatermarkedCanvas(canvas, activePhoto.url, {
      brandText,
      promoRibbon,
      priceBadge,
      opacity,
      position,
      frameStyle,
      outputRatio,
    });
  }, [activePhoto, brandText, promoRibbon, priceBadge, opacity, position, frameStyle, outputRatio]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const added = files.slice(0, 30).map((f, i) => ({
      id: `bw-${Date.now()}-${i}`,
      name: f.name,
      url: URL.createObjectURL(f),
    }));
    setPhotos((prev) => [...added, ...prev].slice(0, 30));
    setSelectedId(added[0].id);
    e.target.value = "";
  };

  const handleExportAll = async () => {
    if (!photos.length || exporting) return;
    setExporting(true);
    setExportedCount(0);
    const workCanvas = document.createElement("canvas");
    try {
      for (let i = 0; i < photos.length; i += 1) {
        const p = photos[i];
        await renderWatermarkedCanvas(workCanvas, p.url, {
          brandText,
          promoRibbon,
          priceBadge,
          opacity,
          position,
          frameStyle,
          outputRatio,
        });
        const a = document.createElement("a");
        a.href = workCanvas.toDataURL("image/png");
        a.download = `SocialFlow-WM-${i + 1}-${p.name.replace(/\.[^.]+$/, "")}.png`;
        a.click();
        setExportedCount(i + 1);
        await new Promise((r) => window.setTimeout(r, 180));
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Config & Photo Queue (7 cols) */}
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-600" />
              <span>
                {lang === "vi"
                  ? "Đóng Dấu Bản Quyền & Ghép Khung Hàng Loạt"
                  : "Batch Watermark & E-commerce Frame Studio"}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chọn tối đa 30 ảnh sản phẩm để tự động đóng logo bản quyền, gắn khung Shopee/TikTok/Tết và xuất 1 lượt.
            </p>
          </div>
          <label className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap">
            <ImagePlus className="w-3.5 h-3.5" />
            <span>Tải hàng loạt (tối đa 30)</span>
            <input type="file" accept="image/*" multiple onChange={handleUpload} className="hidden" />
          </label>
        </div>

        {/* Photo Strip */}
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {photos.map((p) => (
            <div
              key={p.id}
              className={`relative aspect-square rounded-lg overflow-hidden border-2 ${
                activePhoto?.id === p.id ? "border-blue-600" : "border-slate-200 dark:border-slate-700"
              }`}
            >
              <button type="button" onClick={() => setSelectedId(p.id)} className="w-full h-full block">
                <img src={p.url} alt={p.name} className="w-full h-full object-cover" />
              </button>
              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((x) => x.id !== p.id))}
                  aria-label="Xóa ảnh"
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-950/80 text-white flex items-center justify-center"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Watermark & Frame Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Chữ bản quyền / Tên thương hiệu
            </label>
            <input
              type="text"
              value={brandText}
              onChange={(e) => setBrandText(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Vị trí đóng dấu ({opacity}% độ rõ)
            </label>
            <div className="flex items-center gap-2">
              <select
                value={position}
                onChange={(e) => setPosition(e.target.value as WatermarkPos)}
                className="flex-1 min-h-[40px] px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="bottom-right">Góc phải dưới</option>
                <option value="top-left">Góc trái trên</option>
                <option value="center-diagonal">Chéo giữa chống copy</option>
                <option value="tile-grid">Lưới mờ toàn ảnh</option>
              </select>
              <input
                type="range"
                min={20}
                max={95}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-20"
                aria-label="Độ rõ dấu bản quyền"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Kiểu khung bán hàng
            </label>
            <select
              value={frameStyle}
              onChange={(e) => setFrameStyle(e.target.value as FrameStyle)}
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              <option value="shopee-sale">Khung Flash Sale Shopee/TikTok</option>
              <option value="luxury-border">Khung Viền Luxury Tối Giản</option>
              <option value="tet-gold">Khung Lễ Tết Vàng Đỏ</option>
              <option value="none">Không khung (Chỉ đóng dấu)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tỷ lệ xuất ảnh
            </label>
            <select
              value={outputRatio}
              onChange={(e) => setOutputRatio(e.target.value as OutputRatio)}
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              <option value="1:1">1:1 Vuông (Shopee / Facebook)</option>
              <option value="4:5">4:5 Dọc (Feed Instagram / FB)</option>
              <option value="9:16">9:16 Story / TikTok</option>
              <option value="original">Giữ nguyên tỷ lệ gốc</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Dải chữ khuyến mãi trên khung
            </label>
            <input
              type="text"
              value={promoRibbon}
              onChange={(e) => setPromoRibbon(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tem giá nổi bật
            </label>
            <input
              type="text"
              value={priceBadge}
              onChange={(e) => setPriceBadge(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={exporting || photos.length === 0}
          onClick={() => void handleExportAll()}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl"
        >
          <Download className="w-4 h-4" />
          <span>
            {exporting
              ? `Đang xuất ${exportedCount}/${photos.length} ảnh...`
              : `Đóng dấu & Tải toàn bộ ${photos.length} ảnh (.PNG)`}
          </span>
        </button>
      </div>

      {/* Right Live Canvas Preview (5 cols) */}
      <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>Xem trước trực tiếp ({activePhoto?.name})</span>
          </span>
          <span className="font-mono text-slate-500">{outputRatio}</span>
        </div>
        <div className="flex justify-center bg-slate-950 rounded-xl p-2.5 overflow-hidden">
          <canvas ref={previewRef} className="max-h-80 w-auto max-w-full rounded-lg shadow-md" />
        </div>
      </div>
    </div>
  );
}
