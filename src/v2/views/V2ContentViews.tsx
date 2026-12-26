/**
 * SOCIVI V2 (/v2/content & /v2/composer) — MP164 Complete Content Hub & Unified Composer.
 * Reuses shared App.tsx posts queue and /api/platform/* endpoints with zero duplication.
 */
import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock,
  Copy,
  FolderOpen,
  History,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Plus,
  Search,
  Send,
  Tag,
  Trash2,
} from "lucide-react";
import type { ScheduledPost, SocialPlatform } from "../../types/app";
import type { SociviV2SharedProps } from "../types";
import {
  V2Banner,
  V2Card,
  V2ConfirmDialog,
  V2Drawer,
  V2EmptyState,
  V2Field,
  V2PageHeader,
  V2SegmentedTabs,
  V2StatusText,
  v2BtnDanger,
  v2BtnPrimary,
  v2BtnSecondary,
} from "../components/V2Primitives";
import {
  PLATFORM_CHAR_LIMITS,
  PLATFORM_OPTIONS,
  loadLocalJson,
  saveLocalJson,
  statusLabelViEn,
} from "../utils/v2Helpers";

interface PostMetaMap {
  [postId: string]: {
    folder?: string;
    tags?: string[];
    versions?: Array<{ version: number; at: string; note: string; title: string }>;
  };
}

interface MediaAssetLite {
  assetId: string;
  filename: string;
  folder: string;
  aspectRatio: string;
  mediaType: "image" | "video" | "audio";
  url?: string;
}

interface DraftState {
  title: string;
  content: string;
  platform: SocialPlatform;
  targetPage: string;
  contentType: ScheduledPost["contentType"];
  scheduledAt: string;
  folder: string;
  tagsInput: string;
  platformOverrides: Partial<Record<SocialPlatform, string>>;
  attachedAssetIds: string[];
  savedAt: string;
}

function getMetaKey(ws: string) {
  return `socivi_v2_content_meta_${ws || "default"}`;
}
function getDraftKey(ws: string) {
  return `socivi_v2_composer_draft_${ws || "default"}`;
}

export const V2ComposerView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, fanpages, workspaceNamespace, onAddPost, onNavigateV2, onNotify } = ctx;
  const draftKey = getDraftKey(workspaceNamespace);

  const initialDraft = useMemo<DraftState>(() => {
    const saved = loadLocalJson<DraftState | null>(draftKey, null);
    if (saved) return saved;
    const d = new Date(Date.now() + 3600_000);
    return {
      title: "",
      content: "",
      platform: "facebook",
      targetPage: fanpages[0]?.name || "ROAR COFFEE Vietnam",
      contentType: "post",
      scheduledAt: d.toISOString().slice(0, 16),
      folder: "Campaigns",
      tagsInput: "",
      platformOverrides: {},
      attachedAssetIds: [],
      savedAt: "",
    };
  }, [draftKey]);

  const [title, setTitle] = useState(initialDraft.title);
  const [content, setContent] = useState(initialDraft.content);
  const [platform, setPlatform] = useState<SocialPlatform>(initialDraft.platform);
  const [previewPlatform, setPreviewPlatform] = useState<SocialPlatform>(initialDraft.platform);
  const [targetPage, setTargetPage] = useState(initialDraft.targetPage || fanpages[0]?.name || "");
  const [contentType, setContentType] = useState<ScheduledPost["contentType"]>(initialDraft.contentType);
  const [scheduledAt, setScheduledAt] = useState(initialDraft.scheduledAt);
  const [folder, setFolder] = useState(initialDraft.folder);
  const [tagsInput, setTagsInput] = useState(initialDraft.tagsInput);
  const [platformOverrides, setPlatformOverrides] = useState<Partial<Record<SocialPlatform, string>>>(
    initialDraft.platformOverrides || {},
  );
  const [attachedAssetIds, setAttachedAssetIds] = useState<string[]>(initialDraft.attachedAssetIds || []);
  const [autosavedAt, setAutosavedAt] = useState(initialDraft.savedAt || "");
  const [mediaAssets, setMediaAssets] = useState<MediaAssetLite[]>([]);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Load real shared media assets for attachment picker
  useEffect(() => {
    let active = true;
    fetch("/api/platform/media", {
      headers: { "x-workspace-id": workspaceNamespace || "roar-coffee-pilot" },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((json: { assets?: MediaAssetLite[] }) => {
        if (!active) return;
        setMediaAssets(json.assets ?? []);
        setMediaError(null);
      })
      .catch((err) => {
        if (!active) return;
        setMediaError(err instanceof Error ? err.message : "Media unavailable");
      });
    return () => {
      active = false;
    };
  }, [workspaceNamespace]);

  // Autosave draft (debounced 1.2s)
  useEffect(() => {
    if (!title && !content) return;
    const timer = window.setTimeout(() => {
      const nowLabel = new Date().toLocaleTimeString(lang === "vi" ? "vi-VN" : "en-US", {
        hour: "2-digit",
        minute: "2-digit",
      });
      const payload: DraftState = {
        title,
        content,
        platform,
        targetPage,
        contentType,
        scheduledAt,
        folder,
        tagsInput,
        platformOverrides,
        attachedAssetIds,
        savedAt: nowLabel,
      };
      saveLocalJson(draftKey, payload);
      setAutosavedAt(nowLabel);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [
    title,
    content,
    platform,
    targetPage,
    contentType,
    scheduledAt,
    folder,
    tagsInput,
    platformOverrides,
    attachedAssetIds,
    draftKey,
    lang,
  ]);

  const activeCaption = (platformOverrides[previewPlatform] ?? content).trim();
  const charLimit = PLATFORM_CHAR_LIMITS[previewPlatform];
  const overLimit = activeCaption.length > charLimit;

  const attachedAssets = mediaAssets.filter((a) => attachedAssetIds.includes(a.assetId));

  const toggleAsset = (assetId: string) => {
    setAttachedAssetIds((prev) =>
      prev.includes(assetId) ? prev.filter((id) => id !== assetId) : [...prev, assetId],
    );
  };

  const clearDraft = () => {
    setTitle("");
    setContent("");
    setTagsInput("");
    setPlatformOverrides({});
    setAttachedAssetIds([]);
    setAutosavedAt("");
    try {
      window.localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    onNotify(lang === "vi" ? "Đã xóa bản nháp tự lưu." : "Cleared autosaved draft.");
  };

  const handleSubmit = async (status: ScheduledPost["status"]) => {
    if (!title.trim() && !content.trim()) {
      onNotify(lang === "vi" ? "Vui lòng nhập tiêu đề hoặc nội dung bài viết." : "Enter a title or caption first.");
      return;
    }
    if (overLimit) {
      onNotify(
        lang === "vi"
          ? `Nội dung vượt quá giới hạn ${charLimit} ký tự cho ${previewPlatform}.`
          : `Caption exceeds the ${charLimit}-character limit for ${previewPlatform}.`,
      );
      return;
    }
    setSaving(true);
    try {
      const finalCaption = (platformOverrides[platform] || content).trim() || title.trim();
      const postTitle = title.trim() || finalCaption.slice(0, 72);
      await onAddPost({
        title: postTitle,
        content: finalCaption,
        contentType,
        platform,
        targetPage: targetPage.trim() || fanpages[0]?.name || "ROAR COFFEE Vietnam",
        scheduledAt: scheduledAt.replace("T", " "),
        crossSharePages: [],
        status,
        estimatedReach: 0,
      });

      // Record lightweight folder/tag/version metadata locally
      const metaKey = getMetaKey(workspaceNamespace);
      const existing = loadLocalJson<PostMetaMap>(metaKey, {});
      existing[`title::${postTitle}`] = {
        folder: folder.trim() || "Campaigns",
        tags: tagsInput
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        versions: [
          {
            version: 1,
            at: new Date().toISOString(),
            note: `Created via Composer (${status})`,
            title: postTitle,
          },
        ],
      };
      saveLocalJson(metaKey, existing);

      try {
        window.localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
      setTitle("");
      setContent("");
      setPlatformOverrides({});
      setAttachedAssetIds([]);
      setAutosavedAt("");
      onNotify(
        status === "draft"
          ? lang === "vi"
            ? "Đã lưu nháp vào Kho nội dung."
            : "Saved draft to Content Hub."
          : status === "pending_approval"
            ? lang === "vi"
              ? "Đã gửi kiểm duyệt."
              : "Submitted for approval."
            : lang === "vi"
              ? "Đã lên lịch vào hàng đợi xuất bản."
              : "Scheduled into publishing queue.",
      );
      onNavigateV2(status === "draft" ? "content" : "queue");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <V2PageHeader
        title={lang === "vi" ? "Trình soạn thảo thống nhất" : "Unified Composer"}
        subtitle={
          lang === "vi"
            ? "Soạn bài đa nền tảng, tự động lưu nháp, xem trước thực tế và đẩy thẳng vào hàng đợi xuất bản."
            : "Compose across platforms with autosave, real previews, media attachment, and approval workflows."
        }
        actions={
          <div className="flex items-center gap-3">
            {autosavedAt && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--v2-ink-subtle)] tabular-nums">
                <Clock className="h-3 w-3" />
                {lang === "vi" ? `Tự lưu ${autosavedAt}` : `Autosaved ${autosavedAt}`}
              </span>
            )}
            <button type="button" onClick={clearDraft} className={v2BtnSecondary}>
              {lang === "vi" ? "Xóa nháp" : "Clear draft"}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Editor Column */}
        <div className="space-y-5 xl:col-span-7">
          <V2Card className="space-y-4">
            <V2Field label={lang === "vi" ? "Tiêu đề bài viết" : "Post title"}>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  lang === "vi" ? "Ví dụ: Giới thiệu mẻ rang mới tuần này" : "e.g. Introducing this week's roast"
                }
                className="v2-input w-full rounded-lg px-3 py-2 text-sm"
              />
            </V2Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <V2Field label={lang === "vi" ? "Nền tảng chính" : "Primary platform"}>
                <select
                  value={platform}
                  onChange={(e) => {
                    const next = e.target.value as SocialPlatform;
                    setPlatform(next);
                    setPreviewPlatform(next);
                  }}
                  className="v2-input w-full rounded-lg px-3 py-2 text-xs"
                >
                  {PLATFORM_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </V2Field>
              <V2Field label={lang === "vi" ? "Định dạng" : "Format"}>
                <select
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value as ScheduledPost["contentType"])}
                  className="v2-input w-full rounded-lg px-3 py-2 text-xs"
                >
                  <option value="post">{lang === "vi" ? "Bài đăng chuẩn" : "Standard post"}</option>
                  <option value="image_series">{lang === "vi" ? "Chuỗi ảnh" : "Image series"}</option>
                  <option value="short_video">{lang === "vi" ? "Video ngắn" : "Short video"}</option>
                  <option value="group_post">{lang === "vi" ? "Bài nhóm" : "Group post"}</option>
                </select>
              </V2Field>
              <V2Field label={lang === "vi" ? "Kênh đích" : "Target channel"}>
                {fanpages.length > 0 ? (
                  <select
                    value={targetPage}
                    onChange={(e) => setTargetPage(e.target.value)}
                    className="v2-input w-full rounded-lg px-3 py-2 text-xs"
                  >
                    {fanpages.map((f) => (
                      <option key={f.id} value={f.name}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={targetPage}
                    onChange={(e) => setTargetPage(e.target.value)}
                    className="v2-input w-full rounded-lg px-3 py-2 text-xs"
                  />
                )}
              </V2Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <V2Field label={lang === "vi" ? "Thư mục / Chiến dịch" : "Folder / Campaign"}>
                <input
                  type="text"
                  value={folder}
                  onChange={(e) => setFolder(e.target.value)}
                  placeholder="Campaigns"
                  className="v2-input w-full rounded-lg px-3 py-2 text-xs"
                />
              </V2Field>
              <V2Field label={lang === "vi" ? "Thẻ (phân cách bằng dấu phẩy)" : "Tags (comma-separated)"}>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="launch, promo, q4"
                  className="v2-input w-full rounded-lg px-3 py-2 text-xs"
                />
              </V2Field>
            </div>

            {/* Platform-specific editing tabs */}
            <div className="space-y-2 border-t v2-hairline pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--v2-ink-muted)]">
                  {lang === "vi" ? "Biên tập theo nền tảng" : "Platform-specific copy"}
                </span>
                <V2SegmentedTabs<SocialPlatform>
                  ariaLabel="Platform editor"
                  value={previewPlatform}
                  onChange={setPreviewPlatform}
                  options={PLATFORM_OPTIONS.map((p) => ({ id: p, label: p }))}
                />
              </div>

              <textarea
                rows={7}
                value={platformOverrides[previewPlatform] ?? content}
                onChange={(e) => {
                  const val = e.target.value;
                  if (previewPlatform === platform && platformOverrides[previewPlatform] === undefined) {
                    setContent(val);
                  } else {
                    setPlatformOverrides((prev) => ({ ...prev, [previewPlatform]: val }));
                    if (previewPlatform === platform) setContent(val);
                  }
                }}
                placeholder={
                  lang === "vi"
                    ? `Viết nội dung cho ${previewPlatform}...`
                    : `Write caption for ${previewPlatform}...`
                }
                className="v2-input w-full rounded-lg px-3 py-2.5 text-sm leading-relaxed"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                <span className={overLimit ? "text-[var(--v2-danger)] font-semibold" : "text-[var(--v2-ink-subtle)]"}>
                  {activeCaption.length} / {charLimit} chars
                </span>
                {platformOverrides[previewPlatform] !== undefined && (
                  <button
                    type="button"
                    onClick={() =>
                      setPlatformOverrides((prev) => {
                        const copy = { ...prev };
                        delete copy[previewPlatform];
                        return copy;
                      })
                    }
                    className="font-sans text-[#6366F1] hover:underline"
                  >
                    {lang === "vi" ? "Dùng lại bản gốc" : "Reset to master caption"}
                  </button>
                )}
              </div>
            </div>

            {/* Media Attachment Picker */}
            <div className="space-y-2 border-t v2-hairline pt-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--v2-ink-muted)]">
                  <ImageIcon className="h-3.5 w-3.5" />
                  {lang === "vi" ? `Đính kèm Media (${attachedAssetIds.length})` : `Attach media (${attachedAssetIds.length})`}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateV2("media")}
                  className="text-xs font-medium text-[#6366F1] hover:underline"
                >
                  {lang === "vi" ? "Mở Thư viện Media" : "Open Media Library"}
                </button>
              </div>
              {mediaError && <V2Banner tone="warning" message={mediaError} />}
              {mediaAssets.length === 0 ? (
                <p className="text-xs text-[var(--v2-ink-subtle)]">
                  {lang === "vi"
                    ? "Chưa có tệp nào trong thư viện. Tạo thiết kế ở Creative Studio hoặc tải tệp ở Thư viện Media."
                    : "No assets in library yet. Create visuals in Creative Studio or upload files in Media Library."}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {mediaAssets.slice(0, 6).map((asset) => {
                    const selected = attachedAssetIds.includes(asset.assetId);
                    return (
                      <button
                        key={asset.assetId}
                        type="button"
                        onClick={() => toggleAsset(asset.assetId)}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                          selected
                            ? "border-[#6366F1] bg-[var(--v2-accent-soft)] text-[var(--v2-ink)]"
                            : "border-[var(--v2-border)] bg-[var(--v2-surface-subtle)] text-[var(--v2-ink-muted)] hover:text-[var(--v2-ink)]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-mono font-medium">{asset.filename}</div>
                          <div className="text-[11px] text-[var(--v2-ink-subtle)]">
                            {asset.folder} · {asset.aspectRatio}
                          </div>
                        </div>
                        {selected && <Check className="h-4 w-4 shrink-0 text-[#6366F1]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4 border-t v2-hairline pt-4">
              <V2Field label={lang === "vi" ? "Thời gian lên lịch" : "Schedule date & time"}>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="v2-input rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
                />
              </V2Field>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSubmit("draft")}
                  className={v2BtnSecondary}
                >
                  {lang === "vi" ? "Lưu nháp" : "Save draft"}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSubmit("pending_approval")}
                  className={v2BtnSecondary}
                >
                  {lang === "vi" ? "Gửi kiểm duyệt" : "Submit for approval"}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSubmit("scheduled")}
                  className={v2BtnPrimary}
                >
                  <Send className="h-3.5 w-3.5" />
                  {lang === "vi" ? "Lên lịch đăng" : "Schedule post"}
                </button>
              </div>
            </div>
          </V2Card>
        </div>

        {/* Right Live Preview Column */}
        <aside className="xl:col-span-5 space-y-4">
          <V2Card className="space-y-4 sticky top-20">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[var(--v2-ink-muted)]">
                {lang === "vi" ? `Xem trước trực tiếp (${previewPlatform})` : `Live preview (${previewPlatform})`}
              </h2>
              <span className="font-mono text-[11px] text-[var(--v2-ink-subtle)]">{contentType}</span>
            </div>

            <div className="rounded-lg border v2-hairline bg-[var(--v2-canvas)] p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#101C35] text-xs font-bold text-white">
                  {(targetPage || "SC").slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-[var(--v2-ink)]">
                    {targetPage || "SOCIVI Page"}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--v2-ink-subtle)] tabular-nums">
                    {scheduledAt.replace("T", " ")} · {previewPlatform}
                  </div>
                </div>
              </div>

              {title.trim() && <div className="text-sm font-semibold text-[var(--v2-ink)]">{title.trim()}</div>}

              <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--v2-ink-muted)]">
                {activeCaption ||
                  (lang === "vi"
                    ? "Nội dung xem trước sẽ hiển thị tại đây khi bạn bắt đầu viết."
                    : "Your post caption preview appears here as you type.")}
              </p>

              {attachedAssets.length > 0 && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {attachedAssets.map((a) => (
                    <div
                      key={a.assetId}
                      className="flex flex-col items-center justify-center rounded border v2-hairline bg-[var(--v2-surface-subtle)] p-4 text-center"
                    >
                      {a.url ? (
                        <img
                          src={a.url}
                          alt={a.filename}
                          referrerPolicy="no-referrer"
                          className="max-h-36 w-full rounded object-cover"
                        />
                      ) : (
                        <>
                          <ImageIcon className="h-5 w-5 text-[var(--v2-ink-subtle)]" />
                          <span className="mt-1 truncate max-w-full font-mono text-[10px] text-[var(--v2-ink-muted)]">
                            {a.filename}
                          </span>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {tagsInput.trim() && (
                <div className="text-[11px] text-[#6366F1] dark:text-[#818CF8]">
                  {tagsInput
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean)
                    .map((t) => `#${t.replace(/^#/, "")}`)
                    .join(" ")}
                </div>
              )}
            </div>

            <div className="text-[11px] text-[var(--v2-ink-subtle)]">
              {lang === "vi"
                ? "Lưu ý: bài ở trạng thái Đã lên lịch sẽ chỉ đăng live khi tài khoản nhà cung cấp được xác minh quyền."
                : "Note: scheduled posts publish live only after the target provider account is verified."}
            </div>
          </V2Card>
        </aside>
      </div>
    </div>
  );
};

export const V2ContentLibraryView: React.FC<{ ctx: SociviV2SharedProps; queueOnly?: boolean }> = ({
  ctx,
  queueOnly = false,
}) => {
  const {
    lang,
    posts,
    workspaceNamespace,
    onUpdatePostStatus,
    onDeletePost,
    onAddPost,
    onNavigateV2,
    onNotify,
  } = ctx;

  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ScheduledPost["status"]>(queueOnly ? "scheduled" : "all");
  const [folderFilter, setFolderFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [historyPost, setHistoryPost] = useState<ScheduledPost | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ScheduledPost | null>(null);
  const [metaMap, setMetaMap] = useState<PostMetaMap>(() => loadLocalJson<PostMetaMap>(getMetaKey(workspaceNamespace), {}));

  const getPostMeta = (post: ScheduledPost) =>
    metaMap[post.id] || metaMap[`title::${post.title}`] || { folder: "General", tags: [], versions: [] };

  const allFolders = useMemo(() => {
    const s = new Set<string>(["General", "Campaigns"]);
    for (const p of posts) {
      const f = getPostMeta(p).folder;
      if (f) s.add(f);
    }
    return Array.from(s);
  }, [posts, metaMap]);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const p of posts) {
      for (const t of getPostMeta(p).tags ?? []) s.add(t);
    }
    return Array.from(s);
  }, [posts, metaMap]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      const meta = getPostMeta(p);
      if (folderFilter !== "all" && (meta.folder || "General") !== folderFilter) return false;
      if (tagFilter !== "all" && !(meta.tags ?? []).includes(tagFilter)) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.targetPage.toLowerCase().includes(q) ||
        p.platform.toLowerCase().includes(q)
      );
    });
  }, [posts, query, statusFilter, folderFilter, tagFilter, metaMap]);

  const recordStatusVersion = (post: ScheduledPost, nextStatus: ScheduledPost["status"]) => {
    onUpdatePostStatus(post.id, nextStatus);
    const updated: PostMetaMap = { ...metaMap };
    const current = getPostMeta(post);
    const nextVersions = [
      {
        version: (current.versions?.length ?? 0) + 1,
        at: new Date().toISOString(),
        note: `Status -> ${nextStatus}`,
        title: post.title,
      },
      ...(current.versions ?? []),
    ];
    updated[post.id] = { ...current, versions: nextVersions };
    setMetaMap(updated);
    saveLocalJson(getMetaKey(workspaceNamespace), updated);
  };

  const assignFolder = (post: ScheduledPost, nextFolder: string) => {
    const updated: PostMetaMap = { ...metaMap };
    const current = getPostMeta(post);
    updated[post.id] = { ...current, folder: nextFolder };
    setMetaMap(updated);
    saveLocalJson(getMetaKey(workspaceNamespace), updated);
    onNotify(lang === "vi" ? `Đã chuyển vào thư mục "${nextFolder}".` : `Moved to "${nextFolder}".`);
  };

  const duplicatePost = async (post: ScheduledPost) => {
    await onAddPost({
      title: `${post.title} (${lang === "vi" ? "bản sao" : "copy"})`,
      content: post.content,
      contentType: post.contentType,
      platform: post.platform,
      targetPage: post.targetPage,
      scheduledAt: post.scheduledAt,
      crossSharePages: post.crossSharePages ?? [],
      status: "draft",
      estimatedReach: 0,
    });
    onNotify(lang === "vi" ? "Đã nhân bản thành bản nháp." : "Duplicated as draft.");
  };

  return (
    <div className="space-y-5">
      <V2PageHeader
        title={queueOnly ? (lang === "vi" ? "Hàng đợi xuất bản" : "Publishing Queue") : lang === "vi" ? "Kho nội dung" : "Content Hub"}
        subtitle={
          lang === "vi"
            ? "Quản lý thư mục, thẻ, lịch sử phiên bản và quy trình duyệt bài đồng bộ với Classic Workspace."
            : "Organize folders, tags, version history, and approval workflows synced with Classic Workspace."
        }
        actions={
          <button type="button" onClick={() => onNavigateV2("composer")} className={v2BtnPrimary}>
            <Plus className="h-3.5 w-3.5" />
            {lang === "vi" ? "Soạn bài mới" : "Compose"}
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <V2SegmentedTabs<"all" | ScheduledPost["status"]>
          ariaLabel="Status filter"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { id: "all", label: lang === "vi" ? "Tất cả" : "All", count: posts.length },
            { id: "draft", label: lang === "vi" ? "Nháp" : "Draft", count: posts.filter((p) => p.status === "draft").length },
            {
              id: "pending_approval",
              label: lang === "vi" ? "Chờ duyệt" : "Pending",
              count: posts.filter((p) => p.status === "pending_approval").length,
            },
            {
              id: "scheduled",
              label: lang === "vi" ? "Đã lên lịch" : "Scheduled",
              count: posts.filter((p) => p.status === "scheduled").length,
            },
            {
              id: "published",
              label: lang === "vi" ? "Đã đăng" : "Published",
              count: posts.filter((p) => p.status === "published").length,
            },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter folder"
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className="v2-input rounded-lg px-2.5 py-1.5 text-xs"
          >
            <option value="all">{lang === "vi" ? "Mọi thư mục" : "All folders"}</option>
            {allFolders.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          {allTags.length > 0 && (
            <select
              aria-label="Filter tag"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="v2-input rounded-lg px-2.5 py-1.5 text-xs"
            >
              <option value="all">{lang === "vi" ? "Mọi thẻ" : "All tags"}</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
          )}
          <div className="relative w-52">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--v2-ink-subtle)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === "vi" ? "Tìm bài viết..." : "Search posts..."}
              className="v2-input w-full rounded-lg py-1.5 pl-9 pr-3 text-xs"
            />
          </div>
          <div className="inline-flex rounded-lg border v2-hairline bg-[var(--v2-surface)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              className={`rounded p-1.5 ${viewMode === "list" ? "bg-[var(--v2-surface-subtle)] text-[var(--v2-ink)]" : "text-[var(--v2-ink-subtle)]"}`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={`rounded p-1.5 ${viewMode === "grid" ? "bg-[var(--v2-surface-subtle)] text-[var(--v2-ink)]" : "text-[var(--v2-ink-subtle)]"}`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <V2Card>
          <V2EmptyState
            icon={<FolderOpen className="h-6 w-6" />}
            title={lang === "vi" ? "Không có bài viết phù hợp" : "No matching posts found"}
            description={
              lang === "vi"
                ? "Hãy thử bỏ bộ lọc hoặc tạo bài viết mới trong Trình soạn thảo."
                : "Try clearing your filters or create a new post in the Unified Composer."
            }
            action={
              <button type="button" onClick={() => onNavigateV2("composer")} className={v2BtnPrimary}>
                <Plus className="h-3.5 w-3.5" />
                {lang === "vi" ? "Soạn bài mới" : "Compose post"}
              </button>
            }
          />
        </V2Card>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((post) => {
            const st = statusLabelViEn(post.status, lang);
            const meta = getPostMeta(post);
            return (
              <V2Card key={post.id} className="flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--v2-ink-subtle)]">
                    <span className="truncate">
                      {post.platform} · {post.targetPage}
                    </span>
                    <V2StatusText label={st.label} tone={st.tone} />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--v2-ink)] line-clamp-2">{post.title}</h3>
                  <p className="text-xs leading-relaxed text-[var(--v2-ink-muted)] line-clamp-3">{post.content}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--v2-ink-subtle)]">
                    <span className="inline-flex items-center gap-1">
                      <FolderOpen className="h-3 w-3" />
                      {meta.folder || "General"}
                    </span>
                    {meta.tags && meta.tags.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Tag className="h-3 w-3" />
                        {meta.tags.map((t) => `#${t}`).join(" ")}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t v2-hairline pt-3">
                  <span className="font-mono text-[11px] text-[var(--v2-ink-subtle)] tabular-nums">
                    {post.scheduledAt || "—"}
                  </span>
                  <div className="flex items-center gap-1">
                    {(post.status === "draft" || post.status === "pending_approval") && (
                      <button
                        type="button"
                        onClick={() => recordStatusVersion(post, "scheduled")}
                        className="rounded border border-[var(--v2-border-strong)] px-2 py-1 text-[11px] font-medium text-[var(--v2-ink)] hover:bg-[var(--v2-surface-subtle)]"
                      >
                        {lang === "vi" ? "Duyệt" : "Approve"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setHistoryPost(post)}
                      title={lang === "vi" ? "Lịch sử phiên bản" : "Version history"}
                      className="rounded border border-[var(--v2-border)] p-1.5 text-[var(--v2-ink-subtle)] hover:text-[var(--v2-ink)]"
                    >
                      <History className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void duplicatePost(post)}
                      title={lang === "vi" ? "Nhân bản" : "Duplicate"}
                      className="rounded border border-[var(--v2-border)] p-1.5 text-[var(--v2-ink-subtle)] hover:text-[var(--v2-ink)]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(post)}
                      title={lang === "vi" ? "Xóa" : "Delete"}
                      className="rounded border border-[var(--v2-border)] p-1.5 text-[var(--v2-ink-subtle)] hover:text-[var(--v2-danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </V2Card>
            );
          })}
        </div>
      ) : (
        <V2Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b v2-hairline text-[11px] font-medium text-[var(--v2-ink-subtle)]">
                  <th className="px-5 py-2.5">{lang === "vi" ? "Bài viết" : "Post"}</th>
                  <th className="px-3 py-2.5">{lang === "vi" ? "Thư mục" : "Folder"}</th>
                  <th className="px-3 py-2.5">{lang === "vi" ? "Nền tảng / Kênh" : "Platform / Channel"}</th>
                  <th className="px-3 py-2.5">{lang === "vi" ? "Trạng thái" : "Status"}</th>
                  <th className="px-3 py-2.5 text-right">{lang === "vi" ? "Lịch" : "Scheduled"}</th>
                  <th className="px-5 py-2.5 text-right">{lang === "vi" ? "Thao tác" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y v2-hairline">
                {filtered.map((post) => {
                  const st = statusLabelViEn(post.status, lang);
                  const meta = getPostMeta(post);
                  return (
                    <tr key={post.id} className="hover:bg-[var(--v2-surface-subtle)] transition-colors">
                      <td className="px-5 py-2.5">
                        <div className="max-w-[260px] truncate font-medium text-[var(--v2-ink)]">{post.title}</div>
                        <div className="max-w-[260px] truncate text-[11px] text-[var(--v2-ink-subtle)]">
                          {post.content}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          aria-label={`Folder for ${post.title}`}
                          value={meta.folder || "General"}
                          onChange={(e) => assignFolder(post, e.target.value)}
                          className="v2-input rounded px-2 py-1 text-[11px]"
                        >
                          {allFolders.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5 text-[var(--v2-ink-muted)] whitespace-nowrap">
                        {post.platform} · {post.targetPage}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <V2StatusText label={st.label} tone={st.tone} />
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-[11px] text-[var(--v2-ink-subtle)] tabular-nums whitespace-nowrap">
                        {post.scheduledAt || "—"}
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {(post.status === "draft" || post.status === "pending_approval") && (
                            <button
                              type="button"
                              onClick={() => recordStatusVersion(post, "scheduled")}
                              className="inline-flex items-center gap-1 rounded border border-[var(--v2-border-strong)] px-2 py-1 text-[11px] font-medium text-[var(--v2-ink)] hover:bg-[var(--v2-surface)]"
                            >
                              <Check className="h-3 w-3 text-[var(--v2-teal)]" />
                              {lang === "vi" ? "Duyệt" : "Approve"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setHistoryPost(post)}
                            title={lang === "vi" ? "Lịch sử" : "History"}
                            className="rounded border border-[var(--v2-border)] p-1 text-[var(--v2-ink-subtle)] hover:text-[var(--v2-ink)]"
                          >
                            <History className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void duplicatePost(post)}
                            title={lang === "vi" ? "Nhân bản" : "Duplicate"}
                            className="rounded border border-[var(--v2-border)] p-1 text-[var(--v2-ink-subtle)] hover:text-[var(--v2-ink)]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(post)}
                            title={lang === "vi" ? "Xóa" : "Delete"}
                            className="rounded border border-[var(--v2-border)] p-1 text-[var(--v2-ink-subtle)] hover:text-[var(--v2-danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </V2Card>
      )}

      {/* Version History Drawer */}
      <V2Drawer
        open={Boolean(historyPost)}
        title={lang === "vi" ? "Lịch sử phiên bản" : "Version history"}
        subtitle={historyPost?.title || ""}
        onClose={() => setHistoryPost(null)}
        footer={
          historyPost && (
            <button type="button" onClick={() => setHistoryPost(null)} className={v2BtnSecondary}>
              {lang === "vi" ? "Đóng" : "Close"}
            </button>
          )
        }
      >
        {historyPost && (
          <div className="space-y-4 text-xs">
            <div className="rounded-lg bg-[var(--v2-surface-subtle)] p-3 space-y-1">
              <div className="font-semibold text-[var(--v2-ink)]">{historyPost.title}</div>
              <div className="text-[var(--v2-ink-muted)] whitespace-pre-wrap">{historyPost.content}</div>
            </div>
            <div className="space-y-2">
              <div className="font-semibold text-[var(--v2-ink-muted)]">
                {lang === "vi" ? "Nhật ký thay đổi" : "Revision timeline"}
              </div>
              {(() => {
                const versions = getPostMeta(historyPost).versions ?? [];
                if (versions.length === 0) {
                  return (
                    <p className="text-[var(--v2-ink-subtle)]">
                      {lang === "vi"
                        ? "Chưa có thay đổi bổ sung kể từ khi bài viết được đồng bộ."
                        : "Original synced version — changes made inside V2 Content Hub will be logged here."}
                    </p>
                  );
                }
                return (
                  <ol className="divide-y v2-hairline border-t border-b v2-hairline">
                    {versions.map((v) => (
                      <li key={`${v.version}-${v.at}`} className="py-2.5 flex items-start justify-between gap-3">
                        <div>
                          <div className="font-medium text-[var(--v2-ink)]">
                            v{v.version} · {v.note}
                          </div>
                          <div className="text-[11px] text-[var(--v2-ink-subtle)]">{v.title}</div>
                        </div>
                        <span className="font-mono text-[10px] text-[var(--v2-ink-subtle)] tabular-nums shrink-0">
                          {v.at.slice(0, 16).replace("T", " ")}
                        </span>
                      </li>
                    ))}
                  </ol>
                );
              })()}
            </div>
          </div>
        )}
      </V2Drawer>

      {/* Delete Confirm Dialog */}
      <V2ConfirmDialog
        open={Boolean(deleteTarget)}
        title={lang === "vi" ? "Xác nhận xóa bài viết" : "Delete post?"}
        description={
          deleteTarget
            ? lang === "vi"
              ? `Bạn có chắc muốn xóa "${deleteTarget.title}" khỏi kho nội dung dùng chung?`
              : `Remove "${deleteTarget.title}" from the shared workspace queue?`
            : ""
        }
        confirmLabel={lang === "vi" ? "Xóa vĩnh viễn" : "Delete"}
        cancelLabel={lang === "vi" ? "Hủy" : "Cancel"}
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeletePost(deleteTarget.id);
            onNotify(lang === "vi" ? "Đã xóa bài viết." : "Post deleted.");
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
