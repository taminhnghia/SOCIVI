/**
 * SOCIVI V2 (/v2/automation & /v2/analytics) — MP168 Automation & Analytics.
 * - Automation reuses the real @xyflow/react VisualWorkflowStudio, live node catalog,
 *   dry-run validation, execution history with step-level errors, and approve-resume.
 * - Analytics computes real charts from shared posts/fanpages/contacts with period
 *   comparison, CSV/JSON export, and explicit unavailable states for unverified live metrics.
 */
import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Download,
  Play,
  RefreshCw,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { INITIAL_TREND_RADAR } from "../../data/seedData";
import type { SociviV2SharedProps } from "../types";
import {
  V2Banner,
  V2Card,
  V2EmptyState,
  V2LoadingSkeleton,
  V2PageHeader,
  V2SegmentedTabs,
  V2StatCard,
  V2StatusText,
  v2BtnPrimary,
  v2BtnSecondary,
} from "../components/V2Primitives";
import {
  escapeCsvCell,
  extractDateKey,
  triggerBrowserDownload,
} from "../utils/v2Helpers";

const VisualWorkflowStudio = lazy(() =>
  import("../../features/platform/VisualWorkflowStudio").then((m) => ({
    default: m.VisualWorkflowStudio,
  })),
);
const LegacyAutomationView = lazy(() =>
  import("../../components/AutomationView").then((m) => ({ default: m.AutomationView })),
);

interface NodeCatalogEntry {
  type: string;
  label?: string;
  category?: string;
  description?: string;
}

interface WorkflowRunItem {
  id: string;
  workflowName?: string;
  status: string;
  startedAt?: string;
  errorMessage?: string;
  stepLogs?: Array<{
    nodeId?: string;
    label?: string;
    status: string;
    error?: string;
    durationMs?: number;
  }>;
}

export const V2AutomationHubView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const {
    lang,
    workspaceNamespace,
    isDemoMode,
    scenarios,
    executionLogs,
    onToggleScenario,
    onRunScenarioNow,
    onNotify,
  } = ctx;
  const wsHeader = { "x-workspace-id": workspaceNamespace || "roar-coffee-pilot" };

  const [tab, setTab] = useState<"canvas" | "nodes" | "history" | "scenarios">("canvas");
  const [nodes, setNodes] = useState<NodeCatalogEntry[]>([]);
  const [runs, setRuns] = useState<WorkflowRunItem[]>([]);
  const [dryRunResult, setDryRunResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadAutomationMeta = async () => {
    setLoading(true);
    try {
      const [nRes, rRes] = await Promise.allSettled([
        fetch("/api/platform/workflows/nodes"),
        fetch("/api/socivi/v29/workflows/runs", { headers: wsHeader }),
      ]);
      if (nRes.status === "fulfilled" && nRes.value.ok) {
        const nj = (await nRes.value.json()) as { nodes?: NodeCatalogEntry[] };
        setNodes(nj.nodes ?? []);
      }
      if (rRes.status === "fulfilled" && rRes.value.ok) {
        const rj = (await rRes.value.json()) as { runs?: WorkflowRunItem[] };
        setRuns(rj.runs ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAutomationMeta();
  }, [workspaceNamespace]);

  const validateConnection = async () => {
    try {
      const res = await fetch("/api/socivi/v28/workflows/dry-run", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...wsHeader },
        body: JSON.stringify({
          nodes: [
            { id: "n1", type: nodes[0]?.type || "trigger_schedule" },
            { id: "n2", type: nodes[1]?.type || "action_draft" },
          ],
          edges: [{ source: "n1", target: "n2" }],
        }),
      });
      const json = await res.json();
      setDryRunResult(JSON.stringify(json, null, 2));
      onNotify(res.ok ? (lang === "vi" ? "Kiểm tra kết nối workflow hoàn tất." : "Dry-run validation completed.") : "Validation returned warnings.");
    } catch (err) {
      setDryRunResult(err instanceof Error ? err.message : "Dry-run failed.");
    }
  };

  const approveResume = async (runId: string) => {
    try {
      const res = await fetch(`/api/socivi/v29/workflows/runs/${encodeURIComponent(runId)}/approve-resume`, {
        method: "POST",
        headers: wsHeader,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      onNotify(lang === "vi" ? "Đã phê duyệt tiếp tục chạy workflow." : "Workflow run resumed.");
      await loadAutomationMeta();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not resume run.");
    }
  };

  return (
    <div className="space-y-5">
      <V2PageHeader
        title={lang === "vi" ? "Tự động hóa & Workflow Studio" : "Automation & Workflow Studio"}
        subtitle={
          lang === "vi"
            ? "Trình thiết kế node (@xyflow/react), thư viện node thực, kiểm tra kết nối và lịch sử lỗi từng bước."
            : "Node-based @xyflow/react builder, live node catalog, validation dry-run, and step-level execution history."
        }
        actions={
          <V2SegmentedTabs<"canvas" | "nodes" | "history" | "scenarios">
            ariaLabel="Automation tabs"
            value={tab}
            onChange={setTab}
            options={[
              { id: "canvas", label: lang === "vi" ? "Node Canvas" : "Visual Canvas" },
              { id: "nodes", label: lang === "vi" ? "Thư viện Node" : "Node Library", count: nodes.length },
              { id: "history", label: lang === "vi" ? "Lịch sử chạy" : "Run History", count: runs.length + executionLogs.length },
              { id: "scenarios", label: lang === "vi" ? "Kịch bản nhanh" : "Classic Flows" },
            ]}
          />
        }
      />

      {tab === "canvas" && (
        <Suspense fallback={<V2LoadingSkeleton rows={6} />}>
          <VisualWorkflowStudio
            workspaceId={workspaceNamespace || "roar-coffee-pilot"}
            executionMode={isDemoMode ? "DEMO" : "SANDBOX"}
            lang={lang}
          />
        </Suspense>
      )}

      {tab === "nodes" && (
        <div className="space-y-4">
          <V2Card className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[var(--v2-ink-muted)]">
              {lang === "vi"
                ? `${nodes.length} node chính thức từ backend node registry.`
                : `${nodes.length} official nodes registered in backend workflow engine.`}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => void loadAutomationMeta()} className={v2BtnSecondary} disabled={loading}>
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                {lang === "vi" ? "Làm mới" : "Refresh"}
              </button>
              <button type="button" onClick={() => void validateConnection()} className={v2BtnPrimary}>
                <ShieldCheck className="h-3.5 w-3.5" />
                {lang === "vi" ? "Kiểm tra kết nối (Dry-run)" : "Validate connections"}
              </button>
            </div>
          </V2Card>

          {dryRunResult && (
            <V2Card padding="sm">
              <div className="mb-1 text-xs font-semibold text-[var(--v2-ink)]">
                {lang === "vi" ? "Kết quả kiểm tra Dry-Run" : "Dry-Run Validation Result"}
              </div>
              <pre className="max-h-48 overflow-auto rounded bg-[var(--v2-surface-subtle)] p-3 font-mono text-[11px] text-[var(--v2-ink)]">
                {dryRunResult}
              </pre>
            </V2Card>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {nodes.map((node) => (
              <V2Card key={node.type} padding="sm" className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--v2-ink)]">{node.label || node.type}</span>
                  <span className="font-mono text-[10px] text-[var(--v2-ink-subtle)]">{node.category || "node"}</span>
                </div>
                <div className="font-mono text-[11px] text-[#6366F1] dark:text-[#818CF8]">{node.type}</div>
                {node.description && <p className="text-xs text-[var(--v2-ink-muted)]">{node.description}</p>}
              </V2Card>
            ))}
          </div>
        </div>
      )}

      {tab === "history" && (
        <div className="space-y-4">
          <V2Card padding="none" className="overflow-hidden">
            <div className="flex items-center justify-between border-b v2-hairline px-5 py-3">
              <h2 className="text-sm font-semibold text-[var(--v2-ink)]">
                {lang === "vi" ? "Lịch sử thực thi workflow (Server)" : "Workflow Execution Runs"}
              </h2>
              <button type="button" onClick={() => void loadAutomationMeta()} className={v2BtnSecondary}>
                <RefreshCw className="h-3.5 w-3.5" />
                {lang === "vi" ? "Làm mới" : "Refresh"}
              </button>
            </div>
            {runs.length === 0 ? (
              <V2EmptyState
                icon={<Workflow className="h-6 w-6" />}
                title={lang === "vi" ? "Chưa có lượt chạy máy chủ nào" : "No server workflow runs yet"}
                description={
                  lang === "vi"
                    ? "Các lượt chạy và lỗi từng bước từ Visual Workflow Studio sẽ hiển thị ở đây."
                    : "Runs triggered from Visual Workflow Studio appear here with step-level error logs."
                }
              />
            ) : (
              <div className="divide-y v2-hairline">
                {runs.map((run) => (
                  <div key={run.id} className="p-4 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[var(--v2-ink)]">{run.workflowName || run.id}</span>
                        <span className="ml-2 font-mono text-[11px] text-[var(--v2-ink-subtle)]">{run.startedAt || ""}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <V2StatusText
                          label={run.status}
                          tone={run.status === "failed" || run.status === "dead_letter" ? "danger" : run.status === "completed" ? "success" : "warning"}
                        />
                        {run.status === "awaiting_approval" && (
                          <button type="button" onClick={() => void approveResume(run.id)} className={v2BtnPrimary}>
                            <Play className="h-3 w-3" />
                            {lang === "vi" ? "Duyệt & Tiếp tục" : "Approve & Resume"}
                          </button>
                        )}
                      </div>
                    </div>
                    {run.errorMessage && <V2Banner tone="error" message={run.errorMessage} />}
                    {Array.isArray(run.stepLogs) && run.stepLogs.length > 0 && (
                      <div className="space-y-1 pl-3 border-l border-[var(--v2-border-strong)]">
                        {run.stepLogs.map((s, idx) => (
                          <div key={idx} className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-[var(--v2-ink)]">{s.label || s.nodeId}</span>
                            <span className="font-mono text-[var(--v2-ink-subtle)]">
                              {s.status} {s.error ? `· ${s.error}` : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </V2Card>

          {scenarios.length > 0 && (
            <V2Card padding="none" className="overflow-hidden">
              <div className="border-b v2-hairline px-5 py-3 text-sm font-semibold text-[var(--v2-ink)]">
                {lang === "vi" ? "Kịch bản tự động trong workspace" : "Workspace Scenarios"}
              </div>
              <div className="divide-y v2-hairline">
                {scenarios.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
                    <div>
                      <div className="font-semibold text-[var(--v2-ink)]">{s.name}</div>
                      <div className="text-[11px] text-[var(--v2-ink-subtle)]">{s.cadence} · {s.runsCompleted} runs</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => onToggleScenario(s.id)} className={v2BtnSecondary}>
                        {s.enabled ? (lang === "vi" ? "Tắt" : "Pause") : lang === "vi" ? "Bật" : "Enable"}
                      </button>
                      <button type="button" onClick={() => onRunScenarioNow(s.id)} className={v2BtnPrimary}>
                        <Play className="h-3 w-3" />
                        {lang === "vi" ? "Chạy" : "Run"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </V2Card>
          )}
        </div>
      )}

      {tab === "scenarios" && (
        <Suspense fallback={<V2LoadingSkeleton rows={6} />}>
          <LegacyAutomationView
            lang={ctx.lang}
            scenarios={ctx.scenarios}
            executionLogs={ctx.executionLogs}
            trendRadar={INITIAL_TREND_RADAR}
            fanpages={ctx.fanpages}
            posts={ctx.posts}
            contacts={ctx.contacts}
            persona={ctx.persona}
            ownerId={ctx.ownerId}
            autoPilotEnabled={ctx.autoPilotEnabled}
            nextAutoTickSeconds={ctx.nextAutoTickSeconds}
            runningScenarioId={ctx.runningScenarioId}
            onToggleAutoPilot={ctx.onToggleAutoPilot}
            onToggleScenario={ctx.onToggleScenario}
            onRunScenarioNow={ctx.onRunScenarioNow}
            onAddScenarioWithPosts={ctx.onAddScenarioWithPosts}
            onScheduleSinglePost={ctx.onAddPost}
            onUpdatePostStatus={ctx.onUpdatePostStatus}
            onImportContacts={ctx.onImportContacts}
            onUpdateContact={ctx.onUpdateContact}
          />
        </Suspense>
      )}
    </div>
  );
};

export const V2AnalyticsHubView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, posts, fanpages, contacts, workspaceNamespace, darkMode, onNotify } = ctx;
  const [rangeDays, setRangeDays] = useState<"7" | "30" | "90" | "all">("30");
  const [providerInsight, setProviderInsight] = useState<{ status: string; detail: string } | null>(null);
  const [attribution, setAttribution] = useState<{
    generatedAt: string;
    internalMetrics: { aiCallsCount: number; aiEstimatedCostUsd: number; mediaAssetTotal: number };
    providerMetrics: { available: boolean; unavailableReason: string };
  } | null>(null);

  useEffect(() => {
    fetch("/api/socivi/v212/analytics/attribution", {
      headers: { "x-workspace-id": workspaceNamespace || "roar-coffee-pilot" },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) setAttribution(json);
      })
      .catch(() => {});
  }, [workspaceNamespace]);

  useEffect(() => {
    const firstPageId = fanpages[0]?.id;
    if (!firstPageId) {
      setProviderInsight({
        status: "NOT_CONFIGURED",
        detail:
          lang === "vi"
            ? "Chưa có tài khoản Facebook Page nào được kết nối để kéo số liệu reach/impressions thực."
            : "No verified social account connected yet to fetch live provider reach/impressions.",
      });
      return;
    }
    fetch(`/api/socivi/v211/analytics/facebook/${encodeURIComponent(firstPageId)}`, {
      headers: { "x-workspace-id": workspaceNamespace || "roar-coffee-pilot" },
    })
      .then((res) => res.json())
      .then((json: { status?: string; detail?: string; note?: string; providerMetricsAvailable?: boolean }) => {
        setProviderInsight({
          status: json.providerMetricsAvailable ? "VERIFIED_LIVE" : json.status || "PERMISSION_REQUIRED",
          detail:
            json.detail ||
            json.note ||
            (lang === "vi"
              ? "Số liệu từ nền tảng (reach, impressions, CTR) chưa khả dụng do chưa xác minh quyền Insights."
              : "Live provider insights (reach, impressions, CTR) require verified provider OAuth permissions."),
        });
      })
      .catch(() => {
        setProviderInsight({
          status: "UNAVAILABLE",
          detail: lang === "vi" ? "Không truy cập được API Insights." : "Unable to reach provider insights API.",
        });
      });
  }, [fanpages, workspaceNamespace, lang]);

  const { currentPosts, previousCount } = useMemo(() => {
    if (rangeDays === "all") return { currentPosts: posts, previousCount: null };
    const days = Number(rangeDays);
    const now = Date.now();
    const curStart = now - days * 86400_000;
    const prevStart = curStart - days * 86400_000;
    const cur = [];
    let prev = 0;
    for (const p of posts) {
      const d = extractDateKey(p.scheduledAt);
      if (!d) {
        cur.push(p);
        continue;
      }
      const ts = new Date(`${d}T00:00:00`).getTime();
      if (ts >= curStart) cur.push(p);
      else if (ts >= prevStart) prev += 1;
    }
    return { currentPosts: cur, previousCount: prev };
  }, [posts, rangeDays]);

  const platformChartData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of currentPosts) {
      counts.set(p.platform, (counts.get(p.platform) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([platform, count]) => ({ platform, count }));
  }, [currentPosts]);

  const statusChartData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of currentPosts) {
      counts.set(p.status, (counts.get(p.status) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([status, count]) => ({ status, count }));
  }, [currentPosts]);

  const exportCsv = () => {
    const headers = ["id", "title", "platform", "targetPage", "status", "scheduledAt"];
    const rows = currentPosts.map((p) =>
      [p.id, p.title, p.platform, p.targetPage, p.status, p.scheduledAt].map(escapeCsvCell).join(","),
    );
    triggerBrowserDownload(`socivi-analytics-${rangeDays}d.csv`, [headers.join(","), ...rows].join("\n"), "text/csv;charset=utf-8");
    onNotify(lang === "vi" ? "Đã tải báo cáo CSV." : "Downloaded CSV report.");
  };

  const exportJson = () => {
    triggerBrowserDownload(
      `socivi-analytics-${rangeDays}d.json`,
      JSON.stringify(
        {
          workspaceId: workspaceNamespace,
          rangeDays,
          exportedAt: new Date().toISOString(),
          totalPosts: currentPosts.length,
          previousPeriodPosts: previousCount,
          activeChannels: fanpages.filter((f) => f.status === "active").length,
          contactsCount: contacts.length,
          providerMetrics: providerInsight,
          byPlatform: platformChartData,
          byStatus: statusChartData,
        },
        null,
        2,
      ),
      "application/json",
    );
    onNotify(lang === "vi" ? "Đã tải báo cáo JSON." : "Downloaded JSON report.");
  };

  const exportPdf = async () => {
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF();
      doc.setFontSize(16);
      doc.text("SOCIVI Analytics Report (V2.12.0-rc.1)", 14, 18);
      doc.setFontSize(10);
      doc.text(`Workspace: ${workspaceNamespace || "default"}`, 14, 28);
      doc.text(`Range: ${rangeDays === "all" ? "All dates" : `${rangeDays} days`}`, 14, 34);
      doc.text(`Generated: ${new Date().toISOString()}`, 14, 40);
      doc.text(`Internal Posts: ${currentPosts.length}`, 14, 52);
      doc.text(`Published: ${currentPosts.filter((p) => p.status === "published").length}`, 14, 58);
      doc.text(`Active Channels: ${fanpages.filter((f) => f.status === "active").length}/${fanpages.length}`, 14, 64);
      doc.text(`CRM Contacts: ${contacts.length}`, 14, 70);
      doc.text(
        `AI Usage: ${attribution?.internalMetrics.aiCallsCount ?? 0} calls ($${(attribution?.internalMetrics.aiEstimatedCostUsd ?? 0).toFixed(4)})`,
        14,
        76,
      );
      doc.text("Provider API Metrics (Reach/Impressions/ROI): UNAVAILABLE without verified OAuth Insights.", 14, 88);
      doc.save(`socivi-analytics-${rangeDays}d.pdf`);
      onNotify(lang === "vi" ? "Đã tải báo cáo PDF." : "Downloaded PDF report.");
    } catch {
      onNotify(lang === "vi" ? "Không thể tạo tệp PDF." : "Could not generate PDF report.");
    }
  };

  const deltaText =
    previousCount === null
      ? lang === "vi"
        ? "Toàn bộ thời gian"
        : "All recorded dates"
      : `${currentPosts.length - previousCount >= 0 ? "+" : ""}${currentPosts.length - previousCount} ${
          lang === "vi" ? "so với kỳ trước" : "vs previous period"
        }`;

  return (
    <div className="space-y-6">
      <V2PageHeader
        meta={
          attribution
            ? `${lang === "vi" ? "Cập nhật:" : "Freshness:"} ${new Date(attribution.generatedAt).toLocaleString(lang === "vi" ? "vi-VN" : "en-US")} · ${lang === "vi" ? "Nguồn: nội bộ" : "Source: internal"}`
            : undefined
        }
        title={lang === "vi" ? "Phân tích và báo cáo thực" : "Analytics & Reports"}
        subtitle={
          lang === "vi"
            ? "Tách bạch dữ liệu nội bộ với số liệu API nền tảng. Chỉ số chưa xác minh luôn hiển thị rõ là chưa khả dụng."
            : "Separates internal records from live provider API metrics. Unverified metrics explicitly display Unavailable."
        }
        actions={
          <>
            <V2SegmentedTabs<"7" | "30" | "90" | "all">
              ariaLabel={lang === "vi" ? "Khoảng thời gian" : "Date range"}
              value={rangeDays}
              onChange={setRangeDays}
              options={[
                { id: "7", label: "7d" },
                { id: "30", label: "30d" },
                { id: "90", label: "90d" },
                { id: "all", label: lang === "vi" ? "Tất cả" : "All" },
              ]}
            />
            <button type="button" onClick={exportCsv} className={v2BtnSecondary}>
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button type="button" onClick={exportJson} className={v2BtnSecondary}>
              <Download className="h-3.5 w-3.5" />
              JSON
            </button>
            <button type="button" onClick={() => void exportPdf()} className={v2BtnSecondary}>
              <Download className="h-3.5 w-3.5" />
              PDF
            </button>
          </>
        }
      />

      {providerInsight && (
        <V2Banner
          tone={providerInsight.status === "VERIFIED_LIVE" ? "success" : "info"}
          title={
            lang === "vi"
              ? `Số liệu từ nền tảng: ${providerInsight.status}`
              : `Provider Insights Status: ${providerInsight.status}`
          }
          message={providerInsight.detail}
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <V2StatCard
          label={lang === "vi" ? "Tổng bài trong kỳ (nội bộ)" : "Posts in range (internal)"}
          value={currentPosts.length}
          detail={deltaText}
          tone="accent"
        />
        <V2StatCard
          label={lang === "vi" ? "Đã xuất bản (nội bộ)" : "Published (internal)"}
          value={currentPosts.filter((p) => p.status === "published").length}
          detail={`${fanpages.filter((f) => f.status === "active").length}/${fanpages.length} ${lang === "vi" ? "kênh hoạt động" : "active channels"}`}
          tone="teal"
        />
        <V2StatCard
          label={lang === "vi" ? "Chi phí AI ước tính" : "AI Usage & Est. Cost"}
          value={`$${(attribution?.internalMetrics.aiEstimatedCostUsd ?? 0).toFixed(2)}`}
          detail={`${attribution?.internalMetrics.aiCallsCount ?? 0} ${lang === "vi" ? "lượt gọi" : "calls"} · ${contacts.length} ${lang === "vi" ? "khách hàng" : "leads"}`}
        />
        <V2StatCard
          label={lang === "vi" ? "Lượt tiếp cận và chuyển đổi" : "Live Reach & ROI"}
          value={lang === "vi" ? "Chưa khả dụng" : "Unavailable"}
          detail={
            lang === "vi"
              ? "Cần quyền Insights từ nền tảng"
              : "Requires verified Insights OAuth"
          }
          tone="warning"
        />
      </div>

      {/* Real Recharts Visualizations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <V2Card className="space-y-3">
          <h2 className="text-sm font-semibold text-[var(--v2-ink)]">
            {lang === "vi" ? "Phân bổ bài viết theo nền tảng" : "Posts by platform"}
          </h2>
          {platformChartData.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--v2-ink-subtle)]">
              {lang === "vi" ? "Không có dữ liệu trong khoảng thời gian này." : "No posts in the selected date range."}
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={platformChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#24324c" : "#e2e8f0"} />
                  <XAxis dataKey="platform" tick={{ fill: darkMode ? "#cbd5e1" : "#475569", fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fill: darkMode ? "#cbd5e1" : "#475569", fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#6366F1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </V2Card>

        <V2Card className="space-y-3">
          <h2 className="text-sm font-semibold text-[var(--v2-ink)]">
            {lang === "vi" ? "Phân bổ theo trạng thái quy trình" : "Posts by workflow status"}
          </h2>
          {statusChartData.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--v2-ink-subtle)]">
              {lang === "vi" ? "Không có dữ liệu trong khoảng thời gian này." : "No posts in the selected date range."}
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#24324c" : "#e2e8f0"} />
                  <XAxis dataKey="status" tick={{ fill: darkMode ? "#cbd5e1" : "#475569", fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fill: darkMode ? "#cbd5e1" : "#475569", fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2DD4BF" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </V2Card>
      </div>
    </div>
  );
};
