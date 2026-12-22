import React, { useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  Award,
  Check,
  Copy,
  Download,
  ExternalLink,
  Plus,
  QrCode,
  Share2,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type { Language } from "../types/app";
import {
  buildSelfOrderPortalUrl,
  computeAffiliatePayouts,
  exportAffiliateSettlementCsv,
  loadAffiliates,
  sanitizeRefCode,
  saveAffiliates,
  type AffiliatePartner,
} from "../utils/affiliateProgram";
import { loadOrders } from "../utils/orderLabelsPdf";
import { formatVnd } from "../utils/productCatalog";

interface AffiliatesCommissionTabProps {
  lang: Language;
  onOpenSelfOrderPortal: (params?: { refCode?: string }) => void;
  onFeedback: (msg: string) => void;
}

const ROLE_OPTIONS: AffiliatePartner["role"][] = [
  "Barista / Trainer",
  "Chủ Quán Đối Tác",
  "Khách Ruột VIP",
  "CTV Online",
];

export function AffiliatesCommissionTab({
  lang,
  onOpenSelfOrderPortal,
  onFeedback,
}: AffiliatesCommissionTabProps) {
  const [partners, setPartners] = useState<AffiliatePartner[]>(() => loadAffiliates());
  const [orders] = useState(() => loadOrders());

  // Add Partner Form
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [customCode, setCustomCode] = useState("");
  const [role, setRole] = useState<AffiliatePartner["role"]>("Barista / Trainer");
  const [commissionPct, setCommissionPct] = useState<number>(10);
  const [bankInfo, setBankInfo] = useState("");

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrPreview, setQrPreview] = useState<{
    partner: AffiliatePartner;
    url: string;
    dataUrl: string;
  } | null>(null);

  const payoutRows = useMemo(
    () => computeAffiliatePayouts(partners, orders),
    [partners, orders],
  );

  const totals = useMemo(() => {
    return payoutRows.reduce(
      (acc, r) => ({
        orders: acc.orders + r.ordersCount,
        revenue: acc.revenue + r.grossRevenueVnd,
        paidComm: acc.paidComm + r.paidOrderCommissionVnd,
        pendingComm: acc.pendingComm + r.pendingOrderCommissionVnd,
      }),
      { orders: 0, revenue: 0, paidComm: 0, pendingComm: 0 },
    );
  }, [payoutRows]);

  const persistPartners = (next: AffiliatePartner[]) => {
    setPartners(next);
    saveAffiliates(next);
  };

  const handleAddPartner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const generatedCode =
      sanitizeRefCode(customCode) ||
      sanitizeRefCode(`${name.trim().split(/\s+/).slice(-1)[0]}_${Date.now().toString().slice(-3)}`);

    if (partners.some((p) => p.code.toUpperCase() === generatedCode.toUpperCase())) {
      onFeedback(
        lang === "vi"
          ? `Mã giới thiệu "${generatedCode}" đã tồn tại — hãy chọn mã khác.`
          : `Referral code "${generatedCode}" already exists.`,
      );
      return;
    }

    const created: AffiliatePartner = {
      id: `aff-${Date.now()}`,
      code: generatedCode,
      name: name.trim(),
      phone: phone.trim() || "0900000000",
      role,
      commissionRatePct: Math.min(35, Math.max(1, Number(commissionPct) || 10)),
      bankInfo: bankInfo.trim() || "Cập nhật khi đối soát",
      createdAtLabel: new Date().toLocaleDateString("vi-VN"),
    };

    persistPartners([created, ...partners]);
    setName("");
    setPhone("");
    setCustomCode("");
    setBankInfo("");
    onFeedback(
      lang === "vi"
        ? `Đã tạo CTV "${created.name}" với mã ${created.code} (${created.commissionRatePct}% hoa hồng) — sẵn sàng chia sẻ link & QR!`
        : `Created affiliate "${created.name}" (${created.code} · ${created.commissionRatePct}%).`,
    );
  };

  const handleCopyPartnerLink = async (partner: AffiliatePartner) => {
    const url = buildSelfOrderPortalUrl({ refCode: partner.code });
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(partner.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === partner.id ? null : curr)), 1800);
    } catch {
      onFeedback(url);
    }
  };

  const handleOpenQrCard = async (partner: AffiliatePartner) => {
    const url = buildSelfOrderPortalUrl({ refCode: partner.code });
    const dataUrl = await QRCode.toDataURL(url, {
      width: 360,
      margin: 2,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    });
    setQrPreview({ partner, url, dataUrl });
  };

  const handleDownloadQrPng = () => {
    if (!qrPreview) return;
    const link = document.createElement("a");
    link.href = qrPreview.dataUrl;
    link.download = `QR-CTV-${qrPreview.partner.code}.png`;
    link.click();
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {lang === "vi" ? "Đối tác / CTV hoạt động" : "Active Affiliates"}
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {partners.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {lang === "vi" ? "Barista, Chủ quán & Khách VIP" : "Baristas, Cafes & VIPs"}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {lang === "vi" ? "Doanh thu CTV mang về (0đ Ads)" : "Affiliate Revenue (0đ Ads)"}
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-blue-700">
            {formatVnd(totals.revenue)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {totals.orders} {lang === "vi" ? "đơn ghi nhận qua mã REF" : "attributed orders"}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {lang === "vi" ? "Hoa hồng đủ điều kiện chi" : "Approved Commission (Paid Orders)"}
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700">
            {formatVnd(totals.paidComm)}
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-700">
            {lang === "vi" ? "Từ các đơn đã thu tiền xong" : "From settled customer orders"}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {lang === "vi" ? "Hoa hồng chờ thu tiền đơn" : "Pending Commission"}
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700">
            {formatVnd(totals.pendingComm)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {lang === "vi" ? "Tự duyệt khi đơn chuyển Đã thu" : "Auto-approved upon payment"}
          </div>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Add New Partner Form */}
        <form
          onSubmit={handleAddPartner}
          className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3.5 self-start"
        >
          <div>
            <h2 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-600" />
              <span>
                {lang === "vi"
                  ? "Cấp Mã CTV & Link Giới Thiệu Mới"
                  : "Register Affiliate / Referral Partner"}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === "vi"
                ? "Cấp link + mã QR đặt hàng riêng cho barista, chủ quán quen hoặc khách ruột."
                : "Issue a personal QR & order link with automated commission tracking."}
            </p>
          </div>

          <div className="space-y-2.5">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={lang === "vi" ? "Họ tên CTV / Chủ quán *" : "Partner full name *"}
              className="w-full min-h-[40px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="SĐT / Zalo"
                className="w-full min-h-[40px] px-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:bg-white"
              />
              <input
                type="text"
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                placeholder="Mã REF (VD: QUAN_NAM)"
                className="w-full min-h-[40px] px-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as AffiliatePartner["role"])}
                className="w-full min-h-[40px] px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <div>
                <input
                  type="number"
                  min={1}
                  max={35}
                  value={commissionPct}
                  onChange={(e) => setCommissionPct(Number(e.target.value) || 10)}
                  placeholder="Hoa hồng (%)"
                  className="w-full min-h-[40px] px-3 text-xs font-mono font-semibold border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <input
              type="text"
              value={bankInfo}
              onChange={(e) => setBankInfo(e.target.value)}
              placeholder={
                lang === "vi"
                  ? "STK nhận hoa hồng (VD: VCB · 007100...)"
                  : "Bank account for payout"
              }
              className="w-full min-h-[40px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === "vi" ? "Tạo Mã CTV & Link QR" : "Create Affiliate Code"}</span>
          </button>
        </form>

        {/* Right: Affiliates & Settlement Table */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <span>
                {lang === "vi"
                  ? "Danh Sách CTV & Đối Soát Hoa Hồng Tự Động"
                  : "Affiliates & Automated Commission Settlement"}
              </span>
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenSelfOrderPortal()}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{lang === "vi" ? "Mở Cổng Tự Đặt" : "Open Order Portal"}</span>
              </button>
              <button
                type="button"
                onClick={() => exportAffiliateSettlementCsv(payoutRows)}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === "vi" ? "Xuất Đối Soát (.CSV)" : "Export Payout CSV"}</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {payoutRows.map((row) => (
              <div key={row.partner.id} className="p-4 sm:p-5 space-y-3 hover:bg-slate-50/70">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 font-mono text-xs font-bold text-blue-800 bg-blue-50 border border-blue-200 rounded">
                        {row.partner.code}
                      </span>
                      <span className="text-xs font-semibold text-amber-800">
                        {row.partner.role} · {row.partner.commissionRatePct}%
                      </span>
                    </div>
                    <div className="text-sm font-bold text-slate-900">
                      {row.partner.name} ·{" "}
                      <span className="font-mono text-xs font-normal text-slate-600">
                        {row.partner.phone}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {lang === "vi" ? "TK nhận hoa hồng:" : "Payout bank:"} {row.partner.bankInfo}
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-0.5">
                    <div className="text-xs text-slate-500">
                      {row.ordersCount} đơn · {formatVnd(row.grossRevenueVnd)}
                    </div>
                    <div className="text-sm font-bold font-mono tabular-nums text-emerald-700">
                      {lang === "vi" ? "Được chi:" : "Approved:"}{" "}
                      {formatVnd(row.paidOrderCommissionVnd)}
                    </div>
                    {row.pendingOrderCommissionVnd > 0 && (
                      <div className="text-[11px] font-mono text-amber-700">
                        {lang === "vi" ? "Chờ thu đơn:" : "Pending:"}{" "}
                        {formatVnd(row.pendingOrderCommissionVnd)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyPartnerLink(row.partner)}
                      className="min-h-[34px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg"
                    >
                      {copiedId === row.partner.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedId === row.partner.id
                          ? lang === "vi"
                            ? "Đã chép Link!"
                            : "Copied!"
                          : lang === "vi"
                            ? "Chép Link Đặt Hàng"
                            : "Copy Order Link"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleOpenQrCard(row.partner)}
                      className="min-h-[34px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                    >
                      <QrCode className="w-3.5 h-3.5 text-amber-400" />
                      <span>{lang === "vi" ? "Lấy QR CTV" : "Get QR"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenSelfOrderPortal({ refCode: row.partner.code })}
                      className="min-h-[34px] inline-flex items-center gap-1 px-2.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{lang === "vi" ? "Thử link" : "Test link"}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      persistPartners(partners.filter((p) => p.id !== row.partner.id))
                    }
                    className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-slate-400 hover:text-red-600 rounded-lg"
                    title={lang === "vi" ? "Xóa CTV" : "Remove partner"}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Affiliate QR Preview Modal */}
      {qrPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setQrPreview(null)}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">
                QR Giới Thiệu · {qrPreview.partner.code}
              </span>
              <button
                type="button"
                onClick={() => setQrPreview(null)}
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 flex flex-col items-center space-y-3 bg-slate-50">
              <img
                src={qrPreview.dataUrl}
                alt={`QR ${qrPreview.partner.code}`}
                className="w-56 h-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xs"
              />
              <div className="text-center space-y-1">
                <div className="text-sm font-bold text-slate-900">{qrPreview.partner.name}</div>
                <div className="text-xs text-slate-600">
                  {lang === "vi"
                    ? `Hoa hồng tự động ${qrPreview.partner.commissionRatePct}% khi khách quét đặt đơn`
                    : `Auto ${qrPreview.partner.commissionRatePct}% commission per scanned order`}
                </div>
                <div className="text-[11px] font-mono text-blue-700 break-all px-2">
                  {qrPreview.url}
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleDownloadQrPng}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
              >
                <Download className="w-4 h-4" />
                <span>{lang === "vi" ? "Tải QR PNG cho CTV" : "Download Affiliate QR"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
