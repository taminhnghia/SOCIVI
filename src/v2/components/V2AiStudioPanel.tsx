/**
 * SOCIVI V2 — MP166 AI Studio (Gemini Integration).
 * Uses real existing backend endpoints only:
 * - GET  /api/health (honest hasGeminiKey status)
 * - GET  /api/platform/diagnostics (real AI usage & budget)
 * - POST /api/ai/campaign (campaign ideas, multi-platform copy, hashtags, video script)
 * - POST /api/ai/spin-group-post (brand-aware rewrite & VI/EN translation)
 * - POST /api/ai/ab-hook (A/B hook testing & hashtag ideas)
 * Never exposes or asks for API keys in the UI. Never masks errors with fake text.
 */
import React, { useEffect, useState } from "react";
import { Copy, FileText, Hash, RefreshCw, Send, Sparkles, Video } from "lucide-react";
import type { AbHookResult, AiCampaignResult, SocialPlatform } from "../../types/app";
import type { SociviV2SharedProps } from "../types";
import {
  V2Banner,
  V2Card,
  V2Field,
  V2ProgressBar,
  V2SegmentedTabs,
  V2StatusText,
  v2BtnPrimary,
  v2BtnSecondary,
} from "./V2Primitives";

type AiToolTab = "campaign" | "rewrite" | "hooks" | "script";

interface AiHealthSnapshot {
  hasGeminiKey: boolean;
  executionMode?: string;
}

interface AiBudgetSnapshot {
  monthlyBudgetUsd: number;
  usedUsd: number;
  callsCount: number;
}

export const V2AiStudioPanel: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, persona, fanpages, workspaceNamespace, onAddPost, onNavigateV2, onNotify } = ctx;

  const [tool, setTool] = useState<AiToolTab>("campaign");
  const [aiHealth, setAiHealth] = useState<AiHealthSnapshot | null>(null);
  const [aiBudget, setAiBudget] = useState<AiBudgetSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Campaign Generator state
  const [topic, setTopic] = useState("");
  const [goal, setGoal] = useState(
    lang === "vi" ? "Tăng nhận diện và tương tác tự nhiên" : "Grow organic reach and engagement",
  );
  const [campaignResult, setCampaignResult] = useState<AiCampaignResult | null>(null);

  // Rewrite / Translate state
  const [sourceText, setSourceText] = useState("");
  const [targetLang, setTargetLang] = useState<"vi" | "en">(lang);
  const [rewriteTone, setRewriteTone] = useState(persona.tone || "Natural, clear, practical");
  const [rewrittenText, setRewrittenText] = useState<string>("");

  // Hook A/B state
  const [hookTopic, setHookTopic] = useState("");
  const [hookResult, setHookResult] = useState<AbHookResult | null>(null);

  const loadAiStatus = async () => {
    try {
      const wsHeader = { "x-workspace-id": workspaceNamespace || "roar-coffee-pilot" };
      const [hRes, dRes] = await Promise.allSettled([
        fetch("/api/health"),
        fetch("/api/platform/diagnostics", { headers: wsHeader }),
      ]);
      if (hRes.status === "fulfilled" && hRes.value.ok) {
        const h = (await hRes.value.json()) as { hasGeminiKey?: boolean; executionMode?: string };
        setAiHealth({ hasGeminiKey: Boolean(h.hasGeminiKey), executionMode: h.executionMode });
      }
      if (dRes.status === "fulfilled" && dRes.value.ok) {
        const d = (await dRes.value.json()) as { aiBudget?: AiBudgetSnapshot };
        if (d.aiBudget) setAiBudget(d.aiBudget);
      }
    } catch {
      // Leave status null so UI shows unavailable honestly
    }
  };

  useEffect(() => {
    void loadAiStatus();
  }, [workspaceNamespace]);

  const runCampaign = async () => {
    if (topic.trim().length < 2) {
      setError(lang === "vi" ? "Vui lòng nhập chủ đề tối thiểu 2 ký tự." : "Enter a topic (at least 2 characters).");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/campaign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic.trim(),
          goal: goal.trim(),
          platforms: ["Facebook", "Instagram", "TikTok", "YouTube Shorts"],
          personaName: persona.name,
          personaTone: persona.tone,
          language: lang,
        }),
      });
      const json = (await res.json()) as AiCampaignResult & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setCampaignResult(json);
      void loadAiStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI generation failed.");
    } finally {
      setLoading(false);
    }
  };

  const runRewrite = async () => {
    if (!sourceText.trim()) {
      setError(lang === "vi" ? "Vui lòng dán nội dung cần viết lại hoặc dịch." : "Paste text to rewrite or translate.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/spin-group-post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalContent: sourceText.trim(),
          groupName: persona.name || "Brand Voice",
          groupVibe: `${rewriteTone} · Output language: ${targetLang === "vi" ? "Vietnamese" : "English"}`,
          language: targetLang,
        }),
      });
      const json = (await res.json()) as {
        spunPost?: string;
        content?: string;
        variations?: string[];
        title?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      const next =
        json.spunPost ||
        json.content ||
        (Array.isArray(json.variations) && json.variations[0]) ||
        JSON.stringify(json, null, 2);
      setRewrittenText(next);
      void loadAiStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rewrite request failed.");
    } finally {
      setLoading(false);
    }
  };

  const runHooks = async () => {
    if (hookTopic.trim().length < 2) {
      setError(lang === "vi" ? "Vui lòng nhập chủ đề để tạo hook A/B." : "Enter a topic for A/B hook comparison.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/ab-hook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: hookTopic.trim(),
          platform: "facebook",
          personaName: persona.name,
          personaTone: persona.tone,
          language: lang,
        }),
      });
      const json = (await res.json()) as AbHookResult & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setHookResult(json);
      void loadAiStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Hook generation failed.");
    } finally {
      setLoading(false);
    }
  };

  const saveDraftPost = async (title: string, body: string, platform: SocialPlatform = "facebook") => {
    await onAddPost({
      title: title.trim() || body.slice(0, 64),
      content: body.trim(),
      contentType: "post",
      platform,
      targetPage: fanpages[0]?.name || "ROAR COFFEE Vietnam",
      scheduledAt: new Date(Date.now() + 86400_000).toISOString().slice(0, 16).replace("T", " "),
      crossSharePages: [],
      status: "draft",
      estimatedReach: 0,
    });
    onNotify(lang === "vi" ? "Đã lưu bản nháp AI vào Kho nội dung." : "Saved AI draft to Content Hub.");
  };

  const copyText = async (txt: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      onNotify(lang === "vi" ? "Đã sao chép." : "Copied to clipboard.");
    } catch {
      onNotify(lang === "vi" ? "Không thể sao chép tự động." : "Clipboard copy unavailable.");
    }
  };

  const budgetPct =
    aiBudget && aiBudget.monthlyBudgetUsd > 0
      ? Math.min(100, Math.round((aiBudget.usedUsd / aiBudget.monthlyBudgetUsd) * 100))
      : 0;

  return (
    <div className="space-y-5">
      {/* Honest Provider Status & Quota Bar */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <V2Card className="lg:col-span-2 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--v2-ink)]">
              <Sparkles className="h-4 w-4 text-[#6366F1]" />
              <span>{lang === "vi" ? "Trạng thái nhà cung cấp AI (Gemini)" : "AI Provider Status (Gemini)"}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {aiHealth === null ? (
                <V2StatusText label={lang === "vi" ? "Đang kiểm tra..." : "Checking..."} tone="neutral" />
              ) : aiHealth.hasGeminiKey ? (
                <V2StatusText label="GEMINI_CONFIGURED" tone="success" />
              ) : (
                <V2StatusText label="NOT_CONFIGURED" tone="warning" />
              )}
              <span className="text-[var(--v2-ink-subtle)]">
                · {lang === "vi" ? "Giọng văn:" : "Brand voice:"} {persona.name || "Workspace Default"}
              </span>
            </div>
            {aiHealth && !aiHealth.hasGeminiKey && (
              <p className="text-[11px] text-[var(--v2-warning)]">
                {lang === "vi"
                  ? "Khóa Gemini chưa được cấu hình trên máy chủ; các yêu cầu AI có thể trả về lỗi hoặc chạy chế độ cục bộ."
                  : "Gemini server key is not configured in this environment; server routes may run local fallback or return an error."}
              </p>
            )}
          </div>
          <button type="button" onClick={() => void loadAiStatus()} className={v2BtnSecondary}>
            <RefreshCw className="h-3.5 w-3.5" />
            {lang === "vi" ? "Kiểm tra lại" : "Recheck"}
          </button>
        </V2Card>

        <V2Card className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--v2-ink-muted)]">
              {lang === "vi" ? "Hạn mức sử dụng AI" : "AI Usage & Budget"}
            </span>
            <span className="font-mono text-[11px] text-[var(--v2-ink)] tabular-nums">
              {aiBudget ? `${aiBudget.callsCount} calls` : "—"}
            </span>
          </div>
          {aiBudget ? (
            <>
              <div className="font-mono text-lg font-semibold text-[var(--v2-ink)] tabular-nums">
                ${aiBudget.usedUsd.toFixed(2)}{" "}
                <span className="text-xs font-normal text-[var(--v2-ink-subtle)]">
                  / ${aiBudget.monthlyBudgetUsd.toFixed(2)}
                </span>
              </div>
              <V2ProgressBar valuePct={budgetPct} tone={budgetPct > 85 ? "danger" : budgetPct > 65 ? "warning" : "accent"} />
            </>
          ) : (
            <p className="text-[11px] text-[var(--v2-ink-subtle)]">
              {lang === "vi" ? "Chưa có số liệu sử dụng." : "Quota telemetry unavailable."}
            </p>
          )}
        </V2Card>
      </div>

      {/* Tool Tabs */}
      <V2SegmentedTabs<AiToolTab>
        ariaLabel="AI tools"
        value={tool}
        onChange={(next) => {
          setTool(next);
          setError(null);
        }}
        options={[
          { id: "campaign", label: lang === "vi" ? "Chiến dịch & Hashtag" : "Campaign & Hashtags" },
          { id: "rewrite", label: lang === "vi" ? "Viết lại & Dịch" : "Rewrite & Translate" },
          { id: "hooks", label: lang === "vi" ? "Hook A/B" : "A/B Hooks" },
          { id: "script", label: lang === "vi" ? "Kịch bản Video" : "Video Script" },
        ]}
      />

      {error && <V2Banner tone="error" message={error} />}

      {/* Campaign & Hashtags */}
      {(tool === "campaign" || tool === "script") && (
        <div className="space-y-4">
          <V2Card className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <V2Field label={lang === "vi" ? "Chủ đề chiến dịch / nội dung" : "Campaign topic or product"}>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder={
                    lang === "vi"
                      ? "Ví dụ: Cold brew cam sả mùa hè cho dân văn phòng"
                      : "e.g. Summer citrus cold brew launch for commuters"
                  }
                  className="v2-input w-full rounded-lg px-3 py-2 text-sm"
                />
              </V2Field>
              <V2Field label={lang === "vi" ? "Mục tiêu" : "Objective"}>
                <input
                  type="text"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  className="v2-input w-full rounded-lg px-3 py-2 text-sm"
                />
              </V2Field>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => void runCampaign()} disabled={loading} className={v2BtnPrimary}>
                <Sparkles className="h-3.5 w-3.5" />
                {loading
                  ? lang === "vi"
                    ? "Đang tạo..."
                    : "Generating..."
                  : tool === "script"
                    ? lang === "vi"
                      ? "Tạo kịch bản video"
                      : "Generate video script"
                    : lang === "vi"
                      ? "Tạo ý tưởng & bài viết"
                      : "Generate campaign"}
              </button>
              <button type="button" onClick={() => onNavigateV2("composer")} className={v2BtnSecondary}>
                {lang === "vi" ? "Mở trình soạn thảo" : "Open Composer"}
              </button>
            </div>
          </V2Card>

          {campaignResult && tool === "campaign" && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <V2Card className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--v2-ink)]">
                  <Hash className="h-4 w-4 text-[var(--v2-teal)]" />
                  <span>{lang === "vi" ? "Góc nội dung & Hashtags" : "Trends & Hashtags"}</span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--v2-ink-muted)]">
                  {campaignResult.marketTrend.summary}
                </p>
                <ul className="space-y-1 text-xs text-[var(--v2-ink)]">
                  {campaignResult.marketTrend.trendingAngles.map((angle, i) => (
                    <li key={i}>• {angle}</li>
                  ))}
                </ul>
                <div className="border-t v2-hairline pt-2 text-xs text-[#6366F1] dark:text-[#818CF8]">
                  {campaignResult.marketTrend.hashtags.join(" ")}
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(campaignResult.marketTrend.hashtags.join(" "))}
                  className={v2BtnSecondary}
                >
                  <Copy className="h-3.5 w-3.5" />
                  {lang === "vi" ? "Sao chép hashtags" : "Copy hashtags"}
                </button>
              </V2Card>

              <V2Card className="space-y-3 lg:col-span-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--v2-ink)]">
                  <FileText className="h-4 w-4 text-[#6366F1]" />
                  <span>{lang === "vi" ? "Bài viết đa nền tảng" : "Platform-ready posts"}</span>
                </div>
                <div className="divide-y v2-hairline">
                  {campaignResult.platformPosts.map((p, idx) => (
                    <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-[var(--v2-ink)]">
                          {p.platform} · {p.title}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => void copyText(`${p.title}\n\n${p.body}`)} className={v2BtnSecondary}>
                            <Copy className="h-3 w-3" />
                            {lang === "vi" ? "Chép" : "Copy"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void saveDraftPost(
                                p.title,
                                `${p.body}\n\n${p.cta || ""}`,
                                p.platform.toLowerCase().includes("tiktok")
                                  ? "tiktok"
                                  : p.platform.toLowerCase().includes("insta")
                                    ? "instagram"
                                    : "facebook",
                              )
                            }
                            className={v2BtnPrimary}
                          >
                            <Send className="h-3 w-3" />
                            {lang === "vi" ? "Lưu nháp" : "Save draft"}
                          </button>
                        </div>
                      </div>
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--v2-ink-muted)]">{p.body}</p>
                    </div>
                  ))}
                </div>
              </V2Card>
            </div>
          )}

          {campaignResult && tool === "script" && (
            <V2Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--v2-ink)]">
                    <Video className="h-4 w-4 text-[#6366F1]" />
                    <span>{campaignResult.shortVideoScript.title}</span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--v2-ink-muted)]">
                    Hook: {campaignResult.shortVideoScript.hook} · {campaignResult.shortVideoScript.duration} ·{" "}
                    {campaignResult.shortVideoScript.musicMood}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void saveDraftPost(
                      campaignResult.shortVideoScript.title,
                      campaignResult.shortVideoScript.scenes
                        .map((s) => `[${s.timecode}] ${s.voiceover} (Text: ${s.onScreenText})`)
                        .join("\n"),
                      "tiktok",
                    )
                  }
                  className={v2BtnPrimary}
                >
                  <Send className="h-3.5 w-3.5" />
                  {lang === "vi" ? "Lưu kịch bản" : "Save as draft"}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b v2-hairline text-[11px] font-medium text-[var(--v2-ink-subtle)]">
                      <th className="py-2 pr-3">{lang === "vi" ? "Thời gian" : "Timecode"}</th>
                      <th className="py-2 pr-3">{lang === "vi" ? "Hình ảnh" : "Visual"}</th>
                      <th className="py-2 pr-3">{lang === "vi" ? "Lời thoại" : "Voiceover"}</th>
                      <th className="py-2">{lang === "vi" ? "Chữ trên màn hình" : "On-screen text"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y v2-hairline">
                    {campaignResult.shortVideoScript.scenes.map((scene, i) => (
                      <tr key={i}>
                        <td className="py-2 pr-3 font-mono text-[11px] tabular-nums whitespace-nowrap">{scene.timecode}</td>
                        <td className="py-2 pr-3 text-[var(--v2-ink-muted)]">{scene.visual}</td>
                        <td className="py-2 pr-3 text-[var(--v2-ink)]">{scene.voiceover}</td>
                        <td className="py-2 font-medium text-[#6366F1] dark:text-[#818CF8]">{scene.onScreenText}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </V2Card>
          )}
        </div>
      )}

      {/* Rewrite & Translate */}
      {tool === "rewrite" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <V2Card className="space-y-4">
            <V2Field label={lang === "vi" ? "Nội dung gốc" : "Source copy"}>
              <textarea
                rows={7}
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder={
                  lang === "vi" ? "Dán nội dung cần viết lại theo giọng thương hiệu hoặc dịch..." : "Paste text to rewrite or translate..."
                }
                className="v2-input w-full rounded-lg px-3 py-2 text-sm leading-relaxed"
              />
            </V2Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <V2Field label={lang === "vi" ? "Ngôn ngữ đích" : "Target language"}>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value as "vi" | "en")}
                  className="v2-input w-full rounded-lg px-3 py-2 text-xs"
                >
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </select>
              </V2Field>
              <V2Field label={lang === "vi" ? "Giọng văn thương hiệu" : "Brand tone"}>
                <input
                  type="text"
                  value={rewriteTone}
                  onChange={(e) => setRewriteTone(e.target.value)}
                  className="v2-input w-full rounded-lg px-3 py-2 text-xs"
                />
              </V2Field>
            </div>
            <button type="button" onClick={() => void runRewrite()} disabled={loading} className={v2BtnPrimary}>
              <Sparkles className="h-3.5 w-3.5" />
              {loading ? (lang === "vi" ? "Đang xử lý..." : "Working...") : lang === "vi" ? "Viết lại / Dịch" : "Rewrite & Translate"}
            </button>
          </V2Card>

          <V2Card className="space-y-3">
            <div className="text-xs font-semibold text-[var(--v2-ink)]">
              {lang === "vi" ? "Kết quả đầu ra" : "Output"}
            </div>
            <textarea
              rows={9}
              readOnly
              value={rewrittenText}
              placeholder={lang === "vi" ? "Kết quả sẽ hiển thị tại đây." : "Generated copy will appear here."}
              className="v2-input w-full rounded-lg px-3 py-2 text-sm leading-relaxed"
            />
            {rewrittenText && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void copyText(rewrittenText)} className={v2BtnSecondary}>
                  <Copy className="h-3.5 w-3.5" />
                  {lang === "vi" ? "Sao chép" : "Copy"}
                </button>
                <button type="button" onClick={() => void saveDraftPost("AI Rewrite Draft", rewrittenText)} className={v2BtnPrimary}>
                  <Send className="h-3.5 w-3.5" />
                  {lang === "vi" ? "Lưu thành nháp" : "Save as draft"}
                </button>
              </div>
            )}
          </V2Card>
        </div>
      )}

      {/* A/B Hooks */}
      {tool === "hooks" && (
        <div className="space-y-4">
          <V2Card className="space-y-3">
            <V2Field label={lang === "vi" ? "Chủ đề kiểm thử Hook A/B" : "Topic for A/B Hook Test"}>
              <input
                type="text"
                value={hookTopic}
                onChange={(e) => setHookTopic(e.target.value)}
                placeholder={lang === "vi" ? "Ví dụ: 3 lỗi pha cà phê tại nhà" : "e.g. 3 common home brewing mistakes"}
                className="v2-input w-full rounded-lg px-3 py-2 text-sm"
              />
            </V2Field>
            <button type="button" onClick={() => void runHooks()} disabled={loading} className={v2BtnPrimary}>
              <Sparkles className="h-3.5 w-3.5" />
              {loading ? (lang === "vi" ? "Đang tạo..." : "Generating...") : lang === "vi" ? "So sánh 2 hook" : "Generate A/B hooks"}
            </button>
          </V2Card>

          {hookResult && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {[
                { key: "A", data: hookResult.variantA },
                { key: "B", data: hookResult.variantB },
              ].map(({ key, data }) => (
                <V2Card key={key} className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--v2-ink)]">Variant {key} · {data.angle}</span>
                    <span className="font-mono text-[11px] text-[var(--v2-teal)] tabular-nums">
                      ~{data.predictedRetentionPct}%
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[var(--v2-ink)]">{data.hookText}</p>
                </V2Card>
              ))}
              <V2Card className="lg:col-span-2 space-y-3">
                <div className="text-xs font-semibold text-[var(--v2-ink)]">
                  Winner: {hookResult.winner} — {hookResult.reason}
                </div>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--v2-ink-muted)]">
                  {hookResult.winningFullPost}
                </p>
                <button
                  type="button"
                  onClick={() => void saveDraftPost(hookTopic, hookResult.winningFullPost)}
                  className={v2BtnPrimary}
                >
                  <Send className="h-3.5 w-3.5" />
                  {lang === "vi" ? "Lưu bản thắng thành nháp" : "Save winning draft"}
                </button>
              </V2Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
