import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Download, FileSignature, RotateCcw, Trash2 } from "lucide-react";
import type { Language } from "../types/app";
import { BRAND_UPDATED_EVENT, loadWhiteLabelBrandConfig } from "../utils/brandConfig";
import { handoffContractToShiftKpi, requestCrossJump } from "../utils/crossToolBridge";
import { formatVnd } from "../utils/productCatalog";

interface QuickContractReceiptTabProps {
  lang: Language;
}

const CONTRACTS_LOG_KEY = "socialflow_contracts_log_v1";

type DocTemplateType = "deposit" | "wholesale" | "payment";

interface ContractLogItem {
  id: string;
  docNumber: string;
  docType: DocTemplateType;
  partyBName: string;
  partyBPhone: string;
  totalVnd: number;
  depositVnd: number;
  createdAt: string;
}

const DOC_TITLES: Record<DocTemplateType, { titleVi: string; shortVi: string; prefix: string }> = {
  deposit: {
    titleVi: "BIÊN BẢN XÁC NHẬN ĐẶT CỌC",
    shortVi: "Biên bản đặt cọc",
    prefix: "BBDC",
  },
  wholesale: {
    titleVi: "HỢP ĐỒNG CUNG CẤP HÀNG SỈ",
    shortVi: "Hợp đồng hàng sỉ",
    prefix: "HDS",
  },
  payment: {
    titleVi: "GIẤY XÁC NHẬN THANH TOÁN",
    shortVi: "Xác nhận thanh toán",
    prefix: "XNTT",
  },
};

function loadContractLogs(): ContractLogItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CONTRACTS_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface SignaturePadProps {
  label: string;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onChange: () => void;
}

function SignaturePad({ label, canvasRef, onChange }: SignaturePadProps) {
  const drawingRef = useRef(false);

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / rect.width;
    const scaleY = e.currentTarget.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pt = getPt(e);
    drawingRef.current = true;
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pt = getPt(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handleUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    onChange();
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    onChange();
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{label}</span>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-600"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Ký lại</span>
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={420}
        height={160}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        className="w-full h-28 bg-white border border-dashed border-slate-300 dark:border-slate-600 rounded-lg touch-none cursor-crosshair"
      />
    </div>
  );
}

export function QuickContractReceiptTab({ lang }: QuickContractReceiptTabProps) {
  const brand = loadWhiteLabelBrandConfig();
  const [docType, setDocType] = useState<DocTemplateType>("deposit");
  const [logs, setLogs] = useState<ContractLogItem[]>(() => loadContractLogs());

  const [partyAName, setPartyAName] = useState<string>(brand.brandName || "Cửa Hàng SocialFlow");
  const [partyAPhone, setPartyAPhone] = useState<string>(brand.hotline || "0909 000 888");
  const [partyAAddress, setPartyAAddress] = useState<string>(
    brand.address || "Quận 1, TP. Hồ Chí Minh",
  );

  useEffect(() => {
    const sync = () => {
      const next = loadWhiteLabelBrandConfig();
      if (next.brandName) setPartyAName(next.brandName);
      if (next.hotline) setPartyAPhone(next.hotline);
      if (next.address) setPartyAAddress(next.address);
    };
    window.addEventListener(BRAND_UPDATED_EVENT, sync);
    return () => window.removeEventListener(BRAND_UPDATED_EVENT, sync);
  }, []);

  const [partyBName, setPartyBName] = useState<string>("Chị Lê Hồng Nhung — Đại lý Cần Thơ");
  const [partyBPhone, setPartyBPhone] = useState<string>("0912 345 678");
  const [partyBIdCard, setPartyBIdCard] = useState<string>("079095001234");
  const [partyBAddress, setPartyBAddress] = useState<string>("Ninh Kiều, TP. Cần Thơ");

  const [itemsSummary, setItemsSummary] = useState<string>(
    "50kg Cà phê Robusta Honey rang mộc + 20kg Arabica Cầu Đất (đóng gói túi zip 500g có van 1 chiều).",
  );
  const [totalVnd, setTotalVnd] = useState<number>(18500000);
  const [depositVnd, setDepositVnd] = useState<number>(5000000);
  const [deliveryDate, setDeliveryDate] = useState<string>(() => {
    const d = new Date(Date.now() + 3 * 86_400_000);
    return d.toISOString().slice(0, 10);
  });
  const [extraTerms, setExtraTerms] = useState<string>(
    "Bên A cam kết giao đúng chất lượng, đủ số lượng theo lịch hẹn. Phần thanh toán còn lại được tất toán khi Bên B kiểm tra và nhận đủ hàng.",
  );

  const sigARef = useRef<HTMLCanvasElement | null>(null);
  const sigBRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sigTick, setSigTick] = useState<number>(0);

  const remainingVnd = Math.max(0, totalVnd - depositVnd);
  const docNumber = `${DOC_TITLES[docType].prefix}-${new Date().getFullYear()}-${String(logs.length + 1).padStart(3, "0")}`;

  useEffect(() => {
    let cancelled = false;
    const renderDoc = async () => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const w = 1240;
      const h = 1754;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const qrUrl = await QRCode.toDataURL(
        `${docNumber} | ${DOC_TITLES[docType].shortVi} | A:${partyAName} | B:${partyBName} | Tong:${formatVnd(totalVnd)} | Coc:${formatVnd(depositVnd)}`,
        { width: 180, margin: 1 },
      );
      if (cancelled) return;

      const qrImg = new Image();
      qrImg.onload = () => {
        if (cancelled) return;
        // Clean A4 paper background
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, w, h);

        // Outer subtle border frame
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 3;
        ctx.strokeRect(48, 48, w - 96, h - 96);

        // National motto header
        ctx.fillStyle = "#0F172A";
        ctx.textAlign = "center";
        ctx.font = "700 24px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", w / 2, 118);
        ctx.font = "600 22px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("Độc lập - Tự do - Hạnh phúc", w / 2, 152);

        ctx.strokeStyle = "#0F172A";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w / 2 - 140, 168);
        ctx.lineTo(w / 2 + 140, 168);
        ctx.stroke();

        // Main document title
        ctx.font = "800 42px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(DOC_TITLES[docType].titleVi, w / 2, 246);

        ctx.fillStyle = "#475569";
        ctx.font = "600 22px 'JetBrains Mono', monospace";
        ctx.fillText(
          `Số: ${docNumber} · Ngày lập: ${new Date().toLocaleDateString("vi-VN")}`,
          w / 2,
          288,
        );

        // QR Verification Stamp top-right
        ctx.drawImage(qrImg, w - 240, 88, 156, 156);

        const drawWrapped = (text: string, x: number, startY: number, maxW: number, lineH: number) => {
          const words = text.split(/\s+/);
          let line = "";
          let y = startY;
          for (const word of words) {
            const test = line ? `${line} ${word}` : word;
            if (ctx.measureText(test).width > maxW && line) {
              ctx.fillText(line, x, y);
              line = word;
              y += lineH;
            } else {
              line = test;
            }
          }
          if (line) {
            ctx.fillText(line, x, y);
            y += lineH;
          }
          return y;
        };

        ctx.textAlign = "left";
        let y = 360;

        // Party A
        ctx.fillStyle = "#0F172A";
        ctx.font = "700 26px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("BÊN A (BÊN BÁN / NHẬN CỌC):", 96, y);
        y += 38;
        ctx.font = "500 24px 'Plus Jakarta Sans', sans-serif";
        ctx.fillStyle = "#1E293B";
        ctx.fillText(`Đơn vị / Đại diện: ${partyAName}`, 96, y);
        y += 36;
        ctx.fillText(`Điện thoại: ${partyAPhone}   ·   Địa chỉ: ${partyAAddress}`, 96, y);
        y += 56;

        // Party B
        ctx.fillStyle = "#0F172A";
        ctx.font = "700 26px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("BÊN B (BÊN MUA / ĐẶT CỌC):", 96, y);
        y += 38;
        ctx.font = "500 24px 'Plus Jakarta Sans', sans-serif";
        ctx.fillStyle = "#1E293B";
        ctx.fillText(`Họ tên / Đối tác: ${partyBName}`, 96, y);
        y += 36;
        ctx.fillText(`Điện thoại: ${partyBPhone}   ·   CCCD/MST: ${partyBIdCard}`, 96, y);
        y += 36;
        ctx.fillText(`Địa chỉ giao nhận: ${partyBAddress}`, 96, y);
        y += 58;

        // Goods & Value Section
        ctx.fillStyle = "#0F172A";
        ctx.font = "700 26px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("NỘI DUNG HÀNG HÓA & GIÁ TRỊ THỎA THUẬN:", 96, y);
        y += 38;
        ctx.fillStyle = "#1E293B";
        ctx.font = "500 24px 'Plus Jakarta Sans', sans-serif";
        y = drawWrapped(itemsSummary, 96, y, w - 192, 36);
        y += 24;

        // Financial Summary Box
        ctx.fillStyle = "#F8FAFC";
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(96, y, w - 192, 184, 16);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#334155";
        ctx.font = "600 24px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("Tổng giá trị đơn hàng:", 128, y + 50);
        ctx.fillText(
          docType === "payment" ? "Số tiền đã thanh toán:" : "Số tiền đặt cọc đợt này:",
          128,
          y + 100,
        );
        ctx.fillText("Số tiền còn lại cần thanh toán:", 128, y + 150);

        ctx.textAlign = "right";
        ctx.fillStyle = "#0F172A";
        ctx.font = "700 28px 'JetBrains Mono', monospace";
        ctx.fillText(formatVnd(totalVnd), w - 128, y + 50);
        ctx.fillStyle = "#047857";
        ctx.fillText(formatVnd(depositVnd), w - 128, y + 100);
        ctx.fillStyle = "#B45309";
        ctx.fillText(formatVnd(remainingVnd), w - 128, y + 150);

        y += 230;
        ctx.textAlign = "left";
        ctx.fillStyle = "#0F172A";
        ctx.font = "700 25px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(`THỜI HẠN GIAO HÀNG DỰ KIẾN: ${deliveryDate}`, 96, y);
        y += 46;

        ctx.fillText("ĐIỀU KHOẢN CAM KẾT:", 96, y);
        y += 36;
        ctx.fillStyle = "#334155";
        ctx.font = "400 23px 'Plus Jakarta Sans', sans-serif";
        y = drawWrapped(extraTerms, 96, y, w - 192, 34);

        // Signatures Area at Bottom
        const sigY = 1360;
        ctx.textAlign = "center";
        ctx.fillStyle = "#0F172A";
        ctx.font = "700 25px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("ĐẠI DIỆN BÊN A", 330, sigY);
        ctx.fillText("ĐẠI DIỆN BÊN B", w - 330, sigY);

        ctx.fillStyle = "#64748B";
        ctx.font = "italic 20px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("(Ký và ghi rõ họ tên)", 330, sigY + 32);
        ctx.fillText("(Ký và ghi rõ họ tên)", w - 330, sigY + 32);

        if (sigARef.current) {
          ctx.drawImage(sigARef.current, 140, sigY + 48, 380, 145);
        }
        if (sigBRef.current) {
          ctx.drawImage(sigBRef.current, w - 520, sigY + 48, 380, 145);
        }

        ctx.fillStyle = "#0F172A";
        ctx.font = "600 22px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(partyAName.slice(0, 32), 330, sigY + 230);
        ctx.fillText(partyBName.slice(0, 32), w - 330, sigY + 230);
      };
      qrImg.src = qrUrl;
    };
    void renderDoc();
    return () => {
      cancelled = true;
    };
  }, [
    docType,
    docNumber,
    partyAName,
    partyAPhone,
    partyAAddress,
    partyBName,
    partyBPhone,
    partyBIdCard,
    partyBAddress,
    itemsSummary,
    totalVnd,
    depositVnd,
    remainingVnd,
    deliveryDate,
    extraTerms,
    sigTick,
  ]);

  const handleSaveAndDownload = () => {
    const newItem: ContractLogItem = {
      id: `doc-${Date.now()}`,
      docNumber,
      docType,
      partyBName: partyBName.trim() || "Khách hàng",
      partyBPhone: partyBPhone.trim(),
      totalVnd,
      depositVnd,
      createdAt: new Date().toLocaleDateString("vi-VN"),
    };
    const next = [newItem, ...logs].slice(0, 50);
    setLogs(next);
    try {
      window.localStorage.setItem(CONTRACTS_LOG_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }

    const canvas = previewCanvasRef.current;
    if (canvas) {
      const link = document.createElement("a");
      link.download = `${docNumber}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileSignature className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              {lang === "vi"
                ? "Biên Bản Đặt Cọc & Hợp Đồng Sỉ Ký Tay Trực Tiếp"
                : "Quick Deposit Receipts & Digital Signature Contracts"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Điền nhanh 30 giây, ký tay trực tiếp bằng ngón tay trên Mobile và xuất bản A4 có QR xác thực gửi Zalo ngay.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto no-scrollbar mobile-scroll-tabs self-start">
          {(["deposit", "wholesale", "payment"] as DocTemplateType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setDocType(type)}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                docType === type
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {DOC_TITLES[type].shortVi}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Form + Dual Touch Signature Pads */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Bên A (Shop / Công ty)</span>
              <input
                type="text"
                value={partyAName}
                onChange={(e) => setPartyAName(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Hotline Bên A</span>
              <input
                type="text"
                value={partyAPhone}
                onChange={(e) => setPartyAPhone(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs text-slate-600 dark:text-slate-400">Địa chỉ Bên A</span>
              <input
                type="text"
                value={partyAAddress}
                onChange={(e) => setPartyAAddress(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Bên B (Khách hàng / Đại lý)</span>
              <input
                type="text"
                value={partyBName}
                onChange={(e) => setPartyBName(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">SĐT Bên B</span>
              <input
                type="text"
                value={partyBPhone}
                onChange={(e) => setPartyBPhone(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">CCCD / Mã số thuế</span>
              <input
                type="text"
                value={partyBIdCard}
                onChange={(e) => setPartyBIdCard(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Địa chỉ giao nhận</span>
              <input
                type="text"
                value={partyBAddress}
                onChange={(e) => setPartyBAddress(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Danh mục hàng hóa / Dịch vụ</span>
              <textarea
                rows={2}
                value={itemsSummary}
                onChange={(e) => setItemsSummary(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Tổng giá trị (VND)</span>
                <input
                  type="number"
                  step={100000}
                  value={totalVnd}
                  onChange={(e) => setTotalVnd(Number(e.target.value) || 0)}
                  className="w-full min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Đã cọc / Thanh toán</span>
                <input
                  type="number"
                  step={100000}
                  value={depositVnd}
                  onChange={(e) => setDepositVnd(Number(e.target.value) || 0)}
                  className="w-full min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Ngày giao hàng</span>
                <input
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Điều khoản cam kết</span>
              <textarea
                rows={2}
                value={extraTerms}
                onChange={(e) => setExtraTerms(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
          </div>

          {/* Touch Signature Pads */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SignaturePad
              label="Chữ ký tay Bên A"
              canvasRef={sigARef}
              onChange={() => setSigTick((t) => t + 1)}
            />
            <SignaturePad
              label="Chữ ký tay Bên B (Khách)"
              canvasRef={sigBRef}
              onChange={() => setSigTick((t) => t + 1)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleSaveAndDownload}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg"
            >
              <Download className="w-4 h-4" />
              <span>Lưu & Tải bản A4 (.PNG)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const amount = totalVnd > 0 ? totalVnd : depositVnd;
                const res = handoffContractToShiftKpi({ revenueVnd: amount });
                requestCrossJump({
                  section: "scheduler",
                  subTab: "shift-kpi",
                  toast: res.updated
                    ? `Đã cộng ${formatVnd(amount)} vào doanh số KPI của ${res.staffName}!`
                    : "Mở bảng Ca trực & KPI để cộng doanh số hợp đồng.",
                });
              }}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 rounded-lg"
            >
              <span>Cộng doanh số vào KPI Sale →</span>
            </button>
          </div>
        </div>

        {/* Live A4 Canvas Preview */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col items-center justify-start space-y-3">
          <div className="w-full max-w-[440px]">
            <canvas
              ref={previewCanvasRef}
              className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Mã hồ sơ: {docNumber} · Còn lại: {formatVnd(remainingVnd)}
          </p>
        </div>
      </div>

      {/* Saved Log */}
      {logs.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Lịch sử biên bản & hợp đồng đã xuất ({logs.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Số chứng từ</th>
                  <th className="py-2 px-3 font-medium">Loại văn bản</th>
                  <th className="py-2 px-3 font-medium">Đối tác / Khách</th>
                  <th className="py-2 px-3 font-medium text-right">Tổng giá trị</th>
                  <th className="py-2 px-3 font-medium text-right">Đã cọc</th>
                  <th className="py-2 pl-2 text-right">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {item.docNumber}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                      {DOC_TITLES[item.docType].shortVi} · {item.createdAt}
                    </td>
                    <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200">
                      {item.partyBName} ({item.partyBPhone})
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {formatVnd(item.totalVnd)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                      {formatVnd(item.depositVnd)}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <button
                        type="button"
                        aria-label="Xóa bản ghi"
                        onClick={() => {
                          const next = logs.filter((x) => x.id !== item.id);
                          setLogs(next);
                          try {
                            window.localStorage.setItem(CONTRACTS_LOG_KEY, JSON.stringify(next));
                          } catch {
                            // ignore
                          }
                        }}
                        className="p-2 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
