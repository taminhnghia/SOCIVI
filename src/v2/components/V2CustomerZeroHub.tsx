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

export const V2CustomerZeroHub: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, workspaceNamespace, onNavigateV2, onNotify } = ctx;
  const wsHeader = { "x-workspace-id": workspaceNamespace || "roar-coffee-pilot" };

  const [overview, setOverview] = useState<CzOverview | null>(null);
  const [platforms, setPlatforms] = useState<CzPlatformSpec[]>([]);
  const [metrics, setMetrics] = useState<CzMetrics | null>(null);
  const [reviews,setReviews]=useState<Array<{jobId:string;contentCode:string;postId:string;permalink:string}>>([]);
  const [reviewChecked,setReviewChecked]=useState<Record<string,boolean>>({});
  const [loading, setLoading] = useState(true);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "warning" | "error"; text: string } | null>(null);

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
      const [ovRes, plRes, mtRes, reviewRes] = await Promise.allSettled([
        fetch("/api/socivi/customer-zero/overview", { headers: wsHeader }),
        fetch("/api/socivi/customer-zero/platforms", { headers: wsHeader }),
        fetch("/api/socivi/customer-zero/metrics", { headers: wsHeader }),
        fetch("/api/socivi/customer-zero/pilot/reviews",{headers:wsHeader}),
      ]);
      setReviews(reviewRes.status==="fulfilled"&&reviewRes.value.ok ? ((await reviewRes.value.json()).reviews??[]) : []);
      setReviewChecked({});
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
        headers: { ...wsHeader, "Content-Type": "application/json" },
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
          text: data.error || (lang === "vi" ? "Không thể lưu cấu hình." : "Could not save onboarding settings."),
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
        headers: { ...wsHeader, "Content-Type": "application/json" },
        body: JSON.stringify({ sheetUrl, driveFolderUrl: folderUrl }),
      });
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
        headers: { ...wsHeader, "Content-Type": "application/json" },
      });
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

  const confirmVisualReview=async (review:{jobId:string;postId:string})=>{
    if(!reviewChecked[review.jobId]) return;
    setBusy(true);
    try {
      const res=await fetch("/api/socivi/customer-zero/pilot/review",{method:"POST",headers:{...wsHeader,"Content-Type":"application/json"},
        body:JSON.stringify({jobId:review.jobId,postId:review.postId,visualOrderConfirmed:true})});
      const data=await res.json().catch(()=>({}));
      const ok=res.ok&&data.ok;
      setFeedback({tone:ok?(data.sheetSynced?"success":"warning"):"error",text:lang==="vi"?
        (ok?(data.sheetSynced?"Đã xác minh bài và cập nhật bảng.":"Đã xác minh bài, cần thử ghi lại bảng."):"Chưa xác minh được bài; không đăng lại."):
        (ok?(data.sheetSynced?"Post verified; Sheet updated.":"Post verified; retry Sheet sync."):"Could not verify this post; do not repost.")});
      await loadData();
    }finally{setBusy(false);}
  };

  const toggleChannelPause = async () => {
    if (!overview) return;
    setBusy(true);
    try {
      await fetch("/api/socivi/customer-zero/onboarding", {
        method: "PUT",
        headers: { ...wsHeader, "Content-Type": "application/json" },
        body: JSON.stringify({ channelKillSwitch: !overview.onboarding.channelKillSwitch }),
      });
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
        headers: { ...wsHeader, "Content-Type": "application/json" },
      });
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

        {reviews.length>0 && <div className="space-y-2 rounded-lg border v2-hairline p-3">
          <h3 className="text-sm font-semibold">{lang==="vi"?"Bài chờ kiểm tra thứ tự ảnh":"Posts awaiting photo-order review"}</h3>
          {reviews.map(review=><div key={review.jobId} className="flex flex-wrap items-center gap-3 text-xs">
            <a className="underline font-medium" href={review.permalink} target="_blank" rel="noreferrer">{review.contentCode} · {lang==="vi"?"Xem bài Facebook":"View Facebook post"}</a>
            <label className="flex gap-2 items-center"><input type="checkbox" checked={!!reviewChecked[review.jobId]}
              onChange={e=>setReviewChecked(prev=>({...prev,[review.jobId]:e.target.checked}))}/>
              {lang==="vi"?"Đã nhìn thấy ảnh 4:5 → 1:1 → 1:1 đúng thứ tự":"I checked the displayed order 4:5 → 1:1 → 1:1"}
            </label>
            <button type="button" className={v2BtnSecondary} disabled={busy||!reviewChecked[review.jobId]} onClick={()=>void confirmVisualReview(review)}>
              {lang==="vi"?"Xác minh bài":"Verify post"}
            </button>
          </div>)}
        </div>}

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
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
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
                <div className="text-[11px] text-[var(--v2-warning)]">
                  {lang === "vi"
                    ? "Thứ tự ngược chỉ là giả thuyết thử nghiệm (bài học RWA001), bắt buộc duyệt trực quan 4:5 → 1:1 → 1:1 trên trang test."
                    : "Reverse upload/attached order is a pilot hypothesis only (RWA001 lesson); requires visual review per new test post."}
                </div>
                <button type="button" onClick={() => void runSanitizedFixtureCheck()} disabled={busy} className={v2BtnSecondary}>
                  {lang === "vi" ? "Kiểm tra bộ dữ liệu mẫu (200 mã / 600 ảnh)" : "Verify sanitized fixture (200 codes / 600 images)"}
                </button>
              </div>

              <div className="rounded-lg border v2-hairline p-4 space-y-2">
                <div className="font-semibold text-[var(--v2-ink)]">
                  {lang === "vi" ? "Hợp đồng đa nền tảng & Chỉ số Customer Zero" : "Multiplatform contract & Customer Zero metrics"}
                </div>
                <div className="divide-y v2-hairline">
                  {platforms.map((p) => (
                    <div key={p.platformId} className="flex items-center justify-between py-1.5 gap-2">
                      <span className="font-medium text-[var(--v2-ink)]">{p.displayName}</span>
                      <V2StatusText
                        label={p.mode}
                        tone={p.mode === "VERIFIED_LIVE" ? "success" : p.mode === "MANUAL" ? "accent" : "warning"}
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
