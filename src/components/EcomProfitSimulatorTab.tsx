import React, { useMemo, useState } from "react";
import { Calculator, Download, Plus, Save, Trash2 } from "lucide-react";
import type { Language } from "../types/app";
import { formatVnd, loadProductCatalog } from "../utils/productCatalog";

interface EcomProfitSimulatorTabProps {
  lang: Language;
}

const SCENARIO_STORAGE_KEY = "socialflow_ecom_profit_scenarios_v1";

interface ChannelPreset {
  id: string;
  labelVi: string;
  platformFeePct: number;
  paymentFeePct: number;
  freeshipExtraPct: number;
  defaultReturnPct: number;
  defaultAdsPct: number;
}

const CHANNEL_PRESETS: ChannelPreset[] = [
  {
    id: "shopee-std",
    labelVi: "Shopee Thường",
    platformFeePct: 4.0,
    paymentFeePct: 4.0,
    freeshipExtraPct: 6.0,
    defaultReturnPct: 5,
    defaultAdsPct: 10,
  },
  {
    id: "shopee-mall",
    labelVi: "Shopee Mall",
    platformFeePct: 7.5,
    paymentFeePct: 4.0,
    freeshipExtraPct: 6.0,
    defaultReturnPct: 4,
    defaultAdsPct: 12,
  },
  {
    id: "tiktok-shop",
    labelVi: "TikTok Shop",
    platformFeePct: 4.0,
    paymentFeePct: 3.0,
    freeshipExtraPct: 4.5,
    defaultReturnPct: 8,
    defaultAdsPct: 15,
  },
  {
    id: "lazada",
    labelVi: "Lazada",
    platformFeePct: 5.5,
    paymentFeePct: 3.0,
    freeshipExtraPct: 5.0,
    defaultReturnPct: 6,
    defaultAdsPct: 10,
  },
  {
    id: "direct-ads",
    labelVi: "Facebook / Zalo Ads",
    platformFeePct: 0,
    paymentFeePct: 0,
    freeshipExtraPct: 0,
    defaultReturnPct: 7,
    defaultAdsPct: 22,
  },
];

interface SavedProfitScenario {
  id: string;
  name: string;
  channelLabel: string;
  sellPrice: number;
  cogs: number;
  netProfitPerOrder: number;
  netMarginPct: number;
  breakEvenRoas: number;
  monthlyOrders: number;
  monthlyNetProfit: number;
  savedAt: string;
}

function loadScenarios(): SavedProfitScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SCENARIO_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function EcomProfitSimulatorTab({ lang }: EcomProfitSimulatorTabProps) {
  const catalog = useMemo(() => loadProductCatalog(), []);
  const [channelId, setChannelId] = useState<string>("shopee-std");
  const [scenarioName, setScenarioName] = useState<string>(
    catalog[0]?.name || "Combo Cà Phê Nguyên Chất 500g",
  );
  const [sellPrice, setSellPrice] = useState<number>(catalog[0]?.retailPriceVnd || 245000);
  const [cogs, setCogs] = useState<number>(
    catalog[0]?.wholesalePriceVnd
      ? Math.round(catalog[0].wholesalePriceVnd * 0.72)
      : 98000,
  );
  const [packagingVnd, setPackagingVnd] = useState<number>(8000);
  const [shopShipSubsidyVnd, setShopShipSubsidyVnd] = useState<number>(10000);
  const [platformFeePct, setPlatformFeePct] = useState<number>(4.0);
  const [paymentFeePct, setPaymentFeePct] = useState<number>(4.0);
  const [freeshipExtraPct, setFreeshipExtraPct] = useState<number>(6.0);
  const [affiliatePct, setAffiliatePct] = useState<number>(5.0);
  const [adsPct, setAdsPct] = useState<number>(10.0);
  const [returnRatePct, setReturnRatePct] = useState<number>(5.0);
  const [taxPct, setTaxPct] = useState<number>(1.5);
  const [targetMarginPct, setTargetMarginPct] = useState<number>(25);
  const [monthlyOrders, setMonthlyOrders] = useState<number>(300);

  const [savedScenarios, setSavedScenarios] = useState<SavedProfitScenario[]>(() => loadScenarios());

  const applyChannelPreset = (preset: ChannelPreset) => {
    setChannelId(preset.id);
    setPlatformFeePct(preset.platformFeePct);
    setPaymentFeePct(preset.paymentFeePct);
    setFreeshipExtraPct(preset.freeshipExtraPct);
    setReturnRatePct(preset.defaultReturnPct);
    setAdsPct(preset.defaultAdsPct);
  };

  const applyCatalogProduct = (productId: string) => {
    const found = catalog.find((p) => p.id === productId);
    if (!found) return;
    setScenarioName(found.name);
    setSellPrice(found.retailPriceVnd);
    setCogs(Math.round(found.wholesalePriceVnd * 0.75));
  };

  const metrics = useMemo(() => {
    const price = Math.max(0, sellPrice);
    const totalPctFees = platformFeePct + paymentFeePct + freeshipExtraPct + affiliatePct + taxPct;
    const platformTotalVnd = Math.round((price * (platformFeePct + paymentFeePct + freeshipExtraPct)) / 100);
    const affiliateVnd = Math.round((price * affiliatePct) / 100);
    const taxVnd = Math.round((price * taxPct) / 100);
    const adsVnd = Math.round((price * adsPct) / 100);

    // Return / BOM risk cost spread per delivered order (lost packaging + 2-way shipping + ad spend wasted)
    const returnRiskVnd = Math.round(
      ((packagingVnd + shopShipSubsidyVnd + 22000 + adsVnd) * Math.max(0, returnRatePct)) / 100,
    );

    const fixedPerOrder = cogs + packagingVnd + shopShipSubsidyVnd;
    const totalCostBeforeAds = fixedPerOrder + platformTotalVnd + affiliateVnd + taxVnd + returnRiskVnd;
    const grossContributionBeforeAds = price - totalCostBeforeAds;
    const netProfitPerOrder = grossContributionBeforeAds - adsVnd;
    const netMarginPct = price > 0 ? (netProfitPerOrder / price) * 100 : 0;

    // Break-even ROAS = Sell Price / Max allowable ad spend (contribution before ads)
    const breakEvenRoas =
      grossContributionBeforeAds > 0 ? price / grossContributionBeforeAds : 99.9;
    const maxCpaVnd = Math.max(0, grossContributionBeforeAds);

    // Minimum recommended price to hit targetMarginPct
    const totalVariableRatio = (totalPctFees + adsPct) / 100;
    const targetRatio = targetMarginPct / 100;
    const denom = 1 - totalVariableRatio - targetRatio;
    const recommendedMinPrice =
      denom > 0.05
        ? Math.ceil((fixedPerOrder + returnRiskVnd) / denom / 1000) * 1000
        : Math.ceil((fixedPerOrder * 2.5) / 1000) * 1000;

    const monthlyRevenue = price * monthlyOrders;
    const monthlyNetProfit = netProfitPerOrder * monthlyOrders;
    const monthlyAdsBudget = adsVnd * monthlyOrders;

    return {
      platformTotalVnd,
      affiliateVnd,
      taxVnd,
      adsVnd,
      returnRiskVnd,
      fixedPerOrder,
      netProfitPerOrder,
      netMarginPct,
      breakEvenRoas,
      maxCpaVnd,
      recommendedMinPrice,
      monthlyRevenue,
      monthlyNetProfit,
      monthlyAdsBudget,
      totalFeePctAll: totalPctFees + adsPct,
    };
  }, [
    sellPrice,
    cogs,
    packagingVnd,
    shopShipSubsidyVnd,
    platformFeePct,
    paymentFeePct,
    freeshipExtraPct,
    affiliatePct,
    adsPct,
    returnRatePct,
    taxPct,
    targetMarginPct,
    monthlyOrders,
  ]);

  const statusMeta = useMemo(() => {
    if (metrics.netProfitPerOrder <= 0) {
      return {
        label: lang === "vi" ? "Cảnh báo: Đang lỗ trên mỗi đơn" : "Warning: Negative margin",
        color: "text-red-600 dark:text-red-400",
      };
    }
    if (metrics.netMarginPct < 15) {
      return {
        label: lang === "vi" ? "Biên lãi mỏng (<15%) — cần tối ưu Ads/giá" : "Thin margin (<15%)",
        color: "text-amber-600 dark:text-amber-400",
      };
    }
    return {
      label: lang === "vi" ? "Biên lãi khỏe — đủ dư địa vít Ads" : "Healthy margin for scaling",
      color: "text-emerald-600 dark:text-emerald-400",
    };
  }, [metrics.netProfitPerOrder, metrics.netMarginPct, lang]);

  const handleSaveScenario = () => {
    const channel = CHANNEL_PRESETS.find((c) => c.id === channelId)?.labelVi || "Kênh bán";
    const nextItem: SavedProfitScenario = {
      id: `sc-${Date.now()}`,
      name: scenarioName.trim() || "Sản phẩm chưa đặt tên",
      channelLabel: channel,
      sellPrice,
      cogs,
      netProfitPerOrder: metrics.netProfitPerOrder,
      netMarginPct: Number(metrics.netMarginPct.toFixed(1)),
      breakEvenRoas: Number(metrics.breakEvenRoas.toFixed(2)),
      monthlyOrders,
      monthlyNetProfit: metrics.monthlyNetProfit,
      savedAt: new Date().toLocaleDateString("vi-VN"),
    };
    const next = [nextItem, ...savedScenarios].slice(0, 12);
    setSavedScenarios(next);
    try {
      window.localStorage.setItem(SCENARIO_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  };

  const handleDeleteScenario = (id: string) => {
    const next = savedScenarios.filter((s) => s.id !== id);
    setSavedScenarios(next);
    try {
      window.localStorage.setItem(SCENARIO_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleExportCsv = () => {
    const rows = [
      [
        "Sản phẩm",
        "Kênh bán",
        "Giá bán (VND)",
        "Giá vốn (VND)",
        "Lãi ròng/đơn (VND)",
        "Biên lãi (%)",
        "ROAS hòa vốn",
        "Đơn/tháng",
        "Lãi dự phóng tháng (VND)",
      ],
      ...savedScenarios.map((s) => [
        `"${s.name.replace(/"/g, '""')}"`,
        `"${s.channelLabel}"`,
        String(s.sellPrice),
        String(s.cogs),
        String(s.netProfitPerOrder),
        String(s.netMarginPct),
        String(s.breakEvenRoas),
        String(s.monthlyOrders),
        String(s.monthlyNetProfit),
      ]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lai-lo-san-ads-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const costBreakdown = useMemo(() => {
    const base = Math.max(1, sellPrice);
    return [
      { label: "Giá vốn + Đóng gói + Ship", vnd: metrics.fixedPerOrder, pct: (metrics.fixedPerOrder / base) * 100, bar: "bg-slate-600 dark:bg-slate-400" },
      { label: "Phí sàn & Thanh toán", vnd: metrics.platformTotalVnd, pct: (metrics.platformTotalVnd / base) * 100, bar: "bg-blue-600" },
      { label: "Ngân sách Ads", vnd: metrics.adsVnd, pct: (metrics.adsVnd / base) * 100, bar: "bg-amber-500" },
      { label: "CTV Affiliate + Thuế + Rủi ro hoàn", vnd: metrics.affiliateVnd + metrics.taxVnd + metrics.returnRiskVnd, pct: ((metrics.affiliateVnd + metrics.taxVnd + metrics.returnRiskVnd) / base) * 100, bar: "bg-rose-500" },
      { label: "Lãi ròng thực nhận", vnd: Math.max(0, metrics.netProfitPerOrder), pct: Math.max(0, (metrics.netProfitPerOrder / base) * 100), bar: "bg-emerald-600" },
    ];
  }, [sellPrice, metrics]);

  return (
    <div className="space-y-6">
      {/* Header & Channel Switcher */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Calculator className="w-4 h-4 text-blue-600 shrink-0" />
              <span>
                {lang === "vi"
                  ? "Máy Tính Lãi Lỗ Sàn & Quảng Cáo (Nội bộ 0đ)"
                  : "E-Commerce & Ads Profit Simulator"}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {lang === "vi"
                ? "Tự động trừ phí sàn, tỷ lệ hoàn hàng, thuế và Ads để tìm ROAS hòa vốn & giá bán an toàn."
                : "Calculate net unit margin, break-even ROAS, and safe pricing across marketplaces."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {catalog.length > 0 && (
              <select
                aria-label="Chọn sản phẩm từ kho"
                onChange={(e) => applyCatalogProduct(e.target.value)}
                defaultValue=""
                className="min-h-[40px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg"
              >
                <option value="" disabled>
                  {lang === "vi" ? "Nạp nhanh từ Kho SP..." : "Load from Catalog..."}
                </option>
                {catalog.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatVnd(p.retailPriceVnd)})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={handleSaveScenario}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Lưu kịch bản" : "Save Scenario"}</span>
            </button>
          </div>
        </div>

        {/* Channel Preset Segmented Bar */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto no-scrollbar mobile-scroll-tabs">
          {CHANNEL_PRESETS.map((preset) => {
            const active = channelId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyChannelPreset(preset)}
                className={`min-h-[40px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                {preset.labelVi}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 Primary KPI Figures */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === "vi" ? "Lãi ròng thực nhận / đơn" : "Net Profit / Order"}
          </p>
          <p
            className={`mt-1.5 text-xl font-bold font-mono tabular-nums ${
              metrics.netProfitPerOrder > 0
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {formatVnd(metrics.netProfitPerOrder)}
          </p>
          <p className={`mt-1 text-xs font-medium tabular-nums ${statusMeta.color}`}>
            {metrics.netMarginPct.toFixed(1)}% · {statusMeta.label}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === "vi" ? "ROAS hòa vốn & CPA Ads tối đa" : "Break-even ROAS & Max CPA"}
          </p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.breakEvenRoas >= 99 ? "Không khả thi" : `${metrics.breakEvenRoas.toFixed(2)}x`}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            CPA tối đa: {formatVnd(metrics.maxCpaVnd)} / đơn
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === "vi"
              ? `Giá bán khuyến nghị (lãi ${targetMarginPct}%)`
              : `Recommended Price (${targetMarginPct}% margin)`}
          </p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {formatVnd(metrics.recommendedMinPrice)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Chênh giá hiện tại: {formatVnd(sellPrice - metrics.recommendedMinPrice)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === "vi"
              ? `Dự phóng lãi ròng (${monthlyOrders} đơn/tháng)`
              : `Monthly Net Projection (${monthlyOrders} orders)`}
          </p>
          <p
            className={`mt-1.5 text-xl font-bold font-mono tabular-nums ${
              metrics.monthlyNetProfit >= 0
                ? "text-slate-900 dark:text-slate-100"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {formatVnd(metrics.monthlyNetProfit)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Doanh thu: {formatVnd(metrics.monthlyRevenue)} · Ads: {formatVnd(metrics.monthlyAdsBudget)}
          </p>
        </div>
      </div>

      {/* Main 2-column Input & Cost Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Tên sản phẩm / Kịch bản định giá
              </span>
              <input
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Giá bán niêm yết (VND)
              </span>
              <input
                type="number"
                step={1000}
                min={0}
                value={sellPrice}
                onChange={(e) => setSellPrice(Number(e.target.value) || 0)}
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Giá vốn nhập / sản xuất (VND)
              </span>
              <input
                type="number"
                step={1000}
                min={0}
                value={cogs}
                onChange={(e) => setCogs(Number(e.target.value) || 0)}
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Đóng gói, hộp, quà tặng (VND)
              </span>
              <input
                type="number"
                step={1000}
                min={0}
                value={packagingVnd}
                onChange={(e) => setPackagingVnd(Number(e.target.value) || 0)}
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Shop trợ giá vận chuyển (VND)
              </span>
              <input
                type="number"
                step={1000}
                min={0}
                value={shopShipSubsidyVnd}
                onChange={(e) => setShopShipSubsidyVnd(Number(e.target.value) || 0)}
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Phí cố định sàn (%)</span>
              <input
                type="number"
                step={0.5}
                min={0}
                max={40}
                value={platformFeePct}
                onChange={(e) => setPlatformFeePct(Number(e.target.value) || 0)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Phí thanh toán (%)</span>
              <input
                type="number"
                step={0.5}
                min={0}
                max={20}
                value={paymentFeePct}
                onChange={(e) => setPaymentFeePct(Number(e.target.value) || 0)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Gói Freeship / Voucher (%)</span>
              <input
                type="number"
                step={0.5}
                min={0}
                max={20}
                value={freeshipExtraPct}
                onChange={(e) => setFreeshipExtraPct(Number(e.target.value) || 0)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Hoa hồng Affiliate / KOC (%)</span>
              <input
                type="number"
                step={0.5}
                min={0}
                max={40}
                value={affiliatePct}
                onChange={(e) => setAffiliatePct(Number(e.target.value) || 0)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Chi phí Ads / Doanh thu (%)</span>
              <input
                type="number"
                step={1}
                min={0}
                max={60}
                value={adsPct}
                onChange={(e) => setAdsPct(Number(e.target.value) || 0)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Tỷ lệ hoàn / BOM (%)</span>
              <input
                type="number"
                step={1}
                min={0}
                max={40}
                value={returnRatePct}
                onChange={(e) => setReturnRatePct(Number(e.target.value) || 0)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Thuế hộ KD / VAT (%)</span>
              <input
                type="number"
                step={0.5}
                min={0}
                max={15}
                value={taxPct}
                onChange={(e) => setTaxPct(Number(e.target.value) || 0)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Biên lãi mục tiêu (%)</span>
              <input
                type="number"
                step={1}
                min={5}
                max={70}
                value={targetMarginPct}
                onChange={(e) => setTargetMarginPct(Number(e.target.value) || 20)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Sản lượng dự kiến (đơn/tháng)</span>
              <input
                type="number"
                step={10}
                min={1}
                value={monthlyOrders}
                onChange={(e) => setMonthlyOrders(Math.max(1, Number(e.target.value) || 1))}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
          </div>
        </div>

        {/* Cost Structure Breakdown */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Cơ cấu chi phí trên 1 đơn hàng
            </h3>
            <div className="space-y-3">
              {costBreakdown.map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-700 dark:text-slate-300 truncate">{item.label}</span>
                    <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 shrink-0">
                      {formatVnd(item.vnd)} ({item.pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${item.bar} rounded-full transition-all`}
                      style={{ width: `${Math.min(100, Math.max(2, item.pct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
            <div className="flex items-center justify-between">
              <span>Tổng tỷ lệ phí biến đổi + Ads</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {metrics.totalFeePctAll.toFixed(1)}%
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Phí rủi ro hoàn hàng phân bổ/đơn</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatVnd(metrics.returnRiskVnd)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Saved Scenarios Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Bảng so sánh kịch bản đã lưu ({savedScenarios.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              So sánh cùng một sản phẩm bán trên Shopee, TikTok Shop và chạy Ads tự bán.
            </p>
          </div>
          {savedScenarios.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg whitespace-nowrap shrink-0 self-start"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất bảng CSV</span>
            </button>
          )}
        </div>

        {savedScenarios.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
            <p>Chưa có kịch bản nào được lưu. Bấm "Lưu kịch bản" ở trên để so sánh các kênh bán.</p>
            <button
              type="button"
              onClick={handleSaveScenario}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Lưu kịch bản hiện tại</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Sản phẩm · Kênh</th>
                  <th className="py-2.5 px-3 font-medium text-right">Giá bán</th>
                  <th className="py-2.5 px-3 font-medium text-right">Lãi ròng/đơn</th>
                  <th className="py-2.5 px-3 font-medium text-right">Biên lãi</th>
                  <th className="py-2.5 px-3 font-medium text-right">ROAS hòa vốn</th>
                  <th className="py-2.5 px-3 font-medium text-right">Dự phóng tháng</th>
                  <th className="py-2.5 pl-2 text-right">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {savedScenarios.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{item.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.channelLabel} · {item.savedAt}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {formatVnd(item.sellPrice)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                        item.netProfitPerOrder > 0
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {formatVnd(item.netProfitPerOrder)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {item.netMarginPct}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {item.breakEvenRoas}x
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {formatVnd(item.monthlyNetProfit)}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteScenario(item.id)}
                        aria-label="Xóa kịch bản"
                        className="p-2 text-slate-400 hover:text-red-600 rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
