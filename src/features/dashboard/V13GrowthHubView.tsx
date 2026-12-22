/**
 * SocialFlow V1.3 — Social Commerce & AI Growth Hub (Lazy-loaded, Mobile-First).
 * Consolidates interactive tools for:
 * 1. AI Daily Business Briefing
 * 2. Social Connect Hub (6 official providers + capability matrix)
 * 3. Omnichannel Composer (validation + AI adaptation across 6 platforms)
 * 4. AI Sales Assistant & Business Knowledge Base
 * 5. Revenue Attribution (PII-free UTM, ROAS/ROI) & Optional Coffee Business Suite
 */
import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  BookOpen,
  CheckCircle2,
  Coffee,
  Link2,
  Send,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  adaptContentForPlatform,
  validatePostForPlatform,
} from "../publisher/publisherEngine";
import {
  buildSafeTrackingLink,
  calculateRevenueAttribution,
  formatMetricOrNA,
} from "../attribution/revenueEngine";
import {
  calculateB2BCafeProfit,
  forecastRepurchaseCycle,
} from "../coffee/coffeeSuiteEngine";
import type { SocialProviderId } from "../../../server/integrations/social/types";

type HubTab = "briefing" | "social" | "composer" | "sales-kb" | "revenue-coffee";

interface ProviderCatalogItem {
  id: SocialProviderId;
  displayName: string;
  officialApi: string;
  configured: boolean;
  effectiveStatus: string;
  capabilities: Record<string, string>;
  constraints: { maxTextLength: number; notesVi: string };
}

interface BriefingPayload {
  headlineVi: string;
  engineUsed: string;
  summaryItems: Array<{ label: string; value: string; source: string }>;
  topThreePriorities: Array<{
    priority: string;
    title: string;
    reason: string;
    sourceMetric: string;
    targetModule: string;
  }>;
}

const PROVIDER_LABELS: Record<SocialProviderId, string> = {
  facebook_pages: "Facebook Pages",
  instagram_professional: "Instagram",
  zalo_oa: "Zalo OA",
  tiktok: "TikTok",
  youtube: "YouTube",
  linkedin_org: "LinkedIn Org",
};

const STATUS_STYLE: Record<string, string> = {
  connected: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  disconnected: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  configuration_required: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  pending_review: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
  expired: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  rate_limited: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
};

export function V13GrowthHubView({
  workspaceId = "default",
  onJumpSection,
}: {
  workspaceId?: string;
  onJumpSection?: (target: string) => void;
}) {
  const [tab, setTab] = useState<HubTab>("briefing");
  const [providers, setProviders] = useState<ProviderCatalogItem[]>([]);
  const [briefing, setBriefing] = useState<BriefingPayload | null>(null);
  const [loading, setLoading] = useState(false);

  // Composer state
  const [baseText, setBaseText] = useState(
    "Ra mắt dòng cà phê rang mộc mới dành cho quán & văn phòng, rang mới mỗi tuần.",
  );
  const [productName, setProductName] = useState("Arabica Đà Lạt Honey");
  const [priceVnd, setPriceVnd] = useState(290000);
  const [mediaType, setMediaType] = useState<"text" | "image" | "video" | "short_video">("text");
  const [mediaUrl, setMediaUrl] = useState("");
  const [selectedProviders, setSelectedProviders] = useState<SocialProviderId[]>([
    "facebook_pages",
    "instagram_professional",
    "zalo_oa",
  ]);

  // AI Sales & KB state
  const [aiMode, setAiMode] = useState<"OFF" | "ASSIST" | "AUTO_FAQ">("ASSIST");
  const [kbTitle, setKbTitle] = useState("Chính sách giao hàng nội thành");
  const [kbContent, setKbContent] = useState(
    "Đơn hàng trên 500.000đ được miễn phí giao nội thành TP.HCM trong 24h.",
  );
  const [kbStatusMsg, setKbStatusMsg] = useState<string | null>(null);
  const [customerMsg, setCustomerMsg] = useState("Cho mình hỏi phí giao hàng và giá Arabica nhé?");
  const [aiResult, setAiResult] = useState<{
    intentLabelVi: string;
    requiresHumanHandoff: boolean;
    handoffReason?: string;
    suggestedReply: string | null;
    sources: Array<{ title: string; sourceType: string; excerpt: string }>;
  } | null>(null);

  // Revenue & Coffee state
  const [utmBaseUrl, setUtmBaseUrl] = useState("https://socialflow.vn/san-pham?phone=0900000000");
  const [adSpendVnd, setAdSpendVnd] = useState(2000000);
  const [coffeeEnabled, setCoffeeEnabled] = useState(true);
  const [coffeeKgPrice, setCoffeeKgPrice] = useState(220000);
  const [dosageG, setDosageG] = useState(18);
  const [sellPrice, setSellPrice] = useState(32000);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetch("/api/v13/social/providers", { headers: { "x-workspace-id": workspaceId } }).then((r) => r.json()),
      fetch("/api/v13/briefing/daily", { headers: { "x-workspace-id": workspaceId } }).then((r) => r.json()),
      fetch("/api/v13/ai-sales/mode", { headers: { "x-workspace-id": workspaceId } }).then((r) => r.json()),
    ])
      .then(([provData, briefData, modeData]) => {
        if (!active) return;
        if (Array.isArray(provData?.providers)) setProviders(provData.providers);
        if (briefData?.headlineVi) setBriefing(briefData);
        if (modeData?.mode) setAiMode(modeData.mode);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  const composerOutputs = useMemo(
    () =>
      selectedProviders.map((provider) => ({
        provider,
        issues: validatePostForPlatform({
          provider,
          content: baseText,
          mediaType,
          mediaUrl,
        }),
        adapted: adaptContentForPlatform({
          provider,
          baseContent: baseText,
          productName,
          priceVnd,
          hashtags: ["SocialFlow", "CaPheRangMoc"],
        }),
      })),
    [selectedProviders, baseText, mediaType, mediaUrl, productName, priceVnd],
  );

  const safeUtmUrl = useMemo(() => {
    try {
      return buildSafeTrackingLink({
        baseUrl: utmBaseUrl,
        utmSource: "facebook",
        utmMedium: "social",
        utmCampaign: "v13-launch",
        campaignId: "cmp-01",
      });
    } catch {
      return "URL không hợp lệ";
    }
  }, [utmBaseUrl]);

  const revDemo = useMemo(
    () =>
      calculateRevenueAttribution({
        model: "last_touch",
        adSpendVnd,
        sessionsOrLeadsCount: 120,
        totalInvestmentVnd: adSpendVnd,
        transactions: [
          {
            txId: "tx-1",
            orderId: "ord-1",
            orderTotalVnd: 1200000,
            paidAmountVnd: 1200000,
            refundAmountVnd: 0,
            costOfGoodsVnd: 600000,
            lastTouchCampaignId: "cmp-01",
          },
          {
            txId: "tx-2",
            orderId: "ord-2",
            orderTotalVnd: 850000,
            paidAmountVnd: 850000,
            refundAmountVnd: 50000,
            costOfGoodsVnd: 400000,
            lastTouchCampaignId: "cmp-01",
          },
        ],
      }),
    [adSpendVnd],
  );

  const coffeeProfit = useMemo(
    () =>
      calculateB2BCafeProfit({
        coffeePricePerKgVnd: coffeeKgPrice,
        dosageGramsPerCup: dosageG,
        wastagePct: 5,
        milkCostPerCupVnd: 4500,
        iceCostPerCupVnd: 800,
        extraIngredientsPerCupVnd: 1000,
        packagingCostPerCupVnd: 2200,
        sellingPricePerCupVnd: sellPrice,
        monthlyFixedCostVnd: 25000000,
        expectedCupsPerDay: 80,
      }),
    [coffeeKgPrice, dosageG, sellPrice],
  );

  const repurchase = useMemo(
    () =>
      forecastRepurchaseCycle({
        purchasedWeightKg: 1,
        estimatedDailyGrams: 25,
        purchaseDateIso: new Date().toISOString(),
        marketingConsent: true,
      }),
    [],
  );

  const handleSaveAndApproveKb = async () => {
    setKbStatusMsg("Đang lưu...");
    const id = "shipping-policy-hcm";
    await fetch("/api/v13/kb", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({
        id,
        title: kbTitle,
        category: "shipping",
        content: kbContent,
        status: "draft",
      }),
    });
    const res = await fetch(`/api/v13/kb/${id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({ approvedBy: "workspace-owner" }),
    });
    setKbStatusMsg(res.ok ? "Đã phê duyệt tài liệu KB (approved)." : "Không thể phê duyệt tài liệu.");
  };

  const handleChangeAiMode = async (next: "OFF" | "ASSIST" | "AUTO_FAQ") => {
    setAiMode(next);
    await fetch("/api/v13/ai-sales/mode", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({ mode: next }),
    });
  };

  const handleAnalyzeMessage = async () => {
    const res = await fetch("/api/v13/ai-sales/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({ messageText: customerMsg }),
    });
    const data = await res.json();
    if (data?.suggestion) setAiResult(data.suggestion);
  };

  const tabs: Array<{ id: HubTab; label: string; icon: React.ReactNode }> = [
    { id: "briefing", label: "AI Briefing", icon: <Sparkles className="w-4 h-4" /> },
    { id: "social", label: "Social Hub", icon: <Link2 className="w-4 h-4" /> },
    { id: "composer", label: "Composer", icon: <Send className="w-4 h-4" /> },
    { id: "sales-kb", label: "AI Sales & KB", icon: <Bot className="w-4 h-4" /> },
    { id: "revenue-coffee", label: "Revenue & Coffee", icon: <TrendingUp className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-indigo-200/60 dark:border-indigo-500/30 bg-gradient-to-r from-indigo-600/10 via-sky-500/5 to-emerald-500/10 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              V1.3.0-rc.1 · Social Commerce & AI Growth Engine
            </span>
            <h2 className="mt-1.5 text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Trung tâm Tăng trưởng Đa kênh SocialFlow V1.3
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Workspace: <span className="font-mono font-medium">{workspaceId}</span> · Tách biệt rõ dữ liệu thật, cấu hình API và chế độ hỗ trợ nhân viên.
            </p>
          </div>
          {loading && <span className="text-xs text-slate-500">Đang đồng bộ...</span>}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium transition ${
                tab === item.id
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700"
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "briefing" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {briefing?.headlineVi || "Chưa có dữ liệu briefing"}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Nguồn tổng hợp: <span className="font-mono">{briefing?.engineUsed || "local_rules"}</span> (không tự tạo số liệu tài chính).
            </p>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(briefing?.summaryItems ?? []).map((item) => (
                <div key={item.label} className="rounded-xl border border-slate-200/70 dark:border-slate-700 p-3">
                  <div className="text-[11px] text-slate-500">{item.label}</div>
                  <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{item.value}</div>
                  <div className="mt-0.5 text-[10px] font-mono text-slate-400">{item.source}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {(briefing?.topThreePriorities ?? []).map((p, idx) => (
              <div key={idx} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase text-indigo-600 dark:text-indigo-400">
                    Ưu tiên {idx + 1} · {p.priority}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">{p.sourceMetric}</span>
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{p.title}</div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{p.reason}</p>
                {onJumpSection && (
                  <button
                    type="button"
                    onClick={() =>
                      onJumpSection(
                        p.targetModule === "scheduler"
                          ? "scheduler"
                          : p.targetModule === "analytics"
                            ? "analytics"
                            : "network-crm",
                      )
                    }
                    className="mt-3 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Mở module {p.targetModule} →
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "social" && (
        <div className="grid gap-3 md:grid-cols-2">
          {providers.map((p) => (
            <div key={p.id} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{p.displayName}</div>
                  <div className="text-xs text-slate-500">{p.officialApi}</div>
                </div>
                <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[p.effectiveStatus] || STATUS_STYLE.disconnected}`}>
                  {p.effectiveStatus}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{p.constraints.notesVi}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {Object.entries(p.capabilities).map(([cap, status]) => (
                  <span
                    key={cap}
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono ${
                      status === "supported"
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : status === "pending_review"
                          ? "bg-blue-500/10 text-blue-700 dark:text-blue-300"
                          : "bg-slate-500/10 text-slate-500 line-through"
                    }`}
                  >
                    {cap}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "composer" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Tên sản phẩm"
                className="rounded-xl border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={priceVnd}
                onChange={(e) => setPriceVnd(Number(e.target.value))}
                placeholder="Giá niêm yết VNĐ"
                className="rounded-xl border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-2 text-sm"
              />
              <select
                value={mediaType}
                onChange={(e) => setMediaType(e.target.value as typeof mediaType)}
                className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              >
                <option value="text">Chỉ văn bản</option>
                <option value="image">Hình ảnh</option>
                <option value="video">Video</option>
                <option value="short_video">Video ngắn (Reels/Shorts/TikTok)</option>
              </select>
            </div>
            <input
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="URL media HTTPS công khai (bắt buộc cho Instagram/TikTok/YouTube)"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-2 text-sm"
            />
            <textarea
              value={baseText}
              onChange={(e) => setBaseText(e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap gap-2">
              {(Object.keys(PROVIDER_LABELS) as SocialProviderId[]).map((pid) => {
                const active = selectedProviders.includes(pid);
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() =>
                      setSelectedProviders((prev) =>
                        prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid],
                      )
                    }
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium border ${
                      active
                        ? "border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                        : "border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {PROVIDER_LABELS[pid]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {composerOutputs.map(({ provider, issues, adapted }) => (
              <div key={provider} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">{PROVIDER_LABELS[provider]}</span>
                  {issues.length === 0 ? (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-600">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Hợp lệ
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-amber-600">
                      <AlertTriangle className="w-3.5 h-3.5" /> {issues.length} cảnh báo/lỗi
                    </span>
                  )}
                </div>
                {issues.map((issue, idx) => (
                  <div key={idx} className="mt-1.5 rounded-lg bg-amber-500/10 px-2.5 py-1 text-xs text-amber-700 dark:text-amber-300">
                    {issue.messageVi}
                  </div>
                ))}
                <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3 text-xs text-slate-700 dark:text-slate-200 font-sans">
                  {adapted.adaptedText}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "sales-kb" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
              <BookOpen className="w-4 h-4 text-indigo-500" /> Kho kiến thức đã phê duyệt
            </div>
            <input
              value={kbTitle}
              onChange={(e) => setKbTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-2 text-sm"
            />
            <textarea
              value={kbContent}
              onChange={(e) => setKbContent(e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => void handleSaveAndApproveKb()}
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Lưu & Phê duyệt tài liệu KB
            </button>
            {kbStatusMsg && <div className="text-xs text-emerald-600">{kbStatusMsg}</div>}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-sm text-slate-900 dark:text-white">SocialFlow AI Sales Assistant</span>
              <div className="flex gap-1">
                {(["OFF", "ASSIST", "AUTO_FAQ"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => void handleChangeAiMode(m)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-mono border ${
                      aiMode === m ? "bg-indigo-600 text-white border-indigo-600" : "border-slate-300 dark:border-slate-600"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              value={customerMsg}
              onChange={(e) => setCustomerMsg(e.target.value)}
              rows={2}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => void handleAnalyzeMessage()}
              className="rounded-xl bg-slate-900 dark:bg-white dark:text-slate-900 px-3.5 py-2 text-xs font-semibold text-white"
            >
              Phân tích ý định & Gợi ý trả lời
            </button>
            {aiResult && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-1.5 text-xs">
                <div className="font-semibold">
                  Ý định: {aiResult.intentLabelVi}
                  {aiResult.requiresHumanHandoff && (
                    <span className="ml-2 inline-flex items-center gap-1 text-rose-600">
                      <ShieldAlert className="w-3.5 h-3.5" /> Chuyển nhân viên
                    </span>
                  )}
                </div>
                {aiResult.handoffReason && <div className="text-rose-600">{aiResult.handoffReason}</div>}
                {aiResult.suggestedReply && (
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-2">{aiResult.suggestedReply}</div>
                )}
                <div className="text-[11px] text-slate-500">
                  Nguồn trích dẫn: {aiResult.sources.length > 0 ? aiResult.sources.map((s) => s.title).join(", ") : "Không có nguồn đã duyệt"}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "revenue-coffee" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="font-semibold text-sm text-slate-900 dark:text-white">Revenue Attribution & Tracking Link (PII-Free)</div>
            <input
              value={utmBaseUrl}
              onChange={(e) => setUtmBaseUrl(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-2 text-xs font-mono"
            />
            <div className="rounded-lg bg-emerald-500/10 p-2 text-xs font-mono break-all text-emerald-800 dark:text-emerald-200">
              {safeUtmUrl}
            </div>
            <label className="block text-xs text-slate-500">
              Chi phí quảng cáo minh họa (VNĐ):
              <input
                type="number"
                value={adSpendVnd}
                onChange={(e) => setAdSpendVnd(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-1.5 text-sm text-slate-900 dark:text-white"
              />
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5">
                <div className="text-slate-500">Net Revenue (Demo)</div>
                <div className="font-semibold">{formatMetricOrNA(revDemo.netRevenueVnd, "đ")}</div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5">
                <div className="text-slate-500">AOV</div>
                <div className="font-semibold">{formatMetricOrNA(revDemo.aovVnd, "đ")}</div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5">
                <div className="text-slate-500">ROAS</div>
                <div className="font-semibold">{formatMetricOrNA(revDemo.roas, "x")}</div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5">
                <div className="text-slate-500">ROI</div>
                <div className="font-semibold">{formatMetricOrNA(revDemo.roiPct, "%")}</div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-sm text-slate-900 dark:text-white">
                <Coffee className="w-4 h-4 text-amber-600" /> Coffee Business Suite (Tùy chọn)
              </span>
              <input
                type="checkbox"
                checked={coffeeEnabled}
                onChange={(e) => setCoffeeEnabled(e.target.checked)}
                aria-label="Bật Coffee Business Suite"
              />
            </div>
            {coffeeEnabled ? (
              <>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <label>
                    Giá hạt/kg
                    <input type="number" value={coffeeKgPrice} onChange={(e) => setCoffeeKgPrice(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent px-2 py-1" />
                  </label>
                  <label>
                    Gram/ly
                    <input type="number" value={dosageG} onChange={(e) => setDosageG(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent px-2 py-1" />
                  </label>
                  <label>
                    Giá bán/ly
                    <input type="number" value={sellPrice} onChange={(e) => setSellPrice(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent px-2 py-1" />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5">
                    <div className="text-slate-500">Giá vốn / ly (hao hụt 5%)</div>
                    <div className="font-semibold">{coffeeProfit.totalVariableCostPerCupVnd.toLocaleString("vi-VN")}đ</div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5">
                    <div className="text-slate-500">Biên lợi nhuận gộp</div>
                    <div className="font-semibold">{formatMetricOrNA(coffeeProfit.grossMarginPct, "%")}</div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5">
                    <div className="text-slate-500">Hòa vốn / tháng</div>
                    <div className="font-semibold">{formatMetricOrNA(coffeeProfit.breakEvenCupsPerMonth, " ly")}</div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5">
                    <div className="text-slate-500">Nhu cầu cà phê / tháng</div>
                    <div className="font-semibold">{coffeeProfit.monthlyCoffeeDemandKg} kg</div>
                  </div>
                </div>
                <div className="rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
                  {repurchase.labelVi}: 1kg / 25g mỗi ngày ≈ {repurchase.estimatedDaysToFinish} ngày (nhắc trước vào {repurchase.reminderDateIso}).
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-500">Module ngành cà phê đang tắt cho workspace này.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
