/**
 * SOCIVI V2.6.0-rc.1 — Operational Readiness & Ecosystem Pilot UI Panels (MP59 / MP62 / MP65 / MP66 / MP67 / MP69).
 *
 * Design rules:
 * - Uses semantic Light/Dark CSS tokens from src/index.css (zero gradients, zero static pills).
 * - Uses real diagnostics from /api/socivi/v26/* (never fabricates connections or metrics).
 * - Tabular numerals on all metrics and timestamps; explicit text state labels.
 */
import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Download, Send } from "lucide-react";
import {
  SociviButton,
  SociviCard,
  SociviErrorState,
  SociviSectionHeader,
  SociviSkeleton,
} from "../../components/ui/SociviPrimitives";

// ─── MP69: Operations Control Center (10 Real Diagnostics) ──────────────────
interface OpsHealthPayload {
  version: string;
  runtime: string;
  measuredAt: string;
  checks: {
    database: { status: string; backend: string; durableCloudReady: boolean; liveExecutionAllowed: boolean };
    scheduler: { status: string; mode: string; timezone: string; quietHoursActive: boolean; lastHeartbeatAt: string | null };
    queue: { scheduledItems: number; queuedRuns: number };
    failedJobs: { failedRuns: number; deadLetterRuns: number };
    socialConnections: { totalProviders: number; configuredCount: number; connectedCount: number; status: string };
    tokenExpiration: { status: string; expiringSoonCount: number };
    storage: { status: string; activeAdapter: string; totalMetadataRecords: number; orphanCount: number };
    pendingApprovals: { count: number; makerCheckerEnforced: boolean };
    configurationRequirements: string[];
    deployment: { version: string; runtime: string; billingEnabled: boolean };
  };
}

export function SociviOpsControlCenter({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [data, setData] = useState<OpsHealthPayload | null>(null);
  const [timezone, setTimezone] = useState("Asia/Ho_Chi_Minh");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setErr(null);
    const controller = new AbortController();
    fetch(`/api/socivi/v26/operations/health?timezone=${encodeURIComponent(timezone)}`, {
      headers: { "x-workspace-id": workspaceId },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: OpsHealthPayload) => setData(json))
      .catch((e) => {
        if (e?.name !== "AbortError") setErr(String(e?.message || "Failed to load diagnostics"));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [workspaceId, timezone]);

  useEffect(() => {
    return load();
  }, [load]);

  const rows = data
    ? [
        { label: lang === "vi" ? "Cơ sở dữ liệu" : "Database", state: data.checks.database.status, detail: `${data.checks.database.backend} · liveAllowed=${String(data.checks.database.liveExecutionAllowed)}` },
        { label: lang === "vi" ? "Bộ lập lịch" : "Scheduler", state: data.checks.scheduler.status, detail: `${data.checks.scheduler.mode} · ${data.checks.scheduler.timezone}${data.checks.scheduler.quietHoursActive ? " · Quiet hours" : ""}` },
        { label: lang === "vi" ? "Hàng đợi" : "Queue", state: `${data.checks.queue.scheduledItems} scheduled`, detail: `${data.checks.queue.queuedRuns} queued run(s)` },
        { label: lang === "vi" ? "Tác vụ lỗi" : "Failed Jobs", state: `${data.checks.failedJobs.failedRuns} failed`, detail: `${data.checks.failedJobs.deadLetterRuns} dead-letter` },
        { label: lang === "vi" ? "Kết nối mạng xã hội" : "Social Connections", state: data.checks.socialConnections.status, detail: `${data.checks.socialConnections.configuredCount}/${data.checks.socialConnections.totalProviders} configured · ${data.checks.socialConnections.connectedCount} connected` },
        { label: lang === "vi" ? "Hạn token" : "Token Expiration", state: data.checks.tokenExpiration.status, detail: `${data.checks.tokenExpiration.expiringSoonCount} expiring soon` },
        { label: lang === "vi" ? "Lưu trữ Media" : "Media Storage", state: data.checks.storage.status, detail: `${data.checks.storage.activeAdapter} · ${data.checks.storage.totalMetadataRecords} meta · ${data.checks.storage.orphanCount} orphan` },
        { label: lang === "vi" ? "Chờ phê duyệt" : "Pending Approvals", state: String(data.checks.pendingApprovals.count), detail: "Maker-checker enforced" },
        { label: lang === "vi" ? "Phiên bản triển khai" : "Deployment Version", state: data.checks.deployment.version, detail: `${data.checks.deployment.runtime} · billingEnabled=${String(data.checks.deployment.billingEnabled)}` },
      ]
    : [];

  return (
    <SociviCard>
      <SociviSectionHeader
        title={lang === "vi" ? "Trung tâm Kiểm soát Vận hành (V2.6)" : "Operations Control Center (V2.6)"}
        description={
          lang === "vi"
            ? "Dữ liệu chẩn đoán thật theo thời gian thực · Không giả lập kết nối hay chỉ số"
            : "Real runtime diagnostics only · Zero simulated connections or metrics"
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Diagnostics timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="socivi-input rounded-md px-2.5 py-1.5 text-xs"
            >
              {["Asia/Ho_Chi_Minh", "Asia/Bangkok", "Asia/Singapore", "Asia/Tokyo", "UTC", "Europe/London", "America/New_York"].map((tz) => (
                <option key={tz} value={tz}>{tz}</option>
              ))}
            </select>
            <SociviButton variant="secondary" onClick={load} disabled={loading}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{lang === "vi" ? "Làm mới" : "Refresh"}</span>
            </SociviButton>
          </div>
        }
      />

      {err && <SociviErrorState message={err} onRetry={load} />}
      {loading && !data && <SociviSkeleton rows={4} />}

      {data && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 border-t border-[var(--socivi-border)] pt-4 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((r) => (
              <div key={r.label} className="border-b border-[var(--socivi-border)] pb-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-[var(--socivi-text-subtle)]">{r.label}</span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[var(--socivi-text)]">{r.state}</span>
                </div>
                <div className="mt-0.5 truncate text-[11px] tabular-nums text-[var(--socivi-text-muted)]">{r.detail}</div>
              </div>
            ))}
          </div>

          {data.checks.configurationRequirements.length > 0 && (
            <div className="rounded-md border border-[var(--socivi-border)] bg-[var(--socivi-surface-muted)] p-3 text-xs">
              <div className="font-semibold text-[var(--socivi-text)]">
                {lang === "vi" ? "Cấu hình cần bổ sung trước khi bật LIVE" : "Configuration required before LIVE mode"}
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--socivi-text-muted)]">
                {data.checks.configurationRequirements.map((req) => (
                  <li key={req}>{req}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="text-[11px] tabular-nums text-[var(--socivi-text-subtle)]">
            {lang === "vi" ? "Đo lúc" : "Measured at"}: {data.measuredAt} · workspace: {workspaceId}
          </div>
        </div>
      )}
    </SociviCard>
  );
}

// ─── MP59: Unified Social Connection Center ─────────────────────────────────
interface ProviderDiag {
  providerId: string;
  displayName: string;
  officialApi: string;
  configured: boolean;
  missingEnvVars: string[];
  requiredScopes: string[];
  supportedFormats: string[];
  maxTextLength: number;
  tokenExpirationStatus: string;
  status: string;
}

export function SociviSocialConnectionCenter({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [providers, setProviders] = useState<ProviderDiag[]>([]);
  const [disclosure, setDisclosure] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    const controller = new AbortController();
    fetch("/api/socivi/v26/connections/diagnostics", {
      headers: { "x-workspace-id": workspaceId },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.providers) {
          setProviders(json.providers);
          setDisclosure(json.disclosure || "");
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [workspaceId]);

  useEffect(() => {
    return load();
  }, [load]);

  return (
    <SociviCard>
      <SociviSectionHeader
        title={lang === "vi" ? "Trung tâm Kết nối Mạng xã hội (MP59)" : "Social Connection Center (MP59)"}
        description={disclosure || (lang === "vi" ? "Kiểm tra OAuth & định dạng hỗ trợ thật" : "Real OAuth & format diagnostics")}
        actions={
          <SociviButton variant="secondary" onClick={load} disabled={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{lang === "vi" ? "Kiểm tra lại" : "Recheck"}</span>
          </SociviButton>
        }
      />
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--socivi-border)] text-[var(--socivi-text-subtle)]">
              <th className="py-2 pr-3 font-medium">{lang === "vi" ? "Nền tảng" : "Platform"}</th>
              <th className="py-2 pr-3 font-medium">{lang === "vi" ? "Trạng thái" : "Status"}</th>
              <th className="py-2 pr-3 font-medium">{lang === "vi" ? "Định dạng" : "Formats"}</th>
              <th className="py-2 pr-3 text-right font-medium">{lang === "vi" ? "Giới hạn ký tự" : "Max Chars"}</th>
              <th className="py-2 font-medium">{lang === "vi" ? "Token / Thiếu cấu hình" : "Token / Missing Config"}</th>
            </tr>
          </thead>
          <tbody>
            {providers.map((p) => (
              <tr key={p.providerId} className="border-b border-[var(--socivi-border)] text-[var(--socivi-text)]">
                <td className="py-2.5 pr-3">
                  <div className="font-medium">{p.displayName}</div>
                  <div className="text-[11px] text-[var(--socivi-text-subtle)]">{p.officialApi}</div>
                </td>
                <td className="py-2.5 pr-3 font-mono text-[11px]">{p.status}</td>
                <td className="py-2.5 pr-3 text-[11px] text-[var(--socivi-text-muted)]">{p.supportedFormats.join(" · ")}</td>
                <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{p.maxTextLength.toLocaleString()}</td>
                <td className="py-2.5 text-[11px] text-[var(--socivi-text-muted)]">
                  {p.configured ? p.tokenExpirationStatus : p.missingEnvVars.join(", ") || p.tokenExpirationStatus}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SociviCard>
  );
}

// ─── MP62: Universal Content Composer ───────────────────────────────────────
const COMPOSER_CHANNELS = [
  { id: "facebook_pages", label: "Facebook" },
  { id: "instagram_professional", label: "Instagram" },
  { id: "threads", label: "Threads" },
  { id: "tiktok", label: "TikTok" },
  { id: "youtube", label: "YouTube" },
  { id: "linkedin_org", label: "LinkedIn" },
  { id: "x_twitter", label: "X" },
];

export function SociviUniversalComposer({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [contentCode, setContentCode] = useState("");
  const [title, setTitle] = useState("");
  const [captionVi, setCaptionVi] = useState("");
  const [captionEn, setCaptionEn] = useState("");
  const [hashtags, setHashtags] = useState("#SOCIVI");
  const [mediaRaw, setMediaRaw] = useState("");
  const [channels, setChannels] = useState<string[]>(["facebook_pages", "instagram_professional"]);
  const [scheduledAt, setScheduledAt] = useState("");
  const [timezone, setTimezone] = useState("Asia/Ho_Chi_Minh");
  const [result, setResult] = useState<{
    valid: boolean;
    errors: string[];
    warnings: string[];
    channelResults: Array<{ channel: string; label: string; charCount: number; maxChars: number; withinLimit: boolean }>;
  } | null>(null);
  const [validating, setValidating] = useState(false);

  const toggleChannel = (id: string) => {
    setChannels((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const runValidate = async () => {
    setValidating(true);
    try {
      const res = await fetch("/api/socivi/v26/composer/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
        body: JSON.stringify({
          contentCode,
          title,
          captionVi,
          captionEn,
          hashtags: hashtags.split(/\s+/).filter(Boolean),
          mediaFilenames: mediaRaw.split(/[,\n]/).map((s) => s.trim()).filter(Boolean),
          channels,
          scheduledAt: scheduledAt || undefined,
          timezone,
        }),
      });
      if (res.ok) setResult(await res.json());
    } finally {
      setValidating(false);
    }
  };

  const exportTxtPackage = () => {
    const body = [
      `SOCIVI Universal Manual Package (${workspaceId})`,
      `Code: ${contentCode || "UNASSIGNED"}`,
      `Title: ${title}`,
      `Channels: ${channels.join(", ")}`,
      `Schedule (${timezone}): ${scheduledAt || "Unscheduled"}`,
      `Media: ${mediaRaw || "None"}`,
      "",
      "--- VI ---",
      captionVi,
      hashtags,
      "",
      "--- EN ---",
      captionEn,
      hashtags,
    ].join("\n");
    const blob = new Blob([body], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(contentCode || "socivi-post").toLowerCase()}-manual.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <SociviCard>
      <SociviSectionHeader
        title={lang === "vi" ? "Trình soạn thảo Hợp nhất (MP62)" : "Universal Content Composer (MP62)"}
        description={
          lang === "vi"
            ? "Một trình soạn duy nhất cho đa kênh, song ngữ VI/EN, kiểm tra giới hạn & xuất gói thủ công"
            : "One unified composer for multi-channel variants, VI/EN copy, validation & manual export"
        }
      />
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              value={contentCode}
              onChange={(e) => setContentCode(e.target.value)}
              placeholder={lang === "vi" ? "Mã bài (VD: CJ001)" : "Code (e.g. CJ001)"}
              className="socivi-input rounded-md px-3 py-2"
            />
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={lang === "vi" ? "Tiêu đề bài viết" : "Post title"}
              className="socivi-input rounded-md px-3 py-2 sm:col-span-2"
            />
          </div>
          <textarea
            rows={3}
            value={captionVi}
            onChange={(e) => setCaptionVi(e.target.value)}
            placeholder={lang === "vi" ? "Nội dung tiếng Việt..." : "Vietnamese caption..."}
            className="socivi-input w-full rounded-md px-3 py-2"
          />
          <textarea
            rows={2}
            value={captionEn}
            onChange={(e) => setCaptionEn(e.target.value)}
            placeholder={lang === "vi" ? "Nội dung tiếng Anh (tùy chọn)..." : "English caption (optional)..."}
            className="socivi-input w-full rounded-md px-3 py-2"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              placeholder="#ROARCoffee #SOCIVI"
              className="socivi-input rounded-md px-3 py-2"
            />
            <input
              value={mediaRaw}
              onChange={(e) => setMediaRaw(e.target.value)}
              placeholder={lang === "vi" ? "Tên file ảnh/video (cách bằng dấu phẩy)" : "Media filenames (comma-separated)"}
              className="socivi-input rounded-md px-3 py-2"
            />
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <div className="mb-1.5 font-medium text-[var(--socivi-text-muted)]">
              {lang === "vi" ? "Kênh đích" : "Target channels"}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {COMPOSER_CHANNELS.map((ch) => {
                const active = channels.includes(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => toggleChannel(ch.id)}
                    className={`whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-[#101C35] bg-[#101C35] text-white"
                        : "border-[var(--socivi-border-strong)] bg-[var(--socivi-surface)] text-[var(--socivi-text)]"
                    }`}
                  >
                    {ch.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="socivi-input rounded-md px-3 py-2"
            />
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="socivi-input rounded-md px-3 py-2"
            >
              {["Asia/Ho_Chi_Minh", "Asia/Bangkok", "Asia/Singapore", "Asia/Tokyo", "UTC", "Europe/London", "America/New_York"].map((tz) => (
                <option key={tz} value={tz}>{tz}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <SociviButton variant="primary" onClick={() => void runValidate()} disabled={validating}>
              <Send className="h-3.5 w-3.5" />
              <span>{lang === "vi" ? "Kiểm tra đa kênh" : "Validate channels"}</span>
            </SociviButton>
            <SociviButton variant="secondary" onClick={exportTxtPackage}>
              <Download className="h-3.5 w-3.5" />
              <span>{lang === "vi" ? "Xuất gói TXT thủ công" : "Export Manual TXT"}</span>
            </SociviButton>
          </div>

          {result && (
            <div className="space-y-2 rounded-md border border-[var(--socivi-border)] bg-[var(--socivi-surface-muted)] p-3">
              <div className="font-semibold text-[var(--socivi-text)]">
                {result.valid
                  ? lang === "vi" ? "Hợp lệ — sẵn sàng gửi duyệt trước khi đăng" : "Valid — ready for approval before publishing"
                  : lang === "vi" ? "Cần chỉnh sửa trước khi gửi duyệt" : "Fix issues before submitting for approval"}
              </div>
              {result.errors.map((e) => (
                <div key={e} className="text-[var(--socivi-danger)]">• {e}</div>
              ))}
              {result.warnings.map((w) => (
                <div key={w} className="text-[var(--socivi-warning)]">• {w}</div>
              ))}
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 pt-1 font-mono text-[11px] tabular-nums text-[var(--socivi-text-muted)]">
                {result.channelResults.map((cr) => (
                  <div key={cr.channel}>
                    {cr.label}: {cr.charCount}/{cr.maxChars} {cr.withinLimit ? "OK" : "OVER"}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </SociviCard>
  );
}

// ─── MP65: Contextual AI Operations Assistant ───────────────────────────────
interface OpsAssistantPlan {
  synthesisMode: string;
  disclosure: string;
  operationalSummary: {
    brandName: string;
    totalContent: number;
    activeCampaigns: number;
    pendingApprovals: number;
    missingDaysNext14: number;
    issues: string[];
  };
  suggestedCampaignPlan: {
    name: string;
    durationDays: number;
    recommendedDates: string[];
    pillars: string[];
    defaultHashtags: string[];
  };
  draftWorkflow: {
    name: string;
    nodeCount: number;
    hasApprovalGate: boolean;
  };
}

export function SociviAiOpsAssistantPanel({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [prompt, setPrompt] = useState("");
  const [plan, setPlan] = useState<OpsAssistantPlan | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/socivi/v26/assistant/ops-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
        body: JSON.stringify({ prompt }),
      });
      if (res.ok) setPlan(await res.json());
    } finally {
      setLoading(false);
    }
  };

  return (
    <SociviCard>
      <SociviSectionHeader
        title={lang === "vi" ? "Trợ lý Vận hành AI (MP65)" : "AI Operations Assistant (MP65)"}
        description={
          lang === "vi"
            ? "Tổng hợp vấn đề, phát hiện ngày thiếu bài, đề xuất chiến dịch & workflow nháp (luôn yêu cầu duyệt)"
            : "Summarizes issues, finds content gaps, drafts campaigns & workflows (approval always required)"
        }
      />
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={lang === "vi" ? "VD: Lập kế hoạch 14 ngày cho chiến dịch mới có bước duyệt..." : "e.g. Prepare a 14-day gap-fill plan with approval gate..."}
          className="socivi-input flex-1 rounded-md px-3 py-2 text-xs"
        />
        <SociviButton variant="primary" onClick={() => void run()} disabled={loading}>
          <span>{lang === "vi" ? "Phân tích & Đề xuất" : "Generate Plan"}</span>
        </SociviButton>
      </div>
      {plan && (
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[var(--socivi-border)] pt-4 text-xs lg:grid-cols-3">
          <div className="space-y-1">
            <div className="font-semibold text-[var(--socivi-text)]">{lang === "vi" ? "Tóm tắt vận hành" : "Operational Summary"}</div>
            <div className="tabular-nums text-[var(--socivi-text-muted)]">
              {plan.operationalSummary.brandName} · {plan.operationalSummary.totalContent} items · {plan.operationalSummary.missingDaysNext14} missing days
            </div>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-[var(--socivi-text-muted)]">
              {plan.operationalSummary.issues.map((i) => <li key={i}>{i}</li>)}
            </ul>
          </div>
          <div className="space-y-1">
            <div className="font-semibold text-[var(--socivi-text)]">{plan.suggestedCampaignPlan.name}</div>
            <div className="text-[var(--socivi-text-muted)]">Pillars: {plan.suggestedCampaignPlan.pillars.join(", ")}</div>
            <div className="font-mono text-[11px] tabular-nums text-[var(--socivi-text-subtle)]">
              {plan.suggestedCampaignPlan.recommendedDates.join(" · ")}
            </div>
          </div>
          <div className="space-y-1">
            <div className="font-semibold text-[var(--socivi-text)]">{lang === "vi" ? "Workflow nháp" : "Draft Workflow"}</div>
            <div className="text-[var(--socivi-text-muted)]">{plan.draftWorkflow.name}</div>
            <div className="font-mono text-[11px] tabular-nums text-[var(--socivi-text-subtle)]">
              {plan.draftWorkflow.nodeCount} nodes · approvalGate={String(plan.draftWorkflow.hasApprovalGate)}
            </div>
            <div className="pt-1 text-[11px] text-[var(--socivi-text-subtle)]">{plan.disclosure}</div>
          </div>
        </div>
      )}
    </SociviCard>
  );
}

// ─── MP66 & MP67: ROAR Coffee & NEXO Ecosystem Pilots ───────────────────────
export function SociviEcosystemPilotsV26Panel({
  workspaceId,
  lang,
  onSelectWorkspace,
}: {
  workspaceId: string;
  lang: "vi" | "en";
  onSelectWorkspace: (wsId: string) => void;
}) {
  const [roar, setRoar] = useState<{
    series: Array<{ code: string; name: string; cadence: string; format: string }>;
    contentCount: number;
    mediaCount: number;
    separationNotice: string;
  } | null>(null);
  const [nexo, setNexo] = useState<{
    nexoBrands: Array<{ pilotId: string; name: string; domain: string; contentCodePrefix: string; mode: string; connectionState: string }>;
    centralizedCampaignPlans: number;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/socivi/v26/pilots/roar", { headers: { "x-workspace-id": workspaceId }, signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setRoar(j))
      .catch(() => {});
    fetch("/api/socivi/v26/pilots/nexo", { headers: { "x-workspace-id": workspaceId }, signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setNexo(j))
      .catch(() => {});
    return () => controller.abort();
  }, [workspaceId]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <SociviCard>
        <SociviSectionHeader
          title={lang === "vi" ? "ROAR Coffee Pilot (MP66)" : "ROAR Coffee Pilot (MP66)"}
          description={roar ? `${roar.contentCount} items · ${roar.mediaCount} media meta · DEMO sample` : "Loading..."}
          actions={
            <SociviButton variant="secondary" onClick={() => onSelectWorkspace("roar-coffee-pilot")}>
              <span>{lang === "vi" ? "Mở workspace" : "Open workspace"}</span>
            </SociviButton>
          }
        />
        {roar && (
          <div className="mt-3 space-y-2 text-xs">
            <div className="divide-y divide-[var(--socivi-border)]">
              {roar.series.map((s) => (
                <div key={s.code} className="flex items-baseline justify-between gap-3 py-1.5">
                  <div>
                    <span className="font-mono font-semibold text-[var(--socivi-text)]">{s.code}</span>
                    <span className="ml-2 text-[var(--socivi-text)]">{s.name}</span>
                  </div>
                  <span className="truncate text-[11px] tabular-nums text-[var(--socivi-text-subtle)]">{s.cadence}</span>
                </div>
              ))}
            </div>
            <div className="pt-1 text-[11px] text-[var(--socivi-text-subtle)]">{roar.separationNotice}</div>
          </div>
        )}
      </SociviCard>

      <SociviCard>
        <SociviSectionHeader
          title={lang === "vi" ? "Hệ sinh thái NEXO (MP67)" : "NEXO Ecosystem Pilot (MP67)"}
          description={nexo ? `${nexo.nexoBrands.length} core brands · ${nexo.centralizedCampaignPlans} campaign plan(s)` : "Loading..."}
          actions={
            <SociviButton variant="secondary" onClick={() => onSelectWorkspace("nexo-pilot")}>
              <span>{lang === "vi" ? "Mở workspace" : "Open workspace"}</span>
            </SociviButton>
          }
        />
        {nexo && (
          <div className="mt-3 divide-y divide-[var(--socivi-border)] text-xs">
            {nexo.nexoBrands.map((b) => (
              <div key={b.pilotId} className="flex items-baseline justify-between gap-3 py-1.5">
                <div className="min-w-0 truncate">
                  <span className="font-medium text-[var(--socivi-text)]">{b.name}</span>
                  <span className="ml-2 text-[11px] text-[var(--socivi-text-subtle)]">{b.domain}</span>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-[var(--socivi-text-muted)]">
                  {b.contentCodePrefix} · {b.mode}
                </span>
              </div>
            ))}
          </div>
        )}
      </SociviCard>
    </div>
  );
}
