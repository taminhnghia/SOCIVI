import React, { useEffect, useState } from "react";
import { Check, Coins, Plus, RotateCcw, ShieldCheck } from "lucide-react";
import type { Language } from "../types/app";
import {
  adminAdjustUserCredits,
  CREDITS_UPDATED_EVENT,
  getCountdownToGmt7Midnight,
  getOrCreateCreditWallet,
  loadAllCreditWallets,
  PLAN_QUOTA_SPECS,
  type AccountCreditWallet,
  type CreditPlanTier,
} from "../utils/creditsRateLimit";

interface AdminCreditsPanelProps {
  lang: Language;
  defaultAccountEmail?: string;
}

export function AdminCreditsPanel({ lang, defaultAccountEmail }: AdminCreditsPanelProps) {
  const [wallets, setWallets] = useState<AccountCreditWallet[]>(() => {
    // Ensure at least current workspace wallet exists
    getOrCreateCreditWallet(defaultAccountEmail || "workspace_default", "pro", "Workspace hiện tại");
    return Object.values(loadAllCreditWallets());
  });
  const [targetEmail, setTargetEmail] = useState(defaultAccountEmail || "workspace_default");
  const [deltaCredits, setDeltaCredits] = useState<number>(5000);
  const [selectedTier, setSelectedTier] = useState<CreditPlanTier>("pro");
  const [note, setNote] = useState("Admin nạp thêm Credit thưởng");
  const [resetToday, setResetToday] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(() => getCountdownToGmt7Midnight());

  const refresh = () => setWallets(Object.values(loadAllCreditWallets()));

  useEffect(() => {
    window.addEventListener(CREDITS_UPDATED_EVENT, refresh);
    const id = window.setInterval(() => setCountdown(getCountdownToGmt7Midnight()), 1000);
    return () => {
      window.removeEventListener(CREDITS_UPDATED_EVENT, refresh);
      window.clearInterval(id);
    };
  }, []);

  const handleApplyAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetEmail.trim()) return;
    adminAdjustUserCredits({
      accountKey: targetEmail.trim(),
      deltaCredits: Number(deltaCredits) || 0,
      note: note.trim() || "Admin điều chỉnh Credit",
      newTier: selectedTier,
      resetDailyQuota: resetToday,
    });
    refresh();
    setSavedMsg(
      `Đã cập nhật ví ${targetEmail.trim()} (${deltaCredits >= 0 ? "+" : ""}${deltaCredits.toLocaleString("vi-VN")} credits · Gói ${PLAN_QUOTA_SPECS[selectedTier].nameVi}).`,
    );
    window.setTimeout(() => setSavedMsg(null), 4000);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Coins className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi"
                ? "Quản Lý Ví Credits, Watermark & Hạn Mức Ngày (Reset 00:00 GMT+7)"
                : "Admin Credits, Watermark & Daily Rate-Limit Control"}
            </span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Cộng/trừ Credit thủ công sau khi khách chuyển khoản VietQR, đổi hạng gói (tự gỡ Watermark Dùng thử) hoặc reset hạn mức ngày ngay lập tức.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-500">
          Reset 0h GMT+7 sau: <strong className="text-slate-900 dark:text-slate-100">{countdown}</strong>
        </div>
      </div>

      {/* Adjustment Form */}
      <form
        onSubmit={handleApplyAdjustment}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
      >
        <div className="lg:col-span-3">
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Email / Tài khoản khách
          </label>
          <input
            type="text"
            value={targetEmail}
            onChange={(e) => setTargetEmail(e.target.value)}
            placeholder="email@gmail.com hoặc workspace_default"
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Cộng / Trừ Credits
          </label>
          <input
            type="number"
            value={deltaCredits}
            onChange={(e) => setDeltaCredits(Number(e.target.value))}
            className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Gói & Hạn mức ngày
          </label>
          <select
            value={selectedTier}
            onChange={(e) => setSelectedTier(e.target.value as CreditPlanTier)}
            className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            <option value="trial">Dùng thử (2 vid · Watermark)</option>
            <option value="starter">Starter (60 vid/ngày · Sạch)</option>
            <option value="pro">Pro Growth (90 vid/ngày)</option>
            <option value="agency">Agency (120 vid/ngày)</option>
          </select>
        </div>
        <div className="lg:col-span-3">
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Ghi chú lịch sử</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
        <div className="lg:col-span-2">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Áp dụng ngay</span>
          </button>
        </div>

        <label className="sm:col-span-2 lg:col-span-12 inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={resetToday}
            onChange={(e) => setResetToday(e.target.checked)}
            className="rounded text-blue-600"
          />
          <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
          <span>Đồng thời reset hạn mức Video/Voice hôm nay về 0 cho tài khoản này</span>
        </label>
      </form>

      {savedMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Active Wallets Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <th className="py-2 pr-3 font-medium">Tài khoản</th>
              <th className="py-2 px-3 font-medium">Gói & Watermark</th>
              <th className="py-2 px-3 font-medium text-right">Số dư Credits</th>
              <th className="py-2 px-3 font-medium text-right">Video hôm nay</th>
              <th className="py-2 px-3 font-medium text-right">Voice hôm nay</th>
              <th className="py-2 pl-3 font-medium text-right">Thao tác nhanh</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {wallets.map((w) => {
              const sp = PLAN_QUOTA_SPECS[w.tier];
              return (
                <tr key={w.accountKey}>
                  <td className="py-2.5 pr-3 font-mono text-slate-800 dark:text-slate-200">
                    {w.accountKey}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{sp.nameVi}</span>
                    {" · "}
                    <span>{sp.watermark ? "Có Watermark" : "Không Watermark"}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-blue-600 dark:text-blue-400">
                    {w.creditsBalance.toLocaleString("vi-VN")}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {w.todayBucket.videoTotal}/{sp.dailyVideoTotalLimit}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {w.todayBucket.voiceCount}/{sp.dailyVoiceLimit}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setTargetEmail(w.accountKey);
                        setSelectedTier(w.tier);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 rounded-md"
                    >
                      <ShieldCheck className="w-3 h-3" />
                      <span>Chọn sửa</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
