/**
 * SOCIVI V2.12 RC (MP171–MP185) — Customer Zero 3-Step Workspace Hub.
 *
 * Non-technical, flat, bilingual (pure VI / pure EN) operational front door:
 * - Zero tokens, secrets, or technical credentials shown in UI.
 * - 4 actionable dashboard cards + 3-step workflow with ONE primary button per step.
 * - One-time onboarding modal (Workspace/Brand/CIP -> Google Drive/Sheets R/W -> Meta Page + Cadence + Dry-run).
 * - Separate collapsed Admin Advanced panel (ordering policy, 150/day quota, multiplatform contract,
 *   7–14 day metrics, sanitized fixture probe).
 */
import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FolderSync,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import type { SociviV2SharedProps } from "../types";
import { getMemberBearerAuthHeader } from "../../utils/rbacAuth";
import {
  V2Banner,
  V2Card,
  V2Modal,
  V2StatCard,
  V2StatusText,
  v2BtnPrimary,
  v2BtnSecondary,
} from "./V2Primitives";

interface CzOverview {
  version: string;
  workspaceId: string;
  billingEnabled: boolean;
  onboarding: {
    step1BrandSelected: boolean;
    step2DriveSheetsConfigured: boolean;
    step2ReadWriteVerified: boolean;
    step3MetaPageSelected: boolean;
    step3MetaOAuthVerified: boolean;
    dryRunMode: boolean;
    livePublishEnabled: boolean;
    postsPerDay: number;
    timezone: string;
    slotTimesLocal: string[];
    orderingPolicyId: "standard_01_02_03" | "reversed_upload_pilot" | "reversed_attached_pilot";
    channelKillSwitch: boolean;
    cipVersion: string;
    brandId: string;
    selectedChannelName: string;
    expectedCanonicalPageId: string;
    googleSheetUrl: string;
    googleDriveFolderUrl: string;
  };
  cards: {
    missingAssets: number;
    pendingApproval: number;
    upcomingScheduled: number;
    publishedVerified: number;
    pendingReconciliation: number;
  };
  steps: {
    step1Import: { ready: number; missing: number };
    step2Approve: { approved: number; scheduled: number };
    step3Verify: { published: number; uncertain: number; sheetWritebackPending: number };
  };
  blockers: Array<{ code: string; step: 1 | 2 | 3; messageVi: string; messageEn: string }>;
  quota: {
    dateKey: string;
    attemptsUsed: number;
    effectiveLimit: number;
    pausedUntilReset: boolean;
    resetAtUtc: string;
  };
  orderingPolicy: {
    policyId: string;
    version: string;
    providerUploadOrder: number[];
    attachedMediaOrder: number[];
    provenOnLivePage: boolean;
    notes: string;
  };
}

interface CzPlatformSpec {
  platformId: string;
  displayName: string;
  mode: string;
  honestNoteVi: string;
  honestNoteEn: string;
}

interface CzMetrics {
  sampleCount: number;
  avgChannelSetupMinutes: number | null;
  avgMinutesPerPost: number | null;
  assetSyncSuccessRate: number | null;
  verifiedPostsCount: number;
  duplicateOrCrossTenantIncidents: number;
  avgRecoveryMinutes: number | null;
  recordedCostUsd: number | null;
}

interface CzWorkflowStep {
  stepNumber: number;
  stepId: string;
  titleVi: string;
  titleEn: string;
  status: "pending" | "in_progress" | "completed" | "failed" | "blocked";
  updatedAt: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  verificationResult: string | null;
  evidenceRef: string | null;
  errorSummary: string | null;
}

interface CzWorkflowState {
  completedCount: number;
  totalSteps: number;
  lastActorEmail: string | null;
  steps: CzWorkflowStep[];
}

interface CzDurabilityReport {
  overallStatus: "READY_FOR_PILOT" | "CONFIGURATION_REQUIRED";
  persistence: {
    backend: string;
    durable: boolean;
    firestoreActive: boolean;
    coldStartSafe: boolean;
    vercelTmpReliance: boolean;
    status: string;
  };
  mediaStorage: {
    status: string;
    configuredDurableAdapters: string[];
  };
  queueAndWorker: {
    totalJobs: number;
    deadLetter: number;
    confirmationPending: number;
    sheetWritebackPending: number;
    idempotencyRecordsCount: number;
    schedulerHeartbeat: { recorded: boolean; lastExecutionAt: string | null; runtimeVerified: boolean };
  };
}

interface CzGoogleOAuthStatus {
  status: string;
  connected: boolean;
  configured: boolean;
  hasRefreshToken: boolean;
  missingEnvVars?: string[];
}

interface CzMediaAdaptersStatus {
  status: "READY" | "CONFIGURATION_REQUIRED";
  productionCloudReady: boolean;
}

interface CzRoarSummary {
  brandId: string;
  cipVersion: string;
  cadencePolicy: {
    postsPerDayRange: [number, number];
    videosPerDayRange: [number, number];
    imageOrderRule: string;
  };
  counts: {
    totalItems: number;
    bilingualComplete: number;
    approvedCount: number;
    scheduledCount: number;
    threeImageReady: number;
  };
}

interface CzRegistryResponse {
  ok: boolean;
  totalPages: number;
  totalChannels?: number;
  verifiedDestinations?: number;
  missingDestinations?: number;
  customerZeroPilotPageId: string;
  protectedPublishedCodes: string[];
  manualHoldCodes: string[];
  autoLivePublish: boolean;
  platformPriorityMatrix?: Array<{
    phase: 1 | 2 | 3 | 4;
    platformId: string;
    displayName: string;
    supportedFormats: string[];
    status: string;
  }>;
  channels: Array<{
    channelKey: string;
    canonicalPageId: string;
    displayName: string;
    isCustomerZeroPilot: boolean;
  }>;
}

interface CzOperationsDigest {
  ok: boolean;
  timezone: string;
  scheduleSlotsIct: string[];
  autoSent: boolean;
  channels: {
    total: number;
    verifiedDestinations: number;
    missingDestinations: number;
  };
  counts: {
    publishedVerified: number;
    needsVisualReview: number;
    providerUncertain: number;
    hold: number;
    mediaChanged: number;
    writebackPending: number;
    answerCommentsPending: number;
  };
}

interface CzV3CapabilitiesResponse {
  ok: boolean;
  version: string;
  payosWebhookConfigured?: boolean;
  billingEnabled: boolean;
  autoLivePublish: boolean;
  channels: Array<{
    channelId: string;
    displayName: string;
    publishing: string;
    inboundInbox: string;
    outboundFollowup: string;
    consentTracking: string;
  }>;
}

interface CzReadyResponse {
  status?: string;
  ready?: boolean;
  checks?: Record<string, { status?: string; detail?: string }>;
}

function makeRequestNonce(): string {
  return `cz_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export const V2CustomerZeroHub: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, workspaceNamespace, onNavigateV2, onNotify } = ctx;
  const authHeaders = () => ({
    "x-workspace-id": workspaceNamespace || "roar-coffee-pilot",
    ...getMemberBearerAuthHeader(),
  });
  const mutationHeaders = () => ({
    ...authHeaders(),
    "Content-Type": "application/json",
    "x-request-nonce": makeRequestNonce(),
  });

  const [overview, setOverview] = useState<CzOverview | null>(null);
  const [platforms, setPlatforms] = useState<CzPlatformSpec[]>([]);
  const [metrics, setMetrics] = useState<CzMetrics | null>(null);
  const [workflow, setWorkflow] = useState<CzWorkflowState | null>(null);
  const [durability, setDurability] = useState<CzDurabilityReport | null>(null);
  const [googleOAuth, setGoogleOAuth] = useState<CzGoogleOAuthStatus | null>(null);
  const [mediaStatus, setMediaStatus] = useState<CzMediaAdaptersStatus | null>(null);
  const [roarSummary, setRoarSummary] = useState<CzRoarSummary | null>(null);
  const [registry, setRegistry] = useState<CzRegistryResponse | null>(null);
  const [digest, setDigest] = useState<CzOperationsDigest | null>(null);
  const [v3Caps, setV3Caps] = useState<CzV3CapabilitiesResponse | null>(null);
  const [readyProbe, setReadyProbe] = useState<CzReadyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "warning" | "error"; text: string } | null>(null);

  const authErrorText = (status: number, fallback: string) => {
    if (status === 401) {
      return lang === "vi"
        ? "Vui lòng đăng nhập tài khoản Owner, Admin hoặc Manager để thực hiện thao tác này."
        : "Please sign in with an Owner, Admin, or Manager account to perform this action.";
    }
    if (status === 403) {
      return lang === "vi"
        ? "Tài khoản hiện tại không có quyền thực hiện thao tác này."
        : "Your current role does not have permission for this action.";
    }
    return fallback;
  };

  // Onboarding form state (never stores tokens or secrets)
  const [brandId, setBrandId] = useState("default");
  const [cipVersion, setCipVersion] = useState("v1.0");
  const [channelName, setChannelName] = useState("");
  const [canonicalPageId, setCanonicalPageId] = useState("");
  const [sheetUrl, setSheetUrl] = useState("");
  const [folderUrl, setFolderUrl] = useState("");
  const [postsPerDay, setPostsPerDay] = useState(2);
  const [dryRunMode, setDryRunMode] = useState(true);
  const [orderingPolicyId, setOrderingPolicyId] = useState<
    "standard_01_02_03" | "reversed_upload_pilot" | "reversed_attached_pilot"
  >("standard_01_02_03");

  const loadData = async () => {
    setLoading(true);
    try {
      const headers = authHeaders();
      const wsId = encodeURIComponent(workspaceNamespace || "roar-coffee-pilot");
      const [ovRes, plRes, mtRes, wfRes, drRes, gRes, maRes, rsRes, regRes, digRes, capsRes, rdyRes] = await Promise.allSettled([
        fetch("/api/socivi/customer-zero/overview", { headers }),
        fetch("/api/socivi/customer-zero/platforms", { headers }),
        fetch("/api/socivi/customer-zero/metrics", { headers }),
        fetch("/api/socivi/customer-zero/workflow", { headers }),
        fetch("/api/socivi/customer-zero/readiness/durability", { headers }),
        fetch("/api/socivi/customer-zero/google/oauth/status", { headers }),
        fetch("/api/socivi/customer-zero/media/adapters", { headers }),
        fetch("/api/socivi/customer-zero/roar/summary", { headers }),
        fetch("/api/socivi/customer-zero/registry/channels", { headers }),
        fetch("/api/socivi/customer-zero/operations/digest", { headers }),
        fetch("/api/socivi/v3/capabilities", { headers }),
        fetch(`/api/ready?workspaceId=${wsId}`, { headers }),
      ]);
      if (ovRes.status === "fulfilled" && ovRes.value.ok) {
        const data = (await ovRes.value.json()) as CzOverview;
        setOverview(data);
        setBrandId(data.onboarding.brandId || "default");
        setCipVersion(data.onboarding.cipVersion || "v1.0");
        setChannelName(data.onboarding.selectedChannelName || "");
        setCanonicalPageId(data.onboarding.expectedCanonicalPageId || "");
        setSheetUrl(data.onboarding.googleSheetUrl || "");
        setFolderUrl(data.onboarding.googleDriveFolderUrl || "");
        setPostsPerDay(data.onboarding.postsPerDay || 2);
        setDryRunMode(data.onboarding.dryRunMode !== false);
        setOrderingPolicyId(data.onboarding.orderingPolicyId || "standard_01_02_03");
      }
      if (plRes.status === "fulfilled" && plRes.value.ok) {
        const data = (await plRes.value.json()) as { platforms?: CzPlatformSpec[] };
        setPlatforms(data.platforms ?? []);
      }
      if (mtRes.status === "fulfilled" && mtRes.value.ok) {
        const data = (await mtRes.value.json()) as CzMetrics;
        setMetrics(data);
      }
      if (wfRes.status === "fulfilled" && wfRes.value.ok) {
        const data = (await wfRes.value.json()) as { workflow?: CzWorkflowState };
        if (data.workflow) setWorkflow(data.workflow);
      }
      if (drRes.status === "fulfilled" && drRes.value.ok) {
        const data = (await drRes.value.json()) as { report?: CzDurabilityReport };
        if (data.report) setDurability(data.report);
      }
      if (gRes.status === "fulfilled" && gRes.value.ok) {
        setGoogleOAuth((await gRes.value.json()) as CzGoogleOAuthStatus);
      }
      if (maRes.status === "fulfilled" && maRes.value.ok) {
        setMediaStatus((await maRes.value.json()) as CzMediaAdaptersStatus);
      }
      if (rsRes.status === "fulfilled" && rsRes.value.ok) {
        setRoarSummary((await rsRes.value.json()) as CzRoarSummary);
      }
      if (regRes.status === "fulfilled" && regRes.value.ok) {
        setRegistry((await regRes.value.json()) as CzRegistryResponse);
      }
      if (digRes.status === "fulfilled" && digRes.value.ok) {
        setDigest((await digRes.value.json()) as CzOperationsDigest);
      }
      if (capsRes.status === "fulfilled" && capsRes.value.ok) {
        setV3Caps((await capsRes.value.json()) as CzV3CapabilitiesResponse);
      }
      if (rdyRes.status === "fulfilled") {
        // /api/ready intentionally returns 503 when checks are CONFIGURATION_REQUIRED
        const data = (await rdyRes.value.json().catch(() => null)) as CzReadyResponse | null;
        if (data) setReadyProbe(data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [workspaceNamespace]);

  const saveOnboarding = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/socivi/customer-zero/onboarding", {
        method: "PUT",
        headers: mutationHeaders(),
        body: JSON.stringify({
          brandId,
          cipVersion,
          selectedChannelName: channelName,
          expectedCanonicalPageId: canonicalPageId,
          googleSheetUrl: sheetUrl,
          googleDriveFolderUrl: folderUrl,
          postsPerDay,
          dryRunMode,
          livePublishEnabled: false,
          orderingPolicyId,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFeedback({
          tone: "error",
          text: authErrorText(res.status, data.error || (lang === "vi" ? "Không thể lưu cấu hình." : "Could not save onboarding settings.")),
        });
        return;
      }
      setFeedback({
        tone: "success",
        text: lang === "vi" ? "Đã lưu cấu hình an toàn (chế độ dry-run)." : "Onboarding settings saved safely (dry-run mode).",
      });
      onNotify(lang === "vi" ? "Đã lưu thiết lập kênh." : "Channel setup saved.");
      setWizardOpen(false);
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const testGoogleAccess = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/socivi/customer-zero/google/test-access", {
        method: "POST",
        headers: mutationHeaders(),
        body: JSON.stringify({ sheetUrl, driveFolderUrl: folderUrl }),
      });
      if (!res.ok) {
        setFeedback({
          tone: "error",
          text: authErrorText(res.status, lang === "vi" ? "Không thể kiểm tra nguồn Google." : "Could not test Google access."),
        });
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; messageVi?: string; messageEn?: string };
      setFeedback({
        tone: data.ok ? "success" : "warning",
        text: (lang === "vi" ? data.messageVi : data.messageEn) || "Google access checked.",
      });
    } finally {
      setBusy(false);
    }
  };

  const retryWritebackOnly = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/socivi/customer-zero/google/retry-writeback", {
        method: "POST",
        headers: mutationHeaders(),
      });
      if (!res.ok) {
        setFeedback({
          tone: "error",
          text: authErrorText(res.status, lang === "vi" ? "Không thể thử ghi lại Sheet." : "Could not retry Sheet write-back."),
        });
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { attempted?: number; synced?: number; failed?: number };
      setFeedback({
        tone: (data.failed ?? 0) > 0 ? "warning" : "success",
        text:
          lang === "vi"
            ? `Chỉ thử ghi lại Sheet (không đăng lại): ${data.synced ?? 0}/${data.attempted ?? 0} thành công.`
            : `Sheet write-back retry only (no repost): ${data.synced ?? 0}/${data.attempted ?? 0} synced.`,
      });
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const toggleChannelPause = async () => {
    if (!overview) return;
    setBusy(true);
    try {
      const res = await fetch("/api/socivi/customer-zero/onboarding", {
        method: "PUT",
        headers: mutationHeaders(),
        body: JSON.stringify({ channelKillSwitch: !overview.onboarding.channelKillSwitch }),
      });
      if (!res.ok) {
        setFeedback({
          tone: "error",
          text: authErrorText(res.status, lang === "vi" ? "Không thể đổi trạng thái kênh." : "Could not toggle channel pause."),
        });
        return;
      }
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const runSanitizedFixtureCheck = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/socivi/customer-zero/fixtures/sanitized", {
        method: "POST",
        headers: mutationHeaders(),
      });
      if (!res.ok) {
        setFeedback({
          tone: "error",
          text: authErrorText(res.status, lang === "vi" ? "Cần quyền Owner/Admin." : "Owner/Admin permission required."),
        });
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        contentCount?: number;
        imageManifestCount?: number;
        projectCount?: number;
      };
      setFeedback({
        tone: "success",
        text:
          lang === "vi"
            ? `Dữ liệu mẫu ẩn danh: ${data.contentCount ?? 0} mã, ${data.imageManifestCount ?? 0} ảnh, ${data.projectCount ?? 0} dự án (không chứa ID thật).`
            : `Sanitized fixture verified: ${data.contentCount ?? 0} codes, ${data.imageManifestCount ?? 0} image manifests, ${data.projectCount ?? 0} projects (zero real IDs).`,
      });
    } finally {
      setBusy(false);
    }
  };

  const runBackupRestoreVerify = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/socivi/customer-zero/backup/verify", {
        method: "POST",
        headers: mutationHeaders(),
      });
      if (!res.ok) {
        setFeedback({
          tone: "error",
          text: authErrorText(res.status, lang === "vi" ? "Cần quyền Owner/Admin để kiểm tra sao lưu." : "Owner/Admin permission required to verify backup."),
        });
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        restoredCount?: number;
        exportedCount?: number;
        rawSecretsDetected?: number;
      };
      setFeedback({
        tone: data.ok ? "success" : "warning",
        text:
          lang === "vi"
            ? `Xác minh backup/restore cô lập: ${data.restoredCount ?? 0}/${data.exportedCount ?? 0} bản ghi, secret lộ: ${data.rawSecretsDetected ?? 0}.`
            : `Isolated backup/restore check: ${data.restoredCount ?? 0}/${data.exportedCount ?? 0} records, raw secrets: ${data.rawSecretsDetected ?? 0}.`,
      });
    } finally {
      setBusy(false);
    }
  };

  const runRoarBatchDryRun = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/socivi/customer-zero/roar/batch", {
        method: "POST",
        headers: mutationHeaders(),
        body: JSON.stringify({ dryRun: true, postsPerDay, videosPerDay: 2 }),
      });
      if (!res.ok) {
        setFeedback({
          tone: "error",
          text: authErrorText(res.status, lang === "vi" ? "Không thể chạy thử lô bài ROAR." : "Could not run ROAR batch dry-run."),
        });
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        eligibleCount?: number;
        rejectedCount?: number;
        shortageCount?: number;
      };
      setFeedback({
        tone: (data.rejectedCount ?? 0) > 0 ? "warning" : "success",
        text:
          lang === "vi"
            ? `Dry-run ROAR: đủ điều kiện ${data.eligibleCount ?? 0}, từ chối ${data.rejectedCount ?? 0}, khung trống ${data.shortageCount ?? 0} (không đăng thật).`
            : `ROAR dry-run: ${data.eligibleCount ?? 0} eligible, ${data.rejectedCount ?? 0} rejected, ${data.shortageCount ?? 0} empty slots (no live publish).`,
      });
    } finally {
      setBusy(false);
    }
  };

  const setupDoneCount = overview
    ? [
        overview.onboarding.step1BrandSelected,
        overview.onboarding.step2DriveSheetsConfigured,
        overview.onboarding.step3MetaPageSelected,
      ].filter(Boolean).length
    : 0;

  return (
    <div className="space-y-5">
      {/* Compact Setup Status & One-Time Onboarding Trigger */}
      <V2Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--v2-ink-subtle)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--v2-teal)]" />
              <span>
                {lang === "vi"
                  ? `Thiết lập 1 lần: ${setupDoneCount}/3 bước · Dry-run ${overview?.onboarding.dryRunMode !== false ? "BẬT" : "TẮT"}`
                  : `One-time setup: ${setupDoneCount}/3 steps · Dry-run ${overview?.onboarding.dryRunMode !== false ? "ON" : "OFF"}`}
              </span>
            </div>
            <h2 className="text-lg font-semibold text-[var(--v2-ink)]">
              {lang === "vi" ? "Quy trình vận hành 3 bước" : "3-Step Publishing Workflow"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void toggleChannelPause()} disabled={busy || !overview} className={v2BtnSecondary}>
              {overview?.onboarding.channelKillSwitch ? (
                <>
                  <PlayCircle className="h-3.5 w-3.5 text-[var(--v2-teal)]" />
                  {lang === "vi" ? "Mở lại kênh" : "Resume channel"}
                </>
              ) : (
                <>
                  <PauseCircle className="h-3.5 w-3.5 text-[var(--v2-warning)]" />
                  {lang === "vi" ? "Tạm dừng kênh" : "Pause channel"}
                </>
              )}
            </button>
            <button type="button" onClick={() => setWizardOpen(true)} className={v2BtnPrimary}>
              <Settings2 className="h-3.5 w-3.5" />
              {lang === "vi" ? "Thiết lập kênh" : "Setup channel"}
            </button>
          </div>
        </div>

        {feedback && <V2Banner tone={feedback.tone} message={feedback.text} />}

        {/* Plain-language blockers (no codes/tokens shown) */}
        {overview && overview.blockers.length > 0 && (
          <div className="space-y-2">
            {overview.blockers.slice(0, 3).map((b, i) => (
              <div
                key={`${b.code}_${i}`}
                className="flex items-start gap-2 rounded-lg border border-amber-300/60 bg-[var(--v2-warning-soft)] px-3 py-2 text-xs text-[var(--v2-ink)]"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--v2-warning)]" />
                <span>{lang === "vi" ? b.messageVi : b.messageEn}</span>
              </div>
            ))}
          </div>
        )}

        {/* 4 Essential Dashboard Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <V2StatCard
            label={lang === "vi" ? "Thiếu ảnh / tệp" : "Missing assets"}
            value={overview?.cards.missingAssets ?? 0}
            detail={lang === "vi" ? "Đang tạm giữ (HOLD)" : "Placed on HOLD"}
            tone={(overview?.cards.missingAssets ?? 0) > 0 ? "danger" : "default"}
            onClick={() => onNavigateV2("media")}
          />
          <V2StatCard
            label={lang === "vi" ? "Chờ duyệt" : "Pending approval"}
            value={overview?.cards.pendingApproval ?? 0}
            detail={lang === "vi" ? "Cần xác nhận trước đăng" : "Awaiting review"}
            tone={(overview?.cards.pendingApproval ?? 0) > 0 ? "warning" : "default"}
            onClick={() => onNavigateV2("content")}
          />
          <V2StatCard
            label={lang === "vi" ? "Lịch sắp tới" : "Upcoming schedule"}
            value={overview?.cards.upcomingScheduled ?? 0}
            detail={`${overview?.onboarding.postsPerDay ?? 2} ${lang === "vi" ? "bài/ngày" : "posts/day"} · ${overview?.onboarding.timezone || "Asia/Ho_Chi_Minh"}`}
            tone="accent"
            onClick={() => onNavigateV2("calendar")}
          />
          <V2StatCard
            label={lang === "vi" ? "Đã đăng / Chờ đối chiếu" : "Verified / Pending check"}
            value={`${overview?.cards.publishedVerified ?? 0} / ${overview?.cards.pendingReconciliation ?? 0}`}
            detail={
              (overview?.cards.pendingReconciliation ?? 0) > 0
                ? lang === "vi"
                  ? "Chưa biết đã đăng chưa, không đăng lại"
                  : "Unverified outcome — do not repost"
                : lang === "vi"
                  ? "Chỉ xác minh sau đọc lại"
                  : "Verified via GET readback"
            }
            tone={(overview?.cards.pendingReconciliation ?? 0) > 0 ? "warning" : "teal"}
            onClick={() => onNavigateV2("queue")}
          />
        </div>

        {/* 3 Clear Workflow Steps — ONE Primary Button Per Step */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <div className="rounded-lg border v2-hairline bg-[var(--v2-surface-subtle)] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-[#6366F1] dark:text-[#818CF8]">
                {lang === "vi" ? "Bước 1" : "Step 1"}
              </div>
              <div className="text-sm font-semibold text-[var(--v2-ink)]">
                {lang === "vi" ? "Nhập nội dung & ảnh" : "Import content & media"}
              </div>
              <div className="text-xs text-[var(--v2-ink-muted)] font-mono tabular-nums">
                {lang === "vi"
                  ? `Sẵn sàng: ${overview?.steps.step1Import.ready ?? 0} · Thiếu: ${overview?.steps.step1Import.missing ?? 0}`
                  : `Ready: ${overview?.steps.step1Import.ready ?? 0} · Missing: ${overview?.steps.step1Import.missing ?? 0}`}
              </div>
            </div>
            <button type="button" onClick={() => void testGoogleAccess()} disabled={busy} className={v2BtnSecondary}>
              <FolderSync className="h-3.5 w-3.5" />
              {lang === "vi" ? "Kiểm tra nguồn" : "Check source"}
            </button>
          </div>

          <div className="rounded-lg border v2-hairline bg-[var(--v2-surface-subtle)] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-[#6366F1] dark:text-[#818CF8]">
                {lang === "vi" ? "Bước 2" : "Step 2"}
              </div>
              <div className="text-sm font-semibold text-[var(--v2-ink)]">
                {lang === "vi" ? "Duyệt & hẹn lịch" : "Approve & schedule"}
              </div>
              <div className="text-xs text-[var(--v2-ink-muted)] font-mono tabular-nums">
                {lang === "vi"
                  ? `Đã duyệt: ${overview?.steps.step2Approve.approved ?? 0} · Đã lịch: ${overview?.steps.step2Approve.scheduled ?? 0}`
                  : `Approved: ${overview?.steps.step2Approve.approved ?? 0} · Scheduled: ${overview?.steps.step2Approve.scheduled ?? 0}`}
              </div>
            </div>
            <button type="button" onClick={() => onNavigateV2("content")} className={v2BtnPrimary}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              {lang === "vi" ? "Duyệt nội dung" : "Review & approve"}
            </button>
          </div>

          <div className="rounded-lg border v2-hairline bg-[var(--v2-surface-subtle)] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-[#6366F1] dark:text-[#818CF8]">
                {lang === "vi" ? "Bước 3" : "Step 3"}
              </div>
              <div className="text-sm font-semibold text-[var(--v2-ink)]">
                {lang === "vi" ? "Theo dõi & xác minh" : "Track & verify"}
              </div>
              <div className="text-xs text-[var(--v2-ink-muted)] font-mono tabular-nums">
                {lang === "vi"
                  ? `Xác minh: ${overview?.steps.step3Verify.published ?? 0} · Chờ đối chiếu: ${overview?.steps.step3Verify.uncertain ?? 0}`
                  : `Verified: ${overview?.steps.step3Verify.published ?? 0} · Uncertain: ${overview?.steps.step3Verify.uncertain ?? 0}`}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                (overview?.steps.step3Verify.sheetWritebackPending ?? 0) > 0
                  ? void retryWritebackOnly()
                  : onNavigateV2("queue")
              }
              disabled={busy}
              className={v2BtnSecondary}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
              {(overview?.steps.step3Verify.sheetWritebackPending ?? 0) > 0
                ? lang === "vi"
                  ? "Thử ghi lại Sheet"
                  : "Retry Sheet sync"
                : lang === "vi"
                  ? "Mở đối chiếu"
                  : "Open verification"}
            </button>
          </div>
        </div>

        {/* Collapsible Admin Advanced Panel */}
        <div className="border-t v2-hairline pt-3">
          <button
            type="button"
            onClick={() => setAdvancedOpen((v) => !v)}
            className="flex w-full items-center justify-between text-xs font-medium text-[var(--v2-ink-muted)] hover:text-[var(--v2-ink)]"
          >
            <span className="inline-flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {lang === "vi" ? "Bảng nâng cao cho quản trị" : "Admin advanced controls"}
            </span>
            {advancedOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {advancedOpen && (
            <div className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-lg border v2-hairline p-4 space-y-2">
                  <div className="font-semibold text-[var(--v2-ink)]">
                    {lang === "vi" ? "Hạn mức render & Chính sách thứ tự ảnh" : "Render quota & Media ordering policy"}
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--v2-ink-muted)]">
                      {lang === "vi" ? "Lượt render hôm nay (tính cả thử lại)" : "Render attempts today (incl. retries)"}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {overview?.quota.attemptsUsed ?? 0} / {overview?.quota.effectiveLimit ?? 150}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--v2-ink-muted)]">
                      {lang === "vi" ? "Chính sách thứ tự hiện tại" : "Active ordering policy"}
                    </span>
                    <span className="font-mono">{overview?.orderingPolicy.policyId ?? "standard_01_02_03"}</span>
                  </div>
                  {durability && (
                    <div className="mt-2 space-y-1 border-t v2-hairline pt-2 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-[var(--v2-ink-muted)]">
                          {lang === "vi" ? "Lưu trữ bền vững" : "Durable persistence"}
                        </span>
                        <V2StatusText
                          label={`${durability.persistence.backend} · ${durability.persistence.status}`}
                          tone={durability.persistence.firestoreActive ? "success" : "warning"}
                        />
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--v2-ink-muted)]">
                          {lang === "vi" ? "Kho ảnh/video đám mây" : "Cloud media storage"}
                        </span>
                        <V2StatusText
                          label={durability.mediaStorage.status}
                          tone={durability.mediaStorage.status === "READY" ? "success" : "warning"}
                        />
                      </div>
                      <div className="flex justify-between font-mono tabular-nums text-[var(--v2-ink-subtle)]">
                        <span>DLQ: {durability.queueAndWorker.deadLetter}</span>
                        <span>{lang === "vi" ? "Khóa lặp" : "Idempotency"}: {durability.queueAndWorker.idempotencyRecordsCount}</span>
                      </div>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[var(--v2-ink-muted)]">
                      {lang === "vi" ? "Google OAuth Workspace" : "Google Workspace OAuth"}
                    </span>
                    <V2StatusText
                      label={googleOAuth?.connected ? "CONNECTED" : "CONFIGURATION_REQUIRED"}
                      tone={googleOAuth?.connected ? "success" : "warning"}
                    />
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--v2-ink-muted)]">
                      {lang === "vi" ? "Tải lên cloud trực tiếp" : "Direct cloud upload"}
                    </span>
                    <V2StatusText
                      label={mediaStatus?.status ?? "CONFIGURATION_REQUIRED"}
                      tone={mediaStatus?.productionCloudReady ? "success" : "warning"}
                    />
                  </div>
                  {roarSummary && (
                    <div className="flex justify-between font-mono tabular-nums text-[var(--v2-ink-subtle)] text-[11px]">
                      <span>{roarSummary.brandId} ({roarSummary.cipVersion})</span>
                      <span>
                        {lang === "vi" ? "Song ngữ" : "Bilingual"}: {roarSummary.counts.bilingualComplete}/{roarSummary.counts.totalItems}
                      </span>
                    </div>
                  )}
                  <div className="text-[11px] text-[var(--v2-warning)]">
                    {lang === "vi"
                      ? "Thứ tự ngược chỉ là giả thuyết thử nghiệm (bài học RWA001), bắt buộc duyệt trực quan 4:5 → 1:1 → 1:1 trên trang test."
                      : "Reverse upload/attached order is a pilot hypothesis only (RWA001 lesson); requires visual review per new test post."}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button type="button" onClick={() => void runSanitizedFixtureCheck()} disabled={busy} className={v2BtnSecondary}>
                      {lang === "vi" ? "Kiểm tra mẫu (200 mã / 600 ảnh)" : "Sanitized fixture (200/600)"}
                    </button>
                    <button type="button" onClick={() => void runBackupRestoreVerify()} disabled={busy} className={v2BtnSecondary}>
                      {lang === "vi" ? "Xác minh Backup/Restore" : "Verify Backup/Restore"}
                    </button>
                    <button type="button" onClick={() => void runRoarBatchDryRun()} disabled={busy} className={v2BtnSecondary}>
                      {lang === "vi" ? "Dry-run lô ROAR" : "ROAR Batch Dry-run"}
                    </button>
                  </div>
                </div>

                <div className="rounded-lg border v2-hairline p-4 space-y-2">
                  <div className="font-semibold text-[var(--v2-ink)]">
                    {lang === "vi" ? "Ma trận 8 nền tảng & Chỉ số Customer Zero" : "8-Platform Matrix & Customer Zero metrics"}
                  </div>
                  <div className="divide-y v2-hairline">
                    {platforms.map((p) => (
                      <div key={p.platformId} className="flex items-center justify-between py-1.5 gap-2">
                        <span className="font-medium text-[var(--v2-ink)]">{p.displayName}</span>
                        <V2StatusText
                          label={p.mode}
                          tone={
                            p.mode === "VERIFIED_LIVE" || p.mode === "CONNECTED"
                              ? "success"
                              : p.mode === "MANUAL"
                                ? "accent"
                                : "warning"
                          }
                        />
                      </div>
                    ))}
                  </div>
                  <div className="pt-1 flex justify-between text-[11px] text-[var(--v2-ink-subtle)] font-mono tabular-nums">
                    <span>{lang === "vi" ? "Trùng/xuyên tenant" : "Dup/cross-tenant"}: {metrics?.duplicateOrCrossTenantIncidents ?? 0}</span>
                    <span>{lang === "vi" ? "Mẫu ghi nhận" : "Recorded events"}: {metrics?.sampleCount ?? 0}</span>
                  </div>
                </div>
              </div>

              {/* V2.14.1 Live Readiness, 16-Page Registry & 8-Channel Capability APIs */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-lg border v2-hairline p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-[var(--v2-ink)]">
                      {lang === "vi" ? "Trạng thái sẵn sàng thực tế (/api/ready)" : "Live Readiness Probe (/api/ready)"}
                    </div>
                    <V2StatusText
                      label={readyProbe?.ready ? "READY" : readyProbe?.status || "CONFIGURATION_REQUIRED"}
                      tone={readyProbe?.ready ? "success" : "warning"}
                    />
                  </div>
                  {readyProbe?.checks ? (
                    <div className="divide-y v2-hairline">
                      {Object.entries(readyProbe.checks).map(([key, chk]) => {
                        const st = String(chk?.status || "CONFIGURATION_REQUIRED");
                        return (
                          <div key={key} className="flex items-center justify-between py-1 gap-2 text-[11px]">
                            <span className="font-mono text-[var(--v2-ink-muted)]">{key}</span>
                            <V2StatusText
                              label={st}
                              tone={st === "VERIFIED_LIVE" || st === "READY" ? "success" : st === "CONFIGURED" ? "accent" : "warning"}
                            />
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-[11px] text-[var(--v2-ink-subtle)]">
                      {lang === "vi"
                        ? "Chưa tải được dữ liệu kiểm tra sẵn sàng (cần phiên xác thực hợp lệ)."
                        : "Readiness details unavailable (valid session required)."}
                    </div>
                  )}
                  {registry && (
                    <div className="border-t v2-hairline pt-2 space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-[var(--v2-ink-muted)]">
                          {lang === "vi" ? "Registry kênh (tất cả tắt mặc định)" : "Channel registry (all disabled)"}
                        </span>
                        <span className="font-mono font-semibold tabular-nums">
                          {registry.verifiedDestinations ?? registry.totalPages}/{registry.totalChannels ?? 35}
                        </span>
                      </div>
                      <div className="flex justify-between font-mono text-[var(--v2-ink-subtle)]">
                        <span>P11 Pilot: {registry.customerZeroPilotPageId}</span>
                        <span>
                          {lang === "vi" ? "Thiếu đích" : "Missing"}: {registry.missingDestinations ?? 19}
                        </span>
                      </div>
                      <div className="font-mono text-[var(--v2-ink-subtle)]">
                        {lang === "vi" ? "Khóa lịch sử" : "Protected"}: {registry.protectedPublishedCodes.join(", ")}
                      </div>
                      {registry.manualHoldCodes.length > 0 && (
                        <div className="font-mono text-[var(--v2-ink-subtle)]">
                          Hold: {registry.manualHoldCodes.join(", ")}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border v2-hairline p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-[var(--v2-ink)]">
                      {lang === "vi" ? "Năng lực 8 kênh V3 (từ server)" : "V3 8-Channel Capability Matrix (server)"}
                    </div>
                    <V2StatusText
                      label={v3Caps?.payosWebhookConfigured ? "PAYOS: CONFIGURED" : "PAYOS: CONFIGURATION_REQUIRED"}
                      tone={v3Caps?.payosWebhookConfigured ? "accent" : "warning"}
                    />
                  </div>
                  {v3Caps?.channels ? (
                    <div className="divide-y v2-hairline">
                      {v3Caps.channels.map((ch) => {
                        const bestState = [ch.publishing, ch.inboundInbox, ch.outboundFollowup].includes("VERIFIED_LIVE")
                          ? "VERIFIED_LIVE"
                          : [ch.publishing, ch.inboundInbox, ch.outboundFollowup].includes("CONFIGURED")
                            ? "CONFIGURED"
                            : "CONFIGURATION_REQUIRED";
                        return (
                          <div key={ch.channelId} className="flex items-center justify-between py-1 gap-2 text-[11px]">
                            <span className="text-[var(--v2-ink)]">{ch.displayName}</span>
                            <V2StatusText
                              label={bestState}
                              tone={bestState === "VERIFIED_LIVE" ? "success" : bestState === "CONFIGURED" ? "accent" : "warning"}
                            />
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-[11px] text-[var(--v2-ink-subtle)]">
                      {lang === "vi"
                        ? "Chưa tải được ma trận năng lực V3."
                        : "V3 capability matrix unavailable."}
                    </div>
                  )}
                </div>
              </div>

              {/* V2.14.2 Multi-Channel Operations Digest & Phase 1-4 Priority Matrix */}
              {(digest || registry?.platformPriorityMatrix) && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {digest && (
                    <div className="rounded-lg border v2-hairline p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold text-[var(--v2-ink)]">
                          {lang === "vi" ? "Tổng quan vận hành đa kênh (35 slot)" : "Multi-Channel Operations Digest (35 slots)"}
                        </div>
                        <V2StatusText
                          label={digest.autoSent ? "AUTO_SEND" : "MANUAL_SNAPSHOT"}
                          tone="accent"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
                        <div className="rounded border v2-hairline px-2 py-1.5 flex justify-between">
                          <span className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Master xác minh" : "Master verified"}</span>
                          <span className="font-semibold text-[var(--v2-ink)]">{digest.channels.verifiedDestinations}/{digest.channels.total}</span>
                        </div>
                        <div className="rounded border v2-hairline px-2 py-1.5 flex justify-between">
                          <span className="text-[var(--v2-ink-muted)]">HOLD_MISSING</span>
                          <span className="font-semibold text-[var(--v2-warning)]">{digest.channels.missingDestinations}</span>
                        </div>
                        <div className="rounded border v2-hairline px-2 py-1.5 flex justify-between">
                          <span className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Chờ ghi Sheet" : "Writeback pending"}</span>
                          <span>{digest.counts.writebackPending}</span>
                        </div>
                        <div className="rounded border v2-hairline px-2 py-1.5 flex justify-between">
                          <span className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Chờ bình luận ĐA" : "Answer pending"}</span>
                          <span>{digest.counts.answerCommentsPending}</span>
                        </div>
                        <div className="rounded border v2-hairline px-2 py-1.5 flex justify-between">
                          <span className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Chờ duyệt ảnh" : "Visual review"}</span>
                          <span>{digest.counts.needsVisualReview}</span>
                        </div>
                        <div className="rounded border v2-hairline px-2 py-1.5 flex justify-between">
                          <span className="text-[var(--v2-ink-muted)]">{lang === "vi" ? "Chưa rõ kết quả" : "Uncertain"}</span>
                          <span>{digest.counts.providerUncertain}</span>
                        </div>
                      </div>
                      <div className="text-[11px] font-mono text-[var(--v2-ink-subtle)]">
                        {lang === "vi" ? "Khung báo cáo ICT" : "ICT digest schedule"}: {digest.scheduleSlotsIct.join(" · ")} ({digest.timezone}) · autoSent=false
                      </div>
                    </div>
                  )}

                  {registry?.platformPriorityMatrix && (
                    <div className="rounded-lg border v2-hairline p-4 space-y-2">
                      <div className="font-semibold text-[var(--v2-ink)]">
                        {lang === "vi" ? "Ưu tiên nền tảng Phase 1–4" : "Platform Priority Matrix (Phase 1–4)"}
                      </div>
                      <div className="divide-y v2-hairline">
                        {registry.platformPriorityMatrix.map((entry) => (
                          <div key={entry.platformId} className="flex items-center justify-between py-1.5 gap-2 text-[11px]">
                            <span className="text-[var(--v2-ink)] truncate">
                              <span className="font-mono text-[var(--v2-ink-subtle)] mr-1.5">P{entry.phase}</span>
                              {entry.displayName}
                            </span>
                            <V2StatusText
                              label={entry.status}
                              tone={entry.status === "VERIFIED_LIVE" ? "success" : entry.status === "SUPPORTED" ? "accent" : "warning"}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {workflow && (
                <div className="rounded-lg border v2-hairline p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-[var(--v2-ink)]">
                      {lang === "vi" ? "Quy trình triển khai Customer Zero (15 bước)" : "Customer Zero 15-Step Rollout Tracker"}
                    </div>
                    <span className="font-mono text-[11px] text-[var(--v2-ink-muted)] tabular-nums">
                      {workflow.completedCount} / {workflow.totalSteps}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                    {workflow.steps.map((step) => (
                      <div key={step.stepId} className="rounded border v2-hairline px-2.5 py-2 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[var(--v2-ink)] truncate">
                            {step.stepNumber}. {lang === "vi" ? step.titleVi : step.titleEn}
                          </span>
                          <V2StatusText
                            label={step.status}
                            tone={
                              step.status === "completed"
                                ? "success"
                                : step.status === "failed" || step.status === "blocked"
                                  ? "danger"
                                  : step.status === "in_progress"
                                    ? "accent"
                                    : "warning"
                            }
                          />
                        </div>
                        {(step.actorEmail || step.updatedAt) && (
                          <div className="truncate text-[10px] text-[var(--v2-ink-subtle)] font-mono">
                            {step.actorEmail || "—"} · {step.updatedAt ? step.updatedAt.slice(0, 16).replace("T", " ") : "—"}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </V2Card>

      {/* One-Time Onboarding Modal (No Tokens Shown) */}
      <V2Modal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title={lang === "vi" ? "Thiết lập kênh Customer Zero (1 lần)" : "One-Time Channel Setup"}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-medium text-[var(--v2-ink)]">{lang === "vi" ? "Mã thương hiệu" : "Brand ID"}</span>
              <input value={brandId} onChange={(e) => setBrandId(e.target.value)} className="v2-input w-full rounded-lg px-3 py-2" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[var(--v2-ink)]">{lang === "vi" ? "Phiên bản CIP" : "CIP Version"}</span>
              <input value={cipVersion} onChange={(e) => setCipVersion(e.target.value)} className="v2-input w-full rounded-lg px-3 py-2" />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-medium text-[var(--v2-ink)]">{lang === "vi" ? "Tên kênh hiển thị" : "Channel display name"}</span>
              <input
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                placeholder={lang === "vi" ? "Ví dụ: Trang chính thức" : "e.g. Official Page"}
                className="v2-input w-full rounded-lg px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[var(--v2-ink)]">{lang === "vi" ? "Graph Page ID đã xác minh" : "Verified canonical Page ID"}</span>
              <input
                value={canonicalPageId}
                onChange={(e) => setCanonicalPageId(e.target.value)}
                placeholder="1000..."
                className="v2-input w-full rounded-lg px-3 py-2 font-mono"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-medium text-[var(--v2-ink)]">{lang === "vi" ? "Đường dẫn Google Sheet Master Data" : "Google Sheet Master Data URL"}</span>
            <input
              value={sheetUrl}
              onChange={(e) => setSheetUrl(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="v2-input w-full rounded-lg px-3 py-2"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-medium text-[var(--v2-ink)]">{lang === "vi" ? "Đường dẫn thư mục Google Drive" : "Google Drive folder URL"}</span>
            <input
              value={folderUrl}
              onChange={(e) => setFolderUrl(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/..."
              className="v2-input w-full rounded-lg px-3 py-2"
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-medium text-[var(--v2-ink)]">{lang === "vi" ? "Số bài/ngày (2–5)" : "Posts per day (2–5)"}</span>
              <input
                type="number"
                min={2}
                max={5}
                value={postsPerDay}
                onChange={(e) => setPostsPerDay(Number(e.target.value))}
                className="v2-input w-full rounded-lg px-3 py-2 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[var(--v2-ink)]">{lang === "vi" ? "Chính sách thứ tự ảnh" : "Media ordering policy"}</span>
              <select
                value={orderingPolicyId}
                onChange={(e) =>
                  setOrderingPolicyId(e.target.value as "standard_01_02_03" | "reversed_upload_pilot" | "reversed_attached_pilot")
                }
                className="v2-input w-full rounded-lg px-3 py-2"
              >
                <option value="standard_01_02_03">standard_01_02_03 (default)</option>
                <option value="reversed_upload_pilot">reversed_upload_pilot (hypothesis)</option>
                <option value="reversed_attached_pilot">reversed_attached_pilot (hypothesis)</option>
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2 text-[var(--v2-ink)]">
            <input type="checkbox" checked={dryRunMode} onChange={(e) => setDryRunMode(e.target.checked)} />
            <span>
              {lang === "vi"
                ? "Giữ chế độ Dry-run an toàn (tự đăng thật luôn TẮT mặc định)"
                : "Keep safe Dry-run mode enabled (auto-live stays OFF by default)"}
            </span>
          </label>
          <div className="flex items-center justify-end gap-2 pt-2 border-t v2-hairline">
            <button type="button" onClick={() => void testGoogleAccess()} disabled={busy} className={v2BtnSecondary}>
              {lang === "vi" ? "Kiểm tra Drive/Sheet" : "Test Drive/Sheet"}
            </button>
            <button type="button" onClick={() => void saveOnboarding()} disabled={busy} className={v2BtnPrimary}>
              {loading || busy ? (lang === "vi" ? "Đang lưu..." : "Saving...") : lang === "vi" ? "Lưu thiết lập" : "Save setup"}
            </button>
          </div>
        </div>
      </V2Modal>
    </div>
  );
};
