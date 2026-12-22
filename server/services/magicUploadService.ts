/**
 * SOCIVI V2.0 — Security-Hardened Magic Upload & Portable Content Package Engine.
 * - Guards against ZIP bombs, path traversal, executable files, oversized payloads, and SSRF URLs.
 * - Supports DOCX safe XML text extraction, semantic duplicate detection (Jaccard),
 *   multi-image matching (e.g., 3 images per content code: CJ001_1.jpg, CJ001_2.jpg, CJ001_3.jpg),
 *   language detection (VI/EN), and portable versioned `campaign.socivi.zip` import/export.
 * - Never includes credentials, tokens, or secrets in exported packages.
 * - Never executes imported document content.
 */
import crypto from "crypto";
import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";
import {
  defaultPlatformStore,
  type ContentMasterItem,
  type WorkspacePlatformStore,
} from "../persistence/workspacePlatformStore";
import { isSafeOutboundUrl } from "../workflows/nodeRegistry";
import { detectContentCode, executeBulkImport } from "./bulkImportService";

export const MAGIC_UPLOAD_LIMITS = {
  maxPayloadBytes: 25 * 1024 * 1024, // 25 MB compressed/raw upload limit
  maxZipEntries: 200,
  maxUncompressedBytes: 50 * 1024 * 1024, // 50 MB total uncompressed limit
  maxCompressionRatio: 100, // reject obvious ZIP bombs
} as const;

const FORBIDDEN_EXTENSIONS = new Set([
  ".exe",
  ".bat",
  ".cmd",
  ".sh",
  ".ps1",
  ".js",
  ".mjs",
  ".cjs",
  ".php",
  ".py",
  ".rb",
  ".dll",
  ".so",
  ".msi",
  ".apk",
  ".html",
  ".htm",
  ".svg",
]);

export function hasPathTraversal(entryPath: string): boolean {
  const normalized = entryPath.replace(/\\/g, "/");
  if (normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized)) return true;
  if (normalized.includes("\0")) return true;
  return normalized.split("/").some((segment) => segment === "..");
}

export function isAllowedUploadFilename(filename: string): boolean {
  if (!filename || hasPathTraversal(filename)) return false;
  const lower = filename.toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  if (dotIdx < 0) return true;
  const ext = lower.slice(dotIdx);
  return !FORBIDDEN_EXTENSIONS.has(ext);
}

/**
 * Safely unpacks a ZIP buffer after validating payload size, entry count,
 * path traversal, forbidden extensions, total uncompressed size, and compression ratio.
 */
export function safeUnzipBuffer(compressed: Uint8Array): Record<string, Uint8Array> {
  if (compressed.byteLength > MAGIC_UPLOAD_LIMITS.maxPayloadBytes) {
    throw new Error(`Upload exceeds maximum allowed size (${MAGIC_UPLOAD_LIMITS.maxPayloadBytes} bytes).`);
  }
  const entries = unzipSync(compressed);
  const names = Object.keys(entries);
  if (names.length > MAGIC_UPLOAD_LIMITS.maxZipEntries) {
    throw new Error(`ZIP exceeds maximum allowed entries (${MAGIC_UPLOAD_LIMITS.maxZipEntries}).`);
  }
  let totalUncompressed = 0;
  for (const name of names) {
    if (hasPathTraversal(name)) {
      throw new Error(`Unsafe ZIP entry path rejected (path traversal): ${name}`);
    }
    if (!name.endsWith("/") && !isAllowedUploadFilename(name)) {
      throw new Error(`Forbidden file type in ZIP package: ${name}`);
    }
    totalUncompressed += entries[name].byteLength;
    if (totalUncompressed > MAGIC_UPLOAD_LIMITS.maxUncompressedBytes) {
      throw new Error("ZIP exceeds maximum uncompressed size limit (ZIP bomb guard).");
    }
  }
  const ratio = compressed.byteLength > 0 ? totalUncompressed / compressed.byteLength : 0;
  if (totalUncompressed > 1024 * 1024 && ratio > MAGIC_UPLOAD_LIMITS.maxCompressionRatio) {
    throw new Error(`ZIP compression ratio ${ratio.toFixed(1)}x exceeds safe limit (ZIP bomb guard).`);
  }
  return entries;
}

/** Extracts plain text from a DOCX ZIP buffer (word/document.xml) without executing anything. */
export function extractDocxPlainText(base64Data: string): string {
  const bytes = new Uint8Array(Buffer.from(base64Data, "base64"));
  const entries = safeUnzipBuffer(bytes);
  const docXml = entries["word/document.xml"];
  if (!docXml) {
    throw new Error("Invalid DOCX archive: missing word/document.xml.");
  }
  const rawXml = strFromU8(docXml);
  return rawXml
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s+/g, "\n")
    .trim();
}

/** Heuristic VI/EN language detection for ingested captions. */
export function detectLanguage(text: string): "vi" | "en" | "mixed" {
  const viMatches = (text.match(/[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/gi) ?? []).length;
  if (viMatches >= 2) return "vi";
  const enWords = (text.match(/\b(the|and|for|with|coffee|your|from|this|our|how)\b/gi) ?? []).length;
  if (enWords >= 2) return "en";
  return viMatches > 0 ? "vi" : "mixed";
}

function tokenize(text: string): Set<string> {
  return new Set(
    String(text || "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]+/gu, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 3),
  );
}

export function computeSemanticSimilarity(a: string, b: string): number {
  const sa = tokenize(a);
  const sb = tokenize(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let inter = 0;
  for (const tok of sa) {
    if (sb.has(tok)) inter += 1;
  }
  return inter / (sa.size + sb.size - inter);
}

export function findSemanticDuplicates(
  candidateText: string,
  existingItems: Array<{ contentCode: string; title: string; captionVi: string }>,
  threshold = 0.72,
): Array<{ contentCode: string; similarity: number }> {
  const matches: Array<{ contentCode: string; similarity: number }> = [];
  for (const item of existingItems) {
    const score = computeSemanticSimilarity(candidateText, `${item.title} ${item.captionVi}`);
    if (score >= threshold) {
      matches.push({ contentCode: item.contentCode, similarity: Number(score.toFixed(2)) });
    }
  }
  return matches.sort((a, b) => b.similarity - a.similarity);
}

/** Matches all workspace media assets belonging to a content code (e.g., CJ001_1.jpg, CJ001_2.jpg, CJ001_3.jpg). */
export function matchMediaByContentCode(
  workspaceId: string,
  contentCode: string,
  store: WorkspacePlatformStore = defaultPlatformStore,
): string[] {
  const bucket = store.ensureWorkspace(workspaceId);
  const codeUpper = contentCode.toUpperCase();
  const pattern = new RegExp(`(^|[^A-Z0-9])${codeUpper}([^A-Z0-9]|$)`, "i");
  return bucket.mediaAssets
    .filter((asset) => pattern.test(asset.filename) || asset.tags.some((t) => t.toUpperCase() === codeUpper))
    .map((asset) => asset.assetId);
}

export function autoLinkMultiImagePackages(
  workspaceId: string,
  store: WorkspacePlatformStore = defaultPlatformStore,
): { updatedItems: number; totalLinks: number } {
  const bucket = store.ensureWorkspace(workspaceId);
  let updatedItems = 0;
  let totalLinks = 0;
  for (const item of bucket.contentItems) {
    const matched = matchMediaByContentCode(workspaceId, item.contentCode, store);
    if (matched.length > 0) {
      const merged = Array.from(new Set([...item.matchedMediaIds, ...matched]));
      if (merged.length !== item.matchedMediaIds.length) {
        item.matchedMediaIds = merged;
        updatedItems += 1;
      }
      totalLinks += merged.length;
      for (const assetId of merged) {
        const asset = bucket.mediaAssets.find((a) => a.assetId === assetId);
        if (asset && !asset.usedByContentIds.includes(item.id)) {
          asset.usedByContentIds.push(item.id);
        }
      }
    }
  }
  store.persist();
  return { updatedItems, totalLinks };
}

export function classifyUploadedFile(fileName: string): {
  allowed: boolean;
  classification: "image" | "video" | "audio" | "spreadsheet" | "document" | "package" | "text" | "rejected";
  detectedContentCode: string | null;
} {
  if (!isAllowedUploadFilename(fileName)) {
    return { allowed: false, classification: "rejected", detectedContentCode: null };
  }
  const lower = fileName.toLowerCase();
  let classification: "image" | "video" | "audio" | "spreadsheet" | "document" | "package" | "text" = "text";
  if (/\.(png|jpe?g|webp|gif)$/.test(lower)) classification = "image";
  else if (/\.(mp4|mov|webm|mkv)$/.test(lower)) classification = "video";
  else if (/\.(mp3|wav|m4a|aac)$/.test(lower)) classification = "audio";
  else if (/\.(xlsx|xls|csv)$/.test(lower)) classification = "spreadsheet";
  else if (/\.(docx|pdf)$/.test(lower)) classification = "document";
  else if (lower.endsWith(".zip")) classification = "package";
  return {
    allowed: true,
    classification,
    detectedContentCode: detectContentCode(fileName),
  };
}

export const MAGIC_UPLOAD_STAGES = [
  "upload",
  "detect",
  "map",
  "validate",
  "preview",
  "confirm",
  "schedule",
] as const;

export type MagicUploadStage = (typeof MAGIC_UPLOAD_STAGES)[number];

/**
 * Parses common campaign filename variants:
 * - CJ001-01.jpg, CJ001-02.jpg, CJ001-03.jpg
 * - CJ001_1.jpg, CJ001_2.jpg, CJ001_3.jpg
 * - RWM001-video.mp4
 * - NX001-cover.png
 */
export function parseMediaFilenameVariant(fileName: string): {
  contentCode: string | null;
  role: "cover" | "video" | "slide" | "asset";
  slotIndex: number | null;
  recommendedAspectRatio: "4:5" | "1:1" | "9:16";
} {
  const base = fileName.split("/").pop() || fileName;
  const code = detectContentCode(base);
  const lower = base.toLowerCase();

  if (/(?:[-_])cover\.[a-z0-9]+$/.test(lower)) {
    return { contentCode: code, role: "cover", slotIndex: 1, recommendedAspectRatio: "4:5" };
  }
  if (/(?:[-_])video\.(mp4|mov|webm|mkv)$/.test(lower) || /\.(mp4|mov|webm|mkv)$/.test(lower)) {
    return { contentCode: code, role: "video", slotIndex: null, recommendedAspectRatio: "9:16" };
  }
  const slotMatch = lower.match(/(?:[-_])0?(\d{1,2})\.(png|jpe?g|webp|gif)$/);
  if (slotMatch) {
    const idx = Number(slotMatch[1]);
    return {
      contentCode: code,
      role: "slide",
      slotIndex: idx,
      // ROAR / SOCIVI V2.1 3-image pack rule: Image 01 = 4:5, Image 02 & 03 = 1:1
      recommendedAspectRatio: idx === 1 ? "4:5" : "1:1",
    };
  }
  return { contentCode: code, role: "asset", slotIndex: null, recommendedAspectRatio: "4:5" };
}

export function validateSafeExternalImportUrl(rawUrl: string): { ok: boolean; reason?: string } {
  if (!isSafeOutboundUrl(rawUrl)) {
    return { ok: false, reason: "Blocked unsafe or private network URL (SSRF protection)." };
  }
  return { ok: true };
}

// ─── Portable SOCIVI Content Package (`campaign.socivi.zip`) ───────────────
export interface SociviContentPackageManifest {
  format: "socivi.content-package";
  schemaVersion: "2.0";
  exportedAt: string;
  workspaceId: string;
  campaign: string;
  counts: {
    contentItems: number;
    brands: number;
    workflows: number;
    mediaRefs: number;
  };
  checksums: Record<string, string>;
  secretsIncluded: false;
}

function sha256Hex(data: Uint8Array): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

/** Strips any key/token/secret-looking fields before writing package JSON. */
function redactSecretsDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactSecretsDeep);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (/(secret|token|apikey|api_key|password|credential|authorization)/i.test(k)) continue;
      out[k] = redactSecretsDeep(v);
    }
    return out;
  }
  return value;
}

export function exportSociviContentPackage(
  workspaceId: string,
  campaignFilter?: string,
  store: WorkspacePlatformStore = defaultPlatformStore,
): { fileName: string; manifest: SociviContentPackageManifest; base64Zip: string } {
  const bucket = store.ensureWorkspace(workspaceId);
  const items: ContentMasterItem[] = campaignFilter
    ? bucket.contentItems.filter((c) => c.campaign === campaignFilter)
    : bucket.contentItems;

  const masterBytes = strToU8(JSON.stringify(redactSecretsDeep(items), null, 2));
  const brandBytes = strToU8(JSON.stringify(redactSecretsDeep(bucket.brands), null, 2));
  const wfBytes = strToU8(JSON.stringify(redactSecretsDeep(bucket.workflows), null, 2));
  const scheduleBytes = strToU8(
    JSON.stringify(
      items
        .filter((i) => i.scheduledAt)
        .map((i) => ({
          contentCode: i.contentCode,
          scheduledAt: i.scheduledAt,
          timezone: i.timezone,
          channels: i.targetChannels,
        })),
      null,
      2,
    ),
  );
  const captionsObj = Object.fromEntries(
    items.map((i) => [i.contentCode, { vi: i.captionVi, en: i.captionEn }]),
  );
  const captionsBytes = strToU8(JSON.stringify(captionsObj, null, 2));
  const promptsObj = Object.fromEntries(
    items.map((i) => [i.contentCode, { imagePrompt: i.imagePrompt, videoPrompt: i.videoPrompt }]),
  );
  const promptsBytes = strToU8(JSON.stringify(promptsObj, null, 2));

  const files: Record<string, Uint8Array> = {
    "master_data.json": masterBytes,
    "brand/brand_dna.json": brandBytes,
    "workflow.json": wfBytes,
    "schedule.json": scheduleBytes,
    "captions/all_captions.json": captionsBytes,
    "prompts/all_prompts.json": promptsBytes,
  };

  const checksums: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) {
    checksums[k] = sha256Hex(v);
  }

  const manifest: SociviContentPackageManifest = {
    format: "socivi.content-package",
    schemaVersion: "2.0",
    exportedAt: new Date().toISOString(),
    workspaceId,
    campaign: campaignFilter || "all-campaigns",
    counts: {
      contentItems: items.length,
      brands: bucket.brands.length,
      workflows: bucket.workflows.length,
      mediaRefs: items.reduce((acc, i) => acc + i.mediaFilenames.length, 0),
    },
    checksums,
    secretsIncluded: false,
  };

  files["manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));
  const zipped = zipSync(files, { level: 6 });
  const slug = (campaignFilter || workspaceId).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return {
    fileName: `${slug}.socivi.zip`,
    manifest,
    base64Zip: Buffer.from(zipped).toString("base64"),
  };
}

export function importSociviContentPackage(
  targetWorkspaceId: string,
  base64Zip: string,
  store: WorkspacePlatformStore = defaultPlatformStore,
): { manifest: SociviContentPackageManifest; importedItems: number; skippedDuplicates: number; errors: string[] } {
  const bytes = new Uint8Array(Buffer.from(base64Zip, "base64"));
  const entries = safeUnzipBuffer(bytes);
  const manifestRaw = entries["manifest.json"];
  if (!manifestRaw) {
    throw new Error("Invalid .socivi.zip package: missing manifest.json.");
  }
  const manifest = JSON.parse(strFromU8(manifestRaw)) as SociviContentPackageManifest;
  if (manifest.format !== "socivi.content-package" || manifest.schemaVersion !== "2.0") {
    throw new Error(`Unsupported package format/version: ${manifest.format}@${manifest.schemaVersion}`);
  }

  const errors: string[] = [];
  for (const [pathKey, expectedHash] of Object.entries(manifest.checksums ?? {})) {
    const fileBytes = entries[pathKey];
    if (!fileBytes) {
      errors.push(`Missing file referenced by manifest: ${pathKey}`);
      continue;
    }
    const actualHash = sha256Hex(fileBytes);
    if (actualHash !== expectedHash) {
      throw new Error(`Checksum mismatch for ${pathKey} — package may be corrupted or tampered.`);
    }
  }

  let importedItems = 0;
  let skippedDuplicates = 0;
  const masterRaw = entries["master_data.json"];
  if (masterRaw) {
    const batch = executeBulkImport(
      {
        workspaceId: targetWorkspaceId,
        sourceType: "json",
        fileName: "master_data.json",
        rawText: strFromU8(masterRaw),
        allowPartial: true,
        skipDuplicates: true,
      },
      store,
    );
    importedItems = batch.importedCount;
    skippedDuplicates = batch.duplicateCount;
  }

  const linkResult = autoLinkMultiImagePackages(targetWorkspaceId, store);
  store.appendAudit(
    targetWorkspaceId,
    "magic_upload",
    "package.imported",
    `Imported ${importedItems} items (${linkResult.totalLinks} media links) from ${manifest.campaign}.`,
  );
  store.persist();
  return { manifest, importedItems, skippedDuplicates, errors };
}
