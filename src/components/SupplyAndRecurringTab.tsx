import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarSync,
  Check,
  Copy,
  FileDown,
  Package,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Wheat,
} from "lucide-react";
import type { Language, PersonaProfile } from "../types/app";
import type { GrindType } from "../utils/orderLabelsPdf";
import { formatVnd, type CatalogProduct } from "../utils/productCatalog";
import {
  buildSupplierPoZaloText,
  exportSupplierAutoPoPdf,
  loadRawMaterials,
  saveRawMaterials,
  type RawMaterialItem,
} from "../utils/rawMaterialsBom";
import {
  loadRecurringSubscriptions,
  runDueRecurringSubscriptions,
  saveRecurringSubscriptions,
  type RecurringSubscription,
} from "../utils/recurringSubscriptions";

interface SupplyAndRecurringTabProps {
  lang: Language;
  catalog: CatalogProduct[];
  persona: PersonaProfile;
  onFeedback: (msg: string) => void;
}

const GRIND_OPTIONS: GrindType[] = [
  "Nguyên hạt (Whole Bean)",
  "Xay Pha Máy (Espresso)",
  "Xay Pha Phin",
  "Xay Pour-Over V60",
];

export function SupplyAndRecurringTab({
  lang,
  catalog,
  persona,
  onFeedback,
}: SupplyAndRecurringTabProps) {
  const [subs, setSubs] = useState<RecurringSubscription[]>(() => loadRecurringSubscriptions());
  const [materials, setMaterials] = useState<RawMaterialItem[]>(() => loadRawMaterials());
  const [copiedPo, setCopiedPo] = useState(false);

  // Add Recurring Subscription form
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custAddress, setCustAddress] = useState("TP. Hồ Chí Minh");
  const [sku, setSku] = useState(catalog[0]?.sku || "ROAR-ESP-G500");
  const [qty, setQty] = useState(15);
  const [grindType, setGrindType] = useState<GrindType>("Nguyên hạt (Whole Bean)");
  const [cadenceDays, setCadenceDays] = useState<7 | 14 | 21 | 30>(14);
  const [paymentMode, setPaymentMode] = useState<"b2b_credit_15d" | "vietqr_prepay">("b2b_credit_15d");

  const today = new Date().toISOString().slice(0, 10);
  const dueTodayCount = useMemo(
    () => subs.filter((s) => s.active && s.nextRunDate <= today).length,
    [subs, today],
  );
  const lowMaterials = useMemo(
    () => materials.filter((m) => m.stockQty <= m.reorderThreshold),
    [materials],
  );

  const persistSubs = (next: RecurringSubscription[]) => {
    setSubs(next);
    saveRecurringSubscriptions(next);
  };

  const persistMaterials = (next: RawMaterialItem[]) => {
    setMaterials(next);
    saveRawMaterials(next);
  };

  const handleAddSubscription = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim()) return;
    const item: RecurringSubscription = {
      id: `sub-${Date.now()}`,
      customerName: custName.trim().slice(0, 100),
      customerPhone: custPhone.replace(/[^\d+\s-]/g, "").trim() || "0900000000",
      shippingAddress: custAddress.trim().slice(0, 180) || "Giao định kỳ toàn quốc",
      sku,
      qty: Math.max(1, qty),
      grindType,
      cadenceDays,
      pricingTier: qty >= 10 ? "wholesale" : "retail",
      paymentMode,
      nextRunDate: today,
      active: true,
      totalGeneratedOrders: 0,
    };
    persistSubs([item, ...subs]);
    setCustName("");
    setCustPhone("");
    onFeedback(
      lang === "vi"
        ? `Đã cài lịch giao định kỳ mỗi ${cadenceDays} ngày cho "${item.customerName}" (${item.qty}× ${item.sku})!`
        : `Scheduled ${cadenceDays}-day recurring delivery for "${item.customerName}"!`,
    );
  };

  const handleRunDueNow = (singleId?: string) => {
    const { generatedOrders, updatedSubscriptions } = runDueRecurringSubscriptions(singleId);
    setSubs(updatedSubscriptions);
    if (generatedOrders.length === 0) {
      onFeedback(
        lang === "vi"
          ? "Hiện không có lịch giao định kỳ nào đến hạn hôm nay."
          : "No recurring subscriptions are due today.",
      );
      return;
    }
    onFeedback(
      lang === "vi"
        ? `Đã tự sinh ${generatedOrders.length} đơn định kỳ (${generatedOrders.map((o) => o.orderCode).join(", ")}) → Trừ tồn kho SKU & đưa thẳng vào Lệnh Rang sáng nay!`
        : `Auto-generated ${generatedOrders.length} recurring order(s) and queued them for roasting!`,
    );
  };

  const handleToggleSub = (id: string) => {
    persistSubs(subs.map((s) => (s.id === id ? { ...s, active: !s.active } : s)));
  };

  const handleDeleteSub = (id: string) => {
    persistSubs(subs.filter((s) => s.id !== id));
  };

  const handleAdjustMaterialStock = (id: string, delta: number) => {
    persistMaterials(
      materials.map((m) =>
        m.id === id ? { ...m, stockQty: Math.max(0, Number((m.stockQty + delta).toFixed(2))) } : m,
      ),
    );
  };

  const handleCopyPoZalo = async () => {
    const text = buildSupplierPoZaloText(materials, persona.name || "ROAR COFFEE®");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPo(true);
      window.setTimeout(() => setCopiedPo(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
    onFeedback(
      lang === "vi"
        ? "Đã sao chép Đơn Đặt Hàng Nông Trại / Bao Bì (Auto-PO) sẵn sàng dán gửi Zalo NCC!"
        : "Copied Auto-PO supplier message to clipboard!",
    );
  };

  return (
    <div className="space-y-6">
      {/* SECTION A: Auto-Recurring B2B/B2C Coffee Subscriptions */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 bg-slate-900 text-white flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold inline-flex items-center gap-2 text-amber-400">
              <CalendarSync className="w-4 h-4" />
              <span>
                {lang === "vi"
                  ? "01. Lịch Giao Hạt Định Kỳ Quán Sỉ & Khách Ruột (Auto-Subscriptions)"
                  : "01. Auto-Recurring Cafe & VIP Coffee Subscriptions"}
              </span>
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {lang === "vi"
                ? `${subs.filter((s) => s.active).length} hợp đồng đang bật · ${dueTodayCount} lịch đến hạn hôm nay tự sinh đơn vào Sổ Đơn & Lệnh Rang.`
                : `${subs.filter((s) => s.active).length} active plans · ${dueTodayCount} due today for auto-order generation.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleRunDueNow()}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-xl whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>
              {lang === "vi"
                ? `Tự Sinh Đơn Đến Hạn (${dueTodayCount})`
                : `Generate Due Orders (${dueTodayCount})`}
            </span>
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Add Subscription Form */}
          <form onSubmit={handleAddSubscription} className="xl:col-span-5 space-y-3">
            <div className="text-xs font-bold text-slate-900">
              {lang === "vi" ? "Đăng ký giao định kỳ mới" : "Add Recurring Delivery Plan"}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                placeholder={lang === "vi" ? "Tên quán / khách ruột *" : "Cafe or buyer name *"}
                className="min-h-[38px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white"
              />
              <input
                type="text"
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                placeholder={lang === "vi" ? "Số điện thoại" : "Phone number"}
                className="min-h-[38px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white"
              />
            </div>
            <input
              type="text"
              value={custAddress}
              onChange={(e) => setCustAddress(e.target.value)}
              placeholder={lang === "vi" ? "Địa chỉ giao định kỳ" : "Delivery address"}
              className="w-full min-h-[38px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="min-h-[38px] px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {catalog.map((p) => (
                  <option key={p.id} value={p.sku}>
                    [{p.sku}] {p.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={1000}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                className="min-h-[38px] px-3 text-xs font-mono font-bold border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={cadenceDays}
                onChange={(e) => setCadenceDays(Number(e.target.value) as 7 | 14 | 21 | 30)}
                className="min-h-[38px] px-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value={7}>{lang === "vi" ? "Mỗi 7 ngày" : "Every 7d"}</option>
                <option value={14}>{lang === "vi" ? "Mỗi 14 ngày" : "Every 14d"}</option>
                <option value={21}>{lang === "vi" ? "Mỗi 21 ngày" : "Every 21d"}</option>
                <option value={30}>{lang === "vi" ? "Mỗi 30 ngày" : "Every 30d"}</option>
              </select>
              <select
                value={grindType}
                onChange={(e) => setGrindType(e.target.value as GrindType)}
                className="min-h-[38px] px-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {GRIND_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <select
                value={paymentMode}
                onChange={(e) =>
                  setPaymentMode(e.target.value as "b2b_credit_15d" | "vietqr_prepay")
                }
                className="min-h-[38px] px-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="b2b_credit_15d">
                  {lang === "vi" ? "Công nợ 15d" : "Net-15 B2B"}
                </option>
                <option value="vietqr_prepay">VietQR</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === "vi" ? "Lưu Lịch Giao Định Kỳ" : "Save Subscription"}</span>
            </button>
          </form>

          {/* Subscription List */}
          <div className="xl:col-span-7 divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {subs.map((sub) => {
              const isDue = sub.active && sub.nextRunDate <= today;
              return (
                <div
                  key={sub.id}
                  className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">{sub.customerName}</span>
                      <span className="px-2 py-0.5 text-[10px] font-mono font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded">
                        {sub.cadenceDays}d · {sub.qty}× {sub.sku}
                      </span>
                      {isDue && (
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-900 rounded">
                          {lang === "vi" ? "Đến hạn hôm nay!" : "Due Today!"}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {sub.grindType} · {lang === "vi" ? "Kỳ tới:" : "Next:"}{" "}
                      <span className="font-mono font-semibold text-slate-700">
                        {sub.nextRunDate}
                      </span>{" "}
                      · {lang === "vi" ? "Đã tự tạo" : "Generated"}: {sub.totalGeneratedOrders} đơn
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRunDueNow(sub.id)}
                      className="min-h-[34px] inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
                    >
                      <Play className="w-3 h-3" />
                      <span>{lang === "vi" ? "Tạo đơn" : "Run"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSub(sub.id)}
                      className={`min-h-[34px] px-2.5 text-xs font-semibold rounded-lg border ${
                        sub.active
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                          : "bg-slate-50 border-slate-200 text-slate-500"
                      }`}
                    >
                      {sub.active ? (lang === "vi" ? "Bật" : "On") : lang === "vi" ? "Tạm dừng" : "Paused"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSub(sub.id)}
                      className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-slate-400 hover:text-red-600 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* SECTION B: Green Bean & Packaging BOM Inventory + Auto-PO Generator */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Wheat className="w-4 h-4 text-emerald-600" />
              <span>
                {lang === "vi"
                  ? "02. Kho Hạt Nhân Xanh, Bao Bì (BOM) & Tự Tạo Đơn Nhập Nông Trại (Auto-PO)"
                  : "02. Green Bean & Packaging BOM Inventory + Supplier Auto-PO"}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === "vi"
                ? "Tự động trừ nhân xanh (+18% hao hụt rang), túi van 1 chiều & tem QR mỗi khi bấm 'Rang xong → Đóng gói' ở Sổ Đơn."
                : "Auto-deducts green beans (+18% roast loss), valve bags & QR labels whenever a roast batch completes."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyPoZalo()}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
            >
              {copiedPo ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {copiedPo
                  ? lang === "vi"
                    ? "Đã chép PO Zalo!"
                    : "Copied PO!"
                  : lang === "vi"
                    ? "Copy Đơn PO Zalo NCC"
                    : "Copy Zalo PO"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => exportSupplierAutoPoPdf(materials, persona.name || "ROAR COFFEE®")}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>
                {lang === "vi"
                  ? `Xuất Auto-PO PDF (${lowMaterials.length} mục sắp hết)`
                  : `Export Auto-PO PDF (${lowMaterials.length} low)`}
              </span>
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {materials.map((item) => {
            const isLow = item.stockQty <= item.reorderThreshold;
            const step = item.unit === "kg" ? 25 : 100;
            return (
              <div
                key={item.id}
                className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-slate-500">
                      {item.code}
                    </span>
                    <span className="text-sm font-bold text-slate-900">{item.name}</span>
                    {isLow ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200 rounded">
                        <AlertTriangle className="w-3 h-3" />
                        <span>
                          {lang === "vi"
                            ? `Cần nhập +${item.suggestedOrderQty} ${item.unit}`
                            : `Reorder +${item.suggestedOrderQty} ${item.unit}`}
                        </span>
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                        {lang === "vi" ? "Đủ sản xuất" : "Healthy"}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span className="inline-flex items-center gap-1">
                      <Package className="w-3 h-3" />
                      NCC: {item.supplierName} ({item.supplierPhone})
                    </span>
                    <span className="font-mono">
                      {formatVnd(item.unitCostVnd)}/{item.unit}
                    </span>
                    <span>
                      {lang === "vi" ? "Ngưỡng cảnh báo:" : "Threshold:"} {item.reorderThreshold}{" "}
                      {item.unit}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                    <button
                      type="button"
                      onClick={() => handleAdjustMaterialStock(item.id, -step)}
                      className="min-h-[36px] px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      -{step}
                    </button>
                    <span
                      className={`px-3 text-xs font-mono font-bold tabular-nums ${
                        isLow ? "text-red-700" : "text-slate-900"
                      }`}
                    >
                      {item.stockQty} {item.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAdjustMaterialStock(item.id, step)}
                      className="min-h-[36px] px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      +{step}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
