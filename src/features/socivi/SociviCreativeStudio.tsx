/**
 * SOCIVI V2.2.0-rc.1 — Lightweight Browser Creative Studio (MP15)
 * Real client-side <canvas> crop/overlay/watermark -> PNG download,
 * 5 aspect ratio presets, 3 brand kits, 3-scene storyboard generator, and SRT download.
 * Flat design, zero gradients: Navy #101C35 | Teal #2DD4BF | Indigo #6366F1 | Light #F8FAFC.
 */
import React, { useEffect, useRef, useState } from "react";
import { Download, Film, Image as ImageIcon, Layers, Upload } from "lucide-react";

const ASPECT_PRESETS = [
  { id: "4:5", label: "4:5 Feed", width: 1080, height: 1350 },
  { id: "1:1", label: "1:1 Gallery", width: 1080, height: 1080 },
  { id: "9:16", label: "9:16 Reels", width: 1080, height: 1920 },
  { id: "16:9", label: "16:9 Video", width: 1920, height: 1080 },
  { id: "2:3", label: "2:3 Pin", width: 1000, height: 1500 },
] as const;

const BRAND_KITS = [
  { id: "socivi", label: "SOCIVI", bg: "#101C35", accent: "#2DD4BF", text: "#FFFFFF", watermark: "SOCIVI" },
  { id: "roar", label: "ROAR Coffee", bg: "#1C1917", accent: "#D97706", text: "#FEF3C7", watermark: "ROAR Coffee" },
  { id: "nexo", label: "NEXO ERP", bg: "#0F172A", accent: "#0EA5E9", text: "#F1F5F9", watermark: "NEXO ERP" },
] as const;

interface StoryboardResp {
  title: string;
  totalDurationSec: number;
  scenes: Array<{
    sceneNumber: number;
    startSec: number;
    endSec: number;
    role: string;
    voiceover: string;
    onScreenText: string;
  }>;
  srt: string;
}

export function SociviCreativeStudio({ lang = "vi" }: { lang?: "vi" | "en" }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [presetId, setPresetId] = useState<(typeof ASPECT_PRESETS)[number]["id"]>("4:5");
  const [kitId, setKitId] = useState<(typeof BRAND_KITS)[number]["id"]>("socivi");
  const [headline, setHeadline] = useState(
    lang === "vi" ? "Sáng tạo. Tự động hóa. Lan tỏa." : "Create. Automate. Publish.",
  );
  const [subtext, setSubtext] = useState("One Platform. Infinite Possibilities.");
  const [showWatermark, setShowWatermark] = useState(true);
  const [uploadedImg, setUploadedImg] = useState<HTMLImageElement | null>(null);
  const [storyboard, setStoryboard] = useState<StoryboardResp | null>(null);
  const [sbBusy, setSbBusy] = useState(false);

  const preset = ASPECT_PRESETS.find((p) => p.id === presetId) ?? ASPECT_PRESETS[0];
  const kit = BRAND_KITS.find((k) => k.id === kitId) ?? BRAND_KITS[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const previewScale = Math.min(1, 520 / Math.max(preset.width, preset.height));
    const w = Math.round(preset.width * previewScale);
    const h = Math.round(preset.height * previewScale);
    canvas.width = w;
    canvas.height = h;

    ctx.fillStyle = kit.bg;
    ctx.fillRect(0, 0, w, h);

    if (uploadedImg) {
      const imgRatio = uploadedImg.width / uploadedImg.height;
      const canvasRatio = w / h;
      let sx = 0;
      let sy = 0;
      let sw = uploadedImg.width;
      let sh = uploadedImg.height;
      if (imgRatio > canvasRatio) {
        sw = uploadedImg.height * canvasRatio;
        sx = (uploadedImg.width - sw) / 2;
      } else {
        sh = uploadedImg.width / canvasRatio;
        sy = (uploadedImg.height - sh) / 2;
      }
      ctx.drawImage(uploadedImg, sx, sy, sw, sh, 0, 0, w, h);
      ctx.fillStyle = "rgba(16, 28, 53, 0.55)";
      ctx.fillRect(0, Math.round(h * 0.62), w, Math.round(h * 0.38));
    }

    // Accent bar
    ctx.fillStyle = kit.accent;
    ctx.fillRect(24, Math.round(h * 0.68), 48, 5);

    // Headline
    ctx.fillStyle = kit.text;
    ctx.font = `700 ${Math.max(16, Math.round(w * 0.062))}px sans-serif`;
    ctx.fillText(headline.slice(0, 42), 24, Math.round(h * 0.76), w - 48);

    // Subtext
    ctx.fillStyle = "#CBD5E1";
    ctx.font = `500 ${Math.max(11, Math.round(w * 0.036))}px sans-serif`;
    ctx.fillText(subtext.slice(0, 56), 24, Math.round(h * 0.84), w - 48);

    // Optional watermark
    if (showWatermark) {
      ctx.fillStyle = kit.accent;
      ctx.font = `700 ${Math.max(10, Math.round(w * 0.032))}px monospace`;
      ctx.fillText(kit.watermark, 24, 30);
    }
  }, [preset, kit, headline, subtext, showWatermark, uploadedImg]);

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => setUploadedImg(img);
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `socivi-${kit.id}-${preset.id.replace(":", "x")}.png`;
    a.click();
  };

  const handleGenerateStoryboard = async () => {
    setSbBusy(true);
    try {
      const res = await fetch("/api/socivi/creative-studio/storyboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: headline,
          brandName: kit.label,
          keyMessage: subtext,
          ctaText: lang === "vi" ? "Tìm hiểu ngay hôm nay" : "Explore more today",
          language: lang,
          aspectRatio: presetId === "16:9" ? "16:9" : presetId === "1:1" ? "1:1" : "9:16",
          sceneCount: 3,
          sceneDurationSec: 10,
        }),
      });
      if (res.ok) setStoryboard((await res.json()) as StoryboardResp);
    } finally {
      setSbBusy(false);
    }
  };

  const handleDownloadSrt = () => {
    if (!storyboard?.srt) return;
    const blob = new Blob([storyboard.srt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `socivi-${kit.id}-storyboard.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#101C35] inline-flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-[#6366F1]" />
            {lang === "vi" ? "Creative Studio (Canvas thật · Xuất PNG & SRT)" : "Creative Studio (Live Canvas · PNG & SRT Export)"}
          </h3>
          <p className="text-[11px] text-slate-500">
            {lang === "vi"
              ? "Xử lý hoàn toàn trên trình duyệt — không tự động gọi dịch vụ render trả phí."
              : "Processed locally in browser — zero paid rendering services auto-invoked."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="px-3 py-1.5 rounded-lg border border-slate-300 bg-[#F8FAFC] text-[#101C35] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            {lang === "vi" ? "Tải ảnh nền" : "Load Image"}
            <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleExportPng}
            className="px-3 py-1.5 rounded-lg bg-[#101C35] text-[#2DD4BF] font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            PNG
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <div className="space-y-3">
          <div>
            <div className="font-semibold text-[#101C35] mb-1.5">{lang === "vi" ? "Tỉ lệ khung hình" : "Aspect Ratio"}</div>
            <div className="flex flex-wrap gap-1.5">
              {ASPECT_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPresetId(p.id)}
                  className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] font-semibold ${
                    presetId === p.id
                      ? "bg-[#101C35] text-[#2DD4BF] border-[#101C35]"
                      : "bg-[#F8FAFC] text-slate-600 border-slate-200"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="font-semibold text-[#101C35] mb-1.5 inline-flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" />
              {lang === "vi" ? "Bộ nhận diện (Brand Kit)" : "Brand Kit"}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BRAND_KITS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKitId(k.id)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                    kitId === k.id
                      ? "bg-[#6366F1] text-white border-[#6366F1]"
                      : "bg-[#F8FAFC] text-slate-700 border-slate-200"
                  }`}
                >
                  {k.label}
                </button>
              ))}
            </div>
          </div>

          <input
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="Headline"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-[#F8FAFC] text-[#101C35]"
          />
          <input
            value={subtext}
            onChange={(e) => setSubtext(e.target.value)}
            placeholder="Subtitle / CTA"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-[#F8FAFC] text-[#101C35]"
          />
          <label className="inline-flex items-center gap-2 text-slate-700 font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={showWatermark}
              onChange={(e) => setShowWatermark(e.target.checked)}
              className="rounded border-slate-300"
            />
            {lang === "vi" ? "Hiện watermark thương hiệu" : "Show brand watermark"}
          </label>

          <div className="pt-2 border-t border-slate-200 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleGenerateStoryboard()}
                disabled={sbBusy}
                className="px-3 py-1.5 rounded-lg bg-[#2DD4BF] text-[#101C35] font-bold inline-flex items-center gap-1.5"
              >
                <Film className="w-3.5 h-3.5" />
                {sbBusy ? "..." : lang === "vi" ? "Tạo Storyboard 30s" : "Build 30s Storyboard"}
              </button>
              {storyboard && (
                <button
                  type="button"
                  onClick={handleDownloadSrt}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-[#101C35] font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  SRT
                </button>
              )}
            </div>
            {storyboard && (
              <div className="space-y-1.5 bg-[#F8FAFC] border border-slate-200 rounded-xl p-3">
                {storyboard.scenes.map((sc) => (
                  <div key={sc.sceneNumber} className="text-[11px] text-slate-700">
                    <span className="font-mono font-bold text-[#101C35]">
                      [{sc.startSec}s–{sc.endSec}s · {sc.role.toUpperCase()}]
                    </span>{" "}
                    {sc.voiceover}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-center bg-[#F8FAFC] border border-slate-200 rounded-xl p-4">
          <canvas ref={canvasRef} className="max-w-full h-auto rounded-lg border border-slate-300" />
        </div>
      </div>
    </div>
  );
}
