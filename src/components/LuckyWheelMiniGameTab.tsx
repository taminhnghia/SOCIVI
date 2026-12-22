import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Gift, RotateCcw, Settings2, Sparkles } from "lucide-react";
import type { ContactLead, Language } from "../types/app";
import {
  generateVoucherCode,
  loadLuckyWheelConfig,
  pickWeightedPrizeIndex,
  saveLuckyWheelConfig,
  type LuckyWheelConfig,
  type LuckyWheelSpinRecord,
} from "../utils/internalSuitePack3";

interface LuckyWheelMiniGameTabProps {
  lang: Language;
  ownerId: string;
  onCaptureLead: (leads: ContactLead[]) => void;
}

export function LuckyWheelMiniGameTab({
  lang,
  ownerId,
  onCaptureLead,
}: LuckyWheelMiniGameTabProps) {
  const wheelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [cfg, setCfg] = useState<LuckyWheelConfig>(() => loadLuckyWheelConfig());
  const [gameMode, setGameMode] = useState<"wheel" | "scratch">("wheel");
  const [editingPrizes, setEditingPrizes] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [rotationRad, setRotationRad] = useState(0);
  const [lastWin, setLastWin] = useState<LuckyWheelSpinRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Scratch card state
  const [scratchReady, setScratchReady] = useState(false);
  const [scratchRevealed, setScratchRevealed] = useState(false);
  const [pendingScratchPrize, setPendingScratchPrize] = useState<{
    label: string;
    code: string;
    note: string;
  } | null>(null);
  const isScratchingRef = useRef(false);
  const scratchPointsRef = useRef(0);

  // Render Wheel on Canvas
  useEffect(() => {
    if (gameMode !== "wheel") return;
    const canvas = wheelCanvasRef.current;
    if (!canvas) return;
    const size = 340;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 12;
    const count = Math.max(2, cfg.prizes.length);
    const sliceAngle = (Math.PI * 2) / count;

    ctx.clearRect(0, 0, size, size);

    // Outer metallic rim
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
    ctx.fillStyle = "#0F172A";
    ctx.fill();

    cfg.prizes.forEach((prize, i) => {
      const start = rotationRad + i * sliceAngle - Math.PI / 2;
      const end = start + sliceAngle;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = prize.color || "#2563EB";
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Label text along slice radius
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + sliceAngle / 2);
      ctx.textAlign = "right";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 13px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText(prize.label.slice(0, 18), radius - 14, 5);
      ctx.restore();
    });

    // Center cap
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#0F172A";
    ctx.stroke();

    // Top pointer triangle
    ctx.beginPath();
    ctx.moveTo(cx - 12, 2);
    ctx.lineTo(cx + 12, 2);
    ctx.lineTo(cx, 26);
    ctx.closePath();
    ctx.fillStyle = "#FACC15";
    ctx.fill();
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [cfg.prizes, rotationRad, gameMode]);

  // Draw silver scratch foil overlay
  const resetScratchFoil = () => {
    const canvas = scratchCanvasRef.current;
    if (!canvas) return;
    canvas.width = 320;
    canvas.height = 170;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const grad = ctx.createLinearGradient(0, 0, 320, 170);
    grad.addColorStop(0, "#94A3B8");
    grad.addColorStop(0.5, "#CBD5E1");
    grad.addColorStop(1, "#64748B");
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 320, 170);
    ctx.fillStyle = "#0F172A";
    ctx.font = "700 16px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Dùng tay hoặc chuột cào lớp phủ bạc", 160, 90);
    scratchPointsRef.current = 0;
  };

  useEffect(() => {
    if (gameMode === "scratch" && scratchReady && !scratchRevealed) {
      resetScratchFoil();
    }
  }, [gameMode, scratchReady, scratchRevealed]);

  const recordWinAndSaveLead = (
    prizeLabel: string,
    voucherCode: string,
    mode: "wheel" | "scratch",
  ) => {
    const cleanName = customerName.trim() || "Khách tham gia Mini-Game";
    const cleanPhone = customerPhone.trim() || "0900000000";
    const rec: LuckyWheelSpinRecord = {
      id: `spin-${Date.now()}`,
      customerName: cleanName,
      customerPhone: cleanPhone,
      prizeLabel,
      voucherCode,
      mode,
      createdAt: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
    };
    const nextCfg: LuckyWheelConfig = {
      ...cfg,
      records: [rec, ...cfg.records].slice(0, 40),
    };
    setCfg(nextCfg);
    saveLuckyWheelConfig(nextCfg);
    setLastWin(rec);

    // Save captured lead directly into CRM contacts
    if (customerPhone.trim().length >= 8) {
      const lead: ContactLead = {
        id: `lead-wheel-${Date.now()}`,
        ownerId,
        fullName: cleanName,
        phone: cleanPhone,
        city: "Khách Mini-Game",
        interest: `Trúng ${prizeLabel} · Mã ${voucherCode}`,
        sourceGroup: mode === "wheel" ? "Vòng Quay May Mắn" : "Thẻ Cào May Mắn",
        friendStatus: "discovered",
        lastInteractionSummary: `Vừa tham gia ${mode === "wheel" ? "Vòng Quay" : "Thẻ Cào"} · Trúng ${prizeLabel} (${voucherCode})`,
      };
      onCaptureLead([lead]);
    }
  };

  const handleSpinWheel = () => {
    if (spinning || cfg.prizes.length < 2) return;
    const winIdx = pickWeightedPrizeIndex(cfg.prizes);
    const prize = cfg.prizes[winIdx];
    const count = cfg.prizes.length;
    const sliceAngle = (Math.PI * 2) / count;
    // Target angle so slice center lands directly under top pointer (0 rad)
    const targetSliceCenter = (count - winIdx - 0.5) * sliceAngle;
    const fullSpins = Math.PI * 2 * (5 + Math.floor(Math.random() * 3));
    const startRot = rotationRad;
    const currentMod = ((startRot % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const delta = fullSpins + ((targetSliceCenter - currentMod + Math.PI * 2) % (Math.PI * 2));
    const durationMs = 3400;
    const t0 = performance.now();

    setSpinning(true);
    setLastWin(null);

    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setRotationRad(startRot + delta * eased);
      if (p < 1) {
        requestAnimationFrame(step);
      } else {
        setSpinning(false);
        const code = generateVoucherCode(prize.voucherPrefix);
        recordWinAndSaveLead(prize.label, code, "wheel");
      }
    };
    requestAnimationFrame(step);
  };

  const handlePrepareScratchCard = () => {
    const winIdx = pickWeightedPrizeIndex(cfg.prizes);
    const prize = cfg.prizes[winIdx];
    const code = generateVoucherCode(prize.voucherPrefix);
    setPendingScratchPrize({ label: prize.label, code, note: prize.discountNote });
    setScratchRevealed(false);
    setScratchReady(true);
    setLastWin(null);
  };

  const scratchAtPoint = (clientX: number, clientY: number) => {
    const canvas = scratchCanvasRef.current;
    if (!canvas || scratchRevealed) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    scratchPointsRef.current += 1;
    if (scratchPointsRef.current >= 22 && pendingScratchPrize) {
      setScratchRevealed(true);
      recordWinAndSaveLead(pendingScratchPrize.label, pendingScratchPrize.code, "scratch");
    }
  };

  const handleCopy = (text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedCode(text);
    window.setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleUpdatePrize = (idx: number, field: "label" | "voucherPrefix" | "weight", value: string | number) => {
    const nextPrizes = cfg.prizes.map((p, i) => (i === idx ? { ...p, [field]: value } : p));
    const next = { ...cfg, prizes: nextPrizes };
    setCfg(next);
    saveLuckyWheelConfig(next);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {lang === "vi" ? "Mini-Game Vòng Quay & Thẻ Cào Voucher (Chốt Đơn Nội Bộ)" : "Lucky Wheel & Scratch Card"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tạo trò chơi tặng Voucher hút khách qua Zalo/Link Bio — tự sinh mã giảm giá và lưu SĐT khách thẳng về CRM.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setGameMode("wheel")}
              className={`min-h-[34px] px-3 text-xs font-semibold rounded-md ${
                gameMode === "wheel"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Vòng quay
            </button>
            <button
              type="button"
              onClick={() => setGameMode("scratch")}
              className={`min-h-[34px] px-3 text-xs font-semibold rounded-md ${
                gameMode === "scratch"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Thẻ cào
            </button>
          </div>
          <button
            type="button"
            onClick={() => setEditingPrizes((v) => !v)}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>{editingPrizes ? "Đóng chỉnh quà" : "Chỉnh phần thưởng"}</span>
          </button>
        </div>
      </div>

      {editingPrizes && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={cfg.campaignTitle}
              onChange={(e) => {
                const next = { ...cfg, campaignTitle: e.target.value };
                setCfg(next);
                saveLuckyWheelConfig(next);
              }}
              placeholder="Tiêu đề chương trình..."
              className="min-h-[38px] px-3 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <input
              type="text"
              value={cfg.subtitle}
              onChange={(e) => {
                const next = { ...cfg, subtitle: e.target.value };
                setCfg(next);
                saveLuckyWheelConfig(next);
              }}
              placeholder="Mô tả ngắn hướng dẫn khách..."
              className="min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {cfg.prizes.map((p, idx) => (
              <div key={p.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <input
                  type="text"
                  value={p.label}
                  onChange={(e) => handleUpdatePrize(idx, "label", e.target.value)}
                  className="w-full min-h-[34px] px-2 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                />
                <div className="flex items-center gap-1.5 text-[11px]">
                  <input
                    type="text"
                    value={p.voucherPrefix}
                    onChange={(e) => handleUpdatePrize(idx, "voucherPrefix", e.target.value)}
                    className="flex-1 min-h-[32px] px-2 font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                    placeholder="Tiền tố mã"
                  />
                  <span className="text-slate-500">Tỉ lệ:</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={p.weight}
                    onChange={(e) => handleUpdatePrize(idx, "weight", Math.max(1, Number(e.target.value) || 1))}
                    className="w-14 min-h-[32px] px-2 font-mono text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Interactive Game Arena (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="text-center space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{cfg.campaignTitle}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{cfg.subtitle}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Tên khách hàng (VD: Chị Lan)..."
              className="min-h-[42px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Số điện thoại nhận mã (tự lưu về CRM)..."
              className="min-h-[42px] px-3 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>

          {gameMode === "wheel" ? (
            <div className="flex flex-col items-center gap-4 py-2">
              <canvas ref={wheelCanvasRef} className="max-w-full h-auto" />
              <button
                type="button"
                disabled={spinning}
                onClick={handleSpinWheel}
                className="min-h-[46px] px-6 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>{spinning ? "Đang quay tìm phần thưởng..." : "Quay Thưởng Ngay (100% Có Quà)"}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 py-3">
              {!scratchReady ? (
                <button
                  type="button"
                  onClick={handlePrepareScratchCard}
                  className="min-h-[46px] px-6 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl inline-flex items-center gap-2"
                >
                  <Gift className="w-4 h-4" />
                  <span>Phát Thẻ Cào May Mắn Mới</span>
                </button>
              ) : (
                <div className="space-y-3 flex flex-col items-center">
                  <div className="relative w-[320px] h-[170px] rounded-xl overflow-hidden border-2 border-blue-500 bg-blue-50 dark:bg-blue-950/50 flex flex-col items-center justify-center p-4 text-center select-none">
                    <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                      CHÚC MỪNG BẠN TRÚNG THƯỞNG
                    </span>
                    <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                      {pendingScratchPrize?.label}
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-blue-600 dark:text-blue-400">
                      {pendingScratchPrize?.code}
                    </div>
                    {!scratchRevealed && (
                      <canvas
                        ref={scratchCanvasRef}
                        onMouseDown={(e) => {
                          isScratchingRef.current = true;
                          scratchAtPoint(e.clientX, e.clientY);
                        }}
                        onMouseMove={(e) => {
                          if (isScratchingRef.current) scratchAtPoint(e.clientX, e.clientY);
                        }}
                        onMouseUp={() => {
                          isScratchingRef.current = false;
                        }}
                        onMouseLeave={() => {
                          isScratchingRef.current = false;
                        }}
                        onTouchStart={(e) => {
                          isScratchingRef.current = true;
                          if (e.touches[0]) scratchAtPoint(e.touches[0].clientX, e.touches[0].clientY);
                        }}
                        onTouchMove={(e) => {
                          if (isScratchingRef.current && e.touches[0]) {
                            scratchAtPoint(e.touches[0].clientX, e.touches[0].clientY);
                          }
                        }}
                        onTouchEnd={() => {
                          isScratchingRef.current = false;
                        }}
                        className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handlePrepareScratchCard}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Tạo thẻ cào khác</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {lastWin && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  Chúc mừng {lastWin.customerName} trúng: {lastWin.prizeLabel}
                </div>
                <div className="text-xs text-emerald-700 dark:text-emerald-300 font-mono mt-0.5">
                  Mã Voucher: <strong>{lastWin.voucherCode}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    `Chúc mừng ${lastWin.customerName} trúng "${lastWin.prizeLabel}"! Mã ưu đãi của bạn: ${lastWin.voucherCode}. Nhắn mã này cho shop để áp dụng ngay nhé!`,
                  )
                }
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? "Đã sao chép" : "Copy tin gửi khách"}</span>
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Recent Spin History & Share Text (5 cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Lịch sử trúng thưởng ({cfg.records.length})
            </h3>
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  `🎁 ${cfg.campaignTitle}! Nhắn tên + SĐT ngay để tham gia quay thưởng nhận Voucher 30k–100k & Freeship toàn quốc áp dụng ngay hôm nay!`,
                )
              }
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Copy lời mời Zalo/Bio
            </button>
          </div>

          {cfg.records.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Chưa có lượt quay nào. Thử nhập tên khách và bấm quay ngay bên trái để kiểm tra!
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px] overflow-y-auto">
              {cfg.records.map((r) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {r.customerName} · <span className="font-mono text-slate-500">{r.customerPhone}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {r.prizeLabel} · {r.createdAt}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(r.voucherCode)}
                    className="px-2 py-1 font-mono text-[11px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 rounded shrink-0"
                  >
                    {r.voucherCode}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
