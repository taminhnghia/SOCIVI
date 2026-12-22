// Unified Studio AI TTS client with automatic Vietnamese/English language detection
// and graceful per-sentence browser Web Speech API fallback when offline or unconfigured.

import {
  formatDetectedLanguagesLabel,
  getUniqueLanguages,
  splitIntoLanguageSegments,
  type TtsLanguageCode,
  type TtsLanguageMode,
} from "./ttsLanguageDetect";

export type StudioVoiceName = "Kore" | "Zephyr" | "Puck" | "Charon" | "Fenrir";

export interface SmartTtsRequest {
  scriptText: string;
  voiceName?: StudioVoiceName;
  style?: string;
  ttsLanguage?: TtsLanguageMode;
  playbackRate?: number;
  uiLang?: "vi" | "en";
  autoPlay?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export interface SmartTtsResult {
  ok: boolean;
  engine: "studio_ai_wav" | "cloud_neural_mp3" | "browser_fallback";
  audioDataUrl?: string;
  fileExtension?: "wav" | "mp3";
  voiceName: StudioVoiceName;
  detectedLanguages: TtsLanguageCode[];
  notice: string;
  error?: string;
}

let activeAudioEl: HTMLAudioElement | null = null;
let activePlaySessionId = 0;

export function mapVoiceProfileToStudioVoice(profileIdOrLabel: string): StudioVoiceName {
  const lower = profileIdOrLabel.toLowerCase();
  if (lower === "kore" || lower === "zephyr" || lower === "puck" || lower === "charon" || lower === "fenrir") {
    return (lower.charAt(0).toUpperCase() + lower.slice(1)) as StudioVoiceName;
  }
  if (lower.includes("review_upbeat") || lower.includes("sôi nổi") || lower.includes("nữ trẻ") || lower.includes("vlog")) {
    return "Zephyr";
  }
  if (lower.includes("story_warm") || lower.includes("trầm ấm") || lower.includes("kể chuyện") || lower.includes("phân tích")) {
    return "Charon";
  }
  if (lower.includes("flash_cta") || lower.includes("chốt đơn") || lower.includes("năng động")) {
    return "Puck";
  }
  if (lower.includes("mạnh mẽ") || lower.includes("tin cậy") || lower.includes("nam")) {
    return "Fenrir";
  }
  if (lower.includes("expert_news") || lower.includes("daily_chill") || lower.includes("tin tức") || lower.includes("nữ")) {
    return "Kore";
  }
  return "Kore";
}

export function stopSmartTts(): void {
  activePlaySessionId += 1;
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
      activeAudioEl.src = "";
    } catch {
      // ignore cleanup error
    }
    activeAudioEl = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore cleanup error
    }
  }
}

async function loadBrowserVoicesReady(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return existing;
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.onvoiceschanged = finish;
    window.setTimeout(finish, 500);
  });
}

function pickStrictBrowserVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: TtsLanguageCode,
): SpeechSynthesisVoice | null {
  const prefix = targetLang === "vi-VN" ? "vi" : "en";
  const matching = voices.filter((v) =>
    v.lang.toLowerCase().replace("_", "-").startsWith(prefix),
  );
  if (matching.length === 0) return null;

  if (targetLang === "vi-VN") {
    return (
      matching.find((v) => /google|hoaimy|namminh|linh|an|natural/i.test(v.name)) ||
      matching.find((v) => v.lang.toLowerCase() === "vi-vn") ||
      matching[0]
    );
  }
  return (
    matching.find((v) => /google us|aria|jenny|samantha|natural|guy/i.test(v.name)) ||
    matching.find((v) => v.lang.toLowerCase() === "en-us") ||
    matching[0]
  );
}

async function playWithBrowserAutoLangFallback(
  req: SmartTtsRequest,
  voiceName: StudioVoiceName,
  sessionId: number,
  fallbackReason?: string,
): Promise<SmartTtsResult> {
  const uiLang = req.uiLang || "vi";
  const segments = splitIntoLanguageSegments(req.scriptText, req.ttsLanguage || "auto", 16);
  const detectedLanguages = getUniqueLanguages(segments);
  const langLabel = formatDetectedLanguagesLabel(detectedLanguages, uiLang);

  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    const err =
      uiLang === "vi"
        ? "Trình duyệt không hỗ trợ phát giọng nói dự phòng và máy chủ TTS đang tạm bận."
        : "Browser fallback speech is unavailable and the TTS server is currently unreachable.";
    req.onError?.(err);
    return {
      ok: false,
      engine: "browser_fallback",
      voiceName,
      detectedLanguages,
      notice: err,
      error: err,
    };
  }

  window.speechSynthesis.cancel();
  const voices = await loadBrowserVoicesReady();
  if (sessionId !== activePlaySessionId) {
    return {
      ok: true,
      engine: "browser_fallback",
      voiceName,
      detectedLanguages,
      notice: "",
    };
  }

  const presetMap: Record<StudioVoiceName, { rate: number; pitch: number }> = {
    Kore: { rate: 1.0, pitch: 1.04 },
    Zephyr: { rate: 1.06, pitch: 1.1 },
    Puck: { rate: 1.05, pitch: 0.95 },
    Charon: { rate: 0.94, pitch: 0.86 },
    Fenrir: { rate: 0.98, pitch: 0.9 },
  };
  const preset = presetMap[voiceName] || presetMap.Kore;
  const clampedRate = Math.min(1.5, Math.max(0.7, req.playbackRate ?? preset.rate));

  let missingViVoice = false;
  const utterances = segments.map((seg) => {
    const u = new SpeechSynthesisUtterance(seg.text);
    u.lang = seg.lang;
    u.rate = clampedRate;
    u.pitch = preset.pitch;
    const matched = pickStrictBrowserVoice(voices, seg.lang);
    if (matched) {
      u.voice = matched;
    } else if (seg.lang === "vi-VN") {
      missingViVoice = true;
    }
    return u;
  });

  if (utterances.length > 0) {
    utterances[0].onstart = () => {
      if (sessionId === activePlaySessionId) req.onStart?.();
    };
    const last = utterances[utterances.length - 1];
    last.onend = () => {
      if (sessionId === activePlaySessionId) req.onEnd?.();
    };
    last.onerror = () => {
      if (sessionId === activePlaySessionId) req.onEnd?.();
    };
    req.onStart?.();
    for (const u of utterances) {
      window.speechSynthesis.speak(u);
    }
  }

  const notice = missingViVoice
    ? uiLang === "vi"
      ? `Đang dùng chế độ dự phòng trình duyệt (${langLabel}), thiết bị chưa cài gói giọng Tiếng Việt offline.${fallbackReason ? ` (${fallbackReason})` : ""}`
      : `Using browser fallback (${langLabel}), no local Vietnamese voice is installed on this device.`
    : uiLang === "vi"
      ? `Đang đọc dự phòng theo từng câu: ${langLabel} (${voiceName}).`
      : `Playing sentence-matched browser fallback: ${langLabel} (${voiceName}).`;

  return {
    ok: true,
    engine: "browser_fallback",
    voiceName,
    detectedLanguages,
    notice,
  };
}

/**
 * Synthesizes studio-grade WAV audio via /api/ai/tts-dub (auto-detecting Vietnamese,
 * English, or bilingual segments on the server) and plays it directly.
 * Falls back to sentence-level auto-language browser speech ONLY if the server
 * endpoint is unavailable or unconfigured.
 */
export async function synthesizeAndPlaySmartTts(
  req: SmartTtsRequest,
): Promise<SmartTtsResult> {
  const uiLang = req.uiLang || "vi";
  const text = req.scriptText.trim();
  const voiceName: StudioVoiceName = req.voiceName || "Kore";
  const ttsLanguage: TtsLanguageMode = req.ttsLanguage || "auto";

  stopSmartTts();
  const sessionId = activePlaySessionId;

  if (text.length < 2) {
    const err =
      uiLang === "vi"
        ? "Vui lòng nhập nội dung văn bản cần đọc."
        : "Please enter text to read aloud.";
    req.onError?.(err);
    return {
      ok: false,
      engine: "studio_ai_wav",
      voiceName,
      detectedLanguages: ["vi-VN"],
      notice: err,
      error: err,
    };
  }

  try {
    const response = await fetch("/api/ai/tts-dub", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scriptText: text,
        voiceName,
        style:
          req.style ||
          "Natural, expressive, crystal-clear studio narration with smooth pacing",
        ttsLanguage,
      }),
    });

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return playWithBrowserAutoLangFallback(req, voiceName, sessionId, "static host");
    }

    const data = (await response.json()) as {
      audioBase64?: string;
      mimeType?: string;
      voiceName?: StudioVoiceName;
      mode?: string;
      detectedLanguages?: TtsLanguageCode[];
      segmentCount?: number;
      message?: string;
      error?: string;
    };

    if (!response.ok) {
      // Fall back cleanly if server returned a transient upstream error so user still hears correct language
      return playWithBrowserAutoLangFallback(
        req,
        voiceName,
        sessionId,
        data.error || `HTTP ${response.status}`,
      );
    }

    if (data.mode === "browser_tts" || !data.audioBase64) {
      return playWithBrowserAutoLangFallback(req, voiceName, sessionId, data.message);
    }

    if (sessionId !== activePlaySessionId) {
      return {
        ok: true,
        engine: "studio_ai_wav",
        voiceName: data.voiceName || voiceName,
        detectedLanguages: data.detectedLanguages || ["vi-VN"],
        notice: "",
      };
    }

    const mimeType = data.mimeType || "audio/wav";
    const audioDataUrl = `data:${mimeType};base64,${data.audioBase64}`;
    const detectedLanguages: TtsLanguageCode[] =
      Array.isArray(data.detectedLanguages) && data.detectedLanguages.length > 0
        ? data.detectedLanguages
        : getUniqueLanguages(splitIntoLanguageSegments(text, ttsLanguage));

    const langLabel = formatDetectedLanguagesLabel(detectedLanguages, uiLang);

    if (req.autoPlay !== false && typeof Audio !== "undefined") {
      const audio = new Audio(audioDataUrl);
      activeAudioEl = audio;
      if (req.playbackRate && Number.isFinite(req.playbackRate)) {
        audio.playbackRate = Math.min(1.5, Math.max(0.7, req.playbackRate));
      }
      audio.onplay = () => {
        if (sessionId === activePlaySessionId) req.onStart?.();
      };
      audio.onended = () => {
        if (sessionId === activePlaySessionId) {
          activeAudioEl = null;
          req.onEnd?.();
        }
      };
      audio.onerror = () => {
        if (sessionId === activePlaySessionId) {
          activeAudioEl = null;
          req.onEnd?.();
        }
      };
      try {
        await audio.play();
      } catch {
        // Autoplay may be blocked in rare iframe contexts — user still has <audio controls>
        req.onEnd?.();
      }
    }

    const isMp3 = mimeType.toLowerCase().includes("mpeg") || mimeType.toLowerCase().includes("mp3");
    const fileExtension: "wav" | "mp3" = isMp3 ? "mp3" : "wav";
    const engine = isMp3 ? "cloud_neural_mp3" : "studio_ai_wav";
    const extBadge = isMp3 ? ".MP3" : ".WAV";

    const notice =
      uiLang === "vi"
        ? `Giọng đọc Cloud AI (${extBadge}) · Tự nhận diện: ${langLabel}`
        : `Cloud AI Voice (${extBadge}) · Auto-detected: ${langLabel}`;

    return {
      ok: true,
      engine,
      audioDataUrl,
      fileExtension,
      voiceName: data.voiceName || voiceName,
      detectedLanguages,
      notice,
    };
  } catch {
    return playWithBrowserAutoLangFallback(req, voiceName, sessionId, "offline");
  }
}
