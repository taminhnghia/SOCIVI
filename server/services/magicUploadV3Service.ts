/**
 * SOCIVI V2.3.0-rc.1 — Magic Upload 3.0 & Smart Content Factory (MP24).
 * - Guided 7-step import architecture with reusable import templates.
 * - Fuzzy content code matching (CJ001-01.jpg, CJ001_01.jpg, NX001.jpg) with explicit
 *   confidence indicators and ambiguity flagging (NEVER silently assigns ambiguous media).
 * - Dry-run validation for duplicates, missing assets, unsupported formats, wrong aspect ratios,
 *   missing captions, and invalid dates.
 * - ROAR Coffee Journey 150-content / 450-image acceptance scenario fixture generator
 *   (strictly labeled as dry-run metadata test fixture — never fake uploaded binaries).
 */
import { isAllowedUploadFilename } from "./magicUploadService";
import { ROAR_REQUIRED_HASHTAGS, ROAR_THREE_IMAGE_SPEC } from "./roarCoffeePilot";

export interface ImportTemplateDefinition {
  templateId: string;
  name: string;
  description: string;
  sourceFormats: string[];
  columnMapping: Record<string, string>;
  expectedRatios: string[];
  requiredHashtags: string[];
}

export const REUSABLE_IMPORT_TEMPLATES: readonly ImportTemplateDefinition[] = [
  {
    templateId: "tpl-roar-journey-3img",
    name: "ROAR Coffee Journey (CJ000–CJ150, 3 images)",
    description: "Bilingual VI/EN series with 4:5 hero image and two 1:1 gallery images.",
    sourceFormats: ["xlsx", "csv", "json", "zip"],
    columnMapping: {
      code: "contentCode",
      title: "title",
      caption_vi: "captionVi",
      caption_en: "captionEn",
      media_1: "mediaFilenames[0]",
      media_2: "mediaFilenames[1]",
      media_3: "mediaFilenames[2]",
      schedule_date: "scheduledAt",
      channels: "targetChannels",
    },
    expectedRatios: [ROAR_THREE_IMAGE_SPEC.image01, ROAR_THREE_IMAGE_SPEC.image02, ROAR_THREE_IMAGE_SPEC.image03],
    requiredHashtags: [...ROAR_REQUIRED_HASHTAGS],
  },
  {
    templateId: "tpl-nexo-b2b-standard",
    name: "NEXO B2B Campaign (NX codes)",
    description: "B2B LinkedIn/Facebook bilingual posts with UTM links and approval gate.",
    sourceFormats: ["xlsx", "csv", "json"],
    columnMapping: {
      code: "contentCode",
      title: "title",
      caption_vi: "captionVi",
      caption_en: "captionEn",
      media: "mediaFilenames",
      utm_url: "ctaLink",
      schedule_date: "scheduledAt",
    },
    expectedRatios: ["4:5", "1:1", "1:1"],
    requiredHashtags: ["#NEXOERP"],
  },
  {
    templateId: "tpl-generic-social-csv",
    name: "Generic Multi-Channel Social CSV",
    description: "Standard Buffer/Postiz-friendly post sheet with code, caption, media, date, and channels.",
    sourceFormats: ["csv", "xlsx", "json", "txt"],
    columnMapping: {
      id: "contentCode",
      headline: "title",
      caption: "captionVi",
      image: "mediaFilenames",
      date: "scheduledAt",
      platform: "targetChannels",
    },
    expectedRatios: [],
    requiredHashtags: [],
  },
];

export interface FuzzyMediaMatchResult {
  filename: string;
  normalizedCode: string | null;
  slideIndex: number | null;
  matchedContentCode: string | null;
  confidence: number;
  matchType: "exact" | "normalized" | "fuzzy" | "ambiguous" | "unmatched";
  ambiguous: boolean;
  candidates: Array<{ contentCode: string; confidence: number }>;
  manualReviewRequired: boolean;
}

const CODE_REGEX = /^([A-Za-z]{1,6})[-_\s]?(\d{1,4})(?:[-_\s](0?[1-9]|\d{2}))?/;

function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function diceSimilarity(a: string, b: string): number {
  const s1 = a.toLowerCase();
  const s2 = b.toLowerCase();
  if (s1 === s2) return 1;
  if (s1.length < 2 || s2.length < 2) return 0;
  const bigrams = new Map<string, number>();
  for (let i = 0; i < s1.length - 1; i++) {
    const bg = s1.slice(i, i + 2);
    bigrams.set(bg, (bigrams.get(bg) ?? 0) + 1);
  }
  let overlap = 0;
  for (let i = 0; i < s2.length - 1; i++) {
    const bg = s2.slice(i, i + 2);
    const count = bigrams.get(bg) ?? 0;
    if (count > 0) {
      overlap++;
      bigrams.set(bg, count - 1);
    }
  }
  return (2 * overlap) / (s1.length + s2.length - 2);
}

/**
 * Matches uploaded media filenames against known content codes.
 * Flags ambiguous candidates clearly rather than guessing silently.
 */
export function matchMediaFilenamesFuzzy(
  filenames: string[],
  knownContentCodes: string[],
): FuzzyMediaMatchResult[] {
  const normalizedMap = new Map<string, string>();
  for (const code of knownContentCodes) {
    normalizedMap.set(normalizeCode(code), code);
  }

  return filenames.map((filename) => {
    const base = filename.split(/[/\\]/).pop() || filename;
    const stem = base.replace(/\.[^.]+$/, "");
    const m = stem.match(CODE_REGEX);

    const parsedCode = m ? `${m[1].toUpperCase()}${m[2].padStart(3, "0")}` : null;
    const rawCode = m ? `${m[1].toUpperCase()}${m[2]}` : null;
    const slideIndex = m && m[3] ? Number(m[3]) : null;

    if (rawCode && normalizedMap.has(normalizeCode(rawCode))) {
      const exact = normalizedMap.get(normalizeCode(rawCode))!;
      return {
        filename: base,
        normalizedCode: exact,
        slideIndex,
        matchedContentCode: exact,
        confidence: 1,
        matchType: "exact",
        ambiguous: false,
        candidates: [{ contentCode: exact, confidence: 1 }],
        manualReviewRequired: false,
      };
    }

    if (parsedCode && normalizedMap.has(normalizeCode(parsedCode))) {
      const norm = normalizedMap.get(normalizeCode(parsedCode))!;
      return {
        filename: base,
        normalizedCode: norm,
        slideIndex,
        matchedContentCode: norm,
        confidence: 0.96,
        matchType: "normalized",
        ambiguous: false,
        candidates: [{ contentCode: norm, confidence: 0.96 }],
        manualReviewRequired: false,
      };
    }

    const scored = knownContentCodes
      .map((code) => ({
        contentCode: code,
        confidence: Number(diceSimilarity(stem.replace(/[-_\s]\d+$/, ""), code).toFixed(2)),
      }))
      .filter((c) => c.confidence >= 0.65)
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 3);

    if (scored.length === 0) {
      return {
        filename: base,
        normalizedCode: parsedCode,
        slideIndex,
        matchedContentCode: null,
        confidence: 0,
        matchType: "unmatched",
        ambiguous: false,
        candidates: [],
        manualReviewRequired: true,
      };
    }

    const top = scored[0];
    const second = scored[1];
    const isAmbiguous = Boolean(second && top.confidence - second.confidence < 0.08) || top.confidence < 0.85;

    return {
      filename: base,
      normalizedCode: parsedCode,
      slideIndex,
      matchedContentCode: isAmbiguous ? null : top.contentCode,
      confidence: top.confidence,
      matchType: isAmbiguous ? "ambiguous" : "fuzzy",
      ambiguous: isAmbiguous,
      candidates: scored,
      manualReviewRequired: isAmbiguous,
    };
  });
}

export interface BatchRowValidationInput {
  contentCode: string;
  title?: string;
  captionVi?: string;
  captionEn?: string;
  scheduledAt?: string;
  media?: Array<{ filename: string; aspectRatio?: string }>;
}

export interface BatchValidationIssue {
  row: number;
  contentCode: string;
  severity: "error" | "warning";
  code: string;
  message: string;
}

export interface BatchValidationSummary {
  dryRun: true;
  totalRows: number;
  validRows: number;
  errorRows: number;
  warningRows: number;
  duplicateCodes: string[];
  totalMediaReferenced: number;
  missingAssetRows: number;
  binaryUploadClaimed: false;
  disclosure: string;
  issues: BatchValidationIssue[];
}

export function validateMagicUploadBatch(
  rows: BatchRowValidationInput[],
  options?: {
    expectedRatios?: string[];
    requiredHashtags?: string[];
    maxChunkSize?: number;
  },
): BatchValidationSummary {
  const seen = new Set<string>();
  const duplicateCodes: string[] = [];
  const issues: BatchValidationIssue[] = [];
  let totalMediaReferenced = 0;
  let missingAssetRows = 0;
  const errorRowSet = new Set<number>();
  const warnRowSet = new Set<number>();

  const expectedRatios = options?.expectedRatios ?? [];
  const requiredTags = options?.requiredHashtags ?? [];

  rows.forEach((row, idx) => {
    const rowNum = idx + 1;
    const code = (row.contentCode || "").trim().toUpperCase();
    if (!code) {
      issues.push({ row: rowNum, contentCode: "", severity: "error", code: "MISSING_CODE", message: "Missing contentCode." });
      errorRowSet.add(rowNum);
    } else if (seen.has(code)) {
      duplicateCodes.push(code);
      issues.push({ row: rowNum, contentCode: code, severity: "error", code: "DUPLICATE_CODE", message: `Duplicate contentCode: ${code}.` });
      errorRowSet.add(rowNum);
    } else {
      seen.add(code);
    }

    if (!(row.captionVi || "").trim() && !(row.captionEn || "").trim()) {
      issues.push({ row: rowNum, contentCode: code, severity: "error", code: "MISSING_CAPTION", message: "Both VI and EN captions are empty." });
      errorRowSet.add(rowNum);
    }

    if (row.scheduledAt && Number.isNaN(Date.parse(row.scheduledAt))) {
      issues.push({ row: rowNum, contentCode: code, severity: "error", code: "INVALID_DATE", message: `Invalid scheduledAt date: ${row.scheduledAt}.` });
      errorRowSet.add(rowNum);
    }

    for (const tag of requiredTags) {
      const combined = `${row.captionVi || ""} ${row.captionEn || ""}`.toLowerCase();
      if (!combined.includes(tag.toLowerCase())) {
        issues.push({ row: rowNum, contentCode: code, severity: "warning", code: "MISSING_HASHTAG", message: `Missing required hashtag: ${tag}.` });
        warnRowSet.add(rowNum);
      }
    }

    const media = row.media ?? [];
    totalMediaReferenced += media.length;
    if (media.length === 0) {
      missingAssetRows++;
      issues.push({ row: rowNum, contentCode: code, severity: "warning", code: "MISSING_MEDIA", message: "No media files referenced for this row." });
      warnRowSet.add(rowNum);
    } else {
      media.forEach((m, mi) => {
        if (!isAllowedUploadFilename(m.filename)) {
          issues.push({ row: rowNum, contentCode: code, severity: "error", code: "UNSUPPORTED_FORMAT", message: `Unsupported or unsafe filename: ${m.filename}.` });
          errorRowSet.add(rowNum);
        }
        const expectedRatio = expectedRatios[mi];
        if (expectedRatio && m.aspectRatio && m.aspectRatio !== expectedRatio) {
          issues.push({
            row: rowNum,
            contentCode: code,
            severity: "warning",
            code: "RATIO_MISMATCH",
            message: `Image ${mi + 1} (${m.filename}) has ratio ${m.aspectRatio}; expected ${expectedRatio}.`,
          });
          warnRowSet.add(rowNum);
        }
      });
    }
  });

  return {
    dryRun: true,
    totalRows: rows.length,
    validRows: rows.length - errorRowSet.size,
    errorRows: errorRowSet.size,
    warningRows: warnRowSet.size,
    duplicateCodes,
    totalMediaReferenced,
    missingAssetRows,
    binaryUploadClaimed: false,
    disclosure: "Dry-run metadata validation only. Metadata-only rows are never reported as uploaded binary media files.",
    issues,
  };
}

/**
 * Generates the ROAR Coffee Journey 150-article / 450-image metadata fixture
 * (CJ001–CJ150, 3 images each: 4:5, 1:1, 1:1) for acceptance testing & dry-run verification.
 */
export function generateRoar150AcceptanceFixture(count = 150): {
  rows: BatchRowValidationInput[];
  contentCodes: string[];
  mediaFilenames: string[];
  chunkSize: number;
  totalChunks: number;
  metadataOnlyFixture: true;
} {
  const safeCount = Math.min(151, Math.max(1, Math.round(count)));
  const rows: BatchRowValidationInput[] = [];
  const contentCodes: string[] = [];
  const mediaFilenames: string[] = [];
  const baseMs = Date.UTC(2027, 0, 1, 2, 0, 0); // 09:00 Asia/Ho_Chi_Minh

  for (let i = 1; i <= safeCount; i++) {
    const code = `CJ${String(i).padStart(3, "0")}`;
    const dayOffset = Math.floor((i - 1) / 2);
    const slotHour = (i - 1) % 2 === 0 ? 0 : 7 * 3600_000; // 2 posts/day
    const media = [
      { filename: `${code}-01.jpg`, aspectRatio: "4:5" },
      { filename: `${code}-02.jpg`, aspectRatio: "1:1" },
      { filename: `${code}-03.jpg`, aspectRatio: "1:1" },
    ];
    contentCodes.push(code);
    mediaFilenames.push(...media.map((m) => m.filename));
    rows.push({
      contentCode: code,
      title: `ROAR Coffee Journey #${String(i).padStart(3, "0")}`,
      captionVi: `Hành trình cà phê tập ${i}: khám phá hương vị rang mộc chuẩn bản lĩnh cùng ROAR. #ROARCoffee #CaPheRangMoc`,
      captionEn: `Coffee Journey #${i}: discover authentic single-origin craft roasted by ROAR. #ROARCoffee #CaPheRangMoc`,
      scheduledAt: new Date(baseMs + dayOffset * 86_400_000 + slotHour).toISOString(),
      media,
    });
  }

  const chunkSize = 25;
  return {
    rows,
    contentCodes,
    mediaFilenames,
    chunkSize,
    totalChunks: Math.ceil(rows.length / chunkSize),
    metadataOnlyFixture: true,
  };
}
