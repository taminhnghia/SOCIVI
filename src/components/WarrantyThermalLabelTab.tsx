import React, { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer, QrCode, Search, ShieldCheck, Tag, Trash2 } from "lucide-react";
import type { Language } from "../types/app";
import { loadWhiteLabelBrandConfig } from "../utils/brandConfig";
import { formatVnd, loadProductCatalog } from "../utils/productCatalog";

interface WarrantyThermalLabelTabProps {
  lang: Language;
}

const WARRANTY_STORAGE_KEY = "socialflow_warranty_records_v1";

type ToolMode = "warranty-card" | "thermal-labels";
type ThermalSizeId = "50x30" | "80x80" | "a6";

interface WarrantyRecord {
  id: string;
  serial: string;
  productName: string;
  customerName: string;
  customerPhone: string;
  purchaseDate: string;
  months: number;
  expiryDate: string;
  note: string;
}

function addMonthsIso(dateIso: string, months: number): string {
  const d = new Date(dateIso || Date.now());
  if (Number.isNaN(d.getTime())) return dateIso;
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

function loadWarrantyRecords(): WarrantyRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WARRANTY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function WarrantyThermalLabelTab({ lang }: WarrantyThermalLabelTabProps) {
  const brand = loadWhiteLabelBrandConfig();
  const catalog = useMemo(() => loadProductCatalog(), []);
  const [mode, setMode] = useState<ToolMode>("warranty-card");

  // Warranty card state
  const [records, setRecords] = useState<WarrantyRecord[]>(() => loadWarrantyRecords());
  const [serialPrefix, setSerialPrefix] = useState<string>("BH-2026");
  const [serialSeq, setSerialSeq] = useState<number>(() => loadWarrantyRecords().length + 1);
  const [productName, setProductName] = useState<string>(
    catalog[0]?.name || "Máy Pha Cà Phê Mini Văn Phòng",
  );
  const [customerName, setCustomerName] = useState<string>("Anh Trần Minh Khoa");
  const [customerPhone, setCustomerPhone] = useState<string>("0909888777");
  const [purchaseDate, setPurchaseDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [warrantyMonths, setWarrantyMonths] = useState<number>(12);
  const [warrantyTerms, setWarrantyTerms] = useState<string>(
    "1 đổi 1 trong 30 ngày nếu lỗi từ nhà sản xuất. Quét mã QR bên phải để tra cứu hạn bảo hành & nhắn Zalo hỗ trợ kỹ thuật 24/7.",
  );
  const [lookupQuery, setLookupQuery] = useState<string>("");

  // Thermal label state
  const [labelSize, setLabelSize] = useState<ThermalSizeId>("50x30");
  const [labelProduct, setLabelProduct] = useState<string>(catalog[0]?.name || "Cà Phê Rang Mộc 500g");
  const [labelPriceVnd, setLabelPriceVnd] = useState<number>(catalog[0]?.retailPriceVnd || 245000);
  const [labelSkuPrefix, setLabelSkuPrefix] = useState<string>("SP26");
  const [labelStartNumber, setLabelStartNumber] = useState<number>(101);
  const [labelBatchCount, setLabelBatchCount] = useState<number>(6);
  const [labelNote, setLabelNote] = useState<string>("NSX: Hôm nay · HSD: 12 tháng");

  const warrantyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const labelCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const currentSerial = `${serialPrefix}-${String(serialSeq).padStart(4, "0")}`;
  const expiryDate = addMonthsIso(purchaseDate, warrantyMonths);

  // Render Electronic Warranty Card PNG
  useEffect(() => {
    if (mode !== "warranty-card") return;
    let cancelled = false;
    const render = async () => {
      const canvas = warrantyCanvasRef.current;
      if (!canvas) return;
      const w = 1080;
      const h = 1350;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const brandTitle = brand.brandName || "SocialFlow Official";
      const hotline = brand.hotline || "0909 000 888";
      const website = brand.websiteUrl || "https://socialflow.vn";

      const qrPayload = `BAO HANH DIEN TU\nShop: ${brandTitle}\nSerial: ${currentSerial}\nSP: ${productName}\nKhach: ${customerName} (${customerPhone})\nHet han: ${expiryDate}\nHotline: ${hotline}`;
      const qrDataUrl = await QRCode.toDataURL(qrPayload, {
        width: 280,
        margin: 1,
        color: { dark: "#0F172A", light: "#FFFFFF" },
      });
      if (cancelled) return;

      const qrImg = new Image();
      qrImg.onload = () => {
        if (cancelled) return;
        // Background
        ctx.fillStyle = "#F8FAFC";
        ctx.fillRect(0, 0, w, h);

        // Top Navy Header Band
        ctx.fillStyle = "#0F172A";
        ctx.fillRect(0, 0, w, 260);

        ctx.fillStyle = "#38BDF8";
        ctx.font = "700 24px 'Plus Jakarta Sans', sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(brandTitle.toUpperCase(), 64, 86);

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "800 54px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("PHIẾU BẢO HÀNH ĐIỆN TỬ", 64, 158);

        ctx.fillStyle = "#CBD5E1";
        ctx.font = "600 26px 'JetBrains Mono', monospace";
        ctx.fillText(`MÃ SERIAL: ${currentSerial}`, 64, 214);

        // Main Info Card
        ctx.fillStyle = "#FFFFFF";
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(56, 304, w - 112, 620, 24);
        ctx.fill();
        ctx.stroke();

        const rows: [string, string][] = [
          ["Sản phẩm áp dụng", productName],
          ["Khách hàng", customerName],
          ["Số điện thoại", customerPhone],
          ["Ngày kích hoạt", purchaseDate],
          ["Thời hạn bảo hành", `${warrantyMonths} tháng`],
          ["Ngày hết hạn", expiryDate],
        ];

        let y = 368;
        rows.forEach(([label, val], idx) => {
          ctx.fillStyle = "#64748B";
          ctx.font = "500 26px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(label, 96, y);

          ctx.fillStyle = idx === 5 ? "#047857" : "#0F172A";
          ctx.font = idx === 0 || idx === 5 ? "700 30px 'Plus Jakarta Sans', sans-serif" : "600 28px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(val.slice(0, 40), 380, y);

          if (idx < rows.length - 1) {
            ctx.strokeStyle = "#E2E8F0";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(96, y + 32);
            ctx.lineTo(w - 96, y + 32);
            ctx.stroke();
          }
          y += 92;
        });

        // Bottom Terms + QR Zone
        ctx.fillStyle = "#FFFFFF";
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(56, 956, w - 112, 336, 24);
        ctx.fill();
        ctx.stroke();

        // Draw QR on right
        ctx.drawImage(qrImg, w - 360, 984, 260, 260);
        ctx.fillStyle = "#475569";
        ctx.font = "600 20px 'Plus Jakarta Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Quét QR xác thực & hỗ trợ", w - 230, 1268);

        // Terms on left
        ctx.textAlign = "left";
        ctx.fillStyle = "#0F172A";
        ctx.font = "700 26px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("Chính sách & Hỗ trợ kỹ thuật", 96, 1006);

        ctx.fillStyle = "#475569";
        ctx.font = "400 23px 'Plus Jakarta Sans', sans-serif";
        const words = warrantyTerms.split(/\s+/);
        let line = "";
        let ty = 1054;
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > 560 && line) {
            ctx.fillText(line, 96, ty);
            line = word;
            ty += 34;
            if (ty > 1180) break;
          } else {
            line = test;
          }
        }
        if (line && ty <= 1190) ctx.fillText(line, 96, ty);

        ctx.fillStyle = "#0F172A";
        ctx.font = "700 24px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(`Hotline bảo hành: ${hotline}`, 96, 1236);
        ctx.fillStyle = "#64748B";
        ctx.font = "500 20px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(website, 96, 1268);
      };
      qrImg.src = qrDataUrl;
    };
    void render();
    return () => {
      cancelled = true;
    };
  }, [
    mode,
    currentSerial,
    productName,
    customerName,
    customerPhone,
    purchaseDate,
    warrantyMonths,
    expiryDate,
    warrantyTerms,
    brand.brandName,
    brand.hotline,
    brand.websiteUrl,
  ]);

  // Render Single Thermal Label Preview (sharp monochrome)
  useEffect(() => {
    if (mode !== "thermal-labels") return;
    let cancelled = false;
    const renderLabel = async () => {
      const canvas = labelCanvasRef.current;
      if (!canvas) return;
      const dims =
        labelSize === "50x30"
          ? { w: 600, h: 360 }
          : labelSize === "80x80"
            ? { w: 720, h: 720 }
            : { w: 760, h: 1120 };
      canvas.width = dims.w;
      canvas.height = dims.h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const sampleSerial = `${labelSkuPrefix}-${String(labelStartNumber).padStart(4, "0")}`;
      const brandTitle = brand.brandName || "SocialFlow";
      const hotline = brand.hotline || "0909 000 888";
      const qrDataUrl = await QRCode.toDataURL(
        `${brandTitle} | ${labelProduct} | ${sampleSerial} | ${formatVnd(labelPriceVnd)} | ${hotline}`,
        { width: 220, margin: 1, color: { dark: "#000000", light: "#FFFFFF" } },
      );
      if (cancelled) return;

      const qrImg = new Image();
      qrImg.onload = () => {
        if (cancelled) return;
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, dims.w, dims.h);
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, dims.w - 20, dims.h - 20);

        if (labelSize === "50x30") {
          ctx.drawImage(qrImg, dims.w - 210, 75, 180, 180);
          ctx.fillStyle = "#000000";
          ctx.font = "700 22px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(brandTitle.toUpperCase().slice(0, 22), 28, 48);

          ctx.font = "800 28px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(labelProduct.slice(0, 22), 28, 106);

          ctx.font = "800 36px 'JetBrains Mono', monospace";
          ctx.fillText(formatVnd(labelPriceVnd), 28, 166);

          ctx.font = "700 22px 'JetBrains Mono', monospace";
          ctx.fillText(`SKU: ${sampleSerial}`, 28, 224);

          ctx.font = "500 18px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(labelNote.slice(0, 34), 28, 274);
          ctx.fillText(`Hotline: ${hotline}`, 28, 314);
        } else {
          // 80x80 or A6 vertical thermal layout
          ctx.fillStyle = "#000000";
          ctx.textAlign = "center";
          ctx.font = "800 34px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(brandTitle.toUpperCase(), dims.w / 2, 74);

          ctx.beginPath();
          ctx.moveTo(36, 100);
          ctx.lineTo(dims.w - 36, 100);
          ctx.stroke();

          ctx.font = "800 38px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(labelProduct.slice(0, 28), dims.w / 2, 168);

          ctx.font = "800 50px 'JetBrains Mono', monospace";
          ctx.fillText(formatVnd(labelPriceVnd), dims.w / 2, 240);

          const qrSize = labelSize === "80x80" ? 260 : 380;
          ctx.drawImage(qrImg, (dims.w - qrSize) / 2, 280, qrSize, qrSize);

          const afterQrY = 280 + qrSize + 52;
          ctx.font = "700 28px 'JetBrains Mono', monospace";
          ctx.fillText(`SERIAL: ${sampleSerial}`, dims.w / 2, afterQrY);

          ctx.font = "500 24px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(labelNote.slice(0, 42), dims.w / 2, afterQrY + 46);
          ctx.fillText(`CSKH / Bảo hành: ${hotline}`, dims.w / 2, afterQrY + 88);
        }
      };
      qrImg.src = qrDataUrl;
    };
    void renderLabel();
    return () => {
      cancelled = true;
    };
  }, [
    mode,
    labelSize,
    labelProduct,
    labelPriceVnd,
    labelSkuPrefix,
    labelStartNumber,
    labelNote,
    brand.brandName,
    brand.hotline,
  ]);

  const handleIssueAndDownloadWarranty = () => {
    const newRecord: WarrantyRecord = {
      id: `war-${Date.now()}`,
      serial: currentSerial,
      productName: productName.trim() || "Sản phẩm",
      customerName: customerName.trim() || "Khách hàng",
      customerPhone: customerPhone.trim(),
      purchaseDate,
      months: warrantyMonths,
      expiryDate,
      note: warrantyTerms,
    };
    const next = [newRecord, ...records.filter((r) => r.serial !== newRecord.serial)].slice(0, 200);
    setRecords(next);
    setSerialSeq((s) => s + 1);
    try {
      window.localStorage.setItem(WARRANTY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }

    const canvas = warrantyCanvasRef.current;
    if (canvas) {
      const link = document.createElement("a");
      link.download = `phieu-bao-hanh-${newRecord.serial}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    }
  };

  const handleDownloadBatchLabelsSheet = async () => {
    const cols = labelSize === "50x30" ? 2 : 1;
    const tileW = labelSize === "50x30" ? 600 : 720;
    const tileH = labelSize === "50x30" ? 360 : labelSize === "80x80" ? 720 : 1020;
    const count = Math.max(1, Math.min(20, labelBatchCount));
    const rows = Math.ceil(count / cols);

    const sheet = document.createElement("canvas");
    sheet.width = cols * tileW + (cols + 1) * 20;
    sheet.height = rows * tileH + (rows + 1) * 20;
    const ctx = sheet.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, sheet.width, sheet.height);

    const brandTitle = brand.brandName || "SocialFlow";
    const hotline = brand.hotline || "0909 000 888";

    for (let i = 0; i < count; i += 1) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const ox = 20 + col * (tileW + 20);
      const oy = 20 + row * (tileH + 20);
      const serial = `${labelSkuPrefix}-${String(labelStartNumber + i).padStart(4, "0")}`;

      const qrUrl = await QRCode.toDataURL(
        `${brandTitle} | ${labelProduct} | ${serial} | ${formatVnd(labelPriceVnd)} | ${hotline}`,
        { width: 200, margin: 1 },
      );
      const img = await new Promise<HTMLImageElement>((resolve) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.src = qrUrl;
      });

      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 3;
      ctx.strokeRect(ox, oy, tileW, tileH);

      if (labelSize === "50x30") {
        ctx.drawImage(img, ox + tileW - 195, oy + 80, 170, 170);
        ctx.fillStyle = "#000000";
        ctx.textAlign = "left";
        ctx.font = "700 22px sans-serif";
        ctx.fillText(brandTitle.toUpperCase().slice(0, 22), ox + 22, oy + 44);
        ctx.font = "800 26px sans-serif";
        ctx.fillText(labelProduct.slice(0, 22), ox + 22, oy + 96);
        ctx.font = "800 34px monospace";
        ctx.fillText(formatVnd(labelPriceVnd), ox + 22, oy + 154);
        ctx.font = "700 22px monospace";
        ctx.fillText(`SKU: ${serial}`, ox + 22, oy + 208);
        ctx.font = "500 18px sans-serif";
        ctx.fillText(labelNote.slice(0, 34), ox + 22, oy + 258);
        ctx.fillText(`Hotline: ${hotline}`, ox + 22, oy + 298);
      } else {
        ctx.fillStyle = "#000000";
        ctx.textAlign = "center";
        ctx.font = "800 32px sans-serif";
        ctx.fillText(brandTitle.toUpperCase(), ox + tileW / 2, oy + 62);
        ctx.font = "800 34px sans-serif";
        ctx.fillText(labelProduct.slice(0, 28), ox + tileW / 2, oy + 136);
        ctx.font = "800 44px monospace";
        ctx.fillText(formatVnd(labelPriceVnd), ox + tileW / 2, oy + 204);
        ctx.drawImage(img, ox + (tileW - 260) / 2, oy + 240, 260, 260);
        ctx.font = "700 26px monospace";
        ctx.fillText(`SERIAL: ${serial}`, ox + tileW / 2, oy + 548);
        ctx.font = "500 22px sans-serif";
        ctx.fillText(labelNote.slice(0, 40), ox + tileW / 2, oy + 594);
        ctx.fillText(`Hotline: ${hotline}`, ox + tileW / 2, oy + 634);
      }
    }

    const link = document.createElement("a");
    link.download = `bo-${count}-tem-qr-${labelSize}-${Date.now()}.png`;
    link.href = sheet.toDataURL("image/png");
    link.click();
  };

  const filteredRecords = useMemo(() => {
    const q = lookupQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.serial.toLowerCase().includes(q) ||
        r.customerPhone.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.productName.toLowerCase().includes(q),
    );
  }, [records, lookupQuery]);

  return (
    <div className="space-y-5">
      {/* Header & Mode Switch */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === "vi"
              ? "Phiếu Bảo Hành Điện Tử & Tem Nhãn QR In Nhiệt"
              : "Electronic Warranty Cards & Thermal QR Labels"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tạo phiếu bảo hành ảnh HD gửi Zalo có QR tra cứu hoặc xuất loạt tem sản phẩm khổ 50×30mm, 80×80mm, A6.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setMode("warranty-card")}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              mode === "warranty-card"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Phiếu Bảo Hành</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("thermal-labels")}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              mode === "thermal-labels"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Tem Nhãn In Nhiệt</span>
          </button>
        </div>
      </div>

      {mode === "warranty-card" ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5">
              {catalog.length > 0 && (
                <select
                  aria-label="Chọn sản phẩm từ kho"
                  defaultValue=""
                  onChange={(e) => {
                    const p = catalog.find((x) => x.id === e.target.value);
                    if (p) setProductName(p.name);
                  }}
                  className="w-full min-h-[40px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg"
                >
                  <option value="" disabled>
                    Chọn nhanh sản phẩm từ Kho hàng...
                  </option>
                  {catalog.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Tiền tố Serial</span>
                  <input
                    type="text"
                    value={serialPrefix}
                    onChange={(e) => setSerialPrefix(e.target.value)}
                    className="w-full min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Số thứ tự tự tăng</span>
                  <input
                    type="number"
                    min={1}
                    value={serialSeq}
                    onChange={(e) => setSerialSeq(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Tên sản phẩm / Model</span>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Tên khách hàng</span>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600 dark:text-slate-400">SĐT kích hoạt</span>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Ngày mua</span>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Thời hạn bảo hành</span>
                  <select
                    value={warrantyMonths}
                    onChange={(e) => setWarrantyMonths(Number(e.target.value))}
                    className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                  >
                    <option value={3}>3 tháng</option>
                    <option value={6}>6 tháng</option>
                    <option value={12}>12 tháng</option>
                    <option value={24}>24 tháng</option>
                    <option value={36}>36 tháng</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Điều kiện & lưu ý bảo hành</span>
                <textarea
                  rows={3}
                  value={warrantyTerms}
                  onChange={(e) => setWarrantyTerms(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>

              <button
                type="button"
                onClick={handleIssueAndDownloadWarranty}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg"
              >
                <Download className="w-4 h-4" />
                <span>Lưu sổ & Tải phiếu bảo hành HD (.PNG)</span>
              </button>
            </div>

            <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col items-center justify-center">
              <div className="w-full max-w-[380px]">
                <canvas
                  ref={warrantyCanvasRef}
                  className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700"
                />
              </div>
              <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Serial: {currentSerial} · Hết hạn: {expiryDate}
              </p>
            </div>
          </div>

          {/* Warranty Registry Lookup */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Sổ tra cứu bảo hành đã phát hành ({records.length})
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  placeholder="Tìm theo Serial, SĐT hoặc tên..."
                  className="w-full min-h-[38px] pl-8 pr-3 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </div>
            </div>

            {filteredRecords.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                Chưa có phiếu bảo hành nào được phát hành. Bấm nút tải phiếu ở trên để lưu tự động vào sổ.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3 font-medium">Serial</th>
                      <th className="py-2 px-3 font-medium">Sản phẩm</th>
                      <th className="py-2 px-3 font-medium">Khách hàng · SĐT</th>
                      <th className="py-2 px-3 font-medium">Hạn bảo hành</th>
                      <th className="py-2 pl-2 text-right">Xóa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredRecords.map((rec) => {
                      const active = rec.expiryDate >= new Date().toISOString().slice(0, 10);
                      return (
                        <tr key={rec.id}>
                          <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {rec.serial}
                          </td>
                          <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200">{rec.productName}</td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                            {rec.customerName} · <span className="font-mono">{rec.customerPhone}</span>
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums">
                            <span className={active ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>
                              {rec.expiryDate} ({active ? "Còn hạn" : "Hết hạn"})
                            </span>
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <button
                              type="button"
                              aria-label="Xóa phiếu bảo hành"
                              onClick={() => {
                                const next = records.filter((x) => x.id !== rec.id);
                                setRecords(next);
                                try {
                                  window.localStorage.setItem(WARRANTY_STORAGE_KEY, JSON.stringify(next));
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
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        /* Thermal Labels Batch Builder */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Khổ giấy in nhiệt</span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(
                  [
                    { id: "50x30", label: "50×30mm" },
                    { id: "80x80", label: "80×80mm" },
                    { id: "a6", label: "A6 (100×150)" },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setLabelSize(s.id)}
                    className={`min-h-[36px] px-3 text-xs font-medium rounded-md ${
                      labelSize === s.id
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {catalog.length > 0 && (
              <select
                aria-label="Chọn sản phẩm in tem"
                defaultValue=""
                onChange={(e) => {
                  const p = catalog.find((x) => x.id === e.target.value);
                  if (!p) return;
                  setLabelProduct(p.name);
                  setLabelPriceVnd(p.retailPriceVnd);
                }}
                className="w-full min-h-[40px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg"
              >
                <option value="" disabled>
                  Nạp sản phẩm từ Kho hàng...
                </option>
                {catalog.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatVnd(p.retailPriceVnd)})
                  </option>
                ))}
              </select>
            )}

            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Tên sản phẩm in trên tem</span>
              <input
                type="text"
                value={labelProduct}
                onChange={(e) => setLabelProduct(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Giá bán in tem (VND)</span>
                <input
                  type="number"
                  step={1000}
                  value={labelPriceVnd}
                  onChange={(e) => setLabelPriceVnd(Number(e.target.value) || 0)}
                  className="w-full min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Tiền tố mã SKU / Lô</span>
                <input
                  type="text"
                  value={labelSkuPrefix}
                  onChange={(e) => setLabelSkuPrefix(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Serial bắt đầu từ</span>
                <input
                  type="number"
                  min={1}
                  value={labelStartNumber}
                  onChange={(e) => setLabelStartNumber(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">Số tem xuất 1 tờ (1–20)</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={labelBatchCount}
                  onChange={(e) => setLabelBatchCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  className="w-full min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Ghi chú NSX / HSD / Lô hàng</span>
              <input
                type="text"
                value={labelNote}
                onChange={(e) => setLabelNote(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handleDownloadBatchLabelsSheet}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg"
              >
                <QrCode className="w-4 h-4" />
                <span>Xuất bộ {labelBatchCount} tem QR tự tăng (.PNG)</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
              >
                <Printer className="w-4 h-4" />
                <span>In ngay</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col items-center justify-center space-y-3">
            <canvas
              ref={labelCanvasRef}
              className="max-w-full max-h-[460px] w-auto h-auto rounded-lg border border-slate-300 dark:border-slate-700 bg-white"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Xem trước 1 tem chuẩn đen-trắng tương phản cao cho máy in nhiệt Xprinter / HPRT / A6.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
