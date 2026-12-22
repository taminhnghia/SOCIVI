import React, { useEffect, useRef, useState } from "react";
import { Download, EyeOff, MessageSquareQuote, RotateCcw, SplitSquareHorizontal, Star, Upload } from "lucide-react";
import { STUDIO_ASSETS } from "../data/seedData";
import type { Language } from "../types/app";
import { loadWhiteLabelBrandConfig } from "../utils/brandConfig";

interface BeforeAfterFeedbackStudioTabProps {
  lang: Language;
}

type StudioMode = "before-after" | "feedback-card";
type SplitDirection = "horizontal" | "vertical";
type AspectChoice = "1:1" | "4:5" | "9:16";

interface BlurBox {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

function getCanvasSize(aspect: AspectChoice): { w: number; h: number } {
  if (aspect === "4:5") return { w: 1080, h: 1350 };
  if (aspect === "9:16") return { w: 1080, h: 1920 };
  return { w: 1080, h: 1080 };
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, "");
  if (digits.length < 7) return digits;
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

function maskName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return name;
  return `${parts[0]} ${parts
    .slice(1, -1)
    .map(() => "***")
    .join(" ")} ${parts[parts.length - 1]}`.replace(/\s+/g, " ");
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
) {
  const srcRatio = img.width / img.height;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (srcRatio > dstRatio) {
    sw = img.height * dstRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / dstRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function BeforeAfterFeedbackStudioTab({ lang }: BeforeAfterFeedbackStudioTabProps) {
  const brand = loadWhiteLabelBrandConfig();
  const [mode, setMode] = useState<StudioMode>("before-after");
  const [aspect, setAspect] = useState<AspectChoice>("1:1");

  // Before/After state
  const [beforeSrc, setBeforeSrc] = useState<string>(STUDIO_ASSETS.hanoiAlley);
  const [afterSrc, setAfterSrc] = useState<string>(STUDIO_ASSETS.saigonCoffee);
  const [splitDir, setSplitDir] = useState<SplitDirection>("horizontal");
  const [splitPct, setSplitPct] = useState<number>(50);
  const [beforeLabel, setBeforeLabel] = useState<string>("TRƯỚC");
  const [afterLabel, setAfterLabel] = useState<string>("SAU 14 NGÀY");
  const [headline, setHeadline] = useState<string>("Khác biệt rõ rệt ngay từ lần trải nghiệm đầu tiên");

  // Feedback card state
  const [customerName, setCustomerName] = useState<string>("Chị Nguyễn Thanh Thảo");
  const [customerPhone, setCustomerPhone] = useState<string>("0908123456");
  const [customerChannel, setCustomerChannel] = useState<string>("Khách mua qua Zalo OA");
  const [productUsed, setProductUsed] = useState<string>("Combo Đặc Sản Rang Mộc 1kg");
  const [rating, setRating] = useState<number>(5);
  const [quoteText, setQuoteText] = useState<string>(
    "Mở túi ra thơm nức cả phòng, pha phin đậm vị mà không bị chua gắt. Giao hàng siêu nhanh, đóng gói cẩn thận, tháng sau mình đặt thêm 3 gói biếu đối tác!",
  );
  const [autoMaskPrivacy, setAutoMaskPrivacy] = useState<boolean>(true);
  const [chatScreenshotSrc, setChatScreenshotSrc] = useState<string | null>(null);
  const [blurBoxes, setBlurBoxes] = useState<BlurBox[]>([]);
  const [isDrawingBlur, setIsDrawingBlur] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [feedbackTheme, setFeedbackTheme] = useState<"light" | "dark" | "warm">("light");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const beforeImgRef = useRef<HTMLImageElement | null>(null);
  const afterImgRef = useRef<HTMLImageElement | null>(null);
  const screenshotImgRef = useRef<HTMLImageElement | null>(null);
  const [renderTick, setRenderTick] = useState<number>(0);

  // Load images cleanly
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      beforeImgRef.current = img;
      setRenderTick((t) => t + 1);
    };
    img.src = beforeSrc;
  }, [beforeSrc]);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      afterImgRef.current = img;
      setRenderTick((t) => t + 1);
    };
    img.src = afterSrc;
  }, [afterSrc]);

  useEffect(() => {
    if (!chatScreenshotSrc) {
      screenshotImgRef.current = null;
      setRenderTick((t) => t + 1);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      screenshotImgRef.current = img;
      setRenderTick((t) => t + 1);
    };
    img.src = chatScreenshotSrc;
  }, [chatScreenshotSrc]);

  // Draw Canvas live
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = getCanvasSize(aspect);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const brandTitle = brand.brandName || "SocialFlow Studio";
    const hotline = brand.hotline || "0909 000 888";

    if (mode === "before-after") {
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(0, 0, w, h);

      const headerH = 140;
      const footerH = 100;
      const mediaY = headerH;
      const mediaH = h - headerH - footerH;

      // Top header band
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(0, 0, w, headerH);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 40px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const headlineLines = wrapLines(ctx, headline || "So sánh kết quả thực tế", w - 96).slice(0, 2);
      headlineLines.forEach((line, idx) => {
        const yPos = headerH / 2 + (idx - (headlineLines.length - 1) / 2) * 48;
        ctx.fillText(line, w / 2, yPos);
      });

      const bImg = beforeImgRef.current;
      const aImg = afterImgRef.current;

      if (splitDir === "horizontal") {
        const splitX = Math.round((w * splitPct) / 100);
        if (bImg) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, mediaY, splitX, mediaH);
          ctx.clip();
          drawCoverImage(ctx, bImg, 0, mediaY, w, mediaH);
          ctx.restore();
        }
        if (aImg) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(splitX, mediaY, w - splitX, mediaH);
          ctx.clip();
          drawCoverImage(ctx, aImg, 0, mediaY, w, mediaH);
          ctx.restore();
        }

        // Crisp center divider
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(splitX - 4, mediaY, 8, mediaH);

        // Labels with contrast scrim
        ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
        ctx.fillRect(28, mediaY + 28, Math.max(160, ctx.measureText(beforeLabel).width + 44), 56);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "700 28px 'Plus Jakarta Sans', sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(beforeLabel, 50, mediaY + 56);

        const afterBoxW = Math.max(180, ctx.measureText(afterLabel).width + 48);
        ctx.fillStyle = "rgba(5, 150, 105, 0.92)";
        ctx.fillRect(w - afterBoxW - 28, mediaY + 28, afterBoxW, 56);
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "right";
        ctx.fillText(afterLabel, w - 50, mediaY + 56);
      } else {
        const splitY = mediaY + Math.round((mediaH * splitPct) / 100);
        if (bImg) {
          drawCoverImage(ctx, bImg, 0, mediaY, w, splitY - mediaY);
        }
        if (aImg) {
          drawCoverImage(ctx, aImg, 0, splitY, w, mediaY + mediaH - splitY);
        }
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, splitY - 4, w, 8);

        ctx.font = "700 28px 'Plus Jakarta Sans', sans-serif";
        ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
        ctx.fillRect(28, mediaY + 24, Math.max(160, ctx.measureText(beforeLabel).width + 44), 52);
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "left";
        ctx.fillText(beforeLabel, 50, mediaY + 50);

        ctx.fillStyle = "rgba(5, 150, 105, 0.92)";
        ctx.fillRect(28, splitY + 24, Math.max(180, ctx.measureText(afterLabel).width + 48), 52);
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(afterLabel, 50, splitY + 50);
      }

      // Footer bar
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(0, h - footerH, w, footerH);
      ctx.fillStyle = "#E2E8F0";
      ctx.font = "600 26px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(brandTitle, 40, h - footerH / 2);
      ctx.fillStyle = "#94A3B8";
      ctx.textAlign = "right";
      ctx.fillText(`Hotline: ${hotline}`, w - 40, h - footerH / 2);
      return;
    }

    // FEEDBACK CARD MODE
    const palette =
      feedbackTheme === "dark"
        ? { bg: "#0B1120", card: "#1E293B", text: "#F8FAFC", muted: "#94A3B8", accent: "#F59E0B", border: "#334155" }
        : feedbackTheme === "warm"
          ? { bg: "#FEF3C7", card: "#FFFFFF", text: "#1C1917", muted: "#57534E", accent: "#D97706", border: "#FDE68A" }
          : { bg: "#F1F5F9", card: "#FFFFFF", text: "#0F172A", muted: "#475569", accent: "#2563EB", border: "#E2E8F0" };

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, w, h);

    // Card frame
    const pad = 64;
    const cardW = w - pad * 2;
    const cardH = h - pad * 2;
    ctx.fillStyle = palette.card;
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(pad, pad, cardW, cardH, 32);
    ctx.fill();
    ctx.stroke();

    // Top stars & title
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#F59E0B";
    ctx.font = "700 44px sans-serif";
    ctx.fillText("★".repeat(rating) + "☆".repeat(5 - rating), pad + 56, pad + 56);

    ctx.fillStyle = palette.muted;
    ctx.font = "600 26px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("ĐÁNH GIÁ THỰC TẾ TỪ KHÁCH HÀNG", pad + 56, pad + 118);

    const shot = screenshotImgRef.current;
    if (shot) {
      // Draw chat screenshot in center with manual privacy blur boxes
      const imgBoxX = pad + 56;
      const imgBoxY = pad + 178;
      const imgBoxW = cardW - 112;
      const imgBoxH = cardH - 420;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(imgBoxX, imgBoxY, imgBoxW, imgBoxH, 20);
      ctx.clip();
      drawCoverImage(ctx, shot, imgBoxX, imgBoxY, imgBoxW, imgBoxH);
      ctx.restore();

      // Apply privacy blur rectangles
      for (const box of blurBoxes) {
        const bx = box.xPct * w;
        const by = box.yPct * h;
        const bw = box.wPct * w;
        const bh = box.hPct * h;
        ctx.save();
        ctx.fillStyle = "#1E293B";
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 8);
        ctx.fill();
        ctx.fillStyle = "#94A3B8";
        ctx.font = "600 20px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        if (bw > 70 && bh > 26) {
          ctx.fillText("ĐÃ CHE", bx + bw / 2, by + bh / 2);
        }
        ctx.restore();
      }
    } else {
      // Pure typographic editorial quote layout
      ctx.fillStyle = palette.text;
      ctx.font = "600 40px 'Plus Jakarta Sans', sans-serif";
      const lines = wrapLines(ctx, `“${quoteText}”`, cardW - 112).slice(0, 8);
      let yCursor = pad + 210;
      for (const line of lines) {
        ctx.fillText(line, pad + 56, yCursor);
        yCursor += 58;
      }
    }

    // Customer attribution & product block at bottom of card
    const bottomY = pad + cardH - 200;
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad + 56, bottomY);
    ctx.lineTo(pad + cardW - 56, bottomY);
    ctx.stroke();

    const displayCustomer = autoMaskPrivacy ? maskName(customerName) : customerName;
    const displayPhone = autoMaskPrivacy ? maskPhone(customerPhone) : customerPhone;

    ctx.textAlign = "left";
    ctx.fillStyle = palette.text;
    ctx.font = "700 32px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(displayCustomer, pad + 56, bottomY + 28);

    ctx.fillStyle = palette.muted;
    ctx.font = "500 24px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(`${displayPhone} · ${customerChannel}`, pad + 56, bottomY + 72);
    ctx.fillText(`Sản phẩm: ${productUsed}`, pad + 56, bottomY + 110);

    ctx.textAlign = "right";
    ctx.fillStyle = palette.accent;
    ctx.font = "700 26px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(brandTitle, pad + cardW - 56, bottomY + 72);
    ctx.fillStyle = palette.muted;
    ctx.font = "500 22px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(hotline, pad + cardW - 56, bottomY + 110);
  }, [
    mode,
    aspect,
    splitDir,
    splitPct,
    beforeLabel,
    afterLabel,
    headline,
    customerName,
    customerPhone,
    customerChannel,
    productUsed,
    rating,
    quoteText,
    autoMaskPrivacy,
    blurBoxes,
    feedbackTheme,
    brand.brandName,
    brand.hotline,
    renderTick,
  ]);

  const handleUploadFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (src: string) => void,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setter(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const getRelativePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== "feedback-card" || !chatScreenshotSrc) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getRelativePointer(e);
    setDragStart(pt);
    setIsDrawingBlur(true);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingBlur || !dragStart) return;
    const end = getRelativePointer(e);
    const xPct = Math.min(dragStart.x, end.x);
    const yPct = Math.min(dragStart.y, end.y);
    const wPct = Math.abs(end.x - dragStart.x);
    const hPct = Math.abs(end.y - dragStart.y);
    if (wPct > 0.02 && hPct > 0.015) {
      setBlurBoxes((prev) => [...prev, { xPct, yPct, wPct, hPct }]);
    }
    setIsDrawingBlur(false);
    setDragStart(null);
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `${mode}-${aspect.replace(":", "x")}-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <div className="space-y-5">
      {/* Top Mode Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === "vi"
              ? "Studio Ảnh Trước–Sau & Feedback 5 Sao"
              : "Before/After & 5-Star Feedback Studio"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {lang === "vi"
              ? "Tạo ảnh so sánh kết quả hoặc khung Feedback tự động che SĐT/tên khách, xuất PNG sắc nét."
              : "Create split comparison visuals or privacy-masked customer testimonial cards offline."}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setMode("before-after")}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === "before-after"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <SplitSquareHorizontal className="w-3.5 h-3.5" />
            <span>Trước – Sau</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("feedback-card")}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === "feedback-card"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <MessageSquareQuote className="w-3.5 h-3.5" />
            <span>Feedback 5 Sao</span>
          </button>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Controls Column */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Tỷ lệ xuất ảnh</span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(["1:1", "4:5", "9:16"] as AspectChoice[]).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspect(ratio)}
                  className={`min-h-[36px] px-3 text-xs font-medium rounded-md ${
                    aspect === ratio
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          {mode === "before-after" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Ảnh TRƯỚC</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadFile(e, setBeforeSrc)}
                  />
                </label>
                <label className="min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/30 border border-dashed border-emerald-300 dark:border-emerald-700 rounded-lg cursor-pointer hover:bg-emerald-50">
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Ảnh SAU</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadFile(e, setAfterSrc)}
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Tiêu đề kết quả</span>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Nhãn ảnh 1</span>
                  <input
                    type="text"
                    value={beforeLabel}
                    onChange={(e) => setBeforeLabel(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Nhãn ảnh 2</span>
                  <input
                    type="text"
                    value={afterLabel}
                    onChange={(e) => setAfterLabel(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-600 dark:text-slate-400">Kiểu chia khung</span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setSplitDir("horizontal")}
                    className={`min-h-[36px] px-3 text-xs font-medium rounded-md ${
                      splitDir === "horizontal"
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    Trái / Phải
                  </button>
                  <button
                    type="button"
                    onClick={() => setSplitDir("vertical")}
                    className={`min-h-[36px] px-3 text-xs font-medium rounded-md ${
                      splitDir === "vertical"
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    Trên / Dưới
                  </button>
                </div>
              </div>

              <label className="block space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">Vị trí đường chia</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">{splitPct}%</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={80}
                  value={splitPct}
                  onChange={(e) => setSplitPct(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-600 dark:text-slate-400">Tông màu thẻ</span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  {(
                    [
                      { id: "light", label: "Sáng" },
                      { id: "warm", label: "Ấm" },
                      { id: "dark", label: "Tối" },
                    ] as const
                  ).map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setFeedbackTheme(th.id)}
                      className={`min-h-[36px] px-3 text-xs font-medium rounded-md ${
                        feedbackTheme === th.id
                          ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          : "text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {th.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600 dark:text-slate-400">Số sao đánh giá</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`${star} sao`}
                      className="p-1.5"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          star <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-300 dark:text-slate-700"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Tên khách hàng</span>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600 dark:text-slate-400">SĐT khách</span>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-1.5 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                  />
                </label>
              </div>

              <label className="flex items-center justify-between gap-2 py-2 px-3 bg-slate-50 dark:bg-slate-800 rounded-lg cursor-pointer">
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <EyeOff className="w-3.5 h-3.5 text-blue-600" />
                  Tự động ẩn SĐT & tên khách bảo mật
                </span>
                <input
                  type="checkbox"
                  checked={autoMaskPrivacy}
                  onChange={(e) => setAutoMaskPrivacy(e.target.checked)}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Sản phẩm / Nguồn đánh giá</span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={productUsed}
                    onChange={(e) => setProductUsed(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                  />
                  <input
                    type="text"
                    value={customerChannel}
                    onChange={(e) => setCustomerChannel(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                  />
                </div>
              </label>

              {!chatScreenshotSrc && (
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Nội dung lời khen</span>
                  <textarea
                    rows={3}
                    value={quoteText}
                    onChange={(e) => setQuoteText(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                  />
                </label>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{chatScreenshotSrc ? "Đổi ảnh chụp tin nhắn" : "Tải ảnh chụp Zalo/Inbox"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      setBlurBoxes([]);
                      handleUploadFile(e, (src) => setChatScreenshotSrc(src));
                    }}
                  />
                </label>
                {chatScreenshotSrc && (
                  <>
                    <button
                      type="button"
                      onClick={() => setBlurBoxes([])}
                      className="min-h-[40px] inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Xóa ô che ({blurBoxes.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setChatScreenshotSrc(null);
                        setBlurBoxes([]);
                      }}
                      className="min-h-[40px] px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                    >
                      Dùng thẻ chữ
                    </button>
                  </>
                )}
              </div>
              {chatScreenshotSrc && (
                <p className="text-[11px] text-blue-700 dark:text-blue-400">
                  Mẹo: Dùng ngón tay hoặc chuột kéo trực tiếp lên ảnh xem trước bên phải để vẽ khung che SĐT / tên khách!
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleDownloadPng}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Tải ảnh HD (.PNG) đăng ngay</span>
          </button>
        </div>

        {/* Live Canvas Preview */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col items-center justify-center space-y-3">
          <div className="w-full max-w-[460px] mx-auto">
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerUp={handleCanvasPointerUp}
              className={`w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 touch-none ${
                mode === "feedback-card" && chatScreenshotSrc ? "cursor-crosshair" : ""
              }`}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Độ phân giải xuất: {getCanvasSize(aspect).w} × {getCanvasSize(aspect).h}px · Đóng dấu thương hiệu tự động
          </p>
        </div>
      </div>
    </div>
  );
}
