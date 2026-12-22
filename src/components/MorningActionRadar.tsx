import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Rocket,
  Star,
  Wallet,
} from "lucide-react";
import type { Language, NavSection } from "../types/app";
import {
  ALL_QUICK_TOOLS,
  loadPinnedToolIds,
  PINNED_TOOLS_EVENT,
} from "../utils/pinnedTools";
import { formatVnd } from "../utils/productCatalog";

interface MorningActionRadarProps {
  lang: Language;
  onDeepJump: (section: NavSection, subTab?: string) => void;
}

function readJsonSafe<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function MorningActionRadar({ lang, onDeepJump }: MorningActionRadarProps) {
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => loadPinnedToolIds());

  useEffect(() => {
    const sync = () => setPinnedIds(loadPinnedToolIds());
    window.addEventListener(PINNED_TOOLS_EVENT, sync);
    return () => window.removeEventListener(PINNED_TOOLS_EVENT, sync);
  }, []);

  const radar = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    // 1. Overdue & soon B2B Receivables
    const receivables =
      readJsonSafe<
        { totalVnd: number; paidVnd: number; dueDate: string }[]
      >("socialflow_b2b_receivables_v1") || [];
    let overdueCount = 0;
    let overdueVnd = 0;
    for (const r of receivables) {
      const rem = Math.max(0, (r.totalVnd || 0) - (r.paidVnd || 0));
      if (rem <= 0) continue;
      const due = new Date(r.dueDate);
      due.setHours(0, 0, 0, 0);
      const diff = Math.round((due.getTime() - now.getTime()) / 86_400_000);
      if (diff <= 3) {
        overdueCount += 1;
        overdueVnd += rem;
      }
    }

    // 2. Urgent Expiring Inventory Batches (<= 30 days)
    const batches =
      readJsonSafe<
        { qtyRemaining: number; unitCostVnd: number; expDate: string }[]
      >("socialflow_batch_expiry_v1") || [];
    let urgentBatchCount = 0;
    let atRiskVnd = 0;
    for (const b of batches) {
      if ((b.qtyRemaining || 0) <= 0) continue;
      const exp = new Date(b.expDate);
      exp.setHours(0, 0, 0, 0);
      const daysLeft = Math.round((exp.getTime() - now.getTime()) / 86_400_000);
      if (daysLeft <= 30) {
        urgentBatchCount += 1;
        atRiskVnd += (b.qtyRemaining || 0) * (b.unitCostVnd || 0);
      }
    }

    // 3. Mega-Sale Campaign Countdown
    const campaign = readJsonSafe<{
      campaignName?: string;
      launchIso?: string;
      tasks?: { done?: boolean }[];
    }>("socialflow_campaign_hub_v1");
    let campaignDaysLeft: number | null = null;
    let campaignPct = 0;
    if (campaign?.launchIso) {
      const diffMs = new Date(campaign.launchIso).getTime() - Date.now();
      campaignDaysLeft = Math.max(0, Math.ceil(diffMs / 86_400_000));
      const tasks = campaign.tasks || [];
      if (tasks.length > 0) {
        campaignPct = Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100);
      }
    }

    // 4. Today's Page Shift Roster
    const roster = readJsonSafe<{
      staff?: { id: string; name: string }[];
      assignments?: Record<string, string>;
    }>("socialflow_shift_roster_v1");
    const jsDay = new Date().getDay(); // 0=Sun..6=Sat
    const dayIdx = jsDay === 0 ? 6 : jsDay - 1;
    const staffMap = new Map((roster?.staff || []).map((s) => [s.id, s.name]));
    const morningName = staffMap.get(roster?.assignments?.[`${dayIdx}-morning`] || "") || "Chưa gán";
    const eveningName = staffMap.get(roster?.assignments?.[`${dayIdx}-evening`] || "") || "Chưa gán";

    return {
      overdueCount,
      overdueVnd,
      urgentBatchCount,
      atRiskVnd,
      campaignName: campaign?.campaignName || "Chưa tạo chiến dịch đếm ngược",
      campaignDaysLeft,
      campaignPct,
      morningName,
      eveningName,
    };
  }, []);

  const pinnedTools = useMemo(() => {
    const map = new Map(ALL_QUICK_TOOLS.map((t) => [t.id, t]));
    return pinnedIds
      .map((id) => map.get(id))
      .filter((t): t is (typeof ALL_QUICK_TOOLS)[number] => Boolean(t))
      .slice(0, 8);
  }, [pinnedIds]);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === "vi"
              ? "Bảng Nhắc Việc Đầu Ngày Hợp Nhất"
              : "Unified Morning Action Radar"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === "vi"
              ? "Tự động gom cảnh báo công nợ, kho cận date, lịch trực Page & tiến độ chiến dịch Sale."
              : "Live operational signals pulled across receivables, expiry batches, shifts, and launches."}
          </p>
        </div>
      </div>

      {/* 4 Live Cross-Module Signal Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onDeepJump("network-crm", "b2b-receivables")}
          className="text-left p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Wallet className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
              Công nợ cần thu
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {radar.overdueCount > 0 ? formatVnd(radar.overdueVnd) : "0đ quá hạn"}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {radar.overdueCount > 0
              ? `${radar.overdueCount} phiếu quá hạn / sắp đến hạn`
              : "Chạm để mở sổ công nợ & VietQR"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onDeepJump("network-crm", "batch-expiry")}
          className="text-left p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Lô hàng cận date
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {radar.urgentBatchCount > 0 ? `${radar.urgentBatchCount} lô ≤30 ngày` : "Kho an toàn"}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {radar.urgentBatchCount > 0
              ? `Vốn cần xả: ${formatVnd(radar.atRiskVnd)}`
              : "Chạm để theo dõi FEFO & xả kho"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onDeepJump("scheduler", "campaign-hub")}
          className="text-left p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Rocket className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Đếm ngược Sale
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {radar.campaignDaysLeft !== null ? `Còn ${radar.campaignDaysLeft} ngày` : "Sẵn sàng lập"}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {radar.campaignDaysLeft !== null
              ? `${radar.campaignPct}% hoàn thành · ${radar.campaignName}`
              : "Bấm để hẹn giờ Mega-Sale"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onDeepJump("scheduler", "shift-kpi")}
          className="text-left p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CalendarClock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Ca trực hôm nay
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
            Sáng: {radar.morningName}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            Tối: {radar.eveningName} · Chạm xem KPI
          </p>
        </button>
      </div>

      {/* Pinned Favorite Tools Strip */}
      {pinnedTools.length > 0 && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
            <span>{lang === "vi" ? "Công cụ đã ghim (1 chạm mở ngay)" : "Pinned quick-launch tools"}</span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mobile-scroll-tabs">
            {pinnedTools.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => onDeepJump(tool.section, tool.subTab)}
                className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-700 dark:hover:text-blue-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {lang === "vi" ? tool.labelVi : tool.labelEn}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
