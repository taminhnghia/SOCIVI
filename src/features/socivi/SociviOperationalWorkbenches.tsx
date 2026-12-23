/**
 * SOCIVI V2.4.0-rc.1 — Operational Excellence Workbenches (MP31 / MP33 / MP35 / MP36 / MP37 / MP38 / MP39).
 * Flat design (#101C35, #2DD4BF, #6366F1, #F8FAFC). Zero gradients. Zero static pills. Bilingual VI/EN.
 */
import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardCopy,
  Database,
  Download,
  FileCheck2,
  FolderKanban,
  Layers,
  AlertTriangle,
  RefreshCw,
  Send,
  ShieldCheck,
  BookOpen,
} from "lucide-react";

export type WorkbenchTab =
  | "manual-publish"
  | "approvals"
  | "campaigns"
  | "data-health"
  | "brand-kb"
  | "ecosystem-pilots";

interface Props {
  lang: "vi" | "en";
  workspaceId: string;
  initialTab?: WorkbenchTab;
}

interface ManualQueueItem {
  contentId: string;
  contentCode: string;
  title: string;
  brandId: string;
  campaign: string;
  approvalStatus: string;
  scheduledAt: string | null;
  captionVi: string;
  captionEn: string;
  tags: string[];
  mediaFilenames: string[];
  destinationStates: Array<{
    channel: string;
    state: "READY_FOR_MANUAL" | "MANUAL_REPORTED" | "PROVIDER_VERIFIED" | "CONFIGURATION_REQUIRED";
    publishedUrl: string | null;
    confirmedAt: string | null;
    confirmedBy: string | null;
  }>;
}

interface ApprovalItem {
  id: string;
  contentId: string;
  contentCode: string;
  title: string;
  contentVersion: number;
  stage: string;
  status: "PENDING" | "APPROVED" | "CHANGES_REQUESTED";
  requestedBy: string;
  assignedTo: string;
  makerCheckerRequired: boolean;
  updatedAt: string;
  history: Array<{ at: string; actor: string; action: string; comment?: string; contentVersion: number }>;
}

interface CampaignPlan {
  id: string;
  brandId: string;
  name: string;
  horizon: string;
  durationDays: number;
  objective: string;
  channels: string[];
  postsPerDay: number;
  startDate: string;
  endDate: string;
  status: string;
  owner: string;
}

interface BrandKbItem {
  id: string;
  brandId: string;
  category: string;
  title: string;
  content: string;
  updatedBy: string;
  updatedAt: string;
}

interface PilotTemplate {
  pilotId: string;
  name: string;
  domain: string;
  contentCodePrefix: string;
  tagline: string;
  contentPillars: string[];
  recommendedChannels: string[];
  postsPerDay: number;
  approvalPolicy: string;
  mode: "DEMO_ONLY";
  connectionState: "CONFIGURATION_REQUIRED";
}

interface DataHealthPayload {
  version: string;
  billingEnabled: boolean;
  checkedAt: string;
  authoritativeStores: {
    repositories: { backend: string; durable: boolean; liveExecutionAllowed: boolean; configurationWarning: string | null };
    platformStore: { mode?: string; durable?: boolean; lastSavedAt?: string | null };
    operationalStore: {
      backend: string;
      durable: boolean;
      schemaVersion: number;
      lastSuccessfulWriteAt: string | null;
      migrationHistory: Array<{ fromVersion: number; toVersion: number; at: string; mode: string; note: string }>;
    };
  };
  workspaceCounts: Record<string, number>;
  integrityWarnings: string[];
}

const STATE_LABEL_COLOR: Record<string, string> = {
  PROVIDER_VERIFIED: "text-[#0F766E] font-semibold",
  MANUAL_REPORTED: "text-[#4338CA] font-semibold",
  READY_FOR_MANUAL: "text-[#101C35] font-semibold",
  CONFIGURATION_REQUIRED: "text-[#92400E] font-medium",
};

export function SociviOperationalWorkbenches({ lang, workspaceId, initialTab = "manual-publish" }: Props) {
  const [tab, setTab] = useState<WorkbenchTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [manualQueue, setManualQueue] = useState<ManualQueueItem[]>([]);
  const [confirmUrls, setConfirmUrls] = useState<Record<string, string>>({});

  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [selectedApprovals, setSelectedApprovals] = useState<Record<string, boolean>>({});
  const [reviewerName, setReviewerName] = useState("brand_reviewer");
  const [reviewComment, setReviewComment] = useState("");
  const [newReqTitle, setNewReqTitle] = useState("");
  const [newReqCode, setNewReqCode] = useState("CJ001");

  const [campaigns, setCampaigns] = useState<CampaignPlan[]>([]);
  const [conflicts, setConflicts] = useState<Array<{ campaignA: string; campaignB: string; channel: string }>>([]);
  const [cmpName, setCmpName] = useState("");
  const [cmpDays, setCmpDays] = useState<7 | 30 | 90 | 365>(30);
  const [cmpStart, setCmpStart] = useState(() => new Date().toISOString().slice(0, 10));

  const [dataHealth, setDataHealth] = useState<DataHealthPayload | null>(null);
  const [kbItems, setKbItems] = useState<BrandKbItem[]>([]);
  const [kbCategory, setKbCategory] = useState("guideline");
  const [kbTitle, setKbTitle] = useState("");
  const [kbContent, setKbContent] = useState("");

  const [pilots, setPilots] = useState<PilotTemplate[]>([]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const wsHeaders = { "Content-Type": "application/json", "x-workspace-id": workspaceId };

  const loadTab = useCallback(async (target: WorkbenchTab) => {
    setLoading(true);
    setNotice(null);
    try {
      if (target === "manual-publish") {
        const res = await fetch(`/api/socivi/v24/publishing/manual-queue?workspaceId=${encodeURIComponent(workspaceId)}`, { headers: { "x-workspace-id": workspaceId } });
        const data = await res.json();
        if (res.ok) setManualQueue(data.queue || []);
      } else if (target === "approvals") {
        const res = await fetch(`/api/socivi/v24/approvals?workspaceId=${encodeURIComponent(workspaceId)}`, { headers: { "x-workspace-id": workspaceId } });
        const data = await res.json();
        if (res.ok) setApprovals(data.items || []);
      } else if (target === "campaigns") {
        const [cRes, cfRes] = await Promise.all([
          fetch(`/api/socivi/v24/campaigns?workspaceId=${encodeURIComponent(workspaceId)}`, { headers: { "x-workspace-id": workspaceId } }),
          fetch(`/api/socivi/v24/campaigns/conflicts?workspaceId=${encodeURIComponent(workspaceId)}`, { headers: { "x-workspace-id": workspaceId } }),
        ]);
        if (cRes.ok) setCampaigns((await cRes.json()).items || []);
        if (cfRes.ok) setConflicts((await cfRes.json()).conflicts || []);
      } else if (target === "data-health") {
        const res = await fetch(`/api/socivi/v24/data-health?workspaceId=${encodeURIComponent(workspaceId)}`, { headers: { "x-workspace-id": workspaceId } });
        if (res.ok) setDataHealth(await res.json());
      } else if (target === "brand-kb") {
        const res = await fetch(`/api/socivi/v24/brand-knowledge?workspaceId=${encodeURIComponent(workspaceId)}`, { headers: { "x-workspace-id": workspaceId } });
        if (res.ok) setKbItems((await res.json()).items || []);
      } else if (target === "ecosystem-pilots") {
        const res = await fetch("/api/socivi/v24/ecosystem/pilots");
        if (res.ok) setPilots((await res.json()).pilots || []);
      }
    } catch {
      setNotice({ kind: "err", text: lang === "vi" ? "Không thể tải dữ liệu từ máy chủ." : "Unable to load workbench data." });
    } finally {
      setLoading(false);
    }
  }, [workspaceId, lang]);

  useEffect(() => {
    void loadTab(tab);
  }, [tab, loadTab]);

  const confirmManual = async (contentId: string, channel: string) => {
    const key = `${contentId}:${channel}`;
    const publishedUrl = (confirmUrls[key] || "").trim() || undefined;
    const res = await fetch("/api/socivi/v24/publishing/manual-confirm", {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({ contentId, channel, publishedUrl, confirmedBy: "operator" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ kind: "err", text: data.error || "Confirmation failed." });
      return;
    }
    setNotice({
      kind: "ok",
      text:
        lang === "vi"
          ? `Đã ghi nhận MANUAL_REPORTED cho kênh ${channel} (không tự đánh dấu PROVIDER_VERIFIED).`
          : `Recorded MANUAL_REPORTED for ${channel} only (not PROVIDER_VERIFIED).`,
    });
    void loadTab("manual-publish");
  };

  const downloadManualPackage = async (contentId: string, contentCode: string, channel: string) => {
    const res = await fetch("/api/socivi/v24/publishing/manual-package", {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({ contentId, channel }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ kind: "err", text: data.error || "Failed to generate package." });
      return;
    }
    const text =
      typeof data.package?.plainTextPackage === "string"
        ? data.package.plainTextPackage
        : JSON.stringify(data.package, null, 2);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${contentCode}-${channel}-manual-package.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyCaption = async (caption: string, tags: string[]) => {
    const content = [caption, tags.join(" ")].filter(Boolean).join("\n\n");
    try {
      await navigator.clipboard.writeText(content);
      setNotice({ kind: "ok", text: lang === "vi" ? "Đã sao chép caption." : "Caption copied." });
    } catch {
      setNotice({ kind: "err", text: lang === "vi" ? "Trình duyệt chặn clipboard." : "Clipboard blocked." });
    }
  };

  const submitApprovalRequest = async () => {
    if (!newReqTitle.trim()) return;
    const res = await fetch("/api/socivi/v24/approvals/request", {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({
        contentId: `req_${Date.now()}`,
        contentCode: newReqCode.trim() || "CONTENT",
        title: newReqTitle.trim(),
        requestedBy: "content_creator",
        assignedTo: reviewerName.trim() || "brand_reviewer",
        makerCheckerRequired: true,
      }),
    });
    if (res.ok) {
      setNewReqTitle("");
      setNotice({ kind: "ok", text: lang === "vi" ? "Đã tạo yêu cầu duyệt (maker-checker)." : "Approval request created." });
      void loadTab("approvals");
    }
  };

  const decideOne = async (approvalId: string, decision: "APPROVED" | "CHANGES_REQUESTED") => {
    const res = await fetch("/api/socivi/v24/approvals/decide", {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({ approvalId, actor: reviewerName.trim() || "brand_reviewer", decision, comment: reviewComment }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ kind: "err", text: data.error || "Decision rejected." });
      return;
    }
    setReviewComment("");
    setNotice({ kind: "ok", text: `${decision} (${reviewerName}).` });
    void loadTab("approvals");
  };

  const bulkDecide = async (decision: "APPROVED" | "CHANGES_REQUESTED") => {
    const approvalIds = Object.keys(selectedApprovals).filter((k) => selectedApprovals[k]);
    if (approvalIds.length === 0) return;
    const res = await fetch("/api/socivi/v24/approvals/bulk-decide", {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({ approvalIds, actor: reviewerName.trim() || "brand_reviewer", decision, comment: reviewComment }),
    });
    const data = await res.json();
    setNotice({
      kind: data.failedCount > 0 ? "err" : "ok",
      text: `Bulk ${decision}: ${data.succeededCount} ok, ${data.failedCount} rejected.`,
    });
    setSelectedApprovals({});
    void loadTab("approvals");
  };

  const createCampaign = async () => {
    if (!cmpName.trim()) return;
    const horizon = cmpDays === 7 ? "weekly" : cmpDays === 30 ? "monthly" : cmpDays === 90 ? "quarterly" : "annual";
    const res = await fetch("/api/socivi/v24/campaigns", {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({
        name: cmpName.trim(),
        horizon,
        durationDays: cmpDays,
        startDate: cmpStart,
        channels: ["facebook_pages", "instagram_professional"],
        postsPerDay: 2,
        status: "ACTIVE",
      }),
    });
    if (res.ok) {
      setCmpName("");
      setNotice({ kind: "ok", text: lang === "vi" ? "Đã lưu kế hoạch chiến dịch." : "Campaign plan saved." });
      void loadTab("campaigns");
    }
  };

  const duplicateCampaign = async (id: string) => {
    const res = await fetch(`/api/socivi/v24/campaigns/${encodeURIComponent(id)}/duplicate`, {
      method: "POST",
      headers: wsHeaders,
    });
    if (res.ok) {
      setNotice({ kind: "ok", text: lang === "vi" ? "Đã nhân bản chiến dịch." : "Campaign duplicated." });
      void loadTab("campaigns");
    }
  };

  const runDryRunMigration = async () => {
    const res = await fetch("/api/socivi/v24/migrations/dry-run", {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({ fromVersion: 2, toVersion: 4 }),
    });
    const data = await res.json();
    if (res.ok) {
      setNotice({ kind: "ok", text: data.note });
      void loadTab("data-health");
    }
  };

  const saveKbEntry = async () => {
    if (!kbTitle.trim() || !kbContent.trim()) return;
    const res = await fetch("/api/socivi/v24/brand-knowledge", {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({ category: kbCategory, title: kbTitle.trim(), content: kbContent.trim() }),
    });
    if (res.ok) {
      setKbTitle("");
      setKbContent("");
      setNotice({ kind: "ok", text: lang === "vi" ? "Đã lưu tri thức thương hiệu (rule_based)." : "Saved Brand KB entry (rule_based)." });
      void loadTab("brand-kb");
    }
  };

  const tabs: Array<{ id: WorkbenchTab; labelVi: string; labelEn: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "manual-publish", labelVi: "Đăng thủ công", labelEn: "Manual Publish", icon: Send },
    { id: "approvals", labelVi: "Duyệt nội dung", labelEn: "Approvals", icon: ShieldCheck },
    { id: "campaigns", labelVi: "Chiến dịch Pro", labelEn: "Campaigns Pro", icon: FolderKanban },
    { id: "data-health", labelVi: "Sức khỏe dữ liệu", labelEn: "Data Health", icon: Database },
    { id: "brand-kb", labelVi: "Tri thức Brand", labelEn: "Brand KB", icon: BookOpen },
    { id: "ecosystem-pilots", labelVi: "15 Pilot Brands", labelEn: "15 Pilot Brands", icon: Layers },
  ];

  return (
    <section className="rounded-lg border border-[#E2E8F0] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6366F1]">
            {lang === "vi" ? "Bàn làm việc vận hành V2.4" : "V2.4 Operational Workbenches"}
          </p>
          <p className="text-xs text-[#475569]">
            {lang === "vi"
              ? "Tách bạch rõ DEMO · MANUAL · LIVE · CONFIGURATION_REQUIRED · Workspace: "
              : "Explicit separation of DEMO · MANUAL · LIVE · CONFIGURATION_REQUIRED · Workspace: "}
            <span className="font-semibold text-[#101C35]">{workspaceId}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadTab(tab)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#101C35] hover:bg-[#F8FAFC]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {lang === "vi" ? "Tải lại" : "Refresh"}
        </button>
      </div>

      <div className="flex overflow-x-auto border-b border-[#E2E8F0] bg-[#F8FAFC] px-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-medium transition-colors ${
                active
                  ? "border-[#101C35] bg-white text-[#101C35]"
                  : "border-transparent text-[#475569] hover:text-[#101C35]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {lang === "vi" ? t.labelVi : t.labelEn}
            </button>
          );
        })}
      </div>

      {notice && (
        <div
          className={`mx-4 mt-3 flex items-center gap-2 rounded border px-3 py-2 text-xs ${
            notice.kind === "ok"
              ? "border-[#2DD4BF] bg-[#F0FDFA] text-[#0F766E]"
              : "border-[#F59E0B] bg-[#FFFBEB] text-[#92400E]"
          }`}
        >
          {notice.kind === "ok" ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="p-4">
        {tab === "manual-publish" && (
          <div className="space-y-3">
            <p className="text-xs text-[#475569]">
              {lang === "vi"
                ? "Mỗi kênh giữ trạng thái riêng. Xác nhận thủ công chỉ đánh dấu MANUAL_REPORTED cho đúng kênh đó và chặn xác nhận trùng."
                : "Statuses are destination-scoped. Manual confirmation marks MANUAL_REPORTED for that single channel only and blocks duplicates."}
            </p>
            {manualQueue.length === 0 ? (
              <div className="rounded border border-dashed border-[#CBD5E1] p-6 text-center text-xs text-[#64748B]">
                {lang === "vi"
                  ? "Chưa có nội dung trong workspace này. Hãy nhập từ Magic Upload hoặc Content Hub."
                  : "No content items in this workspace yet. Import via Magic Upload or Content Hub."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-[11px] uppercase tracking-wider text-[#64748B]">
                      <th className="py-2 pr-3">{lang === "vi" ? "Mã / Tiêu đề" : "Code / Title"}</th>
                      <th className="py-2 pr-3">{lang === "vi" ? "Kênh & Trạng thái" : "Channel & State"}</th>
                      <th className="py-2 pr-3">{lang === "vi" ? "URL bài đăng" : "Published URL"}</th>
                      <th className="py-2 text-right">{lang === "vi" ? "Thao tác" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {manualQueue.map((item) =>
                      item.destinationStates.map((dest) => {
                        const rowKey = `${item.contentId}:${dest.channel}`;
                        return (
                          <tr key={rowKey} className="border-b border-[#F1F5F9] align-top">
                            <td className="py-2.5 pr-3">
                              <div className="font-semibold text-[#101C35]">{item.contentCode}</div>
                              <div className="max-w-xs truncate text-[#475569]">{item.title}</div>
                            </td>
                            <td className="py-2.5 pr-3">
                              <div className="font-medium text-[#101C35]">{dest.channel}</div>
                              <div className={`text-[11px] ${STATE_LABEL_COLOR[dest.state] || "text-[#475569]"}`}>
                                {dest.state}
                              </div>
                            </td>
                            <td className="py-2.5 pr-3">
                              {dest.state === "MANUAL_REPORTED" ? (
                                <span className="text-[11px] text-[#4338CA]">{dest.publishedUrl || dest.confirmedAt?.slice(0, 10)}</span>
                              ) : (
                                <input
                                  type="url"
                                  value={confirmUrls[rowKey] || ""}
                                  onChange={(e) => setConfirmUrls((prev) => ({ ...prev, [rowKey]: e.target.value }))}
                                  placeholder="https://..."
                                  className="w-48 rounded border border-[#CBD5E1] px-2 py-1 text-xs text-[#101C35] focus:border-[#6366F1] focus:outline-none"
                                />
                              )}
                            </td>
                            <td className="py-2.5 text-right">
                              <div className="inline-flex flex-wrap justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void copyCaption(item.captionVi || item.captionEn, item.tags)}
                                  className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-[#CBD5E1] px-2 py-1 text-[11px] text-[#101C35] hover:bg-[#F8FAFC]"
                                >
                                  <ClipboardCopy className="h-3 w-3" />
                                  Copy
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void downloadManualPackage(item.contentId, item.contentCode, dest.channel)}
                                  className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-[#CBD5E1] px-2 py-1 text-[11px] text-[#101C35] hover:bg-[#F8FAFC]"
                                >
                                  <Download className="h-3 w-3" />
                                  TXT
                                </button>
                                {dest.state !== "MANUAL_REPORTED" && dest.state !== "PROVIDER_VERIFIED" && (
                                  <button
                                    type="button"
                                    onClick={() => void confirmManual(item.contentId, dest.channel)}
                                    className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-[#101C35] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#1E293B]"
                                  >
                                    <FileCheck2 className="h-3 w-3" />
                                    {lang === "vi" ? "Xác nhận thủ công" : "Mark Reported"}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      }),
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === "approvals" && (
          <div className="space-y-4">
            <div className="grid gap-2 md:grid-cols-4">
              <input
                value={newReqCode}
                onChange={(e) => setNewReqCode(e.target.value)}
                placeholder={lang === "vi" ? "Mã bài (vd CJ001)" : "Code (e.g. CJ001)"}
                className="rounded border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
              />
              <input
                value={newReqTitle}
                onChange={(e) => setNewReqTitle(e.target.value)}
                placeholder={lang === "vi" ? "Tiêu đề cần duyệt..." : "Submission title..."}
                className="rounded border border-[#CBD5E1] px-2.5 py-1.5 text-xs md:col-span-2"
              />
              <button
                type="button"
                onClick={() => void submitApprovalRequest()}
                className="whitespace-nowrap rounded bg-[#101C35] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E293B]"
              >
                {lang === "vi" ? "Gửi yêu cầu duyệt" : "Submit for Review"}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-y border-[#E2E8F0] py-2.5">
              <input
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder={lang === "vi" ? "Tên người duyệt" : "Reviewer name"}
                className="rounded border border-[#CBD5E1] px-2.5 py-1 text-xs"
              />
              <input
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={lang === "vi" ? "Nhận xét kiểm duyệt..." : "Review comment..."}
                className="min-w-[180px] flex-1 rounded border border-[#CBD5E1] px-2.5 py-1 text-xs"
              />
              <button
                type="button"
                onClick={() => void bulkDecide("APPROVED")}
                className="whitespace-nowrap rounded border border-[#2DD4BF] bg-[#F0FDFA] px-2.5 py-1 text-xs font-medium text-[#0F766E]"
              >
                {lang === "vi" ? "Duyệt đã chọn" : "Bulk Approve"}
              </button>
              <button
                type="button"
                onClick={() => void bulkDecide("CHANGES_REQUESTED")}
                className="whitespace-nowrap rounded border border-[#F59E0B] bg-[#FFFBEB] px-2.5 py-1 text-xs font-medium text-[#92400E]"
              >
                {lang === "vi" ? "Yêu cầu sửa" : "Request Changes"}
              </button>
            </div>

            {approvals.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#64748B]">
                {lang === "vi" ? "Chưa có yêu cầu duyệt nào." : "No approval requests yet."}
              </p>
            ) : (
              <div className="space-y-2">
                {approvals.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#E2E8F0] px-3 py-2.5 text-xs">
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedApprovals[a.id])}
                        onChange={(e) => setSelectedApprovals((prev) => ({ ...prev, [a.id]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div>
                        <div className="font-semibold text-[#101C35]">
                          {a.contentCode} · {a.title} <span className="font-normal text-[#64748B]">v{a.contentVersion}</span>
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {a.status} · {lang === "vi" ? "Gửi bởi" : "By"} {a.requestedBy} · {a.makerCheckerRequired ? "Maker-Checker" : "Single-stage"}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void decideOne(a.id, "APPROVED")}
                        className="whitespace-nowrap rounded bg-[#101C35] px-2.5 py-1 text-[11px] font-medium text-white"
                      >
                        {lang === "vi" ? "Duyệt" : "Approve"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void decideOne(a.id, "CHANGES_REQUESTED")}
                        className="whitespace-nowrap rounded border border-[#CBD5E1] px-2.5 py-1 text-[11px] text-[#101C35]"
                      >
                        {lang === "vi" ? "Trả sửa" : "Return"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "campaigns" && (
          <div className="space-y-4">
            <div className="grid gap-2 md:grid-cols-4">
              <input
                value={cmpName}
                onChange={(e) => setCmpName(e.target.value)}
                placeholder={lang === "vi" ? "Tên kế hoạch chiến dịch..." : "Campaign plan name..."}
                className="rounded border border-[#CBD5E1] px-2.5 py-1.5 text-xs md:col-span-2"
              />
              <div className="flex gap-2">
                <select
                  value={cmpDays}
                  onChange={(e) => setCmpDays(Number(e.target.value) as 7 | 30 | 90 | 365)}
                  className="rounded border border-[#CBD5E1] px-2 py-1.5 text-xs"
                >
                  <option value={7}>7d</option>
                  <option value={30}>30d</option>
                  <option value={90}>90d</option>
                  <option value={365}>365d</option>
                </select>
                <input
                  type="date"
                  value={cmpStart}
                  onChange={(e) => setCmpStart(e.target.value)}
                  className="flex-1 rounded border border-[#CBD5E1] px-2 py-1.5 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => void createCampaign()}
                className="whitespace-nowrap rounded bg-[#101C35] px-3 py-1.5 text-xs font-medium text-white"
              >
                {lang === "vi" ? "Tạo chiến dịch" : "Create Plan"}
              </button>
            </div>

            {conflicts.length > 0 && (
              <div className="rounded border border-[#F59E0B] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                {conflicts.length} {lang === "vi" ? "xung đột trùng kênh & lịch:" : "overlapping channel conflict(s):"}{" "}
                {conflicts.slice(0, 2).map((c) => `${c.campaignA} vs ${c.campaignB} (${c.channel})`).join(" · ")}
              </div>
            )}

            <div className="grid gap-2 md:grid-cols-2">
              {campaigns.length === 0 ? (
                <p className="col-span-2 py-4 text-center text-xs text-[#64748B]">
                  {lang === "vi" ? "Chưa có kế hoạch chiến dịch." : "No campaign plans yet."}
                </p>
              ) : (
                campaigns.map((c) => (
                  <div key={c.id} className="rounded border border-[#E2E8F0] p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#101C35]">{c.name}</span>
                      <button
                        type="button"
                        onClick={() => void duplicateCampaign(c.id)}
                        className="whitespace-nowrap rounded border border-[#CBD5E1] px-2 py-0.5 text-[11px] text-[#475569] hover:text-[#101C35]"
                      >
                        {lang === "vi" ? "Nhân bản" : "Duplicate"}
                      </button>
                    </div>
                    <p className="mt-1 tabular-nums text-[11px] text-[#475569]">
                      {c.startDate} → {c.endDate} · {c.durationDays}d · {c.postsPerDay} posts/day · {c.status}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === "data-health" && (
          <div className="space-y-4">
            {!dataHealth ? (
              <p className="text-xs text-[#64748B]">{lang === "vi" ? "Đang kiểm tra..." : "Checking..."}</p>
            ) : (
              <>
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="rounded border border-[#E2E8F0] p-3 text-xs">
                    <p className="text-[11px] uppercase tracking-wider text-[#64748B]">Repositories</p>
                    <p className="mt-1 font-semibold text-[#101C35]">{dataHealth.authoritativeStores.repositories.backend}</p>
                    <p className="text-[11px] text-[#475569]">
                      Durable: {String(dataHealth.authoritativeStores.repositories.durable)} · LIVE:{" "}
                      {String(dataHealth.authoritativeStores.repositories.liveExecutionAllowed)}
                    </p>
                  </div>
                  <div className="rounded border border-[#E2E8F0] p-3 text-xs">
                    <p className="text-[11px] uppercase tracking-wider text-[#64748B]">Operational Store</p>
                    <p className="mt-1 font-semibold text-[#101C35]">{dataHealth.authoritativeStores.operationalStore.backend}</p>
                    <p className="text-[11px] text-[#475569]">
                      Schema v{dataHealth.authoritativeStores.operationalStore.schemaVersion} · Durable:{" "}
                      {String(dataHealth.authoritativeStores.operationalStore.durable)}
                    </p>
                  </div>
                  <div className="rounded border border-[#E2E8F0] p-3 text-xs">
                    <p className="text-[11px] uppercase tracking-wider text-[#64748B]">Workspace Records</p>
                    <p className="mt-1 tabular-nums font-semibold text-[#101C35]">
                      {dataHealth.workspaceCounts.contentItems ?? 0} content · {dataHealth.workspaceCounts.mediaAssets ?? 0} media
                    </p>
                    <p className="tabular-nums text-[11px] text-[#475569]">
                      {dataHealth.workspaceCounts.approvalRequests ?? 0} approvals · {dataHealth.workspaceCounts.manualConfirmations ?? 0} manual
                    </p>
                  </div>
                </div>

                {dataHealth.integrityWarnings.length > 0 && (
                  <ul className="space-y-1 rounded border border-[#F59E0B] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                    {dataHealth.integrityWarnings.map((w, i) => (
                      <li key={i}>• {w}</li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                  <span className="text-[11px] text-[#64748B]">
                    billingEnabled: <strong className="text-[#101C35]">{String(dataHealth.billingEnabled)}</strong> · v{dataHealth.version}
                  </span>
                  <button
                    type="button"
                    onClick={() => void runDryRunMigration()}
                    className="whitespace-nowrap rounded bg-[#101C35] px-3 py-1.5 text-xs font-medium text-white"
                  >
                    {lang === "vi" ? "Chạy báo cáo di trú Dry-run (v2→v4)" : "Run Dry-Run Migration Report (v2→v4)"}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {tab === "brand-kb" && (
          <div className="space-y-4">
            <div className="grid gap-2 md:grid-cols-4">
              <select
                value={kbCategory}
                onChange={(e) => setKbCategory(e.target.value)}
                className="rounded border border-[#CBD5E1] px-2 py-1.5 text-xs"
              >
                <option value="guideline">guideline</option>
                <option value="product">product</option>
                <option value="persona">persona</option>
                <option value="tone">tone</option>
                <option value="approved_claim">approved_claim</option>
                <option value="prohibited_claim">prohibited_claim</option>
                <option value="faq">faq</option>
              </select>
              <input
                value={kbTitle}
                onChange={(e) => setKbTitle(e.target.value)}
                placeholder={lang === "vi" ? "Tiêu đề..." : "Entry title..."}
                className="rounded border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
              />
              <input
                value={kbContent}
                onChange={(e) => setKbContent(e.target.value)}
                placeholder={lang === "vi" ? "Nội dung quy chuẩn..." : "Rule or guideline content..."}
                className="rounded border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => void saveKbEntry()}
                className="whitespace-nowrap rounded bg-[#101C35] px-3 py-1.5 text-xs font-medium text-white"
              >
                {lang === "vi" ? "Lưu quy chuẩn" : "Save Entry"}
              </button>
            </div>
            <p className="text-[11px] text-[#64748B]">
              {lang === "vi"
                ? "Nguồn kiểm tra Brand KB hiện tại: rule_based (không tự gọi API trả phí)."
                : "Current Brand KB verification source: rule_based (no paid API invoked)."}
            </p>
            <div className="space-y-2">
              {kbItems.map((k) => (
                <div key={k.id} className="rounded border border-[#E2E8F0] p-3 text-xs">
                  <div className="font-semibold text-[#101C35]">
                    {k.title} <span className="font-normal text-[#6366F1]">({k.category})</span>
                  </div>
                  <p className="mt-1 text-[#475569]">{k.content}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "ecosystem-pilots" && (
          <div className="space-y-3">
            <p className="text-xs text-[#475569]">
              {lang === "vi"
                ? "Toàn bộ 15 thương hiệu mẫu hệ sinh thái TIM giữ nguyên chế độ DEMO_ONLY / CONFIGURATION_REQUIRED cho tới khi cấu hình kết nối chính thức."
                : "All 15 TIM ecosystem pilot templates remain DEMO_ONLY / CONFIGURATION_REQUIRED until official credentials are configured."}
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              {pilots.map((p) => (
                <div key={p.pilotId} className="rounded border border-[#E2E8F0] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#101C35]">{p.name}</span>
                    <span className="tabular-nums text-[11px] font-semibold text-[#6366F1]">{p.contentCodePrefix}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#475569]">{p.domain}</p>
                  <p className="mt-1.5 text-[11px] text-[#101C35]">{p.tagline}</p>
                  <p className="mt-2 text-[10px] font-medium uppercase tracking-wider text-[#92400E]">
                    {p.mode} · {p.connectionState}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
