import React, { useEffect, useRef, useState } from "react";
import { Crop, Download, Upload } from "lucide-react";
import { STUDIO_ASSETS } from "../data/seedData";
import type { Language } from "../types/app";
import { loadWhiteLabelBrandConfig } from "../utils/brandConfig";

interface MultiPlatformCropTabProps {
  lang: Language;
}

interface CropPreset {
  id: string;
  nameVi: string;
  platform: string;
  width: number;
  height: number;
  fileSlug: string;
}

const CROP_PRESETS: CropPreset[] = [
  { id: "fb-cover", nameVi: "Ảnh Bìa Facebook", platform: "Facebook", width: 820, height: 312, fileSlug: "facebook-cover-820x312" },
  { id: "tiktok-avatar", nameVi: "Avatar TikTok / IG", platform: "TikTok · IG", width: 800, height: 800, fileSlug: "avatar-800x800" },
  { id: "yt-banner", nameVi: "Thumbnail / Banner YouTube", platform: "YouTube", width: 1280, height: 720, fileSlug: "youtube-1280x720" },
  { id: "shopee-sq", nameVi: "Ảnh Sản Phẩm Shopee / Feed", platform: "Shopee · FB", width: 1080, height: 1080, fileSlug: "shopee-square-1080x1080" },
  { id: "zalo-oa", nameVi: "Ảnh Bìa Zalo OA", platform: "Zalo OA", width: 1200, height: 628, fileSlug: "zalo-oa-1200x628" },
  { id: "story-916", nameVi: "Story / Reels / TikTok", platform: "9:16 Dọc", width: 1080, height: 1920, fileSlug: "story-1080x1920" },
];

function drawCroppedToCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  preset: CropPreset,
  focalX: number,
  focalY: number,
  zoom: number,
  overlayBrand: string,
) {
  canvas.width = preset.width;
  canvas.height = preset.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#0F172A";
  ctx.fillRect(0, 0, preset.width, preset.height);

  const srcW = img.naturalWidth || 1000;
  const srcH = img.naturalHeight || 1000;
  const srcRatio = srcW / srcH;
  const dstRatio = preset.width / preset.height;

  let baseW = preset.width;
  let baseH = preset.height;
  if (srcRatio > dstRatio) {
    baseH = preset.height;
    baseW = preset.height * srcRatio;
  } else {
    baseW = preset.width;
    baseH = preset.width / srcRatio;
  }

  const drawW = baseW * zoom;
  const drawH = baseH * zoom;
  const maxShiftX = Math.max(0, drawW - preset.width);
  const maxShiftY = Math.max(0, drawH - preset.height);
  const dx = -maxShiftX * (focalX / 100);
  const dy = -maxShiftY * (focalY / 100);

  ctx.drawImage(img, dx, dy, drawW, drawH);

  if (overlayBrand.trim()) {
    const fontSize = Math.max(18, Math.round(Math.min(preset.width, preset.height) * 0.045));
    ctx.font = `700 ${fontSize}px 'Plus Jakarta Sans', system-ui, sans-serif`;
    const padX = Math.round(fontSize * 0.8);
    const padY = Math.round(fontSize * 0.45);
    const textW = ctx.measureText(overlayBrand.trim()).width;
    const boxW = textW + padX * 2;
    const boxH = fontSize + padY * 2;
    const bx = preset.width - boxW - 24;
    const by = preset.height - boxH - 24;

    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 10);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(overlayBrand.trim(), bx + padX, by + boxH / 2);
  }
}

export function MultiPlatformCropTab({ lang }: MultiPlatformCropTabProps) {
  const brand = loadWhiteLabelBrandConfig();
  const [sourceUrl, setSourceUrl] = useState<string>(STUDIO_ASSETS.saigonCoffee);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [focalX, setFocalX] = useState<number>(50);
  const [focalY, setFocalY] = useState<number>(50);
  const [zoom, setZoom] = useState<number>(1.05);
  const [overlayBrand, setOverlayBrand] = useState<string>(
    brand.enabled ? brand.brandName : "",
  );
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const canvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setLoadedImg(img);
    img.src = sourceUrl;
  }, [sourceUrl]);

  useEffect(() => {
    if (!loadedImg) return;
    CROP_PRESETS.forEach((preset) => {
      const c = canvasRefs.current[preset.id];
      if (c) drawCroppedToCanvas(c, loadedImg, preset, focalX, focalY, zoom, overlayBrand);
    });
  }, [loadedImg, focalX, focalY, zoom, overlayBrand]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSourceUrl(URL.createObjectURL(file));
    e.target.value = "";
  };

  const handleDownloadOne = (preset: CropPreset) => {
    const c = canvasRefs.current[preset.id];
    if (!c) return;
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `${preset.fileSlug}.png`;
    a.click();
  };

  const handleDownloadAll = () => {
    CROP_PRESETS.forEach((preset, idx) => {
      window.setTimeout(() => handleDownloadOne(preset), idx * 220);
    });
    setExportMsg("Đang tải đồng loạt cả 6 khung ảnh chuẩn nền tảng (.PNG)...");
    window.setTimeout(() => setExportMsg(null), 3500);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Crop className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi" ? "Cắt Ảnh Đa Nền Tảng 1 Chạm (1 Ảnh → 6 Khung Chuẩn)" : "6-Format Multi-Platform Image Cropper"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tải 1 ảnh gốc, chỉnh tâm lấy nét & độ phóng — xuất trọn bộ Facebook Cover, TikTok Avatar, YouTube, Shopee, Zalo OA và Story 9:16.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap">
            <Upload className="w-3.5 h-3.5 text-blue-600" />
            <span>Chọn ảnh gốc</span>
            <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleDownloadAll}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải trọn bộ 6 khung (.PNG)</span>
          </button>
        </div>
      </div>

      {exportMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 font-medium">
          {exportMsg}
        </div>
      )}

      {/* Focal Point, Zoom & Optional Corner Brand Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="font-medium text-slate-700 dark:text-slate-300">Tâm ngang (X)</span>
            <span className="font-mono tabular-nums text-slate-500">{focalX}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={focalX}
            onChange={(e) => setFocalX(Number(e.target.value))}
            className="w-full accent-blue-600"
          />
        </div>
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="font-medium text-slate-700 dark:text-slate-300">Tâm dọc (Y)</span>
            <span className="font-mono tabular-nums text-slate-500">{focalY}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={focalY}
            onChange={(e) => setFocalY(Number(e.target.value))}
            className="w-full accent-blue-600"
          />
        </div>
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="font-medium text-slate-700 dark:text-slate-300">Độ phóng (Zoom)</span>
            <span className="font-mono tabular-nums text-slate-500">{zoom.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min={1}
            max={2}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-full accent-blue-600"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Chữ thương hiệu góc dưới (tuỳ chọn)
          </label>
          <input
            type="text"
            value={overlayBrand}
            onChange={(e) => setOverlayBrand(e.target.value)}
            placeholder="VD: ROAR COFFEE · 0909..."
            className="w-full min-h-[36px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
      </div>

      {/* 6 Live Preview Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {CROP_PRESETS.map((preset) => (
          <div
            key={preset.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-bold text-slate-900 dark:text-slate-100">{preset.nameVi}</div>
                <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {preset.platform} · {preset.width}×{preset.height}px
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadOne(preset)}
                className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 rounded-lg shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải</span>
              </button>
            </div>
            <div className="bg-slate-950 rounded-lg p-2 flex items-center justify-center h-44 overflow-hidden">
              <canvas
                ref={(el) => {
                  canvasRefs.current[preset.id] = el;
                }}
                className="max-w-full max-h-full w-auto h-auto rounded"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
