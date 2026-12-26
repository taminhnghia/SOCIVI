/**
 * SOCIVI V2 (/v2/queue & /v2/inbox) — MP167 Publishing Queue & Social Inbox.
 * Zero duplicate queues: reads & mutates real App.tsx state and existing backend APIs:
 * - GET/POST /api/automation/jobs (+ retry / cancel)
 * - GET      /api/socivi/v29/inbox
 * - GET      /api/social/capabilities
 * - POST     /api/ai/natural-reply
 */
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Inbox,
  Layers,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import type { ContactLead, ScheduledPost } from "../../types/app";
import type { SociviV2SharedProps } from "../types";
import {
  V2Banner,
  V2Card,
  V2Drawer,
  V2EmptyState,
  V2Field,
  V2LoadingSkeleton,
  V2PageHeader,
  V2SegmentedTabs,
  V2StatusText,
  v2BtnDanger,
  v2BtnPrimary,
  v2BtnSecondary,
} from "../components/V2Primitives";
import { loadLocalJson, saveLocalJson, statusLabelViEn } from "../utils/v2Helpers";

const LegacyNetworkCrmView = lazy(() =>
  import("../../components/NetworkCrmView").then((m) => ({ default: m.NetworkCrmView })),
);

interface ServerJob {
  id: string;
  title?: string;
  platform?: string;
  targetPage?: string;
  status: string;
  scheduledAt?: string;
  attempts?: number;
  error?: string;
  lastError?: string;
  providerResponse?: string;
  updatedAt?: string;
}

interface InboxThread {
  id: string;
  authorName: string;
  channel: string;
  source: "crm" | "webhook";
  text: string;
  timestamp: string;
  status: ContactLead["friendStatus"] | string;
  contactRef?: ContactLead;
}

interface CapabilitiesPayload {
  facebook?: { publish?: boolean; reply?: boolean; configured?: boolean };
  [key: string]: unknown;
}

export const V2PublishingQueueView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, posts, workspaceNamespace, onUpdatePostStatus, onReschedulePost, onNavigateV2, onNotify } = ctx;
  const wsHeader = { "x-workspace-id": workspaceNamespace || "roar-coffee-pilot" };

  const [tab, setTab] = useState<"scheduled" | "published" | "failed" | "jobs">("scheduled");
  const [jobs, setJobs] = useState<ServerJob[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [detailJob, setDetailJob] = useState<ServerJob | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<ScheduledPost | null>(null);
  const [rescheduleValue, setRescheduleValue] = useState("");
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    setLoadingJobs(true);
    setJobsError(null);
    try {
      const res = await fetch("/api/automation/jobs", { headers: wsHeader });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { jobs?: ServerJob[] } | ServerJob[];
      setJobs(Array.isArray(json) ? json : json.jobs ?? []);
    } catch (err) {
      setJobsError(err instanceof Error ? err.message : "Unable to load publishing jobs.");
    } finally {
      setLoadingJobs(false);
    }
  }, [workspaceNamespace]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const scheduledPosts = useMemo(
    () => posts.filter((p) => p.status === "scheduled" || p.status === "pending_approval"),
    [posts],
  );
  const publishedPosts = useMemo(() => posts.filter((p) => p.status === "published"), [posts]);
  const failedJobs = useMemo(
    () => jobs.filter((j) => ["failed", "dead_letter", "error"].includes(String(j.status || "").toLowerCase())),
    [jobs],
  );

  const retryJob = async (jobId: string) => {
    setActionBusyId(jobId);
    try {
      const res = await fetch(`/api/automation/jobs/${encodeURIComponent(jobId)}/retry`, {
        method: "POST",
        headers: wsHeader,
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error || `HTTP ${res.status}`);
      }
      onNotify(lang === "vi" ? "Đã xếp lại lịch thử lại cho tác vụ." : "Job queued for retry.");
      await loadJobs();
    } catch (err) {
      setJobsError(err instanceof Error ? err.message : "Retry failed.");
    } finally {
      setActionBusyId(null);
    }
  };

  const cancelJob = async (jobId: string) => {
    setActionBusyId(jobId);
    try {
      const res = await fetch(`/api/automation/jobs/${encodeURIComponent(jobId)}/cancel`, {
        method: "POST",
        headers: wsHeader,
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error || `HTTP ${res.status}`);
      }
      onNotify(lang === "vi" ? "Đã hủy tác vụ xuất bản." : "Job cancelled.");
      await loadJobs();
    } catch (err) {
      setJobsError(err instanceof Error ? err.message : "Cancel failed.");
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <V2PageHeader
        title={lang === "vi" ? "Hàng đợi xuất bản" : "Publishing Queue"}
        subtitle={
          lang === "vi"
            ? "Theo dõi bài đã lên lịch, lịch sử xuất bản, bài lỗi và chi tiết phản hồi từ nhà cung cấp."
            : "Monitor scheduled posts, published history, failed jobs, retry controls, and provider error details."
        }
        actions={
          <>
            <button type="button" onClick={() => void loadJobs()} className={v2BtnSecondary} disabled={loadingJobs}>
              <RefreshCw className={`h-3.5 w-3.5 ${loadingJobs ? "animate-spin" : ""}`} />
              {lang === "vi" ? "Làm mới" : "Refresh"}
            </button>
            <button type="button" onClick={() => onNavigateV2("composer")} className={v2BtnPrimary}>
              <Plus className="h-3.5 w-3.5" />
              {lang === "vi" ? "Soạn bài mới" : "Compose"}
            </button>
          </>
        }
      />

      {jobsError && <V2Banner tone="warning" message={jobsError} />}

      <V2SegmentedTabs<"scheduled" | "published" | "failed" | "jobs">
        ariaLabel="Queue tabs"
        value={tab}
        onChange={setTab}
        options={[
          { id: "scheduled", label: lang === "vi" ? "Đã lên lịch" : "Scheduled", count: scheduledPosts.length },
          { id: "published", label: lang === "vi" ? "Đã xuất bản" : "Published", count: publishedPosts.length },
          { id: "failed", label: lang === "vi" ? "Lỗi / DLQ" : "Failed / DLQ", count: failedJobs.length },
          { id: "jobs", label: lang === "vi" ? "Tất cả tác vụ" : "Server Jobs", count: jobs.length },
        ]}
      />

      {(tab === "scheduled" || tab === "published") && (
        <V2Card padding="none" className="overflow-hidden">
          {(() => {
            const list = tab === "scheduled" ? scheduledPosts : publishedPosts;
            if (list.length === 0) {
              return (
                <V2EmptyState
                  icon={<Layers className="h-6 w-6" />}
                  title={
                    tab === "scheduled"
                      ? lang === "vi"
                        ? "Chưa có bài viết trong hàng đợi"
                        : "Publishing queue is empty"
                      : lang === "vi"
                        ? "Chưa có bài viết đã xuất bản"
                        : "No published history yet"
                  }
                  description={
                    lang === "vi"
                      ? "Tạo bài viết hoặc duyệt bài nháp để đưa vào hàng đợi xuất bản."
                      : "Schedule a post or approve drafts from the Content Hub."
                  }
                  action={
                    <button type="button" onClick={() => onNavigateV2("composer")} className={v2BtnPrimary}>
                      <Plus className="h-3.5 w-3.5" />
                      {lang === "vi" ? "Lên lịch bài mới" : "Schedule post"}
                    </button>
                  }
                />
              );
            }
            return (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b v2-hairline text-[11px] font-medium text-[var(--v2-ink-subtle)]">
                      <th className="px-5 py-2.5">{lang === "vi" ? "Bài viết" : "Post"}</th>
                      <th className="px-3 py-2.5">{lang === "vi" ? "Kênh" : "Channel"}</th>
                      <th className="px-3 py-2.5">{lang === "vi" ? "Trạng thái" : "Status"}</th>
                      <th className="px-3 py-2.5 text-right">{lang === "vi" ? "Thời gian" : "Scheduled"}</th>
                      <th className="px-5 py-2.5 text-right">{lang === "vi" ? "Thao tác" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y v2-hairline">
                    {list.map((post) => {
                      const st = statusLabelViEn(post.status, lang);
                      return (
                        <tr key={post.id} className="hover:bg-[var(--v2-surface-subtle)]">
                          <td className="px-5 py-3">
                            <div className="max-w-[280px] truncate font-medium text-[var(--v2-ink)]">{post.title}</div>
                          </td>
                          <td className="px-3 py-3 text-[var(--v2-ink-muted)] whitespace-nowrap">
                            {post.platform} · {post.targetPage}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <V2StatusText label={st.label} tone={st.tone} />
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-[11px] text-[var(--v2-ink-subtle)] tabular-nums whitespace-nowrap">
                            {post.scheduledAt || "—"}
                          </td>
                          <td className="px-5 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {tab === "scheduled" && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRescheduleTarget(post);
                                      setRescheduleValue(post.scheduledAt ? post.scheduledAt.replace(" ", "T").slice(0, 16) : "");
                                    }}
                                    className={v2BtnSecondary}
                                  >
                                    {lang === "vi" ? "Dời lịch" : "Reschedule"}
                                  </button>
                                  {post.status === "pending_approval" && (
                                    <button
                                      type="button"
                                      onClick={() => onUpdatePostStatus(post.id, "scheduled")}
                                      className={v2BtnPrimary}
                                    >
                                      {lang === "vi" ? "Duyệt" : "Approve"}
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </V2Card>
      )}

      {(tab === "failed" || tab === "jobs") && (
        <V2Card padding="none" className="overflow-hidden">
          {loadingJobs ? (
            <V2LoadingSkeleton rows={4} />
          ) : (() => {
            const list = tab === "failed" ? failedJobs : jobs;
            if (list.length === 0) {
              return (
                <V2EmptyState
                  icon={<AlertTriangle className="h-6 w-6" />}
                  title={
                    tab === "failed"
                      ? lang === "vi"
                        ? "Không có tác vụ lỗi"
                        : "No failed jobs or dead letters"
                      : lang === "vi"
                        ? "Chưa có tác vụ máy chủ"
                        : "No server publishing jobs recorded"
                  }
                  description={
                    lang === "vi"
                      ? "Các lệnh xuất bản qua backend worker sẽ hiển thị tại đây cùng mã lỗi nhà cung cấp."
                      : "Worker-dispatched publishing jobs and provider responses appear here."
                  }
                />
              );
            }
            return (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b v2-hairline text-[11px] font-medium text-[var(--v2-ink-subtle)]">
                      <th className="px-5 py-2.5">Job ID</th>
                      <th className="px-3 py-2.5">{lang === "vi" ? "Trạng thái" : "Status"}</th>
                      <th className="px-3 py-2.5">{lang === "vi" ? "Lỗi / Phản hồi" : "Error / Provider detail"}</th>
                      <th className="px-3 py-2.5 text-right">{lang === "vi" ? "Lần thử" : "Attempts"}</th>
                      <th className="px-5 py-2.5 text-right">{lang === "vi" ? "Thao tác" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y v2-hairline">
                    {list.map((job) => {
                      const isFailed = ["failed", "dead_letter", "error"].includes(String(job.status || "").toLowerCase());
                      return (
                        <tr key={job.id} className="hover:bg-[var(--v2-surface-subtle)]">
                          <td className="px-5 py-3 font-mono text-[11px] text-[var(--v2-ink)]">
                            <button type="button" onClick={() => setDetailJob(job)} className="hover:underline">
                              {job.id}
                            </button>
                          </td>
                          <td className="px-3 py-3">
                            <V2StatusText label={job.status} tone={isFailed ? "danger" : "neutral"} />
                          </td>
                          <td className="px-3 py-3 max-w-[300px] truncate text-[var(--v2-ink-muted)]">
                            {job.lastError || job.error || "—"}
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums">{job.attempts ?? 1}</td>
                          <td className="px-5 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {isFailed && (
                                <button
                                  type="button"
                                  disabled={actionBusyId === job.id}
                                  onClick={() => void retryJob(job.id)}
                                  className={v2BtnSecondary}
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  {lang === "vi" ? "Thử lại" : "Retry"}
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={actionBusyId === job.id}
                                onClick={() => void cancelJob(job.id)}
                                className={v2BtnDanger}
                              >
                                <XCircle className="h-3 w-3" />
                                {lang === "vi" ? "Hủy" : "Cancel"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </V2Card>
      )}

      {/* Reschedule Drawer */}
      <V2Drawer
        open={Boolean(rescheduleTarget)}
        title={lang === "vi" ? "Dời lịch xuất bản" : "Reschedule post"}
        subtitle={rescheduleTarget?.title}
        onClose={() => setRescheduleTarget(null)}
        footer={
          <button
            type="button"
            onClick={() => {
              if (rescheduleTarget && rescheduleValue) {
                onReschedulePost(rescheduleTarget.id, rescheduleValue.replace("T", " "));
                onNotify(lang === "vi" ? "Đã cập nhật lịch đăng." : "Post rescheduled.");
              }
              setRescheduleTarget(null);
            }}
            className={v2BtnPrimary}
          >
            {lang === "vi" ? "Lưu lịch mới" : "Save"}
          </button>
        }
      >
        <V2Field label={lang === "vi" ? "Ngày & giờ mới" : "New date & time"}>
          <input
            type="datetime-local"
            value={rescheduleValue}
            onChange={(e) => setRescheduleValue(e.target.value)}
            className="v2-input w-full rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
          />
        </V2Field>
      </V2Drawer>

      {/* Provider Error Detail Drawer */}
      <V2Drawer
        open={Boolean(detailJob)}
        title={lang === "vi" ? "Chi tiết tác vụ & lỗi nhà cung cấp" : "Job & Provider Error Details"}
        subtitle={detailJob?.id}
        onClose={() => setDetailJob(null)}
      >
        {detailJob && (
          <pre className="whitespace-pre-wrap break-all rounded-lg bg-[var(--v2-surface-subtle)] p-4 font-mono text-[11px] text-[var(--v2-ink)]">
            {JSON.stringify(detailJob, null, 2)}
          </pre>
        )}
      </V2Drawer>
    </div>
  );
};

export const V2SocialInboxView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, contacts, team, workspaceNamespace, persona, onUpdateContact, onNotify } = ctx;
  const wsHeader = { "x-workspace-id": workspaceNamespace || "roar-coffee-pilot" };
  const assignStorageKey = `socivi_v2_inbox_assign_${workspaceNamespace || "default"}`;

  const [mode, setMode] = useState<"inbox" | "crm">("inbox");
  const [webhookMessages, setWebhookMessages] = useState<InboxThread[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>("");
  const [noteInput, setNoteInput] = useState("");
  const [replyDraft, setReplyDraft] = useState("");
  const [generatingDraft, setGeneratingDraft] = useState(false);
  const [replyAllowed, setReplyAllowed] = useState<boolean>(false);
  const [replyReason, setReplyReason] = useState<string>("");
  const [assignments, setAssignments] = useState<Record<string, string>>(() =>
    loadLocalJson<Record<string, string>>(assignStorageKey, {}),
  );
  const crmMetaStorageKey = `socivi_v2_crm_meta_${workspaceNamespace || "default"}`;
  const [crmMeta, setCrmMeta] = useState<
    Record<string, { stage: string; consent: boolean; followUpDate: string }>
  >(() => loadLocalJson(crmMetaStorageKey, {}));
  const [segmentFilter, setSegmentFilter] = useState<string>("all");
  const [maskExportPii, setMaskExportPii] = useState<boolean>(true);

  const updateCrmMeta = (id: string, patch: Partial<{ stage: string; consent: boolean; followUpDate: string }>) => {
    setCrmMeta((prev) => {
      const current = prev[id] ?? { stage: "new", consent: false, followUpDate: "" };
      const next = { ...prev, [id]: { ...current, ...patch } };
      saveLocalJson(crmMetaStorageKey, next);
      return next;
    });
  };

  const computeLeadScore = (t: InboxThread) => {
    const meta = crmMeta[t.id] ?? { stage: "new", consent: false, followUpDate: "" };
    let score = 0;
    if (t.contactRef?.phone) score += 20;
    if (meta.consent) score += 15;
    if (t.text && t.text.trim().length > 10) score += 15;
    if (meta.stage === "qualified" || meta.stage === "proposal" || meta.stage === "won") score += 25;
    if (meta.followUpDate) score += 15;
    if (t.source === "webhook") score += 10;
    return Math.min(100, score);
  };

  const exportLeadsCsv = () => {
    const headers = ["id", "name", "phone", "channel", "stage", "consent", "followUpDate", "score"];
    const maskPhone = (p: string) => (p.length <= 4 ? "****" : `${"*".repeat(Math.max(2, p.length - 4))}${p.slice(-4)}`);
    const rows = threads.map((t) => {
      const meta = crmMeta[t.id] ?? { stage: "new", consent: false, followUpDate: "" };
      const rawPhone = t.contactRef?.phone || "";
      const phone = maskExportPii && rawPhone ? maskPhone(rawPhone) : rawPhone;
      return [t.id, t.authorName, phone, t.channel, meta.stage, String(meta.consent), meta.followUpDate, String(computeLeadScore(t))]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(",");
    });
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "socivi-leads.csv";
    a.click();
    URL.revokeObjectURL(a.href);
    onNotify(lang === "vi" ? "Đã xuất danh sách khách hàng tiềm năng (CSV)." : "Exported CRM leads CSV.");
  };

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetch("/api/socivi/v29/inbox", { headers: wsHeader }),
      fetch("/api/social/capabilities"),
    ]).then(async ([inboxRes, capRes]) => {
      if (!active) return;
      if (inboxRes.status === "fulfilled" && inboxRes.value.ok) {
        const json = (await inboxRes.value.json()) as {
          events?: Array<{ id?: string; authorName?: string; channel?: string; text?: string; message?: string; receivedAt?: string }>;
          items?: Array<{ id?: string; authorName?: string; channel?: string; text?: string; message?: string; receivedAt?: string }>;
        };
        const raw = json.events ?? json.items ?? [];
        setWebhookMessages(
          raw.map((e, i) => ({
            id: e.id || `wh-${i}`,
            authorName: e.authorName || "Customer",
            channel: e.channel || "meta-webhook",
            source: "webhook",
            text: e.text || e.message || "",
            timestamp: e.receivedAt || "",
            status: "incoming",
          })),
        );
      }
      if (capRes.status === "fulfilled" && capRes.value.ok) {
        const cap = (await capRes.value.json()) as CapabilitiesPayload;
        const allowed = Boolean(cap.facebook?.reply && cap.facebook?.configured);
        setReplyAllowed(allowed);
        setReplyReason(
          allowed
            ? ""
            : lang === "vi"
              ? "Cần xác minh quyền pages_messaging / pages_manage_engagement trên Meta trước khi gửi trả lời trực tiếp."
              : "Provider messaging/comment reply permissions are not verified yet; live send is disabled honestly.",
        );
      } else {
        setReplyAllowed(false);
        setReplyReason(
          lang === "vi"
            ? "Không kiểm tra được quyền phản hồi nhà cung cấp."
            : "Could not verify provider reply permissions.",
        );
      }
    });
    return () => {
      active = false;
    };
  }, [workspaceNamespace, lang]);

  const threads = useMemo<InboxThread[]>(() => {
    const crmThreads: InboxThread[] = contacts.map((c) => ({
      id: c.id,
      authorName: c.fullName,
      channel: c.sourceGroup || "CRM",
      source: "crm",
      text: c.lastInteractionSummary || c.interest || "",
      timestamp: c.city || "",
      status: c.friendStatus,
      contactRef: c,
    }));
    const all = [...webhookMessages, ...crmThreads];
    const q = search.trim().toLowerCase();
    return all.filter((t) => {
      if (segmentFilter !== "all") {
        const meta = crmMeta[t.id] ?? { stage: "new", consent: false, followUpDate: "" };
        if (meta.stage !== segmentFilter) return false;
      }
      if (!q) return true;
      return `${t.authorName} ${t.channel} ${t.text}`.toLowerCase().includes(q);
    });
  }, [contacts, webhookMessages, search, segmentFilter, crmMeta]);

  const activeThread = threads.find((t) => t.id === selectedId) ?? threads[0] ?? null;

  useEffect(() => {
    if (activeThread) {
      setNoteInput(activeThread.contactRef?.lastInteractionSummary || "");
    }
  }, [activeThread?.id]);

  const saveInternalNote = async () => {
    if (!activeThread?.contactRef) {
      onNotify(
        lang === "vi"
          ? "Chỉ lưu ghi chú nội bộ trực tiếp cho liên hệ CRM."
          : "Internal notes persist directly on synced CRM contacts.",
      );
      return;
    }
    await onUpdateContact(activeThread.contactRef.id, {
      lastInteractionSummary: noteInput.trim(),
    });
    onNotify(lang === "vi" ? "Đã lưu ghi chú nội bộ." : "Internal note saved.");
  };

  const assignMember = (threadId: string, memberName: string) => {
    const next = { ...assignments, [threadId]: memberName };
    setAssignments(next);
    saveLocalJson(assignStorageKey, next);
    onNotify(
      lang === "vi" ? `Đã phân công cho ${memberName || "Chưa gán"}.` : `Assigned to ${memberName || "Unassigned"}.`,
    );
  };

  const generateAiReplyDraft = async () => {
    if (!activeThread) return;
    setGeneratingDraft(true);
    try {
      const res = await fetch("/api/ai/natural-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          comment: activeThread.text || activeThread.authorName,
          postContext: activeThread.channel,
          personaName: persona.name,
          personaTone: persona.tone,
          language: lang,
        }),
      });
      const json = (await res.json()) as { reply?: string; message?: string; error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setReplyDraft(json.reply || json.message || "");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not generate reply draft.");
    } finally {
      setGeneratingDraft(false);
    }
  };

  return (
    <div className="space-y-5">
      <V2PageHeader
        title={lang === "vi" ? "Hộp thư Social & Leads" : "Social Inbox & Leads"}
        subtitle={
          lang === "vi"
            ? "Quản lý bình luận, tin nhắn, phân công nhân sự và ghi chú nội bộ. Nút gửi live chỉ mở khi nhà cung cấp cấp quyền."
            : "Triage conversations, assign owners, record internal notes, and draft replies. Live send unlocks only with verified provider permissions."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--v2-ink-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={maskExportPii}
                onChange={(e) => setMaskExportPii(e.target.checked)}
              />
              {lang === "vi" ? "Che số điện thoại khi xuất" : "Mask PII on export"}
            </label>
            <button type="button" onClick={exportLeadsCsv} className={v2BtnSecondary}>
              {lang === "vi" ? "Xuất CSV" : "Export CSV"}
            </button>
            <V2SegmentedTabs<"inbox" | "crm">
              ariaLabel={lang === "vi" ? "Chế độ hộp thư" : "Inbox mode"}
              value={mode}
              onChange={setMode}
              options={[
                { id: "inbox", label: lang === "vi" ? "Hộp thư" : "Inbox", count: threads.length },
                { id: "crm", label: lang === "vi" ? "CRM đầy đủ" : "Full CRM" },
              ]}
            />
          </div>
        }
      />

      {mode === "crm" ? (
        <Suspense fallback={<V2LoadingSkeleton rows={5} />}>
          <LegacyNetworkCrmView
            lang={ctx.lang}
            contacts={ctx.contacts}
            fanpages={ctx.fanpages}
            posts={ctx.posts}
            persona={ctx.persona}
            antiBan={ctx.antiBan}
            ownerId={ctx.ownerId}
            onImportContacts={ctx.onImportContacts}
            onUpdateContact={ctx.onUpdateContact}
          />
        </Suspense>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Conversation List */}
          <V2Card padding="none" className="lg:col-span-5 flex flex-col overflow-hidden">
            <div className="border-b v2-hairline p-3 space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--v2-ink-subtle)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={lang === "vi" ? "Tìm hội thoại..." : "Search conversations..."}
                  className="v2-input w-full rounded-lg py-1.5 pl-9 pr-3 text-xs"
                />
              </div>
              <select
                aria-label={lang === "vi" ? "Lọc theo giai đoạn" : "Filter pipeline stage"}
                value={segmentFilter}
                onChange={(e) => setSegmentFilter(e.target.value)}
                className="v2-input w-full rounded-lg px-2.5 py-1.5 text-xs"
              >
                <option value="all">{lang === "vi" ? "Tất cả giai đoạn" : "All stages"}</option>
                <option value="new">{lang === "vi" ? "Mới" : "New"}</option>
                <option value="contacted">{lang === "vi" ? "Đã liên hệ" : "Contacted"}</option>
                <option value="qualified">{lang === "vi" ? "Tiềm năng cao" : "Qualified"}</option>
                <option value="proposal">{lang === "vi" ? "Đã báo giá" : "Proposal"}</option>
                <option value="won">{lang === "vi" ? "Thành công" : "Won"}</option>
                <option value="lost">{lang === "vi" ? "Dừng theo dõi" : "Lost"}</option>
              </select>
            </div>
            <div className="max-h-[540px] divide-y v2-hairline overflow-y-auto">
              {threads.length === 0 ? (
                <V2EmptyState
                  icon={<Inbox className="h-6 w-6" />}
                  title={lang === "vi" ? "Hộp thư trống" : "No conversations yet"}
                  description={
                    lang === "vi"
                      ? "Các bình luận webhook và khách hàng tiềm năng CRM sẽ xuất hiện tại đây."
                      : "Incoming webhook comments and CRM leads appear here automatically."
                  }
                />
              ) : (
                threads.map((t) => {
                  const selected = activeThread?.id === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      className={`w-full px-4 py-3 text-left text-xs transition-colors ${
                        selected ? "bg-[var(--v2-accent-soft)]" : "hover:bg-[var(--v2-surface-subtle)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-[var(--v2-ink)]">{t.authorName}</span>
                        <span className="font-mono text-[10px] text-[#6366F1] tabular-nums">
                          {computeLeadScore(t)}/100
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[var(--v2-ink-subtle)]">
                        {t.channel} · {assignments[t.id] || (lang === "vi" ? "Chưa gán" : "Unassigned")}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[var(--v2-ink-muted)]">{t.text || "—"}</p>
                    </button>
                  );
                })
              )}
            </div>
          </V2Card>

          {/* Conversation Detail & Notes */}
          <V2Card className="lg:col-span-7 space-y-5">
            {!activeThread ? (
              <V2EmptyState
                icon={<MessageSquare className="h-6 w-6" />}
                title={lang === "vi" ? "Chọn một hội thoại" : "Select a conversation"}
                description={
                  lang === "vi"
                    ? "Chọn liên hệ ở danh sách bên trái để xem chi tiết, ghi chú nội bộ và soạn trả lời."
                    : "Choose a thread on the left to assign owners, add internal notes, or draft replies."
                }
              />
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b v2-hairline pb-4">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--v2-ink)]">{activeThread.authorName}</h2>
                    <div className="mt-0.5 text-xs text-[var(--v2-ink-subtle)]">
                      {activeThread.channel} · {activeThread.status}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-[var(--v2-ink-subtle)]" />
                    <select
                      aria-label="Assign conversation"
                      value={assignments[activeThread.id] || ""}
                      onChange={(e) => assignMember(activeThread.id, e.target.value)}
                      className="v2-input rounded-lg px-2.5 py-1.5 text-xs"
                    >
                      <option value="">{lang === "vi" ? "Chưa phân công" : "Unassigned"}</option>
                      {team.map((m) => (
                        <option key={m.id} value={m.displayName}>
                          {m.displayName} ({m.role})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="rounded-lg bg-[var(--v2-surface-subtle)] p-4 text-xs leading-relaxed text-[var(--v2-ink)]">
                  {activeThread.text || (lang === "vi" ? "Chưa có nội dung tin nhắn." : "No message text captured.")}
                </div>

                {/* CRM Pipeline, Lead Score, Follow-up & Consent */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 border-t v2-hairline pt-4">
                  <V2Field label={`${lang === "vi" ? "Giai đoạn" : "Pipeline stage"} (${computeLeadScore(activeThread)}/100)`}>
                    <select
                      value={crmMeta[activeThread.id]?.stage || "new"}
                      onChange={(e) => updateCrmMeta(activeThread.id, { stage: e.target.value })}
                      className="v2-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                    >
                      <option value="new">{lang === "vi" ? "Mới" : "New"}</option>
                      <option value="contacted">{lang === "vi" ? "Đã liên hệ" : "Contacted"}</option>
                      <option value="qualified">{lang === "vi" ? "Tiềm năng cao" : "Qualified"}</option>
                      <option value="proposal">{lang === "vi" ? "Đã báo giá" : "Proposal"}</option>
                      <option value="won">{lang === "vi" ? "Thành công" : "Won"}</option>
                      <option value="lost">{lang === "vi" ? "Dừng theo dõi" : "Lost"}</option>
                    </select>
                  </V2Field>
                  <V2Field label={lang === "vi" ? "Lịch nhắc chăm sóc" : "Follow-up reminder"}>
                    <input
                      type="date"
                      value={crmMeta[activeThread.id]?.followUpDate || ""}
                      onChange={(e) => updateCrmMeta(activeThread.id, { followUpDate: e.target.value })}
                      className="v2-input w-full rounded-lg px-2.5 py-1.5 text-xs font-mono"
                    />
                  </V2Field>
                  <div className="flex items-end pb-1">
                    <label className="inline-flex items-center gap-2 text-xs text-[var(--v2-ink)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(crmMeta[activeThread.id]?.consent)}
                        onChange={(e) => updateCrmMeta(activeThread.id, { consent: e.target.checked })}
                      />
                      {lang === "vi" ? "Đã đồng ý liên hệ" : "Consent granted"}
                    </label>
                  </div>
                </div>

                {/* Internal Notes */}
                <div className="space-y-2 border-t v2-hairline pt-4">
                  <V2Field label={lang === "vi" ? "Ghi chú nội bộ (lưu vào CRM)" : "Internal team note (persisted to CRM)"}>
                    <textarea
                      rows={3}
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder={lang === "vi" ? "Ghi nhận nhu cầu khách, lịch gọi lại..." : "Log context, follow-up plan..."}
                      className="v2-input w-full rounded-lg px-3 py-2 text-xs"
                    />
                  </V2Field>
                  <button type="button" onClick={() => void saveInternalNote()} className={v2BtnSecondary}>
                    {lang === "vi" ? "Lưu ghi chú" : "Save note"}
                  </button>
                </div>

                {/* Reply Composer (Strictly gated on real provider permissions) */}
                <div className="space-y-3 border-t v2-hairline pt-4">
                  {!replyAllowed && replyReason && (
                    <V2Banner tone="warning" title={lang === "vi" ? "Gửi trả lời live đang khóa" : "Live reply disabled"} message={replyReason} />
                  )}
                  <V2Field label={lang === "vi" ? "Bản nháp phản hồi" : "Reply draft"}>
                    <textarea
                      rows={3}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder={lang === "vi" ? "Soạn câu trả lời hoặc nhờ AI gợi ý..." : "Draft reply or generate a suggestion..."}
                      className="v2-input w-full rounded-lg px-3 py-2 text-xs"
                    />
                  </V2Field>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={generatingDraft}
                      onClick={() => void generateAiReplyDraft()}
                      className={v2BtnSecondary}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {generatingDraft
                        ? lang === "vi"
                          ? "Đang gợi ý..."
                          : "Drafting..."
                        : lang === "vi"
                          ? "Gợi ý trả lời (AI)"
                          : "AI Draft Reply"}
                    </button>
                    <button
                      type="button"
                      disabled={!replyAllowed || !replyDraft.trim()}
                      onClick={() =>
                        onNotify(lang === "vi" ? "Chức năng gửi trực tiếp cần xác minh OAuth." : "Live send requires verified OAuth.")
                      }
                      className={v2BtnPrimary}
                    >
                      <Send className="h-3.5 w-3.5" />
                      {lang === "vi" ? "Gửi trực tiếp" : "Send Live Reply"}
                    </button>
                  </div>
                </div>
              </>
            )}
          </V2Card>
        </div>
      )}
    </div>
  );
};
