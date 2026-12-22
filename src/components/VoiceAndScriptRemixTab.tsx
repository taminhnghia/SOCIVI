import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarPlus,
  Check,
  Clapperboard,
  Copy,
  Download,
  Loader2,
  Mic,
  Shuffle,
  Sparkles,
  Square,
  Volume2,
  Wand2,
} from "lucide-react";
import type { Language } from "../types/app";
import {
  consumeCreditAction,
  CREDITS_UPDATED_EVENT,
  getOrCreateCreditWallet,
  PLAN_QUOTA_SPECS,
  type AccountCreditWallet,
  type CreditPlanTier,
} from "../utils/creditsRateLimit";
import {
  generateScriptBatchVariants,
  generateSeriesDramaBible,
  optimizeVietnamesePunctuation,
  VOICE_STYLE_PROFILES,
  type BatchScriptVariant,
  type SeriesDramaBible,
} from "../utils/voiceScriptEngine";
import {
  mapVoiceProfileToStudioVoice,
  stopSmartTts,
  synthesizeAndPlaySmartTts,
} from "../utils/smartTtsClient";
import { detectSentenceLanguage, type TtsLanguageMode } from "../utils/ttsLanguageDetect";

interface VoiceAndScriptRemixTabProps {
  lang: Language;
  accountKey?: string | null;
  defaultPlanTier?: CreditPlanTier;
  onRequestUpgrade?: () => void;
  onScheduleVariant?: (title: string, body: string) => void;
}

export function VoiceAndScriptRemixTab({
  lang,
  accountKey,
  defaultPlanTier = "pro",
  onRequestUpgrade,
  onScheduleVariant,
}: VoiceAndScriptRemixTabProps) {
  const [subMode, setSubMode] = useState<"voice" | "batch-script" | "series-drama">("voice");
  const [wallet, setWallet] = useState<AccountCreditWallet>(() =>
    getOrCreateCreditWallet(accountKey, defaultPlanTier),
  );

  // Voice AI & Punctuation state
  const [voiceScript, setVoiceScript] = useState(
    "Xin chào cả nhà hôm nay mình chia sẻ bí quyết chọn nguyên liệu sạch giá chỉ 149k mà khách mua 1 lần là quay lại mua suốt cả năm nhưng nhiều shop vẫn bỏ qua chi tiết quan trọng này hãy xem hết 30 giây nhé",
  );
  const [selectedProfileId, setSelectedProfileId] = useState(VOICE_STYLE_PROFILES[0].id);
  const [ttsLangMode, setTtsLangMode] = useState<TtsLanguageMode>("auto");
  const [synthesizingVoice, setSynthesizingVoice] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceAudioUrl, setVoiceAudioUrl] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // 27-Variant Script Remix state
  const [brandTopic, setBrandTopic] = useState("SocialFlow");
  const [hooksText, setHooksText] = useState(
    "Đừng vội mua nếu bạn chưa biết 3 điều này!\nTại sao khách xem 3 giây đầu là dừng lại hỏi giá ngay?\nBí mật giúp chủ shop tiết kiệm 15 triệu tiền thuê quay dựng mỗi tháng.",
  );
  const [bodiesText, setBodiesText] = useState(
    "Chỉ cần 1 bộ ảnh sản phẩm, hệ thống tự dựng video dọc 9:16 có phụ đề chạy chữ và thẻ giá bắt mắt.\nKhông cần lộ mặt hay biết phần mềm dựng phim phức tạp, gõ kịch bản xong bấm xuất là đăng TikTok ngay.\nTích hợp sẵn CRM chốt đơn, mã giảm giá Voucher và in nhiệt K80 hàng loạt trong cùng 1 màn hình.",
  );
  const [ctasText, setCtasText] = useState(
    "Bấm link Bio để dùng thử miễn phí ngay hôm nay!\nComment 'BÁO GIÁ' mình gửi ngay bảng ưu đãi kèm mã giảm giá.\nLưu video này lại để áp dụng cho kênh bán hàng của bạn tuần này nhé!",
  );
  const [variants, setVariants] = useState<BatchScriptVariant[]>([]);
  const [scheduledIds, setScheduledIds] = useState<Record<string, boolean>>({});

  // Series Drama state
  const [dramaGenre, setDramaGenre] = useState<
    "gia-dinh" | "khoi-nghiep" | "triet-ly" | "hai-tinh-huong"
  >("khoi-nghiep");
  const [protagonist, setProtagonist] = useState("Minh Anh");
  const [dramaTopic, setDramaTopic] = useState("Khởi nghiệp từ quán nhỏ thành thương hiệu bán đa kênh");
  const [episodeCount, setEpisodeCount] = useState(4);
  const [dramaBible, setDramaBible] = useState<SeriesDramaBible | null>(null);

  useEffect(() => {
    const sync = () => setWallet(getOrCreateCreditWallet(accountKey, defaultPlanTier));
    window.addEventListener(CREDITS_UPDATED_EVENT, sync);
    return () => {
      window.removeEventListener(CREDITS_UPDATED_EVENT, sync);
      stopSmartTts();
    };
  }, [accountKey, defaultPlanTier]);

  const spec = PLAN_QUOTA_SPECS[wallet.tier];
  const selectedProfile = useMemo(
    () => VOICE_STYLE_PROFILES.find((p) => p.id === selectedProfileId) || VOICE_STYLE_PROFILES[0],
    [selectedProfileId],
  );
  const analysis = useMemo(() => optimizeVietnamesePunctuation(voiceScript), [voiceScript]);

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleApplyPunctuation = () => {
    if (analysis.formattedText) {
      setVoiceScript(analysis.formattedText);
      setVoiceNotice("Đã tự động phân bổ dấu câu, ngắt nghỉ và chuyển viết tắt (k/tr/VNĐ) chuẩn đọc Voice AI.");
    }
  };

  const handleSpeakVoiceAi = async () => {
    setVoiceNotice(null);
    const rawText = voiceScript.trim();
    if (!rawText) return;

    const check = consumeCreditAction(
      accountKey,
      "voice",
      `Đọc Voice AI (${selectedProfile.nameVi})`,
      defaultPlanTier,
    );
    setWallet(check.wallet);
    if (!check.ok) {
      setVoiceNotice(check.reasonVi || "Đã đạt hạn mức Voice AI trong ngày.");
      return;
    }

    // Only apply Vietnamese currency/abbreviation expansion when text is Vietnamese
    const isPrimarilyVietnamese =
      ttsLangMode === "vi-VN" ||
      (ttsLangMode === "auto" && detectSentenceLanguage(rawText) === "vi-VN");
    const textToSpeak = isPrimarilyVietnamese
      ? analysis.speakableText || rawText
      : rawText;

    const studioVoice = mapVoiceProfileToStudioVoice(selectedProfile.id);
    setSynthesizingVoice(true);
    try {
      const res = await synthesizeAndPlaySmartTts({
        scriptText: textToSpeak,
        voiceName: studioVoice,
        style: `${selectedProfile.nameEn} — ${selectedProfile.bestForEn}`,
        ttsLanguage: ttsLangMode,
        playbackRate: selectedProfile.rate,
        uiLang: lang,
        autoPlay: true,
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
        onError: (msg) => {
          setVoiceNotice(msg);
          setSpeaking(false);
        },
      });
      if (res.audioDataUrl) {
        setVoiceAudioUrl(res.audioDataUrl);
      } else {
        setVoiceAudioUrl(null);
      }
      if (res.notice) {
        setVoiceNotice(res.notice);
      }
    } finally {
      setSynthesizingVoice(false);
    }
  };

  const handleStopSpeech = () => {
    stopSmartTts();
    setSpeaking(false);
  };

  const handleDownloadSrt = () => {
    const lines = (analysis.formattedText || voiceScript)
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!lines.length) return;
    const formatTs = (sec: number) => {
      const hh = String(Math.floor(sec / 3600)).padStart(2, "0");
      const mm = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
      const ss = String(Math.floor(sec % 60)).padStart(2, "0");
      return `${hh}:${mm}:${ss},000`;
    };
    let cursor = 0;
    const srt = lines
      .map((line, i) => {
        const dur = Math.max(2, Math.round(line.split(/\s+/).length / 2.6));
        const block = `${i + 1}\n${formatTs(cursor)} --> ${formatTs(cursor + dur)}\n${line}\n`;
        cursor += dur;
        return block;
      })
      .join("\n");
    const blob = new Blob([srt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SocialFlow-Subtitles-${Date.now()}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGenerateBatchVariants = () => {
    setVoiceNotice(null);
    const check = consumeCreditAction(
      accountKey,
      "script",
      "Trộn biến thể kịch bản Hook × Body × CTA",
      defaultPlanTier,
    );
    setWallet(check.wallet);
    if (!check.ok) {
      setVoiceNotice(check.reasonVi || "Đã đạt hạn mức kịch bản hôm nay.");
      return;
    }
    const list = generateScriptBatchVariants(
      hooksText.split(/\n+/),
      bodiesText.split(/\n+/),
      ctasText.split(/\n+/),
      brandTopic,
    );
    setVariants(list);
  };

  const handleBuildDrama = () => {
    setVoiceNotice(null);
    const check = consumeCreditAction(
      accountKey,
      "script",
      `Lập dàn ý Series Drama (${episodeCount} tập)`,
      defaultPlanTier,
    );
    setWallet(check.wallet);
    if (!check.ok) {
      setVoiceNotice(check.reasonVi || "Đã đạt hạn mức kịch bản hôm nay.");
      return;
    }
    setDramaBible(generateSeriesDramaBible(dramaGenre, protagonist, dramaTopic, episodeCount));
  };

  return (
    <div className="space-y-5">
      {/* Sub-mode Switcher + Daily Voice/Script Quota */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto no-scrollbar mobile-scroll-tabs">
          {[
            { id: "voice" as const, label: "Voice AI & Dấu Câu", icon: Mic },
            { id: "batch-script" as const, label: "Trộn 27 Kịch Bản", icon: Shuffle },
            { id: "series-drama" as const, label: "Series Drama", icon: Clapperboard },
          ].map((t) => {
            const Icon = t.icon;
            const active = subMode === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubMode(t.id)}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          Voice hôm nay:{" "}
          <strong className="text-slate-900 dark:text-slate-100">
            {wallet.todayBucket.voiceCount}/{spec.dailyVoiceLimit}
          </strong>{" "}
          · Kịch bản:{" "}
          <strong className="text-slate-900 dark:text-slate-100">
            {wallet.todayBucket.scriptCount}/{spec.dailyScriptLimit}
          </strong>
        </div>
      </div>

      {voiceNotice && (
        <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-900 dark:text-blue-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-blue-600" />
            <span>{voiceNotice}</span>
          </div>
          {onRequestUpgrade && voiceNotice.includes("giới hạn") && (
            <button
              type="button"
              onClick={onRequestUpgrade}
              className="px-3 py-1 font-semibold text-white bg-blue-600 rounded-md whitespace-nowrap"
            >
              Nâng cấp gói
            </button>
          )}
        </div>
      )}

      {/* SUBMODE 1: Voice AI Studio & Vietnamese Punctuation Optimizer */}
      {subMode === "voice" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {lang === "vi"
                    ? "Trình Chuẩn Hóa Dấu Câu & Lồng Tiếng Voice AI"
                    : "Voice AI Studio & Vietnamese Punctuation Optimizer"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tự thêm dấu phẩy, ngắt nhịp, mở rộng ký hiệu giá tiền (149k → 149 nghìn) để giọng đọc AI tự nhiên như người thật.
                </p>
              </div>
              <button
                type="button"
                onClick={handleApplyPunctuation}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Chuẩn hóa dấu câu 1-chạm</span>
              </button>
            </div>

            <textarea
              rows={6}
              value={voiceScript}
              onChange={(e) => setVoiceScript(e.target.value)}
              placeholder="Dán lời thoại kịch bản bán hàng, review hoặc kể chuyện vào đây..."
              className="w-full p-3.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span>
                {analysis.sentenceCount} câu · {analysis.pauseCount} điểm ngắt nhịp · Ước tính{" "}
                <strong className="text-slate-900 dark:text-slate-100">~{analysis.estimatedSeconds} giây</strong>
              </span>
              <div className="flex flex-wrap items-center gap-2 font-sans">
                <select
                  value={ttsLangMode}
                  onChange={(e) => setTtsLangMode(e.target.value as TtsLanguageMode)}
                  aria-label="Ngôn ngữ giọng đọc"
                  className="px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  <option value="auto">Tự động (Việt ↔ Anh)</option>
                  <option value="vi-VN">Tiếng Việt (vi-VN)</option>
                  <option value="en-US">English (en-US)</option>
                </select>
                {speaking ? (
                  <button
                    type="button"
                    onClick={handleStopSpeech}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg whitespace-nowrap"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>Dừng đọc</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={synthesizingVoice}
                    onClick={() => void handleSpeakVoiceAi()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
                  >
                    {synthesizingVoice ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {synthesizingVoice ? "Đang tạo giọng AI..." : "Đọc Voice AI chuẩn (.WAV)"}
                    </span>
                  </button>
                )}
                {voiceAudioUrl && (
                  <a
                    href={voiceAudioUrl}
                    download={`SocialFlow-VoiceAI-${selectedProfile.id}.${voiceAudioUrl.startsWith("data:audio/mpeg") ? "mp3" : "wav"}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 rounded-lg whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{voiceAudioUrl.startsWith("data:audio/mpeg") ? "Tải .MP3" : "Tải .WAV"}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleDownloadSrt}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải phụ đề .SRT</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyText("voice-script", analysis.formattedText || voiceScript)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                >
                  {copiedKey === "voice-script" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === "voice-script" ? "Đã chép" : "Chép kịch bản"}</span>
                </button>
              </div>
            </div>

            {voiceAudioUrl && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <audio controls src={voiceAudioUrl} className="w-full h-9" />
              </div>
            )}

            {analysis.tipsVi.length > 0 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                {analysis.tipsVi.map((tip, i) => (
                  <div key={i}>• {tip}</div>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: 5 Curated Voice Style Guide */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Chọn phong cách giọng đọc phù hợp nội dung
            </h4>
            <div className="space-y-2.5">
              {VOICE_STYLE_PROFILES.map((profile) => {
                const active = selectedProfileId === profile.id;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => setSelectedProfileId(profile.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                      active
                        ? "bg-blue-50/70 dark:bg-blue-950/40 border-blue-500"
                        : "bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {lang === "vi" ? profile.nameVi : profile.nameEn}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {profile.rate.toFixed(2)}x
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Hợp nhất: {lang === "vi" ? profile.bestForVi : profile.bestForEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUBMODE 2: 27-Variant Hook x Body x CTA Script Remix */}
      {subMode === "batch-script" && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Trộn Biến Thể Kịch Bản Hàng Loạt (Hook × Thân bài × CTA)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Nhập mỗi dòng 1 ý → tự nhân thành tối đa 27 kịch bản + caption + hashtag khác nhau để test quảng cáo và đăng đa kênh.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={brandTopic}
                  onChange={(e) => setBrandTopic(e.target.value)}
                  placeholder="Tên thương hiệu / sản phẩm"
                  className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleGenerateBatchVariants}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Trộn ngay (-1 credit)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  1. Câu Mở Đầu — Hook (mỗi dòng 1 câu)
                </label>
                <textarea
                  rows={5}
                  value={hooksText}
                  onChange={(e) => setHooksText(e.target.value)}
                  className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg leading-relaxed"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  2. Nội Dung Chính — Body (mỗi dòng 1 ý)
                </label>
                <textarea
                  rows={5}
                  value={bodiesText}
                  onChange={(e) => setBodiesText(e.target.value)}
                  className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg leading-relaxed"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  3. Lời Chốt Đơn — CTA (mỗi dòng 1 câu)
                </label>
                <textarea
                  rows={5}
                  value={ctasText}
                  onChange={(e) => setCtasText(e.target.value)}
                  className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg leading-relaxed"
                />
              </div>
            </div>
          </div>

          {variants.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Đã sinh <span className="font-mono text-blue-600">{variants.length}</span> biến thể sẵn sàng quay & đăng:
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {variants.map((v) => (
                  <div
                    key={v.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {v.title}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                        {v.fullScript}
                      </p>
                      <div className="text-[11px] text-blue-600 dark:text-blue-400">
                        {v.hashtags}
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => copyText(v.id, `${v.fullScript}\n\n${v.hashtags}`)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-md whitespace-nowrap"
                      >
                        {copiedKey === v.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey === v.id ? "Đã chép" : "Chép"}</span>
                      </button>
                      {onScheduleVariant && (
                        <button
                          type="button"
                          disabled={Boolean(scheduledIds[v.id])}
                          onClick={() => {
                            onScheduleVariant(v.title, `${v.fullScript}\n\n${v.hashtags}`);
                            setScheduledIds((prev) => ({ ...prev, [v.id]: true }));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-emerald-600 rounded-md whitespace-nowrap"
                        >
                          {scheduledIds[v.id] ? <Check className="w-3 h-3" /> : <CalendarPlus className="w-3 h-3" />}
                          <span>{scheduledIds[v.id] ? "Đã lên lịch" : "Lên lịch"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBMODE 3: Series Drama Nhiều Tập */}
      {subMode === "series-drama" && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Tạo Series Drama Nhiều Tập (Khóa tạo hình nhân vật & mạch nối tập)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tập 1 hay giữ người xem bấm Follow chờ Tập 2 — tự khóa mô tả trang phục/khuôn mặt nhân vật để đồng nhất cả chuỗi.
                </p>
              </div>
              <button
                type="button"
                onClick={handleBuildDrama}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
              >
                <Clapperboard className="w-3.5 h-3.5" />
                <span>Viết Series ngay (-1 credit)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Thể loại series
                </label>
                <select
                  value={dramaGenre}
                  onChange={(e) => setDramaGenre(e.target.value as typeof dramaGenre)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  <option value="khoi-nghiep">Khởi nghiệp & Kinh doanh</option>
                  <option value="gia-dinh">Drama Gia đình & Cảm xúc</option>
                  <option value="triet-ly">Triết lý & Đạo lý đời thường</option>
                  <option value="hai-tinh-huong">Tình huống Hài bán hàng</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nhân vật chính
                </label>
                <input
                  type="text"
                  value={protagonist}
                  onChange={(e) => setProtagonist(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Số tập (2–6 tập)
                </label>
                <input
                  type="number"
                  min={2}
                  max={6}
                  value={episodeCount}
                  onChange={(e) => setEpisodeCount(Math.min(6, Math.max(2, Number(e.target.value) || 3)))}
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Chủ đề cốt lõi
                </label>
                <input
                  type="text"
                  value={dramaTopic}
                  onChange={(e) => setDramaTopic(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>
          </div>

          {dramaBible && (
            <div className="space-y-4">
              <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5 text-xs">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Hồ sơ khóa đồng nhất nhân vật · {dramaBible.genre}
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  <strong>Tạo hình khóa:</strong> {dramaBible.characterLock}
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  <strong>Phân vai giọng đọc:</strong> {dramaBible.voiceCast}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dramaBible.episodes.map((ep) => (
                  <div
                    key={ep.episode}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {ep.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(`ep-${ep.episode}`, ep.dialogue)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-md"
                      >
                        {copiedKey === `ep-${ep.episode}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey === `ep-${ep.episode}` ? "Đã chép" : "Chép tập"}</span>
                      </button>
                    </div>
                    <p className="text-xs text-slate-800 dark:text-slate-200 font-medium">
                      Hook: {ep.hookLine}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Cảnh quay: {ep.sceneBeat}
                    </p>
                    <p className="text-xs text-blue-700 dark:text-blue-400 font-medium">
                      Móc nối tập sau: {ep.cliffhanger}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
