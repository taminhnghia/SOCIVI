/**
 * SOCIVI V2.9.0-rc.1 — Enterprise Operations & Production Reliability UI Panels (MP101–MP115).
 * Design system: flat Navy #101C35, Teal #2DD4BF, Indigo #6366F1, Light #F8FAFC.
 * Zero gradients, zero static pills/badges, tabular-nums on numeric readouts, VI/EN bilingual.
 */
import React, { useEffect, useState } from "react";
import { RefreshCw, Play, CheckCircle2, ShieldCheck, KeyRound, Activity } from "lucide-react";

interface Props {
  workspaceId: string;
  lang: "vi" | "en";
}

function v29Headers(workspaceId: string) {
  return {
    "Content-Type": "application/json",
    "x-workspace-id": workspaceId,
  };
}

// ─── 1. Enterprise Operations, Persistence, RBAC & Pilots (MP101/102/112/114) ─
export function SociviV29EnterpriseOpsPanel({ workspaceId, lang }: Props) {
  const [health, setHealth] = useState<{
    version: string;
    persistence: { backend: string; durable: boolean; cloudFirestoreActive: boolean; collections: string[]; configurationWarning: string | null };
    geminiModel: string;
    geminiConfigured: boolean;
  } | null>(null);
  const [report, setReport] = useState<{
    contentVolume: number;
    publishedCount: number;
    publishSuccessRate: number | null;
    operations: { failedPublishingJobs: number; confirmationPendingJobs: number; pendingApprovals: number; workflowRunsTotal: number; aiRequests: number; storageUsedBytes: number };
  } | null>(null);
  const [pilots, setPilots] = useState<{
    roar: { name: string; taglineVi: string; taglineEn: string; series: string[]; officialScheduleLoaded: boolean };
    onboardingSteps: string[];
  } | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [hRes, rRes, pRes] = await Promise.all([
        fetch("/api/socivi/v29/health", { headers: v29Headers(workspaceId) }),
        fetch("/api/socivi/v29/reports/operations", { headers: v29Headers(workspaceId) }),
        fetch("/api/socivi/v29/pilots", { headers: v29Headers(workspaceId) }),
      ]);
      if (hRes.ok) setHealth(await hRes.json());
      if (rRes.ok) setReport(await rRes.json());
      if (pRes.ok) setPilots(await pRes.json());
      if (!hRes.ok || !rRes.ok) setError(lang === "vi" ? "Không thể tải đầy đủ dữ liệu V2.9." : "Unable to load all V2.9 metrics.");
    } catch {
      setError(lang === "vi" ? "Lỗi kết nối API V2.9." : "Network error reaching V2.9 API.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [workspaceId]);

  const handleBackup = async () => {
    setBackupMsg(null);
    const res = await fetch("/api/socivi/v29/persistence/backup", { method: "POST", headers: v29Headers(workspaceId) });
    if (res.ok) {
      const data = await res.json();
      setBackupMsg(
        lang === "vi"
          ? `Đã tạo bản sao lưu ${data.backup?.backupId} (đã ẩn ${data.backup?.redactedSecretCount ?? 0} trường nhạy cảm).`
          : `Created backup ${data.backup?.backupId} (${data.backup?.redactedSecretCount ?? 0} sensitive fields redacted).`,
      );
    }
  };

  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#101C35]">
            <ShieldCheck className="h-4 w-4 text-[#2DD4BF]" />
            {lang === "vi" ? "Vận hành Doanh nghiệp & Độ tin cậy (V2.9)" : "Enterprise Operations & Reliability (V2.9)"}
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            {health
              ? `${health.version} · ${health.persistence.backend} · ${health.persistence.collections.length} ${lang === "vi" ? "bảng dữ liệu" : "collections"} · ${health.geminiModel}`
              : lang === "vi"
                ? "Đang tải trạng thái hệ thống..."
                : "Loading runtime status..."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleBackup()}
            className="whitespace-nowrap rounded-md border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#101C35] hover:bg-slate-100"
          >
            {lang === "vi" ? "Sao lưu an toàn" : "Create Redacted Backup"}
          </button>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#101C35] px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {lang === "vi" ? "Làm mới" : "Refresh"}
          </button>
        </div>
      </div>

      {error && <div className="text-xs text-red-700">{error}</div>}
      {backupMsg && <div className="text-xs text-teal-800">{backupMsg}</div>}
      {health?.persistence.configurationWarning && (
        <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-700">
          {health.persistence.configurationWarning}
        </div>
      )}

      {report && (
        <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-4 lg:grid-cols-6">
          <div>
            <div className="text-slate-500">{lang === "vi" ? "Nội dung" : "Content"}</div>
            <div className="mt-1 font-mono text-base font-semibold text-[#101C35] tabular-nums">{report.contentVolume}</div>
          </div>
          <div>
            <div className="text-slate-500">{lang === "vi" ? "Đã đăng" : "Published"}</div>
            <div className="mt-1 font-mono text-base font-semibold text-[#101C35] tabular-nums">{report.publishedCount}</div>
          </div>
          <div>
            <div className="text-slate-500">{lang === "vi" ? "Tỷ lệ thành công" : "Success Rate"}</div>
            <div className="mt-1 font-mono text-base font-semibold text-[#101C35] tabular-nums">
              {report.publishSuccessRate === null ? "—" : `${report.publishSuccessRate}%`}
            </div>
          </div>
          <div>
            <div className="text-slate-500">{lang === "vi" ? "Chờ đối soát" : "Confirmation Pending"}</div>
            <div className="mt-1 font-mono text-base font-semibold text-[#101C35] tabular-nums">{report.operations.confirmationPendingJobs}</div>
          </div>
          <div>
            <div className="text-slate-500">{lang === "vi" ? "Chờ duyệt" : "Pending Approvals"}</div>
            <div className="mt-1 font-mono text-base font-semibold text-[#101C35] tabular-nums">{report.operations.pendingApprovals}</div>
          </div>
          <div>
            <div className="text-slate-500">{lang === "vi" ? "Lỗi Dead-Letter" : "Dead-Letter"}</div>
            <div className="mt-1 font-mono text-base font-semibold text-[#101C35] tabular-nums">{report.operations.failedPublishingJobs}</div>
          </div>
        </div>
      )}

      {pilots && (
        <div className="border-t border-slate-100 pt-3 text-xs text-slate-600">
          <div className="font-semibold text-[#101C35]">
            {pilots.roar.name} — {lang === "vi" ? pilots.roar.taglineVi : pilots.roar.taglineEn}
          </div>
          <div className="mt-1">
            {pilots.roar.series.join(" · ")} — {pilots.roar.officialScheduleLoaded ? "Loaded" : lang === "vi" ? "Chưa nhập lịch chính thức (tách biệt dữ liệu mẫu)" : "Official schedule not loaded (demo isolated)"}
          </div>
        </div>
      )}
    </section>
  );
}

// ─── 2. OAuth Key Rotation & 7-State Provider Matrix (MP103) ────────────────
export function SociviV29OAuthAndVaultPanel({ workspaceId, lang }: Props) {
  const [data, setData] = useState<{
    vaultKeyId: string;
    encryptionKeyPersistent: boolean;
    connectedTotal: number;
    providers: Array<{ providerId: string; displayName: string; officialApi: string; pkceSupported: boolean; status: string }>;
  } | null>(null);
  const [rotateMsg, setRotateMsg] = useState<string | null>(null);

  const load = async () => {
    const res = await fetch("/api/socivi/v29/connections", { headers: v29Headers(workspaceId) });
    if (res.ok) setData(await res.json());
  };

  useEffect(() => {
    void load();
  }, [workspaceId]);

  const handleRotate = async () => {
    const res = await fetch("/api/socivi/v29/connections/rotate-keys", { method: "POST", headers: v29Headers(workspaceId) });
    if (res.ok) {
      const json = await res.json();
      setRotateMsg(
        lang === "vi"
          ? `Đã xoay khóa (${json.activeKeyId}): ${json.rotatedCount}/${json.totalChecked} thông tin xác thực.`
          : `Rotated keys (${json.activeKeyId}): ${json.rotatedCount}/${json.totalChecked} credentials.`,
      );
      void load();
    }
  };

  return (
    <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#101C35]">
            <KeyRound className="h-4 w-4 text-[#6366F1]" />
            {lang === "vi" ? "OAuth 7 nền tảng & Xoay khóa mã hóa (V2.9)" : "OAuth Provider Center & Key Rotation (V2.9)"}
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            {data
              ? `Key ID: ${data.vaultKeyId} · ${data.encryptionKeyPersistent ? (lang === "vi" ? "Khóa bền vững" : "Persistent key") : lang === "vi" ? "Khóa tạm thời (cần cấu hình production)" : "Ephemeral key (configure env for prod)"} · ${data.connectedTotal} ${lang === "vi" ? "tài khoản đã xác minh" : "verified connected"}`
              : "—"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRotate()}
          className="whitespace-nowrap rounded-md border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#101C35] hover:bg-slate-100"
        >
          {lang === "vi" ? "Xoay khóa mã hóa" : "Rotate Keys"}
        </button>
      </div>
      {rotateMsg && <div className="text-xs text-teal-800">{rotateMsg}</div>}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 pr-3 font-medium">{lang === "vi" ? "Nền tảng" : "Provider"}</th>
              <th className="py-2 pr-3 font-medium">API</th>
              <th className="py-2 pr-3 font-medium">PKCE</th>
              <th className="py-2 font-medium">{lang === "vi" ? "Trạng thái thực tế" : "Honest Status"}</th>
            </tr>
          </thead>
          <tbody>
            {(data?.providers ?? []).map((p) => (
              <tr key={p.providerId} className="border-b border-slate-100 last:border-0">
                <td className="py-2 pr-3 font-medium text-[#101C35]">{p.displayName}</td>
                <td className="py-2 pr-3 text-slate-600">{p.officialApi}</td>
                <td className="py-2 pr-3 font-mono text-slate-600">{p.pkceSupported ? "S256" : "state-only"}</td>
                <td className="py-2 font-mono text-slate-700">{p.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ─── 3. Durable Workflow Engine 4.0 Checkpoint Runner (MP109) ───────────────
export function SociviV29WorkflowEnginePanel({ workspaceId, lang }: Props) {
  const [runs, setRuns] = useState<Array<{ runId: string; workflowName: string; status: string; currentIndex: number; nodes: string[] }>>([]);
  const [name, setName] = useState("ROAR Content Pipeline V2.9");

  const loadRuns = async () => {
    const res = await fetch("/api/socivi/v29/workflows/runs", { headers: v29Headers(workspaceId) });
    if (res.ok) {
      const json = await res.json();
      setRuns(json.runs ?? []);
    }
  };

  useEffect(() => {
    void loadRuns();
  }, [workspaceId]);

  const startRun = async () => {
    await fetch("/api/socivi/v29/workflows/runs", {
      method: "POST",
      headers: v29Headers(workspaceId),
      body: JSON.stringify({
        workflowName: name,
        nodes: ["TRIGGER", "AI_GENERATE", "APPROVAL", "MEDIA", "PUBLISH", "REPORT"],
        dryRun: true,
      }),
    });
    void loadRuns();
  };

  const approveResume = async (runId: string) => {
    await fetch(`/api/socivi/v29/workflows/runs/${encodeURIComponent(runId)}/approve-resume`, {
      method: "POST",
      headers: v29Headers(workspaceId),
      body: JSON.stringify({ approver: "operator" }),
    });
    void loadRuns();
  };

  return (
    <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#101C35]">
            <Activity className="h-4 w-4 text-[#6366F1]" />
            {lang === "vi" ? "Workflow Engine 4.0 (Lưu điểm khôi phục)" : "Workflow Engine 4.0 (Persistent Checkpoints)"}
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            TRIGGER · SCHEDULE · IMPORT · AI_GENERATE · CONDITION · TRANSFORM · APPROVAL · MEDIA · PUBLISH · NOTIFICATION · WEBHOOK · REPORT
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label={lang === "vi" ? "Tên quy trình" : "Workflow name"}
            className="w-48 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-[#101C35]"
          />
          <button
            type="button"
            onClick={() => void startRun()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#6366F1] px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-600"
          >
            <Play className="h-3.5 w-3.5" />
            {lang === "vi" ? "Chạy thử nghiệm" : "Run Dry-Run"}
          </button>
        </div>
      </div>

      {runs.length === 0 ? (
        <div className="text-xs text-slate-500">
          {lang === "vi" ? "Chưa có lần chạy nào. Nhấn Chạy thử nghiệm để kiểm tra điểm dừng Approval." : "No persistent runs yet. Start a dry-run to test the durable Approval checkpoint."}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border-t border-slate-100 text-xs">
          {runs.slice(0, 6).map((r) => (
            <div key={r.runId} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div>
                <span className="font-medium text-[#101C35]">{r.workflowName}</span>
                <span className="mx-2 text-slate-300">·</span>
                <span className="font-mono text-slate-600">{r.status}</span>
                <span className="mx-2 text-slate-300">·</span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {Math.min(r.currentIndex + 1, r.nodes.length)}/{r.nodes.length}
                </span>
              </div>
              {r.status === "WAITING_APPROVAL" && (
                <button
                  type="button"
                  onClick={() => void approveResume(r.runId)}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-[#101C35] px-2.5 py-1 text-xs font-medium text-[#2DD4BF] hover:bg-slate-800"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {lang === "vi" ? "Duyệt & Tiếp tục" : "Approve & Resume"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
