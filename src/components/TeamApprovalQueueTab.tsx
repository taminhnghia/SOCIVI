import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  MessageSquare,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { FanpageAccount, Language, ScheduledPost, SocialPlatform } from "../types/app";
import {
  APPROVAL_QUEUE_UPDATED_EVENT,
  loadApprovalQueue,
  saveApprovalQueue,
  submitItemToApprovalQueue,
  type TeamApprovalItem,
} from "../utils/growthUtilitiesPack2";
import { scanSocialPolicyCompliance } from "../utils/mediaVaultAndPolicy";

interface TeamApprovalQueueTabProps {
  lang: Language;
  fanpages: FanpageAccount[];
  onApproveToSchedule: (post: Omit<ScheduledPost, "id" | "ownerId">) => void;
}

export function TeamApprovalQueueTab({
  lang,
  fanpages,
  onApproveToSchedule,
}: TeamApprovalQueueTabProps) {
  const [items, setItems] = useState<TeamApprovalItem[]>(() => loadApprovalQueue());
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "revision_requested">("all");
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [showSubmit, setShowSubmit] = useState(false);

  // Staff submission form
  const [draftTitle, setDraftTitle] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [draftPlatform, setDraftPlatform] = useState<SocialPlatform>("tiktok");
  const [draftAuthor, setDraftAuthor] = useState("Nhân viên Content");
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setItems(loadApprovalQueue());
    window.addEventListener(APPROVAL_QUEUE_UPDATED_EVENT, sync);
    return () => window.removeEventListener(APPROVAL_QUEUE_UPDATED_EVENT, sync);
  }, []);

  const pendingCount = items.filter((i) => i.status === "pending").length;
  const visible = items.filter((i) => (filter === "all" ? true : i.status === filter));

  const handleSubmitDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim() || !draftContent.trim()) return;
    const score = scanSocialPolicyCompliance(`${draftTitle}\n${draftContent}`).score;
    const next = submitItemToApprovalQueue({
      title: draftTitle.trim(),
      content: draftContent.trim(),
      platform: draftPlatform,
      contentType: draftPlatform === "tiktok" ? "short_video" : "post",
      submittedBy: draftAuthor.trim() || "Nhân viên Content",
      policyScore: score,
    });
    setItems(next);
    setDraftTitle("");
    setDraftContent("");
    setShowSubmit(false);
    setFeedbackBanner("Đã gửi bản nháp vào hàng đợi chờ Quản lý duyệt!");
    window.setTimeout(() => setFeedbackBanner(null), 3200);
  };

  const handleApprove = (item: TeamApprovalItem) => {
    const targetPage =
      fanpages.find((f) => f.platform === item.platform)?.name || fanpages[0]?.name || "Fanpage Chính";
    const todayStr = new Date().toISOString().slice(0, 10);
    onApproveToSchedule({
      title: item.title,
      content: item.content,
      contentType: item.contentType === "series" ? "image_series" : item.contentType,
      platform: item.platform,
      targetPage,
      scheduledAt: `${todayStr} 19:30`,
      crossSharePages: fanpages
        .filter((f) => f.crossShareEnabled && f.name !== targetPage)
        .slice(0, 2)
        .map((f) => f.name),
      status: "scheduled",
      estimatedReach: 32000,
    });

    const next = items.map((x) =>
      x.id === item.id
        ? {
            ...x,
            status: "approved" as const,
            reviewerNote: noteById[item.id]?.trim() || "Đã duyệt & đẩy lên lịch đăng tự động.",
            reviewedAt: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
          }
        : x,
    );
    setItems(next);
    saveApprovalQueue(next);
    setFeedbackBanner(`Đã duyệt "${item.title}" và đẩy thẳng vào Lịch đăng (19:30)!`);
    window.setTimeout(() => setFeedbackBanner(null), 3500);
  };

  const handleRequestRevision = (item: TeamApprovalItem) => {
    const note = noteById[item.id]?.trim() || "Vui lòng rút gọn 3 giây mở đầu và kiểm tra lại CTA.";
    const next = items.map((x) =>
      x.id === item.id
        ? {
            ...x,
            status: "revision_requested" as const,
            reviewerNote: note,
            reviewedAt: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
          }
        : x,
    );
    setItems(next);
    saveApprovalQueue(next);
  };

  const handleDelete = (id: string) => {
    const next = items.filter((x) => x.id !== id);
    setItems(next);
    saveApprovalQueue(next);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi"
                ? `Hàng Đợi Phê Duyệt Đội Nhóm (${pendingCount} chờ duyệt)`
                : `Team Content Approval Queue (${pendingCount} pending)`}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Nhân viên gửi nháp video/bài viết — Quản lý xem điểm Policy Guard ngay trên điện thoại và bấm Duyệt lên lịch hoặc Yêu cầu sửa.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowSubmit((v) => !v)}
          className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Gửi nháp chờ duyệt</span>
        </button>
      </div>

      {feedbackBanner && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          {feedbackBanner}
        </div>
      )}

      {showSubmit && (
        <form
          onSubmit={handleSubmitDraft}
          className="p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              required
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Tiêu đề bài viết / video..."
              className="sm:col-span-2 min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <select
              value={draftPlatform}
              onChange={(e) => setDraftPlatform(e.target.value as SocialPlatform)}
              className="min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              <option value="tiktok">TikTok Video</option>
              <option value="facebook">Facebook Fanpage</option>
              <option value="instagram">Instagram Reels</option>
              <option value="youtube">YouTube Shorts</option>
            </select>
          </div>
          <textarea
            rows={3}
            required
            value={draftContent}
            onChange={(e) => setDraftContent(e.target.value)}
            placeholder="Nội dung kịch bản, phụ đề hoặc caption gửi Quản lý duyệt..."
            className="w-full p-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <input
              type="text"
              value={draftAuthor}
              onChange={(e) => setDraftAuthor(e.target.value)}
              placeholder="Tên người gửi..."
              className="min-h-[38px] px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <button
              type="submit"
              className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              Gửi sang Hàng đợi duyệt
            </button>
          </div>
        </form>
      )}

      {/* Status Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mobile-scroll-tabs">
        {[
          { id: "all" as const, label: `Tất cả (${items.length})` },
          { id: "pending" as const, label: `Chờ duyệt (${pendingCount})` },
          { id: "revision_requested" as const, label: "Cần chỉnh sửa" },
          { id: "approved" as const, label: "Đã duyệt lên lịch" },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 ${
              filter === f.id
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Queue List */}
      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
            Không có mục nào trong danh sách này.
          </div>
        ) : (
          visible.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-bold uppercase px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300">
                      {item.platform}
                    </span>
                    {item.durationLabel && (
                      <span className="font-mono text-slate-500">{item.durationLabel}</span>
                    )}
                    <span className="inline-flex items-center gap-1 font-mono text-emerald-700 dark:text-emerald-400">
                      <ShieldCheck className="w-3 h-3" />
                      Policy {item.policyScore}/100
                    </span>
                    <span className="text-slate-500">
                      · {item.submittedBy} ({item.submittedAt})
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-md ${
                      item.status === "approved"
                        ? "bg-emerald-50 text-emerald-700"
                        : item.status === "revision_requested"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-blue-50 text-blue-700"
                    }`}
                  >
                    {item.status === "approved"
                      ? "Đã duyệt lên lịch"
                      : item.status === "revision_requested"
                        ? "Yêu cầu sửa"
                        : "Đang chờ duyệt"}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Xóa mục"
                    className="text-slate-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200/80 dark:border-slate-800">
                {item.content}
              </p>

              {item.reviewerNote && (
                <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 flex items-start gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    <strong>Ghi chú duyệt ({item.reviewedAt}):</strong> {item.reviewerNote}
                  </span>
                </div>
              )}

              {item.status !== "approved" && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={noteById[item.id] || ""}
                    onChange={(e) =>
                      setNoteById((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Nhập ghi chú chỉnh sửa cho nhân viên (nếu cần)..."
                    className="flex-1 min-h-[40px] px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                  <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRequestRevision(item)}
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Yêu cầu sửa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprove(item)}
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Duyệt & Lên lịch</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
