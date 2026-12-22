// Shared auto-language detection & bilingual segmentation for Vietnamese (vi-VN) and English (en-US) TTS.
// Pure TypeScript — safe for both Node.js (server.ts) and browser clients.

export type TtsLanguageCode = "vi-VN" | "en-US";
export type TtsLanguageMode = "auto" | TtsLanguageCode;

export interface TtsLanguageSegment {
  lang: TtsLanguageCode;
  text: string;
}

const VI_DIACRITIC_CHAR_REGEX =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const EN_STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "to",
  "of",
  "in",
  "on",
  "at",
  "by",
  "as",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "and",
  "or",
  "but",
  "for",
  "with",
  "this",
  "that",
  "these",
  "those",
  "from",
  "have",
  "has",
  "had",
  "will",
  "would",
  "should",
  "could",
  "can",
  "cannot",
  "not",
  "your",
  "our",
  "their",
  "they",
  "them",
  "you",
  "we",
  "she",
  "he",
  "his",
  "her",
  "its",
  "what",
  "when",
  "where",
  "which",
  "who",
  "how",
  "why",
  "about",
  "into",
  "over",
  "after",
  "before",
  "under",
  "between",
  "through",
  "during",
  "today",
  "tomorrow",
  "yesterday",
  "news",
  "breaking",
  "report",
  "reports",
  "market",
  "markets",
  "world",
  "global",
  "business",
  "economy",
  "technology",
  "welcome",
  "hello",
  "please",
  "thank",
  "thanks",
  "just",
  "only",
  "more",
  "most",
  "very",
  "also",
  "because",
  "here",
  "there",
  "new",
  "now",
  "out",
  "all",
  "some",
  "many",
  "much",
  "every",
  "first",
  "second",
  "last",
  "next",
  "best",
  "good",
  "great",
  "make",
  "makes",
  "made",
  "get",
  "gets",
  "time",
  "year",
  "years",
  "people",
  "company",
  "companies",
  "product",
  "products",
  "price",
  "order",
  "click",
  "watch",
  "learn",
  "discover",
  "start",
  "using",
  "without",
]);

const VI_ASCII_SINGLE_WORDS = new Set([
  "khong",
  "nhung",
  "nguoi",
  "cua",
  "trong",
  "cho",
  "ngay",
  "hom",
  "chao",
  "minh",
  "nha",
  "nhe",
  "nhieu",
  "duoc",
  "phai",
  "muon",
  "biet",
  "xem",
  "ban",
  "hang",
  "gia",
  "don",
  "khach",
  "san",
  "pham",
  "thuong",
  "hieu",
  "chat",
  "luong",
  "thong",
  "bao",
  "tin",
  "tuc",
  "kinh",
  "doanh",
  "chieu",
  "sang",
  "toi",
  "tuan",
  "thang",
  "nam",
  "viet",
  "moi",
  "nay",
  "kia",
  "day",
  "vay",
  "thoi",
  "het",
  "chi",
  "rat",
  "cung",
  "van",
  "dang",
  "se",
  "da",
  "cac",
  "tat",
]);

const VI_ASCII_PHRASE_REGEX =
  /\b(xin chao|ca phe|viet nam|hom nay|cam on|chao mung|san pham|khach hang|uu dai|chot don|dat hang|mien phi|giao hang|chia se|bi quyet|nguyen lieu|chat luong|thuong hieu|thong bao|tin tuc|kinh doanh|tu van|bao gia|don hang|rang moc|sai gon|ha noi|da nang|cac ban|ca nha|tat ca|ban hang|gia chi|ngay hom nay)\b/gi;

/**
 * Accurately detects whether a sentence/paragraph is Vietnamese or English.
 * Handles:
 * - Diacritic Vietnamese (including mixed tech terms like "AI", "TikTok", "Marketing")
 * - Pure English (including English sentences that mention a Vietnamese proper noun like "Hà Nội" or "Phở")
 * - Unaccented ASCII Vietnamese ("Xin chao cac ban hom nay...")
 */
export function detectSentenceLanguage(rawText: string): TtsLanguageCode {
  const text = rawText.trim();
  if (!text) return "vi-VN";

  const tokens = text
    .split(/[^a-zA-ZÀ-ỹ0-9']+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0 && !/^\d+$/.test(w));

  if (tokens.length === 0) return "vi-VN";

  let viDiacriticWords = 0;
  let enStopCount = 0;
  let viAsciiWordCount = 0;

  for (const token of tokens) {
    if (VI_DIACRITIC_CHAR_REGEX.test(token)) {
      viDiacriticWords += 1;
    } else {
      const lower = token.toLowerCase();
      if (EN_STOP_WORDS.has(lower)) enStopCount += 1;
      if (VI_ASCII_SINGLE_WORDS.has(lower)) viAsciiWordCount += 1;
    }
  }

  const viPhraseMatches = text.match(VI_ASCII_PHRASE_REGEX)?.length ?? 0;

  // Case 1: Strong Vietnamese diacritics present
  if (viDiacriticWords >= 2) {
    // Override to English if English stop-words strongly dominate (e.g. English sentence mentioning "Hà Nội" / "Hồ Chí Minh")
    if (enStopCount >= 4 && enStopCount >= viDiacriticWords * 2) {
      return "en-US";
    }
    return "vi-VN";
  }

  // Case 2: Exactly 1 Vietnamese diacritic word (could be short Vietnamese "Xin chào!" or English "Welcome to Hà Nội today")
  if (viDiacriticWords === 1) {
    if (enStopCount >= 2 && tokens.length >= 4) {
      return "en-US";
    }
    return "vi-VN";
  }

  // Case 3: No Vietnamese diacritics — distinguish English vs unaccented Vietnamese
  const viAsciiScore = viPhraseMatches * 3 + viAsciiWordCount;
  const enScore = enStopCount * 1.5;

  if (viPhraseMatches >= 1 && viAsciiScore > enScore) {
    return "vi-VN";
  }
  if (viAsciiWordCount >= 3 && viAsciiWordCount > enStopCount * 1.5) {
    return "vi-VN";
  }

  return "en-US";
}

/**
 * Splits a text into language-homogeneous runs so pure Vietnamese or pure English
 * articles stay 1 single segment, while bilingual Vietnamese + English articles
 * switch seamlessly between vi-VN and en-US per sentence/paragraph.
 */
export function splitIntoLanguageSegments(
  rawText: string,
  mode: TtsLanguageMode = "auto",
  maxSegments = 6,
): TtsLanguageSegment[] {
  const cleaned = rawText
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!cleaned) return [];

  if (mode === "vi-VN" || mode === "en-US") {
    return [{ lang: mode, text: cleaned }];
  }

  // Split by newlines, sentence-ending punctuation, colons, or em-dashes
  // (adjacent chunks with the same language are merged right back together below)
  const rawUnits = cleaned
    .split(/(?<=[.!?…。！？:])\s+|\s+[—–]\s+|\n+/)
    .map((u) => u.trim())
    .filter(Boolean);

  const units = rawUnits.length > 0 ? rawUnits : [cleaned];

  const merged: TtsLanguageSegment[] = [];
  for (const unit of units) {
    const lang = detectSentenceLanguage(unit);
    const prev = merged[merged.length - 1];
    if (prev && prev.lang === lang) {
      prev.text = `${prev.text} ${unit}`;
    } else {
      merged.push({ lang, text: unit });
    }
  }

  // If too many alternating switches, cap cleanly by folding trailing runs into the last segment
  if (merged.length > maxSegments) {
    const head = merged.slice(0, maxSegments - 1);
    const tailText = merged
      .slice(maxSegments - 1)
      .map((s) => s.text)
      .join(" ");
    head.push({
      lang: detectSentenceLanguage(tailText),
      text: tailText,
    });
    return head;
  }

  return merged;
}

export function getUniqueLanguages(segments: TtsLanguageSegment[]): TtsLanguageCode[] {
  const seen = new Set<TtsLanguageCode>();
  for (const s of segments) seen.add(s.lang);
  return Array.from(seen);
}

export function formatDetectedLanguagesLabel(
  langs: TtsLanguageCode[],
  uiLang: "vi" | "en" = "vi",
): string {
  const hasVi = langs.includes("vi-VN");
  const hasEn = langs.includes("en-US");
  if (hasVi && hasEn) {
    return uiLang === "vi"
      ? "Song ngữ (Tiếng Việt + English)"
      : "Bilingual (Vietnamese + English)";
  }
  if (hasEn) return "English (en-US)";
  return "Tiếng Việt (vi-VN)";
}
