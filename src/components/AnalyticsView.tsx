import React, { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { FileSpreadsheet, FileText, Loader2, TrendingUp } from "lucide-react";
import { ANALYTICS_SERIES, PLATFORM_BREAKDOWN } from "../data/seedData";
import { TRANSLATIONS } from "../i18n/translations";
import type {
  AiStrategyResult,
  ContactLead,
  FanpageAccount,
  Language,
  ScheduledPost,
} from "../types/app";
import { aiPost } from "../utils/aiClient";
import {
  exportPerformanceExcel,
  exportPerformancePdf,
  exportPerformanceWord,
} from "../utils/exportReports";
import { ChannelHealthPanel } from "./ChannelHealthPanel";
import { GoogleSheetsSyncModal } from "./GoogleSheetsSyncModal";
import { MiniPnlLedgerTab } from "./MiniPnlLedgerTab";
import { RoasBreakEvenCalculator } from "./RoasBreakEvenCalculator";
import { RoiProfitSection } from "./RoiProfitSection";
import { UtmCampaignTrackerSection } from "./UtmCampaignTrackerSection";

interface AnalyticsViewProps {
  lang: Language;
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  contacts: ContactLead[];
}

export function AnalyticsView({ lang, fanpages, posts, contacts }: AnalyticsViewProps) {
  const t = TRANSLATIONS[lang].analytics;
  const actions = TRANSLATIONS[lang].actions;
  const [timeframe, setTimeframe] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [strategy, setStrategy] = useState<AiStrategyResult | null>(null);
  const [sheetsModalOpen, setSheetsModalOpen] = useState(false);

  const series = ANALYTICS_SERIES[timeframe];

  const handleRunStrategy = async () => {
    setLoadingAi(true);
    setAiError(null);
    try {
      const response = await aiPost("/api/ai/strategy", {
        timeframe,
        language: lang,
        metricsSummary: {
          fanpagesCount: fanpages.length,
          totalFollowers: fanpages.reduce((s, p) => s + p.followers, 0),
          dailyViews: fanpages.reduce((s, p) => s + p.dailyViews, 0),
          scheduledPostsCount: posts.length,
          crmContactsCount: contacts.length,
          platformBreakdown: PLATFORM_BREAKDOWN,
          series,
        },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Không thể phân tích chiến lược AI.");
      setStrategy(data as AiStrategyResult);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Lỗi kết nối máy chủ phân tích AI.");
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t.heading}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            {(["daily", "weekly", "monthly"] as const).map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => setTimeframe(period)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  timeframe === period
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {period === "daily"
                  ? lang === "vi"
                    ? "Ngày"
                    : "Daily"
                  : period === "weekly"
                    ? lang === "vi"
                      ? "Tuần"
                      : "Weekly"
                    : lang === "vi"
                      ? "Tháng"
                      : "Monthly"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              exportPerformanceWord({
                timeframe,
                fanpages,
                posts,
                contacts,
                aiSummary: strategy
                  ? `${strategy.executiveInsight} ${strategy.crossSharePlan}`
                  : undefined,
              })
            }
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5 text-blue-600" />
            <span>{lang === "vi" ? "Xuất Word (.doc)" : "Export Word"}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              exportPerformancePdf({
                timeframe,
                fanpages,
                posts,
                contactsCount: contacts.length,
                aiSummary: strategy
                  ? `${strategy.executiveInsight} ${strategy.crossSharePlan}`
                  : undefined,
              })
            }
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5 text-red-600" />
            <span>{actions.exportPdf}</span>
          </button>

          <button
            type="button"
            onClick={() => exportPerformanceExcel({ fanpages, posts, contacts })}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>{actions.exportExcel}</span>
          </button>

          <button
            type="button"
            onClick={() => setSheetsModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>{lang === "vi" ? "Đồng bộ Google Sheets" : "Sync Google Sheets"}</span>
          </button>
        </div>
      </div>

      {sheetsModalOpen && (
        <GoogleSheetsSyncModal
          lang={lang}
          mode="analytics"
          fanpages={fanpages}
          posts={posts}
          contacts={contacts}
          onClose={() => setSheetsModalOpen(false)}
        />
      )}

      {/* Interactive ROI & Ad-Spend Saved Financial Calculator */}
      <RoiProfitSection lang={lang} fanpages={fanpages} contacts={contacts} />

      <MiniPnlLedgerTab lang={lang} />

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">{t.platformBreakdown}</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={PLATFORM_BREAKDOWN} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="platform"
                  tick={{ fontSize: 12, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E2E8F0",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="views"
                  name={lang === "vi" ? "Lượt xem" : "Views"}
                  fill="#2563EB"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">{t.hourlyBehavior}</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E2E8F0",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="interactions"
                  name={lang === "vi" ? "Tương tác tự nhiên" : "Organic Interactions"}
                  stroke="#16A34A"
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="conversions"
                  name={lang === "vi" ? "Chuyển đổi Follow / Inbox" : "Follow / DM Conversions"}
                  stroke="#D97706"
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* AI Behavior & Sustainable Growth Strategist */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t.aiAdvisorTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === "vi"
                ? "Phân tích sâu dữ liệu hành vi người xem hiện tại để gợi ý chiến lược kéo view chéo và tăng tỷ lệ chuyển đổi."
                : "Analyze real audience behavior metrics to generate sustainable cross-fanpage growth recommendations."}
            </p>
          </div>
          <button
            type="button"
            disabled={loadingAi}
            onClick={handleRunStrategy}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 self-start"
          >
            {loadingAi ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <TrendingUp className="w-4 h-4" />
            )}
            <span>{t.runAdvisorBtn}</span>
          </button>
        </div>

        {aiError && (
          <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
            {aiError}
          </div>
        )}

        {strategy ? (
          <div className="space-y-5 pt-2 border-t border-slate-100">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-1.5">
                  {lang === "vi" ? "Nhận định tổng quan" : "Executive Insight"}
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {strategy.executiveInsight}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-1.5">
                  {lang === "vi" ? "Quy luật hành vi khán giả" : "Audience Behavior Pattern"}
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {strategy.behaviorPattern}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {strategy.recommendations.map((rec, i) => (
                <div key={i} className="p-4 border border-slate-200 rounded-lg space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-slate-900">
                      0{i + 1}. {rec.title}
                    </h4>
                    <span className="text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
                      {rec.impact}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{rec.actionStep}</p>
                </div>
              ))}
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="text-xs font-semibold text-slate-900 mb-1">
                {lang === "vi"
                  ? "Lộ trình phân bổ khung giờ kéo view chéo"
                  : "Recommended Cross-View Routing Schedule"}
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{strategy.crossSharePlan}</p>
            </div>
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-slate-500 border-t border-slate-100">
            {lang === "vi"
              ? "Bấm 'Phân tích chiến lược bằng AI' để nhận đề xuất tối ưu dựa trên số liệu thực tế của hệ thống."
              : "Click 'Generate AI Growth Strategy' for tailored optimization guidance."}
          </div>
        )}
      </div>

      {/* Internal Channel Health & Smart 7-Day Cadence Advisor (Item 8) */}
      <ChannelHealthPanel lang={lang} fanpages={fanpages} posts={posts} contacts={contacts} />

      {/* UTM Campaign Link Attribution & Conversion Report */}
      <UtmCampaignTrackerSection lang={lang} />

      {/* ROAS & Break-Even Ads Calculator */}
      <RoasBreakEvenCalculator lang={lang} />
    </div>
  );
}
