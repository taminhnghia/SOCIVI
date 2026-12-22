// 100% Client-Side HTML5 Canvas + MediaRecorder Pro Video Renderer ($0 Cost)
// Supports ARBITRARY / CUSTOM VIDEO DURATION (5s, 30s, 60s, 300s, or full uploaded video length)
// Powers all 6 Video Creation Modes + Instant Live Canvas Preview + AbortSignal Cancellation + Synced SRT Export:
// 1. Photos Slideshow (crossfade + Ken Burns + auto-loop to any target duration)
// 2. Uploaded Video + Subtitles & Voiceover (full length or custom duration + optional original audio)
// 3. AI Motion Clip from Still Image (arbitrary duration + parallax/bokeh/shimmer)
// 4. Long Video Clipper (extract any custom start..end segment at full length)
// 5. Foreign Video Vietnamese Dubbing (bottom subtitle cover bar + custom duration)
// 6. Batch Clip Mixer (Hook × Product × CTA looped/trimmed cleanly to target duration)

export type VideoAspectRatio = "9:16" | "1:1" | "16:9";
export type VideoGraphicTemplate =
  | "clean"
  | "product-card"
  | "neon-close"
  | "pop-magazine"
  | "tet-festive";
export type AnimateMotionPreset =
  | "zoom-in"
  | "zoom-out"
  | "pan-left"
  | "parallax-breath"
  | "golden-shimmer";
export type SubtitlePosition = "bottom" | "middle" | "top";
export type SubtitleSize = "sm" | "md" | "lg";
export type VideoColorFilter =
  | "none"
  | "warm-fnb"
  | "fresh-beauty"
  | "cinema-film"
  | "crisp-sale"
  | "vintage-mood"
  | "high-contrast"
  | "cool-tech"
  | "golden-hour"
  | "bw-editorial";
export type VideoTransitionStyle = "crossfade" | "slide-left" | "zoom-punch" | "flash-beat";

export const VIDEO_COLOR_FILTERS: Array<{
  id: VideoColorFilter;
  labelVi: string;
  cssFilter: string;
}> = [
  { id: "none", labelVi: "Màu gốc tự nhiên", cssFilter: "none" },
  { id: "warm-fnb", labelVi: "Ấm áp F&B / Đồ ăn", cssFilter: "contrast(1.08) saturate(1.24) sepia(0.14) brightness(1.03)" },
  { id: "fresh-beauty", labelVi: "Trong trẻo Mỹ phẩm", cssFilter: "brightness(1.08) contrast(1.04) saturate(1.12)" },
  { id: "cinema-film", labelVi: "Điện ảnh Phim nhựa", cssFilter: "contrast(1.16) saturate(0.92) sepia(0.1) brightness(0.96)" },
  { id: "crisp-sale", labelVi: "Nét căng Bán hàng", cssFilter: "contrast(1.15) saturate(1.28) brightness(1.04)" },
  { id: "golden-hour", labelVi: "Nắng chiều Golden Hour", cssFilter: "sepia(0.24) saturate(1.3) brightness(1.05) contrast(1.06)" },
  { id: "cool-tech", labelVi: "Lạnh hiện đại Tech", cssFilter: "contrast(1.1) saturate(0.95) hue-rotate(-8deg) brightness(1.02)" },
  { id: "vintage-mood", labelVi: "Retro Hoài niệm", cssFilter: "sepia(0.35) contrast(0.96) brightness(0.98) saturate(0.88)" },
  { id: "high-contrast", labelVi: "Tương phản cao Pop", cssFilter: "contrast(1.28) saturate(1.18)" },
  { id: "bw-editorial", labelVi: "Đen trắng Nghệ thuật", cssFilter: "grayscale(1) contrast(1.18) brightness(1.04)" },
];

export function resolveCanvasFilter(filter?: VideoColorFilter): string {
  if (!filter || filter === "none") return "none";
  return VIDEO_COLOR_FILTERS.find((f) => f.id === filter)?.cssFilter || "none";
}

export interface VideoRenderOptions {
  aspectRatio: VideoAspectRatio;
  template: VideoGraphicTemplate;
  colorFilter?: VideoColorFilter;
  transitionStyle?: VideoTransitionStyle;
  hookHeadline?: string;
  priceTag?: string;
  ctaFooter?: string;
  subtitleLines: string[];
  subtitlePosition?: SubtitlePosition;
  subtitleSize?: SubtitleSize;
  brandName?: string;
  overlayLogoUrl?: string | null;
  overlayQrDataUrl?: string | null;
  overlayQrLabel?: string;
  includeBrandOutro?: boolean;
  outroTitle?: string;
  outroSubtitle?: string;
  applyWatermark: boolean;
  includeAmbientBgm?: boolean;
  autoDuckBgm?: boolean;
  bgmMood?: "lofi-chill" | "upbeat-sale" | "acoustic-warm" | "cinematic-epic";
  bgmFileUrl?: string | null;
  audioFileUrl?: string | null;
  hideBottomForeignSub?: boolean;
  keepOriginalVideoAudio?: boolean;
  signal?: AbortSignal;
  onProgress?: (pct: number, elapsedSec: number, totalSec: number) => void;
}

export function formatDurationMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function getDimensionsForAspect(ratio: VideoAspectRatio): { width: number; height: number } {
  if (ratio === "1:1") return { width: 720, height: 720 };
  if (ratio === "16:9") return { width: 1280, height: 720 };
  return { width: 720, height: 1280 };
}

/** Reads metadata duration (in seconds) of a local video Blob/Object URL without decoding frames. */
export function probeVideoDurationSec(videoUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    v.playsInline = true;
    const done = (dur: number) => {
      v.src = "";
      resolve(Number.isFinite(dur) && dur > 0 ? dur : 15);
    };
    v.onloadedmetadata = () => done(v.duration);
    v.onerror = () => done(15);
    v.src = videoUrl;
  });
}

/** Generates a standard .SRT subtitle file calibrated to the exact chosen video duration. */
export function buildSyncedSrtText(subtitleLines: string[], totalDurationSec: number): string {
  const lines = subtitleLines.map((s) => s.trim()).filter(Boolean);
  if (!lines.length) return "";
  const safeDur = Math.max(2, totalDurationSec);
  const secPerLine = safeDur / lines.length;
  const fmt = (sec: number) => {
    const whole = Math.floor(sec);
    const ms = Math.round((sec - whole) * 1000);
    const hh = String(Math.floor(whole / 3600)).padStart(2, "0");
    const mm = String(Math.floor((whole % 3600) / 60)).padStart(2, "0");
    const ss = String(whole % 60).padStart(2, "0");
    return `${hh}:${mm}:${ss},${String(ms).padStart(3, "0")}`;
  };
  return lines
    .map((line, i) => {
      const start = i * secPerLine;
      const end = Math.min(safeDur, (i + 1) * secPerLine - 0.05);
      return `${i + 1}\n${fmt(start)} --> ${fmt(Math.max(start + 0.5, end))}\n${line}\n`;
    })
    .join("\n");
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "video/webm";
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c)) || "video/webm";
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

function drawCoverSource(
  ctx: CanvasRenderingContext2D,
  src: HTMLImageElement | HTMLVideoElement,
  srcW: number,
  srcH: number,
  canvasW: number,
  canvasH: number,
  scale = 1,
  offsetX = 0,
  offsetY = 0,
  alpha = 1,
  colorFilter?: VideoColorFilter,
) {
  if (!srcW || !srcH) return;
  const srcRatio = srcW / srcH;
  const dstRatio = canvasW / canvasH;
  let drawW = canvasW;
  let drawH = canvasH;
  if (srcRatio > dstRatio) {
    drawH = canvasH;
    drawW = canvasH * srcRatio;
  } else {
    drawW = canvasW;
    drawH = canvasW / srcRatio;
  }
  drawW *= scale;
  drawH *= scale;
  const dx = (canvasW - drawW) / 2 + offsetX;
  const dy = (canvasH - drawH) / 2 + offsetY;
  ctx.save();
  ctx.globalAlpha = alpha;
  const cssFilter = resolveCanvasFilter(colorFilter);
  if (cssFilter !== "none" && "filter" in ctx) {
    ctx.filter = cssFilter;
  }
  ctx.drawImage(src, dx, dy, drawW, drawH);
  ctx.restore();
}

interface ResolvedOverlayImages {
  logoImg: HTMLImageElement | null;
  qrImg: HTMLImageElement | null;
}

async function preloadOverlayImages(opts: VideoRenderOptions): Promise<ResolvedOverlayImages> {
  let logoImg: HTMLImageElement | null = null;
  let qrImg: HTMLImageElement | null = null;
  if (opts.overlayLogoUrl) {
    try {
      logoImg = await loadImageElement(opts.overlayLogoUrl);
    } catch {
      logoImg = null;
    }
  }
  if (opts.overlayQrDataUrl) {
    try {
      qrImg = await loadImageElement(opts.overlayQrDataUrl);
    } catch {
      qrImg = null;
    }
  }
  return { logoImg, qrImg };
}

function drawBrandAndQrOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: VideoRenderOptions,
  overlays?: ResolvedOverlayImages,
  elapsedSec = 0,
  totalSec = 15,
) {
  // Brand Logo badge (top-right, below timestamp hairline)
  if (overlays?.logoImg) {
    const logoSize = Math.round(Math.min(w, h) * 0.105);
    const pad = 22;
    const lx = w - logoSize - pad;
    const ly = opts.applyWatermark ? 48 : 22;
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    drawRoundedRect(ctx, lx - 6, ly - 6, logoSize + 12, logoSize + 12, 14);
    ctx.fill();
    ctx.drawImage(overlays.logoImg, lx, ly, logoSize, logoSize);
    ctx.restore();
  }

  // Floating VietQR quick-order card (bottom-right above CTA)
  if (overlays?.qrImg) {
    const qrSize = Math.round(Math.min(w, h) * 0.165);
    const boxW = qrSize + 20;
    const boxH = qrSize + 44;
    const qx = w - boxW - 24;
    const qy = h - boxH - (opts.ctaFooter ? 92 : 34);
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
    drawRoundedRect(ctx, qx, qy, boxW, boxH, 14);
    ctx.fill();
    ctx.strokeStyle = "#2563EB";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.drawImage(overlays.qrImg, qx + 10, qy + 10, qrSize, qrSize);
    ctx.fillStyle = "#0F172A";
    ctx.font = "700 13px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText((opts.overlayQrLabel || "Quét chốt đơn").slice(0, 18), qx + boxW / 2, qy + qrSize + 32);
    ctx.restore();
  }

  // Branded Outro Ending Card (last 2.2 seconds if enabled & totalSec >= 6)
  if (opts.includeBrandOutro && totalSec >= 6 && elapsedSec >= totalSec - 2.2) {
    const outroP = Math.min(1, Math.max(0, (elapsedSec - (totalSec - 2.2)) / 0.45));
    ctx.save();
    ctx.globalAlpha = outroP;
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, "#0F172A");
    bgGrad.addColorStop(1, "#1E3A8A");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const centerY = h * 0.44;
    if (overlays?.logoImg) {
      const sz = Math.round(Math.min(w, h) * 0.18);
      ctx.fillStyle = "#FFFFFF";
      drawRoundedRect(ctx, (w - sz) / 2 - 10, centerY - sz - 34, sz + 20, sz + 20, 20);
      ctx.fill();
      ctx.drawImage(overlays.logoImg, (w - sz) / 2, centerY - sz - 24, sz, sz);
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    const titleSz = w < 800 ? 38 : 46;
    ctx.font = `800 ${titleSz}px 'Plus Jakarta Sans', system-ui, sans-serif`;
    ctx.fillText((opts.outroTitle || opts.brandName || "SocialFlow").slice(0, 28), w / 2, centerY + 18);

    ctx.fillStyle = "#BFDBFE";
    const subSz = w < 800 ? 22 : 26;
    ctx.font = `600 ${subSz}px 'Plus Jakarta Sans', system-ui, sans-serif`;
    ctx.fillText(
      (opts.outroSubtitle || opts.ctaFooter || "Cảm ơn bạn đã xem · Nhắn tin đặt ngay!").slice(0, 48),
      w / 2,
      centerY + 62,
    );

    if (overlays?.qrImg) {
      const qrBig = Math.round(Math.min(w, h) * 0.24);
      ctx.fillStyle = "#FFFFFF";
      drawRoundedRect(ctx, (w - qrBig) / 2 - 12, centerY + 94, qrBig + 24, qrBig + 24, 16);
      ctx.fill();
      ctx.drawImage(overlays.qrImg, (w - qrBig) / 2, centerY + 106, qrBig, qrBig);
    }
    ctx.restore();
  }
}

export function drawGraphicOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: VideoRenderOptions,
  currentSubtitle: string,
  progress01: number,
  elapsedSec = 0,
  totalSec = 15,
) {
  // Subtle dark scrim top & bottom for 4.5:1 text contrast
  const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.24);
  topGrad.addColorStop(0, "rgba(10, 15, 28, 0.72)");
  topGrad.addColorStop(1, "rgba(10, 15, 28, 0)");
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, w, h * 0.24);

  const botGrad = ctx.createLinearGradient(0, h * 0.62, 0, h);
  botGrad.addColorStop(0, "rgba(10, 15, 28, 0)");
  botGrad.addColorStop(1, "rgba(10, 15, 28, 0.88)");
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  // Optional frosted cover bar to mask foreign / Douyin bottom subtitles
  if (opts.hideBottomForeignSub) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    drawRoundedRect(ctx, w * 0.04, h * 0.74, w * 0.92, h * 0.16, 16);
    ctx.fill();
  }

  // Template decorative frame
  if (opts.template === "tet-festive") {
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = "#B91C1C";
    drawRoundedRect(ctx, 28, 28, Math.min(w - 56, 260), 46, 12);
    ctx.fill();
    ctx.fillStyle = "#FEF3C7";
    ctx.font = "700 22px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("ƯU ĐÃI MÙA LỄ TẾT", 46, 59);
  } else if (opts.template === "neon-close") {
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, w - 32, h - 32);
  } else if (opts.template === "pop-magazine") {
    ctx.fillStyle = "#FACC15";
    ctx.fillRect(0, 0, w, 12);
    ctx.fillRect(0, h - 12, w, 12);
  }

  // Top Hook Headline
  if (opts.hookHeadline?.trim()) {
    const headlineY = opts.template === "tet-festive" ? 96 : 48;
    const headFontSize = w < 800 ? 30 : 36;
    ctx.font = `800 ${headFontSize}px 'Plus Jakarta Sans', system-ui, sans-serif`;
    const headLines = wrapTextLines(ctx, opts.hookHeadline.trim(), w - 88);
    const lineH = headFontSize + 10;
    const boxH = headLines.length * lineH + 22;
    ctx.fillStyle =
      opts.template === "pop-magazine"
        ? "#FACC15"
        : opts.template === "neon-close"
          ? "rgba(14, 165, 233, 0.92)"
          : "rgba(15, 23, 42, 0.78)";
    drawRoundedRect(ctx, 36, headlineY, w - 72, boxH, 14);
    ctx.fill();

    ctx.fillStyle = opts.template === "pop-magazine" ? "#0F172A" : "#FFFFFF";
    ctx.textAlign = "center";
    headLines.forEach((line, idx) => {
      ctx.fillText(line, w / 2, headlineY + headFontSize + 8 + idx * lineH);
    });
  }

  // Product Price Card Overlay
  if (
    opts.priceTag?.trim() &&
    (opts.template === "product-card" ||
      opts.template === "tet-festive" ||
      opts.template === "neon-close")
  ) {
    const cardW = Math.min(w - 72, 340);
    const cardX = 36;
    const cardY = opts.subtitlePosition === "middle" ? h * 0.24 : h * 0.58;
    ctx.fillStyle = opts.template === "tet-festive" ? "#DC2626" : "#0F172A";
    drawRoundedRect(ctx, cardX, cardY, cardW, 74, 14);
    ctx.fill();
    ctx.strokeStyle = opts.template === "tet-festive" ? "#FBBF24" : "#3B82F6";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 16px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText((opts.brandName || "ƯU ĐÃI HÔM NAY").toUpperCase(), cardX + 18, cardY + 26);

    ctx.fillStyle = "#FDE047";
    ctx.font = "800 28px 'JetBrains Mono', monospace";
    ctx.fillText(opts.priceTag.trim(), cardX + 18, cardY + 58);
  }

  // Synced Animated Subtitle with Configurable Position & Font Size
  if (currentSubtitle.trim()) {
    const baseSize = w < 800 ? 28 : 32;
    const sizeMult = opts.subtitleSize === "sm" ? 0.85 : opts.subtitleSize === "lg" ? 1.18 : 1;
    const fontSize = Math.round(baseSize * sizeMult);
    ctx.font = `700 ${fontSize}px 'Plus Jakarta Sans', system-ui, sans-serif`;
    const subLines = wrapTextLines(ctx, currentSubtitle.trim(), w - 96);
    const lineH = fontSize + 12;
    const totalH = subLines.length * lineH + 26;

    let subY = h - totalH - (opts.ctaFooter ? 92 : 48);
    if (opts.subtitlePosition === "middle") {
      subY = (h - totalH) / 2;
    } else if (opts.subtitlePosition === "top") {
      subY = h * 0.26;
    }

    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    drawRoundedRect(ctx, 36, subY, w - 72, totalH, 14);
    ctx.fill();

    ctx.textAlign = "center";
    subLines.forEach((line, i) => {
      ctx.fillStyle = i === 0 ? "#FDE047" : "#FFFFFF";
      ctx.fillText(line, w / 2, subY + fontSize + 10 + i * lineH);
    });
  }

  // Bottom CTA Bar
  if (opts.ctaFooter?.trim()) {
    const ctaY = h - 72;
    ctx.fillStyle = opts.template === "tet-festive" ? "#B91C1C" : "#2563EB";
    drawRoundedRect(ctx, 36, ctaY, w - 72, 46, 12);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 20px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(opts.ctaFooter.trim(), w / 2, ctaY + 30);
  }

  // Top progress hairline + subtle timestamp
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.fillRect(0, 0, w, 5);
  ctx.fillStyle = "#38BDF8";
  ctx.fillRect(0, 0, w * Math.min(1, Math.max(0, progress01)), 5);

  if (totalSec > 0) {
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = "600 16px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText(`${formatDurationMmSs(elapsedSec)} / ${formatDurationMmSs(totalSec)}`, 20, 32);
  }

  // Trial Watermark (Auto-removed on paid Starter/Pro/Agency tiers)
  if (opts.applyWatermark) {
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
    ctx.font = "700 20px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("SocialFlow · Dùng thử", w - 24, 34);
    ctx.restore();
  }
}

/** Draws an instant static live preview onto an on-screen <canvas> so users verify framing, LUT filter, logo & QR in 0ms. */
export async function renderVideoPreviewFrame(
  canvas: HTMLCanvasElement,
  previewImageUrl: string | null,
  opts: VideoRenderOptions,
  totalSec: number,
): Promise<void> {
  const { width, height } = getDimensionsForAspect(opts.aspectRatio);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#0F172A";
  ctx.fillRect(0, 0, width, height);

  if (previewImageUrl) {
    try {
      const img = await loadImageElement(previewImageUrl);
      drawCoverSource(ctx, img, img.naturalWidth, img.naturalHeight, width, height, 1.03, 0, 0, 1, opts.colorFilter);
    } catch {
      // keep clean slate backdrop
    }
  } else {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#0F172A");
    grad.addColorStop(1, "#1E293B");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  const overlays = await preloadOverlayImages(opts);
  const firstSub = opts.subtitleLines[0] || "";
  drawGraphicOverlays(ctx, width, height, opts, firstSub, 0.35, Math.round(totalSec * 0.35), totalSec);
  drawBrandAndQrOverlays(ctx, width, height, opts, overlays, Math.round(totalSec * 0.35), totalSec);
}

/**
 * Multi-bar evolving ambient chord progression (Cmaj7 -> Am7 -> Fmaj7 -> G6)
 * seamlessly scheduled across ANY arbitrary video length (15s, 60s, 300s+).
 */
async function createAudioMixStream(
  opts: VideoRenderOptions,
  durationSec: number,
  sourceVideoEl?: HTMLVideoElement | null,
): Promise<{
  stream: MediaStream | null;
  cleanup: () => void;
}> {
  const wantVideoAudio = Boolean(sourceVideoEl && opts.keepOriginalVideoAudio);
  if (!opts.includeAmbientBgm && !opts.audioFileUrl && !wantVideoAudio) {
    return { stream: null, cleanup: () => {} };
  }
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return { stream: null, cleanup: () => {} };
    const ctx = new AudioCtx();
    const dest = ctx.createMediaStreamDestination();
    const stopFns: Array<() => void> = [];

    // Mix original video audio if requested
    if (wantVideoAudio && sourceVideoEl) {
      try {
        sourceVideoEl.muted = false;
        sourceVideoEl.volume = 0.85;
        const vidSrc = ctx.createMediaElementSource(sourceVideoEl);
        vidSrc.connect(dest);
      } catch {
        // fallback silently if browser blocks media element source
      }
    }

    // Custom uploaded voiceover / music track (loops cleanly if shorter than video)
    if (opts.audioFileUrl) {
      const resp = await fetch(opts.audioFileUrl);
      const buf = await resp.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(buf);
      const src = ctx.createBufferSource();
      src.buffer = audioBuf;
      src.loop = audioBuf.duration < durationSec;
      src.connect(dest);
      src.start(0);
      stopFns.push(() => {
        try {
          src.stop();
        } catch {
          // ignore
        }
      });
    }

    // Custom uploaded background music track from Brand Media Vault (Auto-Ducking behind voice)
    const shouldDuck = opts.autoDuckBgm !== false && Boolean(opts.audioFileUrl || wantVideoAudio);
    if (opts.bgmFileUrl) {
      const resp = await fetch(opts.bgmFileUrl);
      const buf = await resp.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(buf);
      const src = ctx.createBufferSource();
      const bgmGain = ctx.createGain();
      bgmGain.gain.value = shouldDuck ? 0.14 : 0.44;
      src.buffer = audioBuf;
      src.loop = audioBuf.duration < durationSec;
      src.connect(bgmGain);
      bgmGain.connect(dest);
      src.start(0);
      stopFns.push(() => {
        try {
          src.stop();
        } catch {
          // ignore
        }
      });
    }

    // Evolving 4-chord ambient progression across arbitrary length (Auto-Ducking enabled)
    if (opts.includeAmbientBgm && !opts.bgmFileUrl) {
      const masterGain = ctx.createGain();
      masterGain.gain.value = shouldDuck ? 0.032 : 0.1;
      masterGain.connect(dest);

      const moodChords: Record<string, { chords: number[][]; osc: OscillatorType }> = {
        "lofi-chill": {
          osc: "sine",
          chords: [
            [261.63, 329.63, 392.0, 493.88],
            [220.0, 261.63, 329.63, 392.0],
            [174.61, 220.0, 261.63, 329.63],
            [196.0, 246.94, 293.66, 329.63],
          ],
        },
        "upbeat-sale": {
          osc: "triangle",
          chords: [
            [293.66, 369.99, 440.0, 554.37],
            [246.94, 329.63, 392.0, 493.88],
            [220.0, 277.18, 329.63, 440.0],
            [261.63, 329.63, 392.0, 523.25],
          ],
        },
        "acoustic-warm": {
          osc: "sine",
          chords: [
            [196.0, 246.94, 293.66, 392.0],
            [164.81, 196.0, 246.94, 329.63],
            [130.81, 196.0, 246.94, 329.63],
            [146.83, 220.0, 293.66, 369.99],
          ],
        },
        "cinematic-epic": {
          osc: "triangle",
          chords: [
            [146.83, 220.0, 261.63, 329.63],
            [130.81, 196.0, 246.94, 293.66],
            [116.54, 174.61, 220.0, 261.63],
            [130.81, 196.0, 261.63, 329.63],
          ],
        },
      };
      const picked = moodChords[opts.bgmMood || "lofi-chill"] || moodChords["lofi-chill"];
      const chords = picked.chords;
      const barSec = 4;
      const totalBars = Math.min(240, Math.ceil((durationSec + 1) / barSec));
      const baseTime = ctx.currentTime;

      for (let bar = 0; bar < totalBars; bar += 1) {
        const chord = chords[bar % chords.length];
        const t0 = baseTime + bar * barSec;
        const t1 = Math.min(baseTime + durationSec + 0.4, t0 + barSec);
        if (t0 >= baseTime + durationSec + 0.3) break;

        chord.forEach((freq) => {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = "sine";
          osc.frequency.value = freq;
          env.gain.setValueAtTime(0.001, t0);
          env.gain.linearRampToValueAtTime(0.25, t0 + 0.35);
          env.gain.setValueAtTime(0.22, Math.max(t0 + 0.4, t1 - 0.35));
          env.gain.linearRampToValueAtTime(0.001, t1);
          osc.connect(env);
          env.connect(masterGain);
          osc.start(t0);
          osc.stop(t1 + 0.05);
          stopFns.push(() => {
            try {
              osc.stop();
            } catch {
              // ignore
            }
          });
        });
      }
    }

    return {
      stream: dest.stream,
      cleanup: () => {
        stopFns.forEach((fn) => fn());
        ctx.close().catch(() => {});
      },
    };
  } catch {
    return { stream: null, cleanup: () => {} };
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Không thể tải ảnh để dựng video."));
    img.src = src;
  });
}

function loadVideoElement(src: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.onloadeddata = () => resolve(video);
    video.onerror = () => reject(new Error("Không thể đọc file video tải lên."));
    video.src = src;
  });
}

function startCanvasRecording(
  canvas: HTMLCanvasElement,
  audioStream: MediaStream | null,
): { recorder: MediaRecorder; done: Promise<Blob> } {
  const videoStream = canvas.captureStream(30);
  const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
  if (audioStream) {
    combinedTracks.push(...audioStream.getAudioTracks());
  }
  const combinedStream = new MediaStream(combinedTracks);
  const mimeType = pickSupportedMimeType();
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 2_600_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };
  const done = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    recorder.onerror = () => reject(new Error("Lỗi khi ghi file video trên trình duyệt."));
  });
  recorder.start(250);
  return { recorder, done };
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new Error("Đã dừng quá trình xuất video theo yêu cầu.");
  }
}

/** MODE 1: Tạo video với ảnh tải lên — Arbitrary Custom Duration + Smooth Crossfade + Ken Burns */
export async function renderPhotosSlideshowVideo(
  imageUrls: string[],
  targetDurationSec: number,
  secondsPerSlide: number,
  opts: VideoRenderOptions,
): Promise<Blob> {
  if (imageUrls.length === 0) throw new Error("Vui lòng chọn ít nhất 1 ảnh.");
  const [images, overlays] = await Promise.all([
    Promise.all(imageUrls.map(loadImageElement)),
    preloadOverlayImages(opts),
  ]);
  const { width, height } = getDimensionsForAspect(opts.aspectRatio);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const totalSec = Math.max(3, targetDurationSec);
  const effectiveSlideSec = Math.max(1.5, secondsPerSlide);
  const audio = await createAudioMixStream(opts, totalSec);
  const { recorder, done } = startCanvasRecording(canvas, audio.stream);

  const startMs = performance.now();
  const totalMs = totalSec * 1000;
  let aborted = false;

  await new Promise<void>((resolve) => {
    const tick = () => {
      if (opts.signal?.aborted) {
        aborted = true;
        resolve();
        return;
      }
      const elapsed = performance.now() - startMs;
      const elapsedSec = Math.min(totalSec, elapsed / 1000);
      const p = Math.min(1, elapsed / totalMs);
      opts.onProgress?.(Math.round(p * 96), elapsedSec, totalSec);

      const slideFloat = elapsedSec / effectiveSlideSec;
      const slideIdx = Math.floor(slideFloat) % images.length;
      const nextIdx = (slideIdx + 1) % images.length;
      const slideLocalP = slideFloat - Math.floor(slideFloat);
      const img = images[slideIdx];
      const nextImg = images[nextIdx];

      ctx.fillStyle = "#0F172A";
      ctx.fillRect(0, 0, width, height);

      const zoom = slideIdx % 2 === 0 ? 1 + slideLocalP * 0.12 : 1.12 - slideLocalP * 0.12;
      const panX = (slideIdx % 2 === 0 ? -1 : 1) * (slideLocalP - 0.5) * 28;
      drawCoverSource(ctx, img, img.naturalWidth, img.naturalHeight, width, height, zoom, panX, 0, 1, opts.colorFilter);

      // Configurable Transition into next slide when >1 image
      const fadeZone = Math.min(0.28, 0.5 / effectiveSlideSec);
      if (images.length > 1 && slideLocalP > 1 - fadeZone) {
        const blend = Math.min(1, Math.max(0, (slideLocalP - (1 - fadeZone)) / fadeZone));
        const txStyle = opts.transitionStyle || "crossfade";
        if (txStyle === "slide-left") {
          const slideOffset = (1 - blend) * width;
          drawCoverSource(ctx, nextImg, nextImg.naturalWidth, nextImg.naturalHeight, width, height, 1.03, slideOffset, 0, 1, opts.colorFilter);
        } else if (txStyle === "zoom-punch") {
          const punchScale = 1.24 - blend * 0.2;
          drawCoverSource(ctx, nextImg, nextImg.naturalWidth, nextImg.naturalHeight, width, height, punchScale, 0, 0, blend, opts.colorFilter);
        } else if (txStyle === "flash-beat") {
          drawCoverSource(ctx, nextImg, nextImg.naturalWidth, nextImg.naturalHeight, width, height, 1.04, 0, 0, blend, opts.colorFilter);
          ctx.fillStyle = `rgba(255,255,255,${Math.sin(blend * Math.PI) * 0.42})`;
          ctx.fillRect(0, 0, width, height);
        } else {
          drawCoverSource(ctx, nextImg, nextImg.naturalWidth, nextImg.naturalHeight, width, height, 1.02, 0, 0, blend, opts.colorFilter);
        }
      }

      const subIdx = opts.subtitleLines.length
        ? Math.min(opts.subtitleLines.length - 1, Math.floor(p * opts.subtitleLines.length))
        : -1;
      drawGraphicOverlays(
        ctx,
        width,
        height,
        opts,
        subIdx >= 0 ? opts.subtitleLines[subIdx] : "",
        p,
        elapsedSec,
        totalSec,
      );
      drawBrandAndQrOverlays(ctx, width, height, opts, overlays, elapsedSec, totalSec);

      if (elapsed < totalMs) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });

  if (recorder.state !== "inactive") recorder.stop();
  const blob = await done;
  audio.cleanup();
  if (aborted) throwIfAborted(opts.signal);
  opts.onProgress?.(100, totalSec, totalSec);
  return blob;
}

/** MODE 3: Clip AI từ ảnh — Unlimited Custom Duration (e.g. 5s, 15s, 60s, 180s+) */
export async function renderAnimatePhotoClip(
  imageUrl: string,
  motionPreset: AnimateMotionPreset,
  durationSec: number,
  opts: VideoRenderOptions,
): Promise<Blob> {
  const [img, overlays] = await Promise.all([loadImageElement(imageUrl), preloadOverlayImages(opts)]);
  const { width, height } = getDimensionsForAspect(opts.aspectRatio);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const particles = Array.from({ length: 28 }, (_, i) => ({
    x: ((i * 79) % 100) / 100,
    y: ((i * 43) % 100) / 100,
    r: 2.5 + (i % 6) * 1.8,
    speed: 0.03 + (i % 5) * 0.018,
  }));

  const safeDur = Math.max(3, durationSec);
  const audio = await createAudioMixStream(opts, safeDur);
  const { recorder, done } = startCanvasRecording(canvas, audio.stream);

  const startMs = performance.now();
  const totalMs = safeDur * 1000;
  let aborted = false;

  await new Promise<void>((resolve) => {
    const tick = () => {
      if (opts.signal?.aborted) {
        aborted = true;
        resolve();
        return;
      }
      const elapsed = performance.now() - startMs;
      const elapsedSec = Math.min(safeDur, elapsed / 1000);
      const p = Math.min(1, elapsed / totalMs);
      opts.onProgress?.(Math.round(p * 96), elapsedSec, safeDur);

      ctx.fillStyle = "#0B1120";
      ctx.fillRect(0, 0, width, height);

      // Continuous cyclic motion waves so even 3-5 minute videos keep moving gracefully
      const cycle = (elapsedSec % 12) / 12;
      const wave = Math.sin(cycle * Math.PI * 2);
      const cosWave = Math.cos(cycle * Math.PI * 2);

      let scale = 1.08;
      let ox = 0;
      let oy = 0;
      if (motionPreset === "zoom-in") {
        scale = 1.02 + Math.min(0.24, p * 0.24);
      } else if (motionPreset === "zoom-out") {
        scale = 1.24 - Math.min(0.22, p * 0.22);
      } else if (motionPreset === "pan-left") {
        scale = 1.18;
        ox = wave * 56;
      } else if (motionPreset === "parallax-breath") {
        scale = 1.1 + wave * 0.07;
        oy = cosWave * 20;
      } else if (motionPreset === "golden-shimmer") {
        scale = 1.08 + Math.sin(p * Math.PI) * 0.1;
        ox = wave * 28;
      }

      drawCoverSource(ctx, img, img.naturalWidth, img.naturalHeight, width, height, scale, ox, oy, 1, opts.colorFilter);

      if (motionPreset === "golden-shimmer" || motionPreset === "parallax-breath") {
        ctx.save();
        for (const pt of particles) {
          const px = ((pt.x + elapsedSec * pt.speed * 0.4) % 1) * width;
          const py = ((pt.y - elapsedSec * pt.speed * 0.55 + 100) % 1) * height;
          ctx.fillStyle = "rgba(253, 224, 71, 0.24)";
          ctx.beginPath();
          ctx.arc(px, py, pt.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const subIdx = opts.subtitleLines.length
        ? Math.min(opts.subtitleLines.length - 1, Math.floor(p * opts.subtitleLines.length))
        : -1;
      drawGraphicOverlays(
        ctx,
        width,
        height,
        opts,
        subIdx >= 0 ? opts.subtitleLines[subIdx] : "",
        p,
        elapsedSec,
        safeDur,
      );
      drawBrandAndQrOverlays(ctx, width, height, opts, overlays, elapsedSec, safeDur);

      if (elapsed < totalMs) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });

  if (recorder.state !== "inactive") recorder.stop();
  const blob = await done;
  audio.cleanup();
  if (aborted) throwIfAborted(opts.signal);
  opts.onProgress?.(100, safeDur, safeDur);
  return blob;
}

/** MODE 2, 4, 5: Render Uploaded Video — Arbitrary Custom Duration or Exact Full Length (Zero 20s Cap) */
export async function renderUploadedVideoSegment(
  videoUrl: string,
  startSec: number,
  endSec: number | null,
  opts: VideoRenderOptions,
): Promise<Blob> {
  const [video, overlays] = await Promise.all([loadVideoElement(videoUrl), preloadOverlayImages(opts)]);
  const { width, height } = getDimensionsForAspect(opts.aspectRatio);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const videoDur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 15;
  const safeStart = Math.max(0, Math.min(startSec, Math.max(0, videoDur - 0.5)));
  const targetEnd = endSec && endSec > safeStart ? endSec : videoDur;
  const segmentDur = Math.max(1.5, targetEnd - safeStart);

  // If user requested a duration longer than the source clip, seamlessly loop the source video
  video.loop = targetEnd > videoDur + 0.2;

  const audio = await createAudioMixStream(opts, segmentDur, video);
  const { recorder, done } = startCanvasRecording(canvas, audio.stream);

  video.currentTime = safeStart;
  await new Promise<void>((res) => {
    const onSeeked = () => {
      video.removeEventListener("seeked", onSeeked);
      res();
    };
    video.addEventListener("seeked", onSeeked);
    window.setTimeout(res, 450);
  });

  if (!opts.keepOriginalVideoAudio) video.muted = true;
  await video.play().catch(() => {});

  const startMs = performance.now();
  const totalMs = segmentDur * 1000;
  let aborted = false;

  await new Promise<void>((resolve) => {
    const tick = () => {
      if (opts.signal?.aborted) {
        aborted = true;
        resolve();
        return;
      }
      const elapsed = performance.now() - startMs;
      const elapsedSec = Math.min(segmentDur, elapsed / 1000);
      const p = Math.min(1, elapsed / totalMs);
      opts.onProgress?.(Math.round(p * 96), elapsedSec, segmentDur);

      ctx.fillStyle = "#0F172A";
      ctx.fillRect(0, 0, width, height);
      drawCoverSource(
        ctx,
        video,
        video.videoWidth || width,
        video.videoHeight || height,
        width,
        height,
        1,
        0,
        0,
        1,
        opts.colorFilter,
      );

      const subIdx = opts.subtitleLines.length
        ? Math.min(opts.subtitleLines.length - 1, Math.floor(p * opts.subtitleLines.length))
        : -1;
      drawGraphicOverlays(
        ctx,
        width,
        height,
        opts,
        subIdx >= 0 ? opts.subtitleLines[subIdx] : "",
        p,
        elapsedSec,
        segmentDur,
      );
      drawBrandAndQrOverlays(ctx, width, height, opts, overlays, elapsedSec, segmentDur);

      if (elapsed < totalMs && (video.loop || !video.ended)) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });

  video.pause();
  if (recorder.state !== "inactive") recorder.stop();
  const blob = await done;
  audio.cleanup();
  if (aborted) throwIfAborted(opts.signal);
  opts.onProgress?.(100, segmentDur, segmentDur);
  return blob;
}

/** MODE 6: Trộn clip hàng loạt — Supports Full Clip Length or Custom Target Duration */
export async function renderMergedClipsVideo(
  clipUrls: string[],
  maxSecondsPerClip: number | null,
  opts: VideoRenderOptions,
): Promise<Blob> {
  if (clipUrls.length === 0) throw new Error("Cần ít nhất 1 clip để trộn.");
  const videos = await Promise.all(clipUrls.map(loadVideoElement));
  const { width, height } = getDimensionsForAspect(opts.aspectRatio);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const clipDurations = videos.map((v) => {
    const rawDur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 5;
    return maxSecondsPerClip && maxSecondsPerClip > 0
      ? Math.min(maxSecondsPerClip, Math.max(1.5, rawDur))
      : Math.max(1.5, rawDur);
  });
  const totalSec = clipDurations.reduce((a, b) => a + b, 0);
  const audio = await createAudioMixStream(opts, totalSec);
  const { recorder, done } = startCanvasRecording(canvas, audio.stream);

  let accumulatedSec = 0;
  let aborted = false;

  for (let i = 0; i < videos.length; i += 1) {
    if (opts.signal?.aborted) {
      aborted = true;
      break;
    }
    const v = videos[i];
    const dur = clipDurations[i];
    v.currentTime = 0;
    v.muted = true;
    await v.play().catch(() => {});
    const clipStartMs = performance.now();
    const clipMs = dur * 1000;

    await new Promise<void>((resolve) => {
      const tick = () => {
        if (opts.signal?.aborted) {
          aborted = true;
          resolve();
          return;
        }
        const localElapsed = performance.now() - clipStartMs;
        const elapsedSec = Math.min(totalSec, accumulatedSec + localElapsed / 1000);
        const globalP = Math.min(1, elapsedSec / totalSec);
        opts.onProgress?.(Math.round(globalP * 96), elapsedSec, totalSec);

        ctx.fillStyle = "#0F172A";
        ctx.fillRect(0, 0, width, height);
        drawCoverSource(ctx, v, v.videoWidth || width, v.videoHeight || height, width, height, 1);

        const subIdx = opts.subtitleLines.length
          ? Math.min(opts.subtitleLines.length - 1, Math.floor(globalP * opts.subtitleLines.length))
          : -1;
        drawGraphicOverlays(
          ctx,
          width,
          height,
          opts,
          subIdx >= 0 ? opts.subtitleLines[subIdx] : "",
          globalP,
          elapsedSec,
          totalSec,
        );

        if (localElapsed < clipMs && !v.ended) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });

    v.pause();
    accumulatedSec += dur;
  }

  if (recorder.state !== "inactive") recorder.stop();
  const blob = await done;
  audio.cleanup();
  if (aborted) throwIfAborted(opts.signal);
  opts.onProgress?.(100, totalSec, totalSec);
  return blob;
}

/** AUTO VIDEO THUMBNAIL COVER GENERATOR (Exports crisp high-CTR PNG for TikTok/Reels/YouTube) */
export async function renderVideoThumbnailDataUrl(params: {
  sourceImageUrl?: string | null;
  sourceVideoUrl?: string | null;
  aspectRatio: VideoAspectRatio;
  headline: string;
  badgeText?: string;
  ctaText?: string;
  brandName?: string;
}): Promise<string> {
  const { width, height } =
    params.aspectRatio === "16:9"
      ? { width: 1280, height: 720 }
      : params.aspectRatio === "1:1"
        ? { width: 1080, height: 1080 }
        : { width: 1080, height: 1920 };

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#090D16";
  ctx.fillRect(0, 0, width, height);

  // Extract a crisp frame from uploaded/rendered video if provided, else use image
  let drawn = false;
  if (params.sourceVideoUrl) {
    try {
      const video = await loadVideoElement(params.sourceVideoUrl);
      const seekTarget = Number.isFinite(video.duration) && video.duration > 1.2 ? Math.min(1.5, video.duration * 0.25) : 0.1;
      await new Promise<void>((res) => {
        const done = () => res();
        video.onseeked = done;
        video.onerror = done;
        video.currentTime = seekTarget;
        window.setTimeout(done, 450);
      });
      if (video.videoWidth > 0) {
        drawCoverSource(ctx, video, video.videoWidth, video.videoHeight, width, height, 1.04);
        drawn = true;
      }
    } catch {
      // fallback to image
    }
  }

  if (!drawn && params.sourceImageUrl) {
    try {
      const img = await loadImageElement(params.sourceImageUrl);
      drawCoverSource(ctx, img, img.naturalWidth, img.naturalHeight, width, height, 1.04);
      drawn = true;
    } catch {
      // keep dark backdrop
    }
  }

  // Editorial vignette gradient for guaranteed WCAG contrast
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "rgba(9, 13, 22, 0.42)");
  grad.addColorStop(0.45, "rgba(9, 13, 22, 0.18)");
  grad.addColorStop(0.75, "rgba(9, 13, 22, 0.78)");
  grad.addColorStop(1, "rgba(9, 13, 22, 0.96)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const padX = Math.round(width * 0.065);

  // Top Brand Signature + Optional Badge
  if (params.brandName) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    drawRoundedRect(ctx, padX, Math.round(height * 0.05), 260, 48, 12);
    ctx.fill();
    ctx.fillStyle = "#F8FAFC";
    ctx.font = `700 ${Math.round(width * 0.024)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText(params.brandName.toUpperCase().slice(0, 22), padX + 18, Math.round(height * 0.05) + 32);
  }

  if (params.badgeText?.trim()) {
    const badgeFont = Math.round(width * 0.032);
    ctx.font = `800 ${badgeFont}px "Plus Jakarta Sans", sans-serif`;
    const bw = Math.min(width - padX * 2, ctx.measureText(params.badgeText.trim()).width + 44);
    const by = Math.round(height * 0.56);
    ctx.fillStyle = "#F59E0B";
    drawRoundedRect(ctx, padX, by, bw, badgeFont + 24, 12);
    ctx.fill();
    ctx.fillStyle = "#0F172A";
    ctx.fillText(params.badgeText.trim().slice(0, 28), padX + 22, by + badgeFont + 7);
  }

  // Hero Headline
  const titleFont = Math.round(width * (params.aspectRatio === "16:9" ? 0.052 : 0.072));
  ctx.font = `800 ${titleFont}px "Plus Jakarta Sans", sans-serif`;
  const lines = wrapTextLines(ctx, params.headline || "Video Nổi Bật Hôm Nay", width - padX * 2).slice(0, 3);
  let y = Math.round(height * (params.badgeText?.trim() ? 0.66 : 0.62));
  ctx.textAlign = "left";
  for (const line of lines) {
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(9, 13, 22, 0.88)";
    ctx.strokeText(line, padX, y);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(line, padX, y);
    y += Math.round(titleFont * 1.18);
  }

  // CTA Footer Strip
  if (params.ctaText?.trim()) {
    const ctaY = Math.min(height - 96, y + 16);
    ctx.fillStyle = "#2563EB";
    drawRoundedRect(ctx, padX, ctaY, width - padX * 2, 62, 14);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${Math.round(width * 0.028)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(params.ctaText.trim().slice(0, 44), width / 2, ctaY + 40);
  }

  return canvas.toDataURL("image/png");
}

