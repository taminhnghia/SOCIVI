import React, { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  ArrowDownRight,
  ArrowUpRight,
  FileSpreadsheet,
  Plus,
  Receipt,
  Trash2,
  Wallet,
} from "lucide-react";
import type { Language } from "../types/app";
import { computeOrderNetProfitVnd, loadOrders } from "../utils/orderLabelsPdf";
import { formatVnd } from "../utils/productCatalog";

interface MiniPnlLedgerTabProps {
  lang: Language;
}

export type ExpenseCategory =
  | "fb_ads"
  | "tiktok_ads"
  | "shipping_platform"
  | "packaging_ops"
  | "staff_rent"
  | "affiliate_comm";

export interface PnlExpenseEntry {
  id: string;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  title: string;
  amountVnd: number;
  note?: string;
}

export const PNL_EXPENSES_STORAGE_KEY = "socialflow_pnl_expenses_v1";

const CATEGORY_META: Record<ExpenseCategory, { labelVi: string; labelEn: string }> = {
  fb_ads: { labelVi: "Quảng cáo Facebook", labelEn: "Facebook Ads" },
  tiktok_ads: { labelVi: "Quảng cáo TikTok", labelEn: "TikTok Ads" },
  shipping_platform: { labelVi: "Phí Ship & Sàn TMĐT", labelEn: "Shipping & Marketplace" },
  packaging_ops: { labelVi: "Bao bì & Vận hành kho", labelEn: "Packaging & Fulfillment" },
  staff_rent: { labelVi: "Lương nhân sự & Mặt bằng", labelEn: "Staff & Rent" },
  affiliate_comm: { labelVi: "Hoa hồng CTV / Đại lý", labelEn: "Affiliate Commissions" },
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const INITIAL_EXPENSES: PnlExpenseEntry[] = [
  {
    id: "exp-1",
    date: todayIso(),
    category: "fb_ads",
    title: "Ngân sách Facebook Ads kéo tin nhắn sỉ tuần này",
    amountVnd: 1200000,
    note: "Chiến dịch Tin nhắn B2B",
  },
  {
    id: "exp-2",
    date: todayIso(),
    category: "tiktok_ads",
    title: "Đẩy quảng cáo TikTok Video ngắn",
    amountVnd: 650000,
    note: "Video kéo đơn lẻ",
  },
  {
    id: "exp-3",
    date: todayIso(),
    category: "packaging_ops",
    title: "Hộp carton, tem nhiệt K80 & túi chống sốc",
    amountVnd: 480000,
  },
];

function loadExpenses(): PnlExpenseEntry[] {
  try {
    const raw = window.localStorage.getItem(PNL_EXPENSES_STORAGE_KEY);
    if (!raw) return INITIAL_EXPENSES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PnlExpenseEntry[]) : INITIAL_EXPENSES;
  } catch {
    return INITIAL_EXPENSES;
  }
}

export function MiniPnlLedgerTab({ lang }: MiniPnlLedgerTabProps) {
  const isVi = lang === "vi";
  const [expenses, setExpenses] = useState<PnlExpenseEntry[]>(() => loadExpenses());
  const [date, setDate] = useState(todayIso());
  const [category, setCategory] = useState<ExpenseCategory>("fb_ads");
  const [title, setTitle] = useState("");
  const [amountVnd, setAmountVnd] = useState<number>(500000);
  const [note, setNote] = useState("");
  const [filterCat, setFilterCat] = useState<ExpenseCategory | "all">("all");
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(PNL_EXPENSES_STORAGE_KEY, JSON.stringify(expenses));
    } catch {
      // ignore
    }
  }, [expenses]);

  const orders = useMemo(() => loadOrders(), []);

  const summary = useMemo(() => {
    let totalRevenue = 0;
    let collectedRevenue = 0;
    let totalCogs = 0;
    let totalOrderShip = 0;

    for (const o of orders) {
      totalRevenue += o.totalVnd;
      if (o.paymentStatus === "paid") collectedRevenue += o.totalVnd;
      const profitBreakdown = computeOrderNetProfitVnd(o);
      totalCogs += profitBreakdown.cogsVnd;
      totalOrderShip += o.shippingFeeVnd ?? 0;
    }

    const totalOperatingExpenses = expenses.reduce((s, e) => s + e.amountVnd, 0);
    const totalAdsSpend = expenses
      .filter((e) => e.category === "fb_ads" || e.category === "tiktok_ads")
      .reduce((s, e) => s + e.amountVnd, 0);

    const grossProfit = totalRevenue - totalCogs;
    const netProfit = grossProfit - totalOrderShip - totalOperatingExpenses;
    const netMarginPct = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 1000) / 10 : 0;
    const roas = totalAdsSpend > 0 ? Math.round((totalRevenue / totalAdsSpend) * 10) / 10 : 0;

    const byCategory = (Object.keys(CATEGORY_META) as ExpenseCategory[]).map((cat) => {
      const sum = expenses
        .filter((e) => e.category === cat)
        .reduce((acc, e) => acc + e.amountVnd, 0);
      return {
        category: cat,
        label: isVi ? CATEGORY_META[cat].labelVi : CATEGORY_META[cat].labelEn,
        amountVnd: sum,
        sharePct: totalOperatingExpenses > 0 ? Math.round((sum / totalOperatingExpenses) * 100) : 0,
      };
    });

    return {
      totalRevenue,
      collectedRevenue,
      totalCogs,
      totalOrderShip,
      totalOperatingExpenses,
      totalAdsSpend,
      grossProfit,
      netProfit,
      netMarginPct,
      roas,
      byCategory,
    };
  }, [orders, expenses, isVi]);

  const visibleExpenses = useMemo(
    () =>
      filterCat === "all"
        ? expenses
        : expenses.filter((e) => e.category === filterCat),
    [expenses, filterCat],
  );

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || amountVnd <= 0) return;
    const entry: PnlExpenseEntry = {
      id: `exp-${Date.now()}`,
      date,
      category,
      title: title.trim(),
      amountVnd: Math.round(amountVnd),
      note: note.trim() || undefined,
    };
    setExpenses((prev) => [entry, ...prev]);
    setTitle("");
    setNote("");
  };

  const handleExportPnlExcel = () => {
    const wb = XLSX.utils.book_new();
    const summaryRows = [
      { Chi_Tieu: "Tổng Doanh thu Sổ Đơn (VNĐ)", Gia_Tri: summary.totalRevenue },
      { Chi_Tieu: "Doanh thu Đã thu tiền (VNĐ)", Gia_Tri: summary.collectedRevenue },
      { Chi_Tieu: "Giá vốn hàng bán COGS (VNĐ)", Gia_Tri: summary.totalCogs },
      { Chi_Tieu: "Lãi gộp (VNĐ)", Gia_Tri: summary.grossProfit },
      { Chi_Tieu: "Phí giao hàng theo đơn (VNĐ)", Gia_Tri: summary.totalOrderShip },
      { Chi_Tieu: "Tổng chi phí Ads & Vận hành (VNĐ)", Gia_Tri: summary.totalOperatingExpenses },
      { Chi_Tieu: "Lãi ròng thực tế - Net Profit (VNĐ)", Gia_Tri: summary.netProfit },
      { Chi_Tieu: "Biên lãi ròng (%)", Gia_Tri: summary.netMarginPct },
      { Chi_Tieu: "ROAS (Doanh thu / Chi phí Ads)", Gia_Tri: summary.roas },
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, wsSummary, "Bang_Lai_Lo_PnL");

    const expRows = expenses.map((e) => ({
      Ngay: e.date,
      Hang_Muc: CATEGORY_META[e.category].labelVi,
      Noi_Dung: e.title,
      So_Tien_VND: e.amountVnd,
      Ghi_Chu: e.note || "",
    }));
    const wsExp = XLSX.utils.json_to_sheet(expRows);
    XLSX.utils.book_append_sheet(wb, wsExp, "So_Chi_Phi");

    XLSX.writeFile(wb, `SocialFlow-PnL-${todayIso()}.xlsx`);
    setExportMsg(
      isVi
        ? `Đã xuất file Excel Lãi/Lỗ (SocialFlow-PnL-${todayIso()}.xlsx)!`
        : "Exported P&L Excel file!",
    );
    window.setTimeout(() => setExportMsg(null), 3000);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <Wallet className="w-5 h-5 text-emerald-600" />
            <span>
              {isVi
                ? "Sổ Thu–Chi & Bảng Lãi/Lỗ Thực Tế (Mini P&L)"
                : "Cashflow Ledger & Net Profit (Mini P&L)"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isVi
              ? "Tự ghép Doanh thu & Giá vốn COGS từ Sổ Đơn với chi phí Ads, Ship, Bao bì, Lương để biết chính xác lãi ròng thật."
              : "Combines live Order revenue & COGS with operating/ad expenses to compute true net profit & ROAS."}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportPnlExcel}
          className="px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>{isVi ? "Xuất Excel P&L (.xlsx)" : "Export P&L (.xlsx)"}</span>
        </button>
      </div>

      {exportMsg && (
        <div className="px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl">
          {exportMsg}
        </div>
      )}

      {/* P&L KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
          <div className="text-xs text-slate-500">{isVi ? "Tổng Doanh thu Đơn" : "Gross Revenue"}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {formatVnd(summary.totalRevenue)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {isVi ? "Đã thu:" : "Collected:"} {formatVnd(summary.collectedRevenue)}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
          <div className="text-xs text-slate-500">{isVi ? "Giá vốn COGS + Ship đơn" : "COGS + Order Ship"}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-800">
            {formatVnd(summary.totalCogs + summary.totalOrderShip)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {isVi ? "Lãi gộp:" : "Gross Profit:"} {formatVnd(summary.grossProfit)}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
          <div className="text-xs text-slate-500">{isVi ? "Chi phí Ads & Vận hành" : "Ads & OpEx"}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700">
            {formatVnd(summary.totalOperatingExpenses)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            ROAS: {summary.roas > 0 ? `${summary.roas}x` : "—"} · Ads {formatVnd(summary.totalAdsSpend)}
          </div>
        </div>
        <div
          className={`p-4 rounded-xl border ${
            summary.netProfit >= 0
              ? "border-emerald-200 bg-emerald-50/60"
              : "border-rose-200 bg-rose-50/60"
          }`}
        >
          <div className="text-xs text-slate-600 flex items-center justify-between">
            <span>{isVi ? "Lãi ròng thật (Net Profit)" : "True Net Profit"}</span>
            {summary.netProfit >= 0 ? (
              <ArrowUpRight className="w-4 h-4 text-emerald-600" />
            ) : (
              <ArrowDownRight className="w-4 h-4 text-rose-600" />
            )}
          </div>
          <div
            className={`mt-1 text-xl font-bold font-mono tabular-nums ${
              summary.netProfit >= 0 ? "text-emerald-800" : "text-rose-800"
            }`}
          >
            {formatVnd(summary.netProfit)}
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums font-semibold text-slate-700">
            {isVi ? "Biên lãi ròng:" : "Net Margin:"} {summary.netMarginPct}%
          </div>
        </div>
      </div>

      {/* Expense Breakdown + Add Expense Form */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-5">
        {/* Expense Ledger Table */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-slate-500" />
              <span>{isVi ? "Sổ chi phí Ads & Vận hành" : "Expense Ledger"}</span>
            </h3>
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value as ExpenseCategory | "all")}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="all">{isVi ? "Tất cả hạng mục" : "All categories"}</option>
              {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {isVi ? CATEGORY_META[cat].labelVi : CATEGORY_META[cat].labelEn}
                </option>
              ))}
            </select>
          </div>

          {/* Category Share Bars */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {summary.byCategory
              .filter((c) => c.amountVnd > 0)
              .map((c) => (
                <div key={c.category} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/50">
                  <div className="text-[11px] text-slate-600 truncate">{c.label}</div>
                  <div className="mt-0.5 flex items-baseline justify-between gap-1 font-mono tabular-nums">
                    <span className="text-xs font-bold text-slate-900">{formatVnd(c.amountVnd)}</span>
                    <span className="text-[10px] text-slate-500">{c.sharePct}%</span>
                  </div>
                </div>
              ))}
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">{isVi ? "Ngày" : "Date"}</th>
                  <th className="px-3 py-2.5 font-semibold">{isVi ? "Hạng mục & Nội dung" : "Category & Item"}</th>
                  <th className="px-3 py-2.5 font-semibold text-right">{isVi ? "Số tiền" : "Amount"}</th>
                  <th className="px-3 py-2.5 font-semibold text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {exp.date}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{exp.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {isVi ? CATEGORY_META[exp.category].labelVi : CATEGORY_META[exp.category].labelEn}
                        {exp.note ? ` · ${exp.note}` : ""}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {formatVnd(exp.amountVnd)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setExpenses((prev) => prev.filter((x) => x.id !== exp.id))}
                        aria-label="Delete expense"
                        className="p-1 text-slate-400 hover:text-rose-600"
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

        {/* Log New Expense Form */}
        <form
          onSubmit={handleAddExpense}
          className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3 h-fit"
        >
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-blue-600" />
            <span>{isVi ? "Ghi nhận Khoản Chi Mới" : "Log New Expense"}</span>
          </h3>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isVi ? "Ngày chi" : "Date"}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isVi ? "Hạng mục" : "Category"}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {isVi ? CATEGORY_META[cat].labelVi : CATEGORY_META[cat].labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isVi ? "Nội dung khoản chi *" : "Description *"}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isVi ? "VD: Chạy Ads Facebook bài Tết..." : "Facebook Ads campaign..."}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isVi ? "Số tiền (VNĐ) *" : "Amount (VND) *"}
              </label>
              <input
                type="number"
                required
                min={1000}
                step={10000}
                value={amountVnd}
                onChange={(e) => setAmountVnd(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isVi ? "Ghi chú (tùy chọn)" : "Note"}
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Kênh TikTok"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{isVi ? "Ghi sổ chi & Cập nhật Lãi ròng" : "Record Expense"}</span>
          </button>
        </form>
      </div>
    </section>
  );
}
