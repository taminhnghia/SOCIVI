import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  Check,
  Clock,
  Coins,
  Download,
  Eye,
  FileText,
  Film,
  FolderOpen,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  Loader2,
  Mic,
  MicOff,
  Music,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Scissors,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import imgPhotos from "../assets/images/video_mode_photos_1796882456839.jpg";
import imgUpload from "../assets/images/video_mode_upload_1796882456428.jpg";
import imgAnimate from "../assets/images/video_mode_animate_1796882457210.jpg";
import imgClipper from "../assets/images/video_mode_clipper_1796882456392.jpg";
import imgDubbing from "../assets/images/video_mode_dubbing_1796882459463.jpg";
import imgRemix from "../assets/images/video_mode_remix_1796882460771.jpg";
import { STUDIO_ASSETS } from "../data/seedData";
import type { Language } from "../types/app";
import { loadWhiteLabelBrandConfig } from "../utils/brandConfig";
import {
  mapVoiceProfileToStudioVoice,
  stopSmartTts,
  synthesizeAndPlaySmartTts,
} from "../utils/smartTtsClient";
import type { TtsLanguageMode } from "../utils/ttsLanguageDetect";
import {
  buildSyncedSrtText,
  formatDurationMmSs,
  probeVideoDurationSec,
  renderAnimatePhotoClip,
  renderMergedClipsVideo,
  renderPhotosSlideshowVideo,
  renderUploadedVideoSegment,
  renderVideoPreviewFrame,
  renderVideoThumbnailDataUrl,
  VIDEO_COLOR_FILTERS,
  type AnimateMotionPreset,
  type SubtitlePosition,
  type SubtitleSize,
  type VideoAspectRatio,
  type VideoColorFilter,
  type VideoGraphicTemplate,
  type VideoTransitionStyle,
} from "../utils/browserVideoEngine";
import { renderVietQrDataUrl } from "../utils/vietQrGenerator";
import {
  consumeCreditAction,
  CREDIT_COSTS,
  CREDITS_UPDATED_EVENT,
  getCountdownToGmt7Midnight,
  getOrCreateCreditWallet,
  PLAN_QUOTA_SPECS,
  type AccountCreditWallet,
  type CreditPlanTier,
} from "../utils/creditsRateLimit";
import {
  BUILTIN_BGM_TRACKS,
  compressImageFileToDataUrl,
  loadMediaVault,
  MEDIA_VAULT_UPDATED_EVENT,
  previewBuiltinBgmTrack,
  saveMediaVault,
  scanSocialPolicyCompliance,
  type BgmMoodPreset,
  type VaultMediaItem,
} from "../utils/mediaVaultAndPolicy";
import {
  generateStructuredVideoScript,
  QUICK_VIDEO_IDEAS,
  submitItemToApprovalQueue,
  VIDEO_STUDIO_INJECT_EVENT,
  type ScriptContextTone,
  type ViralHookItem,
} from "../utils/growthUtilitiesPack2";
import { optimizeVietnamesePunctuation } from "../utils/voiceScriptEngine";

export type VideoCreationMode =
  | "photos"
  | "upload-video"
  | "ai-animate"
  | "long-clipper"
  | "vn-dubbing"
  | "batch-remix";

interface VideoAiStudioTabProps {
  lang: Language;
  accountKey?: string | null;
  defaultPlanTier?: CreditPlanTier;
  onRequestUpgrade?: () => void;
  onScheduleVideoDraft?: (title: string, caption: string) => void;
}

interface ModeCardMeta {
  id: VideoCreationMode;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  image: string;
  creditAction: "video_standard" | "video_image_ai";
}

const VIDEO_MODES: ModeCardMeta[] = [
  {
    id: "photos",
    titleVi: "Tạo video với ảnh tải lên",
    titleEn: "Video from Photos",
    descVi: "Ghép ảnh thành video có nhạc, có lời",
    descEn: "Turn photos into a narrated video with music",
    image: imgPhotos,
    creditAction: "video_standard",
  },
  {
    id: "upload-video",
    titleVi: "Tạo video với video tải lên",
    titleEn: "Video + Voice & Subtitles",
    descVi: "Thêm giọng đọc và phụ đề cho video",
    descEn: "Burn Vietnamese captions, cards & voiceover",
    image: imgUpload,
    creditAction: "video_standard",
  },
  {
    id: "ai-animate",
    titleVi: "Clip AI từ ảnh",
    titleEn: "AI Motion from Image",
    descVi: "Làm ảnh đứng yên chuyển động như thật",
    descEn: "Animate still photos with parallax & shimmer",
    image: imgAnimate,
    creditAction: "video_image_ai",
  },
  {
    id: "long-clipper",
    titleVi: "Cắt clip từ video dài",
    titleEn: "Split Long Video",
    descVi: "Cắt một video dài thành nhiều clip ngắn",
    descEn: "Extract vertical 9:16 highlight clips fast",
    image: imgClipper,
    creditAction: "video_standard",
  },
  {
    id: "vn-dubbing",
    titleVi: "Việt hoá video",
    titleEn: "Vietnamese Dubbing",
    descVi: "Biến video nước ngoài nói tiếng Việt",
    descEn: "Mask foreign captions & localize in Vietnamese",
    image: imgDubbing,
    creditAction: "video_standard",
  },
  {
    id: "batch-remix",
    titleVi: "Trộn clip hàng loạt",
    titleEn: "Batch Clip Mixer",
    descVi: "Ghép clip có sẵn thành nhiều video mới",
    descEn: "Mix Hook × Product × CTA into variants",
    image: imgRemix,
    creditAction: "video_standard",
  },
];

const DURATION_PRESETS = [
  { sec: 15, label: "15s" },
  { sec: 30, label: "30s" },
  { sec: 60, label: "1 phút" },
  { sec: 120, label: "2 phút" },
  { sec: 180, label: "3 phút" },
  { sec: 300, label: "5 phút" },
];

const GRAPHIC_TEMPLATES: Array<{ id: VideoGraphicTemplate; labelVi: string; labelEn: string }> = [
  { id: "product-card", labelVi: "Thẻ sản phẩm & Giá", labelEn: "Product Price Card" },
  { id: "neon-close", labelVi: "Chốt đơn Neon", labelEn: "Neon Close Deal" },
  { id: "pop-magazine", labelVi: "Tạp chí Pop / Hook giật", labelEn: "Pop Magazine Hook" },
  { id: "tet-festive", labelVi: "Mẫu Lễ Tết Đỏ Vàng", labelEn: "Festive Tet Frame" },
  { id: "clean", labelVi: "Tối giản sạch chữ", labelEn: "Clean Minimal" },
];

const MOTION_PRESETS: Array<{ id: AnimateMotionPreset; labelVi: string }> = [
  { id: "zoom-in", labelVi: "Zoom chậm vào chủ thể" },
  { id: "zoom-out", labelVi: "Kéo lùi toàn cảnh điện ảnh" },
  { id: "pan-left", labelVi: "Lia máy ngang mượt" },
  { id: "parallax-breath", labelVi: "Nhịp thở 3D Parallax" },
  { id: "golden-shimmer", labelVi: "Chuyển động + Hạt sáng ấm" },
];

interface RenderedClipOutput {
  id: string;
  label: string;
  url: string;
  mode: VideoCreationMode;
  durationSec: number;
  createdAt: string;
  watermarked: boolean;
}

interface ClipSegment {
  id: string;
  title: string;
  startSec: number;
  endSec: number;
  subtitle: string;
}

export function VideoAiStudioTab({
  lang,
  accountKey,
  defaultPlanTier = "pro",
  onRequestUpgrade,
  onScheduleVideoDraft,
}: VideoAiStudioTabProps) {
  const brand = loadWhiteLabelBrandConfig();
  const editorRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [selectedMode, setSelectedMode] = useState<VideoCreationMode>("photos");
  const [wallet, setWallet] = useState<AccountCreditWallet>(() =>
    getOrCreateCreditWallet(accountKey, defaultPlanTier),
  );
  const [countdown, setCountdown] = useState<string>(() => getCountdownToGmt7Midnight());

  // Arbitrary / Custom Duration Controls (Zero artificial 12s/20s caps!)
  const [targetDurationSec, setTargetDurationSec] = useState<number>(15);
  const [useFullSourceLength, setUseFullSourceLength] = useState<boolean>(true);
  const [probedSingleDur, setProbedSingleDur] = useState<number | null>(null);
  const [probedLongDur, setProbedLongDur] = useState<number | null>(null);

  // Shared video settings & live preview styling
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>("9:16");
  const [template, setTemplate] = useState<VideoGraphicTemplate>("product-card");
  const [subtitlePosition, setSubtitlePosition] = useState<SubtitlePosition>("bottom");
  const [subtitleSize, setSubtitleSize] = useState<SubtitleSize>("md");
  const [hookHeadline, setHookHeadline] = useState(
    "Bí quyết giữ khách quay lại mỗi tuần không tốn đồng quảng cáo",
  );
  const [priceTag, setPriceTag] = useState("CHỈ TỪ 149.000đ");
  const [ctaFooter, setCtaFooter] = useState("Quét QR hoặc bấm link Bio để đặt ngay");
  const [subtitleScript, setSubtitleScript] = useState(
    "Đừng lướt qua nha, xem hết video để thấy sự khác biệt.\nSản phẩm mới ra lò hôm nay, giữ trọn chất lượng nguyên bản.\nĐặt ngay hôm nay để nhận ưu đãi Freeship toàn quốc!",
  );
  const [includeBgm, setIncludeBgm] = useState(true);
  const [bgmMood, setBgmMood] = useState<BgmMoodPreset>("lofi-chill");
  const [customBgmUrl, setCustomBgmUrl] = useState<string | null>(null);
  const [customBgmName, setCustomBgmName] = useState<string>("");
  const [keepOriginalAudio, setKeepOriginalAudio] = useState(true);
  const [voiceAudioUrl, setVoiceAudioUrl] = useState<string | null>(null);
  const [voiceAudioName, setVoiceAudioName] = useState<string>("");
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(false);
  const [modesCollapsed, setModesCollapsed] = useState<boolean>(false);
  const [vaultOpen, setVaultOpen] = useState<boolean>(false);
  const [vaultItems, setVaultItems] = useState<VaultMediaItem[]>(() => loadMediaVault());
  const [previewingBgmId, setPreviewingBgmId] = useState<BgmMoodPreset | null>(null);
  const bgmPreviewStopRef = useRef<(() => void) | null>(null);
  const [thumbnailDataUrl, setThumbnailDataUrl] = useState<string | null>(null);
  const [generatingThumb, setGeneratingThumb] = useState<boolean>(false);

  // 3-Step Guided Wizard + AI Script Modal + Voice/Style UX (inspired by reference flow)
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [audioMode, setAudioMode] = useState<"ai-voice" | "text-music" | "music-only">("ai-voice");
  const [aiVoicePersona, setAiVoicePersona] = useState<string>("(Nam) Phân tích");
  const [aiVoiceSpeed, setAiVoiceSpeed] = useState<string>("1.0x");
  const [subtitleVisualStyle, setSubtitleVisualStyle] = useState<"Karaoke" | "Mặc định" | "Viền đậm">("Karaoke");
  const [scriptModalOpen, setScriptModalOpen] = useState<boolean>(false);
  const [modalTopic, setModalTopic] = useState<string>("");
  const [modalWords, setModalWords] = useState<number>(300);
  const [modalContext, setModalContext] = useState<ScriptContextTone>("ban-hang");
  const [modalLang, setModalLang] = useState<"vi" | "en">("vi");
  const [modalDurationSec, setModalDurationSec] = useState<number>(30);
  const [submittedApprovalNotice, setSubmittedApprovalNotice] = useState<string | null>(null);

  // 100% Internal Pro Video Features (Items 1, 2, 3 — Zero Paid API)
  const [colorFilter, setColorFilter] = useState<VideoColorFilter>("none");
  const [transitionStyle, setTransitionStyle] = useState<VideoTransitionStyle>("crossfade");
  const [autoDuckBgm, setAutoDuckBgm] = useState<boolean>(true);
  const [overlayLogoUrl, setOverlayLogoUrl] = useState<string | null>(
    () => (brand.enabled && brand.logoUrl ? brand.logoUrl : null),
  );
  const [includeQrOverlay, setIncludeQrOverlay] = useState<boolean>(false);
  const [qrOverlayDataUrl, setQrOverlayDataUrl] = useState<string | null>(null);
  const [includeBrandOutro, setIncludeBrandOutro] = useState<boolean>(true);

  // In-browser Mic Studio & Studio AI TTS Auto-Language Voiceover
  const [isRecordingMic, setIsRecordingMic] = useState<boolean>(false);
  const [micElapsedSec, setMicElapsedSec] = useState<number>(0);
  const [isSpeakingPreview, setIsSpeakingPreview] = useState<boolean>(false);
  const [isSynthesizingVoice, setIsSynthesizingVoice] = useState<boolean>(false);
  const [voiceTtsLangMode, setVoiceTtsLangMode] = useState<TtsLanguageMode>("auto");
  const [voicePreviewNotice, setVoicePreviewNotice] = useState<string | null>(null);
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micTimerRef = useRef<number | null>(null);

  // Mode 1: Photos slideshow
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>([
    STUDIO_ASSETS.saigonCoffee,
    STUDIO_ASSETS.hanoiAlley,
    STUDIO_ASSETS.creatorDesk,
  ]);
  const [secondsPerSlide, setSecondsPerSlide] = useState<number>(4);

  // Mode 2 & 5: Uploaded single video + Vietnamese dubbing
  const [sourceVideoUrl, setSourceVideoUrl] = useState<string | null>(null);
  const [sourceVideoName, setSourceVideoName] = useState<string>("");
  const [hideForeignSub, setHideForeignSub] = useState<boolean>(true);

  // Mode 3: AI Animate single photo
  const [animatePhotoUrl, setAnimatePhotoUrl] = useState<string>(STUDIO_ASSETS.saigonCoffee);
  const [motionPreset, setMotionPreset] = useState<AnimateMotionPreset>("golden-shimmer");

  // Mode 4: Long video clipper segments
  const [longVideoUrl, setLongVideoUrl] = useState<string | null>(null);
  const [longVideoName, setLongVideoName] = useState<string>("");
  const [segments, setSegments] = useState<ClipSegment[]>([
    {
      id: "seg-1",
      title: "Clip 1 · Điểm nhấn mở đầu",
      startSec: 0,
      endSec: 15,
      subtitle: "Đoạn mở đầu đắt giá nhất từ buổi chia sẻ hôm nay!",
    },
    {
      id: "seg-2",
      title: "Clip 2 · Mẹo chốt đơn thực chiến",
      startSec: 15,
      endSec: 30,
      subtitle: "Áp dụng ngay công thức này để nhân đôi đơn hàng mỗi ngày.",
    },
  ]);

  // Mode 6: Batch clip remix buckets
  const [hookClips, setHookClips] = useState<Array<{ name: string; url: string }>>([]);
  const [productClips, setProductClips] = useState<Array<{ name: string; url: string }>>([]);
  const [ctaClips, setCtaClips] = useState<Array<{ name: string; url: string }>>([]);
  const [remixClipMaxSec, setRemixClipMaxSec] = useState<number>(0); // 0 = full length

  // Render state
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [renderClockLabel, setRenderClockLabel] = useState("00:00 / 00:15");
  const [statusError, setStatusError] = useState<string | null>(null);
  const [quotaBlocked, setQuotaBlocked] = useState<boolean>(false);
  const [outputs, setOutputs] = useState<RenderedClipOutput[]>([]);
  const [scheduledOutId, setScheduledOutId] = useState<string | null>(null);

  useEffect(() => {
    const syncWallet = () => setWallet(getOrCreateCreditWallet(accountKey, defaultPlanTier));
    const syncVault = () => setVaultItems(loadMediaVault());
    const handleInjectHook = (ev: Event) => {
      const custom = ev as CustomEvent<ViralHookItem>;
      const hook = custom.detail;
      if (!hook) return;
      setHookHeadline(hook.hookHeadline);
      setPriceTag(hook.priceBadge);
      setSubtitleScript(hook.scriptLines.join("\n"));
      setCtaFooter(hook.ctaFooter);
      setTargetDurationSec(Math.max(10, hook.estDurationSec));
      setUseFullSourceLength(false);
      setWizardStep(1);
    };
    syncWallet();
    window.addEventListener(CREDITS_UPDATED_EVENT, syncWallet);
    window.addEventListener(MEDIA_VAULT_UPDATED_EVENT, syncVault);
    window.addEventListener(VIDEO_STUDIO_INJECT_EVENT, handleInjectHook);
    const timer = window.setInterval(() => setCountdown(getCountdownToGmt7Midnight()), 1000);
    return () => {
      window.removeEventListener(CREDITS_UPDATED_EVENT, syncWallet);
      window.removeEventListener(MEDIA_VAULT_UPDATED_EVENT, syncVault);
      window.removeEventListener(VIDEO_STUDIO_INJECT_EVENT, handleInjectHook);
      window.clearInterval(timer);
      abortRef.current?.abort();
      bgmPreviewStopRef.current?.();
      if (micTimerRef.current) window.clearInterval(micTimerRef.current);
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      stopSmartTts();
    };
  }, [accountKey, defaultPlanTier]);

  useEffect(() => {
    if (!includeQrOverlay) {
      setQrOverlayDataUrl(null);
      return;
    }
    let cancelled = false;
    void renderVietQrDataUrl({
      amountVnd: 0,
      description: `DAT HANG ${brand.enabled ? brand.brandName : "SOCIALFLOW"}`,
      width: 220,
    }).then((res) => {
      if (!cancelled) setQrOverlayDataUrl(res.dataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [includeQrOverlay, brand.enabled, brand.brandName]);

  const handleToggleMicRecording = async () => {
    if (isRecordingMic) {
      micRecorderRef.current?.stop();
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      if (micTimerRef.current) {
        window.clearInterval(micTimerRef.current);
        micTimerRef.current = null;
      }
      setIsRecordingMic(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatusError("Trình duyệt không hỗ trợ ghi âm micro trực tiếp.");
      return;
    }
    try {
      setStatusError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream);
      micRecorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        const url = URL.createObjectURL(blob);
        setVoiceAudioUrl(url);
        setVoiceAudioName(`Thu âm Mic (${formatDurationMmSs(micElapsedSec || 1)})`);
        setAudioMode("ai-voice");
      };
      setMicElapsedSec(0);
      recorder.start(250);
      setIsRecordingMic(true);
      micTimerRef.current = window.setInterval(() => {
        setMicElapsedSec((s) => s + 1);
      }, 1000);
    } catch {
      setStatusError("Không thể mở Micro. Vui lòng cấp quyền Micro trên trình duyệt.");
    }
  };

  const handlePreviewBrowserVoice = async () => {
    if (isSpeakingPreview) {
      stopSmartTts();
      setIsSpeakingPreview(false);
      return;
    }
    const text = (subtitleScript || hookHeadline).trim();
    if (!text) return;

    setStatusError(null);
    setVoicePreviewNotice(null);
    setIsSynthesizingVoice(true);
    const speedNum = parseFloat(aiVoiceSpeed.replace("x", "")) || 1.0;
    const studioVoice = mapVoiceProfileToStudioVoice(aiVoicePersona);

    try {
      const res = await synthesizeAndPlaySmartTts({
        scriptText: text.slice(0, 1800),
        voiceName: studioVoice,
        style: `${aiVoicePersona} — clear engaging short-video narration`,
        ttsLanguage: voiceTtsLangMode,
        playbackRate: Math.min(1.4, Math.max(0.75, speedNum)),
        uiLang: lang,
        autoPlay: true,
        onStart: () => setIsSpeakingPreview(true),
        onEnd: () => setIsSpeakingPreview(false),
        onError: (msg) => {
          setStatusError(msg);
          setIsSpeakingPreview(false);
        },
      });
      if (res.audioDataUrl) {
        setVoiceAudioUrl(res.audioDataUrl);
        setVoiceAudioName(`Voice AI (${studioVoice}.${res.fileExtension || "mp3"})`);
        setAudioMode("ai-voice");
      }
      if (res.notice) {
        setVoicePreviewNotice(res.notice);
      }
    } finally {
      setIsSynthesizingVoice(false);
    }
  };

  const handleMovePhoto = (idx: number, delta: -1 | 1) => {
    setUploadedPhotos((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleResetStudio = () => {
    setWizardStep(1);
    setAudioMode("ai-voice");
    setTargetDurationSec(30);
    setHookHeadline("");
    setPriceTag("");
    setSubtitleScript("");
    setCtaFooter("Bấm Link Bio để đặt hàng ngay");
    setThumbnailDataUrl(null);
    setStatusError(null);
    setSubmittedApprovalNotice(null);
  };

  const handleGenerateAiScriptFromModal = (e: React.FormEvent) => {
    e.preventDefault();
    const res = generateStructuredVideoScript({
      topic: modalTopic || hookHeadline || "Sản phẩm bán chạy hôm nay",
      wordCount: modalWords,
      context: modalContext,
      language: modalLang,
      durationSec: modalDurationSec,
    });
    setHookHeadline(res.hookHeadline);
    setSubtitleScript(res.subtitleLines.join("\n"));
    setCtaFooter(res.ctaFooter);
    setTargetDurationSec(modalDurationSec);
    setUseFullSourceLength(false);
    setScriptModalOpen(false);
  };

  const handleSubmitToTeamApproval = () => {
    submitItemToApprovalQueue({
      title: `${activeModeMeta.titleVi} · ${hookHeadline.slice(0, 56) || "Bản nháp Video"}`,
      content: `${hookHeadline}\n\n${subtitleScript}\n\n${ctaFooter}`,
      platform: aspectRatio === "16:9" ? "youtube" : "tiktok",
      contentType: "short_video",
      submittedBy: accountKey ? accountKey.split("@")[0] : "Creator Studio",
      durationLabel: formatDurationMmSs(effectiveDurationSec),
      policyScore: policyReport.score,
    });
    setSubmittedApprovalNotice(
      "Đã gửi bản nháp video sang Hàng đợi Phê duyệt Đội nhóm (Lịch đăng & Fanpage → Duyệt đội nhóm).",
    );
    window.setTimeout(() => setSubmittedApprovalNotice(null), 4500);
  };

  // Live TikTok / Facebook Policy Guard check across headline, price, subtitles & CTA
  const policyReport = useMemo(
    () => scanSocialPolicyCompliance([hookHeadline, priceTag, subtitleScript, ctaFooter].join("\n")),
    [hookHeadline, priceTag, subtitleScript, ctaFooter],
  );

  const handleAutoFixPolicy = () => {
    setHookHeadline(scanSocialPolicyCompliance(hookHeadline).autoFixedText);
    setPriceTag(scanSocialPolicyCompliance(priceTag).autoFixedText);
    setSubtitleScript(scanSocialPolicyCompliance(subtitleScript).autoFixedText);
    setCtaFooter(scanSocialPolicyCompliance(ctaFooter).autoFixedText);
  };

  const handleUploadToVault = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const nextItems: VaultMediaItem[] = [];
    for (const f of files.slice(0, 6)) {
      if (f.type.startsWith("audio/")) {
        const url = URL.createObjectURL(f);
        setCustomBgmUrl(url);
        setCustomBgmName(f.name);
        setIncludeBgm(true);
      } else if (f.type.startsWith("image/")) {
        const dataUrl = await compressImageFileToDataUrl(f, 960);
        nextItems.push({
          id: `vault-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: f.name.replace(/\.[^.]+$/, "").slice(0, 28),
          kind: "photo",
          dataUrl,
          mimeType: f.type,
          tag: "Kho Shop",
          createdAt: new Date().toISOString().slice(0, 10),
        });
      }
    }
    if (nextItems.length > 0) {
      const updated = [...nextItems, ...vaultItems].slice(0, 24);
      setVaultItems(updated);
      saveMediaVault(updated);
    }
    e.target.value = "";
  };

  const handleApplyVaultPhoto = (item: VaultMediaItem) => {
    if (selectedMode === "ai-animate") {
      setAnimatePhotoUrl(item.dataUrl);
    } else {
      setSelectedMode("photos");
      setUploadedPhotos((prev) =>
        prev.includes(item.dataUrl) ? prev : [...prev, item.dataUrl].slice(0, 20),
      );
    }
  };

  const handleDeleteVaultItem = (id: string) => {
    const updated = vaultItems.filter((it) => it.id !== id);
    setVaultItems(updated);
    saveMediaVault(updated);
  };

  const handlePreviewBgm = (mood: BgmMoodPreset) => {
    bgmPreviewStopRef.current?.();
    if (previewingBgmId === mood) {
      setPreviewingBgmId(null);
      return;
    }
    setBgmMood(mood);
    setCustomBgmUrl(null);
    setCustomBgmName("");
    setIncludeBgm(true);
    setPreviewingBgmId(mood);
    const stop = previewBuiltinBgmTrack(mood);
    bgmPreviewStopRef.current = stop;
    window.setTimeout(() => {
      setPreviewingBgmId((cur) => (cur === mood ? null : cur));
    }, 3300);
  };

  const handleGenerateAutoThumbnail = async (explicitVideoUrl?: string | null) => {
    setGeneratingThumb(true);
    try {
      const fallbackImg =
        selectedMode === "ai-animate"
          ? animatePhotoUrl
          : selectedMode === "photos"
            ? uploadedPhotos[0] || STUDIO_ASSETS.saigonCoffee
            : activeModeMeta.image;
      const vidSrc =
        explicitVideoUrl ||
        (selectedMode === "upload-video" || selectedMode === "vn-dubbing"
          ? sourceVideoUrl
          : selectedMode === "long-clipper"
            ? longVideoUrl
            : outputs[0]?.url || null);
      const url = await renderVideoThumbnailDataUrl({
        sourceImageUrl: fallbackImg,
        sourceVideoUrl: vidSrc,
        aspectRatio,
        headline: hookHeadline || activeModeMeta.titleVi,
        badgeText: priceTag,
        ctaText: ctaFooter,
        brandName: brand.enabled ? brand.brandName : "SocialFlow",
      });
      setThumbnailDataUrl(url);
    } finally {
      setGeneratingThumb(false);
    }
  };

  const spec = PLAN_QUOTA_SPECS[wallet.tier];
  const activeModeMeta = useMemo(
    () => VIDEO_MODES.find((m) => m.id === selectedMode) || VIDEO_MODES[0],
    [selectedMode],
  );
  const activeCost = CREDIT_COSTS[activeModeMeta.creditAction].credits;

  const parsedSubLines = useMemo(
    () =>
      subtitleScript
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean),
    [subtitleScript],
  );

  // Effective duration shown in preview & export
  const effectiveDurationSec = useMemo(() => {
    if (selectedMode === "upload-video" || selectedMode === "vn-dubbing") {
      if (useFullSourceLength && probedSingleDur) return Math.round(probedSingleDur);
      return Math.max(3, targetDurationSec);
    }
    if (selectedMode === "long-clipper") {
      return segments.reduce((sum, s) => sum + Math.max(2, s.endSec - s.startSec), 0);
    }
    return Math.max(3, targetDurationSec);
  }, [selectedMode, useFullSourceLength, probedSingleDur, targetDurationSec, segments]);

  // Instant Live Canvas Preview (0ms feedback before rendering)
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const previewImg =
      selectedMode === "ai-animate"
        ? animatePhotoUrl
        : selectedMode === "photos"
          ? uploadedPhotos[0] || STUDIO_ASSETS.saigonCoffee
          : activeModeMeta.image;
    void renderVideoPreviewFrame(
      canvas,
      previewImg,
      {
        aspectRatio,
        template,
        colorFilter,
        transitionStyle,
        hookHeadline,
        priceTag,
        ctaFooter,
        subtitleLines: parsedSubLines,
        subtitlePosition,
        subtitleSize,
        brandName: brand.enabled ? brand.brandName : "SocialFlow",
        overlayLogoUrl,
        overlayQrDataUrl: includeQrOverlay ? qrOverlayDataUrl : null,
        overlayQrLabel: "Quét chốt đơn",
        includeBrandOutro,
        outroTitle: brand.enabled ? brand.brandName : "SocialFlow",
        outroSubtitle: ctaFooter,
        applyWatermark: spec.watermark,
        hideBottomForeignSub: selectedMode === "vn-dubbing" && hideForeignSub,
      },
      effectiveDurationSec,
    );
  }, [
    selectedMode,
    animatePhotoUrl,
    uploadedPhotos,
    activeModeMeta.image,
    aspectRatio,
    template,
    colorFilter,
    transitionStyle,
    hookHeadline,
    priceTag,
    ctaFooter,
    parsedSubLines,
    subtitlePosition,
    subtitleSize,
    brand.enabled,
    brand.brandName,
    overlayLogoUrl,
    includeQrOverlay,
    qrOverlayDataUrl,
    includeBrandOutro,
    spec.watermark,
    hideForeignSub,
    effectiveDurationSec,
  ]);

  const batchCombinations = useMemo(() => {
    const combos: Array<{ label: string; urls: string[] }> = [];
    if (hookClips.length && productClips.length) {
      const cIter = ctaClips.length ? ctaClips : [null];
      let idx = 0;
      for (const h of hookClips) {
        for (const p of productClips) {
          for (const c of cIter) {
            idx += 1;
            combos.push({
              label: `Biến thể #${idx} (${h.name.slice(0, 10)} + ${p.name.slice(0, 10)}${c ? ` + ${c.name.slice(0, 8)}` : ""})`,
              urls: [h.url, p.url, ...(c ? [c.url] : [])],
            });
          }
        }
      }
    }
    return combos;
  }, [hookClips, productClips, ctaClips]);

  const durationMinutes = Math.floor(targetDurationSec / 60);
  const durationRemainderSec = targetDurationSec % 60;

  const setCustomMinutesSeconds = (mins: number, secs: number) => {
    const safeTotal = Math.max(3, Math.min(1800, Math.max(0, mins) * 60 + Math.max(0, secs)));
    setTargetDurationSec(safeTotal);
    setUseFullSourceLength(false);
  };

  const handleSelectMode = (modeId: VideoCreationMode) => {
    setSelectedMode(modeId);
    setStatusError(null);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      window.setTimeout(() => {
        editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>, singleForAnimate = false) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    if (singleForAnimate) {
      setAnimatePhotoUrl(URL.createObjectURL(files[0]));
    } else {
      const urls = files.map((f) => URL.createObjectURL(f));
      setUploadedPhotos((prev) => [...prev, ...urls].slice(0, 20));
    }
    e.target.value = "";
  };

  const handleVideoFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "single" | "long" | "hook" | "product" | "cta",
  ) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    if (target === "single") {
      const url = URL.createObjectURL(files[0]);
      setSourceVideoUrl(url);
      setSourceVideoName(files[0].name);
      const dur = await probeVideoDurationSec(url);
      setProbedSingleDur(dur);
      setUseFullSourceLength(true);
      setTargetDurationSec(Math.max(3, Math.round(dur)));
    } else if (target === "long") {
      const url = URL.createObjectURL(files[0]);
      setLongVideoUrl(url);
      setLongVideoName(files[0].name);
      const dur = await probeVideoDurationSec(url);
      setProbedLongDur(dur);
      const half = Math.max(5, Math.floor(dur / 2));
      setSegments([
        {
          id: "seg-auto-1",
          title: "Clip 1 · Mở đầu hút mắt",
          startSec: 0,
          endSec: Math.min(Math.round(dur), Math.min(30, half)),
          subtitle: "Đoạn mở đầu nổi bật nhất được cắt từ video dài.",
        },
        {
          id: "seg-auto-2",
          title: "Clip 2 · Điểm nhấn chính",
          startSec: half,
          endSec: Math.min(Math.round(dur), half + 30),
          subtitle: "Phần nội dung giá trị cao nhất để giữ chân người xem.",
        },
      ]);
    } else {
      const mapped = files.map((f) => ({ name: f.name, url: URL.createObjectURL(f) }));
      if (target === "hook") setHookClips((prev) => [...prev, ...mapped].slice(0, 5));
      if (target === "product") setProductClips((prev) => [...prev, ...mapped].slice(0, 5));
      if (target === "cta") setCtaClips((prev) => [...prev, ...mapped].slice(0, 5));
    }
    e.target.value = "";
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVoiceAudioUrl(URL.createObjectURL(file));
    setVoiceAudioName(file.name);
    e.target.value = "";
  };

  const handleDownloadSyncedSrt = () => {
    const srt = buildSyncedSrtText(parsedSubLines, effectiveDurationSec);
    if (!srt) return;
    const blob = new Blob([srt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SocialFlow-${selectedMode}-${effectiveDurationSec}s.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCancelRender = () => {
    abortRef.current?.abort();
  };

  const handleRenderVideo = async () => {
    setStatusError(null);
    setQuotaBlocked(false);

    if (selectedMode === "photos" && uploadedPhotos.length === 0) {
      setStatusError("Vui lòng tải lên ít nhất 1 ảnh sản phẩm để ghép video.");
      return;
    }
    if ((selectedMode === "upload-video" || selectedMode === "vn-dubbing") && !sourceVideoUrl) {
      setStatusError("Vui lòng tải lên file video (.MP4 / .WebM) trước khi xuất.");
      return;
    }
    if (selectedMode === "long-clipper" && !longVideoUrl) {
      setStatusError("Vui lòng tải lên video dài (.MP4 / .WebM) để cắt thành các clip ngắn.");
      return;
    }
    if (selectedMode === "batch-remix" && batchCombinations.length === 0) {
      setStatusError("Vui lòng tải ít nhất 1 clip Mở đầu và 1 clip Sản phẩm để trộn.");
      return;
    }

    const creditCheck = consumeCreditAction(
      accountKey,
      activeModeMeta.creditAction,
      `Xuất video ${formatDurationMmSs(effectiveDurationSec)}: ${activeModeMeta.titleVi}`,
      defaultPlanTier,
    );
    setWallet(creditCheck.wallet);

    if (!creditCheck.ok) {
      setStatusError(creditCheck.reasonVi || "Đã đạt giới hạn sử dụng.");
      setQuotaBlocked(Boolean(creditCheck.needUpgrade));
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setRendering(true);
    setProgress(2);
    setRenderClockLabel(`00:00 / ${formatDurationMmSs(effectiveDurationSec)}`);

    const commonOpts = {
      aspectRatio,
      template,
      colorFilter,
      transitionStyle,
      hookHeadline,
      priceTag,
      ctaFooter,
      subtitleLines: parsedSubLines,
      subtitlePosition,
      subtitleSize,
      brandName: brand.enabled ? brand.brandName : "SocialFlow",
      overlayLogoUrl,
      overlayQrDataUrl: includeQrOverlay ? qrOverlayDataUrl : null,
      overlayQrLabel: "Quét chốt đơn",
      includeBrandOutro,
      outroTitle: brand.enabled ? brand.brandName : "SocialFlow",
      outroSubtitle: ctaFooter,
      applyWatermark: creditCheck.applyWatermark,
      includeAmbientBgm: includeBgm,
      autoDuckBgm,
      bgmMood,
      bgmFileUrl: customBgmUrl,
      audioFileUrl: voiceAudioUrl,
      hideBottomForeignSub: selectedMode === "vn-dubbing" && hideForeignSub,
      keepOriginalVideoAudio: selectedMode === "upload-video" ? keepOriginalAudio : false,
      signal: controller.signal,
      onProgress: (pct: number, elSec: number, totSec: number) => {
        setProgress(pct);
        setRenderClockLabel(`${formatDurationMmSs(elSec)} / ${formatDurationMmSs(totSec)}`);
      },
    };

    try {
      const createdNow: RenderedClipOutput[] = [];
      const timeLabel = new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      });

      if (selectedMode === "photos") {
        const blob = await renderPhotosSlideshowVideo(
          uploadedPhotos,
          targetDurationSec,
          secondsPerSlide,
          commonOpts,
        );
        createdNow.push({
          id: `vid-${Date.now()}`,
          label: `Video Ảnh · ${formatDurationMmSs(targetDurationSec)} (${aspectRatio})`,
          url: URL.createObjectURL(blob),
          mode: selectedMode,
          durationSec: targetDurationSec,
          createdAt: timeLabel,
          watermarked: creditCheck.applyWatermark,
        });
      } else if (selectedMode === "ai-animate") {
        const blob = await renderAnimatePhotoClip(
          animatePhotoUrl,
          motionPreset,
          targetDurationSec,
          commonOpts,
        );
        createdNow.push({
          id: `vid-${Date.now()}`,
          label: `Clip AI chuyển động · ${formatDurationMmSs(targetDurationSec)} (${aspectRatio})`,
          url: URL.createObjectURL(blob),
          mode: selectedMode,
          durationSec: targetDurationSec,
          createdAt: timeLabel,
          watermarked: creditCheck.applyWatermark,
        });
      } else if (selectedMode === "upload-video" || selectedMode === "vn-dubbing") {
        const endSec = useFullSourceLength && probedSingleDur ? probedSingleDur : targetDurationSec;
        const blob = await renderUploadedVideoSegment(sourceVideoUrl!, 0, endSec, commonOpts);
        createdNow.push({
          id: `vid-${Date.now()}`,
          label: `${selectedMode === "vn-dubbing" ? "Video đã Việt hoá" : "Video kèm phụ đề"} · ${formatDurationMmSs(endSec)}`,
          url: URL.createObjectURL(blob),
          mode: selectedMode,
          durationSec: Math.round(endSec),
          createdAt: timeLabel,
          watermarked: creditCheck.applyWatermark,
        });
      } else if (selectedMode === "long-clipper") {
        for (let i = 0; i < segments.length; i += 1) {
          const seg = segments[i];
          const dur = Math.max(2, seg.endSec - seg.startSec);
          const blob = await renderUploadedVideoSegment(longVideoUrl!, seg.startSec, seg.endSec, {
            ...commonOpts,
            hookHeadline: seg.title,
            subtitleLines: [seg.subtitle],
            onProgress: (p, el, tot) => {
              setProgress(Math.round(((i + p / 100) / Math.max(1, segments.length)) * 100));
              setRenderClockLabel(`Clip ${i + 1}/${segments.length} · ${formatDurationMmSs(el)}/${formatDurationMmSs(tot)}`);
            },
          });
          createdNow.push({
            id: `vid-${Date.now()}-${i}`,
            label: `${seg.title} (${formatDurationMmSs(seg.startSec)}–${formatDurationMmSs(seg.endSec)})`,
            url: URL.createObjectURL(blob),
            mode: selectedMode,
            durationSec: dur,
            createdAt: timeLabel,
            watermarked: creditCheck.applyWatermark,
          });
        }
      } else if (selectedMode === "batch-remix") {
        const maxVariants = Math.min(4, batchCombinations.length);
        for (let i = 0; i < maxVariants; i += 1) {
          const combo = batchCombinations[i];
          const blob = await renderMergedClipsVideo(
            combo.urls,
            remixClipMaxSec > 0 ? remixClipMaxSec : null,
            {
              ...commonOpts,
              hookHeadline: `${hookHeadline} (#${i + 1})`,
              onProgress: (p, el, tot) => {
                setProgress(Math.round(((i + p / 100) / Math.max(1, maxVariants)) * 100));
                setRenderClockLabel(`Bản ${i + 1}/${maxVariants} · ${formatDurationMmSs(el)}/${formatDurationMmSs(tot)}`);
              },
            },
          );
          createdNow.push({
            id: `vid-${Date.now()}-${i}`,
            label: combo.label,
            url: URL.createObjectURL(blob),
            mode: selectedMode,
            durationSec: effectiveDurationSec,
            createdAt: timeLabel,
            watermarked: creditCheck.applyWatermark,
          });
        }
      }

      setOutputs((prev) => [...createdNow, ...prev]);
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : "Trình duyệt gặp lỗi khi xuất video. Vui lòng thử lại với Chrome/Safari/Edge mới nhất.",
      );
    } finally {
      setRendering(false);
      abortRef.current = null;
    }
  };

  /** Item 3: 1-Click Multi-Aspect Batch Export (9:16 TikTok + 1:1 Facebook + 16:9 YouTube) — 100% Internal $0 API */
  const handleRenderMultiAspectBatch = async () => {
    setStatusError(null);
    setQuotaBlocked(false);
    if (selectedMode === "photos" && uploadedPhotos.length === 0) {
      setStatusError("Vui lòng chọn ít nhất 1 ảnh.");
      return;
    }
    if ((selectedMode === "upload-video" || selectedMode === "vn-dubbing") && !sourceVideoUrl) {
      setStatusError("Vui lòng tải lên file video nguồn trước khi xuất đa khung hình.");
      return;
    }
    if (selectedMode === "long-clipper" || selectedMode === "batch-remix") {
      setStatusError("Xuất đa tỉ lệ 3 khung áp dụng trực tiếp cho chế độ Ảnh, Video tải lên, Clip AI & Việt hóa.");
      return;
    }

    const ratios: VideoAspectRatio[] = ["9:16", "1:1", "16:9"];
    const controller = new AbortController();
    abortRef.current = controller;
    setRendering(true);
    setProgress(2);

    try {
      const createdNow: RenderedClipOutput[] = [];
      const timeLabel = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
      for (let i = 0; i < ratios.length; i += 1) {
        const r = ratios[i];
        const opts = {
          aspectRatio: r,
          template,
          colorFilter,
          transitionStyle,
          hookHeadline,
          priceTag,
          ctaFooter,
          subtitleLines: parsedSubLines,
          subtitlePosition,
          subtitleSize,
          brandName: brand.enabled ? brand.brandName : "SocialFlow",
          overlayLogoUrl,
          overlayQrDataUrl: includeQrOverlay ? qrOverlayDataUrl : null,
          overlayQrLabel: "Quét chốt đơn",
          includeBrandOutro,
          outroTitle: brand.enabled ? brand.brandName : "SocialFlow",
          outroSubtitle: ctaFooter,
          applyWatermark: spec.watermark,
          includeAmbientBgm: includeBgm,
          autoDuckBgm,
          bgmMood,
          bgmFileUrl: customBgmUrl,
          audioFileUrl: voiceAudioUrl,
          hideBottomForeignSub: selectedMode === "vn-dubbing" && hideForeignSub,
          keepOriginalVideoAudio: selectedMode === "upload-video" ? keepOriginalAudio : false,
          signal: controller.signal,
          onProgress: (p: number, el: number, tot: number) => {
            setProgress(Math.round(((i + p / 100) / ratios.length) * 100));
            setRenderClockLabel(`Khung ${i + 1}/3 (${r}) · ${formatDurationMmSs(el)}/${formatDurationMmSs(tot)}`);
          },
        };

        let blob: Blob;
        let outDur = targetDurationSec;
        if (selectedMode === "photos") {
          blob = await renderPhotosSlideshowVideo(uploadedPhotos, targetDurationSec, secondsPerSlide, opts);
        } else if (selectedMode === "ai-animate") {
          blob = await renderAnimatePhotoClip(animatePhotoUrl, motionPreset, targetDurationSec, opts);
        } else {
          const endSec = useFullSourceLength && probedSingleDur ? probedSingleDur : targetDurationSec;
          outDur = Math.round(endSec);
          blob = await renderUploadedVideoSegment(sourceVideoUrl!, 0, endSec, opts);
        }

        createdNow.push({
          id: `vid-multi-${Date.now()}-${r}`,
          label: `Đa khung ${r} · ${formatDurationMmSs(outDur)} (${r === "9:16" ? "TikTok/Reels" : r === "1:1" ? "Facebook" : "YouTube"})`,
          url: URL.createObjectURL(blob),
          mode: selectedMode,
          durationSec: outDur,
          createdAt: timeLabel,
          watermarked: spec.watermark,
        });
      }
      setOutputs((prev) => [...createdNow, ...prev]);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Đã dừng xuất đa khung hình.");
    } finally {
      setRendering(false);
      abortRef.current = null;
    }
  };

  const dailyVideoPct = Math.min(
    100,
    Math.round(
      ((wallet.tier === "trial" ? wallet.lifetimeTrialVideosUsed : wallet.todayBucket.videoTotal) /
        Math.max(1, spec.dailyVideoTotalLimit)) *
        100,
    ),
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Compact Credits & Daily Rate Limit Strip (Mobile-Friendly 2-row -> Desktop 1-row) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
        <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-5 gap-y-1.5 text-xs">
          <div className="flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="text-slate-500 dark:text-slate-400">Credit:</span>
            <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
              {wallet.creditsBalance.toLocaleString("vi-VN")}
            </span>
          </div>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
              {wallet.tier === "trial"
                ? wallet.lifetimeTrialVideosUsed
                : wallet.todayBucket.videoTotal}
              /{spec.dailyVideoTotalLimit} vid
            </span>
            <div className="w-12 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${dailyVideoPct >= 90 ? "bg-red-500" : "bg-blue-600"}`}
                style={{ width: `${dailyVideoPct}%` }}
              />
            </div>
          </div>
          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">·</span>
          <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Reset 0h:</span>
            <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
              {countdown}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between lg:justify-end gap-2.5 text-xs shrink-0">
          <span className="text-slate-500 dark:text-slate-400 truncate">
            {spec.nameVi} · {spec.watermark ? "Có Watermark" : "Không Watermark"}
          </span>
          {onRequestUpgrade && (
            <button
              type="button"
              onClick={onRequestUpgrade}
              className="min-h-[36px] px-3 py-1.5 font-semibold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {lang === "vi" ? "Nạp Credit" : "Top-up"}
            </button>
          )}
        </div>
      </div>

      {/* Section Title + COMPACT Mobile-Optimized 2-col (Mobile) / 3-col (Desktop) Visual Task Grid */}
      <div className="space-y-2.5 sm:space-y-3">
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {lang === "vi" ? "Từ ảnh, video của tôi" : "From My Photos & Videos"}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              {lang === "vi"
                ? "6 chế độ dựng video độ dài tùy ý"
                : "6 flexible-duration video modes"}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {activeCost} cr/video
            </span>
            <button
              type="button"
              onClick={handleResetStudio}
              className="min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Làm lại từ đầu</span>
            </button>
            <button
              type="button"
              onClick={() => setModesCollapsed((v) => !v)}
              className="min-h-[30px] px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              {modesCollapsed
                ? lang === "vi"
                  ? "Hiện thẻ ảnh"
                  : "Show cards"
                : lang === "vi"
                  ? "Thu gọn"
                  : "Compact"}
            </button>
          </div>
        </div>

        {modesCollapsed ? (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mobile-scroll-tabs pb-0.5">
            {VIDEO_MODES.map((mode) => {
              const active = selectedMode === mode.id;
              const cost = CREDIT_COSTS[mode.creditAction].credits;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => handleSelectMode(mode.id)}
                  className={`min-h-[38px] inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-slate-950 border-sky-400 text-white"
                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400"
                  }`}
                >
                  <img
                    src={mode.image}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-7 h-5 rounded object-cover shrink-0"
                  />
                  <span className="text-xs font-medium">
                    {lang === "vi" ? mode.titleVi : mode.titleEn}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums opacity-70">{cost}cr</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5">
            {VIDEO_MODES.map((mode) => {
              const active = selectedMode === mode.id;
              const cost = CREDIT_COSTS[mode.creditAction].credits;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => handleSelectMode(mode.id)}
                  className={`group text-left rounded-xl overflow-hidden border transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    active
                      ? "bg-slate-950 border-sky-400 ring-1 ring-sky-400/50 shadow-sm"
                      : "bg-slate-900 border-slate-800 hover:border-slate-600"
                  }`}
                >
                  <div className="h-[68px] sm:h-[76px] lg:h-[82px] w-full overflow-hidden bg-slate-950 relative">
                    <img
                      src={mode.image}
                      alt={lang === "vi" ? mode.titleVi : mode.titleEn}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/15 to-transparent" />
                    <span className="absolute bottom-1 right-1.5 text-[10px] font-mono tabular-nums font-semibold text-slate-200">
                      {cost} cr
                    </span>
                  </div>
                  <div className="px-2 py-2 space-y-0.5">
                    <div className="text-[11px] sm:text-xs font-semibold text-white leading-tight line-clamp-1">
                      {lang === "vi" ? mode.titleVi : mode.titleEn}
                    </div>
                    <p className="text-[10px] text-slate-400 leading-tight line-clamp-1">
                      {lang === "vi" ? mode.descVi : mode.descEn}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3-STEP GUIDED WIZARD STEPPER (Matches clean 1-2-3 studio flow) */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { step: 1 as const, title: "Nội dung video", sub: "Bạn muốn nói gì?" },
          { step: 2 as const, title: "Giọng & kiểu", sub: "Ai đọc, trông ra sao" },
          { step: 3 as const, title: "Tạo video", sub: "Kiểm tra rồi xuất" },
        ].map((item) => {
          const active = wizardStep === item.step;
          return (
            <button
              key={item.step}
              type="button"
              onClick={() => setWizardStep(item.step)}
              className={`min-h-[48px] px-2.5 sm:px-3.5 py-2 rounded-xl border text-left flex items-center gap-2 sm:gap-2.5 transition-colors ${
                active
                  ? "bg-blue-50/80 dark:bg-blue-950/40 border-blue-500 text-slate-900 dark:text-white"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full text-xs font-bold font-mono flex items-center justify-center shrink-0 ${
                  active
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                }`}
              >
                {item.step}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{item.title}</div>
                <div className="text-[10px] opacity-75 truncate hidden sm:block">{item.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Mode Editor + Live Preview & Output Column */}
      <div ref={editorRef} className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Config Column (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-5 space-y-4 sm:space-y-5">
          {/* Header + Aspect Ratio */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                {lang === "vi" ? activeModeMeta.titleVi : activeModeMeta.titleEn}
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                Độ dài dự kiến: <strong className="font-mono text-slate-900 dark:text-slate-100">{formatDurationMmSs(effectiveDurationSec)}</strong> · {aspectRatio}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0">
              {(["9:16", "1:1", "16:9"] as VideoAspectRatio[]).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspectRatio(ratio)}
                  className={`min-h-[34px] px-2.5 py-1 text-xs font-mono font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    aspectRatio === ratio
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          {/* UNIVERSAL FLEXIBLE DURATION PICKER (Unlimited Custom Duration: 3s -> 30 minutes!) */}
          {selectedMode !== "long-clipper" && selectedMode !== "batch-remix" && (
            <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  <span>Độ dài video tùy ý</span>
                </label>
                {(selectedMode === "upload-video" || selectedMode === "vn-dubbing") && probedSingleDur && (
                  <label className="inline-flex items-center gap-1.5 text-xs text-blue-700 dark:text-blue-400 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useFullSourceLength}
                      onChange={(e) => setUseFullSourceLength(e.target.checked)}
                      className="rounded text-blue-600"
                    />
                    <span>Toàn bộ video gốc ({formatDurationMmSs(probedSingleDur)})</span>
                  </label>
                )}
              </div>

              {/* Quick Duration Buttons */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {DURATION_PRESETS.map((p) => {
                  const active = !useFullSourceLength && targetDurationSec === p.sec || (selectedMode === "photos" || selectedMode === "ai-animate") && targetDurationSec === p.sec;
                  return (
                    <button
                      key={p.sec}
                      type="button"
                      onClick={() => {
                        setTargetDurationSec(p.sec);
                        setUseFullSourceLength(false);
                      }}
                      className={`min-h-[36px] px-3 py-1.5 text-xs font-mono font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-blue-400"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              {/* Custom Exact Minutes : Seconds Input */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400">Hoặc nhập chính xác:</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={durationMinutes}
                    onChange={(e) =>
                      setCustomMinutesSeconds(Number(e.target.value) || 0, durationRemainderSec)
                    }
                    className="w-16 min-h-[38px] px-2.5 py-1.5 font-mono text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                    aria-label="Số phút"
                  />
                  <span className="text-slate-500">phút</span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={durationRemainderSec}
                    onChange={(e) =>
                      setCustomMinutesSeconds(durationMinutes, Number(e.target.value) || 0)
                    }
                    className="w-16 min-h-[38px] px-2.5 py-1.5 font-mono text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                    aria-label="Số giây"
                  />
                  <span className="text-slate-500">giây</span>
                </div>
              </div>
            </div>
          )}

          {/* MODE 1: Photos Upload & Slide Pacing */}
          {selectedMode === "photos" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Ảnh dựng video ({uploadedPhotos.length}/20 · Tự nối vòng đủ {formatDurationMmSs(targetDurationSec)})
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500">Nhịp đổi ảnh:</span>
                  <select
                    value={secondsPerSlide}
                    onChange={(e) => setSecondsPerSlide(Number(e.target.value))}
                    className="min-h-[36px] px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-mono"
                  >
                    <option value={2}>2s/ảnh</option>
                    <option value={3}>3s/ảnh</option>
                    <option value={4}>4s/ảnh</option>
                    <option value={6}>6s/ảnh</option>
                    <option value={8}>8s/ảnh</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                {uploadedPhotos.map((src, idx) => (
                  <div
                    key={`${src}-${idx}`}
                    className="relative aspect-square rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100"
                  >
                    <img
                      src={src}
                      alt={`Slide ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setUploadedPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Xóa ảnh"
                      className="absolute top-1 right-1 w-6 h-6 flex items-center justify-center rounded-md bg-slate-900/80 text-white hover:bg-red-600"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    <div className="absolute bottom-1 inset-x-1 flex items-center justify-between gap-0.5">
                      <span className="px-1 text-[10px] font-mono bg-slate-900/75 text-white rounded">
                        #{idx + 1}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => handleMovePhoto(idx, -1)}
                            aria-label="Chuyển cảnh sang trái"
                            className="w-5 h-5 flex items-center justify-center rounded bg-slate-900/80 text-white hover:bg-blue-600"
                          >
                            <ArrowLeft className="w-2.5 h-2.5" />
                          </button>
                        )}
                        {idx < uploadedPhotos.length - 1 && (
                          <button
                            type="button"
                            onClick={() => handleMovePhoto(idx, 1)}
                            aria-label="Chuyển cảnh sang phải"
                            className="w-5 h-5 flex items-center justify-center rounded bg-slate-900/80 text-white hover:bg-blue-600"
                          >
                            <ArrowRight className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                <label className="aspect-square rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 flex flex-col items-center justify-center gap-1 cursor-pointer text-slate-500 hover:text-blue-600 transition-colors">
                  <ImagePlus className="w-5 h-5" />
                  <span className="text-[11px] font-medium">Thêm</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => handlePhotoUpload(e, false)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}

          {/* MODE 2 & MODE 5: Single Video Upload (Sub/Voice or Vietnamese Localization) */}
          {(selectedMode === "upload-video" || selectedMode === "vn-dubbing") && (
            <div className="space-y-3">
              <label className="block p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 cursor-pointer text-center">
                <Upload className="w-5 h-5 mx-auto text-blue-600 mb-1" />
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {sourceVideoName
                    ? `${sourceVideoName}${probedSingleDur ? ` (${formatDurationMmSs(probedSingleDur)})` : ""}`
                    : selectedMode === "vn-dubbing"
                      ? "Chọn video Douyin / TikTok nước ngoài (.MP4, .WebM)"
                      : "Chọn video gốc từ máy hoặc điện thoại (.MP4, .WebM)"}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Hỗ trợ video dài tùy ý · Tự xử lý ngay trên thiết bị
                </div>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => void handleVideoFileUpload(e, "single")}
                  className="hidden"
                />
              </label>

              {selectedMode === "vn-dubbing" ? (
                <label className="flex items-center gap-2.5 min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hideForeignSub}
                    onChange={(e) => setHideForeignSub(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    Tự che phụ đề gốc tiếng Trung/ngoại ở đáy video
                  </span>
                </label>
              ) : (
                <label className="flex items-center gap-2.5 min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={keepOriginalAudio}
                    onChange={(e) => setKeepOriginalAudio(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    Giữ nguyên âm thanh gốc của video (tắt nếu chỉ dùng giọng đọc lồng mới)
                  </span>
                </label>
              )}
            </div>
          )}

          {/* MODE 3: Clip AI từ ảnh */}
          {selectedMode === "ai-animate" && (
            <div className="flex flex-col sm:flex-row gap-3.5 items-start">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100">
                <img
                  src={animatePhotoUrl}
                  alt="Ảnh nguồn tạo chuyển động"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 space-y-2.5 w-full">
                <label className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  <span>Chọn ảnh từ điện thoại / máy tính</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoUpload(e, true)}
                    className="hidden"
                  />
                </label>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Chuyển động điện ảnh AI (lặp mượt theo mọi độ dài)
                  </label>
                  <select
                    value={motionPreset}
                    onChange={(e) => setMotionPreset(e.target.value as AnimateMotionPreset)}
                    className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  >
                    {MOTION_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.labelVi}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* MODE 4: Cắt clip từ video dài */}
          {selectedMode === "long-clipper" && (
            <div className="space-y-3">
              <label className="block p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 cursor-pointer text-center">
                <Scissors className="w-5 h-5 mx-auto text-blue-600 mb-1" />
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {longVideoName
                    ? `${longVideoName}${probedLongDur ? ` (Tổng ${formatDurationMmSs(probedLongDur)})` : ""}`
                    : "Chọn video dài (Podcast / Livestream) để cắt nhiều clip ngắn"}
                </div>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => void handleVideoFileUpload(e, "long")}
                  className="hidden"
                />
              </label>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Đoạn highlight ({segments.length} clip · không giới hạn giây)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const lastEnd = segments[segments.length - 1]?.endSec || 0;
                      setSegments((prev) => [
                        ...prev,
                        {
                          id: `seg-${Date.now()}`,
                          title: `Clip ${prev.length + 1} · Điểm nhấn mới`,
                          startSec: lastEnd,
                          endSec: lastEnd + 30,
                          subtitle: "Điểm nhấn giá trị giúp giữ người xem tới giây cuối.",
                        },
                      ]);
                    }}
                    className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm đoạn</span>
                  </button>
                </div>

                {segments.map((seg, idx) => (
                  <div
                    key={seg.id}
                    className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={seg.title}
                        onChange={(e) =>
                          setSegments((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s)),
                          )
                        }
                        className="flex-1 min-w-[140px] min-h-[38px] px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          value={seg.startSec}
                          onChange={(e) =>
                            setSegments((prev) =>
                              prev.map((s, i) =>
                                i === idx ? { ...s, startSec: Math.max(0, Number(e.target.value)) } : s,
                              ),
                            )
                          }
                          className="w-16 min-h-[38px] px-2 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
                          aria-label="Giây bắt đầu"
                        />
                        <span className="text-xs text-slate-400">→</span>
                        <input
                          type="number"
                          min={2}
                          value={seg.endSec}
                          onChange={(e) =>
                            setSegments((prev) =>
                              prev.map((s, i) =>
                                i === idx ? { ...s, endSec: Math.max(s.startSec + 2, Number(e.target.value)) } : s,
                              ),
                            )
                          }
                          className="w-16 min-h-[38px] px-2 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
                          aria-label="Giây kết thúc"
                        />
                        <span className="text-[11px] font-mono text-slate-500">s</span>
                      </div>
                      {segments.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setSegments((prev) => prev.filter((_, i) => i !== idx))}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-600"
                          aria-label="Xóa đoạn"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={seg.subtitle}
                      onChange={(e) =>
                        setSegments((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, subtitle: e.target.value } : s)),
                        )
                      }
                      placeholder="Phụ đề chạy trên đoạn clip này..."
                      className="w-full min-h-[38px] px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MODE 6: Trộn clip hàng loạt */}
          {selectedMode === "batch-remix" && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  { key: "hook" as const, label: "1. Mở đầu (Hook)", items: hookClips, clear: () => setHookClips([]) },
                  { key: "product" as const, label: "2. Sản phẩm (Body)", items: productClips, clear: () => setProductClips([]) },
                  { key: "cta" as const, label: "3. Chốt đơn (CTA)", items: ctaClips, clear: () => setCtaClips([]) },
                ].map((bucket) => (
                  <div
                    key={bucket.key}
                    className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
                      <span className="truncate">{bucket.label}</span>
                      <span className="font-mono text-blue-600">{bucket.items.length}</span>
                    </div>
                    <label className="w-full min-h-[40px] flex items-center justify-center px-2.5 text-xs font-medium border border-dashed border-slate-300 dark:border-slate-600 hover:border-blue-500 rounded-md cursor-pointer text-slate-600 dark:text-slate-300">
                      + Tải clip (.MP4)
                      <input
                        type="file"
                        accept="video/*"
                        multiple
                        onChange={(e) => void handleVideoFileUpload(e, bucket.key)}
                        className="hidden"
                      />
                    </label>
                    {bucket.items.length > 0 && (
                      <div className="space-y-1">
                        {bucket.items.map((it, idx) => (
                          <div key={idx} className="text-[11px] text-slate-500 truncate">
                            • {it.name}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={bucket.clear}
                          className="text-[11px] text-red-600 hover:underline"
                        >
                          Xóa nhóm
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  Tổ hợp: <strong className="font-mono text-slate-900 dark:text-white">{batchCombinations.length}</strong> biến thể
                </span>
                <select
                  value={remixClipMaxSec}
                  onChange={(e) => setRemixClipMaxSec(Number(e.target.value))}
                  className="min-h-[38px] px-2.5 py-1 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  <option value={0}>Giữ trọn độ dài mỗi clip</option>
                  <option value={5}>Tối đa 5s / clip</option>
                  <option value={10}>Tối đa 10s / clip</option>
                  <option value={20}>Tối đa 20s / clip</option>
                </select>
              </div>
            </div>
          )}

          {/* Audio Mode 3-Way Selector (Giọng AI đọc | Chữ + nhạc | Chỉ có nhạc) */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Video có tiếng như thế nào?
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {[
                { id: "ai-voice" as const, label: "Giọng AI đọc" },
                { id: "text-music" as const, label: "Chữ + nhạc" },
                { id: "music-only" as const, label: "Chỉ có nhạc" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setAudioMode(m.id);
                    if (m.id !== "ai-voice") setIncludeBgm(true);
                  }}
                  className={`min-h-[38px] px-2 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    audioMode === m.id
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Subtitles Script + AI Script Generator Modal Trigger + Quick Idea Chips */}
          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {selectedMode === "vn-dubbing"
                  ? "Lời dịch & Phụ đề tiếng Việt (mỗi dòng 1 cảnh)"
                  : "Lời cho video / Phụ đề chạy tự động"}
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const res = optimizeVietnamesePunctuation(subtitleScript);
                    if (res.formattedText) setSubtitleScript(res.formattedText);
                  }}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                >
                  <Wand2 className="w-3 h-3" />
                  <span>Chuẩn hóa dấu câu</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalTopic(hookHeadline || "");
                    setModalDurationSec(targetDurationSec);
                    setScriptModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>AI viết lời giúp tôi</span>
                </button>
              </div>
            </div>
            <textarea
              rows={3}
              maxLength={10000}
              value={subtitleScript}
              onChange={(e) => setSubtitleScript(e.target.value)}
              placeholder="Ví dụ: Giới thiệu son kem lì mới, màu đỏ gạch, giá 199k, giao nhanh trong ngày..."
              className="w-full p-3 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl leading-relaxed"
            />
            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-500">
              <span>
                Mẹo phát âm: Phân biệt chữ hoa/thường & dấu câu (VD: "AI" đọc là "ây ai", "ai" đọc là "ai").
              </span>
              <span className="font-mono tabular-nums">
                {subtitleScript.length.toLocaleString("vi-VN")}/10.000 ký tự
              </span>
            </div>

            {/* Quick Idea Suggestions ("Gợi ý nhanh") */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mobile-scroll-tabs pt-0.5">
              <span className="text-[11px] text-slate-500 shrink-0">Gợi ý nhanh:</span>
              {QUICK_VIDEO_IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => {
                    const generated = generateStructuredVideoScript({
                      topic: idea,
                      wordCount: 160,
                      context: "ban-hang",
                      language: "vi",
                      durationSec: targetDurationSec,
                    });
                    setHookHeadline(generated.hookHeadline);
                    setSubtitleScript(generated.subtitleLines.join("\n"));
                    setCtaFooter(generated.ctaFooter);
                  }}
                  className="min-h-[30px] px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 hover:text-blue-700 border border-slate-200 dark:border-slate-700 rounded-full whitespace-nowrap shrink-0 transition-colors"
                >
                  {idea}
                </button>
              ))}
            </div>

            {/* Voice Persona, Speed & Subtitle Style Bar (Step 2 Quick Controls) */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <select
                value={aiVoicePersona}
                onChange={(e) => setAiVoicePersona(e.target.value)}
                aria-label="Giọng đọc AI"
                className="min-h-[38px] px-2 py-1.5 text-[11px] font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="(Nam) Phân tích">(Nam) Phân tích</option>
                <option value="(Nữ) Truyền cảm">(Nữ) Truyền cảm</option>
                <option value="(Nữ) Chốt đơn">(Nữ) Chốt đơn</option>
                <option value="(Nam) Kể chuyện">(Nam) Kể chuyện</option>
              </select>
              <select
                value={aiVoiceSpeed}
                onChange={(e) => setAiVoiceSpeed(e.target.value)}
                aria-label="Tốc độ đọc"
                className="min-h-[38px] px-2 py-1.5 text-[11px] font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="0.9x">Tốc độ 0.9x</option>
                <option value="1.0x">Tốc độ 1.0x</option>
                <option value="1.1x">Tốc độ 1.1x</option>
                <option value="1.2x">Tốc độ 1.2x</option>
              </select>
              <select
                value={subtitleVisualStyle}
                onChange={(e) => setSubtitleVisualStyle(e.target.value as typeof subtitleVisualStyle)}
                aria-label="Kiểu phụ đề"
                className="min-h-[38px] px-2 py-1.5 text-[11px] font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="Karaoke">Phụ đề: Karaoke</option>
                <option value="Mặc định">Phụ đề: Mặc định</option>
                <option value="Viền đậm">Phụ đề: Viền đậm</option>
              </select>
            </div>

            {/* INLINE POLICY GUARD (TikTok & Facebook Shadowban / Violation Scanner) */}
            <div
              className={`rounded-xl border px-3 py-2.5 text-xs space-y-2 ${
                policyReport.grade === "safe"
                  ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                  : policyReport.grade === "caution"
                    ? "bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                    : "bg-red-50/80 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  {policyReport.grade === "safe" ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                  <span>
                    Policy Guard TikTok/FB:{" "}
                    <strong className="font-mono tabular-nums">{policyReport.score}/100</strong>
                    {policyReport.matches.length === 0
                      ? " · An toàn đăng tải"
                      : ` · Phát hiện ${policyReport.matches.length} cụm dễ bóp reach`}
                  </span>
                </span>
                {policyReport.matches.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAutoFixPolicy}
                    className="min-h-[32px] px-2.5 py-1 text-[11px] font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
                  >
                    Tự thay từ an toàn
                  </button>
                )}
              </div>
              {policyReport.matches.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-black/5 dark:border-white/10">
                  {policyReport.matches.slice(0, 3).map((m) => (
                    <div key={m.id} className="text-[11px] leading-snug flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold line-through opacity-80">"{m.matchedText}"</span>
                      <span>→</span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                        "{m.safeReplacement}"
                      </span>
                      <span className="opacity-75">({m.platforms.join("/")})</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* BRAND MEDIA VAULT (Saved Photos, Logo & Royalty-Free / Custom BGM Tracks) */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setVaultOpen((v) => !v)}
                className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <FolderOpen className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span className="truncate">
                    Kho Media & Nhạc nền mẫu ({vaultItems.length} ảnh · 4 beat 0đ)
                  </span>
                </span>
                <span className="text-blue-600 shrink-0">{vaultOpen ? "Thu gọn" : "Mở kho"}</span>
              </button>

              {vaultOpen && (
                <div className="p-3 sm:p-3.5 space-y-3 bg-white dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      Chạm ảnh để đưa ngay vào video · Hoặc tải thêm ảnh/nhạc MP3 lưu dùng lại
                    </span>
                    <label className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer whitespace-nowrap">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Lưu ảnh / MP3 vào Kho</span>
                      <input
                        type="file"
                        accept="image/*,audio/*"
                        multiple
                        onChange={(e) => void handleUploadToVault(e)}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* Saved Photos Strip */}
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {vaultItems.map((item) => (
                      <div
                        key={item.id}
                        className="group relative aspect-square rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100"
                      >
                        <button
                          type="button"
                          onClick={() => handleApplyVaultPhoto(item)}
                          title={`Dùng "${item.name}" trong video`}
                          className="w-full h-full block"
                        >
                          <img
                            src={item.dataUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <span className="absolute inset-x-0 bottom-0 bg-slate-950/70 text-white text-[9px] px-1 py-0.5 truncate">
                            + {item.name}
                          </span>
                        </button>
                        {!item.id.startsWith("vault-seed-") && (
                          <button
                            type="button"
                            onClick={() => handleDeleteVaultItem(item.id)}
                            aria-label="Xóa khỏi kho"
                            className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-900/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Built-in Royalty-Free BGM Selector + Custom MP3 Indicator */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      <span>Nhạc nền 0đ bản quyền (Chạm nghe thử 3s & chọn):</span>
                      {customBgmName && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomBgmUrl(null);
                            setCustomBgmName("");
                          }}
                          className="text-red-600 hover:underline font-normal"
                        >
                          Đang dùng: {customBgmName.slice(0, 14)} (Gỡ)
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {BUILTIN_BGM_TRACKS.map((trk) => {
                        const active = includeBgm && !customBgmUrl && bgmMood === trk.id;
                        return (
                          <button
                            key={trk.id}
                            type="button"
                            onClick={() => handlePreviewBgm(trk.id)}
                            className={`min-h-[42px] px-2.5 py-1.5 rounded-lg border text-left transition-colors ${
                              active
                                ? "bg-blue-50 dark:bg-blue-950/40 border-blue-400 text-blue-800 dark:text-blue-200"
                                : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            <div className="text-[11px] font-semibold truncate flex items-center gap-1">
                              <Music className="w-3 h-3 shrink-0" />
                              <span className="truncate">{trk.nameVi}</span>
                            </div>
                            <div className="text-[10px] opacity-75 truncate">
                              {previewingBgmId === trk.id ? "Đang phát thử..." : trk.moodLabel}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Collapsible Graphic & Audio Settings (Open by default on Desktop, Toggleable on Mobile) */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setAdvancedOpen((v) => !v)}
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100 lg:hidden"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
                <span>Mẫu bán hàng/Tết, Chữ Hook, Vị trí phụ đề & Nhạc</span>
              </span>
              <span className="text-blue-600">{advancedOpen ? "Thu gọn" : "Mở rộng"}</span>
            </button>

            <div className={`${advancedOpen ? "block" : "hidden"} lg:block p-3.5 sm:p-4 space-y-3.5`}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Mẫu đồ họa bán hàng & Lễ Tết
                  </label>
                  <select
                    value={template}
                    onChange={(e) => setTemplate(e.target.value as VideoGraphicTemplate)}
                    className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  >
                    {GRAPHIC_TEMPLATES.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {lang === "vi" ? tpl.labelVi : tpl.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Thẻ giá / Khuyến mãi
                  </label>
                  <input
                    type="text"
                    value={priceTag}
                    onChange={(e) => setPriceTag(e.target.value)}
                    placeholder="VD: CHỈ 149.000đ · FREESHIP"
                    className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Câu Hook mở đầu
                  </label>
                  <input
                    type="text"
                    value={hookHeadline}
                    onChange={(e) => setHookHeadline(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Thanh kêu gọi hành động (CTA)
                  </label>
                  <input
                    type="text"
                    value={ctaFooter}
                    onChange={(e) => setCtaFooter(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                </div>
              </div>

              {/* Subtitle Position & Font Size */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Vị trí phụ đề
                  </label>
                  <select
                    value={subtitlePosition}
                    onChange={(e) => setSubtitlePosition(e.target.value as SubtitlePosition)}
                    className="w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  >
                    <option value="bottom">Dưới đáy (Chuẩn TikTok)</option>
                    <option value="middle">Giữa màn hình</option>
                    <option value="top">Phía trên</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Cỡ chữ phụ đề
                  </label>
                  <select
                    value={subtitleSize}
                    onChange={(e) => setSubtitleSize(e.target.value as SubtitleSize)}
                    className="w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  >
                    <option value="sm">Nhỏ gọn</option>
                    <option value="md">Tiêu chuẩn</option>
                    <option value="lg">Lớn nổi bật</option>
                  </select>
                </div>
              </div>

              {/* Item 2: LUT Color Filter (10 cinematic filters) & Transition Style */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Bộ lọc màu điện ảnh (LUT nội bộ)
                  </label>
                  <select
                    value={colorFilter}
                    onChange={(e) => setColorFilter(e.target.value as VideoColorFilter)}
                    className="w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  >
                    {VIDEO_COLOR_FILTERS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.labelVi}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Hiệu ứng chuyển cảnh
                  </label>
                  <select
                    value={transitionStyle}
                    onChange={(e) => setTransitionStyle(e.target.value as VideoTransitionStyle)}
                    className="w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  >
                    <option value="crossfade">Mờ mượt (Crossfade)</option>
                    <option value="slide-left">Trượt ngang (Slide Left)</option>
                    <option value="zoom-punch">Đẩy Zoom nhịp mạnh</option>
                    <option value="flash-beat">Chớp sáng theo nhịp (Flash Beat)</option>
                  </select>
                </div>
              </div>

              {/* Brand Logo, VietQR Checkout Overlay & Branded Outro (100% Internal) */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap">
                  <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                  <span>{overlayLogoUrl ? "Đổi Logo nổi" : "Chèn Logo nổi"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setOverlayLogoUrl(URL.createObjectURL(f));
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                </label>
                {overlayLogoUrl && (
                  <button
                    type="button"
                    onClick={() => setOverlayLogoUrl(null)}
                    className="text-[11px] text-red-600 hover:underline"
                  >
                    Gỡ Logo
                  </button>
                )}

                <label className="inline-flex items-center gap-1.5 min-h-[38px] text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeQrOverlay}
                    onChange={(e) => setIncludeQrOverlay(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <QrCode className="w-3.5 h-3.5 text-blue-600" />
                  <span>Gắn mã VietQR chốt đơn</span>
                </label>

                <label className="inline-flex items-center gap-1.5 min-h-[38px] text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeBrandOutro}
                    onChange={(e) => setIncludeBrandOutro(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span>Tự chèn Outro thương hiệu cuối video</span>
                </label>
              </div>

              {/* Item 1: In-Browser Mic Studio + Free Vietnamese Browser TTS Preview + Auto-Ducking */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Phòng thu giọng nói & Nhạc nền nội bộ (0đ API)
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoDuckBgm}
                      onChange={(e) => setAutoDuckBgm(e.target.checked)}
                      className="rounded text-blue-600"
                    />
                    <span>Auto-Ducking (tự nhỏ nhạc khi có giọng)</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleMicRecording()}
                    className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                      isRecordingMic
                        ? "bg-red-600 text-white hover:bg-red-700"
                        : "bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800"
                    }`}
                  >
                    {isRecordingMic ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    <span>
                      {isRecordingMic
                        ? `Dừng thu Mic (${formatDurationMmSs(micElapsedSec)})`
                        : "Thu âm trực tiếp bằng Mic"}
                    </span>
                  </button>

                  <select
                    value={voiceTtsLangMode}
                    onChange={(e) => setVoiceTtsLangMode(e.target.value as TtsLanguageMode)}
                    aria-label="Ngôn ngữ giọng đọc AI"
                    className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                  >
                    <option value="auto">Tự động Việt ↔ Anh</option>
                    <option value="vi-VN">Tiếng Việt</option>
                    <option value="en-US">English</option>
                  </select>

                  <button
                    type="button"
                    disabled={isSynthesizingVoice}
                    onClick={() => void handlePreviewBrowserVoice()}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 disabled:opacity-60 rounded-lg whitespace-nowrap"
                  >
                    {isSynthesizingVoice ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isSpeakingPreview ? (
                      <Square className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isSynthesizingVoice
                        ? "Đang tạo giọng AI..."
                        : isSpeakingPreview
                          ? "Dừng nghe giọng AI"
                          : "Tạo & Nghe giọng AI (.WAV)"}
                    </span>
                  </button>

                  <label className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5 text-blue-600" />
                    <span>{voiceAudioName ? voiceAudioName.slice(0, 20) : "Tải file Voice (.MP3)"}</span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={handleAudioUpload}
                      className="hidden"
                    />
                  </label>

                  {voiceAudioUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setVoiceAudioUrl(null);
                        setVoiceAudioName("");
                        setVoicePreviewNotice(null);
                      }}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Gỡ voice
                    </button>
                  )}
                </div>

                {voicePreviewNotice && (
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg px-2.5 py-1.5">
                    {voicePreviewNotice}
                  </div>
                )}

                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeBgm}
                    onChange={(e) => setIncludeBgm(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <Music className="w-3.5 h-3.5 text-slate-400" />
                  <span>Bật nhạc nền hợp âm nội bộ (0đ bản quyền)</span>
                </label>
              </div>
            </div>
          </div>

          {statusError && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>{statusError}</span>
              </div>
              {quotaBlocked && onRequestUpgrade && (
                <button
                  type="button"
                  onClick={onRequestUpgrade}
                  className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg whitespace-nowrap shrink-0"
                >
                  Nâng cấp ngay
                </button>
              )}
            </div>
          )}

          {/* Render Action Row (Mobile full-width 48px CTA + Team Approval + Cancel button) */}
          {submittedApprovalNotice && (
            <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 font-medium">
              {submittedApprovalNotice}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleDownloadSyncedSrt}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Tải .SRT ({formatDurationMmSs(effectiveDurationSec)})</span>
              </button>
              <button
                type="button"
                onClick={handleSubmitToTeamApproval}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 rounded-lg whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Gửi duyệt nhóm</span>
              </button>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap sm:flex-nowrap">
              {rendering && (
                <button
                  type="button"
                  onClick={handleCancelRender}
                  className="min-h-[48px] px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Dừng</span>
                </button>
              )}
              {!rendering && (selectedMode === "photos" || selectedMode === "ai-animate" || selectedMode === "upload-video" || selectedMode === "vn-dubbing") && (
                <button
                  type="button"
                  onClick={() => {
                    setWizardStep(3);
                    void handleRenderMultiAspectBatch();
                  }}
                  className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl whitespace-nowrap shrink-0"
                >
                  <Layers className="w-3.5 h-3.5 text-blue-600" />
                  <span>Xuất 3 khung (9:16·1:1·16:9)</span>
                </button>
              )}
              <button
                type="button"
                disabled={rendering}
                onClick={() => {
                  setWizardStep(3);
                  void handleRenderVideo();
                }}
                className="flex-1 sm:flex-initial min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-70 rounded-xl transition-colors whitespace-nowrap"
              >
                {rendering ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span className="font-mono tabular-nums text-xs sm:text-sm">
                      {progress}% · {renderClockLabel}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>Xuất Video {formatDurationMmSs(effectiveDurationSec)} (-{activeCost} cr)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Instant Live Canvas Preview + Rendered Outputs Library (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Live Frame Preview Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-blue-600" />
                <span>Xem trước khung hình trực tiếp</span>
              </span>
              <span className="font-mono tabular-nums text-[11px] text-slate-500">
                {aspectRatio} · {formatDurationMmSs(effectiveDurationSec)}
              </span>
            </div>
            <div className="flex justify-center bg-slate-950 rounded-xl p-2.5 overflow-hidden">
              <canvas
                ref={previewCanvasRef}
                className={`rounded-lg shadow-md ${
                  aspectRatio === "9:16"
                    ? "h-64 sm:h-72 w-auto"
                    : aspectRatio === "1:1"
                      ? "h-56 sm:h-64 w-auto"
                      : "w-full h-auto max-h-56"
                }`}
              />
            </div>

            {/* Live Spec Summary Chips under Preview (Matches Reference Preview Footer) */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono">
                {aspectRatio}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                {audioMode === "ai-voice" ? `${aiVoicePersona} · ${aiVoiceSpeed}` : audioMode === "text-music" ? "Chữ + nhạc" : "Chỉ có nhạc"}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                Phụ đề: {subtitleVisualStyle}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                {includeBgm ? (customBgmName ? "Nhạc MP3 riêng" : "Có nhạc nền") : "Không nhạc"}
              </span>
            </div>

            {/* AUTO VIDEO THUMBNAIL COVER GENERATOR */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-amber-500" />
                  <span>Ảnh Bìa Thumbnail tự động ({aspectRatio})</span>
                </span>
                <button
                  type="button"
                  disabled={generatingThumb}
                  onClick={() => void handleGenerateAutoThumbnail()}
                  className="min-h-[34px] px-3 py-1 text-[11px] font-semibold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  {generatingThumb ? "Đang tạo..." : "Tạo Ảnh Bìa PNG"}
                </button>
              </div>
              {thumbnailDataUrl && (
                <div className="flex items-center gap-3 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <img
                    src={thumbnailDataUrl}
                    alt="Video Thumbnail Cover"
                    className="w-16 h-16 rounded-md object-cover bg-slate-950 shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      Ảnh bìa chuẩn HD ({aspectRatio})
                    </div>
                    <a
                      href={thumbnailDataUrl}
                      download={`SocialFlow-Thumbnail-${aspectRatio.replace(":", "x")}.png`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Tải ảnh bìa (.PNG)</span>
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Rendered Outputs Library */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600" />
                <span>Video đã xuất ({outputs.length})</span>
              </h3>
              <span className="text-[11px] text-slate-500 font-mono">WebM HD</span>
            </div>

            {outputs.length === 0 ? (
              <div className="py-7 px-4 text-center space-y-2 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                <Play className="w-7 h-7 mx-auto text-slate-400" />
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Sẵn sàng xuất video theo độ dài bạn chọn
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Hỗ trợ xuất từ 3 giây đến 30 phút (hoặc giữ trọn độ dài video tải lên), tải trực tiếp về điện thoại/máy tính.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5 max-h-[460px] overflow-y-auto pr-0.5">
                {outputs.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <video
                      src={item.url}
                      controls
                      playsInline
                      className="w-full max-h-64 bg-black object-contain"
                    />
                    <div className="p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {item.label}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 shrink-0">
                          {item.createdAt}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={item.url}
                          download={`SocialFlow-${item.mode}-${item.durationSec}s.webm`}
                          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Tải .WebM</span>
                        </a>
                        {onScheduleVideoDraft && (
                          <button
                            type="button"
                            onClick={() => {
                              onScheduleVideoDraft(
                                hookHeadline || item.label,
                                `${hookHeadline}\n\n${subtitleScript}\n\n${ctaFooter}`,
                              );
                              setScheduledOutId(item.id);
                            }}
                            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                          >
                            {scheduledOutId === item.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Đã lên lịch</span>
                              </>
                            ) : (
                              <>
                                <CalendarPlus className="w-3.5 h-3.5" />
                                <span>Lên lịch</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* AI SCRIPT GENERATOR MODAL ("Tạo kịch bản bằng AI" — Matches Reference Screenshot #2) */}
      {scriptModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <form
            onSubmit={handleGenerateAiScriptFromModal}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Tạo kịch bản bằng AI
              </h3>
              <button
                type="button"
                onClick={() => setScriptModalOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Chủ đề
                </label>
                <input
                  type="text"
                  required
                  value={modalTopic}
                  onChange={(e) => setModalTopic(e.target.value)}
                  placeholder="VD: Giới thiệu bình giữ nhiệt cho dân văn phòng..."
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Số từ
                </label>
                <input
                  type="number"
                  min={50}
                  max={1200}
                  value={modalWords}
                  onChange={(e) => setModalWords(Math.max(50, Number(e.target.value) || 300))}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Ngữ cảnh
                </label>
                <select
                  value={modalContext}
                  onChange={(e) => setModalContext(e.target.value as ScriptContextTone)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                >
                  <option value="trang-trong">Trang trọng</option>
                  <option value="ban-hang">Bán hàng chốt đơn sôi nổi</option>
                  <option value="ke-chuyen">Kể chuyện gần gũi đời thường</option>
                  <option value="review">Review đánh giá thực tế</option>
                  <option value="kien-thuc">Chia sẻ kiến thức chuyên gia</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Ngôn ngữ
                  </label>
                  <select
                    value={modalLang}
                    onChange={(e) => setModalLang(e.target.value as "vi" | "en")}
                    className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="vi">Tiếng Việt</option>
                    <option value="en">English</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Thời lượng
                  </label>
                  <select
                    value={modalDurationSec}
                    onChange={(e) => setModalDurationSec(Number(e.target.value))}
                    className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value={15}>15 giây</option>
                    <option value={30}>30 giây</option>
                    <option value={60}>1 phút</option>
                    <option value={120}>2 phút</option>
                    <option value={180}>3 phút</option>
                    <option value={300}>5 phút</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setScriptModalOpen(false)}
                className="min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-xl"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 py-2 text-xs font-semibold text-white bg-slate-950 dark:bg-white dark:text-slate-950 hover:opacity-90 rounded-xl"
              >
                Tạo kịch bản
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
