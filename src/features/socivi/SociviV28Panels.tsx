/**
 * SOCIVI V2.8.0-rc.1 — Intelligent Operations & Live Integration UI Panels (MP87–MP98).
 * Flat Navy/Teal/Indigo aesthetic, zero gradients, zero static pills, semantic Light/Dark tokens.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Play, RefreshCw, Sparkles, UploadCloud } from "lucide-react";
import {
  SociviButton,
  SociviCard,
  SociviErrorState,
  SociviSectionHeader,
  SociviSkeleton,
  SociviToast,
} from "../../components/ui/SociviPrimitives";
import { readSpreadsheetFileRows } from "../../utils/spreadsheetCompat";

// ─── MP87: OAuth PKCE & Workspace Account Registry ──────────────────────────
interface V28ConnectionsPayload {
  encryptionKeyPersistent: boolean;
  connectedTotal: number;
  providers: Array<{
    providerId: string;
    displayName: string;
    officialApi: string;
    pkceSupported: boolean;
    appReviewRequired: boolean;
    envConfigured: boolean;
    missingEnvVars: string[];
    connectedAccountsCount: number;
    status: string;
  }>;
}

export function SociviV28ConnectionCenterPanel({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [data, setData] = useState<V28ConnectionsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "success" | "error"; message: string } | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setErr(null);
    const controller = new AbortController();
    fetch("/api/socivi/v28/connections", {
      headers: { "x-workspace-id": workspaceId },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: V28ConnectionsPayload) => setData(json))
      .catch((e) => {
        if (e?.name !== "AbortError") setErr(String(e?.message || "Failed to load connections"));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [workspaceId]);

  useEffect(() => load(), [load]);

  const startOAuth = async (providerId: string) => {
    const res = await fetch("/api/socivi/v28/connections/oauth/start", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({ providerId, redirectUri: `${window.location.origin}/oauth/callback` }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string; pkceEnabled?: boolean };
    if (res.ok && json.ok) {
      setToast({
        kind: "success",
        message: lang === "vi" ? `Đã tạo phiên OAuth (${json.pkceEnabled ? "PKCE S256" : "state"}).` : `OAuth session created (${json.pkceEnabled ? "PKCE S256" : "state"}).`,
      });
    } else {
      setToast({ kind: "error", message: json.error || "OAuth configuration required." });
    }
  };

  return (
    <SociviCard>
      <SociviSectionHeader
        title={lang === "vi" ? "Trung tâm Kết nối OAuth Thực (V2.8)" : "Real OAuth Connection Center (V2.8)"}
        description={
          lang === "vi"
            ? "Mã hóa token phía máy chủ AES-256-GCM · PKCE S256 · Chỉ hiển thị CONNECTED sau khi xác thực tài khoản thực"
            : "Server-side AES-256-GCM token vault · PKCE S256 · CONNECTED shown only after verified account checks"
        }
        actions={
          <SociviButton variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{lang === "vi" ? "Làm mới" : "Refresh"}</span>
          </SociviButton>
        }
      />

      {toast && <div className="mt-3"><SociviToast kind={toast.kind} message={toast.message} onDismiss={() => setToast(null)} /></div>}
      {err && <div className="mt-3"><SociviErrorState message={err} onRetry={load} /></div>}
      {loading && !data && <div className="mt-3"><SociviSkeleton rows={4} /></div>}

      {data && (
        <div className="mt-4 overflow-x-auto">
          <div className="mb-3 flex flex-wrap gap-4 text-xs tabular-nums text-[var(--socivi-text-muted)]">
            <span>{lang === "vi" ? "Tài khoản thực đã xác thực:" : "Verified accounts:"} <strong className="font-mono text-[var(--socivi-text)]">{data.connectedTotal}</strong></span>
            <span>{lang === "vi" ? "Khóa mã hóa bền vững:" : "Persistent encryption key:"} <strong className="font-mono text-[var(--socivi-text)]">{data.encryptionKeyPersistent ? "YES" : "DEV_EPHEMERAL"}</strong></span>
          </div>
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--socivi-border)] text-[11px] text-[var(--socivi-text-muted)]">
                <th className="py-2 pr-3 font-medium">{lang === "vi" ? "Nền tảng" : "Platform"}</th>
                <th className="py-2 pr-3 font-medium">PKCE / Review</th>
                <th className="py-2 pr-3 font-medium">{lang === "vi" ? "Trạng thái" : "Status"}</th>
                <th className="py-2 font-medium">{lang === "vi" ? "Thao tác" : "Action"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--socivi-border)]">
              {data.providers.map((p) => (
                <tr key={p.providerId}>
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-[var(--socivi-text)]">{p.displayName}</div>
                    <div className="text-[11px] text-[var(--socivi-text-muted)]">{p.officialApi}</div>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-[var(--socivi-text-muted)]">
                    {p.pkceSupported ? "PKCE S256" : "State"} · {p.appReviewRequired ? "Review req." : "Standard"}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] font-semibold text-[var(--socivi-text)]">{p.status}</td>
                  <td className="py-2.5">
                    <SociviButton variant="secondary" size="sm" onClick={() => void startOAuth(p.providerId)}>
                      {lang === "vi" ? "Kiểm tra OAuth" : "Start OAuth"}
                    </SociviButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SociviCard>
  );
}

// ─── MP90: Content Master Sync 2.0 (ExcelJS + Unlimited Rows + Rollback) ───
interface SyncResult {
  dryRun: boolean;
  batchId: string | null;
  totalRows: number;
  processedAllRows: boolean;
  summary: { create: number; update: number; skip: number; protected: number; duplicateInBatch: number; invalid: number };
}

export function SociviV28SyncPanel({ workspaceId, lang, onSynced }: { workspaceId: string; lang: "vi" | "en"; onSynced?: () => void }) {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [fileName, setFileName] = useState("");
  const [conflictMode, setConflictMode] = useState<"protect_approved" | "skip_existing" | "update_drafts">("protect_approved");
  const [result, setResult] = useState<SyncResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null);
    try {
      const parsed = await readSpreadsheetFileRows(file);
      setRows(parsed);
      setFileName(file.name);
      setResult(null);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Could not parse spreadsheet.");
    }
  };

  const runSync = async (dryRun: boolean) => {
    if (rows.length === 0) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/socivi/v28/content-master/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
        body: JSON.stringify({ rows, conflictMode, dryRun, page: 1, pageSize: 50 }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as SyncResult;
      setResult(json);
      if (!dryRun) onSynced?.();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Sync failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SociviCard>
      <SociviSectionHeader
        title={lang === "vi" ? "Đồng bộ Content Master 2.0 (ExcelJS · Không giới hạn 200 dòng)" : "Content Master Sync 2.0 (ExcelJS · Full Dataset)"}
        description={
          lang === "vi"
            ? "Đọc .xlsx / .csv an toàn · Bảo vệ bài đã duyệt & đã đăng · Có rollback theo lô"
            : "Secure .xlsx / .csv ingestion · Protects approved & published posts · Full batch rollback"
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Conflict resolution mode"
              value={conflictMode}
              onChange={(e) => setConflictMode(e.target.value as typeof conflictMode)}
              className="socivi-input rounded-md px-2.5 py-1.5 text-xs"
            >
              <option value="protect_approved">protect_approved</option>
              <option value="skip_existing">skip_existing</option>
              <option value="update_drafts">update_drafts</option>
            </select>
            <SociviButton variant="secondary" size="sm" onClick={() => void runSync(true)} disabled={busy || rows.length === 0}>
              {lang === "vi" ? "Xem trước" : "Preview"}
            </SociviButton>
            <SociviButton variant="primary" size="sm" onClick={() => void runSync(false)} disabled={busy || rows.length === 0}>
              {lang === "vi" ? "Đồng bộ" : "Apply Sync"}
            </SociviButton>
          </div>
        }
      />

      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[var(--socivi-border-strong)] px-3 py-2 font-medium text-[var(--socivi-text)] hover:bg-[var(--socivi-surface-muted)]">
          <UploadCloud className="h-4 w-4" />
          <span>{lang === "vi" ? "Chọn file .xlsx hoặc .csv" : "Choose .xlsx or .csv"}</span>
          <input type="file" accept=".xlsx,.csv" className="hidden" onChange={(e) => void handleFile(e)} />
        </label>
        {fileName && (
          <span className="font-mono tabular-nums text-[var(--socivi-text-muted)]">
            {fileName} · {rows.length} rows
          </span>
        )}
      </div>

      {err && <div className="mt-3"><SociviErrorState message={err} /></div>}

      {result && (
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--socivi-border)] pt-3 text-xs sm:grid-cols-6">
          <div><div className="text-[var(--socivi-text-muted)]">CREATE</div><div className="font-mono text-sm font-semibold tabular-nums text-[var(--socivi-text)]">{result.summary.create}</div></div>
          <div><div className="text-[var(--socivi-text-muted)]">UPDATE</div><div className="font-mono text-sm font-semibold tabular-nums text-[var(--socivi-text)]">{result.summary.update}</div></div>
          <div><div className="text-[var(--socivi-text-muted)]">SKIP</div><div className="font-mono text-sm font-semibold tabular-nums text-[var(--socivi-text)]">{result.summary.skip}</div></div>
          <div><div className="text-[var(--socivi-text-muted)]">PROTECTED</div><div className="font-mono text-sm font-semibold tabular-nums text-[var(--socivi-text)]">{result.summary.protected}</div></div>
          <div><div className="text-[var(--socivi-text-muted)]">DUPLICATE</div><div className="font-mono text-sm font-semibold tabular-nums text-[var(--socivi-text)]">{result.summary.duplicateInBatch}</div></div>
          <div><div className="text-[var(--socivi-text-muted)]">INVALID</div><div className="font-mono text-sm font-semibold tabular-nums text-[var(--socivi-text)]">{result.summary.invalid}</div></div>
        </div>
      )}
    </SociviCard>
  );
}

// ─── MP92: Intelligent AI Content Factory (Gemini Server-Side + Draft-Only) ──
interface V28AiDraft {
  source: "GEMINI_LIVE" | "LOCAL_TEMPLATE_FALLBACK";
  brandName: string;
  captionVi: string;
  captionEn: string;
  imagePrompt: string;
  videoScript: string[];
  qualityChecks: { flaggedProhibitedClaims: string[]; maxSimilarityWithExisting: number; duplicateRisk: boolean };
}

export function SociviV28AiFactoryPanel({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [topic, setTopic] = useState("Câu chuyện rang cà phê đặc sản mùa mới");
  const [draft, setDraft] = useState<V28AiDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/socivi/v28/ai-factory/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
        body: JSON.stringify({ topic }),
      });
      const json = (await res.json()) as V28AiDraft & { error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setDraft(json);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Draft generation failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SociviCard>
      <SociviSectionHeader
        title={lang === "vi" ? "Xưởng Nội dung AI Thông minh (V2.8 · Gemini Server-Side)" : "Intelligent AI Content Factory (V2.8 · Server-Side Gemini)"}
        description={
          lang === "vi"
            ? "Phân biệt rõ GEMINI_LIVE và LOCAL_TEMPLATE_FALLBACK · Kiểm tra trùng lặp & từ cấm Brand DNA · Luôn ở trạng thái nháp"
            : "Clearly separates GEMINI_LIVE from LOCAL_TEMPLATE_FALLBACK · Duplicate & Brand DNA claim checks · Always draft-only"
        }
      />

      <div className="mt-4 flex flex-wrap gap-2">
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="socivi-input min-w-[240px] flex-1 rounded-md px-3 py-2 text-xs"
        />
        <SociviButton variant="accent" size="sm" onClick={() => void run()} disabled={busy || !topic.trim()}>
          <Sparkles className="h-3.5 w-3.5" />
          <span>{lang === "vi" ? "Tạo bản nháp AI" : "Generate AI Draft"}</span>
        </SociviButton>
      </div>

      {err && <div className="mt-3"><SociviErrorState message={err} /></div>}
      {draft && (
        <div className="mt-4 space-y-2.5 rounded-md border border-[var(--socivi-border)] p-4 text-xs">
          <div className="flex flex-wrap justify-between gap-2 font-mono text-[11px] tabular-nums text-[var(--socivi-text-muted)]">
            <span>source: {draft.source}</span>
            <span>similarity: {(draft.qualityChecks.maxSimilarityWithExisting * 100).toFixed(0)}%</span>
          </div>
          <div><strong className="text-[var(--socivi-text)]">VI:</strong> <span className="text-[var(--socivi-text-muted)]">{draft.captionVi}</span></div>
          <div><strong className="text-[var(--socivi-text)]">EN:</strong> <span className="text-[var(--socivi-text-muted)]">{draft.captionEn}</span></div>
          <div><strong className="text-[var(--socivi-text)]">Image Prompt:</strong> <span className="text-[var(--socivi-text-muted)]">{draft.imagePrompt}</span></div>
        </div>
      )}
    </SociviCard>
  );
}

// ─── MP95: Workflow Studio 3.0 Dry-Run Runner ───────────────────────────────
export function SociviV28WorkflowDryRunPanel({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [trace, setTrace] = useState<{ finalStatus: string; steps: Array<{ index: number; node: string; status: string; detail: string }> } | null>(null);
  const [busy, setBusy] = useState(false);

  const runDry = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/socivi/v28/workflows/dry-run", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
        body: JSON.stringify({
          workflowName: "Standard Approval-Gated Publish",
          mode: "template",
          nodes: ["Trigger", "AI Generate", "Condition", "Approval", "Schedule", "Publish", "Analytics"],
          dryRun: true,
        }),
      });
      if (res.ok) setTrace(await res.json());
    } finally {
      setBusy(false);
    }
  };

  return (
    <SociviCard>
      <SociviSectionHeader
        title={lang === "vi" ? "Chạy thử Workflow (Dry-Run · Không tác động ngoài)" : "Workflow Dry-Run Runner (Zero Side Effects)"}
        description={
          lang === "vi"
            ? "Xác thực từng bước thực thi & cổng dừng phê duyệt trước khi bật tự động hóa thật"
            : "Traces node-by-node execution and approval gate pause before enabling live automation"
        }
        actions={
          <SociviButton variant="primary" size="sm" onClick={() => void runDry()} disabled={busy}>
            <Play className="h-3.5 w-3.5" />
            <span>{lang === "vi" ? "Chạy thử" : "Run Dry-Run"}</span>
          </SociviButton>
        }
      />

      {trace && (
        <div className="mt-4 space-y-2 text-xs">
          <div className="font-mono text-[11px] font-semibold text-[var(--socivi-text)]">finalStatus: {trace.finalStatus}</div>
          <ol className="divide-y divide-[var(--socivi-border)]">
            {trace.steps.map((s) => (
              <li key={s.index} className="flex flex-wrap justify-between gap-2 py-1.5 text-[11px]">
                <span className="font-mono text-[var(--socivi-text)]">{s.index}. {s.node} → {s.status}</span>
                <span className="text-[var(--socivi-text-muted)]">{s.detail}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </SociviCard>
  );
}
