/**
 * SOCIVI V2.3.0-rc.1 — OnePost 3.0 Three-Stage Smart Publisher (MP26).
 * Stage 1: Compose
 * Stage 2: Select destinations & preview (with derived Provider Capability Matrix)
 * Stage 3: Publish or schedule (explicit DEMO / MANUAL / CONFIGURATION_REQUIRED separation)
 *
 * Never claims manual posts are provider-verified.
 * Flat design, zero gradients, zero pill badge sandwiches.
 */
import React, { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Send, ShieldAlert } from "lucide-react";
import type { PlatformContentItem } from "../platform/ContentMasterData";

interface ProviderCapabilityItem {
  id: string;
  displayName: string;
  configured: boolean;
  effectiveMode: string;
  capability: {
    apiPublishSupported?: boolean;
    manualFallbackRequired?: boolean;
    supportedOperations?: string[];
  };
}

interface QualityReport {
  score: number;
  maxScore: number;
  passedCount: number;
  totalRules: number;
  checks: Array<{ ruleId: string; label: string; passed: boolean; explanation: string }>;
}

const CHANNEL_LIMITS: Record<string, number> = {
  facebook_pages: 63206,
  instagram_professional: 2200,
  linkedin_org: 3000,
  tiktok: 2200,
  youtube: 5000,
  zalo_oa: 10000,
  x: 280,
  threads: 500,
};

export function SociviOnePost({
  workspaceId,
  lang,
  items,
  executionMode,
  onRefresh,
}: {
  workspaceId: string;
  lang: "vi" | "en";
  items: PlatformContentItem[];
  executionMode: string;
  onRefresh: () => void;
}) {
  const [stage, setStage] = useState<1 | 2 | 3>(1);
  const [selectedContentId, setSelectedContentId] = useState<string>("");
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("#SOCIVI");
  const [firstComment, setFirstComment] = useState("");
  const [utmUrl, setUtmUrl] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [channels, setChannels] = useState<string[]>(["facebook_pages", "instagram_professional"]);
  const [scheduleAt, setScheduleAt] = useState("");
  const [timezone, setTimezone] = useState("Asia/Ho_Chi_Minh");
  const [manualUrl, setManualUrl] = useState("");
  const [providers, setProviders] = useState<ProviderCapabilityItem[]>([]);
  const [quality, setQuality] = useState<QualityReport | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/socivi/v23/publisher/capabilities");
        if (res.ok) {
          const json = (await res.json()) as { providers?: ProviderCapabilityItem[] };
          setProviders(json.providers ?? []);
        }
      } catch {
        // leave empty honestly
      }
    })();
  }, []);

  useEffect(() => {
    const chosen = items.find((i) => i.id === selectedContentId);
    if (chosen) {
      setCaption(lang === "vi" ? chosen.captionVi || chosen.captionEn : chosen.captionEn || chosen.captionVi);
      setChannels(chosen.targetChannels.length > 0 ? chosen.targetChannels : ["facebook_pages"]);
    }
  }, [selectedContentId, items, lang]);

  const toggleChannel = (id: string) => {
    setChannels((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const runQualityCheck = async () => {
    const res = await fetch("/api/socivi/v23/content/quality-score", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({
        title: items.find((i) => i.id === selectedContentId)?.title || caption.slice(0, 40),
        captionVi: caption,
        captionEn: items.find((i) => i.id === selectedContentId)?.captionEn || "",
        mediaFilenames: items.find((i) => i.id === selectedContentId)?.mediaFilenames || [],
        targetChannels: channels,
        ctaLink: utmUrl || undefined,
      }),
    });
    if (res.ok) setQuality((await res.json()) as QualityReport);
  };

  const copyCaption = async () => {
    const full = `${caption.trim()}\n\n${hashtags.trim()}${utmUrl.trim() ? `\n${utmUrl.trim()}` : ""}`.trim();
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice(lang === "vi" ? "Trình duyệt chặn clipboard; hãy bôi đen sao chép thủ công." : "Clipboard blocked; copy manually.");
    }
  };

  const exportManualPackage = async () => {
    const channel = channels[0] || "facebook_pages";
    const res = await fetch("/api/socivi/publisher/manual-package", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contentCode: items.find((i) => i.id === selectedContentId)?.contentCode || "ONEPOST",
        channel,
        caption,
        hashtags: hashtags.split(/\s+/).filter(Boolean),
        ctaLink: utmUrl || null,
        scheduledHint: scheduleAt || null,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { packageFilename?: string; contentText?: string };
      setNotice(
        lang === "vi"
          ? `Đã tạo gói đăng thủ công (${data.packageFilename || channel}) — chế độ MANUAL.`
          : `Prepared manual publish package (${data.packageFilename || channel}) — MANUAL mode.`,
      );
    }
  };

  const recordManualConfirmation = async () => {
    if (!selectedContentId) {
      setNotice(lang === "vi" ? "Chọn 1 bài từ Content Hub để lưu xác nhận thủ công." : "Select a Content Hub item to record manual confirmation.");
      return;
    }
    const res = await fetch("/api/socivi/v23/publisher/manual-confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({
        contentId: selectedContentId,
        channel: channels[0] || "facebook_pages",
        publishedUrl: manualUrl.trim() || undefined,
      }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (res.ok && json.ok) {
      setNotice(
        lang === "vi"
          ? "Đã lưu xác nhận ĐĂNG THỦ CÔNG (manual_reported — không phải xác thực từ API nền tảng)."
          : "Saved MANUAL confirmation (manual_reported — distinctly not provider-verified).",
      );
      setManualUrl("");
      onRefresh();
    } else {
      setNotice(json.error || "Failed to save confirmation.");
    }
  };

  const failedItems = items.filter((i) => i.publishStatus === "failed");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-[#101C35]">OnePost 3.0</h2>
          <p className="mt-1 text-xs text-slate-500">
            {lang === "vi"
              ? `Chế độ hiện tại: ${executionMode} · Không tự động đăng LIVE nếu chưa được phê duyệt.`
              : `Current mode: ${executionMode} · Live publishing never bypasses human approval.`}
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
          {[
            { id: 1 as const, vi: "1. Soạn bài", en: "1. Compose" },
            { id: 2 as const, vi: "2. Chọn kênh & xem trước", en: "2. Destinations & Preview" },
            { id: 3 as const, vi: "3. Xuất bản / Lên lịch", en: "3. Publish / Schedule" },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStage(s.id)}
              className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                stage === s.id ? "bg-white text-[#101C35] shadow-sm" : "text-slate-600 hover:text-[#101C35]"
              }`}
            >
              {lang === "vi" ? s.vi : s.en}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="rounded-md border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-xs text-[#101C35]">
          {notice}
        </div>
      )}

      {stage === 1 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                {lang === "vi" ? "Chọn nội dung từ Content Hub (tùy chọn)" : "Load from Content Hub (optional)"}
              </label>
              <select
                value={selectedContentId}
                onChange={(e) => setSelectedContentId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#6366F1] focus:outline-none"
              >
                <option value="">{lang === "vi" ? "— Soạn mới nhanh —" : "— New quick post —"}</option>
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.contentCode} · {it.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                <span>{lang === "vi" ? "Nội dung chính (Caption)" : "Master caption"}</span>
                <span className="font-mono tabular-nums">{caption.length} chars</span>
              </div>
              <textarea
                rows={6}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={lang === "vi" ? "Viết nội dung bài đăng..." : "Write your post caption..."}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#6366F1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Hashtags</label>
              <input
                type="text"
                value={hashtags}
                onChange={(e) => setHashtags(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#6366F1] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="text-xs font-medium text-[#6366F1] hover:underline"
            >
              {showAdvanced
                ? lang === "vi" ? "Ẩn tùy chọn nâng cao" : "Hide advanced settings"
                : lang === "vi" ? "Hiện tùy chọn nâng cao (First comment, UTM)" : "Show advanced settings (First comment, UTM)"}
            </button>
            {showAdvanced && (
              <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-600">First comment</label>
                  <input
                    type="text"
                    value={firstComment}
                    onChange={(e) => setFirstComment(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">Link / UTM URL</label>
                  <input
                    type="url"
                    value={utmUrl}
                    onChange={(e) => setUtmUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={runQualityCheck}
                className="rounded-md border border-slate-300 px-4 py-2 text-xs font-medium text-[#101C35] hover:bg-slate-50"
              >
                {lang === "vi" ? "Kiểm tra quy tắc Brand DNA" : "Run Brand DNA Rule Check"}
              </button>
              <button
                type="button"
                onClick={() => setStage(2)}
                className="rounded-md bg-[#101C35] px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                {lang === "vi" ? "Tiếp: Chọn kênh" : "Next: Destinations"}
              </button>
            </div>
          </div>

          <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-4">
            <div className="text-xs font-semibold text-[#101C35]">
              {lang === "vi" ? "Đánh giá quy tắc đo lường được" : "Measurable Rule Check"}
            </div>
            {!quality ? (
              <p className="mt-2 text-xs text-slate-500">
                {lang === "vi"
                  ? "Chưa chạy kiểm tra. Hệ thống chấm dựa trên quy tắc thực tế (độ dài, hashtag, từ cấm, URL), không dùng điểm AI tùy tiện."
                  : "Not yet run. Scoring is strictly rule-based (length, hashtags, forbidden phrases, URL) — never arbitrary AI scores."}
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                <div className="font-mono text-2xl font-semibold tabular-nums text-[#101C35]">
                  {quality.score}/{quality.maxScore}
                </div>
                <div className="text-xs text-slate-500">
                  {quality.passedCount}/{quality.totalRules} {lang === "vi" ? "quy tắc đạt" : "rules passed"}
                </div>
                <ul className="mt-2 space-y-1.5 border-t border-slate-200 pt-2 text-xs">
                  {quality.checks.map((c) => (
                    <li key={c.ruleId} className="text-slate-700">
                      <span className={c.passed ? "font-semibold text-teal-700" : "font-semibold text-amber-700"}>
                        {c.passed ? "PASS" : "CHECK"}
                      </span>{" "}
                      {c.label} — <span className="text-slate-500">{c.explanation}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {stage === 2 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#101C35]">
              {lang === "vi" ? "Chọn kênh & Ma trận khả năng thực tế" : "Destinations & Derived Capability Matrix"}
            </h3>
            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F8FAFC] text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-medium">{lang === "vi" ? "Kênh" : "Channel"}</th>
                    <th className="px-3 py-2 font-medium">{lang === "vi" ? "Trạng thái API" : "API State"}</th>
                    <th className="px-3 py-2 font-medium text-right">{lang === "vi" ? "Giới hạn" : "Limit"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(providers.length > 0
                    ? providers
                    : Object.keys(CHANNEL_LIMITS).map((id) => ({
                        id,
                        displayName: id,
                        configured: false,
                        effectiveMode: "manual_or_configuration_required",
                        capability: { manualFallbackRequired: true },
                      }))
                  ).map((p) => {
                    const checked = channels.includes(p.id);
                    const limit = CHANNEL_LIMITS[p.id] ?? 2200;
                    const over = caption.length > limit;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5">
                          <label className="flex cursor-pointer items-center gap-2 font-medium text-[#101C35]">
                            <input type="checkbox" checked={checked} onChange={() => toggleChannel(p.id)} />
                            <span>{p.displayName}</span>
                          </label>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {p.configured ? "API Ready" : "CONFIGURATION_REQUIRED · Manual"}
                        </td>
                        <td className={`px-3 py-2.5 text-right font-mono tabular-nums ${over ? "text-red-600" : "text-slate-600"}`}>
                          {caption.length}/{limit}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              onClick={() => setStage(3)}
              className="rounded-md bg-[#101C35] px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              {lang === "vi" ? "Tiếp: Xuất bản / Lên lịch" : "Next: Publish / Schedule"}
            </button>
          </div>

          <div className="rounded-md border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">
              {lang === "vi" ? "Xem trước nội dung" : "Channel preview"} · {channels.join(", ") || "none"}
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#101C35]">
              {caption || (lang === "vi" ? "(Chưa có nội dung)" : "(Empty caption)")}
            </p>
            {hashtags && <p className="mt-3 text-xs font-medium text-[#6366F1]">{hashtags}</p>}
            {utmUrl && <p className="mt-2 truncate text-xs text-teal-700">{utmUrl}</p>}
            {firstComment && (
              <div className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-600">
                <span className="font-medium">First comment:</span> {firstComment}
              </div>
            )}
          </div>
        </div>
      )}

      {stage === 3 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-md border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-[#101C35]">
              {lang === "vi" ? "Trợ lý đăng thủ công (MANUAL)" : "Manual Publish Assistant (MANUAL)"}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === "vi"
                ? "Dùng ngay khi chưa có token OAuth. Các bài ghi nhận thủ công luôn tách biệt khỏi xác thực API của nền tảng."
                : "Available immediately with zero OAuth setup. Manually reported posts stay clearly separated from provider-verified publishes."}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copyCaption}
                className="flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-[#101C35] hover:bg-slate-50"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-teal-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? (lang === "vi" ? "Đã sao chép" : "Copied") : lang === "vi" ? "Sao chép caption" : "Copy caption"}
              </button>
              <button
                type="button"
                onClick={exportManualPackage}
                className="flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-[#101C35] hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {lang === "vi" ? "Xuất gói đăng thủ công" : "Export manual package"}
              </button>
            </div>
            <div className="space-y-2 border-t border-slate-200 pt-3">
              <label className="block text-xs font-medium text-slate-600">
                {lang === "vi" ? "URL bài đã đăng thực tế (tùy chọn)" : "Published URL (optional)"}
              </label>
              <input
                type="url"
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
                placeholder="https://facebook.com/..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={recordManualConfirmation}
                className="flex items-center gap-1.5 rounded-md bg-[#101C35] px-4 py-2 text-xs font-medium text-[#2DD4BF] hover:bg-slate-800"
              >
                <Send className="h-3.5 w-3.5" />
                {lang === "vi" ? "Ghi nhận đã đăng thủ công" : "Log manual publish confirmation"}
              </button>
            </div>
          </div>

          <div className="space-y-4 rounded-md border border-slate-200 bg-[#F8FAFC] p-5">
            <h3 className="text-sm font-semibold text-[#101C35]">
              {lang === "vi" ? "Lên lịch & Giám sát hàng đợi" : "Schedule & Publishing Monitor"}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-600">{lang === "vi" ? "Giờ dự kiến" : "Target time"}</label>
                <input
                  type="datetime-local"
                  value={scheduleAt}
                  onChange={(e) => setScheduleAt(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">{lang === "vi" ? "Múi giờ" : "Timezone"}</label>
                <input
                  type="text"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-md border border-slate-200 bg-white p-3 text-xs text-slate-600">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                {lang === "vi"
                  ? "Đăng LIVE qua API chính thức cần OAuth hợp lệ và phê duyệt của người vận hành. Hàng đợi tôn trọng quiet hours (22:00–07:00)."
                  : "Official API LIVE dispatch requires valid OAuth tokens and human approval. Queue honors quiet hours (22:00–07:00)."}
              </span>
            </div>
            <div className="border-t border-slate-200 pt-3 text-xs text-slate-700">
              <div className="font-medium text-[#101C35]">
                {lang === "vi" ? "Tình trạng hiện tại trong workspace:" : "Workspace queue snapshot:"}
              </div>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono tabular-nums text-slate-600">
                <span>Scheduled: {items.filter((i) => i.publishStatus === "scheduled").length}</span>
                <span>Pending Approval: {items.filter((i) => i.approvalStatus === "pending_approval").length}</span>
                <span>Failed: {failedItems.length}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
