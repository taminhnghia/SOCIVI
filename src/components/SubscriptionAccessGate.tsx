import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Crown,
  LogOut,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { Language } from "../types/app";
import { STUDIO_ASSETS } from "../data/seedData";
import {
  SAAS_PLAN_CATALOG,
  submitCustomerPaymentRequest,
  submitCustomerTrialRequest,
  type EvaluatedSubscriptionAccess,
  type SaaSSubscriptionRecord,
  type SubscriptionPlanId,
} from "../utils/saasSubscriptionEngine";
import {
  formatRelativeTimeVi,
  type SaaSNotificationItem,
} from "../utils/saasNotifications";
import { loadBankVietQrConfig, renderVietQrDataUrl } from "../utils/vietQrGenerator";

interface SubscriptionAccessGateProps {
  lang: Language;
  subscription: SaaSSubscriptionRecord;
  evaluation: EvaluatedSubscriptionAccess;
  notifications?: SaaSNotificationItem[];
  offlineMode: boolean;
  onRefreshStatus: () => Promise<void>;
  onSubscriptionUpdated: (next: SaaSSubscriptionRecord) => void;
  onEnterDemoMode: () => void;
  onSignOut: () => void;
}

const PAID_PLANS: Exclude<SubscriptionPlanId, "pending" | "trial_7d">[] = [
  "starter",
  "pro",
  "agency",
];

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")}đ`;
}

export function SubscriptionAccessGate({
  lang,
  subscription,
  evaluation,
  notifications = [],
  offlineMode,
  onRefreshStatus,
  onSubscriptionUpdated,
  onEnterDemoMode,
  onSignOut,
}: SubscriptionAccessGateProps) {
  const [selectedPlan, setSelectedPlan] = useState<
    Exclude<SubscriptionPlanId, "pending" | "trial_7d">
  >(
    subscription.plan === "starter" || subscription.plan === "pro" || subscription.plan === "agency"
      ? subscription.plan
      : "pro",
  );
  const [cycle, setCycle] = useState<"monthly" | "annual">(
    subscription.billingCycle === "annual" ? "annual" : "monthly",
  );
  const [showCheckout, setShowCheckout] = useState(
    evaluation.reason === "trial_expired" ||
      evaluation.reason === "unpaid_cutoff" ||
      evaluation.reason === "suspended_unpaid",
  );

  // 7-Day Trial Request Form State
  const [brandName, setBrandName] = useState("");
  const [phoneZalo, setPhoneZalo] = useState("");
  const [requestingTrial, setRequestingTrial] = useState(false);
  const [trialRequestedDone, setTrialRequestedDone] = useState(false);

  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedMemo, setCopiedMemo] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const vietQrCfg = useMemo(() => loadBankVietQrConfig(), []);
  const planMeta = SAAS_PLAN_CATALOG[selectedPlan];
  const amountVnd = cycle === "annual" ? planMeta.annualVnd : planMeta.monthlyVnd;
  const transferMemo = useMemo(() => {
    const emailPrefix = subscription.email
      .split("@")[0]
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 10)
      .toUpperCase();
    return `SF ${selectedPlan.toUpperCase()} ${emailPrefix}`;
  }, [selectedPlan, subscription.email]);

  const [qrImageUrl, setQrImageUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    void renderVietQrDataUrl({
      cfg: vietQrCfg,
      amountVnd,
      description: transferMemo,
      width: 240,
    }).then((res) => {
      if (active) setQrImageUrl(res.dataUrl);
    });
    return () => {
      active = false;
    };
  }, [amountVnd, transferMemo, vietQrCfg]);

  const handleRefresh = async () => {
    setChecking(true);
    try {
      await onRefreshStatus();
    } finally {
      setChecking(false);
    }
  };

  const handleCopyMemo = async () => {
    try {
      await navigator.clipboard.writeText(transferMemo);
      setCopiedMemo(true);
      window.setTimeout(() => setCopiedMemo(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleRequestTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestingTrial(true);
    try {
      const updated = await submitCustomerTrialRequest(
        subscription,
        { brandName, phoneZalo },
        offlineMode,
      );
      onSubscriptionUpdated(updated);
      setTrialRequestedDone(true);
      setSubmittedNotice(
        lang === "vi"
          ? "Đã gửi yêu cầu duyệt Dùng thử 7 ngày kèm thông báo tới Admin! Trong lúc chờ duyệt, bạn có thể bấm 'Vào Bản Demo ngay' ở bên cạnh — khi Admin duyệt hệ thống sẽ báo chuông & tự mở khóa."
          : "7-day trial request sent to Admin! You can explore the Demo immediately while waiting for approval.",
      );
    } finally {
      setRequestingTrial(false);
    }
  };

  const handleConfirmTransfer = async () => {
    setSubmitting(true);
    try {
      const updated = await submitCustomerPaymentRequest(
        subscription,
        selectedPlan,
        cycle,
        transferMemo,
        offlineMode,
      );
      onSubscriptionUpdated(updated);
      setSubmittedNotice(
        lang === "vi"
          ? "Đã gửi xác nhận thanh toán tới Admin! Khi Admin bấm duyệt, hệ thống sẽ tự động mở gói ngay lập tức."
          : "Payment confirmation sent to Admin! Access will unlock immediately once approved.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isPendingApproval = evaluation.reason === "pending_approval";
  const isTrialExpired = evaluation.reason === "trial_expired";
  const recentNotifications = notifications.slice(0, 5);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {/* Top Brand Bar */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={STUDIO_ASSETS.logo}
              alt="SocialFlow"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover ring-1 ring-blue-600/15"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900">SocialFlow</div>
              <div className="text-[11px] text-slate-500 truncate">{subscription.email}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={checking}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} />
              <span>{lang === "vi" ? "Kiểm tra duyệt" : "Check Status"}</span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Đăng xuất" : "Sign out"}</span>
            </button>
          </div>
        </div>

        {/* Main Content */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Status Hero */}
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                isPendingApproval
                  ? "bg-blue-50 text-blue-600 border border-blue-200"
                  : "bg-amber-50 text-amber-600 border border-amber-200"
              }`}
            >
              {isPendingApproval ? (
                <Clock className="w-6 h-6" />
              ) : (
                <AlertTriangle className="w-6 h-6" />
              )}
            </div>
            <div className="space-y-1.5">
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  isPendingApproval
                    ? "bg-blue-50 text-blue-700 border-blue-200"
                    : "bg-red-50 text-red-700 border-red-200"
                }`}
              >
                {isPendingApproval
                  ? lang === "vi"
                    ? "Đăng ký thành công · Chọn 1 trong 2 cách bắt đầu"
                    : "Registered · Choose how to start"
                  : isTrialExpired
                    ? lang === "vi"
                      ? "Đã hết hạn dùng thử 7 ngày"
                      : "7-Day Trial Expired"
                    : lang === "vi"
                      ? "Tạm ngắt quyền — Chưa nhận thanh toán gia hạn"
                      : "Access Suspended — Unpaid Renewal"}
              </span>

              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                {isPendingApproval
                  ? lang === "vi"
                    ? `Xin chào ${subscription.displayName}! Bạn muốn bắt đầu theo cách nào?`
                    : `Welcome ${subscription.displayName}! Choose your starting mode.`
                  : isTrialExpired
                    ? lang === "vi"
                      ? "Thời gian dùng thử 7 ngày của bạn đã kết thúc"
                      : "Your 7-day free trial has ended"
                    : lang === "vi"
                      ? "Gói phần mềm tạm ngắt tự động do quá hạn thanh toán"
                      : "Subscription automatically paused due to unpaid invoice"}
              </h1>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isPendingApproval
                  ? lang === "vi"
                    ? "Chọn Lựa chọn 1 để gửi yêu cầu Admin duyệt Dùng thử 7 ngày cho không gian riêng, hoặc chọn Lựa chọn 2 để vào Bản Demo trải nghiệm ngay lập tức trong lúc chờ duyệt."
                    : "Pick Option 1 to request Admin approval for your private 7-day trial, or Option 2 to jump straight into the live Demo."
                  : lang === "vi"
                    ? "Toàn bộ dữ liệu công việc của bạn vẫn được bảo toàn nguyên vẹn trên Cloud. Hãy chọn gói bên dưới và quét mã VietQR để Admin mở khóa tiếp tục sử dụng ngay."
                    : "All your workspace data remains safely stored in Cloud. Choose a plan below to renew."}
              </p>
            </div>
          </div>

          {subscription.paymentStatus === "pending_payment" && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">
                  {lang === "vi"
                    ? "Đang chờ Admin xác nhận chuyển khoản"
                    : "Payment verification pending"}
                </div>
                <div className="text-emerald-800 mt-0.5">{subscription.notes}</div>
              </div>
            </div>
          )}

          {submittedNotice && (
            <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-medium text-blue-900 flex items-start gap-2.5">
              <Bell className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>{submittedNotice}</span>
            </div>
          )}

          {/* TWO CLEAR SIDE-BY-SIDE CHOICES FOR NEW / PENDING USERS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* OPTION 1: Request & Approve 7-Day Private Trial */}
            <div className="border-2 border-blue-200 bg-blue-50/30 rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                    {lang === "vi" ? "Lựa chọn 1 · Khuyên dùng" : "Option 1 · Recommended"}
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                    {lang === "vi" ? "Dữ liệu riêng tư" : "Private Cloud"}
                  </span>
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {isPendingApproval
                      ? lang === "vi"
                        ? "Duyệt Dùng Thử 7 Ngày (Không gian riêng)"
                        : "Request 7-Day Private Trial"
                      : lang === "vi"
                        ? "Kích hoạt / Gia hạn Gói Chính Thức"
                        : "Activate / Renew Official Plan"}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {isPendingApproval
                      ? lang === "vi"
                        ? "Gửi thông tin để Admin duyệt mở khóa 7 ngày dùng thử đầy đủ 7 phân hệ, lưu dữ liệu riêng theo Google ID và tự động thông báo ngay khi duyệt."
                        : "Notify Admin to unlock your 7-day private workspace with real-time approval notifications."
                      : lang === "vi"
                        ? "Mở khóa lại toàn bộ dữ liệu Google ID của bạn với gói Starter, Pro Growth hoặc Agency White-Label."
                        : "Unlock your private Google workspace with Starter, Pro, or Agency plans."}
                  </p>
                </div>

                {isPendingApproval && (
                  <form onSubmit={handleRequestTrial} className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        placeholder={
                          lang === "vi" ? "Tên shop / thương hiệu" : "Brand / Shop name"
                        }
                        className="w-full min-h-[38px] px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      <input
                        type="tel"
                        value={phoneZalo}
                        onChange={(e) => setPhoneZalo(e.target.value)}
                        placeholder={
                          lang === "vi" ? "SĐT / Zalo nhận duyệt nhanh" : "Phone / Zalo (optional)"
                        }
                        className="w-full min-h-[38px] px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={requestingTrial}
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {requestingTrial
                          ? lang === "vi"
                            ? "Đang gửi yêu cầu..."
                            : "Sending request..."
                          : trialRequestedDone
                            ? lang === "vi"
                              ? "Gửi lại yêu cầu duyệt Dùng thử 7 ngày"
                              : "Resend 7-Day Trial Request"
                            : lang === "vi"
                              ? "Gửi yêu cầu duyệt Dùng thử 7 ngày"
                              : "Submit 7-Day Trial Request"}
                      </span>
                    </button>
                  </form>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-blue-200/70">
                <button
                  type="button"
                  onClick={() => setShowCheckout((v) => !v)}
                  className="min-h-[36px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg"
                >
                  <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                  <span>
                    {showCheckout
                      ? lang === "vi"
                        ? "Ẩn bảng giá VietQR"
                        : "Hide VietQR Plans"
                      : lang === "vi"
                        ? "Mua gói chính thức (VietQR)"
                        : "Buy Paid Plan (VietQR)"}
                  </span>
                </button>
              </div>
            </div>

            {/* OPTION 2: Instant Full-Feature Demo Mode (Without Signing Out) */}
            <div className="border-2 border-slate-200 bg-slate-50/70 rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    {lang === "vi" ? "Lựa chọn 2 · Vào ngay lập tức" : "Option 2 · Instant Access"}
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    {lang === "vi" ? "Không cần chờ" : "Zero Wait"}
                  </span>
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {lang === "vi"
                      ? "Dùng Bản Demo Trải Nghiệm Ngay"
                      : "Launch Interactive Demo Now"}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {lang === "vi"
                      ? "Khám phá trọn vẹn AI Studio 0đ, Lịch đăng tự động, CRM & Đơn VietQR, Báo cáo Word/Excel/PDF với bộ dữ liệu mẫu sẵn có — vẫn giữ nguyên phiên đăng nhập Google của bạn."
                      : "Explore AI Studio, Automation, VietQR CRM, and Word/Excel/PDF exports with sample data while staying signed in."}
                  </p>
                </div>

                <ul className="space-y-1.5 text-xs text-slate-700 pt-1">
                  <li className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>
                      {lang === "vi"
                        ? "Dữ liệu Demo tách biệt hoàn toàn với tài khoản Google của bạn."
                        : "Demo data is strictly isolated from your personal account."}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Bell className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      {lang === "vi"
                        ? "Nhận thông báo chuông tức thì & tự mở không gian riêng ngay khi Admin duyệt 7 ngày."
                        : "Receive live bell alerts the moment Admin approves your trial."}
                    </span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={onEnterDemoMode}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                <span>
                  {lang === "vi"
                    ? "Vào Bản Demo ngay (Không cần đăng xuất)"
                    : "Enter Demo Mode Now"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Upgrade / Renewal VietQR Panel */}
          {showCheckout && (
            <div className="border border-slate-200 rounded-xl p-4 sm:p-5 bg-slate-50/70 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-blue-600" />
                  <span>
                    {lang === "vi"
                      ? "Chọn gói sử dụng & Thanh toán VietQR"
                      : "Select Plan & VietQR Checkout"}
                  </span>
                </h2>
                <div className="inline-flex p-0.5 bg-white border border-slate-200 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setCycle("monthly")}
                    className={`px-3 py-1 rounded-md font-semibold ${
                      cycle === "monthly" ? "bg-slate-900 text-white" : "text-slate-600"
                    }`}
                  >
                    {lang === "vi" ? "Theo tháng" : "Monthly"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCycle("annual")}
                    className={`px-3 py-1 rounded-md font-semibold ${
                      cycle === "annual" ? "bg-slate-900 text-white" : "text-slate-600"
                    }`}
                  >
                    {lang === "vi" ? "Theo năm (-20%)" : "Annual (-20%)"}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {PAID_PLANS.map((pid) => {
                  const meta = SAAS_PLAN_CATALOG[pid];
                  const price = cycle === "annual" ? meta.annualVnd : meta.monthlyVnd;
                  const active = selectedPlan === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setSelectedPlan(pid)}
                      className={`text-left p-3 rounded-xl border transition-colors ${
                        active
                          ? "bg-white border-blue-600 ring-2 ring-blue-100"
                          : "bg-white border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900">{meta.nameVi}</div>
                      <div className="mt-1 text-base font-bold text-blue-700 font-mono">
                        {formatVnd(price)}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {cycle === "annual" ? "/ 12 tháng" : "/ tháng"} · {meta.sections.length}/9
                        phân hệ
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4 items-center bg-white border border-slate-200 rounded-xl p-4">
                <img
                  src={qrImageUrl}
                  alt="VietQR thanh toán gia hạn"
                  className="w-40 h-40 mx-auto rounded-lg border border-slate-200 object-contain bg-white"
                />
                <div className="space-y-2.5 text-xs">
                  <div className="font-bold text-slate-900 text-sm">
                    {planMeta.nameVi} · {formatVnd(amountVnd)}
                  </div>
                  <div className="text-slate-600 space-y-1">
                    <div>
                      Ngân hàng:{" "}
                      <span className="font-semibold text-slate-900">{vietQrCfg.bankBin}</span> ·
                      STK:{" "}
                      <span className="font-mono font-semibold text-slate-900">
                        {vietQrCfg.accountNo}
                      </span>
                    </div>
                    <div>
                      Chủ TK:{" "}
                      <span className="font-semibold text-slate-900">{vietQrCfg.accountName}</span>
                    </div>
                    <div className="flex items-center gap-2 pt-0.5">
                      <span>Nội dung CK:</span>
                      <code className="px-2 py-0.5 rounded bg-slate-100 font-mono font-bold text-blue-700">
                        {transferMemo}
                      </code>
                      <button
                        type="button"
                        onClick={() => void handleCopyMemo()}
                        className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedMemo ? "Đã chép" : "Chép"}</span>
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleConfirmTransfer()}
                    className="min-h-[38px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {submitting
                        ? "Đang gửi..."
                        : lang === "vi"
                          ? "Tôi đã chuyển khoản — Gửi Admin mở gói"
                          : "I've Paid — Notify Admin to Activate"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* LIVE ACCOUNT NOTIFICATION TIMELINE */}
          {recentNotifications.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-blue-600" />
                  <span>
                    {lang === "vi"
                      ? "Nhật ký thông báo tài khoản của bạn"
                      : "Your Account Notifications"}
                  </span>
                </span>
                <span className="text-[11px] text-slate-500">
                  {lang === "vi" ? "Cập nhật thời gian thực" : "Real-time"}
                </span>
              </div>
              <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
                {recentNotifications.map((ntf) => (
                  <div key={ntf.id} className="px-4 py-2.5 text-xs space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{ntf.title}</span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatRelativeTimeVi(ntf.createdAtMs, lang)}
                      </span>
                    </div>
                    <p className="text-slate-600 leading-relaxed">{ntf.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface SubscriptionStatusBannerProps {
  lang: Language;
  subscription: SaaSSubscriptionRecord;
  evaluation: EvaluatedSubscriptionAccess;
  onRequestUpgrade: () => void;
}

export function SubscriptionStatusBanner({
  lang,
  subscription,
  evaluation,
  onRequestUpgrade,
}: SubscriptionStatusBannerProps) {
  if (evaluation.isSuperAdmin) return null;

  const isTrial = evaluation.effectiveStatus === "trial_7d";
  const isExpiringSoon = evaluation.daysLeft <= 3;

  return (
    <div
      className={`mb-4 px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
        isExpiringSoon
          ? "bg-amber-50 border-amber-200 text-amber-950"
          : isTrial
            ? "bg-sky-50 border-sky-200 text-sky-950"
            : "bg-emerald-50 border-emerald-200 text-emerald-950"
      }`}
    >
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-bold">
          {lang === "vi" ? evaluation.planLabelVi : evaluation.planLabelEn}
        </span>
        <span>·</span>
        <span>
          {lang === "vi"
            ? `Còn ${evaluation.daysLeft} ngày (Hết hạn ${new Date(
                subscription.expiresAtMs,
              ).toLocaleDateString("vi-VN")})`
            : `${evaluation.daysLeft} days left`}
        </span>
        {!isTrial && (
          <span className="text-[11px] px-2 py-0.5 rounded bg-white/80 border border-slate-200 font-medium">
            {subscription.autoRenew
              ? lang === "vi"
                ? "Tự động gia hạn: BẬT"
                : "Auto-Renew: ON"
              : lang === "vi"
                ? "Tự động cắt khi hết hạn"
                : "Auto-Cutoff on expiry"}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={onRequestUpgrade}
        className="min-h-[30px] px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold"
      >
        {isTrial
          ? lang === "vi"
            ? "Đăng ký mua gói chính thức"
            : "Upgrade to Paid Plan"
          : lang === "vi"
            ? "Gia hạn / Nâng cấp gói"
            : "Renew / Upgrade"}
      </button>
    </div>
  );
}
