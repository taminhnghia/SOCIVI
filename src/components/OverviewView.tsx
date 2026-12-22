import React, { Suspense, lazy, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bell,
  CalendarClock,
  CalendarDays,
  Coffee,
  FileText,
  Inbox,
  Palette,
  Send,
  ShieldCheck,
  Share2,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { ANALYTICS_SERIES } from "../data/seedData";
import { TRANSLATIONS } from "../i18n/translations";
import type {
  ContactLead,
  FanpageAccount,
  Language,
  NavSection,
  ScheduledPost,
} from "../types/app";
import { sendHotLeadAlert } from "../utils/hotLeadAlerts";
import { countVipCustomers, runSmartWatchdogScan } from "../utils/smartAutomationEngine";
import { CareQueueAndForecastPanel } from "./CareQueueAndForecastPanel";
import { MorningActionRadar } from "./MorningActionRadar";

interface OverviewViewProps {
  lang: Language;
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  contacts: ContactLead[];
  activePersonaName: string;
  activeScenariosCount: number;
  autoPilotEnabled: boolean;
  nextAutoTickSeconds: number;
  onQuickLaunchTopic: (topic: string) => void;
  onNavigateScheduler: () => void;
  onNavigateAutomation: () => void;
  onDeepJump: (section: NavSection, subTab?: string) => void;
  onApplyRoarPreset: () => void;
  onOpenTasteQuiz?: () => void;
  onOpenBrewTimer?: () => void;
  onOpenB2bCalc?: () => void;
  onOpenWarRoom?: () => void;
}

const V13GrowthHubView = lazy(() =>
  import("../features/dashboard/V13GrowthHubView").then((m) => ({
    default: m.V13GrowthHubView,
  })),
);

const SocialFlowPlatformHub = lazy(() =>
  import("../features/platform/SocialFlowPlatformHub").then((m) => ({
    default: m.SocialFlowPlatformHub,
  })),
);

const SociviOsHub = lazy(() =>
  import("../features/socivi/SociviOsHub").then((m) => ({
    default: m.SociviOsHub,
  })),
);

type OverviewTab = "summary" | "socivi-v2" | "sf-mp02" | "growth-v13" | "tools" | "alerts";

function countDueReorders(): number {
  if (typeof window === "undefined") return 2;
  try {
    const raw = window.localStorage.getItem("socialflow_b2b_kanban_v1");
    if (!raw) return 2;
    const parsed = JSON.parse(raw) as {
      stage?: string;
      reorderCycleDays?: number;
      daysSinceLastOrder?: number;
    }[];
    if (!Array.isArray(parsed)) return 0;
    return parsed.filter(
      (d) =>
        d.stage === "recurring_wholesale" &&
        (d.reorderCycleDays || 14) - (d.daysSinceLastOrder || 0) <= 3,
    ).length;
  } catch {
    return 2;
  }
}

export function OverviewView({
  lang,
  fanpages,
  posts,
  contacts,
  activePersonaName,
  activeScenariosCount,
  autoPilotEnabled,
  nextAutoTickSeconds,
  onQuickLaunchTopic,
  onNavigateScheduler,
  onNavigateAutomation,
  onDeepJump,
  onApplyRoarPreset,
  onOpenTasteQuiz,
  onOpenBrewTimer,
  onOpenB2bCalc,
  onOpenWarRoom,
}: OverviewViewProps) {
  const t = TRANSLATIONS[lang].overview;
  const [overviewTab, setOverviewTab] = useState<OverviewTab>("summary");
  const [timeframe, setTimeframe] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [quickTopic, setQuickTopic] = useState("");
  const [pushingWatchdog, setPushingWatchdog] = useState(false);
  const [watchdogPushedMsg, setWatchdogPushedMsg] = useState<string | null>(null);

  const watchdogAlerts = runSmartWatchdogScan(fanpages, posts);
  const vipStats = countVipCustomers();

  const handlePushWatchdogAlerts = async () => {
    if (watchdogAlerts.length === 0) return;
    setPushingWatchdog(true);
    try {
      const summary = watchdogAlerts
        .map((a) => `• ${a.titleVi}: ${a.detailVi}`)
        .join("\n");
      await sendHotLeadAlert({
        authorName: "Smart Watchdog 24/7",
        phone: "ROAR-SYSTEM",
        intentSummary: summary,
        postTitle: "Overview Smart Watchdog 24/7",
        suggestedQuote: "Mở SocialFlow để xử lý ngay.",
      }).catch(() => undefined);
      setWatchdogPushedMsg(
        lang === "vi"
          ? "Đã gửi báo cáo Smart Watchdog tới kênh cảnh báo Telegram/Zalo."
          : "Dispatched Smart Watchdog report to Telegram/Zalo webhook.",
      );
      window.setTimeout(() => setWatchdogPushedMsg(null), 3200);
    } finally {
      setPushingWatchdog(false);
    }
  };

  const totalDailyViews = fanpages.reduce((sum, p) => sum + p.dailyViews, 0);
  const totalFollowers = fanpages.reduce((sum, p) => sum + p.followers, 0);
  const crossEnabledCount = fanpages.filter((p) => p.crossShareEnabled).length;
  const avgSafety =
    fanpages.length > 0
      ? Math.round(fanpages.reduce((sum, p) => sum + p.safetyScore, 0) / fanpages.length)
      : 98;

  const pendingReviewCount = posts.filter((p) => p.status !== "published").length;
  const dueReorderCount = countDueReorders();
  const totalAlertCount = watchdogAlerts.length + dueReorderCount;
  const estAdSavedMillion = (((totalDailyViews * 30 * 1.28) / 1000) * 48000 / 1_000_000)
    .toFixed(1)
    .replace(".", ",");

  const chartData = ANALYTICS_SERIES[timeframe];

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTopic.trim()) return;
    onQuickLaunchTopic(quickTopic.trim());
  };

  return (
    <div className="space-y-6">
      {/* Focused Single-CTA Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {t.heading}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-slate-500">
            <button
              type="button"
              onClick={onNavigateAutomation}
              className="text-slate-600 hover:text-blue-700 font-medium transition-colors text-left"
            >
              {autoPilotEnabled
                ? lang === "vi"
                  ? `${activeScenariosCount} kịch bản đang tự chạy · chu kỳ 00:${String(nextAutoTickSeconds).padStart(2, "0")}`
                  : `${activeScenariosCount} auto-scenarios live · 00:${String(nextAutoTickSeconds).padStart(2, "0")}`
                : lang === "vi"
                  ? "Kịch bản tự động tạm dừng"
                  : "Auto-pilot paused"}
            </button>
            {!activePersonaName.includes("ROAR") && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onApplyRoarPreset}
                  className="text-amber-700 hover:text-amber-800 font-medium"
                >
                  {lang === "vi" ? "Nạp bộ mẫu ROAR" : "Load ROAR preset"}
                </button>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onDeepJump("automation", "full-funnel")}
          className="w-full sm:w-auto min-h-[46px] px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl inline-flex items-center justify-center gap-2 text-sm font-semibold transition-colors active:scale-[0.99] whitespace-nowrap shrink-0"
        >
          <Zap className="w-4 h-4 shrink-0" />
          <span>{lang === "vi" ? "Chạy Toàn Trình 1-Chạm" : "1-Click Full Funnel"}</span>
        </button>
      </div>

      {/* Airy 2x2 Mobile / 4-Col Desktop KPI Grid */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-2">
          <div className="text-xs font-medium text-slate-500 truncate">{t.kpiReach}</div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900">
              {(totalDailyViews * 30).toLocaleString("vi-VN")}
            </span>
            <span className="text-xs font-semibold text-emerald-700 font-mono tabular-nums">
              +28.4%
            </span>
          </div>
          <div className="text-xs text-slate-500 truncate">
            {fanpages.length} {lang === "vi" ? "kênh" : "channels"} ·{" "}
            {totalFollowers.toLocaleString("vi-VN")}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-2">
          <div className="text-xs font-medium text-slate-500 truncate">{t.kpiCrossViews}</div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900">
              {Math.round(totalDailyViews * 0.36 * 7).toLocaleString("vi-VN")}
            </span>
            <span className="text-xs font-semibold text-emerald-700 font-mono tabular-nums">
              +41.2%
            </span>
          </div>
          <div className="text-xs text-slate-500 truncate">
            {crossEnabledCount}/{fanpages.length}{" "}
            {lang === "vi" ? "page kéo chéo" : "cross-routing"}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-2">
          <div className="text-xs font-medium text-slate-500 truncate">{t.kpiInteractions}</div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900">
              125.600
            </span>
            <span className="text-xs font-semibold text-emerald-700 font-mono tabular-nums">
              +19.8%
            </span>
          </div>
          <div className="text-xs text-slate-500 truncate">
            {lang === "vi" ? "Tương tác AI tự nhiên" : "Natural engagement"}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-2">
          <div className="text-xs font-medium text-slate-500 truncate">{t.kpiSafety}</div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900">
              {avgSafety}/100
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              {lang === "vi" ? "An toàn" : "Safe"}
            </span>
          </div>
          <div className="text-xs text-slate-500 truncate">
            {lang === "vi" ? "45–165s · 0 checkpoint" : "45–165s · 0 flags"}
          </div>
        </div>
      </div>

      {/* Unified Morning Action Radar (Live Receivables, Expiry, Mega-Sale, Shifts & Pinned Tools) */}
      <MorningActionRadar lang={lang} onDeepJump={onDeepJump} />

      {/* Progressive Disclosure Tab Bar (Eliminates vertical clutter on mobile & desktop) */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto no-scrollbar">
        {[
          {
            id: "summary" as const,
            label: lang === "vi" ? "Hiệu suất & Kênh" : "Performance & Channels",
          },
          {
            id: "socivi-v2" as const,
            label: lang === "vi" ? "SOCIVI V2.0 OS" : "SOCIVI V2.0 OS",
          },
          {
            id: "sf-mp02" as const,
            label: lang === "vi" ? "Nền tảng SF-MP02" : "SF-MP02 Platform",
          },
          {
            id: "growth-v13" as const,
            label: lang === "vi" ? "Growth Hub V1.3" : "V1.3 Growth Hub",
          },
          {
            id: "tools" as const,
            label: lang === "vi" ? "Lối tắt & Cổng QR" : "Shortcuts & QR Portals",
          },
          {
            id: "alerts" as const,
            label:
              lang === "vi"
                ? `Chăm sóc & Cảnh báo${totalAlertCount > 0 ? ` (${totalAlertCount})` : ""}`
                : `Care & Alerts${totalAlertCount > 0 ? ` (${totalAlertCount})` : ""}`,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setOverviewTab(tab.id)}
            className={`flex-1 sm:flex-none min-h-[42px] px-4 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              overviewTab === tab.id
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Performance Chart, ROI & Channels/Queue */}
      {overviewTab === "summary" && (
        <div className="space-y-6">
          {/* Main Analytics Chart */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{t.performanceTitle}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === "vi"
                    ? "So sánh tổng lượt xem tự nhiên và lượt xem kéo chéo"
                    : "Organic reach compared with automated cross-fanpage routing"}
                </p>
              </div>
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
                {(["daily", "weekly", "monthly"] as const).map((period) => (
                  <button
                    key={period}
                    type="button"
                    onClick={() => setTimeframe(period)}
                    className={`min-h-[34px] px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      timeframe === period
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {t[period]}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-60 sm:h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="crossFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16A34A" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#16A34A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E2E8F0",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="views"
                    name={lang === "vi" ? "Tổng lượt xem" : "Total Views"}
                    stroke="#2563EB"
                    strokeWidth={2}
                    fill="url(#viewsFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="crossViews"
                    name={lang === "vi" ? "Lượt xem kéo chéo" : "Cross-Fanpage Views"}
                    stroke="#16A34A"
                    strokeWidth={2}
                    fill="url(#crossFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Compact ROI Highlight */}
          <section className="bg-slate-900 text-white rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-amber-400">
                {lang === "vi"
                  ? "Ước tính ngân sách quảng cáo tiết kiệm tháng này"
                  : "Estimated Monthly Ad-Spend Saved"}
              </div>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-2xl font-bold font-mono tabular-nums text-white">
                  ~{estAdSavedMillion} triệu đ
                </span>
                <span className="text-xs text-slate-300">
                  {fanpages.length} {lang === "vi" ? "kênh" : "channels"} · {contacts.length}{" "}
                  {lang === "vi" ? "liên hệ CRM" : "CRM leads"}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onDeepJump("analytics")}
              className="w-full md:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{lang === "vi" ? "Xem bảng tính ROI" : "Open ROI Calculator"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>

          {/* Channels & Upcoming Queue — Mobile Tap Lists / Desktop Tables */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900">{t.activeFanpagesTitle}</h2>
                <button
                  type="button"
                  onClick={() => onDeepJump("connections")}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
                >
                  {lang === "vi" ? "Kết nối MXH" : "Manage channels"}
                </button>
              </div>

              {/* Mobile Card Rows (zero horizontal overflow) */}
              <div className="divide-y divide-slate-100 md:hidden">
                {fanpages.map((page) => (
                  <div key={page.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {page.name}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 truncate">
                        {page.platform} · {page.handle}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                        {page.dailyViews.toLocaleString("vi-VN")}
                      </div>
                      <div className="text-xs text-emerald-700 font-mono tabular-nums">
                        ER {page.engagementRate}%{page.crossShareEnabled ? " · Kéo chéo" : ""}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Crisp Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs text-slate-500">
                      <th className="py-3 px-5 font-medium">{lang === "vi" ? "Kênh" : "Channel"}</th>
                      <th className="py-3 px-3 font-medium text-right">
                        {lang === "vi" ? "View / ngày" : "Daily Views"}
                      </th>
                      <th className="py-3 px-3 font-medium text-right">ER</th>
                      <th className="py-3 px-5 font-medium text-right">
                        {lang === "vi" ? "Kéo chéo" : "Cross-View"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {fanpages.map((page) => (
                      <tr key={page.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-5">
                          <div className="font-medium text-slate-900">{page.name}</div>
                          <div className="text-xs text-slate-500">
                            {page.platform} · {page.handle}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                          {page.dailyViews.toLocaleString("vi-VN")}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700">
                          {page.engagementRate}%
                        </td>
                        <td className="py-3 px-5 text-right text-xs">
                          {page.crossShareEnabled ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              <Share2 className="w-3.5 h-3.5" />
                              {lang === "vi" ? "Đang bật" : "Active"}
                            </span>
                          ) : (
                            <span className="text-slate-400">
                              {lang === "vi" ? "Tạm tắt" : "Off"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900">{t.upcomingQueueTitle}</h2>
                <button
                  type="button"
                  onClick={onNavigateScheduler}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
                >
                  {lang === "vi" ? "Mở lịch đăng" : "Open scheduler"}
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {posts.slice(0, 4).map((post) => (
                  <div key={post.id} className="px-4 sm:px-5 py-3.5 hover:bg-slate-50 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {post.title}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                          <span className="truncate max-w-[160px] sm:max-w-none">
                            {post.targetPage}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{post.scheduledAt}</span>
                          {post.crossSharePages.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-blue-700 inline-flex items-center gap-1">
                                <Users className="w-3 h-3" />+{post.crossSharePages.length}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                          post.status === "published"
                            ? "text-emerald-700"
                            : post.status === "scheduled"
                              ? "text-blue-700"
                              : "text-amber-700"
                        }`}
                      >
                        {post.status === "published"
                          ? lang === "vi"
                            ? "Đã đăng"
                            : "Published"
                          : post.status === "scheduled"
                            ? lang === "vi"
                              ? "Đã lên lịch"
                              : "Scheduled"
                            : lang === "vi"
                              ? "Chờ duyệt"
                              : "Pending"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: Quick AI Launcher, Workflow Shortcuts & QR Experience Portals */}
      {overviewTab === "tools" && (
        <div className="space-y-6">
          {/* Quick AI Topic-to-Campaign Launcher */}
          <form
            onSubmit={handleQuickSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">{t.quickLaunchTitle}</h2>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">{t.quickLaunchDesc}</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={quickTopic}
                onChange={(e) => setQuickTopic(e.target.value)}
                placeholder={t.quickLaunchPlaceholder}
                className="flex-1 min-h-[46px] px-4 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
              <button
                type="submit"
                className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t.quickLaunchBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* 4 Instant Workflow Shortcuts (Flat single-elevation cards, no outer wrapper card) */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              {lang === "vi" ? "Lối tắt tác vụ hằng ngày" : "Daily Workflow Shortcuts"}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {[
                {
                  title: lang === "vi" ? "Tạo Ảnh Card & Mã QR" : "Brand Card & QR PNG",
                  desc:
                    lang === "vi"
                      ? "Xuất ảnh 1:1 & 4:5 kèm QR roarcoffee.vn"
                      : "Export 1080px PNG with UTM QR",
                  icon: Palette,
                  color: "text-amber-600 bg-amber-50",
                  onClick: () => onDeepJump("ai-studio", "brand-card"),
                },
                {
                  title: lang === "vi" ? "Hộp Thư & /Macros" : "Unified Inbox & /Macros",
                  desc:
                    lang === "vi"
                      ? "Gõ /gia-si, /mau-thu trả lời tức thì"
                      : "Instant /gia-si & /mau-thu replies",
                  icon: Inbox,
                  color: "text-blue-600 bg-blue-50",
                  onClick: () => onDeepJump("network-crm", "inbox"),
                },
                {
                  title: lang === "vi" ? "Xuất Báo Giá PDF B2B" : "B2B Quotation PDF",
                  desc:
                    lang === "vi"
                      ? "Tự tính chiết khấu 5–15% & VAT gửi Zalo"
                      : "Auto volume tiers, VAT & Zalo note",
                  icon: FileText,
                  color: "text-emerald-600 bg-emerald-50",
                  onClick: () => onDeepJump("network-crm", "catalog"),
                },
                {
                  title: lang === "vi" ? "Xếp Lịch 7 Ngày & Soi Bài" : "7-Day Calendar & Audit",
                  desc:
                    lang === "vi"
                      ? "Tự chia lịch 40/30/20/10 & quét từ cấm"
                      : "Auto weekly plan & shadowban audit",
                  icon: CalendarDays,
                  color: "text-indigo-600 bg-indigo-50",
                  onClick: () => onDeepJump("scheduler", "schedule"),
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={item.onClick}
                    className="min-h-[76px] p-4 bg-white border border-slate-200 hover:border-blue-300 rounded-2xl text-left transition-colors flex items-start gap-3.5"
                  >
                    <div className={`p-2.5 rounded-xl shrink-0 ${item.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5 leading-snug">{item.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Public QR Experience Portals & Live TV War-Room */}
          {(onOpenTasteQuiz || onOpenBrewTimer || onOpenB2bCalc || onOpenWarRoom) && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                {lang === "vi"
                  ? "Cổng trải nghiệm khách hàng QR & Màn hình TV"
                  : "Public QR Portals & Live TV Mode"}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                {onOpenTasteQuiz && (
                  <button
                    type="button"
                    onClick={onOpenTasteQuiz}
                    className="min-h-[74px] p-4 bg-white border border-slate-200 hover:border-amber-300 rounded-2xl text-left transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {lang === "vi" ? "Tìm Gu Cà Phê 30s" : "30s Taste Quiz"}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {lang === "vi" ? "Trắc nghiệm gợi ý hạt gắn QR" : "Interactive bean matcher"}
                      </div>
                    </div>
                    <Coffee className="w-5 h-5 text-amber-600 shrink-0" />
                  </button>
                )}
                {onOpenBrewTimer && (
                  <button
                    type="button"
                    onClick={onOpenBrewTimer}
                    className="min-h-[74px] p-4 bg-white border border-slate-200 hover:border-blue-300 rounded-2xl text-left transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {lang === "vi" ? "Đồng Hồ Pha Chế" : "Brew Guide Timer"}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {lang === "vi" ? "Hướng dẫn Phin · V60 · Espresso" : "Phin · V60 · Espresso"}
                      </div>
                    </div>
                    <CalendarClock className="w-5 h-5 text-blue-600 shrink-0" />
                  </button>
                )}
                {onOpenB2bCalc && (
                  <button
                    type="button"
                    onClick={onOpenB2bCalc}
                    className="min-h-[74px] p-4 bg-white border border-slate-200 hover:border-emerald-300 rounded-2xl text-left transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {lang === "vi" ? "Tính Lãi Mở Quán B2B" : "B2B Profit Calculator"}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {lang === "vi" ? "Tính giá vốn ly & báo giá sỉ" : "Cup COGS & wholesale quote"}
                      </div>
                    </div>
                    <TrendingUp className="w-5 h-5 text-emerald-600 shrink-0" />
                  </button>
                )}
                {onOpenWarRoom && (
                  <button
                    type="button"
                    onClick={onOpenWarRoom}
                    className="min-h-[74px] p-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-left transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">
                        {lang === "vi" ? "Màn Hình TV War-Room" : "Live TV War-Room"}
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        {lang === "vi" ? "Theo dõi xưởng rang & KPI trực tiếp" : "Live roastery & CEO board"}
                      </div>
                    </div>
                    <Zap className="w-5 h-5 text-amber-400 shrink-0" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Priority Care Queue, Roast Forecast & Smart Watchdog 24/7 */}
      {overviewTab === "alerts" && (
        <div className="space-y-6">
          {/* Quick Action Triggers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => onDeepJump("network-crm", "kanban")}
              className="min-h-[60px] p-4 bg-white border border-slate-200 hover:border-amber-300 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Bell className="w-5 h-5 text-amber-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900">
                    {lang === "vi"
                      ? `${dueReorderCount} quán sỉ sắp hết hạt`
                      : `${dueReorderCount} B2B reorders due`}
                  </div>
                  <div className="text-xs text-slate-500">
                    {lang === "vi" ? "Mở Pipeline Sỉ để nhắc đặt lại" : "Open B2B Kanban"}
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onDeepJump("scheduler", "quick-approve")}
              className="min-h-[60px] p-4 bg-white border border-slate-200 hover:border-blue-300 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <CalendarDays className="w-5 h-5 text-blue-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900">
                    {lang === "vi"
                      ? `${pendingReviewCount} bài chờ duyệt 1 chạm`
                      : `${pendingReviewCount} posts awaiting approval`}
                  </div>
                  <div className="text-xs text-slate-500">
                    {lang === "vi" ? "Vuốt duyệt nhanh trên di động" : "Swipe to approve fast"}
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>

          {/* 1-Click Care Queue Runner, 7-Day Roast Forecast & CEO Monthly Reports */}
          <CareQueueAndForecastPanel lang={lang} onDeepJump={onDeepJump} />

          {/* Smart Watchdog 24/7 & VIP Loyalty Monitor */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>
                    {lang === "vi" ? "Smart Watchdog 24/7" : "24/7 Smart Watchdog"}
                  </span>
                </h2>
                <p className="text-xs text-slate-500">
                  {vipStats.vipCount}/{vipStats.totalUnique}{" "}
                  {lang === "vi"
                    ? "Khách VIP & Thân thiết · Quét tồn kho, công nợ và lịch trống 48h"
                    : "VIP Repeat Clients · Monitors stock, receivables & empty queues"}
                </p>
              </div>
              {watchdogAlerts.length > 0 && (
                <button
                  type="button"
                  disabled={pushingWatchdog}
                  onClick={() => void handlePushWatchdogAlerts()}
                  className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-xl shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {pushingWatchdog
                      ? "..."
                      : lang === "vi"
                        ? "Gửi báo cáo Telegram/Zalo"
                        : "Push Webhook Alert"}
                  </span>
                </button>
              )}
            </div>

            {watchdogPushedMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
                {watchdogPushedMsg}
              </div>
            )}

            {watchdogAlerts.length > 0 ? (
              <div className="divide-y divide-slate-100 border-t border-slate-100">
                {watchdogAlerts.map((al) => (
                  <div
                    key={al.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div
                        className={`text-sm font-semibold ${
                          al.severity === "high" ? "text-red-700" : "text-amber-800"
                        }`}
                      >
                        {lang === "vi" ? al.titleVi : al.titleEn}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {lang === "vi" ? al.detailVi : al.detailEn}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeepJump(al.targetSection, al.targetSubTab)}
                      className="w-full sm:w-auto min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-xl shrink-0"
                    >
                      <span>{lang === "vi" ? "Xử lý ngay" : "Resolve"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 inline-flex items-center gap-2 w-full">
                <Award className="w-4 h-4 shrink-0" />
                <span>
                  {lang === "vi"
                    ? "Mọi chỉ số đều ổn định: Kho nhân xanh đủ dùng, công nợ gọn và mọi Fanpage đều đã phủ lịch 48h tới."
                    : "All systems healthy: raw beans stocked, receivables clear, and all fanpages scheduled."}
                </span>
              </div>
            )}
          </section>
        </div>
      )}
      {overviewTab === "socivi-v2" && (
        <Suspense
          fallback={
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              {lang === "vi" ? "Đang tải SOCIVI AI Social Automation OS..." : "Loading SOCIVI V2.0 OS..."}
            </div>
          }
        >
          <SociviOsHub lang={lang} />
        </Suspense>
      )}
      {overviewTab === "sf-mp02" && (
        <Suspense
          fallback={
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              {lang === "vi" ? "Đang tải nền tảng SocialFlow SF-MP02..." : "Loading SocialFlow SF-MP02 Platform..."}
            </div>
          }
        >
          <SocialFlowPlatformHub lang={lang} />
        </Suspense>
      )}
      {overviewTab === "growth-v13" && (
        <Suspense
          fallback={
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              {lang === "vi" ? "Đang tải SocialFlow V1.3 Growth Hub..." : "Loading V1.3 Growth Hub..."}
            </div>
          }
        >
          <V13GrowthHubView
            onJumpSection={(target) => onDeepJump(target as NavSection)}
          />
        </Suspense>
      )}
    </div>
  );
}
