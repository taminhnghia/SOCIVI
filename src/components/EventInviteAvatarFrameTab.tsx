import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { CalendarHeart, Download, Frame, Upload } from "lucide-react";
import { STUDIO_ASSETS } from "../data/seedData";
import type { Language } from "../types/app";
import {
  BRAND_UPDATED_EVENT,
  loadWhiteLabelBrandConfig,
  type WhiteLabelBrandConfig,
} from "../utils/brandConfig";

interface EventInviteAvatarFrameTabProps {
  lang: Language;
}

type ModeId = "avatar-frame" | "event-invite";
type FrameStyleId = "red-gold" | "royal-navy" | "emerald-event" | "clean-white";

const FRAME_STYLES: Record<
  FrameStyleId,
  { nameVi: string; ring1: string; ring2: string; ribbonBg: string; ribbonText: string }
> = {
  "red-gold": {
    nameVi: "Đỏ Vàng Khai Trương / Sale",
    ring1: "#DC2626",
    ring2: "#F59E0B",
    ribbonBg: "#991B1B",
    ribbonText: "#FEF08A",
  },
  "royal-navy": {
    nameVi: "Xanh Doanh Nghiệp / Hội Thảo",
    ring1: "#1D4ED8",
    ring2: "#38BDF8",
    ribbonBg: "#0F172A",
    ribbonText: "#FFFFFF",
  },
  "emerald-event": {
    nameVi: "Xanh Lá Ra Mắt / CTV",
    ring1: "#059669",
    ring2: "#34D399",
    ribbonBg: "#064E3B",
    ribbonText: "#ECFDF5",
  },
  "clean-white": {
    nameVi: "Tối Giản Sang Trọng",
    ring1: "#1E293B",
    ring2: "#64748B",
    ribbonBg: "#FFFFFF",
    ribbonText: "#0F172A",
  },
};

export function EventInviteAvatarFrameTab({ lang }: EventInviteAvatarFrameTabProps) {
  const [brand, setBrand] = useState<WhiteLabelBrandConfig>(() => loadWhiteLabelBrandConfig());
  const [mode, setMode] = useState<ModeId>("avatar-frame");

  // Avatar frame state
  const [avatarSrc, setAvatarSrc] = useState<string>(STUDIO_ASSETS.creatorDesk);
  const [frameStyle, setFrameStyle] = useState<FrameStyleId>("red-gold");
  const [ribbonTitle, setRibbonTitle] = useState<string>("KHAI TRƯƠNG RỘN RÀNG · GIẢM 30%");
  const [ribbonSub, setRibbonSub] = useState<string>(brand.brandName || "SocialFlow Official");
  const [zoom, setZoom] = useState<number>(1.05);
  const [offsetY, setOffsetY] = useState<number>(0);

  // Event invitation state
  const [inviteTheme, setInviteTheme] = useState<"luxury-dark" | "ivory-gold" | "festive-red">("luxury-dark");
  const [eventTitle, setEventTitle] = useState<string>("LỄ KHAI TRƯƠNG SHOWROOM & WORKSHOP TRẢI NGHIỆM");
  const [guestName, setGuestName] = useState<string>("Kính mời: Quý Khách Hàng & Đối Tác");
  const [eventDateTime, setEventDateTime] = useState<string>("09:00 · Chủ Nhật, 20/12/2026");
  const [eventLocation, setEventLocation] = useState<string>(
    brand.address || "Số 88 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh",
  );
  const [eventPerk, setEventPerk] = useState<string>(
    "Quà check-in trị giá 350.000đ cho 50 khách đầu tiên · Tiệc trà & trải nghiệm miễn phí.",
  );
  const [rsvpLink, setRsvpLink] = useState<string>(brand.websiteUrl || "https://socialflow.vn/rsvp");

  useEffect(() => {
    const sync = () => {
      const next = loadWhiteLabelBrandConfig();
      setBrand(next);
      if (next.brandName) setRibbonSub(next.brandName);
      if (next.address) setEventLocation(next.address);
      if (next.websiteUrl) setRsvpLink(next.websiteUrl);
    };
    window.addEventListener(BRAND_UPDATED_EVENT, sync);
    return () => window.removeEventListener(BRAND_UPDATED_EVENT, sync);
  }, []);

  const avatarCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inviteCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const avatarImgRef = useRef<HTMLImageElement | null>(null);
  const [imgTick, setImgTick] = useState(0);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      avatarImgRef.current = img;
      setImgTick((t) => t + 1);
    };
    img.src = avatarSrc;
  }, [avatarSrc]);

  // Draw Avatar Frame (1080x1080 circular-safe)
  useEffect(() => {
    if (mode !== "avatar-frame") return;
    const canvas = avatarCanvasRef.current;
    if (!canvas) return;
    const size = 1080;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const style = FRAME_STYLES[frameStyle];

    ctx.fillStyle = "#0F172A";
    ctx.fillRect(0, 0, size, size);

    const img = avatarImgRef.current;
    if (img) {
      const scale = Math.max(size / img.width, size / img.height) * zoom;
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (size - dw) / 2;
      const dy = (size - dh) / 2 + offsetY * 3;
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    // Outer circular campaign ring (looks crisp both as square & circular Facebook/Zalo avatar)
    const ringGrad = ctx.createLinearGradient(0, 0, size, size);
    ringGrad.addColorStop(0, style.ring1);
    ringGrad.addColorStop(1, style.ring2);

    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 44;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 22, 0, Math.PI * 2);
    ctx.stroke();

    // Inner subtle white rim
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 46, 0, Math.PI * 2);
    ctx.stroke();

    // Bottom curved campaign banner inside safe circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 44, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = style.ribbonBg;
    ctx.fillRect(0, size - 250, size, 250);

    ctx.fillStyle = style.ribbonText;
    ctx.textAlign = "center";
    ctx.font = "800 38px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(ribbonTitle.slice(0, 32), size / 2, size - 166);

    ctx.globalAlpha = 0.88;
    ctx.font = "600 26px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(ribbonSub.slice(0, 36), size / 2, size - 110);
    ctx.restore();
  }, [mode, frameStyle, ribbonTitle, ribbonSub, zoom, offsetY, imgTick]);

  // Draw Event Invitation Poster (1080x1350)
  useEffect(() => {
    if (mode !== "event-invite") return;
    let cancelled = false;
    const renderInvite = async () => {
      const canvas = inviteCanvasRef.current;
      if (!canvas) return;
      const w = 1080;
      const h = 1350;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const palette =
        inviteTheme === "ivory-gold"
          ? { bg1: "#FFFBEB", bg2: "#FEF3C7", accent: "#B45309", text: "#1C1917", muted: "#57534E", border: "#D97706" }
          : inviteTheme === "festive-red"
            ? { bg1: "#7F1D1D", bg2: "#991B1B", accent: "#FDE047", text: "#FFFBEB", muted: "#FECACA", border: "#FACC15" }
            : { bg1: "#090D16", bg2: "#1E293B", accent: "#F59E0B", text: "#F8FAFC", muted: "#CBD5E1", border: "#D97706" };

      const qrUrl = await QRCode.toDataURL(
        `${eventTitle}\nThoi gian: ${eventDateTime}\nDia diem: ${eventLocation}\nDang ky: ${rsvpLink}`,
        { width: 220, margin: 1 },
      );
      if (cancelled) return;

      const qrImg = new Image();
      qrImg.onload = () => {
        if (cancelled) return;
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, palette.bg1);
        grad.addColorStop(1, palette.bg2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Ornamental double border
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 4;
        ctx.strokeRect(48, 48, w - 96, h - 96);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(64, 64, w - 128, h - 128);

        ctx.textAlign = "center";
        ctx.fillStyle = palette.accent;
        ctx.font = "700 26px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText((brand.brandName || "SocialFlow Official").toUpperCase(), w / 2, 148);

        ctx.fillStyle = palette.muted;
        ctx.font = "600 24px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("TRÂN TRỌNG KÍNH MỜI · THIỆP MỜI SỰ KIỆN", w / 2, 200);

        // Event Title wrapped
        ctx.fillStyle = palette.text;
        ctx.font = "800 54px 'Plus Jakarta Sans', sans-serif";
        const words = eventTitle.split(/\s+/);
        let line = "";
        let ty = 310;
        let count = 0;
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > w - 200 && line) {
            ctx.fillText(line, w / 2, ty);
            count += 1;
            if (count >= 3) break;
            line = word;
            ty += 68;
          } else {
            line = test;
          }
        }
        if (line && count < 3) {
          ctx.fillText(line, w / 2, ty);
          ty += 68;
        }

        // Guest Line
        ctx.fillStyle = palette.accent;
        ctx.font = "700 32px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(guestName, w / 2, ty + 32);

        // Date & Location Box
        const boxY = ty + 84;
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(112, boxY, w - 224, 210, 20);
        ctx.stroke();

        ctx.fillStyle = palette.muted;
        ctx.font = "600 22px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("THỜI GIAN & ĐỊA ĐIỂM", w / 2, boxY + 46);

        ctx.fillStyle = palette.text;
        ctx.font = "800 34px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(eventDateTime, w / 2, boxY + 104);

        ctx.fillStyle = palette.muted;
        ctx.font = "500 26px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(eventLocation.slice(0, 56), w / 2, boxY + 162);

        // Perk line
        ctx.fillStyle = palette.text;
        ctx.font = "500 24px 'Plus Jakarta Sans', sans-serif";
        const pWords = eventPerk.split(/\s+/);
        let pLine = "";
        let py = boxY + 266;
        for (const wItem of pWords) {
          const test = pLine ? `${pLine} ${wItem}` : wItem;
          if (ctx.measureText(test).width > w - 220 && pLine) {
            ctx.fillText(pLine, w / 2, py);
            pLine = wItem;
            py += 34;
          } else {
            pLine = test;
          }
        }
        if (pLine) ctx.fillText(pLine, w / 2, py);

        // Bottom QR block
        const qrY = h - 336;
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(w / 2 - 110, qrY, 220, 220, 16);
        ctx.fill();
        ctx.drawImage(qrImg, w / 2 - 98, qrY + 12, 196, 196);

        ctx.fillStyle = palette.muted;
        ctx.font = "600 21px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(
          `Quét QR xác nhận tham dự · Hotline: ${brand.hotline || "0909 000 888"}`,
          w / 2,
          h - 78,
        );
      };
      qrImg.src = qrUrl;
    };
    void renderInvite();
    return () => {
      cancelled = true;
    };
  }, [mode, inviteTheme, eventTitle, guestName, eventDateTime, eventLocation, eventPerk, rsvpLink, brand.brandName, brand.hotline]);

  const handleUploadAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setAvatarSrc(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDownload = () => {
    const canvas = mode === "avatar-frame" ? avatarCanvasRef.current : inviteCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `${mode}-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === "vi"
              ? "Khung Avatar Chiến Dịch & Thiệp Mời Sự Kiện"
              : "Campaign Avatar Frames & Event Invitations"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tạo khung ảnh đại diện đồng bộ cho đội ngũ/CTV chạy chiến dịch lớn hoặc thiệp mời khai trương/workshop có mã QR.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setMode("avatar-frame")}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              mode === "avatar-frame"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <Frame className="w-3.5 h-3.5" />
            <span>Khung Avatar</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("event-invite")}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              mode === "event-invite"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <CalendarHeart className="w-3.5 h-3.5" />
            <span>Thiệp Mời QR</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          {mode === "avatar-frame" ? (
            <>
              <label className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">
                <Upload className="w-4 h-4" />
                <span>Tải ảnh chân dung / Logo của bạn</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleUploadAvatar} />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Kiểu khung chiến dịch</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(FRAME_STYLES) as FrameStyleId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFrameStyle(id)}
                      className={`min-h-[40px] px-2.5 text-xs font-medium rounded-lg border text-left ${
                        frameStyle === id
                          ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300"
                          : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {FRAME_STYLES[id].nameVi}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Dòng chữ chính trên khung</span>
                <input
                  type="text"
                  value={ribbonTitle}
                  onChange={(e) => setRibbonTitle(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Tên thương hiệu / Tagline phụ</span>
                <input
                  type="text"
                  value={ribbonSub}
                  onChange={(e) => setRibbonSub(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Phóng to ({Math.round(zoom * 100)}%)</span>
                  <input
                    type="range"
                    min={0.8}
                    max={2}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Dịch lên/xuống</span>
                  <input
                    type="range"
                    min={-80}
                    max={80}
                    step={2}
                    value={offsetY}
                    onChange={(e) => setOffsetY(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </label>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-600 dark:text-slate-400">Tông màu thiệp</span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  {(
                    [
                      { id: "luxury-dark", label: "Đen Vàng" },
                      { id: "ivory-gold", label: "Kem Sang" },
                      { id: "festive-red", label: "Đỏ Khai Trương" },
                    ] as const
                  ).map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setInviteTheme(th.id)}
                      className={`min-h-[36px] px-2.5 text-xs font-medium rounded-md ${
                        inviteTheme === th.id
                          ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                          : "text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {th.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Tên sự kiện / Khai trương</span>
                <input
                  type="text"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Lời kính mời khách</span>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Ngày & giờ tổ chức</span>
                <input
                  type="text"
                  value={eventDateTime}
                  onChange={(e) => setEventDateTime(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Địa điểm tổ chức</span>
                <input
                  type="text"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Quà tặng check-in / Ghi chú</span>
                <textarea
                  rows={2}
                  value={eventPerk}
                  onChange={(e) => setEventPerk(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Link đăng ký / Google Maps nhúng vào QR</span>
                <input
                  type="url"
                  value={rsvpLink}
                  onChange={(e) => setRsvpLink(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>
            </>
          )}

          <button
            type="button"
            onClick={handleDownload}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg"
          >
            <Download className="w-4 h-4" />
            <span>
              {mode === "avatar-frame" ? "Tải Avatar có khung HD (.PNG)" : "Tải Thiệp Mời QR HD (.PNG)"}
            </span>
          </button>
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col items-center justify-center space-y-3">
          {mode === "avatar-frame" ? (
            <div className="w-full max-w-[400px]">
              <canvas
                ref={avatarCanvasRef}
                className="w-full h-auto rounded-full border border-slate-200 dark:border-slate-700 shadow-xs"
              />
            </div>
          ) : (
            <div className="w-full max-w-[380px]">
              <canvas
                ref={inviteCanvasRef}
                className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 shadow-xs"
              />
            </div>
          )}
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {mode === "avatar-frame"
              ? "Khung an toàn hình tròn 1080×1080px — hiển thị đẹp trên Facebook, Zalo, TikTok."
              : "Khổ dọc 1080×1350px — gửi khách qua Zalo hoặc in thiệp cầm tay sắc nét."}
          </p>
        </div>
      </div>
    </div>
  );
}
