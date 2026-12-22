import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Plus,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import type { Language } from "../types/app";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  loadCashbookEntries,
  saveCashbookEntries,
  type CashbookEntry,
  type CashEntryType,
  type CashPaymentMethod,
} from "../utils/miniCashbook";

interface MiniCashbookModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

const QUICK_AMOUNTS = [50_000, 200_000, 500_000, 1_000_000, 5_000_000];

export function MiniCashbookModal({ open, lang, onClose }: MiniCashbookModalProps) {
  const [entries, setEntries] = useState<CashbookEntry[]>(() => loadCashbookEntries());
  const [range, setRange] = useState<"today" | "7d" | "30d" | "all">("30d");
  const [type, setType] = useState<CashEntryType>("out");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amountInput, setAmountInput] = useState<string>("500000");
  const [method, setMethod] = useState<CashPaymentMethod>("bank");
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState<string>("");

  useEffect(() => {
    if (open) setEntries(loadCashbookEntries());
  }, [open]);

  const categories = type === "in" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSwitchType = (nextType: CashEntryType) => {
    setType(nextType);
    setCategory(nextType === "in" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
  };

  const filtered = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const nowMs = Date.now();
    return entries.filter((e) => {
      if (range === "all") return true;
      if (range === "today") return e.date === todayIso;
      const ms = Date.parse(e.date);
      if (Number.isNaN(ms)) return true;
      const days = range === "7d" ? 7 : 30;
      return nowMs - ms <= days * 86_400_000;
    });
  }, [entries, range]);

  const totals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const e of filtered) {
      if (e.type === "in") totalIn += e.amountVnd;
      else totalOut += e.amountVnd;
    }
    return { totalIn, totalOut, net: totalIn - totalOut };
  }, [filtered]);

  if (!open) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountInput.replace(/[^\d]/g, ""));
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    const item: CashbookEntry = {
      id: `cb-${Date.now()}`,
      date: date || new Date().toISOString().slice(0, 10),
      type,
      category,
      amountVnd: numeric,
      method,
      note: note.trim() || category,
      createdAt: new Date().toISOString(),
    };
    const next = [item, ...entries];
    setEntries(next);
    saveCashbookEntries(next);
    setNote("");
  };

  const handleDelete = (id: string) => {
    const next = entries.filter((item) => item.id !== id);
    setEntries(next);
    saveCashbookEntries(next);
  };

  const handleExportCsv = () => {
    const header = ["Ngay", "Loai", "HangMuc", "PhuongThuc", "SoTienVND", "GhiChu"];
    const rows = filtered.map((e) => [
      e.date,
      e.type === "in" ? "Thu" : "Chi",
      `"${e.category.replace(/"/g, '""')}"`,
      e.method === "bank" ? "Chuyen khoan" : "Tien mat",
      String(e.type === "in" ? e.amountVnd : -e.amountVnd),
      `"${e.note.replace(/"/g, '""')}"`,
    ]);
    const csv = "\uFEFF" + [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SoThuChi_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {lang === "vi"
                  ? "Sổ Thu – Chi & Dòng Tiền Thực (Mini Cashbook)"
                  : "Daily Income & Expense Cashbook"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {lang === "vi"
                  ? "Ghi nhanh nạp Ads, bao bì, ship, thu đơn trong 5 giây · Tự cộng vào Báo cáo tuần/tháng."
                  : "Log Ads, packaging, shipping & receipts in 5s · Auto-synced to Executive Reports."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Range + Export + 3 Live KPIs */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {(
                [
                  { id: "today", label: "Hôm nay" },
                  { id: "7d", label: "7 ngày" },
                  { id: "30d", label: "30 ngày" },
                  { id: "all", label: "Tất cả" },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRange(r.id)}
                  className={`min-h-[34px] px-3 text-xs font-semibold rounded-lg transition-colors ${
                    range === r.id
                      ? "bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[36px] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Xuất Excel (.CSV)" : "Export CSV"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                {lang === "vi" ? "Tổng thực thu" : "Total Inflow"}
              </div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-800 dark:text-emerald-200">
                +{totals.totalIn.toLocaleString("vi-VN")}đ
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
              <div className="text-[11px] font-semibold text-red-700 dark:text-red-300">
                {lang === "vi" ? "Tổng thực chi" : "Total Outflow"}
              </div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-red-800 dark:text-red-200">
                -{totals.totalOut.toLocaleString("vi-VN")}đ
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white">
              <div className="text-[11px] font-semibold text-slate-300">
                {lang === "vi" ? "Dòng tiền ròng còn lại" : "Net Cashflow"}
              </div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums">
                {totals.net >= 0 ? "+" : ""}
                {totals.net.toLocaleString("vi-VN")}đ
              </div>
            </div>
          </div>

          {/* 5-Second Quick Add Form */}
          <form
            onSubmit={handleAdd}
            className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg">
                <button
                  type="button"
                  onClick={() => handleSwitchType("out")}
                  className={`min-h-[34px] px-3 text-xs font-semibold rounded-md inline-flex items-center gap-1 ${
                    type === "out"
                      ? "bg-red-600 text-white"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Ghi khoản Chi</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchType("in")}
                  className={`min-h-[34px] px-3 text-xs font-semibold rounded-md inline-flex items-center gap-1 ${
                    type === "in"
                      ? "bg-emerald-600 text-white"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>Ghi khoản Thu</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountInput(String(amt))}
                    className="min-h-[30px] px-2 text-[11px] font-mono font-semibold rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-500"
                  >
                    {amt >= 1_000_000 ? `${amt / 1_000_000}tr` : `${amt / 1000}k`}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="number"
                min={1000}
                step={1000}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Số tiền (VNĐ)"
                className="min-h-[40px] px-3 text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[40px] px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as CashPaymentMethod)}
                className="min-h-[40px] px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="bank">Chuyển khoản / VietQR</option>
                <option value="cash">Tiền mặt tại két</option>
              </select>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[40px] px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi chú ngắn (VD: Nạp Ads TikTok, Mua 200 túi zip, Thu cọc đại lý...)"
                className="flex-1 min-h-[40px] px-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <button
                type="submit"
                className="min-h-[40px] px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === "vi" ? "Lưu phiếu ngay" : "Save Entry"}</span>
              </button>
            </div>
          </form>

          {/* Entries Ledger */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {lang === "vi"
                  ? "Chưa có giao dịch nào trong khoảng thời gian này."
                  : "No cashbook entries in this period."}
              </div>
            ) : (
              filtered.map((item) => (
                <div
                  key={item.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.category}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">{item.date}</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.note} · {item.method === "bank" ? "CK" : "Tiền mặt"}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-sm font-bold font-mono tabular-nums ${
                        item.type === "in"
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {item.type === "in" ? "+" : "-"}
                      {item.amountVnd.toLocaleString("vi-VN")}đ
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label="Delete entry"
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
