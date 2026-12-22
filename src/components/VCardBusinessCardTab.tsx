import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Check, Contact, Copy, Download, QrCode } from "lucide-react";
import type { Language } from "../types/app";
import { loadWhiteLabelBrandConfig } from "../utils/brandConfig";

interface VCardBusinessCardTabProps {
  lang: Language;
}

const VCARD_STORAGE_KEY = "socialflow_vcard_profile_v1";

interface VCardProfile {
  fullName: string;
  roleTitle: string;
  companyName: string;
  phone: string;
  email: string;
  website: string;
  zaloNote: string;
  address: string;
  theme: "obsidian" | "ivory" | "navy" | "emerald";
}

const CARD_THEMES: Record<
  VCardProfile["theme"],
  { labelVi: string; bg1: string; bg2: string; accent: string; text: string; muted: string }
> = {
  obsidian: {
    labelVi: "Đen Graphite Sang Trọng",
    bg1: "#0B1120",
    bg2: "#1E293B",
    accent: "#38BDF8",
    text: "#FFFFFF",
    muted: "#94A3B8",
  },
  ivory: {
    labelVi: "Trắng Sứ Tối Giản",
    bg1: "#FFFFFF",
    bg2: "#F8FAFC",
    accent: "#2563EB",
    text: "#0F172A",
    muted: "#475569",
  },
  navy: {
    labelVi: "Xanh Navy Doanh Nhân",
    bg1: "#0F172A",
    bg2: "#1E3A8A",
    accent: "#FACC15",
    text: "#FFFFFF",
    muted: "#BFDBFE",
  },
  emerald: {
    labelVi: "Xanh Ngọc Thủ Công",
    bg1: "#064E3B",
    bg2: "#0F766E",
    accent: "#FDE047",
    text: "#FFFFFF",
    muted: "#A7F3D0",
  },
};

function loadInitialVCard(): VCardProfile {
  const brand = loadWhiteLabelBrandConfig();
  const fallback: VCardProfile = {
    fullName: "Nguyễn Minh Anh",
    roleTitle: "Founder & Quản Lý Kinh Doanh",
    companyName: brand.enabled ? brand.brandName : "SocialFlow Studio",
    phone: brand.enabled && brand.hotline ? brand.hotline : "0909888999",
    email: "lienhe@socialflow.vn",
    website: brand.enabled && brand.websiteUrl ? brand.websiteUrl : "https://socialflow.vn",
    zaloNote: "Zalo đặt hàng & báo giá sỉ 24/7",
    address: brand.enabled && brand.address ? brand.address : "Quận 1, TP. Hồ Chí Minh",
    theme: "obsidian",
  };
  try {
    const raw = localStorage.getItem(VCARD_STORAGE_KEY);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<VCardProfile>) };
  } catch {
    return fallback;
  }
}

function buildVCardString(p: VCardProfile): string {
  const cleanPhone = p.phone.replace(/[^\d+]/g, "");
  return [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${p.fullName}`,
    `ORG:${p.companyName}`,
    `TITLE:${p.roleTitle}`,
    `TEL;TYPE=CELL,VOICE:${cleanPhone}`,
    p.email ? `EMAIL;TYPE=INTERNET:${p.email}` : "",
    p.website ? `URL:${p.website}` : "",
    p.address ? `ADR;TYPE=WORK:;;${p.address};;;;` : "",
    p.zaloNote ? `NOTE:${p.zaloNote}` : "",
    "END:VCARD",
  ]
    .filter(Boolean)
    .join("\n");
}

export function VCardBusinessCardTab({ lang }: VCardBusinessCardTabProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [profile, setProfile] = useState<VCardProfile>(() => loadInitialVCard());
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedSig, setCopiedSig] = useState(false);

  const updateField = <K extends keyof VCardProfile>(key: K, val: VCardProfile[K]) => {
    setProfile((prev) => {
      const next = { ...prev, [key]: val };
      try {
        localStorage.setItem(VCARD_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    let cancelled = false;
    const vcardText = buildVCardString(profile);
    void QRCode.toDataURL(vcardText, {
      width: 300,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0F172A", light: "#FFFFFF" },
    }).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [profile]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = 1050;
    const height = 600;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const th = CARD_THEMES[profile.theme];
    const render = (qrImg: HTMLImageElement | null) => {
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, th.bg1);
      grad.addColorStop(1, th.bg2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Clean top accent hairline
      ctx.fillStyle = th.accent;
      ctx.fillRect(0, 0, width, 12);

      const pad = 64;
      ctx.textAlign = "left";
      ctx.fillStyle = th.accent;
      ctx.font = "800 24px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText((profile.companyName || "THƯƠNG HIỆU").toUpperCase().slice(0, 32), pad, 96);

      ctx.fillStyle = th.text;
      ctx.font = "800 54px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText((profile.fullName || "Họ & Tên").slice(0, 26), pad, 178);

      ctx.fillStyle = th.muted;
      ctx.font = "600 26px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText((profile.roleTitle || "Chức danh").slice(0, 38), pad, 224);

      ctx.fillStyle = th.accent;
      ctx.fillRect(pad, 254, 110, 5);

      const infoRows = [
        `Hotline / Zalo: ${profile.phone}`,
        profile.email ? `Email: ${profile.email}` : "",
        profile.website ? `Web: ${profile.website}` : "",
        profile.address ? `Đ/c: ${profile.address}` : "",
      ].filter(Boolean);

      let y = 326;
      ctx.fillStyle = th.text;
      ctx.font = "600 24px 'Plus Jakarta Sans', system-ui, sans-serif";
      infoRows.forEach((line) => {
        ctx.fillText(line.slice(0, 44), pad, y);
        y += 46;
      });

      ctx.fillStyle = th.muted;
      ctx.font = "500 20px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText((profile.zaloNote || "Quét mã QR để lưu danh bạ 1 chạm").slice(0, 46), pad, height - 48);

      // Right QR Card
      if (qrImg) {
        const qrSize = 276;
        const boxW = qrSize + 36;
        const boxH = qrSize + 78;
        const qx = width - boxW - 58;
        const qy = Math.round((height - boxH) / 2);

        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(qx, qy, boxW, boxH, 20);
        ctx.fill();
        ctx.drawImage(qrImg, qx + 18, qy + 18, qrSize, qrSize);

        ctx.fillStyle = "#0F172A";
        ctx.textAlign = "center";
        ctx.font = "700 20px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText("Quét QR lưu danh bạ", qx + boxW / 2, qy + qrSize + 52);
      }
    };

    if (qrDataUrl) {
      const img = new Image();
      img.onload = () => render(img);
      img.onerror = () => render(null);
      img.src = qrDataUrl;
    } else {
      render(null);
    }
  }, [profile, qrDataUrl]);

  const handleDownloadCardPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `danh-thiep-${profile.fullName.replace(/\s+/g, "-").toLowerCase()}.png`;
    a.click();
  };

  const handleDownloadVcf = () => {
    const blob = new Blob([buildVCardString(profile)], { type: "text/vcard;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${profile.fullName.replace(/\s+/g, "-").toLowerCase()}.vcf`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopySignature = () => {
    const sig = `—\n${profile.fullName} · ${profile.roleTitle}\n${profile.companyName}\nHotline/Zalo: ${profile.phone}${profile.website ? ` | ${profile.website}` : ""}${profile.address ? `\n${profile.address}` : ""}`;
    void navigator.clipboard?.writeText(sig);
    setCopiedSig(true);
    window.setTimeout(() => setCopiedSig(false), 2000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <QrCode className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi" ? "Danh Thiếp Điện Tử & QR Lưu Danh Bạ 1 Chạm (vCard)" : "Digital Business Card & vCard QR"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Khách dùng camera điện thoại quét mã QR trên danh thiếp là tự lưu thẳng số Hotline/Zalo vào danh bạ — không cần mạng hay API.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleCopySignature}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg whitespace-nowrap"
          >
            {copiedSig ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSig ? "Đã copy chữ ký" : "Copy chữ ký"}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadVcf}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 rounded-lg whitespace-nowrap"
          >
            <Contact className="w-3.5 h-3.5" />
            <span>Tải file .VCF</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCardPng}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải ảnh Danh Thiếp (.PNG)</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Họ và tên</label>
              <input
                type="text"
                value={profile.fullName}
                onChange={(e) => updateField("fullName", e.target.value)}
                className="w-full min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Chức danh</label>
              <input
                type="text"
                value={profile.roleTitle}
                onChange={(e) => updateField("roleTitle", e.target.value)}
                className="w-full min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Tên Shop / Công ty</label>
              <input
                type="text"
                value={profile.companyName}
                onChange={(e) => updateField("companyName", e.target.value)}
                className="w-full min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Hotline / Zalo</label>
              <input
                type="tel"
                value={profile.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                className="w-full min-h-[38px] px-3 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Email</label>
              <input
                type="email"
                value={profile.email}
                onChange={(e) => updateField("email", e.target.value)}
                className="w-full min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Website / Link Bio</label>
              <input
                type="text"
                value={profile.website}
                onChange={(e) => updateField("website", e.target.value)}
                className="w-full min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Địa chỉ cửa hàng / văn phòng</label>
            <input
              type="text"
              value={profile.address}
              onChange={(e) => updateField("address", e.target.value)}
              className="w-full min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Dòng ghi chú chân thẻ</label>
              <input
                type="text"
                value={profile.zaloNote}
                onChange={(e) => updateField("zaloNote", e.target.value)}
                className="w-full min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Phong cách thẻ</label>
              <select
                value={profile.theme}
                onChange={(e) => updateField("theme", e.target.value as VCardProfile["theme"])}
                className="w-full min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                {(Object.keys(CARD_THEMES) as VCardProfile["theme"][]).map((k) => (
                  <option key={k} value={k}>
                    {CARD_THEMES[k].labelVi}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              Xem trước Danh Thiếp (1050×600 HD)
            </span>
            <span className="text-slate-500">Quét thử bằng Camera điện thoại</span>
          </div>
          <div className="bg-slate-100 dark:bg-slate-950 rounded-xl p-3 flex justify-center">
            <canvas ref={canvasRef} className="w-full h-auto rounded-lg shadow-md" />
          </div>
        </div>
      </div>
    </div>
  );
}
