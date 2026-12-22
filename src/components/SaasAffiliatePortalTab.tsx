import React, { useMemo, useState } from "react";
import {
  Award,
  Check,
  Copy,
  Landmark,
  Link2,
  Plus,
  Send,
  Users,
  Wallet,
} from "lucide-react";
import type { Language } from "../types/app";
import { formatVnd } from "../utils/productCatalog";
import {
  buildSaasReferralLink,
  computeAffiliateCommissionTier,
  loadSaasAffiliateState,
  saveSaasAffiliateState,
  type SaasAffiliatePortalState,
} from "../utils/saasAffiliateEngine";

interface SaasAffiliatePortalTabProps {
  lang: Language;
  partnerName?: string;
}

export function SaasAffiliatePortalTab({
  lang,
  partnerName = "Đối tác SocialFlow",
}: SaasAffiliatePortalTabProps) {
  const [state, setState] = useState<SaasAffiliatePortalState>(() =>
    loadSaasAffiliateState(partnerName),
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPitch, setCopiedPitch] = useState(false);
  const [newCustomer, setNewCustomer] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPlan, setNewPlan] = useState<"starter" | "pro" | "agency">("pro");
  const [payoutNotice, setPayoutNotice] = useState<string | null>(null);

  const referralUrl = useMemo(
    () => buildSaasReferralLink(state.partnerCode),
    [state.partnerCode],
  );

  const stats = useMemo(() => {
    const paidRefs = state.referrals.filter((r) => r.status === "paid" || r.status === "withdrawn");
    const ratePct = computeAffiliateCommissionTier(paidRefs.length);
    const totalEarnedVnd = paidRefs.reduce((s, r) => s + r.commissionVnd, 0);
    const withdrawnVnd = state.payouts.reduce((s, p) => s + p.amountVnd, 0);
    const availableVnd = Math.max(0, totalEarnedVnd - withdrawnVnd);
    return {
      totalSignups: state.referrals.length,
      paidCount: paidRefs.length,
      ratePct,
      totalEarnedVnd,
      availableVnd,
    };
  }, [state]);

  const updateAndSave = (next: SaasAffiliatePortalState) => {
    setState(next);
    saveSaasAffiliateState(next);
  };

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(referralUrl).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleCopyPitch = () => {
    const pitch = `Mình đang dùng SocialFlow để tự động lên lịch đa kênh, tạo video AI, lồng tiếng và chốt đơn CRM kèm VietQR — tiết kiệm hơn 15 triệu/tháng tiền nhân sự & tool lẻ. Bạn vào link này nhận dùng thử miễn phí + ưu đãi gói năm nhé: ${referralUrl}`;
    navigator.clipboard?.writeText(pitch).catch(() => {});
    setCopiedPitch(true);
    window.setTimeout(() => setCopiedPitch(false), 1800);
  };

  const handleLogReferredLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomer.trim()) return;
    const planPrices = { starter: 999_000, pro: 2_990_000, agency: 4_999_000 };
    const planNames = {
      starter: "Starter (1 năm)",
      pro: "Pro Growth (1 năm)",
      agency: "Agency White-Label (1 năm)",
    };
    const orderVal = planPrices[newPlan];
    const rate = stats.ratePct;
    const next: SaasAffiliatePortalState = {
      ...state,
      referrals: [
        {
          id: `ref-${Date.now()}`,
          customerName: newCustomer.trim(),
          customerEmail: newEmail.trim() || "khach@gmail.com",
          planName: planNames[newPlan],
          orderValueVnd: orderVal,
          commissionRatePct: rate,
          commissionVnd: Math.round((orderVal * rate) / 100),
          status: "paid",
          createdAtLabel: "Vừa ghi nhận",
        },
        ...state.referrals,
      ],
    };
    updateAndSave(next);
    setNewCustomer("");
    setNewEmail("");
  };

  const handleRequestPayout = () => {
    setPayoutNotice(null);
    if (stats.availableVnd < 200_000) {
      setPayoutNotice("Số dư khả dụng tối thiểu để rút hoa hồng về VietQR là 200.000đ.");
      return;
    }
    if (!state.accountNo.trim()) {
      setPayoutNotice("Vui lòng điền Số tài khoản ngân hàng nhận VietQR trước khi gửi lệnh rút.");
      return;
    }
    const next: SaasAffiliatePortalState = {
      ...state,
      payouts: [
        {
          id: `pay-${Date.now()}`,
          amountVnd: stats.availableVnd,
          bankName: state.bankName || "Vietcombank",
          accountNo: state.accountNo.trim(),
          accountOwner: state.accountOwner.trim() || state.partnerName,
          status: "pending",
          requestedAtLabel: new Date().toLocaleDateString("vi-VN"),
        },
        ...state.payouts,
      ],
    };
    updateAndSave(next);
    setPayoutNotice(`Đã gửi yêu cầu rút ${formatVnd(stats.availableVnd)} về ${state.bankName} · ${state.accountNo}.`);
  };

  return (
    <div className="space-y-6">
      {/* Header & Referral Link Box */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Award className="w-4 h-4 text-blue-600" />
              <span>
                {lang === "vi"
                  ? "Chương Trình Cộng Tác Viên Bán Phần Mềm SaaS (Hoa hồng 25% – 30%)"
                  : "SocialFlow SaaS Affiliate Program (25%–30% Commission)"}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chia sẻ link giới thiệu riêng — nhận ngay 25% mọi đơn nâng gói (lên 30% trọn đời khi đạt từ 5 khách trả phí), rút trực tiếp về tài khoản VietQR.
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            Mức hoa hồng hiện tại: <strong className="text-blue-600 text-sm">{stats.ratePct}%</strong>
          </div>
        </div>

        {/* Link bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto">
            <Link2 className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="truncate">{referralUrl}</span>
          </div>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? "Đã chép link" : "Sao chép Link CTV"}</span>
          </button>
          <button
            type="button"
            onClick={handleCopyPitch}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {copiedPitch ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Send className="w-3.5 h-3.5" />}
            <span>{copiedPitch ? "Đã chép mẫu gửi" : "Chép tin nhắn giới thiệu"}</span>
          </button>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <div className="text-[11px] text-slate-500">Lượt bấm link / Đăng ký</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {state.clicksCount} / {stats.totalSignups}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <div className="text-[11px] text-slate-500">Khách đã nâng cấp</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {stats.paidCount} <span className="text-xs font-normal text-slate-400">(5+ = 30%)</span>
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <div className="text-[11px] text-slate-500">Tổng hoa hồng đã tích lũy</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
              {formatVnd(stats.totalEarnedVnd)}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <div className="text-[11px] text-slate-500">Số dư có thể rút VietQR</div>
            <div className="text-lg font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-0.5">
              {formatVnd(stats.availableVnd)}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 2-column: Referrals Table + VietQR Payout Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Referrals Log + Quick Add */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <span>Danh sách khách hàng giới thiệu ({state.referrals.length})</span>
            </h3>
          </div>

          <form onSubmit={handleLogReferredLead} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={newCustomer}
              onChange={(e) => setNewCustomer(e.target.value)}
              placeholder="Tên khách / Shop giới thiệu..."
              className="sm:col-span-4 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Email Google khách"
              className="sm:col-span-3 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <select
              value={newPlan}
              onChange={(e) => setNewPlan(e.target.value as typeof newPlan)}
              className="sm:col-span-3 px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              <option value="starter">Starter · 999K/năm</option>
              <option value="pro">Pro · 2.99M/năm</option>
              <option value="agency">Agency · 4.99M/năm</option>
            </select>
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ghi nhận</span>
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2.5 pr-3 font-medium">Khách hàng</th>
                  <th className="py-2.5 px-3 font-medium">Gói đăng ký</th>
                  <th className="py-2.5 px-3 font-medium text-right">Giá trị</th>
                  <th className="py-2.5 px-3 font-medium text-right">Hoa hồng</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.referrals.map((ref) => (
                  <tr key={ref.id}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {ref.customerName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {ref.customerEmail} · {ref.createdAtLabel}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{ref.planName}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {ref.orderValueVnd > 0 ? formatVnd(ref.orderValueVnd) : "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                      {ref.commissionVnd > 0
                        ? `${formatVnd(ref.commissionVnd)} (${ref.commissionRatePct}%)`
                        : "Chờ nâng gói"}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-[11px] font-medium">
                      <span
                        className={
                          ref.status === "paid"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-400"
                        }
                      >
                        {ref.status === "paid" ? "Đã quyết toán" : "Đang dùng thử"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: VietQR Bank & Payout Request */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Landmark className="w-4 h-4 text-blue-600" />
            <span>Rút hoa hồng về VietQR</span>
          </h3>
          <div className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Mã CTV của bạn</label>
              <input
                type="text"
                value={state.partnerCode}
                onChange={(e) =>
                  updateAndSave({ ...state, partnerCode: e.target.value.toUpperCase().replace(/\s+/g, "") })
                }
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Ngân hàng nhận</label>
              <input
                type="text"
                value={state.bankName}
                onChange={(e) => updateAndSave({ ...state, bankName: e.target.value })}
                placeholder="VD: Vietcombank, MB Bank, Techcombank..."
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Số tài khoản</label>
              <input
                type="text"
                value={state.accountNo}
                onChange={(e) => updateAndSave({ ...state, accountNo: e.target.value })}
                placeholder="Nhập số tài khoản nhận tiền"
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Tên chủ tài khoản</label>
              <input
                type="text"
                value={state.accountOwner}
                onChange={(e) => updateAndSave({ ...state, accountOwner: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          {payoutNotice && (
            <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[11px] text-blue-800 dark:text-blue-200">
              {payoutNotice}
            </div>
          )}

          <button
            type="button"
            onClick={handleRequestPayout}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Gửi lệnh rút {formatVnd(stats.availableVnd)}</span>
          </button>

          {state.payouts.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Lịch sử yêu cầu rút tiền
              </div>
              {state.payouts.map((p) => (
                <div key={p.id} className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {p.requestedAtLabel} · {p.bankName}
                  </span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {formatVnd(p.amountVnd)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
