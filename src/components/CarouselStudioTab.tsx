import React, { useEffect, useRef, useState } from "react";
import { Download, Layers, Plus, Sparkles, Trash2 } from "lucide-react";
import type { Language } from "../types/app";
import { loadWhiteLabelBrandConfig } from "../utils/brandConfig";

interface CarouselStudioTabProps {
  lang: Language;
}

type CarouselThemeId = "minimal-light" | "dark-gold" | "warm-fnb" | "sale-bold" | "royal-blue";
type CarouselRatio = "4:5" | "1:1";

interface CarouselSlide {
  id: string;
  kicker: string;
  headline: string;
  body: string;
}

const THEMES: Array<{
  id: CarouselThemeId;
  nameVi: string;
  bg1: string;
  bg2: string;
  accent: string;
  text: string;
  muted: string;
  cardBg: string;
}> = [
  {
    id: "minimal-light",
    nameVi: "Tối giản Editorial",
    bg1: "#F8FAFC",
    bg2: "#EEF2FF",
    accent: "#2563EB",
    text: "#0F172A",
    muted: "#475569",
    cardBg: "#FFFFFF",
  },
  {
    id: "dark-gold",
    nameVi: "Sang trọng Đen Vàng",
    bg1: "#0B1120",
    bg2: "#1E293B",
    accent: "#F59E0B",
    text: "#F8FAFC",
    muted: "#CBD5E1",
    cardBg: "rgba(30,41,59,0.75)",
  },
  {
    id: "warm-fnb",
    nameVi: "Ấm áp F&B / Đồ ăn",
    bg1: "#FFFBEB",
    bg2: "#FEF3C7",
    accent: "#B45309",
    text: "#292524",
    muted: "#57534E",
    cardBg: "#FFFFFF",
  },
  {
    id: "sale-bold",
    nameVi: "Chốt đơn Đỏ Nổi bật",
    bg1: "#7F1D1D",
    bg2: "#B91C1C",
    accent: "#FDE047",
    text: "#FFFFFF",
    muted: "#FEE2E2",
    cardBg: "rgba(0,0,0,0.22)",
  },
  {
    id: "royal-blue",
    nameVi: "Chuyên gia Xanh Navy",
    bg1: "#0F172A",
    bg2: "#1E3A8A",
    accent: "#38BDF8",
    text: "#FFFFFF",
    muted: "#BFDBFE",
    cardBg: "rgba(15,23,42,0.55)",
  },
];

const INITIAL_SLIDES: CarouselSlide[] = [
  {
    id: "sl-1",
    kicker: "BÍ QUYẾT BÁN HÀNG 2026",
    headline: "5 Lý Do Khách Xem Rất Nhiều Nhưng Chưa Bấm Mua Hàng",
    body: "Vuốt sang phải để xem lỗi số 4 — 80% chủ shop đang mất đơn ngay ở bước này.",
  },
  {
    id: "sl-2",
    kicker: "LỖI SỐ 01",
    headline: "3 Giây Đầu Không Nêu Rõ Nỗi Đau Khách Đang Gặp",
    body: "Đừng mở đầu bằng 'Xin chào mọi người'. Hãy đi thẳng vào kết quả hoặc vấn đề khiến khách phải dừng lại đọc tiếp.",
  },
  {
    id: "sl-3",
    kicker: "LỖI SỐ 02",
    headline: "Thiếu Bằng Chứng Thực Tế & Ảnh Cận Cảnh Sản Phẩm",
    body: "Khách online mua bằng niềm tin. Một bức ảnh thật kèm so sánh Trước / Sau luôn mạnh gấp 3 lần lời quảng cáo hoa mỹ.",
  },
  {
    id: "sl-4",
    kicker: "LỖI SỐ 03",
    headline: "Báo Giá Chậm Quá 5 Phút Khiến Khách Nguội Cảm Xúc",
    body: "Chuẩn bị sẵn bộ câu trả lời nhanh + mã VietQR để chốt đơn ngay trong lúc khách đang hứng thú nhất.",
  },
  {
    id: "sl-5",
    kicker: "HÀNH ĐỘNG NGAY",
    headline: "Lưu Bài Viết & Nhận Trọn Bộ Mẫu Kịch Bản Miễn Phí",
    body: "Nhắn tin ngay chữ 'QUÀ TẶNG' hoặc bấm Link trên trang cá nhân để nhận ưu đãi hôm nay!",
  },
];

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawSlideToCanvas(
  canvas: HTMLCanvasElement,
  slide: CarouselSlide,
  index: number,
  total: number,
  themeId: CarouselThemeId,
  ratio: CarouselRatio,
  brandName: string,
  handleText: string,
) {
  const width = 1080;
  const height = ratio === "4:5" ? 1350 : 1080;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const theme = THEMES.find((t) => t.id === themeId) || THEMES[0];
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, theme.bg1);
  grad.addColorStop(1, theme.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative geometry
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, 0, width, 16);

  const pad = 88;
  // Top header row: Brand & Slide counter
  ctx.fillStyle = theme.muted;
  ctx.font = "700 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText((brandName || "SocialFlow").toUpperCase(), pad, 108);

  ctx.textAlign = "right";
  ctx.font = "700 28px 'JetBrains Mono', monospace";
  ctx.fillText(
    `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
    width - pad,
    108,
  );

  // Thin divider
  ctx.strokeStyle = theme.muted;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, 136);
  ctx.lineTo(width - pad, 136);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Kicker label
  const isCover = index === 0;
  const isLast = index === total - 1;
  let y = isCover ? height * 0.28 : height * 0.24;

  ctx.textAlign = "left";
  ctx.fillStyle = theme.accent;
  ctx.font = "800 30px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText((slide.kicker || `TRANG ${index + 1}`).toUpperCase().slice(0, 36), pad, y);
  y += 66;

  // Main headline
  const headSize = isCover ? 74 : 60;
  ctx.fillStyle = theme.text;
  ctx.font = `800 ${headSize}px 'Plus Jakarta Sans', system-ui, sans-serif`;
  const headLines = wrapCanvasText(ctx, slide.headline || "Tiêu đề nổi bật", width - pad * 2).slice(0, 5);
  for (const line of headLines) {
    ctx.fillText(line, pad, y);
    y += Math.round(headSize * 1.2);
  }

  y += 28;
  // Accent bar under headline
  ctx.fillStyle = theme.accent;
  ctx.fillRect(pad, y, 120, 8);
  y += 58;

  // Body prose
  const bodySize = 36;
  ctx.fillStyle = theme.muted;
  ctx.font = `500 ${bodySize}px 'Plus Jakarta Sans', system-ui, sans-serif`;
  const bodyLines = wrapCanvasText(ctx, slide.body || "", width - pad * 2).slice(0, 7);
  for (const line of bodyLines) {
    ctx.fillText(line, pad, y);
    y += Math.round(bodySize * 1.48);
  }

  // Bottom footer bar: handle + swipe cue
  const footY = height - 82;
  ctx.strokeStyle = theme.muted;
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.moveTo(pad, footY - 46);
  ctx.lineTo(width - pad, footY - 46);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = theme.muted;
  ctx.font = "600 26px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(handleText || "@socialflow.vn", pad, footY);

  ctx.fillStyle = theme.accent;
  ctx.font = "700 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(isLast ? "Lưu & Chia sẻ ngay ★" : "Vuốt sang tiếp →", width - pad, footY);
}

export function CarouselStudioTab({ lang }: CarouselStudioTabProps) {
  const brand = loadWhiteLabelBrandConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [slides, setSlides] = useState<CarouselSlide[]>(INITIAL_SLIDES);
  const [activeIdx, setActiveIdx] = useState(0);
  const [themeId, setThemeId] = useState<CarouselThemeId>("minimal-light");
  const [ratio, setRatio] = useState<CarouselRatio>("4:5");
  const [brandName, setBrandName] = useState(brand.enabled ? brand.brandName : "SocialFlow");
  const [handleText, setHandleText] = useState("@socialflow.vn · Lưu lại dùng ngay");
  const [bulkText, setBulkText] = useState("");
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const safeIdx = Math.min(activeIdx, Math.max(0, slides.length - 1));
  const currentSlide = slides[safeIdx] || slides[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !currentSlide) return;
    drawSlideToCanvas(canvas, currentSlide, safeIdx, slides.length, themeId, ratio, brandName, handleText);
  }, [currentSlide, safeIdx, slides.length, themeId, ratio, brandName, handleText]);

  const handleUpdateSlide = (patch: Partial<CarouselSlide>) => {
    setSlides((prev) => prev.map((s, i) => (i === safeIdx ? { ...s, ...patch } : s)));
  };

  const handleAddSlide = () => {
    const next: CarouselSlide = {
      id: `sl-${Date.now()}`,
      kicker: `Ý CHÍNH #${slides.length}`,
      headline: "Tiêu đề ngắn gọn đánh thẳng vào lợi ích",
      body: "Viết 2–3 dòng giải thích rõ ràng, dễ đọc trên điện thoại.",
    };
    setSlides((prev) => [...prev, next]);
    setActiveIdx(slides.length);
  };

  const handleParseBulkBullets = () => {
    const rawLines = bulkText
      .split(/\n+/)
      .map((l) => l.replace(/^[\d.\-*•\s]+/, "").trim())
      .filter(Boolean);
    if (rawLines.length === 0) return;
    const generated: CarouselSlide[] = rawLines.slice(0, 10).map((line, i) => {
      const parts = line.split(/[:—-]\s+/);
      return {
        id: `sl-bulk-${Date.now()}-${i}`,
        kicker: i === 0 ? "CHỦ ĐỀ NỔI BẬT" : i === rawLines.length - 1 ? "KÊU GỌI HÀNH ĐỘNG" : `BƯỚC 0${i}`,
        headline: parts[0] || line,
        body: parts.slice(1).join(" — ") || "Áp dụng ngay hôm nay để thấy kết quả rõ rệt trên kênh của bạn.",
      };
    });
    setSlides(generated);
    setActiveIdx(0);
    setBulkText("");
  };

  const handleDownloadSingle = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `carousel-slide-${String(safeIdx + 1).padStart(2, "0")}.png`;
    a.click();
  };

  const handleDownloadAllSlides = () => {
    const offscreen = document.createElement("canvas");
    slides.forEach((sl, idx) => {
      window.setTimeout(() => {
        drawSlideToCanvas(offscreen, sl, idx, slides.length, themeId, ratio, brandName, handleText);
        const a = document.createElement("a");
        a.href = offscreen.toDataURL("image/png");
        a.download = `carousel-slide-${String(idx + 1).padStart(2, "0")}.png`;
        a.click();
      }, idx * 240);
    });
    setExportStatus(`Đang tải trọn bộ ${slides.length} ảnh Carousel chuẩn HD (.PNG)...`);
    window.setTimeout(() => setExportStatus(null), 3500);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {lang === "vi" ? "Trình Tạo Ảnh Carousel Nhiều Trang (Nội Bộ 0đ)" : "Multi-Slide Carousel Studio"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tự dàn trang 5–10 ảnh chuẩn 1080×1350 cho TikTok Photo Mode, Facebook & Instagram — tải 1 chạm cả bộ PNG.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(["4:5", "1:1"] as CarouselRatio[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRatio(r)}
                className={`min-h-[34px] px-2.5 text-xs font-mono font-semibold rounded-md ${
                  ratio === r
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleDownloadAllSlides}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải cả {slides.length} trang (.PNG)</span>
          </button>
        </div>
      </div>

      {exportStatus && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 font-medium">
          {exportStatus}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Controls (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          {/* Theme & Brand Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Bảng màu thiết kế
              </label>
              <select
                value={themeId}
                onChange={(e) => setThemeId(e.target.value as CarouselThemeId)}
                className="w-full min-h-[38px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                {THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nameVi}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Tên thương hiệu (Góc trên)
              </label>
              <input
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="w-full min-h-[38px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Kênh / Handle (Chân trang)
              </label>
              <input
                type="text"
                value={handleText}
                onChange={(e) => setHandleText(e.target.value)}
                className="w-full min-h-[38px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          {/* Slide Selector Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {slides.map((sl, i) => (
              <button
                key={sl.id}
                type="button"
                onClick={() => setActiveIdx(i)}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-mono font-semibold rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
                  i === safeIdx
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                }`}
              >
                Trang {i + 1}
              </button>
            ))}
            <button
              type="button"
              onClick={handleAddSlide}
              className="min-h-[36px] px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm trang</span>
            </button>
          </div>

          {/* Active Slide Editor */}
          {currentSlide && (
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Chỉnh sửa Trang {safeIdx + 1} / {slides.length}
                </span>
                {slides.length > 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSlides((prev) => prev.filter((_, i) => i !== safeIdx));
                      setActiveIdx(Math.max(0, safeIdx - 1));
                    }}
                    className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa trang này</span>
                  </button>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Nhãn mở đầu (Kicker)
                </label>
                <input
                  type="text"
                  value={currentSlide.kicker}
                  onChange={(e) => handleUpdateSlide({ kicker: e.target.value })}
                  className="w-full min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Tiêu đề lớn trên trang
                </label>
                <input
                  type="text"
                  value={currentSlide.headline}
                  onChange={(e) => handleUpdateSlide({ headline: e.target.value })}
                  className="w-full min-h-[40px] px-3 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Nội dung diễn giải
                </label>
                <textarea
                  rows={3}
                  value={currentSlide.body}
                  onChange={(e) => handleUpdateSlide({ body: e.target.value })}
                  className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* Quick Bulk Generator from Bullets */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <label className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Dán nhanh 5–8 gạch đầu dòng để tách thành cả bộ Carousel</span>
            </label>
            <textarea
              rows={3}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={"Mỗi dòng 1 trang (Tiêu đề: Nội dung)...\nVD: 3 Bí quyết chọn nguyên liệu sạch: Xem kỹ nguồn gốc và hạn dùng..."}
              className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <button
              type="button"
              onClick={handleParseBulkBullets}
              disabled={!bulkText.trim()}
              className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 disabled:opacity-50 rounded-lg"
            >
              Tự chia trang Carousel ngay
            </button>
          </div>
        </div>

        {/* Right Live Preview Canvas (5 cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-600" />
              <span>Xem trước Trang {safeIdx + 1}/{slides.length}</span>
            </span>
            <button
              type="button"
              onClick={handleDownloadSingle}
              className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Tải trang này</span>
            </button>
          </div>
          <div className="bg-slate-950 rounded-xl p-3 flex justify-center">
            <canvas
              ref={canvasRef}
              className="w-full max-w-[320px] h-auto rounded-lg shadow-md"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
