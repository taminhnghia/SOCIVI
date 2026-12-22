import React, { useMemo, useState } from "react";
import {
  Award,
  Cake,
  Check,
  Copy,
  Gift,
  Percent,
  Plus,
  Search,
  Tag,
  Trash2,
  Truck,
} from "lucide-react";
import type { Language } from "../types/app";
import { formatVnd } from "../utils/productCatalog";
import {
  buildAllLoyaltyProfiles,
  deleteVoucherRecord,
  isBirthdayWithinNextDays,
  loadLoyaltyMetaMap,
  loadVouchers,
  saveLoyaltyMeta,
  upsertVoucherRecord,
  validateVoucherCode,
  VND_PER_POINT_EARN,
  VND_PER_POINT_REDEEM,
  type ComputedLoyaltyProfile,
  type VoucherRecord,
  type VoucherType,
} from "../utils/vouchersLoyalty";

interface VouchersLoyaltyTabProps {
  lang: Language;
  onFeedback: (msg: string) => void;
}

export function VouchersLoyaltyTab({ lang, onFeedback }: VouchersLoyaltyTabProps) {
  const isVi = lang === "vi";
  const [vouchers, setVouchers] = useState<VoucherRecord[]>(() => loadVouchers());
  const [loyaltyVersion, setLoyaltyVersion] = useState(0);

  // New Voucher Form
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<VoucherType>("percent");
  const [value, setValue] = useState<number>(10);
  const [minOrderVnd, setMinOrderVnd] = useState<number>(200000);
  const [maxDiscountVnd, setMaxDiscountVnd] = useState<number>(150000);
  const [maxUses, setMaxUses] = useState<number>(100);
  const [expiresAt, setExpiresAt] = useState<string>(() =>
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );

  // Live Voucher Tester
  const [testCode, setTestCode] = useState("CHAO10");
  const [testOrderAmount, setTestOrderAmount] = useState<number>(450000);

  // Loyalty Search & Quick Point/Birthday Editor
  const [vipQuery, setVipQuery] = useState("");
  const [editingProfile, setEditingProfile] = useState<ComputedLoyaltyProfile | null>(null);
  const [bonusDelta, setBonusDelta] = useState<number>(50);
  const [birthdayInput, setBirthdayInput] = useState<string>("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loyaltyProfiles = useMemo(() => {
    void loyaltyVersion;
    return buildAllLoyaltyProfiles();
  }, [loyaltyVersion]);

  const filteredProfiles = useMemo(() => {
    const q = vipQuery.trim().toLowerCase();
    if (!q) return loyaltyProfiles;
    return loyaltyProfiles.filter(
      (p) =>
        p.customerName.toLowerCase().includes(q) ||
        p.phone.includes(q) ||
        p.tierLabelVi.toLowerCase().includes(q),
    );
  }, [loyaltyProfiles, vipQuery]);

  const testResult = useMemo(
    () => (testCode.trim() ? validateVoucherCode(testCode, testOrderAmount) : null),
    [testCode, testOrderAmount, vouchers],
  );

  const handleCreateVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (cleanCode.length < 3) {
      onFeedback(isVi ? "Mã voucher cần tối thiểu 3 ký tự (chữ/số)." : "Voucher code needs 3+ chars.");
      return;
    }
    const updated = upsertVoucherRecord({
      id: `vch-${Date.now()}`,
      code: cleanCode,
      title:
        title.trim() ||
        (type === "percent"
          ? `Giảm ${value}% đơn từ ${formatVnd(minOrderVnd)}`
          : type === "fixed"
            ? `Giảm ${formatVnd(value)} đơn từ ${formatVnd(minOrderVnd)}`
            : `Freeship tối đa ${formatVnd(value)}`),
      type,
      value: Math.max(1, Number(value) || 0),
      minOrderVnd: Math.max(0, Number(minOrderVnd) || 0),
      maxDiscountVnd: type === "percent" ? Math.max(0, Number(maxDiscountVnd) || 0) : undefined,
      maxUses: Math.max(1, Number(maxUses) || 100),
      usedCount: 0,
      expiresAt,
      active: true,
      createdAt: new Date().toISOString().slice(0, 10),
    });
    setVouchers(updated);
    setCode("");
    setTitle("");
    onFeedback(isVi ? `Đã tạo mã giảm giá ${cleanCode} thành công!` : `Created voucher ${cleanCode}!`);
  };

  const handleToggleVoucher = (v: VoucherRecord) => {
    const updated = upsertVoucherRecord({ ...v, active: !v.active });
    setVouchers(updated);
    onFeedback(
      isVi
        ? `${v.code}: ${!v.active ? "Đã kích hoạt" : "Đã tạm khóa"}`
        : `${v.code}: ${!v.active ? "Activated" : "Paused"}`,
    );
  };

  const handleDeleteVoucher = (v: VoucherRecord) => {
    setVouchers(deleteVoucherRecord(v.id));
    onFeedback(isVi ? `Đã xóa mã ${v.code}.` : `Deleted ${v.code}.`);
  };

  const handleCopyText = async (key: string, text: string, toastText: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onFeedback(toastText);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      onFeedback(toastText);
    }
  };

  const handleSaveLoyaltyAdjustment = (mode: "bonus" | "redeem" | "birthday") => {
    if (!editingProfile) return;
    const map = loadLoyaltyMetaMap();
    const existing = map[editingProfile.phone] ?? {
      phone: editingProfile.phone,
      customerName: editingProfile.customerName,
      bonusPoints: 0,
      redeemedPoints: 0,
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    if (mode === "bonus") {
      existing.bonusPoints = Math.max(0, existing.bonusPoints + Math.max(1, bonusDelta));
      onFeedback(
        isVi
          ? `Đã cộng +${bonusDelta} điểm cho ${editingProfile.customerName}!`
          : `Added +${bonusDelta} pts to ${editingProfile.customerName}!`,
      );
    } else if (mode === "redeem") {
      const ptsToRedeem = Math.min(editingProfile.availablePoints, Math.max(1, bonusDelta));
      if (ptsToRedeem <= 0) {
        onFeedback(isVi ? "Khách chưa có đủ điểm khả dụng để đổi." : "Not enough points to redeem.");
        return;
      }
      existing.redeemedPoints += ptsToRedeem;
      onFeedback(
        isVi
          ? `Đã đổi ${ptsToRedeem} điểm (= ${formatVnd(ptsToRedeem * VND_PER_POINT_REDEEM)}) cho ${editingProfile.customerName}!`
          : `Redeemed ${ptsToRedeem} pts for ${editingProfile.customerName}!`,
      );
    } else if (mode === "birthday") {
      if (birthdayInput && !/^\d{2}-\d{2}$/.test(birthdayInput.trim())) {
        onFeedback(isVi ? "Vui lòng nhập sinh nhật dạng MM-DD (VD: 12-25)." : "Use MM-DD format.");
        return;
      }
      existing.birthdayMmDd = birthdayInput.trim() || undefined;
      onFeedback(isVi ? "Đã lưu ngày sinh nhật khách hàng!" : "Saved customer birthday!");
    }

    saveLoyaltyMeta(existing);
    setLoyaltyVersion((v) => v + 1);
    setEditingProfile(null);
  };

  const activeCount = vouchers.filter((v) => v.active).length;
  const totalVoucherUses = vouchers.reduce((s, v) => s + v.usedCount, 0);
  const totalVipCount = loyaltyProfiles.filter((p) => p.tier !== "member").length;
  const totalAvailablePoints = loyaltyProfiles.reduce((s, p) => s + p.availablePoints, 0);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">{isVi ? "Mã Voucher đang bật" : "Active Vouchers"}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {activeCount}/{vouchers.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {isVi ? "Áp dụng tại Cổng đặt & Sổ đơn" : "Live on Portal & Orders"}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">{isVi ? "Tổng lượt khách dùng mã" : "Total Redemptions"}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-blue-700">
            {totalVoucherUses}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {isVi ? "Tự đếm & tự khóa khi hết lượt" : "Auto-tracked usage limits"}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">{isVi ? "Khách hạng Bạc / Vàng / VIP" : "VIP Tier Members"}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {totalVipCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {isVi ? `Trên tổng ${loyaltyProfiles.length} SĐT tích điểm` : `Of ${loyaltyProfiles.length} tracked phones`}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">{isVi ? "Quỹ điểm khách khả dụng" : "Available Points"}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-700">
            {totalAvailablePoints.toLocaleString("vi-VN")}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            ≈ {formatVnd(totalAvailablePoints * VND_PER_POINT_REDEEM)}
          </div>
        </div>
      </div>

      {/* SECTION 1: VOUCHER / PROMO ENGINE */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-5">
        {/* Active Vouchers List */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Tag className="w-4 h-4 text-blue-600" />
                <span>{isVi ? "Kho Mã Giảm Giá (Voucher & Freeship)" : "Promo Codes & Vouchers"}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isVi
                  ? "Khách nhập mã trực tiếp trên Cổng tự đặt (?order=1) để trừ tiền & tạo VietQR tự động."
                  : "Customers redeem these directly at checkout on the Self-Order Portal."}
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
            {vouchers.map((v) => {
              const expired = Boolean(v.expiresAt && v.expiresAt < new Date().toISOString().slice(0, 10));
              const maxed = v.maxUses > 0 && v.usedCount >= v.maxUses;
              const statusLabel = !v.active
                ? isVi
                  ? "Tạm khóa"
                  : "Paused"
                : expired
                  ? isVi
                    ? "Hết hạn"
                    : "Expired"
                  : maxed
                    ? isVi
                      ? "Hết lượt"
                      : "Maxed"
                    : isVi
                      ? "Đang chạy"
                      : "Active";

              return (
                <div
                  key={v.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm text-blue-700 tracking-wide">
                        {v.code}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs font-semibold text-slate-800">
                        {v.type === "percent"
                          ? `-${v.value}%`
                          : v.type === "fixed"
                            ? `-${formatVnd(v.value)}`
                            : `Freeship ${formatVnd(v.value)}`}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span
                        className={`text-xs font-semibold ${
                          statusLabel === "Đang chạy" || statusLabel === "Active"
                            ? "text-emerald-700"
                            : "text-amber-700"
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">{v.title}</div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {isVi ? "Đơn tối thiểu" : "Min"} {formatVnd(v.minOrderVnd)} ·{" "}
                      {isVi ? "Đã dùng" : "Used"} {v.usedCount}/{v.maxUses} ·{" "}
                      {isVi ? "HSD" : "Exp"} {v.expiresAt}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyText(
                          v.id,
                          `Ưu đãi dành riêng cho bạn: Nhập mã ${v.code} (${v.title}) khi đặt hàng để được giảm giá ngay!`,
                          isVi ? `Đã sao chép mã ${v.code} gửi Zalo!` : `Copied ${v.code}!`,
                        )
                      }
                      className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      {copiedKey === v.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{isVi ? "Copy" : "Copy"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleVoucher(v)}
                      className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg whitespace-nowrap"
                    >
                      {v.active ? (isVi ? "Tạm khóa" : "Pause") : isVi ? "Bật lại" : "Enable"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVoucher(v)}
                      aria-label="Delete voucher"
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Voucher Simulator */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
            <div className="text-xs font-bold text-slate-800">
              {isVi ? "Kiểm thử nhanh mã giảm giá" : "Quick Voucher Simulator"}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={testCode}
                onChange={(e) => setTestCode(e.target.value.toUpperCase())}
                placeholder="Nhập mã VD: CHAO10"
                className="px-3 py-2 text-xs font-mono uppercase bg-white border border-slate-200 rounded-lg"
              />
              <input
                type="number"
                value={testOrderAmount}
                onChange={(e) => setTestOrderAmount(Number(e.target.value) || 0)}
                placeholder="Giá trị đơn (VNĐ)"
                className="px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
              />
            </div>
            {testResult && (
              <div
                className={`text-xs font-medium ${
                  testResult.valid ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {isVi ? testResult.messageVi : testResult.messageEn}
                {testResult.valid && (
                  <span className="ml-2 font-mono tabular-nums font-bold text-slate-900">
                    → {isVi ? "Khách trả:" : "Payable:"}{" "}
                    {formatVnd(Math.max(0, testOrderAmount - testResult.discountVnd))}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Create New Voucher Form */}
        <form
          onSubmit={handleCreateVoucher}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 h-fit"
        >
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600" />
            <span>{isVi ? "Tạo Mã Giảm Giá Mới" : "Create Promo Voucher"}</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isVi ? "Mã Voucher *" : "Code *"}
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="VD: TET2026"
                className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isVi ? "Loại ưu đãi" : "Discount Type"}
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as VoucherType)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="percent">{isVi ? "Giảm theo %" : "Percentage (%)"}</option>
                <option value="fixed">{isVi ? "Giảm tiền mặt (VNĐ)" : "Fixed VND"}</option>
                <option value="freeship">{isVi ? "Freeship vận chuyển" : "Free Shipping"}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isVi ? "Mô tả hiển thị cho khách" : "Display Description"}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isVi ? "VD: Quà tặng sinh nhật giảm 15%" : "Birthday 15% off"}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {type === "percent"
                  ? isVi
                    ? "Mức giảm (%)"
                    : "Percent (%)"
                  : isVi
                    ? "Số tiền giảm (VNĐ)"
                    : "Amount (VND)"}
              </label>
              <input
                type="number"
                min={1}
                value={value}
                onChange={(e) => setValue(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isVi ? "Đơn tối thiểu (VNĐ)" : "Min Order (VND)"}
              </label>
              <input
                type="number"
                min={0}
                step={10000}
                value={minOrderVnd}
                onChange={(e) => setMinOrderVnd(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isVi ? "Giới hạn lượt dùng" : "Usage Limit"}
              </label>
              <input
                type="number"
                min={1}
                value={maxUses}
                onChange={(e) => setMaxUses(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isVi ? "Ngày hết hạn" : "Expiry Date"}
              </label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {type === "percent" && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isVi ? "Giảm tối đa (VNĐ)" : "Max Discount Cap (VND)"}
              </label>
              <input
                type="number"
                min={0}
                step={10000}
                value={maxDiscountVnd}
                onChange={(e) => setMaxDiscountVnd(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            {type === "freeship" ? (
              <Truck className="w-4 h-4" />
            ) : type === "percent" ? (
              <Percent className="w-4 h-4" />
            ) : (
              <Gift className="w-4 h-4" />
            )}
            <span>{isVi ? "Lưu & Kích hoạt Voucher" : "Save & Activate Voucher"}</span>
          </button>
        </form>
      </div>

      {/* SECTION 2: CUSTOMER LOYALTY VIP TIERS */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-600" />
              <span>
                {isVi
                  ? "Tích điểm & Hạng Khách Hàng Thân Thiết (Loyalty VIP)"
                  : "Customer Loyalty Points & VIP Tiers"}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isVi
                ? `Quy tắc tự động: ${formatVnd(VND_PER_POINT_EARN)} chi tiêu = 1 điểm · 1 điểm đổi ${formatVnd(VND_PER_POINT_REDEEM)} · Bạc (100đ · -2%) · Vàng (300đ · -5%) · Kim Cương (700đ · -8%).`
                : "Auto-accrued by customer phone number from Sổ Đơn with redeemable points & VIP tiers."}
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={vipQuery}
              onChange={(e) => setVipQuery(e.target.value)}
              placeholder={isVi ? "Tìm tên, SĐT, hạng VIP..." : "Search name, phone, tier..."}
              className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        {/* Inline Adjustment Drawer */}
        {editingProfile && (
          <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900">
                {isVi ? "Điều chỉnh điểm / Sinh nhật:" : "Adjust Points / Birthday:"}{" "}
                {editingProfile.customerName} ({editingProfile.phone}) ·{" "}
                <span className="font-mono tabular-nums text-blue-700">
                  {editingProfile.availablePoints} {isVi ? "điểm khả dụng" : "pts"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingProfile(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                {isVi ? "Đóng" : "Close"}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={bonusDelta}
                  onChange={(e) => setBonusDelta(Number(e.target.value) || 0)}
                  className="w-24 px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => handleSaveLoyaltyAdjustment("bonus")}
                  className="px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap"
                >
                  {isVi ? "+ Tặng điểm" : "+ Bonus"}
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveLoyaltyAdjustment("redeem")}
                  className="px-3 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg whitespace-nowrap"
                >
                  {isVi ? "Đổi điểm giảm giá" : "Redeem Pts"}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={birthdayInput}
                  onChange={(e) => setBirthdayInput(e.target.value)}
                  placeholder="Sinh nhật MM-DD (VD: 12-20)"
                  className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => handleSaveLoyaltyAdjustment("birthday")}
                  className="px-3 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
                >
                  {isVi ? "Lưu sinh nhật" : "Save Birthday"}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">{isVi ? "Khách hàng & SĐT" : "Customer"}</th>
                <th className="px-3.5 py-2.5 font-semibold">{isVi ? "Hạng VIP" : "Tier"}</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">{isVi ? "Tổng chi tiêu" : "Total Spent"}</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">{isVi ? "Điểm khả dụng" : "Points"}</th>
                <th className="px-3.5 py-2.5 font-semibold">{isVi ? "Sinh nhật" : "Birthday"}</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">{isVi ? "Thao tác" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProfiles.map((p) => {
                const upcomingBday = isBirthdayWithinNextDays(p.birthdayMmDd, 7);
                return (
                  <tr key={p.phone} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-3">
                      <div className="font-semibold text-slate-900">{p.customerName}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {p.phone} · {p.ordersCount} {isVi ? "đơn" : "orders"}
                      </div>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="font-semibold text-slate-900">
                        {isVi ? p.tierLabelVi : p.tierLabelEn}
                      </div>
                      <div className="text-[11px] text-emerald-700 font-mono tabular-nums">
                        {p.tierDiscountPct > 0
                          ? isVi
                            ? `Ưu đãi tự động -${p.tierDiscountPct}%`
                            : `Auto -${p.tierDiscountPct}%`
                          : isVi
                            ? "Tích lũy lên Bạc (100đ)"
                            : "Standard"}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatVnd(p.totalSpentVnd)}
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums">
                      <div className="font-bold text-blue-700">{p.availablePoints} đ</div>
                      <div className="text-[11px] text-slate-500">≈ {formatVnd(p.pointValueVnd)}</div>
                    </td>
                    <td className="px-3.5 py-3 font-mono text-[11px]">
                      {p.birthdayMmDd ? (
                        <span
                          className={
                            upcomingBday ? "text-rose-700 font-bold inline-flex items-center gap-1" : "text-slate-600"
                          }
                        >
                          {upcomingBday && <Cake className="w-3.5 h-3.5" />}
                          {p.birthdayMmDd}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProfile(p);
                            setBirthdayInput(p.birthdayMmDd || "");
                          }}
                          className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg whitespace-nowrap"
                        >
                          {isVi ? "Cộng/Đổi điểm" : "Adjust"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(
                              `vip-${p.phone}`,
                              `Chào ${p.customerName}, cảm ơn bạn đã đồng hành! Hiện bạn đang là khách ${p.tierLabelVi} với ${p.availablePoints} điểm thưởng (trị giá ${formatVnd(p.pointValueVnd)}). Nhắn shop để đổi điểm giảm trực tiếp cho đơn kế tiếp kèm mã VIP50K nhé!`,
                              isVi ? `Đã copy tin nhắn báo điểm cho ${p.customerName}!` : "Copied loyalty message!",
                            )
                          }
                          className="px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg whitespace-nowrap"
                        >
                          {copiedKey === `vip-${p.phone}` ? "Đã copy" : "Gửi Zalo"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
