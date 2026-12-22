import React, { useEffect, useMemo, useState } from "react";
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Crown,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
  Zap,
} from "lucide-react";
import type { Language } from "../types/app";
import {
  adminIssueOrResetPasswordByEmail,
  generateStrongPassword,
} from "../utils/rbacAuth";
import {
  adminActivatePaidPackage,
  adminApproveTrial7Days,
  adminConfirmPaymentAndRenew,
  adminCutAccessUnpaid,
  adminDeleteSubscriptionRecord,
  adminPreProvisionGoogleAccount,
  adminRunAutoRenewalAndCutoffSweep,
  adminUpdateBillingFlags,
  evaluateSubscriptionAccess,
  fetchAllSaaSSubscriptions,
  SAAS_PLAN_CATALOG,
  type SaaSSubscriptionRecord,
  type SubscriptionPlanId,
} from "../utils/saasSubscriptionEngine";

interface TrialAndPackageApprovalPanelProps {
  lang: Language;
  offlineMode?: boolean;
  isAdmin: boolean;
  onAuditAction?: (action: string, details: string) => void;
  onNotify?: (msg: string) => void;
}

const PAID_PLANS: Exclude<SubscriptionPlanId, "pending" | "trial_7d">[] = [
  "starter",
  "pro",
  "agency",
];

function formatDateVi(ms: number): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function TrialAndPackageApprovalPanel({
  lang,
  offlineMode = false,
  isAdmin,
  onAuditAction,
  onNotify,
}: TrialAndPackageApprovalPanelProps) {
  const [records, setRecords] = useState<SaaSSubscriptionRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending_approval" | "trial_7d" | "active" | "pending_payment" | "cutoff"
  >("all");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Inline Package Activation Drawer per user
  const [openPlanUid, setOpenPlanUid] = useState<string | null>(null);
  const [pickPlan, setPickPlan] = useState<Exclude<SubscriptionPlanId, "pending" | "trial_7d">>("pro");
  const [pickCycle, setPickCycle] = useState<"monthly" | "annual">("monthly");
  const [pickAutoRenew, setPickAutoRenew] = useState(true);

  // Inline Password Reset / Issuance Drawer per customer
  const [pwdUid, setPwdUid] = useState<string | null>(null);
  const [pwdValue, setPwdValue] = useState("");
  const [issuedPwdInfo, setIssuedPwdInfo] = useState<{
    email: string;
    displayName: string;
    password: string;
  } | null>(null);

  // Pre-provision Gmail Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [addEmail, setAddEmail] = useState("");
  const [addName, setAddName] = useState("");
  const [addMode, setAddMode] = useState<"trial_7d" | "starter" | "pro" | "agency">("trial_7d");
  const [addCycle, setAddCycle] = useState<"monthly" | "annual">("monthly");
  const [addAutoRenew, setAddAutoRenew] = useState(true);

  const flash = (msg: string) => {
    setFeedback(msg);
    onNotify?.(msg);
    window.setTimeout(() => setFeedback(null), 4000);
  };

  const loadList = async (autoSweep = false) => {
    setLoading(true);
    try {
      const list = await fetchAllSaaSSubscriptions(offlineMode);
      if (autoSweep && isAdmin && list.length > 0) {
        const res = await adminRunAutoRenewalAndCutoffSweep(list, offlineMode);
        setRecords(res.updatedList);
        if (res.renewedCount > 0 || res.cutoffCount > 0) {
          flash(
            `Tự động quét: gia hạn ${res.renewedCount} tài khoản đã TT, cắt quyền ${res.cutoffCount} tài khoản hết hạn/chưa TT.`,
          );
        }
      } else {
        setRecords(list);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadList(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    let pending = 0;
    let trial = 0;
    let active = 0;
    let pendingPay = 0;
    let cutoff = 0;
    const now = Date.now();
    for (const r of records) {
      const ev = evaluateSubscriptionAccess(r, r.email, now);
      if (r.paymentStatus === "pending_payment") pendingPay += 1;
      if (ev.effectiveStatus === "pending_approval") pending += 1;
      else if (ev.effectiveStatus === "trial_7d" && ev.allowed) trial += 1;
      else if (ev.effectiveStatus === "active" && ev.allowed) active += 1;
      else if (!ev.allowed) cutoff += 1;
    }
    return { pending, trial, active, pendingPay, cutoff };
  }, [records]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = Date.now();
    return records.filter((r) => {
      const ev = evaluateSubscriptionAccess(r, r.email, now);
      if (statusFilter === "pending_approval" && ev.effectiveStatus !== "pending_approval") {
        return false;
      }
      if (statusFilter === "trial_7d" && !(ev.effectiveStatus === "trial_7d" && ev.allowed)) {
        return false;
      }
      if (statusFilter === "active" && !(ev.effectiveStatus === "active" && ev.allowed)) {
        return false;
      }
      if (statusFilter === "pending_payment" && r.paymentStatus !== "pending_payment") {
        return false;
      }
      if (statusFilter === "cutoff" && (ev.allowed || ev.effectiveStatus === "pending_approval")) {
        return false;
      }
      if (!q) return true;
      return (
        r.displayName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.licenseKey || "").toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, statusFilter]);

  const handleRunSweep = async () => {
    if (!isAdmin) return;
    setSweeping(true);
    try {
      const res = await adminRunAutoRenewalAndCutoffSweep(records, offlineMode);
      setRecords(res.updatedList);
      onAuditAction?.(
        "Quét tự động gia hạn & cắt quá hạn",
        `Gia hạn: ${res.renewedCount} · Cắt quyền quá hạn/chưa thanh toán: ${res.cutoffCount}`,
      );
      flash(
        res.renewedCount === 0 && res.cutoffCount === 0
          ? "Đã quét xong: tất cả tài khoản đều đúng hạn, chưa có tài khoản nào cần gia hạn hay cắt."
          : `Hoàn tất quét tự động: Gia hạn ${res.renewedCount} TK · Cắt quyền ${res.cutoffCount} TK quá hạn/chưa TT.`,
      );
    } finally {
      setSweeping(false);
    }
  };

  const handleApprove7Days = async (sub: SaaSSubscriptionRecord) => {
    if (!isAdmin) return;
    const next = await adminApproveTrial7Days(sub, offlineMode);
    setRecords(next);
    onAuditAction?.("Duyệt dùng thử 7 ngày", `${sub.displayName} (${sub.email})`);
    flash(`Đã duyệt dùng thử 7 ngày cho ${sub.email}!`);
  };

  const handleActivatePackage = async (sub: SaaSSubscriptionRecord) => {
    if (!isAdmin) return;
    const next = await adminActivatePaidPackage(
      sub,
      pickPlan,
      pickCycle,
      pickAutoRenew,
      offlineMode,
    );
    setRecords(next);
    setOpenPlanUid(null);
    onAuditAction?.(
      "Mở gói phần mềm SaaS",
      `${sub.email} → ${SAAS_PLAN_CATALOG[pickPlan].nameVi} (${
        pickCycle === "annual" ? "12 tháng" : "1 tháng"
      })${pickAutoRenew ? " · Tự động gia hạn" : ""}`,
    );
    flash(
      `Đã mở ${SAAS_PLAN_CATALOG[pickPlan].nameVi} cho ${sub.email}${
        pickAutoRenew ? " (Tự động gia hạn: BẬT)" : ""
      }.`,
    );
  };

  const handleConfirmPaymentAndRenew = async (sub: SaaSSubscriptionRecord) => {
    if (!isAdmin) return;
    const next = await adminConfirmPaymentAndRenew(sub, offlineMode);
    setRecords(next);
    onAuditAction?.("Xác nhận thanh toán & Gia hạn", `${sub.email} · Gói ${sub.plan}`);
    flash(`Đã xác nhận thanh toán & gia hạn thành công cho ${sub.email}.`);
  };

  const handleToggleAutoRenew = async (sub: SaaSSubscriptionRecord) => {
    if (!isAdmin) return;
    const nextVal = !sub.autoRenew;
    const next = await adminUpdateBillingFlags(sub, { autoRenew: nextVal }, offlineMode);
    setRecords(next);
    onAuditAction?.(
      nextVal ? "Bật tự động gia hạn" : "Tắt tự động gia hạn",
      `${sub.email}`,
    );
    flash(
      nextVal
        ? `Đã BẬT tự động gia hạn cho ${sub.email} (nếu đã thanh toán sẽ tự gia hạn chu kỳ sau).`
        : `Đã TẮT tự động gia hạn cho ${sub.email} (sẽ tự động cắt khi hết hạn).`,
    );
  };

  const handleTogglePaymentPaid = async (sub: SaaSSubscriptionRecord) => {
    if (!isAdmin) return;
    const nextPay = sub.paymentStatus === "paid" ? "none" : "paid";
    const next = await adminUpdateBillingFlags(sub, { paymentStatus: nextPay }, offlineMode);
    setRecords(next);
    flash(
      nextPay === "paid"
        ? `Đã đánh dấu ĐÃ NHẬN THANH TOÁN cho ${sub.email}.`
        : `Đã đặt trạng thái CHƯA THANH TOÁN cho ${sub.email} (quá hạn sẽ tự động cắt).`,
    );
  };

  const handleCutAccess = async (sub: SaaSSubscriptionRecord) => {
    if (!isAdmin) return;
    const next = await adminCutAccessUnpaid(sub, undefined, offlineMode);
    setRecords(next);
    onAuditAction?.("Cắt quyền tài khoản chưa thanh toán", `${sub.displayName} (${sub.email})`);
    flash(`Đã cắt quyền sử dụng của ${sub.email} (hiển thị màn hình gia hạn VietQR).`);
  };

  const handleDelete = async (sub: SaaSSubscriptionRecord) => {
    if (!isAdmin) return;
    const next = await adminDeleteSubscriptionRecord(sub.uid, offlineMode);
    setRecords(next);
    flash(`Đã xóa bản ghi ${sub.email}.`);
  };

  const handleIssueCustomerPassword = async (sub: SaaSSubscriptionRecord) => {
    if (!isAdmin) return;
    const res = await adminIssueOrResetPasswordByEmail({
      email: sub.email,
      displayName: sub.displayName,
      newPassword: pwdValue,
      role: "manager",
    });
    if (!res.ok) {
      flash(res.error);
      return;
    }
    onAuditAction?.("Cấp lại / Đổi mật khẩu khách SaaS", `${sub.displayName} (${sub.email})`);
    setIssuedPwdInfo({
      email: sub.email,
      displayName: sub.displayName,
      password: pwdValue,
    });
    setPwdUid(null);
    setPwdValue("");
    flash(`Đã cấp mật khẩu đăng nhập mới cho ${sub.email}!`);
  };

  const handlePreProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !addEmail.includes("@")) return;
    const next = await adminPreProvisionGoogleAccount(
      {
        email: addEmail,
        displayName: addName,
        mode: addMode,
        billingCycle: addCycle,
        autoRenew: addAutoRenew,
      },
      offlineMode,
    );
    setRecords(next);
    onAuditAction?.(
      "Cấp quyền trước theo Gmail",
      `${addEmail.trim()} · ${addMode === "trial_7d" ? "Dùng thử 7 ngày" : SAAS_PLAN_CATALOG[addMode].nameVi}`,
    );
    setAddEmail("");
    setAddName("");
    setShowAddForm(false);
    flash(`Đã cấp quyền trước cho ${addEmail.trim()}!`);
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-amber-200 rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase text-amber-700">Chờ duyệt 7 ngày</div>
          <div className="mt-1 text-2xl font-bold text-amber-700 font-mono">{stats.pending}</div>
        </div>
        <div className="bg-white border border-sky-200 rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase text-sky-700">Đang dùng thử 7N</div>
          <div className="mt-1 text-2xl font-bold text-sky-700 font-mono">{stats.trial}</div>
        </div>
        <div className="bg-white border border-emerald-200 rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase text-emerald-700">Gói trả phí Active</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700 font-mono">{stats.active}</div>
        </div>
        <div className="bg-white border border-blue-200 rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase text-blue-700">Chờ đối soát TT</div>
          <div className="mt-1 text-2xl font-bold text-blue-700 font-mono">{stats.pendingPay}</div>
        </div>
        <div className="bg-white border border-red-200 rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase text-red-700">Đã cắt / Hết hạn</div>
          <div className="mt-1 text-2xl font-bold text-red-700 font-mono">{stats.cutoff}</div>
        </div>
      </div>

      {/* Policy Banner */}
      <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 text-xs">
          <div className="font-bold flex items-center gap-1.5 text-sm">
            <Zap className="w-4 h-4 text-amber-400" />
            <span>
              {lang === "vi"
                ? "Cơ chế Tự động Duyệt 7 ngày · Mở gói · Tự động Gia hạn & Cắt khi chưa thanh toán"
                : "7-Day Trial Approval · Package Activation · Auto-Renewal & Unpaid Cutoff"}
            </span>
          </div>
          <p className="text-slate-300 leading-relaxed">
            {lang === "vi"
              ? "Khách Google mới mặc định ở trạng thái Chờ duyệt → Admin bấm Duyệt dùng thử 7 ngày → Hết 7 ngày tự ngắt để mua gói → Gói trả phí sẽ tự động gia hạn nếu BẬT Auto-Renew & Đã nhận thanh toán, ngược lại quá hạn chưa TT sẽ tự động cắt quyền."
              : "New Google accounts await 7-day trial approval, then auto-renew when paid or auto-cutoff when unpaid."}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            disabled={sweeping}
            onClick={() => void handleRunSweep()}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg whitespace-nowrap shrink-0"
          >
            <CalendarClock className={`w-4 h-4 ${sweeping ? "animate-spin" : ""}`} />
            <span>{sweeping ? "Đang quét..." : "Quét gia hạn / Cắt quá hạn"}</span>
          </button>
        )}
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 inline-flex items-center gap-2 w-full">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {issuedPwdInfo && (
        <div className="p-4 rounded-xl bg-slate-900 text-white text-xs flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-bold text-emerald-400">
              Đã cấp mật khẩu cho {issuedPwdInfo.displayName}
            </div>
            <div className="mt-1 font-mono text-slate-200">
              Email: <span className="font-bold text-white">{issuedPwdInfo.email}</span> · Mật khẩu:{" "}
              <span className="font-bold text-amber-300">{issuedPwdInfo.password}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(
                  `Tài khoản SocialFlow (${issuedPwdInfo.displayName})\nEmail: ${issuedPwdInfo.email}\nMật khẩu mới: ${issuedPwdInfo.password}`,
                );
                flash("Đã sao chép Email & Mật khẩu để gửi Zalo/Email cho khách!");
              }}
              className="min-h-[32px] px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold inline-flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Chép gửi khách</span>
            </button>
            <button
              type="button"
              onClick={() => setIssuedPwdInfo(null)}
              className="px-2 py-1 text-slate-400 hover:text-white"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* Pre-provision Gmail Form */}
      {isAdmin && showAddForm && (
        <form
          onSubmit={handlePreProvision}
          className="bg-white border border-blue-200 rounded-xl p-5 space-y-4 shadow-xs"
        >
          <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <span>Cấp sẵn quyền Dùng thử 7 ngày hoặc Gói trả phí theo Gmail</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Email Google khách</label>
              <input
                type="email"
                required
                value={addEmail}
                onChange={(e) => setAddEmail(e.target.value)}
                placeholder="khachhang@gmail.com"
                className="w-full min-h-[38px] px-3 py-1.5 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tên khách / Thương hiệu</label>
              <input
                type="text"
                required
                value={addName}
                onChange={(e) => setAddName(e.target.value)}
                placeholder="VD: Hoàng Nam - Mộc Coffee"
                className="w-full min-h-[38px] px-3 py-1.5 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Cấp gói</label>
              <select
                value={addMode}
                onChange={(e) => setAddMode(e.target.value as typeof addMode)}
                className="w-full min-h-[38px] px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
              >
                <option value="trial_7d">Dùng thử 7 ngày (Miễn phí)</option>
                <option value="starter">Gói Starter (299K/tháng)</option>
                <option value="pro">Gói Pro Growth (699K/tháng)</option>
                <option value="agency">Gói Agency Enterprise (1.990K/tháng)</option>
              </select>
            </div>
            {addMode !== "trial_7d" && (
              <div>
                <label className="block font-medium text-slate-700 mb-1">Chu kỳ thanh toán</label>
                <select
                  value={addCycle}
                  onChange={(e) => setAddCycle(e.target.value as "monthly" | "annual")}
                  className="w-full min-h-[38px] px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="monthly">1 tháng (30 ngày)</option>
                  <option value="annual">1 năm (365 ngày)</option>
                </select>
              </div>
            )}
          </div>
          {addMode !== "trial_7d" && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={addAutoRenew}
                onChange={(e) => setAddAutoRenew(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              <span>Bật Tự động gia hạn (nếu nhận thanh toán; chưa nhận TT quá hạn sẽ tự động cắt)</span>
            </label>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[36px] px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="min-h-[36px] px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              Lưu & Cấp quyền ngay
            </button>
          </div>
        </form>
      )}

      {/* Main Directory Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
              <Crown className="w-4 h-4 text-blue-600" />
              <span>Danh sách Tài khoản Google đăng ký · Duyệt 7 ngày & Gia hạn Gói ({records.length})</span>
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadList(false)}
                className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 border border-slate-200 rounded-lg"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                <span>Đồng bộ Cloud</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAddForm((v) => !v)}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Cấp quyền Gmail</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo email Google, tên, mã License..."
                className="w-full min-h-[34px] pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar text-[11px]">
              {(
                [
                  { id: "all", label: "Tất cả" },
                  { id: "pending_approval", label: `Chờ duyệt (${stats.pending})` },
                  { id: "trial_7d", label: `Dùng thử 7N (${stats.trial})` },
                  { id: "active", label: `Trả phí (${stats.active})` },
                  { id: "pending_payment", label: `Chờ xác nhận TT (${stats.pendingPay})` },
                  { id: "cutoff", label: `Đã cắt/Hết hạn (${stats.cutoff})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap ${
                    statusFilter === f.id
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500">
                <th className="py-3 px-5 font-medium">Tài khoản Google</th>
                <th className="py-3 px-3 font-medium">Trạng thái & Gói</th>
                <th className="py-3 px-3 font-medium">Hạn sử dụng</th>
                <th className="py-3 px-3 font-medium">Thanh toán & Tự gia hạn</th>
                {isAdmin && <th className="py-3 px-5 font-medium text-right">Duyệt / Mở gói / Cắt</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 5 : 4} className="py-10 text-center text-slate-500">
                    Chưa có tài khoản Google khách hàng nào trong mục này. Khi khách đăng nhập bằng Google ID, tài khoản sẽ tự động xuất hiện tại đây để bạn bấm duyệt dùng thử 7 ngày!
                  </td>
                </tr>
              ) : (
                filtered.map((sub) => {
                  const ev = evaluateSubscriptionAccess(sub, sub.email);
                  const isPending = ev.effectiveStatus === "pending_approval";
                  const isTrial = ev.effectiveStatus === "trial_7d" && ev.allowed;
                  const isActive = ev.effectiveStatus === "active" && ev.allowed;

                  return (
                    <React.Fragment key={sub.uid}>
                      <tr className="hover:bg-slate-50/80">
                        <td className="py-3.5 px-5">
                          <div className="font-semibold text-slate-900">{sub.displayName}</div>
                          <div className="text-[11px] text-slate-500">{sub.email}</div>
                          {sub.licenseKey && (
                            <div className="text-[10px] font-mono text-blue-700 mt-0.5">
                              Key: {sub.licenseKey}
                            </div>
                          )}
                          {sub.notes && (
                            <div className="text-[11px] text-slate-500 mt-0.5 max-w-xs truncate">
                              {sub.notes}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          {isPending ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              <Clock className="w-3 h-3" />
                              <span>Chờ duyệt 7 ngày</span>
                            </span>
                          ) : isTrial ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold bg-sky-50 text-sky-800 border border-sky-200">
                              <Sparkles className="w-3 h-3" />
                              <span>Dùng thử 7 ngày</span>
                            </span>
                          ) : isActive ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <ShieldCheck className="w-3 h-3" />
                              <span>{ev.planLabelVi}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold bg-red-50 text-red-700 border border-red-200">
                              <ShieldAlert className="w-3 h-3" />
                              <span>{ev.planLabelVi}</span>
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 font-mono">
                          {sub.expiresAtMs > 0 ? (
                            <div>
                              <div className="font-semibold text-slate-900">
                                {formatDateVi(sub.expiresAtMs)}
                              </div>
                              <div
                                className={`text-[11px] ${
                                  ev.daysLeft <= 2 ? "text-red-600 font-semibold" : "text-slate-500"
                                }`}
                              >
                                {ev.daysLeft > 0 ? `Còn ${ev.daysLeft} ngày` : "Đã hết hạn"}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">Chưa kích hoạt</span>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="flex flex-col gap-1.5 items-start">
                            <button
                              type="button"
                              disabled={!isAdmin}
                              onClick={() => void handleTogglePaymentPaid(sub)}
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                                sub.paymentStatus === "paid"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : sub.paymentStatus === "pending_payment"
                                    ? "bg-blue-50 text-blue-700 border-blue-200 animate-pulse"
                                    : "bg-slate-100 text-slate-600 border-slate-200"
                              }`}
                            >
                              {sub.paymentStatus === "paid"
                                ? "Đã nhận TT (Kỳ sau OK)"
                                : sub.paymentStatus === "pending_payment"
                                  ? "Khách vừa báo CK!"
                                  : "Chưa nhận TT"}
                            </button>

                            <button
                              type="button"
                              disabled={!isAdmin}
                              onClick={() => void handleToggleAutoRenew(sub)}
                              className={`px-2 py-0.5 rounded text-[11px] font-medium border ${
                                sub.autoRenew
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : "bg-slate-50 text-slate-500 border-slate-200"
                              }`}
                            >
                              {sub.autoRenew ? "Tự gia hạn: BẬT" : "Tự cắt khi hết hạn"}
                            </button>
                          </div>
                        </td>

                        {isAdmin && (
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                              {isPending && (
                                <button
                                  type="button"
                                  onClick={() => void handleApprove7Days(sub)}
                                  className="min-h-[32px] px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Duyệt dùng thử 7N</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  if (openPlanUid === sub.uid) {
                                    setOpenPlanUid(null);
                                  } else {
                                    setOpenPlanUid(sub.uid);
                                    setPickPlan(
                                      sub.plan === "starter" ||
                                        sub.plan === "pro" ||
                                        sub.plan === "agency"
                                        ? sub.plan
                                        : "pro",
                                    );
                                    setPickCycle(
                                      sub.billingCycle === "annual" ? "annual" : "monthly",
                                    );
                                    setPickAutoRenew(true);
                                  }
                                }}
                                className="min-h-[32px] px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>Mở gói</span>
                              </button>

                              {(isActive || sub.paymentStatus === "pending_payment") && (
                                <button
                                  type="button"
                                  onClick={() => void handleConfirmPaymentAndRenew(sub)}
                                  className="min-h-[32px] px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold"
                                >
                                  + Gia hạn
                                </button>
                              )}

                              {ev.allowed && (
                                <button
                                  type="button"
                                  onClick={() => void handleCutAccess(sub)}
                                  title="Cắt quyền ngay do chưa thanh toán"
                                  className="min-h-[32px] px-2 py-1 rounded-md bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold inline-flex items-center gap-1"
                                >
                                  <Ban className="w-3 h-3" />
                                  <span>Cắt</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenPlanUid(null);
                                  setPwdUid(pwdUid === sub.uid ? null : sub.uid);
                                  setPwdValue(generateStrongPassword(12));
                                }}
                                title="Cấp lại / Đổi mật khẩu đăng nhập"
                                className={`min-h-[32px] px-2 py-1 rounded-md border font-semibold inline-flex items-center gap-1 ${
                                  pwdUid === sub.uid
                                    ? "bg-amber-600 text-white border-amber-600"
                                    : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                                }`}
                              >
                                <KeyRound className="w-3 h-3" />
                                <span>Đổi MK</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleDelete(sub)}
                                title="Xóa bản ghi"
                                className="min-h-[32px] p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>

                      {/* Inline Password Reset / Issuance Drawer */}
                      {isAdmin && pwdUid === sub.uid && (
                        <tr className="bg-amber-50/50">
                          <td colSpan={5} className="px-5 py-3.5">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
                                <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                                <span>Cấp mật khẩu mới cho {sub.email}:</span>
                              </span>
                              <input
                                type="text"
                                minLength={8}
                                value={pwdValue}
                                onChange={(e) => setPwdValue(e.target.value)}
                                placeholder="Tối thiểu 8 ký tự..."
                                className="min-h-[34px] px-3 py-1 border border-slate-300 rounded-lg bg-white font-mono"
                              />
                              <button
                                type="button"
                                onClick={() => setPwdValue(generateStrongPassword(12))}
                                className="min-h-[34px] px-2.5 py-1 font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg inline-flex items-center gap-1"
                              >
                                <Wand2 className="w-3.5 h-3.5" />
                                <span>Tạo MK mạnh</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleIssueCustomerPassword(sub)}
                                className="min-h-[34px] px-3.5 py-1 font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                              >
                                Lưu mật khẩu
                              </button>
                              <button
                                type="button"
                                onClick={() => setPwdUid(null)}
                                className="min-h-[34px] px-2.5 py-1 text-slate-600 hover:bg-slate-200 rounded-lg"
                              >
                                Hủy
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}

                      {/* Inline Package Activation Drawer */}
                      {isAdmin && openPlanUid === sub.uid && (
                        <tr className="bg-blue-50/50">
                          <td colSpan={5} className="px-5 py-4">
                            <div className="flex flex-wrap items-end gap-3 text-xs">
                              <div>
                                <label className="block font-semibold text-slate-700 mb-1">
                                  Chọn gói mở cho {sub.email}
                                </label>
                                <select
                                  value={pickPlan}
                                  onChange={(e) =>
                                    setPickPlan(
                                      e.target.value as Exclude<
                                        SubscriptionPlanId,
                                        "pending" | "trial_7d"
                                      >,
                                    )
                                  }
                                  className="min-h-[36px] px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                                >
                                  {PAID_PLANS.map((pid) => (
                                    <option key={pid} value={pid}>
                                      {SAAS_PLAN_CATALOG[pid].nameVi} (
                                      {(SAAS_PLAN_CATALOG[pid].monthlyVnd / 1000).toLocaleString(
                                        "vi-VN",
                                      )}
                                      K/tháng · {SAAS_PLAN_CATALOG[pid].sections.length}/9 phân hệ)
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="block font-semibold text-slate-700 mb-1">
                                  Chu kỳ
                                </label>
                                <select
                                  value={pickCycle}
                                  onChange={(e) =>
                                    setPickCycle(e.target.value as "monthly" | "annual")
                                  }
                                  className="min-h-[36px] px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                                >
                                  <option value="monthly">1 tháng (+30 ngày)</option>
                                  <option value="annual">12 tháng (+365 ngày)</option>
                                </select>
                              </div>

                              <label className="inline-flex items-center gap-2 min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 cursor-pointer font-medium text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={pickAutoRenew}
                                  onChange={(e) => setPickAutoRenew(e.target.checked)}
                                  className="rounded border-slate-300 text-blue-600"
                                />
                                <span>Tự động gia hạn (cắt nếu chưa TT)</span>
                              </label>

                              <div className="flex items-center gap-2 ml-auto">
                                <button
                                  type="button"
                                  onClick={() => setOpenPlanUid(null)}
                                  className="min-h-[36px] px-3 py-1.5 text-slate-600 hover:bg-slate-200 rounded-lg font-medium"
                                >
                                  Đóng
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleActivatePackage(sub)}
                                  className="min-h-[36px] px-4 py-1.5 font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                                >
                                  Xác nhận mở gói ngay
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
