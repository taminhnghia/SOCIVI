import React, { lazy, Suspense, useEffect, useState } from "react";
import {
  BookOpen,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crop,
  Download,
  FileSpreadsheet,
  FileText,
  Film,
  Frame,
  Gift,
  Image as ImageIcon,
  Loader2,
  Palette,
  Presentation,
  QrCode,
  Radio,
  Shield,
  ShieldCheck,
  Sparkles,
  SplitSquareHorizontal,
  Square,
  TrendingUp,
  UserCheck,
  Volume2,
} from "lucide-react";
import { STUDIO_ASSETS } from "../data/seedData";
import { TRANSLATIONS } from "../i18n/translations";
import { aiPost, getAiEngineMode, subscribeAiEngineMode, type AiEngineMode } from "../utils/aiClient";
import { stopSmartTts, synthesizeAndPlaySmartTts } from "../utils/smartTtsClient";
import type {
  AiCampaignResult,
  FanpageAccount,
  Language,
  PersonaProfile,
  ScheduledPost,
  SocialPlatform,
} from "../types/app";
import { GroupedTabBar } from "./GroupedTabBar";
import { VIDEO_STUDIO_INJECT_EVENT } from "../utils/growthUtilitiesPack2";
import type { CreditPlanTier } from "../utils/creditsRateLimit";

const AiContentEngineTab = lazy(() =>
  import("./AiContentEngineTab").then((m) => ({ default: m.AiContentEngineTab })),
);
const BatchWatermarkStudioTab = lazy(() =>
  import("./BatchWatermarkStudioTab").then((m) => ({ default: m.BatchWatermarkStudioTab })),
);
const BeforeAfterFeedbackStudioTab = lazy(() =>
  import("./BeforeAfterFeedbackStudioTab").then((m) => ({ default: m.BeforeAfterFeedbackStudioTab })),
);
const BrandCardDesignerTab = lazy(() =>
  import("./BrandCardDesignerTab").then((m) => ({ default: m.BrandCardDesignerTab })),
);
const CarouselStudioTab = lazy(() =>
  import("./CarouselStudioTab").then((m) => ({ default: m.CarouselStudioTab })),
);
const CompetitorSwipeTab = lazy(() =>
  import("./CompetitorSwipeTab").then((m) => ({ default: m.CompetitorSwipeTab })),
);
const EventInviteAvatarFrameTab = lazy(() =>
  import("./EventInviteAvatarFrameTab").then((m) => ({ default: m.EventInviteAvatarFrameTab })),
);
const GiftCardVipPassTab = lazy(() =>
  import("./GiftCardVipPassTab").then((m) => ({ default: m.GiftCardVipPassTab })),
);
const LivestreamTeleprompterTab = lazy(() =>
  import("./LivestreamTeleprompterTab").then((m) => ({ default: m.LivestreamTeleprompterTab })),
);
const MenuPriceListBuilderTab = lazy(() =>
  import("./MenuPriceListBuilderTab").then((m) => ({ default: m.MenuPriceListBuilderTab })),
);
const MultiPlatformCropTab = lazy(() =>
  import("./MultiPlatformCropTab").then((m) => ({ default: m.MultiPlatformCropTab })),
);
const PolicyGuardTab = lazy(() =>
  import("./PolicyGuardTab").then((m) => ({ default: m.PolicyGuardTab })),
);
const VideoAiStudioTab = lazy(() =>
  import("./VideoAiStudioTab").then((m) => ({ default: m.VideoAiStudioTab })),
);
const ViralHookLibraryTab = lazy(() =>
  import("./ViralHookLibraryTab").then((m) => ({ default: m.ViralHookLibraryTab })),
);
const VoiceAndScriptRemixTab = lazy(() =>
  import("./VoiceAndScriptRemixTab").then((m) => ({ default: m.VoiceAndScriptRemixTab })),
);
const WarrantyThermalLabelTab = lazy(() =>
  import("./WarrantyThermalLabelTab").then((m) => ({ default: m.WarrantyThermalLabelTab })),
);
const WholesaleLookbookTab = lazy(() =>
  import("./WholesaleLookbookTab").then((m) => ({ default: m.WholesaleLookbookTab })),
);
const MediaAssetLibraryTab = lazy(() =>
  import("./MediaAssetLibraryTab").then((m) => ({ default: m.MediaAssetLibraryTab })),
);

interface AiStudioViewProps {
  lang: Language;
  initialTopic: string;
  initialTab?: string;
  persona: PersonaProfile;
  fanpages: FanpageAccount[];
  accountKey?: string | null;
  defaultPlanTier?: CreditPlanTier;
  onRequestUpgrade?: () => void;
  onUpdatePersona: (persona: PersonaProfile) => void;
  onSchedulePost: (post: Omit<ScheduledPost, "id" | "ownerId">) => void;
}

const VISUAL_POOL = [
  { key: "saigon", src: STUDIO_ASSETS.saigonCoffee, label: "Sài Gòn buổi sáng" },
  { key: "hanoi", src: STUDIO_ASSETS.hanoiAlley, label: "Phố cổ chiều muộn" },
  { key: "desk", src: STUDIO_ASSETS.creatorDesk, label: "Góc làm việc đời thường" },
  { key: "saigon2", src: STUDIO_ASSETS.saigonCoffee, label: "Nhịp sống đường phố" },
];

function mapPlatform(raw: string): SocialPlatform {
  const lower = raw.toLowerCase();
  if (lower.includes("tiktok")) return "tiktok";
  if (lower.includes("insta")) return "instagram";
  if (lower.includes("youtube")) return "youtube";
  if (lower.includes("thread")) return "threads";
  if (lower.includes("group") || lower.includes("nhóm") || lower.includes("hội")) return "group";
  return "facebook";
}

export function AiStudioView({
  lang,
  initialTopic,
  initialTab,
  persona,
  fanpages,
  accountKey,
  defaultPlanTier = "pro",
  onRequestUpgrade,
  onUpdatePersona,
  onSchedulePost,
}: AiStudioViewProps) {
  const t = TRANSLATIONS[lang].aiStudio;
  const [topic, setTopic] = useState(
    initialTopic ||
      (lang === "vi"
        ? "Cà phê sáng Sài Gòn & cách xây thương hiệu cá nhân từ những câu chuyện đời thường"
        : "Everyday Saigon morning coffee stories to grow an authentic creator brand"),
  );
  const [goal, setGoal] = useState(
    lang === "vi"
      ? "Kéo view tự nhiên, giữ chân người xem 45 giây và chuyển đổi sang follow fanpage"
      : "Grow organic reach, hold 45s retention, and convert viewers into loyal followers",
  );
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([
    "Facebook Fanpage",
    "TikTok",
    "Instagram",
    "Hội nhóm Facebook",
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const validTabs = [
    "content-engine",
    "video-studio",
    "carousel-studio",
    "hook-library",
    "competitor-swipe",
    "voice-remix",
    "batch-watermark",
    "multi-crop",
    "menu-pricelist",
    "before-after",
    "warranty-labels",
    "lookbook-pitch",
    "gift-vip-card",
    "event-frame",
    "policy-guard",
    "trend",
    "posts",
    "video",
    "series",
    "brand-card",
    "teleprompter",
    "media-library",
  ] as const;
  const [activeTab, setActiveTab] = useState<(typeof validTabs)[number]>(() =>
    initialTab && (validTabs as readonly string[]).includes(initialTab)
      ? (initialTab as (typeof validTabs)[number])
      : "video-studio",
  );
  const [result, setResult] = useState<AiCampaignResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [scheduledKeys, setScheduledKeys] = useState<Record<string, boolean>>({});
  const [personaOpen, setPersonaOpen] = useState(false);
  const [campaignBriefOpen, setCampaignBriefOpen] = useState(false);
  const [newMemoryNote, setNewMemoryNote] = useState("");

  // AI TTS Auto-Dubbing & SRT Export state
  const [ttsVoice, setTtsVoice] = useState<"Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr">("Kore");
  const [ttsLangMode, setTtsLangMode] = useState<"auto" | "vi-VN" | "en-US">("auto");
  const [ttsStyle, setTtsStyle] = useState(
    lang === "vi"
      ? "Sôi nổi, truyền cảm, rõ chữ, nhịp điệu giữ chân người xem video ngắn"
      : "Upbeat, warm, clear creator voice for short-form video",
  );
  const [customVoiceover, setCustomVoiceover] = useState(
    lang === "vi"
      ? "7 giờ sáng vỉa hè Sài Gòn, nhiều người nghĩ đăng đều mỗi ngày là sẽ có view. Nhưng sự thật chỉ cần đổi đúng 3 giây mở đầu, lượt xem tự nhiên có thể tăng gấp 3 lần mà không tốn đồng quảng cáo nào."
      : "7 AM in Saigon. Most creators think posting daily guarantees reach, yet changing just the first 3 seconds can triple organic views.",
  );
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [ttsAudioDataUrl, setTtsAudioDataUrl] = useState<string | null>(null);
  const [browserTtsSpeaking, setBrowserTtsSpeaking] = useState(false);
  const [browserTtsNotice, setBrowserTtsNotice] = useState<string | null>(null);
  const [engineMode, setEngineMode] = useState<AiEngineMode>(() => getAiEngineMode());
  const [renderingVideo, setRenderingVideo] = useState(false);
  const [videoRenderProgress, setVideoRenderProgress] = useState(0);
  const [renderedVideoUrl, setRenderedVideoUrl] = useState<string | null>(null);
  const [videoRenderError, setVideoRenderError] = useState<string | null>(null);

  useEffect(() => {
    return subscribeAiEngineMode(setEngineMode);
  }, []);

  useEffect(() => {
    return () => {
      stopSmartTts();
    };
  }, []);

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
    }
  }, [initialTopic]);

  useEffect(() => {
    if (initialTab && (validTabs as readonly string[]).includes(initialTab)) {
      setActiveTab(initialTab as (typeof validTabs)[number]);
    }
  }, [initialTab]);

  const activeVoiceoverText = result?.shortVideoScript?.scenes?.length
    ? result.shortVideoScript.scenes.map((s) => s.voiceover).join(" ")
    : customVoiceover;

  const stopBrowserSpeech = () => {
    stopSmartTts();
    setBrowserTtsSpeaking(false);
  };

  const handleGenerateTts = async () => {
    const textToSpeak = activeVoiceoverText.trim();
    if (!textToSpeak) return;
    setTtsLoading(true);
    setTtsError(null);
    setBrowserTtsNotice(null);
    try {
      const ttsRes = await synthesizeAndPlaySmartTts({
        scriptText: textToSpeak,
        voiceName: ttsVoice,
        style: ttsStyle,
        ttsLanguage: ttsLangMode,
        uiLang: lang,
        autoPlay: true,
        onStart: () => setBrowserTtsSpeaking(true),
        onEnd: () => setBrowserTtsSpeaking(false),
        onError: (msg) => {
          setTtsError(msg);
          setBrowserTtsSpeaking(false);
        },
      });
      if (!ttsRes.ok) {
        setTtsError(ttsRes.error || "Không thể tạo giọng đọc AI.");
        return;
      }
      setTtsAudioDataUrl(ttsRes.audioDataUrl || null);
      setBrowserTtsNotice(ttsRes.notice);
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : "Lỗi kết nối mô hình giọng đọc AI.");
    } finally {
      setTtsLoading(false);
    }
  };

  const handleDownloadSrt = () => {
    const scenes = result?.shortVideoScript?.scenes?.length
      ? result.shortVideoScript.scenes
      : customVoiceover
          .split(/(?<=[.!?])\s+/)
          .filter(Boolean)
          .map((line, i) => ({
            timecode: `${String(i * 6).padStart(2, "0")}s-${String((i + 1) * 6).padStart(2, "0")}s`,
            voiceover: line,
          }));

    const formatSrtTime = (sec: number) => {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `00:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},000`;
    };

    const srtContent = scenes
      .map((scene, idx) => {
        const nums = scene.timecode.match(/\d+/g)?.map(Number) || [];
        const startSec = nums.length >= 1 ? nums[0] : idx * 8;
        const endSec = nums.length >= 2 && nums[1] > startSec ? nums[1] : startSec + 8;
        return `${idx + 1}\n${formatSrtTime(startSec)} --> ${formatSrtTime(endSec)}\n${scene.voiceover}\n`;
      })
      .join("\n");

    const blob = new Blob([srtContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "socialflow-short-video-subtitles.srt";
    link.click();
    URL.revokeObjectURL(url);
  };

  const togglePlatform = (p: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? (prev.length > 1 ? prev.filter((item) => item !== p) : prev) : [...prev, p],
    );
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const response = await aiPost("/api/ai/campaign", {
        topic,
        goal,
        platforms: selectedPlatforms,
        personaName: persona.name,
        personaTone: `${persona.tone} ${persona.writingPrinciples} Ghi nhớ: ${persona.memoryNotes.join(" | ")}`,
        language: lang,
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Không thể kết nối máy chủ AI.");
      }
      setResult(data as AiCampaignResult);
      setActiveTab("trend");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã xảy ra lỗi khi tạo chiến dịch AI.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked in iframe fallback ignored cleanly
    }
  };

  const handleAddToSchedule = (
    key: string,
    title: string,
    content: string,
    contentType: ScheduledPost["contentType"],
    platformName: string,
    recommendedTime: string,
  ) => {
    const platform = mapPlatform(platformName);
    const matchingPage =
      fanpages.find((f) => f.platform === platform) ?? fanpages[0];
    const crossPages = fanpages
      .filter((f) => f.crossShareEnabled && f.name !== matchingPage?.name)
      .slice(0, 2)
      .map((f) => f.name);

    onSchedulePost({
      title: title.slice(0, 190),
      content: content.slice(0, 4800),
      contentType,
      platform,
      targetPage: matchingPage?.name || "Nhật Ký Sáng Tạo Sài Gòn",
      scheduledAt: `2026-12-04 ${recommendedTime.match(/\d{2}:\d{2}/)?.[0] || "19:30"}`,
      crossSharePages: crossPages,
      status: "scheduled",
      estimatedReach: 28000 + Math.floor(Math.random() * 24000),
    });
    setScheduledKeys((prev) => ({ ...prev, [key]: true }));
  };

  const downloadEverydaySlidePng = async (
    slide: { slideNumber: number; headline: string; caption: string; sceneMood: string },
    imageUrl: string,
  ) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = imageUrl;

    await new Promise<void>((resolve) => {
      img.onload = () => resolve();
      img.onerror = () => resolve();
    });

    if (img.naturalWidth > 0) {
      const scale = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    } else {
      ctx.fillStyle = "#1E293B";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const grad = ctx.createLinearGradient(0, 420, 0, 1080);
    grad.addColorStop(0, "rgba(15, 23, 42, 0.05)");
    grad.addColorStop(0.55, "rgba(15, 23, 42, 0.68)");
    grad.addColorStop(1, "rgba(15, 23, 42, 0.92)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    ctx.fillStyle = "#E2E8F0";
    ctx.font = "600 24px sans-serif";
    ctx.fillText(`0${slide.slideNumber} / 04 · ${persona.name}`, 68, 720);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 46px sans-serif";
    const words = slide.headline.split(" ");
    let line = "";
    let y = 785;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > 940) {
        ctx.fillText(line, 68, y);
        line = word;
        y += 58;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, 68, y);
      y += 48;
    }

    ctx.fillStyle = "#CBD5E1";
    ctx.font = "400 28px sans-serif";
    const capWords = slide.caption.split(" ");
    let capLine = "";
    for (const word of capWords) {
      const test = capLine ? `${capLine} ${word}` : word;
      if (ctx.measureText(test).width > 940) {
        ctx.fillText(capLine, 68, y);
        capLine = word;
        y += 38;
      } else {
        capLine = test;
      }
    }
    if (capLine) ctx.fillText(capLine, 68, y);

    const link = document.createElement("a");
    link.download = `socialflow-series-slide-${slide.slideNumber}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleRenderShortVideoWebm = async () => {
    if (renderingVideo) return;
    if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
      setVideoRenderError(
        lang === "vi"
          ? "Trình duyệt hiện tại không hỗ trợ xuất video MediaRecorder. Vui lòng dùng Chrome/Edge."
          : "This browser does not support MediaRecorder video export.",
      );
      return;
    }

    setRenderingVideo(true);
    setVideoRenderError(null);
    setVideoRenderProgress(0);
    if (renderedVideoUrl) {
      URL.revokeObjectURL(renderedVideoUrl);
      setRenderedVideoUrl(null);
    }

    try {
      const slides = seriesToRender.slice(0, 4);
      // Preload all 4 images first
      const loadedImgs = await Promise.all(
        slides.map(
          (_, idx) =>
            new Promise<HTMLImageElement | null>((resolve) => {
              const img = new Image();
              img.crossOrigin = "anonymous";
              img.src = VISUAL_POOL[idx % VISUAL_POOL.length].src;
              img.onload = () => resolve(img);
              img.onerror = () => resolve(null);
            }),
        ),
      );

      const canvas = document.createElement("canvas");
      canvas.width = 720;
      canvas.height = 1280;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D unavailable");

      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3200000 });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const recordingDone = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });

      recorder.start();

      const fps = 30;
      const secondsPerSlide = 2.6;
      const framesPerSlide = Math.round(fps * secondsPerSlide);
      const totalFrames = framesPerSlide * slides.length;

      const wrapText = (text: string, maxWidth: number): string[] => {
        const words = text.split(" ");
        const lines: string[] = [];
        let current = "";
        for (const w of words) {
          const test = current ? `${current} ${w}` : w;
          if (ctx.measureText(test).width > maxWidth && current) {
            lines.push(current);
            current = w;
          } else {
            current = test;
          }
        }
        if (current) lines.push(current);
        return lines;
      };

      for (let f = 0; f < totalFrames; f += 1) {
        const slideIdx = Math.min(slides.length - 1, Math.floor(f / framesPerSlide));
        const localProgress = (f % framesPerSlide) / framesPerSlide;
        const slide = slides[slideIdx];
        const img = loadedImgs[slideIdx];

        ctx.fillStyle = "#0F172A";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (img && img.naturalWidth > 0) {
          // Smooth Ken Burns subtle zoom
          const zoom = 1.02 + localProgress * 0.08;
          const baseScale = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
          const w = img.naturalWidth * baseScale * zoom;
          const h = img.naturalHeight * baseScale * zoom;
          ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
        }

        // Editorial vignette gradient for readable subtitles
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        grad.addColorStop(0, "rgba(15, 23, 42, 0.45)");
        grad.addColorStop(0.45, "rgba(15, 23, 42, 0.18)");
        grad.addColorStop(0.72, "rgba(15, 23, 42, 0.78)");
        grad.addColorStop(1, "rgba(15, 23, 42, 0.95)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Top progress bar & brand tag
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.fillRect(48, 52, canvas.width - 96, 6);
        ctx.fillStyle = "#3B82F6";
        ctx.fillRect(48, 52, (canvas.width - 96) * ((f + 1) / totalFrames), 6);

        ctx.fillStyle = "#E2E8F0";
        ctx.font = "600 22px sans-serif";
        ctx.fillText(`${persona.name}  ·  0${slideIdx + 1}/0${slides.length}`, 48, 102);

        // Slide Headline & Caption
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "700 40px sans-serif";
        const headlineLines = wrapText(slide.headline, canvas.width - 96).slice(0, 3);
        let y = 890;
        headlineLines.forEach((line) => {
          ctx.fillText(line, 48, y);
          y += 50;
        });

        ctx.fillStyle = "#CBD5E1";
        ctx.font = "400 24px sans-serif";
        const capLines = wrapText(slide.caption, canvas.width - 96).slice(0, 4);
        y += 14;
        capLines.forEach((line) => {
          ctx.fillText(line, 48, y);
          y += 34;
        });

        if (f % 6 === 0) {
          setVideoRenderProgress(Math.round(((f + 1) / totalFrames) * 100));
        }
        await new Promise((r) => window.setTimeout(r, 1000 / fps));
      }

      recorder.stop();
      const blob = await recordingDone;
      setRenderedVideoUrl(URL.createObjectURL(blob));
      setVideoRenderProgress(100);
    } catch (err) {
      setVideoRenderError(
        err instanceof Error ? err.message : "Không thể dựng video ngắn trên trình duyệt.",
      );
    } finally {
      setRenderingVideo(false);
    }
  };

  const addPersonaMemory = () => {
    if (!newMemoryNote.trim()) return;
    onUpdatePersona({
      ...persona,
      memoryNotes: [newMemoryNote.trim(), ...persona.memoryNotes].slice(0, 8),
    });
    setNewMemoryNote("");
  };

  const defaultSeries = [
    {
      slideNumber: 1,
      headline: "7 giờ sáng vỉa hè Sài Gòn & ly cà phê đá",
      caption: "Những ý tưởng hay nhất không nằm trong phòng họp, mà bắt đầu từ 20 phút quan sát nhịp sống thật ngoài phố.",
      sceneMood: "Ánh nắng sớm xuyên qua tán me, ấm áp và chân thực",
      visualSlot: "saigon",
    },
    {
      slideNumber: 2,
      headline: "Ghi chép 3 vấn đề khách hàng hỏi nhiều nhất",
      caption: "Thay vì đoán thuật toán, hãy trả lời đúng câu hỏi mà bạn bè vừa nhắn cho bạn tối qua.",
      sceneMood: "Ánh sáng cửa sổ tự nhiên, tối giản tập trung",
      visualSlot: "desk",
    },
    {
      slideNumber: 3,
      headline: "Chiều muộn phố cổ & bài học giữ tương tác bền",
      caption: "Khán giả ở lại vì cảm giác trò chuyện với một con người thật, không phải một cỗ máy xả bài.",
      sceneMood: "Hoàng hôn ấm màu hổ phách, chậm rãi sâu lắng",
      visualSlot: "hanoi",
    },
    {
      slideNumber: 4,
      headline: "Còn bạn, thói quen buổi sáng nào giúp bạn tỉnh táo nhất?",
      caption: "Để lại bình luận bên dưới — mình sẽ đọc và phản hồi từng câu chuyện của mọi người tối nay.",
      sceneMood: "Cận cảnh đời thường, mở lời mời tương tác tự nhiên",
      visualSlot: "saigon2",
    },
  ];

  const seriesToRender = result?.imageSeries?.length ? result.imageSeries : defaultSeries;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">{t.heading}</h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-600">{t.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setPersonaOpen((v) => !v)}
          className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <UserCheck className="w-4 h-4 text-blue-600" />
          <span>
            {t.personaTitle}: {persona.name}
          </span>
        </button>
      </div>

      {/* Collapsible Core Persona & Memory Editor */}
      {personaOpen && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">{t.personaTitle}</h2>
            <span className="text-xs text-slate-500">
              {lang === "vi"
                ? "Tự động áp dụng cho toàn bộ bài đăng, video & bình luận AI"
                : "Applied automatically across posts, videos & AI replies"}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === "vi" ? "Tên nhân vật chủ chốt" : "Persona Name"}
              </label>
              <input
                type="text"
                value={persona.name}
                onChange={(e) => onUpdatePersona({ ...persona, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === "vi" ? "Giọng điệu & tư duy đặc trưng" : "Voice Tone & Thinking Style"}
              </label>
              <input
                type="text"
                value={persona.tone}
                onChange={(e) => onUpdatePersona({ ...persona, tone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              {lang === "vi"
                ? "Trí nhớ lịch sử tương tác (Persona Memory)"
                : "Interaction History Memory"}
            </label>
            <div className="space-y-1.5 mb-2.5">
              {persona.memoryNotes.map((note, idx) => (
                <div
                  key={idx}
                  className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-3"
                >
                  <span>{note}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePersona({
                        ...persona,
                        memoryNotes: persona.memoryNotes.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-slate-400 hover:text-red-600 text-xs shrink-0"
                  >
                    {lang === "vi" ? "Xóa" : "Remove"}
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newMemoryNote}
                onChange={(e) => setNewMemoryNote(e.target.value)}
                placeholder={
                  lang === "vi"
                    ? "Thêm ghi nhớ tính cách hoặc sở thích của tệp khán giả..."
                    : "Add a persona or audience memory note..."
                }
                className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="button"
                onClick={addPersonaMemory}
                className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
              >
                {lang === "vi" ? "Lưu ghi nhớ" : "Save Memory"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Grouped + Pinnable Studio Navigation */}
      <GroupedTabBar
        lang={lang}
        section="ai-studio"
        activeTab={activeTab}
        onSelectTab={(id) => setActiveTab(id as typeof activeTab)}
        groups={[
          { id: "video", labelVi: "Video & Kịch bản", labelEn: "Video & Scripts" },
          { id: "design", labelVi: "Thiết kế Ảnh & QR", labelEn: "Design & QR" },
          { id: "campaign", labelVi: "Chiến dịch AI", labelEn: "AI Campaigns" },
        ]}
        tabs={[
          {
            id: "content-engine",
            groupId: "video",
            label: lang === "vi" ? "AI Content Engine (1→6)" : "AI Content Engine (1→6)",
            icon: Sparkles,
          },
          {
            id: "video-studio",
            groupId: "video",
            label: lang === "vi" ? "Tạo Video Nội Bộ (0đ API)" : "Internal Video Studio",
            icon: Film,
          },
          {
            id: "media-library",
            groupId: "design",
            label: lang === "vi" ? "Kho Ảnh & Media Tập Trung" : "Media Asset Library",
            icon: ImageIcon,
          },
          {
            id: "carousel-studio",
            groupId: "design",
            label: lang === "vi" ? "Ảnh Carousel Nhiều Trang" : "Carousel Studio",
            icon: ImageIcon,
          },
          {
            id: "hook-library",
            groupId: "video",
            label: lang === "vi" ? "Kho Hook Theo Ngành" : "Viral Hook Library",
            icon: BookOpen,
          },
          {
            id: "competitor-swipe",
            groupId: "video",
            label: lang === "vi" ? "Thư Viện Đối Thủ" : "Competitor Swipe",
            icon: TrendingUp,
          },
          {
            id: "voice-remix",
            groupId: "video",
            label: lang === "vi" ? "Voice & Trộn 27 Kịch bản" : "Voice & Script Remix",
            icon: Volume2,
          },
          {
            id: "batch-watermark",
            groupId: "design",
            label: lang === "vi" ? "Đóng Dấu & Khung Ảnh" : "Batch Watermark",
            icon: Shield,
          },
          {
            id: "multi-crop",
            groupId: "design",
            label: lang === "vi" ? "Cắt Ảnh 6 Nền Tảng" : "Multi-Platform Crop",
            icon: Crop,
          },
          {
            id: "menu-pricelist",
            groupId: "design",
            label: lang === "vi" ? "Menu & Bảng Giá VietQR" : "Menu & Price List",
            icon: FileSpreadsheet,
          },
          {
            id: "before-after",
            groupId: "design",
            label: lang === "vi" ? "Ảnh Trước–Sau & Feedback" : "Before/After & Reviews",
            icon: SplitSquareHorizontal,
          },
          {
            id: "warranty-labels",
            groupId: "design",
            label: lang === "vi" ? "Bảo Hành & Tem QR" : "Warranty & QR Labels",
            icon: QrCode,
          },
          {
            id: "lookbook-pitch",
            groupId: "design",
            label: lang === "vi" ? "Lookbook Chào Hàng Sỉ" : "Wholesale Lookbook",
            icon: Presentation,
          },
          {
            id: "gift-vip-card",
            groupId: "design",
            label: lang === "vi" ? "Thẻ Quà Tặng & VIP QR" : "Gift & VIP Pass",
            icon: Gift,
          },
          {
            id: "event-frame",
            groupId: "design",
            label: lang === "vi" ? "Khung Avatar & Thiệp Mời" : "Avatar Frame & Invite",
            icon: Frame,
          },
          {
            id: "policy-guard",
            groupId: "video",
            label: lang === "vi" ? "Quét Policy TikTok/FB" : "Policy Guard",
            icon: ShieldCheck,
          },
          { id: "trend", groupId: "campaign", label: t.trendTab, icon: TrendingUp },
          { id: "posts", groupId: "campaign", label: t.postsTab, icon: CalendarPlus },
          { id: "video", groupId: "campaign", label: t.videoTab, icon: FileText },
          { id: "series", groupId: "campaign", label: t.seriesTab, icon: ImageIcon },
          {
            id: "brand-card",
            groupId: "design",
            label: lang === "vi" ? "Ảnh Card & QR" : "Brand Card & QR",
            icon: Palette,
          },
          {
            id: "teleprompter",
            groupId: "video",
            label: lang === "vi" ? "Livestream & Nhắc chữ" : "Live & Teleprompter",
            icon: Radio,
          },
        ]}
      />

      <Suspense
        fallback={
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            <span>{lang === "vi" ? "Đang tải công cụ studio..." : "Loading studio tool..."}</span>
          </div>
        }
      >

      {/* Campaign Brief Form — Expanded automatically on Trend/Posts/VideoScript/Series tabs; compact 1-tap toggle on standalone studios */}
      {(() => {
        const isStandaloneStudio =
          activeTab === "content-engine" ||
          activeTab === "video-studio" ||
          activeTab === "carousel-studio" ||
          activeTab === "hook-library" ||
          activeTab === "competitor-swipe" ||
          activeTab === "voice-remix" ||
          activeTab === "batch-watermark" ||
          activeTab === "multi-crop" ||
          activeTab === "menu-pricelist" ||
          activeTab === "before-after" ||
          activeTab === "warranty-labels" ||
          activeTab === "lookbook-pitch" ||
          activeTab === "gift-vip-card" ||
          activeTab === "event-frame" ||
          activeTab === "policy-guard" ||
          activeTab === "brand-card" ||
          activeTab === "teleprompter" ||
          activeTab === "media-library";
        const showForm = !isStandaloneStudio || campaignBriefOpen;
        return (
          <div className="space-y-2.5">
            {isStandaloneStudio && (
              <button
                type="button"
                onClick={() => setCampaignBriefOpen((v) => !v)}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl flex items-center justify-between gap-2 text-left transition-colors"
              >
                <span className="flex items-center gap-2 text-xs font-semibold text-slate-800 min-w-0">
                  <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="truncate">
                    {lang === "vi"
                      ? "Tạo chiến dịch nội dung đa kênh bằng AI theo chủ đề"
                      : "Generate multi-channel AI campaign brief by topic"}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 shrink-0">
                  {campaignBriefOpen
                    ? lang === "vi"
                      ? "Thu gọn"
                      : "Hide"
                    : lang === "vi"
                      ? "Mở form"
                      : "Open"}
                  {campaignBriefOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>
            )}

            {showForm && (
              <form
                onSubmit={handleGenerate}
                className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {t.topicLabel}
                    </label>
                    <textarea
                      rows={2}
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder={t.topicPlaceholder}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {t.goalLabel}
                    </label>
                    <textarea
                      rows={2}
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      "Facebook Fanpage",
                      "TikTok",
                      "Instagram",
                      "YouTube Shorts",
                      "Hội nhóm Facebook",
                    ].map((platform) => {
                      const active = selectedPlatforms.includes(platform);
                      return (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => togglePlatform(platform)}
                          className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? "bg-blue-50 border-blue-200 text-blue-700"
                              : "bg-white border-slate-200 text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          {platform}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{loading ? t.generating : t.generateBtn}</span>
                  </button>
                </div>

                {error && (
                  <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                    {error}
                  </div>
                )}
              </form>
            )}
          </div>
        );
      })()}

      {/* Tab 1: Market Trend Analysis */}
      {activeTab === "trend" && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          {result ? (
            <>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {lang === "vi" ? "Báo cáo xu hướng thị trường nội dung" : "Live Content Market Trend Report"}
                </h2>
                <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                  {result.marketTrend.summary}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 border-t border-slate-100">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">
                    {lang === "vi" ? "Góc khai thác dễ lên xu hướng" : "High-Velocity Angles"}
                  </h3>
                  <ul className="space-y-2 text-sm text-slate-600">
                    {result.marketTrend.trendingAngles.map((angle, i) => (
                      <li key={i} className="leading-relaxed">
                        {i + 1}. {angle}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">
                    {lang === "vi" ? "Khung giờ vàng đề xuất" : "Recommended Peak Slots"}
                  </h3>
                  <div className="space-y-1.5 text-sm font-mono tabular-nums text-slate-800">
                    {result.marketTrend.bestTimeSlots.map((slot, i) => (
                      <div key={i}>{slot}</div>
                    ))}
                  </div>
                  <h3 className="text-xs font-semibold text-slate-900 mt-4 mb-1.5">
                    {lang === "vi" ? "Từ khóa & Hashtag" : "Growth Hashtags"}
                  </h3>
                  <div className="text-xs text-blue-700 leading-relaxed">
                    {result.marketTrend.hashtags.join("  ")}
                  </div>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">
                    {lang === "vi" ? "Hành vi người xem mục tiêu" : "Audience Behavior Insight"}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {result.marketTrend.audienceInsight}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">
                {lang === "vi"
                  ? "Nhập chủ đề phía trên và bấm 'Phân tích & Tạo trọn bộ nội dung'"
                  : "Enter a topic above and click 'Analyze & Generate Full Campaign'"}
              </p>
              <p className="text-xs text-slate-500 max-w-lg mx-auto">
                {lang === "vi"
                  ? "AI sẽ phân tích thị trường thực tế bằng Gemini, đồng bộ tính cách nhân vật Minh Anh và tự động tạo bài viết đa nền tảng, kịch bản video ngắn cùng series ảnh đời thường."
                  : "Gemini AI will analyze current audience trends, apply your saved brand persona, and create platform-ready posts, video scripts, and everyday image series."}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Multi-Platform Posts */}
      {activeTab === "posts" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {result?.platformPosts?.length ? (
            result.platformPosts.map((post, idx) => {
              const key = `post-${idx}`;
              const fullCopy = `${post.title}\n\n${post.body}\n\n${post.cta}`;
              return (
                <div
                  key={key}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">{post.platform}</span>
                      <span className="font-mono tabular-nums">{post.recommendedTime}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">{post.title}</h3>
                    <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed">
                      {post.body}
                    </p>
                    <p className="text-xs font-medium text-blue-700 pt-1">{post.cta}</p>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleCopy(key, fullCopy)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      {copiedKey === key ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === key ? "Đã chép" : "Sao chép"}</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(scheduledKeys[key])}
                      onClick={() =>
                        handleAddToSchedule(
                          key,
                          post.title,
                          fullCopy,
                          "post",
                          post.platform,
                          post.recommendedTime,
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-emerald-600 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      {scheduledKeys[key] ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{lang === "vi" ? "Đã lên lịch" : "Scheduled"}</span>
                        </>
                      ) : (
                        <>
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>{t.schedulePostBtn}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-full bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              {lang === "vi"
                ? "Chạy phân tích AI phía trên để tự động tạo bài viết chuẩn cho Facebook, TikTok, Instagram và Hội nhóm."
                : "Run the AI generator above to produce platform-tailored posts."}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Short Video Script + AI TTS Auto-Dubbing & SRT */}
      {activeTab === "video" && (
        <div className="space-y-5">
          {/* AI TTS Auto-Dubbing Studio */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-blue-600" />
                  <span>
                    {lang === "vi"
                      ? "AI Lồng Tiếng Giọng Đọc & Xuất Phụ Đề (.SRT)"
                      : "AI Voice Auto-Dubbing & SRT Subtitles"}
                  </span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === "vi"
                    ? "Chuyển lời thoại video ngắn thành giọng đọc AI tự nhiên chuẩn phòng thu (.WAV) kèm phụ đề đồng bộ mốc giờ cho Reels, TikTok, Shorts."
                    : "Turn your short video voiceover into natural studio-ready WAV audio and synced SRT subtitles."}
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadSrt}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 self-start"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{lang === "vi" ? "Tải phụ đề .SRT" : "Download .SRT"}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === "vi" ? "Ngôn ngữ đọc (Việt / Anh)" : "Voice Language"}
                </label>
                <select
                  value={ttsLangMode}
                  onChange={(e) => setTtsLangMode(e.target.value as "auto" | "vi-VN" | "en-US")}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
                >
                  <option value="auto">
                    {lang === "vi"
                      ? "Tự động (Việt đọc Việt · Anh đọc Anh)"
                      : "Auto-Detect (VN → vi-VN · EN → en-US)"}
                  </option>
                  <option value="vi-VN">Tiếng Việt (vi-VN)</option>
                  <option value="en-US">English (en-US)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === "vi" ? "Chọn giọng đọc AI" : "Select AI Voice"}
                </label>
                <select
                  value={ttsVoice}
                  onChange={(e) => setTtsVoice(e.target.value as typeof ttsVoice)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
                >
                  <option value="Kore">Kore — {lang === "vi" ? "Nữ truyền cảm, rõ chữ" : "Warm female"}</option>
                  <option value="Zephyr">Zephyr — {lang === "vi" ? "Nữ trẻ trung, sôi nổi" : "Bright upbeat female"}</option>
                  <option value="Puck">Puck — {lang === "vi" ? "Nam năng động, cuốn hút" : "Energetic male"}</option>
                  <option value="Charon">Charon — {lang === "vi" ? "Nam trầm ấm, kể chuyện" : "Deep storyteller male"}</option>
                  <option value="Fenrir">Fenrir — {lang === "vi" ? "Nam mạnh mẽ, tin cậy" : "Authoritative male"}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === "vi" ? "Sắc thái biểu cảm" : "Speaking Style"}
                </label>
                <input
                  type="text"
                  value={ttsStyle}
                  onChange={(e) => setTtsStyle(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
                />
              </div>
            </div>

            {!result?.shortVideoScript && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === "vi"
                    ? "Lời thoại thử nghiệm (tự động lấy từ kịch bản AI khi bạn tạo chiến dịch)"
                    : "Voiceover Script (auto-filled when you generate a campaign)"}
                </label>
                <textarea
                  rows={3}
                  value={customVoiceover}
                  onChange={(e) => setCustomVoiceover(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={ttsLoading}
                onClick={handleGenerateTts}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                {ttsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
                <span>
                  {ttsLoading
                    ? lang === "vi"
                      ? "Đang tạo giọng đọc AI..."
                      : "Synthesizing AI voice..."
                    : lang === "vi"
                      ? "Đọc & Tạo Giọng AI (.WAV)"
                      : "Generate & Play AI Voice (.WAV)"}
                </span>
              </button>

              {browserTtsSpeaking && (
                <button
                  type="button"
                  onClick={stopBrowserSpeech}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>{lang === "vi" ? "Dừng đọc" : "Stop"}</span>
                </button>
              )}

              {ttsAudioDataUrl && (
                <a
                  href={ttsAudioDataUrl}
                  download={`socialflow-voiceover-${ttsVoice.toLowerCase()}.${ttsAudioDataUrl.startsWith("data:audio/mpeg") ? "mp3" : "wav"}`}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {lang === "vi"
                      ? `Tải file âm thanh (.${ttsAudioDataUrl.startsWith("data:audio/mpeg") ? "MP3" : "WAV"})`
                      : `Download Audio (.${ttsAudioDataUrl.startsWith("data:audio/mpeg") ? "MP3" : "WAV"})`}
                  </span>
                </a>
              )}
            </div>

            {browserTtsNotice && (
              <div className="p-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                {browserTtsNotice}
              </div>
            )}

            {ttsError && (
              <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                {ttsError}
              </div>
            )}

            {ttsAudioDataUrl && (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <audio controls src={ttsAudioDataUrl} className="w-full h-10" />
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {result?.shortVideoScript ? (
              <>
                <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {result.shortVideoScript.title}
                    </h2>
                    <div className="mt-1 text-xs text-slate-500">
                      {result.shortVideoScript.duration} · {result.shortVideoScript.musicMood}
                    </div>
                    <p className="mt-2 text-sm text-blue-700 font-medium">
                      Hook 0–3s: {result.shortVideoScript.hook}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(scheduledKeys["video-main"])}
                    onClick={() =>
                      handleAddToSchedule(
                        "video-main",
                        result.shortVideoScript.title,
                        `Hook: ${result.shortVideoScript.hook}\n\n` +
                          result.shortVideoScript.scenes
                            .map((s) => `[${s.timecode}] ${s.voiceover}`)
                            .join("\n"),
                        "short_video",
                        "tiktok",
                        "20:15",
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-emerald-600 rounded-lg whitespace-nowrap shrink-0 self-start"
                  >
                    <CalendarPlus className="w-4 h-4" />
                    <span>
                      {scheduledKeys["video-main"]
                        ? lang === "vi"
                          ? "Đã đưa vào lịch Video"
                          : "Video Scheduled"
                        : lang === "vi"
                          ? "Lên lịch Reels / TikTok"
                          : "Schedule Reels / TikTok"}
                    </span>
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-xs text-slate-500">
                        <th className="py-3 px-5 font-medium">Mốc thời gian</th>
                        <th className="py-3 px-4 font-medium">Khung hình / Góc quay</th>
                        <th className="py-3 px-4 font-medium">Lời thoại tự nhiên</th>
                        <th className="py-3 px-5 font-medium">Chữ trên màn hình</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {result.shortVideoScript.scenes.map((scene, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="py-3.5 px-5 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                            {scene.timecode}
                          </td>
                          <td className="py-3.5 px-4 text-slate-700">{scene.visual}</td>
                          <td className="py-3.5 px-4 text-slate-900 font-medium">{scene.voiceover}</td>
                          <td className="py-3.5 px-5 text-xs text-blue-700">{scene.onScreenText}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="p-8 text-center text-sm text-slate-500">
                {lang === "vi"
                  ? "Bấm 'Phân tích & Tạo trọn bộ nội dung' phía trên để nhận kịch bản phân cảnh chi tiết, hoặc thử thu âm giọng đọc AI ngay ở khung trên."
                  : "Generate a campaign above for a scene-by-scene storyboard, or test AI voiceover directly above."}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Everyday Image Series Generator */}
      {activeTab === "series" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {lang === "vi"
                  ? "Series 4 hình ảnh đời thường sẵn sàng đăng Carousel / Album"
                  : "4-Slide Everyday Lifestyle Image Series"}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === "vi"
                  ? "Tự động ghép ảnh đời thường sắc nét cùng chữ kể chuyện theo đúng tính cách nhân vật — tải về PNG 1080×1080 chỉ với 1 chạm."
                  : "Automatically composes authentic editorial photography with persona captions — export crisp 1080x1080 PNG slides in one click."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start">
              <button
                type="button"
                disabled={renderingVideo}
                onClick={() => void handleRenderShortVideoWebm()}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0"
              >
                {renderingVideo ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Film className="w-4 h-4" />
                )}
                <span>
                  {renderingVideo
                    ? `${lang === "vi" ? "Đang dựng Video 9:16" : "Rendering 9:16"} (${videoRenderProgress}%)`
                    : lang === "vi"
                      ? "Xuất Video Reels/TikTok 9:16 (.WEBM)"
                      : "Render 9:16 Short Video (.WEBM)"}
                </span>
              </button>
              <button
                type="button"
                disabled={Boolean(scheduledKeys["series-all"])}
                onClick={() =>
                  handleAddToSchedule(
                    "series-all",
                    `Series ảnh: ${seriesToRender[0]?.headline || topic}`,
                    seriesToRender
                      .map((s) => `Slide ${s.slideNumber}: ${s.headline} — ${s.caption}`)
                      .join("\n"),
                    "image_series",
                    "instagram",
                    "19:30",
                  )
                }
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-emerald-600 rounded-lg whitespace-nowrap shrink-0"
              >
                <CalendarPlus className="w-4 h-4" />
                <span>
                  {scheduledKeys["series-all"]
                    ? lang === "vi"
                      ? "Đã đưa series vào lịch"
                      : "Series Scheduled"
                    : lang === "vi"
                      ? "Đưa cả series vào lịch đăng"
                      : "Schedule Full Series"}
                </span>
              </button>
            </div>
          </div>

          {videoRenderError && (
            <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {videoRenderError}
            </div>
          )}

          {renderedVideoUrl && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-center gap-4">
              <video
                src={renderedVideoUrl}
                controls
                playsInline
                className="w-40 aspect-[9/16] rounded-lg bg-slate-900 object-cover shrink-0"
              />
              <div className="space-y-2 text-xs">
                <div className="text-sm font-semibold text-slate-900">
                  {lang === "vi"
                    ? "Đã dựng xong Video Dọc 9:16 (720×1280) sẵn sàng đăng Reels / TikTok / Shorts!"
                    : "Your 9:16 Vertical Short Video (720x1280) is ready!"}
                </div>
                <p className="text-slate-600 leading-relaxed">
                  {lang === "vi"
                    ? "Dựng trực tiếp trên trình duyệt (0đ · không watermark), có hiệu ứng chuyển động mượt và thanh tiến độ. Bạn có thể tải về ghép thêm nhạc trending trên TikTok/CapCut."
                    : "Rendered 100% locally in your browser with Ken Burns motion and crisp persona typography."}
                </p>
                <a
                  href={renderedVideoUrl}
                  download="socialflow-reels-9x16.webm"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{lang === "vi" ? "Tải Video 9:16 (.WEBM)" : "Download 9:16 Video (.WEBM)"}</span>
                </a>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {seriesToRender.slice(0, 4).map((slide, idx) => {
              const photo = VISUAL_POOL[idx % VISUAL_POOL.length];
              return (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-slate-900 overflow-hidden">
                    <img
                      src={photo.src}
                      alt={slide.headline}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />
                    <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                      <div className="text-[11px] font-mono tabular-nums text-slate-200">
                        0{slide.slideNumber || idx + 1} / 04 · {persona.name}
                      </div>
                      <div className="mt-1 text-sm font-semibold leading-snug line-clamp-2">
                        {slide.headline}
                      </div>
                    </div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <p className="text-xs text-slate-700 leading-relaxed">{slide.caption}</p>
                      <div className="text-[11px] text-slate-500">{slide.sceneMood}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadEverydaySlidePng(slide, photo.src)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t.downloadSlideBtn}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 5: Brand Visual Card & Scannable QR Exporter (.PNG) */}
      {activeTab === "brand-card" && <BrandCardDesignerTab lang={lang} persona={persona} />}

      {/* Tab 6: Livestream Run-of-Show & Auto-Scrolling Teleprompter */}
      {activeTab === "teleprompter" && (
        <LivestreamTeleprompterTab lang={lang} persona={persona} />
      )}

      {/* Tab 7: 6-Mode Browser Video AI Studio ("Từ ảnh, video của tôi") */}
      {activeTab === "video-studio" && (
        <VideoAiStudioTab
          lang={lang}
          accountKey={accountKey}
          defaultPlanTier={defaultPlanTier}
          onRequestUpgrade={onRequestUpgrade}
          onScheduleVideoDraft={(title, caption) => {
            handleAddToSchedule(
              `vid-studio-${Date.now()}`,
              title,
              caption,
              "short_video",
              "TikTok",
              "Hôm nay · 19:30",
            );
          }}
        />
      )}

      {/* Tab 8: Voice AI Punctuation Studio, 27-Variant Script Mixer & Series Drama */}
      {activeTab === "voice-remix" && (
        <VoiceAndScriptRemixTab
          lang={lang}
          accountKey={accountKey}
          defaultPlanTier={defaultPlanTier}
          onRequestUpgrade={onRequestUpgrade}
          onScheduleVariant={(title, body) => {
            handleAddToSchedule(
              `voice-var-${Date.now()}`,
              title,
              body,
              "short_video",
              "TikTok",
              "Ngày mai · 11:30",
            );
          }}
        />
      )}

      {/* Tab 9: Policy Guard — Full-Text TikTok & Facebook Violation Scanner */}
      {activeTab === "policy-guard" && <PolicyGuardTab lang={lang} />}

      {/* Tab 10: Industry Viral Hook & Script Library (1-click inject into Video AI) */}
      {activeTab === "hook-library" && (
        <ViralHookLibraryTab
          lang={lang}
          onUseHookInVideoStudio={(hook) => {
            setActiveTab("video-studio");
            window.setTimeout(() => {
              window.dispatchEvent(new CustomEvent(VIDEO_STUDIO_INJECT_EVENT, { detail: hook }));
            }, 60);
          }}
        />
      )}

      {/* Tab 11: Batch Watermark & E-commerce Frame Studio */}
      {activeTab === "batch-watermark" && <BatchWatermarkStudioTab lang={lang} />}

      {/* Tab 12: Multi-Slide Carousel Post Designer (Item 4) */}
      {activeTab === "carousel-studio" && <CarouselStudioTab lang={lang} />}

      {/* Tab 13: Competitor Swipe File & Ad Library (Item 7) */}
      {activeTab === "competitor-swipe" && (
        <CompetitorSwipeTab
          lang={lang}
          onCloneToVideoStudio={(hook) => {
            setActiveTab("video-studio");
            window.setTimeout(() => {
              window.dispatchEvent(new CustomEvent(VIDEO_STUDIO_INJECT_EVENT, { detail: hook }));
            }, 60);
          }}
        />
      )}

      {/* Tab 14: 1-Tap Multi-Platform Image Cropper (6 exact formats) */}
      {activeTab === "multi-crop" && <MultiPlatformCropTab lang={lang} />}

      {/* Tab 15: Menu & Price-List Poster Builder with Offline VietQR */}
      {activeTab === "menu-pricelist" && <MenuPriceListBuilderTab lang={lang} />}

      {/* Tab 16: Before/After Split & 5-Star Feedback Privacy Studio */}
      {activeTab === "before-after" && <BeforeAfterFeedbackStudioTab lang={lang} />}

      {/* Tab 17: Electronic Warranty Card & Batch Thermal QR Labels */}
      {activeTab === "warranty-labels" && <WarrantyThermalLabelTab lang={lang} />}

      {/* Tab 18: Interactive Fullscreen Wholesale Lookbook & Pitch Deck */}
      {activeTab === "lookbook-pitch" && <WholesaleLookbookTab lang={lang} />}

      {/* Tab 19: E-Gift Card & VIP Membership Pass Designer */}
      {activeTab === "gift-vip-card" && <GiftCardVipPassTab lang={lang} />}

      {/* Tab 20: Campaign Avatar Frame & Event Invitation QR Studio */}
      {activeTab === "event-frame" && <EventInviteAvatarFrameTab lang={lang} />}

      {/* Tab 21: AI Content Engine (1 Source -> 6 Synchronized Multi-Channel Assets) */}
      {activeTab === "content-engine" && (
        <AiContentEngineTab
          lang={lang}
          persona={persona}
          fanpages={fanpages}
          onSchedulePost={onSchedulePost}
        />
      )}

      {/* Tab 22: Centralized Media Asset Library & Smart Compressor */}
      {activeTab === "media-library" && <MediaAssetLibraryTab lang={lang} />}
      </Suspense>
    </div>
  );
}
