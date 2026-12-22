import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Calculator, DollarSign, FileSpreadsheet, FileText, TrendingUp } from "lucide-react";
import type { ContactLead, FanpageAccount, Language } from "../types/app";
import { exportRoiReport } from "../utils/exportReports";

interface RoiProfitSectionProps {
  lang: Language;
  fanpages: FanpageAccount[];
  contacts: ContactLead[];
}

function formatMillionVnd(amount: number): string {
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(".", ",")} tr đ`;
  }
  return `${Math.round(amount).toLocaleString("vi-VN")} đ`;
}

export function RoiProfitSection({ lang, fanpages, contacts }: RoiProfitSectionProps) {
  // Interactive business assumptions (defaults calibrated for ROAR COFFEE® B2C + B2B HORECA)
  const [cpmVnd, setCpmVnd] = useState<number>(48000); // 48k VND per 1,000 paid ad impressions
  const [avgOrderVnd, setAvgOrderVnd] = useState<number>(2500000); // Avg blended order (retail + wholesale/gift)
  const [closeRatePct, setCloseRatePct] = useState<number>(28); // % of CRM nurturing/hot leads closed monthly

  const metrics = useMemo(() => {
    const monthlyOrganicViews = fanpages.reduce((sum, p) => sum + p.dailyViews * 30, 0);
    const monthlyCrossViews = fanpages
      .filter((p) => p.crossShareEnabled)
      .reduce((sum, p) => sum + Math.round(p.dailyViews * 0.36 * 30), 0);

    const adCostSavedVnd = Math.round(((monthlyOrganicViews + monthlyCrossViews) / 1000) * cpmVnd);

    const qualifiedLeads = Math.max(
      contacts.length,
      contacts.filter((c) => c.friendStatus === "nurturing" || c.friendStatus === "connected").length +
        Math.round(fanpages.length * 4),
    );
    const estOrdersPerMonth = Math.max(1, Math.round((qualifiedLeads * closeRatePct) / 100));
    const estCrmRevenueVnd = estOrdersPerMonth * avgOrderVnd;
    const totalMonthlyValueVnd = adCostSavedVnd + estCrmRevenueVnd;

    const perPageBreakdown = fanpages.map((page) => {
      const pageMonthlyViews =
        page.dailyViews * 30 + (page.crossShareEnabled ? Math.round(page.dailyViews * 0.36 * 30) : 0);
      const pageAdSaved = Math.round((pageMonthlyViews / 1000) * cpmVnd);
      const shareRatio = monthlyOrganicViews > 0 ? (page.dailyViews * 30) / monthlyOrganicViews : 0;
      const pageEstRevenue = Math.round(estCrmRevenueVnd * shareRatio);
      return {
        name: page.name.length > 20 ? `${page.name.slice(0, 19)}…` : page.name,
        fullName: page.name,
        adSavedTr: Number((pageAdSaved / 1_000_000).toFixed(2)),
        revenueTr: Number((pageEstRevenue / 1_000_000).toFixed(2)),
      };
    });

    return {
      monthlyOrganicViews,
      adCostSavedVnd,
      estOrdersPerMonth,
      estCrmRevenueVnd,
      totalMonthlyValueVnd,
      perPageBreakdown,
    };
  }, [fanpages, contacts, cpmVnd, avgOrderVnd, closeRatePct]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 inline-flex items-center gap-2">
            <Calculator className="w-4 h-4 text-emerald-600" />
            <span>
              {lang === "vi"
                ? "Ước Tính Doanh Thu Khách Nóng & Tiền Quảng Cáo Tiết Kiệm (ROI Thực Tế)"
                : "Estimated Hot-Lead Revenue & Ad-Spend Saved (Live ROI)"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === "vi"
              ? "Tự quy đổi lượt xem tự nhiên + kéo chéo đa Fanpage ra chi phí quảng cáo tiết kiệm được và doanh thu dự kiến từ phễu CRM."
              : "Translates organic cross-fanpage reach into ad cost saved and projected CRM revenue."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {(
            [
              { fmt: "word", label: "Word", cls: "text-blue-800 bg-blue-50 hover:bg-blue-100 border-blue-200", iconCls: "text-blue-600", Icon: FileText },
              { fmt: "excel", label: "Excel", cls: "text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border-emerald-200", iconCls: "text-emerald-600", Icon: FileSpreadsheet },
              { fmt: "pdf", label: "PDF", cls: "text-slate-700 bg-white hover:bg-slate-50 border-slate-200", iconCls: "text-red-600", Icon: FileText },
            ] as const
          ).map(({ fmt, label, cls, iconCls, Icon }) => (
            <button
              key={fmt}
              type="button"
              onClick={() =>
                exportRoiReport(fmt, {
                  cpmVnd,
                  avgOrderVnd,
                  closeRatePct,
                  monthlyOrganicViews: metrics.monthlyOrganicViews,
                  adCostSavedVnd: metrics.adCostSavedVnd,
                  estOrdersPerMonth: metrics.estOrdersPerMonth,
                  estCrmRevenueVnd: metrics.estCrmRevenueVnd,
                  totalMonthlyValueVnd: metrics.totalMonthlyValueVnd,
                  perPageBreakdown: metrics.perPageBreakdown,
                })
              }
              className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-lg whitespace-nowrap transition-colors ${cls}`}
            >
              <Icon className={`w-3.5 h-3.5 ${iconCls}`} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Adjustable Business Parameters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            {lang === "vi" ? "Giá CPM quảng cáo FB (đ / 1.000 view)" : "FB Ad CPM (VND / 1k views)"}
          </label>
          <input
            type="number"
            min={10000}
            step={5000}
            value={cpmVnd}
            onChange={(e) => setCpmVnd(Math.max(10000, Number(e.target.value) || 0))}
            className="w-full min-h-[38px] px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            {lang === "vi" ? "Giá trị đơn TB lẻ + sỉ (VND)" : "Avg Blended Order Value (VND)"}
          </label>
          <input
            type="number"
            min={100000}
            step={100000}
            value={avgOrderVnd}
            onChange={(e) => setAvgOrderVnd(Math.max(100000, Number(e.target.value) || 0))}
            className="w-full min-h-[38px] px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            {lang === "vi" ? `Tỷ lệ chốt phễu CRM (${closeRatePct}%)` : `CRM Close Rate (${closeRatePct}%)`}
          </label>
          <input
            type="range"
            min={5}
            max={70}
            value={closeRatePct}
            onChange={(e) => setCloseRatePct(Number(e.target.value))}
            className="w-full mt-2 accent-emerald-600"
          />
        </div>
      </div>

      {/* 3 Monetary Impact KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50">
          <div className="text-xs font-medium text-emerald-800">
            {lang === "vi" ? "Tiền quảng cáo tiết kiệm / tháng" : "Monthly Ad Cost Saved"}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-900">
            {formatMillionVnd(metrics.adCostSavedVnd)}
          </div>
          <div className="mt-1 text-[11px] text-emerald-700">
            {lang === "vi"
              ? `Quy đổi từ ${(metrics.monthlyOrganicViews / 1000).toFixed(0)}k+ view tự nhiên`
              : `From ${(metrics.monthlyOrganicViews / 1000).toFixed(0)}k+ organic reach`}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50">
          <div className="text-xs font-medium text-blue-800">
            {lang === "vi" ? "Doanh thu dự kiến từ phễu CRM" : "Projected CRM Revenue"}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-900">
            {formatMillionVnd(metrics.estCrmRevenueVnd)}
          </div>
          <div className="mt-1 text-[11px] text-blue-700">
            {lang === "vi"
              ? `~${metrics.estOrdersPerMonth} đơn chốt/tháng từ ${contacts.length} tệp CRM`
              : `~${metrics.estOrdersPerMonth} orders/mo across ${contacts.length} CRM leads`}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-900 bg-slate-900 text-white">
          <div className="text-xs font-medium text-slate-300 inline-flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
            <span>{lang === "vi" ? "Tổng giá trị tạo ra / tháng" : "Total Monthly ROI Value"}</span>
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-400">
            {formatMillionVnd(metrics.totalMonthlyValueVnd)}
          </div>
          <div className="mt-1 text-[11px] text-slate-300 inline-flex items-center gap-1">
            <DollarSign className="w-3 h-3" />
            <span>
              {lang === "vi" ? "Chi phí AI nội bộ: 0đ/tháng" : "Local AI engine cost: $0/mo"}
            </span>
          </div>
        </div>
      </div>

      {/* Channel-by-Channel BarChart */}
      {metrics.perPageBreakdown.length > 0 && (
        <div className="h-64 w-full pt-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={metrics.perPageBreakdown}
              margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}tr`}
              />
              <Tooltip
                formatter={(value: unknown) => [`${value} triệu đ`, ""]}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "#E2E8F0",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar
                dataKey="adSavedTr"
                name={lang === "vi" ? "Tiết kiệm Ads (triệu đ)" : "Ad Cost Saved (M VND)"}
                fill="#10B981"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="revenueTr"
                name={lang === "vi" ? "Doanh thu ước tính (triệu đ)" : "Est. Revenue (M VND)"}
                fill="#2563EB"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
