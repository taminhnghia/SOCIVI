import React, { useMemo, useState } from "react";
import { AlertTriangle, Calculator, CheckCircle2, TrendingUp } from "lucide-react";
import type { Language } from "../types/app";
import { formatVnd } from "../utils/productCatalog";

interface RoasBreakEvenCalculatorProps {
  lang: Language;
}

interface PresetSpec {
  label: string;
  sellingPrice: number;
  cogs: number;
  platformFeePct: number;
  shipPack: number;
  returnRatePct: number;
  dailyBudget: number;
  cpc: number;
  convRatePct: number;
}

const PRESETS: PresetSpec[] = [
  {
    label: "F&B / Cà Phê",
    sellingPrice: 249_000,
    cogs: 85_000,
    platformFeePct: 8,
    shipPack: 25_000,
    returnRatePct: 4,
    dailyBudget: 500_000,
    cpc: 2_800,
    convRatePct: 3.5,
  },
  {
    label: "Thời Trang",
    sellingPrice: 389_000,
    cogs: 135_000,
    platformFeePct: 12,
    shipPack: 28_000,
    returnRatePct: 9,
    dailyBudget: 1_000_000,
    cpc: 3_500,
    convRatePct: 2.8,
  },
  {
    label: "Mỹ Phẩm",
    sellingPrice: 299_000,
    cogs: 72_000,
    platformFeePct: 11,
    shipPack: 24_000,
    returnRatePct: 5,
    dailyBudget: 800_000,
    cpc: 4_200,
    convRatePct: 3.2,
  },
  {
    label: "Gia Dụng",
    sellingPrice: 189_000,
    cogs: 68_000,
    platformFeePct: 10,
    shipPack: 25_000,
    returnRatePct: 6,
    dailyBudget: 600_000,
    cpc: 2_200,
    convRatePct: 4.0,
  },
];

export function RoasBreakEvenCalculator({ lang }: RoasBreakEvenCalculatorProps) {
  const [sellingPrice, setSellingPrice] = useState(249_000);
  const [cogs, setCogs] = useState(85_000);
  const [platformFeePct, setPlatformFeePct] = useState(8);
  const [shipPack, setShipPack] = useState(25_000);
  const [returnRatePct, setReturnRatePct] = useState(4);
  const [dailyBudget, setDailyBudget] = useState(500_000);
  const [cpc, setCpc] = useState(2_800);
  const [convRatePct, setConvRatePct] = useState(3.5);

  const metrics = useMemo(() => {
    const price = Math.max(1000, sellingPrice);
    const feeVnd = Math.round((price * Math.max(0, platformFeePct)) / 100);
    const returnLossPerOrder = Math.round(((shipPack * 1.5 + cogs * 0.15) * Math.max(0, returnRatePct)) / 100);
    const grossProfitPerOrder = price - cogs - feeVnd - shipPack - returnLossPerOrder;
    const marginPct = (grossProfitPerOrder / price) * 100;
    const maxBreakEvenCpa = Math.max(0, grossProfitPerOrder);
    const breakEvenRoas = grossProfitPerOrder > 0 ? price / grossProfitPerOrder : 0;

    // Projected Ads performance
    const dailyClicks = cpc > 0 ? dailyBudget / cpc : 0;
    const dailyOrders = dailyClicks * (Math.max(0, convRatePct) / 100);
    const projectedCpa = dailyOrders > 0 ? dailyBudget / dailyOrders : 0;
    const projectedRevenueDaily = dailyOrders * price;
    const projectedRoas = dailyBudget > 0 ? projectedRevenueDaily / dailyBudget : 0;
    const netProfitPerOrder = grossProfitPerOrder - projectedCpa;
    const monthlyNetProfit = netProfitPerOrder * dailyOrders * 30;
    const isProfitable = grossProfitPerOrder > 0 && projectedRoas >= breakEvenRoas;

    return {
      grossProfitPerOrder,
      marginPct,
      maxBreakEvenCpa,
      breakEvenRoas,
      dailyOrders,
      projectedCpa,
      projectedRoas,
      monthlyNetProfit,
      isProfitable,
    };
  }, [sellingPrice, cogs, platformFeePct, shipPack, returnRatePct, dailyBudget, cpc, convRatePct]);

  const applyPreset = (p: PresetSpec) => {
    setSellingPrice(p.sellingPrice);
    setCogs(p.cogs);
    setPlatformFeePct(p.platformFeePct);
    setShipPack(p.shipPack);
    setReturnRatePct(p.returnRatePct);
    setDailyBudget(p.dailyBudget);
    setCpc(p.cpc);
    setConvRatePct(p.convRatePct);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Calculator className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi"
                ? "Máy Tính Ngân Sách Ads & Điểm Hòa Vốn (ROAS / CPA)"
                : "Ads Budget & Break-Even ROAS Calculator"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Biết chính xác giá thầu CPA tối đa và ROAS hòa vốn trước khi đổ tiền chạy TikTok/Facebook Ads để không bị lỗ.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mobile-scroll-tabs">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p)}
              className="min-h-[34px] px-2.5 py-1 text-[11px] font-medium bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 hover:text-blue-700 rounded-lg whitespace-nowrap shrink-0"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Inputs (7 cols) */}
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Giá bán (đ)", value: sellingPrice, set: setSellingPrice, step: 10000 },
            { label: "Giá vốn COGS (đ)", value: cogs, set: setCogs, step: 5000 },
            { label: "Phí sàn/CTV (%)", value: platformFeePct, set: setPlatformFeePct, step: 1 },
            { label: "Ship & Đóng gói (đ)", value: shipPack, set: setShipPack, step: 2000 },
            { label: "Tỷ lệ hoàn (%)", value: returnRatePct, set: setReturnRatePct, step: 1 },
            { label: "Ngân sách Ads/ngày", value: dailyBudget, set: setDailyBudget, step: 100000 },
            { label: "Giá mỗi Click CPC (đ)", value: cpc, set: setCpc, step: 200 },
            { label: "Tỷ lệ chốt đơn (%)", value: convRatePct, set: setConvRatePct, step: 0.5 },
          ].map((f) => (
            <div key={f.label}>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                {f.label}
              </label>
              <input
                type="number"
                min={0}
                step={f.step}
                value={f.value}
                onChange={(e) => f.set(Math.max(0, Number(e.target.value) || 0))}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
          ))}
        </div>

        {/* Live Calculation Summary (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          <div
            className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs ${
              metrics.isProfitable
                ? "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                : "bg-red-50/80 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200"
            }`}
          >
            {metrics.isProfitable ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-bold">
                {metrics.isProfitable
                  ? "Kịch bản CÓ LÃI — An toàn để tăng ngân sách Ads!"
                  : "Cảnh báo LỖ VỐN — Cần tăng tỷ lệ chốt hoặc giảm giá CPC!"}
              </div>
              <div className="mt-0.5 opacity-90">
                Dự báo lãi ròng 30 ngày:{" "}
                <strong className="font-mono tabular-nums">
                  {formatVnd(Math.round(metrics.monthlyNetProfit))}
                </strong>{" "}
                ({metrics.dailyOrders.toFixed(1)} đơn/ngày)
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] text-slate-500">CPA tối đa (Hòa vốn)</div>
              <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatVnd(Math.round(metrics.maxBreakEvenCpa))}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Biên gộp: {metrics.marginPct.toFixed(1)}%
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] text-slate-500">ROAS Hòa Vốn</div>
              <div className="text-base font-bold font-mono tabular-nums text-blue-600 mt-0.5">
                {metrics.breakEvenRoas > 0 ? `${metrics.breakEvenRoas.toFixed(2)}x` : "N/A"}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5 inline-flex items-center gap-1">
                <TrendingUp className="w-3 h-3" />
                <span>Dự báo: {metrics.projectedRoas.toFixed(2)}x</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
