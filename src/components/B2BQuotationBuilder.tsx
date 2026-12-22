import React, { useMemo, useState } from "react";
import { Check, Copy, FileText, Minus, Plus } from "lucide-react";
import type { ContactLead, Language, PersonaProfile } from "../types/app";
import {
  buildZaloQuoteMessage,
  calculateQuotationTotals,
  exportB2BQuotationPdf,
  type QuoteLineItem,
} from "../utils/b2bQuotationPdf";
import type { CatalogProduct } from "../utils/productCatalog";
import { formatVnd } from "../utils/productCatalog";

interface B2BQuotationBuilderProps {
  lang: Language;
  contacts: ContactLead[];
  catalog: CatalogProduct[];
  persona: PersonaProfile;
  websiteUrl: string;
  onFeedback: (msg: string) => void;
}

export function B2BQuotationBuilder({
  lang,
  contacts,
  catalog,
  persona,
  websiteUrl,
  onFeedback,
}: B2BQuotationBuilderProps) {
  const [selectedContactId, setSelectedContactId] = useState<string>(contacts[0]?.id || "");
  const [companyName, setCompanyName] = useState("Quán Cà Phê / Đối tác B2B");
  const [priceTier, setPriceTier] = useState<"wholesale" | "retail">("wholesale");
  const [includeVat, setIncludeVat] = useState<boolean>(true);
  const [vatRatePercent, setVatRatePercent] = useState<number>(8);
  const [customNote, setCustomNote] = useState(
    "Tặng kèm 500g mẫu thử ROAR Espresso Gold cho đơn hàng đầu tiên.",
  );

  // Quantity map keyed by product.id (preselect 20 units of the first B2B SKU so total/discount works immediately)
  const [qtyByProductId, setQtyByProductId] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    if (catalog[0]) initial[catalog[0].id] = 20;
    if (catalog[3]) initial[catalog[3].id] = 30;
    return initial;
  });

  const [zaloPreview, setZaloPreview] = useState<string | null>(null);
  const [copiedZalo, setCopiedZalo] = useState(false);

  const selectedContact = contacts.find((c) => c.id === selectedContactId) ?? contacts[0] ?? null;

  const lineItems: QuoteLineItem[] = useMemo(() => {
    return catalog
      .map((product) => ({
        product,
        qty: qtyByProductId[product.id] || 0,
        priceTier,
      }))
      .filter((item) => item.qty > 0);
  }, [catalog, qtyByProductId, priceTier]);

  const totals = useMemo(
    () => calculateQuotationTotals(lineItems, includeVat, vatRatePercent),
    [lineItems, includeVat, vatRatePercent],
  );

  const buildPayload = () => {
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const suffix = String(Math.floor(100 + Math.random() * 899));
    return {
      quoteCode: `ROAR-${stamp}-${suffix}`,
      customerName: selectedContact?.fullName || "Quý Khách Hàng",
      customerPhone: selectedContact?.phone || "",
      customerCity: selectedContact?.city || "TP. Hồ Chí Minh",
      companyName: companyName.trim(),
      salesRepName: persona.name,
      websiteUrl: websiteUrl || "https://www.roarcoffee.vn",
      includeVat,
      vatRatePercent,
      items: lineItems,
      customNote: customNote.trim(),
    };
  };

  const handleAdjustQty = (productId: string, delta: number) => {
    setQtyByProductId((prev) => ({
      ...prev,
      [productId]: Math.max(0, (prev[productId] || 0) + delta),
    }));
  };

  const handleExportPdf = () => {
    if (lineItems.length === 0) return;
    const payload = buildPayload();
    exportB2BQuotationPdf(payload);
    setZaloPreview(buildZaloQuoteMessage(payload));
    onFeedback(
      lang === "vi"
        ? `Đã xuất file PDF Báo Giá "${payload.quoteCode}.pdf" cho ${payload.customerName} (Tổng: ${formatVnd(totals.grandTotal)}).`
        : `Exported Quotation PDF "${payload.quoteCode}.pdf".`,
    );
  };

  const handleCopyZaloSummary = async () => {
    if (lineItems.length === 0) return;
    const msg = zaloPreview || buildZaloQuoteMessage(buildPayload());
    setZaloPreview(msg);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedZalo(true);
      window.setTimeout(() => setCopiedZalo(false), 2000);
    } catch {
      // Preview shown below even if clipboard restricted
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi"
                ? "Xuất Bảng Báo Giá B2B / Hộp Quà PDF Chuyên Nghiệp (1 Chạm)"
                : "1-Click B2B & Corporate Gift PDF Quotation Builder"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === "vi"
              ? "Tự động áp chiết khấu bậc thang (≥20 gói -5%, ≥50 gói -10%, ≥100 gói -15%), tính VAT và tạo sẵn lời nhắn gửi kèm Zalo."
              : "Auto-calculates volume discounts (5%/10%/15%), optional VAT, branded PDF download, and Zalo summary."}
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setPriceTier("wholesale")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              priceTier === "wholesale"
                ? "bg-white text-emerald-800 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {lang === "vi" ? "Bảng Giá Sỉ B2B" : "Wholesale B2B"}
          </button>
          <button
            type="button"
            onClick={() => setPriceTier("retail")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              priceTier === "retail"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {lang === "vi" ? "Bảng Giá Lẻ" : "Retail"}
          </button>
        </div>
      </div>

      {/* Customer & VAT Settings */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
        <div className="md:col-span-4">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            {lang === "vi" ? "Chọn khách hàng từ CRM" : "Select CRM Customer"}
          </label>
          <select
            value={selectedContact?.id || ""}
            onChange={(e) => setSelectedContactId(e.target.value)}
            className="w-full min-h-[38px] px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
          >
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName} — {c.phone} ({c.city})
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-4">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            {lang === "vi" ? "Tên Quán / Công ty đối tác" : "Cafe / Company Name"}
          </label>
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="w-full min-h-[38px] px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
          />
        </div>
        <div className="md:col-span-4 flex items-end gap-2.5">
          <label className="flex-1 min-h-[38px] px-3 py-1.5 bg-white border border-slate-200 rounded-lg inline-flex items-center justify-between gap-2 cursor-pointer text-xs">
            <span className="font-medium text-slate-700">
              {lang === "vi" ? "Cộng thuế VAT" : "Include VAT"}
            </span>
            <input
              type="checkbox"
              checked={includeVat}
              onChange={(e) => setIncludeVat(e.target.checked)}
              className="w-4 h-4 rounded text-blue-600"
            />
          </label>
          {includeVat && (
            <select
              value={vatRatePercent}
              onChange={(e) => setVatRatePercent(Number(e.target.value))}
              className="min-h-[38px] px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
            >
              <option value={8}>8%</option>
              <option value={10}>10%</option>
            </select>
          )}
        </div>
      </div>

      {/* Product Quantity Picker + Live Total Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
          {catalog.map((item) => {
            const qty = qtyByProductId[item.id] || 0;
            const unitPrice =
              priceTier === "wholesale" ? item.wholesalePriceVnd : item.retailPriceVnd;
            return (
              <div
                key={item.id}
                className={`p-3 flex items-center justify-between gap-3 ${
                  qty > 0 ? "bg-blue-50/40" : "bg-white"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-900 truncate">{item.name}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {item.sku} · {formatVnd(unitPrice)}/{item.unit}
                  </div>
                </div>
                <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAdjustQty(item.id, -5)}
                    className="min-h-[32px] px-2 text-slate-600 hover:bg-slate-100"
                    title="-5"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    value={qty}
                    onChange={(e) =>
                      setQtyByProductId((prev) => ({
                        ...prev,
                        [item.id]: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-12 text-center text-xs font-mono font-semibold text-slate-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleAdjustQty(item.id, 5)}
                    className="min-h-[32px] px-2 text-slate-600 hover:bg-slate-100"
                    title="+5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Live Quote Calculation & Action Buttons */}
        <div className="xl:col-span-5 p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-4">
          <div className="space-y-2.5 text-xs">
            <div className="font-semibold text-slate-900">
              {lang === "vi" ? "Tổng hợp Báo Giá trực tiếp" : "Live Quotation Summary"}
            </div>
            <div className="flex justify-between text-slate-600">
              <span>
                {lang === "vi" ? `Tạm tính (${totals.totalUnits} đơn vị):` : `Subtotal (${totals.totalUnits}):`}
              </span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {formatVnd(totals.subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>
                {lang === "vi"
                  ? `Chiết khấu bậc thang (${totals.discountPercent}%):`
                  : `Volume Discount (${totals.discountPercent}%):`}
              </span>
              <span className="font-mono tabular-nums font-semibold">
                -{formatVnd(totals.discountAmount)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>
                {includeVat
                  ? `VAT (${vatRatePercent}%):`
                  : lang === "vi"
                    ? "Thuế VAT (chưa gồm):"
                    : "VAT (excluded):"}
              </span>
              <span className="font-mono tabular-nums text-slate-900">
                {formatVnd(totals.vatAmount)}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
              <span className="text-xs font-bold text-slate-900">
                {lang === "vi" ? "TỔNG THANH TOÁN:" : "GRAND TOTAL:"}
              </span>
              <span className="text-lg font-bold font-mono tabular-nums text-blue-700">
                {formatVnd(totals.grandTotal)}
              </span>
            </div>

            <div className="pt-1">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                {lang === "vi" ? "Ghi chú ưu đãi in lên PDF" : "Custom Note on PDF"}
              </label>
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                className="w-full min-h-[36px] px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={lineItems.length === 0}
              onClick={handleExportPdf}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg"
            >
              <FileText className="w-4 h-4" />
              <span>{lang === "vi" ? "Xuất Báo Giá PDF" : "Download PDF"}</span>
            </button>
            <button
              type="button"
              disabled={lineItems.length === 0}
              onClick={() => void handleCopyZaloSummary()}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 disabled:opacity-50 rounded-lg"
            >
              {copiedZalo ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>
                {copiedZalo
                  ? lang === "vi"
                    ? "Đã chép tin Zalo"
                    : "Copied Zalo Note"
                  : lang === "vi"
                    ? "Chép tin gửi Zalo"
                    : "Copy Zalo Note"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {zaloPreview && (
        <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 text-xs space-y-1">
          <div className="font-semibold text-blue-900">
            {lang === "vi"
              ? "Tin nhắn gửi kèm file PDF qua Zalo / Messenger:"
              : "Accompanying Zalo / Messenger Summary:"}
          </div>
          <p className="text-slate-800 whitespace-pre-line leading-relaxed">{zaloPreview}</p>
        </div>
      )}
    </div>
  );
}
