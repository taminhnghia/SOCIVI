import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Crown, Download, Gift } from "lucide-react";
import type { Language } from "../types/app";
import {
  BRAND_UPDATED_EVENT,
  loadWhiteLabelBrandConfig,
  type WhiteLabelBrandConfig,
} from "../utils/brandConfig";
import { formatVnd } from "../utils/productCatalog";

interface GiftCardVipPassTabProps {
  lang: Language;
}

type CardKind = "egift" | "vip-pass";
type CardThemeId = "obsidian-gold" | "pearl-ivory" | "festive-red" | "emerald-club";

const THEMES: Record<
  CardThemeId,
  { nameVi: string; bg1: string; bg2: string; accent: string; text: string; muted: string; border: string }
> = {
  "obsidian-gold": {
    nameVi: "Đen Vàng Luxury",
    bg1: "#0B1120",
    bg2: "#1E293B",
    accent: "#F59E0B",
    text: "#F8FAFC",
    muted: "#94A3B8",
    border: "#D97706",
  },
  "pearl-ivory": {
    nameVi: "Trắng Ngọc Trai",
    bg1: "#FFFFFF",
    bg2: "#F1F5F9",
    accent: "#0F172A",
    text: "#0F172A",
    muted: "#475569",
    border: "#CBD5E1",
  },
  "festive-red": {
    nameVi: "Đỏ Lễ Tết / Sinh Nhật",
    bg1: "#7F1D1D",
    bg2: "#B91C1C",
    accent: "#FDE047",
    text: "#FFFBEB",
    muted: "#FECACA",
    border: "#FACC15",
  },
  "emerald-club": {
    nameVi: "Xanh Emerald VIP",
    bg1: "#064E3B",
    bg2: "#047857",
    accent: "#A7F3D0",
    text: "#ECFDF5",
    muted: "#A7F3D0",
    border: "#34D399",
  },
};

export function GiftCardVipPassTab({ lang }: GiftCardVipPassTabProps) {
  const [brand, setBrand] = useState<WhiteLabelBrandConfig>(() => loadWhiteLabelBrandConfig());
  useEffect(() => {
    const sync = () => setBrand(loadWhiteLabelBrandConfig());
    window.addEventListener(BRAND_UPDATED_EVENT, sync);
    return () => window.removeEventListener(BRAND_UPDATED_EVENT, sync);
  }, []);
  const [kind, setKind] = useState<CardKind>("egift");
  const [themeId, setThemeId] = useState<CardThemeId>("obsidian-gold");
  const [recipientName, setRecipientName] = useState<string>("Chị Nguyễn Bảo Ngọc");
  const [cardCode, setCardCode] = useState<string>("GIFT-2026-8868");
  const [giftAmountVnd, setGiftAmountVnd] = useState<number>(500_000);
  const [vipTierName, setVipTierName] = useState<string>("THÀNH VIÊN KIM CƯƠNG · GIẢM 15% TRỌN ĐỜI");
  const [expiryDate, setExpiryDate] = useState<string>(() => {
    const d = new Date(Date.now() + 90 * 86_400_000);
    return d.toISOString().slice(0, 10);
  });
  const [greeting, setGreeting] = useState<string>(
    "Chúc mừng sinh nhật & tri ân sự đồng hành tuyệt vời của bạn! Xuất trình mã QR khi đặt hàng qua Zalo hoặc tại cửa hàng.",
  );
  const [copiedMsg, setCopiedMsg] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const w = 1200;
      const h = 750;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const theme = THEMES[themeId];
      const shop = brand.brandName || "SocialFlow Official";
      const hotline = brand.hotline || "0909 000 888";

      const qrPayload =
        kind === "egift"
          ? `E-GIFT CARD | ${shop} | Ma: ${cardCode} | Menh gia: ${formatVnd(giftAmountVnd)} | Nguoi nhan: ${recipientName} | HSD: ${expiryDate}`
          : `VIP PASS | ${shop} | Ma: ${cardCode} | Hang: ${vipTierName} | Chu the: ${recipientName} | HSD: ${expiryDate}`;

      const qrUrl = await QRCode.toDataURL(qrPayload, {
        width: 240,
        margin: 1,
        color: { dark: "#0F172A", light: "#FFFFFF" },
      });
      if (cancelled) return;

      const qrImg = new Image();
      qrImg.onload = () => {
        if (cancelled) return;
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, theme.bg1);
        grad.addColorStop(1, theme.bg2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Luxury inset frame
        ctx.strokeStyle = theme.border;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(36, 36, w - 72, h - 72, 28);
        ctx.stroke();

        // Top Left Brand & Kind
        ctx.textAlign = "left";
        ctx.fillStyle = theme.accent;
        ctx.font = "700 24px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(shop.toUpperCase(), 80, 108);

        ctx.fillStyle = theme.muted;
        ctx.font = "600 20px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(
          kind === "egift" ? "PHIẾU QUÀ TẶNG ĐIỆN TỬ · E-GIFT CARD" : "THẺ THÀNH VIÊN ĐẶC QUYỀN · VIP PASS",
          80,
          144,
        );

        // Big Hero Value or Tier
        if (kind === "egift") {
          ctx.fillStyle = theme.text;
          ctx.font = "800 84px 'JetBrains Mono', monospace";
          ctx.fillText(formatVnd(giftAmountVnd), 80, 274);
        } else {
          ctx.fillStyle = theme.accent;
          ctx.font = "800 40px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(vipTierName.slice(0, 40), 80, 250);
          ctx.fillStyle = theme.text;
          ctx.font = "700 26px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText("Ưu tiên giao nhanh · Tích điểm nhân đôi · Quà sinh nhật", 80, 298);
        }

        // Recipient block
        ctx.fillStyle = theme.muted;
        ctx.font = "500 20px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(kind === "egift" ? "DÀNH TẶNG QUÝ KHÁCH" : "CHỦ THẺ THÀNH VIÊN", 80, 368);

        ctx.fillStyle = theme.text;
        ctx.font = "800 40px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(recipientName.slice(0, 34), 80, 418);

        // Greeting message wrapped
        ctx.fillStyle = theme.muted;
        ctx.font = "400 22px 'Plus Jakarta Sans', sans-serif";
        const words = greeting.split(/\s+/);
        let line = "";
        let ty = 478;
        let lineCount = 0;
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > 710 && line) {
            ctx.fillText(line, 80, ty);
            lineCount += 1;
            if (lineCount >= 3) break;
            line = word;
            ty += 32;
          } else {
            line = test;
          }
        }
        if (line && lineCount < 3) ctx.fillText(line, 80, ty);

        // Footer Code + Expiry + Hotline
        ctx.fillStyle = theme.accent;
        ctx.font = "700 24px 'JetBrains Mono', monospace";
        ctx.fillText(`MÃ THẺ: ${cardCode}`, 80, 646);

        ctx.fillStyle = theme.muted;
        ctx.font = "500 20px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(`HSD: ${expiryDate} · Hotline đổi ưu đãi: ${hotline}`, 80, 682);

        // Right White QR Card
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(w - 336, 200, 260, 336, 20);
        ctx.fill();
        ctx.drawImage(qrImg, w - 316, 220, 220, 220);

        ctx.fillStyle = "#0F172A";
        ctx.textAlign = "center";
        ctx.font = "700 20px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("QUÉT MÃ ĐỔI ƯU ĐÃI", w - 206, 476);
        ctx.fillStyle = "#64748B";
        ctx.font = "600 17px 'JetBrains Mono', monospace";
        ctx.fillText(cardCode.slice(0, 18), w - 206, 506);
      };
      qrImg.src = qrUrl;
    };
    void render();
    return () => {
      cancelled = true;
    };
  }, [kind, themeId, recipientName, cardCode, giftAmountVnd, vipTierName, expiryDate, greeting, brand.brandName, brand.hotline]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `${kind}-${cardCode}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleCopyZaloMessage = async () => {
    const shop = brand.brandName || "SocialFlow";
    const text =
      kind === "egift"
        ? `🎁 ${shop} trân trọng gửi tặng ${recipientName} Phiếu Quà Tặng trị giá ${formatVnd(giftAmountVnd)} (Mã: ${cardCode}, HSD: ${expiryDate}). ${greeting}`
        : `👑 Chúc mừng ${recipientName} chính thức trở thành ${vipTierName} tại ${shop} (Mã thẻ: ${cardCode}, hiệu lực đến ${expiryDate}). Nhắn tin kèm ảnh thẻ khi đặt hàng để áp dụng ngay đặc quyền VIP ạ!`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === "vi"
              ? "Studio Thẻ Quà Tặng (E-Gift Card) & Thẻ Thành Viên VIP"
              : "E-Gift Card & VIP Membership Pass Studio"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tạo thẻ quà tặng sinh nhật hoặc thẻ khách VIP có tên riêng + mã QR đổi ưu đãi, xuất ảnh HD gửi thẳng Zalo.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
          <button
            type="button"
            onClick={() => {
              setKind("egift");
              setCardCode("GIFT-2026-8868");
            }}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              kind === "egift"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Phiếu Quà Tặng</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setKind("vip-pass");
              setCardCode("VIP-DIAMOND-088");
            }}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              kind === "vip-pass"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>Thẻ Thành Viên VIP</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Mẫu thiết kế thẻ</span>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(THEMES) as CardThemeId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setThemeId(id)}
                  className={`min-h-[40px] px-3 text-xs font-medium rounded-lg border text-left ${
                    themeId === id
                      ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300"
                      : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {THEMES[id].nameVi}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-slate-600 dark:text-slate-400">Tên người nhận / Chủ thẻ</span>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
            />
          </label>

          {kind === "egift" ? (
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Mệnh giá phiếu quà tặng (VND)</span>
              <input
                type="number"
                step={50000}
                value={giftAmountVnd}
                onChange={(e) => setGiftAmountVnd(Number(e.target.value) || 0)}
                className="w-full min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
          ) : (
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Hạng thẻ & đặc quyền chính</span>
              <input
                type="text"
                value={vipTierName}
                onChange={(e) => setVipTierName(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Mã thẻ / Voucher</span>
              <input
                type="text"
                value={cardCode}
                onChange={(e) => setCardCode(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Hạn sử dụng</span>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-slate-600 dark:text-slate-400">Lời chúc / Điều kiện áp dụng</span>
            <textarea
              rows={3}
              value={greeting}
              onChange={(e) => setGreeting(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg"
            >
              <Download className="w-4 h-4" />
              <span>Tải ảnh thẻ HD (.PNG)</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyZaloMessage()}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
            >
              {copiedMsg ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              <span>{copiedMsg ? "Đã copy lời chúc" : "Copy tin Zalo"}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col items-center justify-center space-y-3">
          <canvas
            ref={canvasRef}
            className="w-full h-auto rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Kích thước chuẩn 1200 × 750px sắc nét — gửi trực tiếp qua Zalo, Messenger hoặc in thẻ cứng PVC.
          </p>
        </div>
      </div>
    </div>
  );
}
