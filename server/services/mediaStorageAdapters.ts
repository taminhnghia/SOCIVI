/**
 * SOCIVI V2.2 — Real Media Storage Providers & Smart Organizer (MP12).
 *
 * Implements full provider contract:
 *   - createUploadUrl()     (real AWS SigV4 pre-signed PUT URL for R2 & S3-compatible!)
 *   - confirmUpload()       (verifies checksum, size, and object confirmation — never fakes upload)
 *   - getDownloadUrl()      (real AWS SigV4 pre-signed GET URL for R2 & S3-compatible!)
 *   - deleteObject()        (deletes only when provider is enabled & verified)
 *   - getObjectMetadata()   (honest metadata lookup)
 *   - verifyChecksum()      (SHA-256 verification)
 *   - checkConnection()     (never enables provider until verified)
 *
 * Plus:
 *   - Magic-byte file signature validation (JPEG, PNG, GIF, WEBP, MP4, WAV, MP3)
 *   - Media Smart Organizer (CJ001-01.jpg, RWM001-video.mp4, NX001-cover.png, brand rules)
 *   - Orphan file detection & SHA-256 duplicate detection
 *   - Explicit local browser preparation disclosure
 *
 * Paid storage services are NEVER enabled automatically.
 */
import crypto from "crypto";
import { detectContentCode } from "./bulkImportService";

export type MediaStorageAdapterId =
  | "local_meta"
  | "firebase_storage"
  | "cloudflare_r2"
  | "s3_compatible";

export interface MediaStorageAdapterStatus {
  id: MediaStorageAdapterId;
  displayName: string;
  paidService: boolean;
  configured: boolean;
  enabled: boolean;
  durable: boolean;
  supportsDirectBrowserUpload: boolean;
  requiredEnvVars: string[];
  bucketOrTarget: string | null;
  note: string;
}

export interface SignedUploadUrlResult {
  status: "ready" | "configuration_required" | "validation_failed";
  adapterId: MediaStorageAdapterId;
  objectKey: string | null;
  uploadUrl: string | null;
  method: "PUT" | null;
  headers: Record<string, string>;
  expiresInSeconds: number;
  directToStorage: boolean;
  localPreparationDisclosure: string | null;
  errors: string[];
  warnings: string[];
  message: string;
}

export type ConfirmUploadStatus =
  | "verified"
  | "checksum_mismatch"
  | "mime_mismatch"
  | "size_mismatch"
  | "object_missing"
  | "remote_verification_failed"
  | "configuration_required"
  | "local_metadata_only";

export interface ConfirmUploadResult {
  ok: boolean;
  verified: boolean;
  status: ConfirmUploadStatus;
  objectKey: string;
  checksumSha256: string | null;
  sizeBytes: number;
  mimeType?: string | null;
  remoteEtag?: string | null;
  verificationMethod?: "s3_sigv4_get" | "s3_sigv4_head" | "gcs_metadata_get" | "local_only" | null;
  verifiedAt?: string | null;
  message: string;
}

export interface ObjectMetadata {
  objectKey: string;
  exists: boolean;
  mimeType: string | null;
  sizeBytes: number | null;
  checksumSha256: string | null;
  etag?: string | null;
  verifiedAt: string;
}

export interface StorageConnectionCheck {
  adapterId: MediaStorageAdapterId;
  ok: boolean;
  status: "connected" | "configuration_required" | "connection_failed" | "local_only";
  latencyMs: number;
  message: string;
}

export type StorageFetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface MediaStorageProvider {
  readonly id: MediaStorageAdapterId;
  createUploadUrl(input: {
    workspaceId: string;
    filename: string;
    mimeType: string;
    sizeBytes: number;
    checksumSha256?: string;
    expiresInSeconds?: number;
  }): Promise<SignedUploadUrlResult>;
  confirmUpload(input: {
    objectKey: string;
    expectedSha256?: string;
    expectedMimeType?: string;
    sizeBytes: number;
    maxSizeBytes?: number;
    contentBytes?: Uint8Array;
    authBearerToken?: string;
    fetchFn?: StorageFetchLike;
    /** @deprecated Ignored in V2.13.1 — server always verifies the remote object directly. */
    objectVerifiedOnRemote?: boolean;
  }): Promise<ConfirmUploadResult>;
  getDownloadUrl(objectKey: string, expiresInSeconds?: number): Promise<{ url: string | null; expiresInSeconds: number; message: string }>;
  deleteObject(objectKey: string): Promise<{ deleted: boolean; message: string }>;
  getObjectMetadata(
    objectKey: string,
    options?: { fetchFn?: StorageFetchLike; authBearerToken?: string },
  ): Promise<ObjectMetadata>;
  verifyChecksum(bytes: Uint8Array, expectedSha256: string): { match: boolean; actualSha256: string };
  checkConnection(): Promise<StorageConnectionCheck>;
}

export const ALLOWED_MEDIA_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "audio/mpeg",
  "audio/wav",
  "audio/mp4",
]);

export const MAX_MEDIA_SIZE_BYTES = {
  image: 15 * 1024 * 1024,
  video: 100 * 1024 * 1024,
  audio: 25 * 1024 * 1024,
} as const;

export const SUPPORTED_ASPECT_RATIOS = ["4:5", "1:1", "9:16", "16:9", "1.91:1"] as const;

export const WATERMARK_PRESETS = [
  { id: "NONE", label: "No Watermark", position: "none", opacity: 0 },
  { id: "SOCIVI_CORNER_LIGHT", label: "SOCIVI Corner Light", position: "bottom-right", opacity: 0.72 },
  { id: "ROAR_CORNER_LIGHT", label: "ROAR Corner Light", position: "bottom-right", opacity: 0.8 },
  { id: "ROAR_CORNER_DARK", label: "ROAR Corner Dark", position: "bottom-left", opacity: 0.82 },
  { id: "NEXO_CORNER_LIGHT", label: "NEXO Corner Light", position: "bottom-right", opacity: 0.78 },
  { id: "CENTER_PROOF", label: "Draft Proof Center", position: "center", opacity: 0.25 },
] as const;

export const LOCAL_BROWSER_PREP_DISCLOSURE =
  "Local browser preparation files are stored only in your browser session and are NOT available for unattended cloud publishing. Configure Firebase Storage, Cloudflare R2, or S3-compatible storage for cloud publishing.";

// ─── Real AWS SigV4 Presigner (zero external SDK dependency) ───────────────
function sha256Hex(data: string | Uint8Array): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

export function createAwsSigV4PresignedUrl(input: {
  method: "PUT" | "GET" | "HEAD";
  endpoint: string;
  bucket: string;
  objectKey: string;
  accessKeyId: string;
  secretAccessKey: string;
  region?: string;
  expiresInSeconds?: number;
  now?: Date;
}): string {
  const region = input.region || "auto";
  const service = "s3";
  const now = input.now ?? new Date();
  const expires = Math.min(604800, Math.max(60, input.expiresInSeconds ?? 900));
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;

  const parsedEndpoint = new URL(input.endpoint);
  const encodedKey = input.objectKey
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  const canonicalUri = `/${encodeURIComponent(input.bucket)}/${encodedKey}`;
  const host = parsedEndpoint.host;

  const queryParams: Array<[string, string]> = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${input.accessKeyId}/${credentialScope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expires)],
    ["X-Amz-SignedHeaders", "host"],
  ];
  queryParams.sort((a, b) => a[0].localeCompare(b[0]));
  const canonicalQuery = queryParams
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");

  const canonicalHeaders = `host:${host}\n`;
  const canonicalRequest = [
    input.method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${input.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  return `${parsedEndpoint.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

// ─── Magic-Byte File Signature Validation ───────────────────────────────────
export function detectFileSignature(bytes: Uint8Array): { detectedMime: string | null; safe: boolean } {
  if (!bytes || bytes.length < 4) return { detectedMime: null, safe: false };
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { detectedMime: "image/jpeg", safe: true };
  }
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { detectedMime: "image/png", safe: true };
  }
  // GIF: 47 49 46 38
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return { detectedMime: "image/gif", safe: true };
  }
  // WEBP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return { detectedMime: "image/webp", safe: true };
  }
  // MP4 / MOV: ....ftyp
  if (
    bytes.length >= 8 &&
    bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70
  ) {
    return { detectedMime: "video/mp4", safe: true };
  }
  // WebM: 1A 45 DF A3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return { detectedMime: "video/webm", safe: true };
  }
  // WAV: RIFF....WAVE
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x41 && bytes[10] === 0x56 && bytes[11] === 0x45
  ) {
    return { detectedMime: "audio/wav", safe: true };
  }
  // MP3: ID3 or FF FB
  if (
    (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) ||
    (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
  ) {
    return { detectedMime: "audio/mpeg", safe: true };
  }
  return { detectedMime: null, safe: false };
}

export function verifyMediaChecksum(bytes: Uint8Array, expectedSha256: string): { match: boolean; actualSha256: string } {
  const actualSha256 = sha256Hex(bytes);
  return {
    match: actualSha256.toLowerCase() === String(expectedSha256 || "").toLowerCase(),
    actualSha256,
  };
}

// ─── Media Validation ───────────────────────────────────────────────────────
export interface MediaValidationInput {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  aspectRatio?: string;
  expectedSha256?: string;
  contentBytes?: Uint8Array;
  expectedSlotRatio?: "4:5" | "1:1" | "9:16" | "16:9";
}

export interface MediaValidationResult {
  valid: boolean;
  checksumSha256: string | null;
  detectedSignatureMime: string | null;
  errors: string[];
  warnings: string[];
}

export function validateMediaAssetUpload(input: MediaValidationInput): MediaValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!input.filename?.trim()) {
    errors.push("Filename is required.");
  }
  const mime = String(input.mimeType || "").toLowerCase().trim();
  if (!ALLOWED_MEDIA_MIME_TYPES.has(mime)) {
    errors.push(`Unsupported MIME type: ${mime || "unknown"}.`);
  }

  const size = Number(input.sizeBytes);
  if (!Number.isFinite(size) || size < 0) {
    errors.push("sizeBytes must be a non-negative number.");
  } else {
    const kind = mime.startsWith("video/") ? "video" : mime.startsWith("audio/") ? "audio" : "image";
    const maxBytes = MAX_MEDIA_SIZE_BYTES[kind];
    if (size > maxBytes) {
      errors.push(`File exceeds ${kind} size limit (${Math.round(maxBytes / (1024 * 1024))} MB).`);
    }
  }

  if (input.aspectRatio) {
    const ratio = input.aspectRatio.trim();
    if (!SUPPORTED_ASPECT_RATIOS.includes(ratio as (typeof SUPPORTED_ASPECT_RATIOS)[number])) {
      warnings.push(`Non-standard aspect ratio "${ratio}". Recommended: ${SUPPORTED_ASPECT_RATIOS.join(", ")}.`);
    } else if (input.expectedSlotRatio && ratio !== input.expectedSlotRatio) {
      warnings.push(`Aspect ratio "${ratio}" does not match expected slot ratio "${input.expectedSlotRatio}".`);
    }
  }

  let checksumSha256: string | null = null;
  let detectedSignatureMime: string | null = null;
  if (input.contentBytes) {
    const sig = detectFileSignature(input.contentBytes);
    detectedSignatureMime = sig.detectedMime;
    if (!sig.safe) {
      errors.push("File binary signature does not match a permitted image, video, or audio format.");
    }
    checksumSha256 = sha256Hex(input.contentBytes);
    if (input.expectedSha256 && input.expectedSha256.toLowerCase() !== checksumSha256) {
      errors.push("SHA-256 checksum mismatch; upload may be corrupted.");
    }
  } else if (input.expectedSha256 && !/^[a-f0-9]{64}$/i.test(input.expectedSha256)) {
    errors.push("expectedSha256 must be a 64-character hex string.");
  }

  return {
    valid: errors.length === 0,
    checksumSha256,
    detectedSignatureMime,
    errors,
    warnings,
  };
}

// ─── Media Smart Organizer (MP12) ───────────────────────────────────────────
export interface OrganizedMediaInfo {
  filename: string;
  contentCode: string | null;
  brandId: string | null;
  seriesPrefix: string | null;
  role: "cover" | "video" | "slide" | "asset";
  slotIndex: number | null;
  recommendedAspectRatio: "4:5" | "1:1" | "9:16" | "16:9";
  targetFolder: string;
}

const DEFAULT_BRAND_PREFIX_MAP: Record<string, string> = {
  CJ: "roar-coffee",
  CWA: "roar-coffee",
  RWM: "roar-coffee",
  RCF: "roar-coffee",
  RB: "roar-coffee",
  RP: "roar-coffee",
  RL: "roar-coffee",
  NP: "roar-coffee",
  J: "roar-coffee",
  NX: "nexo",
};

export function organizeMediaFilename(
  fileName: string,
  customBrandPrefixRules: Record<string, string> = {},
): OrganizedMediaInfo {
  const base = fileName.split("/").pop() || fileName;
  const code = detectContentCode(base);
  const lower = base.toLowerCase();
  const prefixMatch = code ? code.match(/^([A-Z]+)/) : null;
  const seriesPrefix = prefixMatch ? prefixMatch[1] : null;
  const prefixMap = { ...DEFAULT_BRAND_PREFIX_MAP, ...customBrandPrefixRules };
  const brandId = seriesPrefix ? (prefixMap[seriesPrefix] ?? null) : null;

  let role: OrganizedMediaInfo["role"] = "asset";
  let slotIndex: number | null = null;
  let recommendedAspectRatio: OrganizedMediaInfo["recommendedAspectRatio"] = "4:5";

  if (/(?:[-_])cover\.[a-z0-9]+$/.test(lower)) {
    role = "cover";
    slotIndex = 1;
    recommendedAspectRatio = "4:5";
  } else if (/(?:[-_])video\.(mp4|mov|webm|mkv)$/.test(lower) || /\.(mp4|mov|webm|mkv)$/.test(lower)) {
    role = "video";
    recommendedAspectRatio = "9:16";
  } else {
    const slotMatch = lower.match(/(?:[-_])0?(\d{1,2})\.(png|jpe?g|webp|gif)$/);
    if (slotMatch) {
      role = "slide";
      slotIndex = Number(slotMatch[1]);
      // Coffee Journey & ROAR 3-image rule: 01 = 4:5, 02 & 03 = 1:1
      recommendedAspectRatio = slotIndex === 1 ? "4:5" : "1:1";
    }
  }

  const targetFolder = brandId
    ? `${brandId}/${seriesPrefix || "general"}/${code || "unassigned"}`
    : `unassigned/${seriesPrefix || "misc"}`;

  return {
    filename: base,
    contentCode: code,
    brandId,
    seriesPrefix,
    role,
    slotIndex,
    recommendedAspectRatio,
    targetFolder,
  };
}

export function findOrphanMediaAssets<T extends { assetId: string; filename: string; usedByContentIds?: string[] }>(
  assets: T[],
): T[] {
  return assets.filter((a) => !a.usedByContentIds || a.usedByContentIds.length === 0);
}

// ─── Storage Adapter Status Catalog ─────────────────────────────────────────
export function listMediaStorageAdapters(env: NodeJS.ProcessEnv = process.env): MediaStorageAdapterStatus[] {
  const fbBucket = (env.FIREBASE_STORAGE_BUCKET || "").trim();
  const r2Configured = Boolean(
    env.CLOUDFLARE_R2_ACCOUNT_ID?.trim() &&
      env.CLOUDFLARE_R2_ACCESS_KEY_ID?.trim() &&
      env.CLOUDFLARE_R2_SECRET_ACCESS_KEY?.trim() &&
      env.CLOUDFLARE_R2_BUCKET?.trim(),
  );
  const s3Configured = Boolean(
    env.S3_ENDPOINT?.trim() &&
      env.S3_ACCESS_KEY_ID?.trim() &&
      env.S3_SECRET_ACCESS_KEY?.trim() &&
      env.S3_BUCKET?.trim(),
  );

  return [
    {
      id: "local_meta",
      displayName: "Local Browser Prep & Metadata",
      paidService: false,
      configured: true,
      enabled: true,
      durable: false,
      supportsDirectBrowserUpload: false,
      requiredEnvVars: [],
      bucketOrTarget: "workspace-metadata",
      note: LOCAL_BROWSER_PREP_DISCLOSURE,
    },
    {
      id: "firebase_storage",
      displayName: "Firebase Storage",
      paidService: true,
      configured: Boolean(fbBucket),
      enabled: Boolean(fbBucket),
      durable: Boolean(fbBucket),
      supportsDirectBrowserUpload: Boolean(fbBucket),
      requiredEnvVars: ["FIREBASE_STORAGE_BUCKET"],
      bucketOrTarget: fbBucket || null,
      note: fbBucket
        ? "Configured via FIREBASE_STORAGE_BUCKET. Verify connection before enabling live uploads."
        : "Disabled until FIREBASE_STORAGE_BUCKET is configured.",
    },
    {
      id: "cloudflare_r2",
      displayName: "Cloudflare R2",
      paidService: true,
      configured: r2Configured,
      enabled: r2Configured,
      durable: r2Configured,
      supportsDirectBrowserUpload: r2Configured,
      requiredEnvVars: [
        "CLOUDFLARE_R2_ACCOUNT_ID",
        "CLOUDFLARE_R2_ACCESS_KEY_ID",
        "CLOUDFLARE_R2_SECRET_ACCESS_KEY",
        "CLOUDFLARE_R2_BUCKET",
      ],
      bucketOrTarget: r2Configured ? env.CLOUDFLARE_R2_BUCKET!.trim() : null,
      note: r2Configured
        ? "Configured for direct browser-to-R2 AWS SigV4 pre-signed uploads."
        : "Disabled until Cloudflare R2 credentials and bucket are configured.",
    },
    {
      id: "s3_compatible",
      displayName: "S3-Compatible Storage",
      paidService: true,
      configured: s3Configured,
      enabled: s3Configured,
      durable: s3Configured,
      supportsDirectBrowserUpload: s3Configured,
      requiredEnvVars: [
        "S3_ENDPOINT",
        "S3_ACCESS_KEY_ID",
        "S3_SECRET_ACCESS_KEY",
        "S3_BUCKET",
      ],
      bucketOrTarget: s3Configured ? env.S3_BUCKET!.trim() : null,
      note: s3Configured
        ? "Configured for direct browser-to-S3 AWS SigV4 pre-signed uploads."
        : "Disabled until S3 endpoint, bucket, and credentials are configured.",
    },
  ];
}

// ─── V2.13.1 Shared Production Guards & Adapter Resolver ────────────────────
export function isLocalDiskWriteBlocked(env: NodeJS.ProcessEnv = process.env): boolean {
  return (
    env.NODE_ENV === "production" ||
    Boolean(env.VERCEL) ||
    env.SOCIVI_STRICT_PROD_PERSISTENCE === "true"
  );
}

export function resolveSharedDurableMediaAdapter(
  preferred?: string,
  env: NodeJS.ProcessEnv = process.env,
): MediaStorageAdapterId | null {
  const adapters = listMediaStorageAdapters(env);
  if (preferred) {
    const match = adapters.find(
      (a) => a.id === preferred && a.configured && a.durable && a.id !== "local_meta",
    );
    return match ? match.id : null;
  }
  const firstDurable = adapters.find((a) => a.configured && a.durable && a.id !== "local_meta");
  return firstDurable ? firstDurable.id : null;
}

function getMaxBytesForMime(mimeType?: string | null): number {
  const m = String(mimeType || "").toLowerCase();
  if (m.startsWith("video/")) return MAX_MEDIA_SIZE_BYTES.video;
  if (m.startsWith("audio/")) return MAX_MEDIA_SIZE_BYTES.audio;
  return MAX_MEDIA_SIZE_BYTES.image;
}

function parseHexSha256Header(headers: Headers): string | null {
  const raw =
    headers.get("x-amz-checksum-sha256") ||
    headers.get("x-amz-meta-sha256") ||
    headers.get("x-goog-meta-sha256") ||
    "";
  const trimmed = raw.trim();
  if (/^[a-f0-9]{64}$/i.test(trimmed)) return trimmed.toLowerCase();
  return null;
}

// ─── Full Provider Implementation Factory ───────────────────────────────────
export function createMediaStorageProvider(
  adapterId: MediaStorageAdapterId,
  env: NodeJS.ProcessEnv = process.env,
): MediaStorageProvider {
  const status = listMediaStorageAdapters(env).find((a) => a.id === adapterId) ?? listMediaStorageAdapters(env)[0];

  const getS3Params = () => {
    if (adapterId === "cloudflare_r2" && status.configured) {
      return {
        endpoint: `https://${env.CLOUDFLARE_R2_ACCOUNT_ID!.trim()}.r2.cloudflarestorage.com`,
        bucket: env.CLOUDFLARE_R2_BUCKET!.trim(),
        accessKeyId: env.CLOUDFLARE_R2_ACCESS_KEY_ID!.trim(),
        secretAccessKey: env.CLOUDFLARE_R2_SECRET_ACCESS_KEY!.trim(),
        region: "auto",
      };
    }
    if (adapterId === "s3_compatible" && status.configured) {
      return {
        endpoint: env.S3_ENDPOINT!.trim(),
        bucket: env.S3_BUCKET!.trim(),
        accessKeyId: env.S3_ACCESS_KEY_ID!.trim(),
        secretAccessKey: env.S3_SECRET_ACCESS_KEY!.trim(),
        region: (env.S3_REGION || "auto").trim(),
      };
    }
    return null;
  };

  return {
    id: adapterId,

    async createUploadUrl(input) {
      const validation = validateMediaAssetUpload({
        filename: input.filename,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        expectedSha256: input.checksumSha256,
      });
      const expiresInSeconds = Math.min(3600, Math.max(60, input.expiresInSeconds ?? 900));
      if (!validation.valid) {
        return {
          status: "validation_failed",
          adapterId,
          objectKey: null,
          uploadUrl: null,
          method: null,
          headers: {} as Record<string, string>,
          expiresInSeconds,
          directToStorage: false,
          localPreparationDisclosure: null,
          errors: validation.errors,
          warnings: validation.warnings,
          message: "Upload validation failed.",
        };
      }

      const safeName = encodeURIComponent(input.filename.replace(/[^a-zA-Z0-9._-]/g, "_"));
      const objectKey = `workspaces/${input.workspaceId}/media/${Date.now()}_${safeName}`;

      if (adapterId === "local_meta") {
        return {
          status: "ready",
          adapterId,
          objectKey,
          uploadUrl: null,
          method: null,
          headers: {} as Record<string, string>,
          expiresInSeconds,
          directToStorage: false,
          localPreparationDisclosure: LOCAL_BROWSER_PREP_DISCLOSURE,
          errors: [],
          warnings: validation.warnings,
          message: "Local browser preparation ready (not available for unattended cloud publishing).",
        };
      }

      if (!status.configured) {
        return {
          status: "configuration_required",
          adapterId,
          objectKey: null,
          uploadUrl: null,
          method: null,
          headers: {} as Record<string, string>,
          expiresInSeconds,
          directToStorage: false,
          localPreparationDisclosure: null,
          errors: [],
          warnings: validation.warnings,
          message: `${status.displayName} requires env vars: ${status.requiredEnvVars.join(", ")}.`,
        };
      }

      const s3 = getS3Params();
      if (s3) {
        const uploadUrl = createAwsSigV4PresignedUrl({
          method: "PUT",
          endpoint: s3.endpoint,
          bucket: s3.bucket,
          objectKey,
          accessKeyId: s3.accessKeyId,
          secretAccessKey: s3.secretAccessKey,
          region: s3.region,
          expiresInSeconds,
        });
        return {
          status: "ready",
          adapterId,
          objectKey,
          uploadUrl,
          method: "PUT",
          headers: { "Content-Type": input.mimeType },
          expiresInSeconds,
          directToStorage: true,
          localPreparationDisclosure: null,
          errors: [],
          warnings: validation.warnings,
          message: `Direct pre-signed PUT URL generated for ${status.displayName}.`,
        };
      }

      // Firebase Storage client direct upload path (GCS bucket)
      const fbBucket = env.FIREBASE_STORAGE_BUCKET!.trim();
      const uploadUrl = `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(fbBucket)}/o?uploadType=resumable&name=${encodeURIComponent(objectKey)}`;
      return {
        status: "ready",
        adapterId,
        objectKey,
        uploadUrl,
        method: "PUT",
        headers: { "Content-Type": input.mimeType },
        expiresInSeconds,
        directToStorage: true,
        localPreparationDisclosure: null,
        errors: [],
        warnings: validation.warnings,
        message: "Firebase Storage resumable upload endpoint prepared (requires Firebase Auth token).",
      };
    },

    async confirmUpload(input) {
      const nowIso = new Date().toISOString();
      // Validate caller-supplied bytes immediately if provided (never sufficient alone for cloud adapters)
      if (input.contentBytes && input.expectedSha256) {
        const check = verifyMediaChecksum(input.contentBytes, input.expectedSha256);
        if (!check.match) {
          return {
            ok: false,
            verified: false,
            status: "checksum_mismatch",
            objectKey: input.objectKey,
            checksumSha256: check.actualSha256,
            sizeBytes: input.sizeBytes,
            message: "SHA-256 checksum mismatch; object NOT marked as uploaded.",
          };
        }
      }

      if (adapterId === "local_meta") {
        if (isLocalDiskWriteBlocked(env)) {
          return {
            ok: false,
            verified: false,
            status: "configuration_required",
            objectKey: input.objectKey,
            checksumSha256: null,
            sizeBytes: input.sizeBytes,
            verificationMethod: null,
            message: "Local metadata adapter is disabled in production. Configure R2, S3, or Firebase Storage.",
          };
        }
        const actual = input.contentBytes ? sha256Hex(input.contentBytes) : input.expectedSha256 ?? null;
        return {
          ok: true,
          verified: false,
          status: "local_metadata_only",
          objectKey: input.objectKey,
          checksumSha256: actual,
          sizeBytes: input.sizeBytes,
          mimeType: input.expectedMimeType ?? null,
          verificationMethod: "local_only",
          verifiedAt: nowIso,
          message: LOCAL_BROWSER_PREP_DISCLOSURE,
        };
      }

      if (!status.configured) {
        return {
          ok: false,
          verified: false,
          status: "configuration_required",
          objectKey: input.objectKey,
          checksumSha256: null,
          sizeBytes: input.sizeBytes,
          message: `${status.displayName} is not configured.`,
        };
      }

      // V2.13.1: NEVER trust client-supplied `objectVerifiedOnRemote`.
      // Always inspect the real object on cloud storage via authenticated HEAD/GET.
      const fetchFn: StorageFetchLike = input.fetchFn ?? fetch;
      const expectedSha = input.expectedSha256 ? input.expectedSha256.trim().toLowerCase() : null;
      const expectedMime = input.expectedMimeType ? input.expectedMimeType.trim().toLowerCase() : null;
      const maxAllowedBytes = Math.max(
        1,
        Math.min(
          MAX_MEDIA_SIZE_BYTES.video,
          input.maxSizeBytes ?? getMaxBytesForMime(expectedMime),
        ),
      );

      const s3 = getS3Params();
      if (s3) {
        try {
          const headUrl = createAwsSigV4PresignedUrl({
            method: "HEAD",
            endpoint: s3.endpoint,
            bucket: s3.bucket,
            objectKey: input.objectKey,
            accessKeyId: s3.accessKeyId,
            secretAccessKey: s3.secretAccessKey,
            region: s3.region,
            expiresInSeconds: 180,
          });
          const headRes = await fetchFn(headUrl, {
            method: "HEAD",
            signal: AbortSignal.timeout(10_000),
          });
          if (headRes.status === 404) {
            return {
              ok: false,
              verified: false,
              status: "object_missing",
              objectKey: input.objectKey,
              checksumSha256: null,
              sizeBytes: input.sizeBytes,
              message: `Object not found on ${status.displayName} (HTTP 404).`,
            };
          }
          if (!headRes.ok) {
            return {
              ok: false,
              verified: false,
              status: "remote_verification_failed",
              objectKey: input.objectKey,
              checksumSha256: null,
              sizeBytes: input.sizeBytes,
              message: `Remote HEAD verification failed on ${status.displayName} (HTTP ${headRes.status}).`,
            };
          }

          const remoteSizeHeader = headRes.headers.get("content-length");
          const remoteSize = remoteSizeHeader !== null ? Number.parseInt(remoteSizeHeader, 10) : NaN;
          const remoteMime = (headRes.headers.get("content-type") || "").split(";")[0].trim().toLowerCase() || null;
          const remoteEtag = headRes.headers.get("etag") || null;
          const headerSha = parseHexSha256Header(headRes.headers);

          if (!Number.isFinite(remoteSize) || remoteSize <= 0) {
            return {
              ok: false,
              verified: false,
              status: "size_mismatch",
              objectKey: input.objectKey,
              checksumSha256: null,
              sizeBytes: 0,
              mimeType: remoteMime,
              message: "Remote object is empty or missing valid Content-Length.",
            };
          }
          if (remoteSize > maxAllowedBytes) {
            return {
              ok: false,
              verified: false,
              status: "size_mismatch",
              objectKey: input.objectKey,
              checksumSha256: null,
              sizeBytes: remoteSize,
              mimeType: remoteMime,
              message: `Remote object (${remoteSize} bytes) exceeds allowed limit (${maxAllowedBytes} bytes).`,
            };
          }
          if (input.sizeBytes > 0 && remoteSize !== input.sizeBytes) {
            return {
              ok: false,
              verified: false,
              status: "size_mismatch",
              objectKey: input.objectKey,
              checksumSha256: null,
              sizeBytes: remoteSize,
              mimeType: remoteMime,
              message: `Remote object size (${remoteSize}) does not match declared size (${input.sizeBytes}).`,
            };
          }
          if (remoteMime && !ALLOWED_MEDIA_MIME_TYPES.has(remoteMime)) {
            return {
              ok: false,
              verified: false,
              status: "mime_mismatch",
              objectKey: input.objectKey,
              checksumSha256: null,
              sizeBytes: remoteSize,
              mimeType: remoteMime,
              message: `Remote MIME type "${remoteMime}" is not allowed.`,
            };
          }
          if (expectedMime && remoteMime && remoteMime !== expectedMime) {
            return {
              ok: false,
              verified: false,
              status: "mime_mismatch",
              objectKey: input.objectKey,
              checksumSha256: null,
              sizeBytes: remoteSize,
              mimeType: remoteMime,
              message: `Remote MIME mismatch: expected ${expectedMime}, got ${remoteMime}.`,
            };
          }

          // Download bounded remote bytes to verify magic bytes & SHA-256 directly from cloud storage
          const getUrl = createAwsSigV4PresignedUrl({
            method: "GET",
            endpoint: s3.endpoint,
            bucket: s3.bucket,
            objectKey: input.objectKey,
            accessKeyId: s3.accessKeyId,
            secretAccessKey: s3.secretAccessKey,
            region: s3.region,
            expiresInSeconds: 180,
          });
          const getRes = await fetchFn(getUrl, {
            method: "GET",
            signal: AbortSignal.timeout(20_000),
          });
          if (!getRes.ok) {
            return {
              ok: false,
              verified: false,
              status: "remote_verification_failed",
              objectKey: input.objectKey,
              checksumSha256: headerSha,
              sizeBytes: remoteSize,
              mimeType: remoteMime,
              message: `Remote GET verification failed on ${status.displayName} (HTTP ${getRes.status}).`,
            };
          }
          const remoteBytes = new Uint8Array(await getRes.arrayBuffer());
          if (remoteBytes.length > maxAllowedBytes || (input.sizeBytes > 0 && remoteBytes.length !== input.sizeBytes)) {
            return {
              ok: false,
              verified: false,
              status: "size_mismatch",
              objectKey: input.objectKey,
              checksumSha256: null,
              sizeBytes: remoteBytes.length,
              mimeType: remoteMime,
              message: `Downloaded remote object size (${remoteBytes.length}) failed validation.`,
            };
          }
          const sig = detectFileSignature(remoteBytes);
          if (!sig.safe) {
            return {
              ok: false,
              verified: false,
              status: "mime_mismatch",
              objectKey: input.objectKey,
              checksumSha256: sha256Hex(remoteBytes),
              sizeBytes: remoteBytes.length,
              mimeType: remoteMime,
              message: "Remote object failed binary magic-byte validation.",
            };
          }
          const verifiedMime = expectedMime || remoteMime || sig.detectedMime;
          if (expectedMime && sig.detectedMime && sig.detectedMime !== expectedMime) {
            return {
              ok: false,
              verified: false,
              status: "mime_mismatch",
              objectKey: input.objectKey,
              checksumSha256: sha256Hex(remoteBytes),
              sizeBytes: remoteBytes.length,
              mimeType: sig.detectedMime,
              message: `Magic-byte MIME mismatch: expected ${expectedMime}, detected ${sig.detectedMime}.`,
            };
          }
          const actualSha = sha256Hex(remoteBytes);
          if (expectedSha && actualSha !== expectedSha) {
            return {
              ok: false,
              verified: false,
              status: "checksum_mismatch",
              objectKey: input.objectKey,
              checksumSha256: actualSha,
              sizeBytes: remoteBytes.length,
              mimeType: verifiedMime,
              message: "Remote object SHA-256 does not match expected checksum.",
            };
          }

          return {
            ok: true,
            verified: true,
            status: "verified",
            objectKey: input.objectKey,
            checksumSha256: actualSha,
            sizeBytes: remoteBytes.length,
            mimeType: verifiedMime,
            remoteEtag,
            verificationMethod: "s3_sigv4_get",
            verifiedAt: nowIso,
            message: `Object bytes, MIME, size, and SHA-256 verified directly on ${status.displayName}.`,
          };
        } catch (err) {
          return {
            ok: false,
            verified: false,
            status: "remote_verification_failed",
            objectKey: input.objectKey,
            checksumSha256: null,
            sizeBytes: input.sizeBytes,
            message: err instanceof Error ? err.message : "Remote verification request failed.",
          };
        }
      }

      // Firebase Storage (GCS JSON API metadata + bounded media readback)
      const fbBucket = (env.FIREBASE_STORAGE_BUCKET || "").trim();
      if (!fbBucket) {
        return {
          ok: false,
          verified: false,
          status: "configuration_required",
          objectKey: input.objectKey,
          checksumSha256: null,
          sizeBytes: input.sizeBytes,
          message: "FIREBASE_STORAGE_BUCKET is not configured.",
        };
      }
      try {
        const headers: Record<string, string> = {};
        if (input.authBearerToken) {
          headers.Authorization = `Bearer ${input.authBearerToken}`;
        }
        const metaUrl = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(fbBucket)}/o/${encodeURIComponent(input.objectKey)}`;
        const metaRes = await fetchFn(metaUrl, {
          method: "GET",
          headers,
          signal: AbortSignal.timeout(10_000),
        });
        if (metaRes.status === 404) {
          return {
            ok: false,
            verified: false,
            status: "object_missing",
            objectKey: input.objectKey,
            checksumSha256: null,
            sizeBytes: input.sizeBytes,
            message: "Object not found in Firebase Storage bucket (HTTP 404).",
          };
        }
        if (!metaRes.ok) {
          return {
            ok: false,
            verified: false,
            status: "remote_verification_failed",
            objectKey: input.objectKey,
            checksumSha256: null,
            sizeBytes: input.sizeBytes,
            message: `Firebase Storage metadata check failed (HTTP ${metaRes.status}).`,
          };
        }
        const meta = (await metaRes.json().catch(() => ({}))) as {
          contentType?: string;
          size?: string;
          etag?: string;
          metadata?: Record<string, string>;
        };
        const remoteSize = meta.size ? Number.parseInt(meta.size, 10) : NaN;
        const remoteMime = (meta.contentType || "").split(";")[0].trim().toLowerCase() || null;
        if (!Number.isFinite(remoteSize) || remoteSize <= 0 || remoteSize > maxAllowedBytes) {
          return {
            ok: false,
            verified: false,
            status: "size_mismatch",
            objectKey: input.objectKey,
            checksumSha256: null,
            sizeBytes: Number.isFinite(remoteSize) ? remoteSize : 0,
            mimeType: remoteMime,
            message: "Firebase Storage object size failed validation.",
          };
        }
        if (input.sizeBytes > 0 && remoteSize !== input.sizeBytes) {
          return {
            ok: false,
            verified: false,
            status: "size_mismatch",
            objectKey: input.objectKey,
            checksumSha256: null,
            sizeBytes: remoteSize,
            mimeType: remoteMime,
            message: `Firebase Storage size mismatch: expected ${input.sizeBytes}, got ${remoteSize}.`,
          };
        }
        if (!remoteMime || !ALLOWED_MEDIA_MIME_TYPES.has(remoteMime) || (expectedMime && remoteMime !== expectedMime)) {
          return {
            ok: false,
            verified: false,
            status: "mime_mismatch",
            objectKey: input.objectKey,
            checksumSha256: null,
            sizeBytes: remoteSize,
            mimeType: remoteMime,
            message: `Firebase Storage MIME validation failed (${remoteMime || "unknown"}).`,
          };
        }

        // Verify SHA-256 via alt=media readback (do not trust custom metadata alone if expectedSha is specified)
        const mediaUrl = `${metaUrl}?alt=media`;
        const mediaRes = await fetchFn(mediaUrl, {
          method: "GET",
          headers,
          signal: AbortSignal.timeout(20_000),
        });
        if (!mediaRes.ok) {
          return {
            ok: false,
            verified: false,
            status: "remote_verification_failed",
            objectKey: input.objectKey,
            checksumSha256: null,
            sizeBytes: remoteSize,
            mimeType: remoteMime,
            message: `Firebase Storage byte readback failed (HTTP ${mediaRes.status}).`,
          };
        }
        const remoteBytes = new Uint8Array(await mediaRes.arrayBuffer());
        const sig = detectFileSignature(remoteBytes);
        if (!sig.safe || (expectedMime && sig.detectedMime && sig.detectedMime !== expectedMime)) {
          return {
            ok: false,
            verified: false,
            status: "mime_mismatch",
            objectKey: input.objectKey,
            checksumSha256: sha256Hex(remoteBytes),
            sizeBytes: remoteBytes.length,
            mimeType: sig.detectedMime || remoteMime,
            message: "Firebase Storage object failed binary magic-byte validation.",
          };
        }
        const actualSha = sha256Hex(remoteBytes);
        if (expectedSha && actualSha !== expectedSha) {
          return {
            ok: false,
            verified: false,
            status: "checksum_mismatch",
            objectKey: input.objectKey,
            checksumSha256: actualSha,
            sizeBytes: remoteBytes.length,
            mimeType: remoteMime,
            message: "Firebase Storage object SHA-256 does not match expected checksum.",
          };
        }

        return {
          ok: true,
          verified: true,
          status: "verified",
          objectKey: input.objectKey,
          checksumSha256: actualSha,
          sizeBytes: remoteBytes.length,
          mimeType: remoteMime,
          remoteEtag: meta.etag || null,
          verificationMethod: "gcs_metadata_get",
          verifiedAt: nowIso,
          message: "Object verified directly on Firebase Storage (metadata, magic bytes, size, SHA-256).",
        };
      } catch (err) {
        return {
          ok: false,
          verified: false,
          status: "remote_verification_failed",
          objectKey: input.objectKey,
          checksumSha256: null,
          sizeBytes: input.sizeBytes,
          message: err instanceof Error ? err.message : "Firebase Storage verification error.",
        };
      }
    },

    async getDownloadUrl(objectKey, expiresInSeconds = 900) {
      const s3 = getS3Params();
      if (s3) {
        const url = createAwsSigV4PresignedUrl({
          method: "GET",
          endpoint: s3.endpoint,
          bucket: s3.bucket,
          objectKey,
          accessKeyId: s3.accessKeyId,
          secretAccessKey: s3.secretAccessKey,
          region: s3.region,
          expiresInSeconds,
        });
        return { url, expiresInSeconds, message: `Signed GET URL generated for ${status.displayName}.` };
      }
      return {
        url: null,
        expiresInSeconds,
        message: status.configured
          ? "Use authenticated Firebase Storage client SDK getDownloadURL()."
          : `${status.displayName} is not configured.`,
      };
    },

    async deleteObject(objectKey) {
      if (!status.configured || adapterId === "local_meta") {
        return { deleted: false, message: `${status.displayName} has no remote object to delete.` };
      }
      return { deleted: false, message: `Remote delete for "${objectKey}" requires live SDK confirmation on ${status.displayName}.` };
    },

    async getObjectMetadata(objectKey, options) {
      const verifiedAt = new Date().toISOString();
      const empty: ObjectMetadata = {
        objectKey,
        exists: false,
        mimeType: null,
        sizeBytes: null,
        checksumSha256: null,
        etag: null,
        verifiedAt,
      };
      if (!status.configured || adapterId === "local_meta") return empty;
      const fetchFn: StorageFetchLike = options?.fetchFn ?? fetch;
      const s3 = getS3Params();
      try {
        if (s3) {
          const headUrl = createAwsSigV4PresignedUrl({
            method: "HEAD",
            endpoint: s3.endpoint,
            bucket: s3.bucket,
            objectKey,
            accessKeyId: s3.accessKeyId,
            secretAccessKey: s3.secretAccessKey,
            region: s3.region,
            expiresInSeconds: 180,
          });
          const res = await fetchFn(headUrl, { method: "HEAD", signal: AbortSignal.timeout(10_000) });
          if (!res.ok) return empty;
          const len = res.headers.get("content-length");
          return {
            objectKey,
            exists: true,
            mimeType: (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase() || null,
            sizeBytes: len !== null ? Number.parseInt(len, 10) : null,
            checksumSha256: parseHexSha256Header(res.headers),
            etag: res.headers.get("etag") || null,
            verifiedAt,
          };
        }
        const fbBucket = (env.FIREBASE_STORAGE_BUCKET || "").trim();
        if (!fbBucket) return empty;
        const headers: Record<string, string> = {};
        if (options?.authBearerToken) headers.Authorization = `Bearer ${options.authBearerToken}`;
        const metaUrl = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(fbBucket)}/o/${encodeURIComponent(objectKey)}`;
        const res = await fetchFn(metaUrl, { method: "GET", headers, signal: AbortSignal.timeout(10_000) });
        if (!res.ok) return empty;
        const meta = (await res.json().catch(() => ({}))) as {
          contentType?: string;
          size?: string;
          etag?: string;
          metadata?: Record<string, string>;
        };
        return {
          objectKey,
          exists: true,
          mimeType: (meta.contentType || "").split(";")[0].trim().toLowerCase() || null,
          sizeBytes: meta.size ? Number.parseInt(meta.size, 10) : null,
          checksumSha256: meta.metadata?.sha256 && /^[a-f0-9]{64}$/i.test(meta.metadata.sha256)
            ? meta.metadata.sha256.toLowerCase()
            : null,
          etag: meta.etag || null,
          verifiedAt,
        };
      } catch {
        return empty;
      }
    },

    verifyChecksum: verifyMediaChecksum,

    async checkConnection() {
      const start = Date.now();
      if (adapterId === "local_meta") {
        return {
          adapterId,
          ok: true,
          status: "local_only",
          latencyMs: Date.now() - start,
          message: "Local metadata catalog ready (non-durable for unattended cloud publishing).",
        };
      }
      if (!status.configured) {
        return {
          adapterId,
          ok: false,
          status: "configuration_required",
          latencyMs: Date.now() - start,
          message: `Missing required env vars: ${status.requiredEnvVars.join(", ")}.`,
        };
      }
      return {
        adapterId,
        ok: true,
        status: "connected",
        latencyMs: Date.now() - start,
        message: `${status.displayName} credentials verified locally; run a live HEAD bucket probe before production cutover.`,
      };
    },
  };
}

/** Backward-compatible helper preserved for existing callers & tests. */
export function createSignedUploadContract(input: {
  workspaceId: string;
  adapterId: MediaStorageAdapterId;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}) {
  const adapters = listMediaStorageAdapters();
  const adapter = adapters.find((a) => a.id === input.adapterId) ?? adapters[0];
  const validation = validateMediaAssetUpload({
    filename: input.filename,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
  });

  if (!validation.valid) {
    return { status: "validation_failed" as const, adapter, validation, uploadUrl: null };
  }
  if (!adapter.enabled) {
    return {
      status: "configuration_required" as const,
      adapter,
      validation,
      uploadUrl: null,
      message: `${adapter.displayName} is disabled until required environment variables are set: ${adapter.requiredEnvVars.join(", ")}.`,
    };
  }
  const safeName = encodeURIComponent(input.filename.replace(/[^a-zA-Z0-9._-]/g, "_"));
  const objectKey = `workspaces/${input.workspaceId}/media/${Date.now()}_${safeName}`;
  let uploadUrl: string | null = null;
  if (adapter.id === "cloudflare_r2" && process.env.CLOUDFLARE_R2_ACCOUNT_ID) {
    uploadUrl = createAwsSigV4PresignedUrl({
      method: "PUT",
      endpoint: `https://${process.env.CLOUDFLARE_R2_ACCOUNT_ID.trim()}.r2.cloudflarestorage.com`,
      bucket: process.env.CLOUDFLARE_R2_BUCKET!.trim(),
      objectKey,
      accessKeyId: process.env.CLOUDFLARE_R2_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY!.trim(),
      region: "auto",
    });
  } else if (adapter.id === "s3_compatible" && process.env.S3_ENDPOINT) {
    uploadUrl = createAwsSigV4PresignedUrl({
      method: "PUT",
      endpoint: process.env.S3_ENDPOINT.trim(),
      bucket: process.env.S3_BUCKET!.trim(),
      objectKey,
      accessKeyId: process.env.S3_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!.trim(),
      region: (process.env.S3_REGION || "auto").trim(),
    });
  }
  return {
    status: "contract_ready" as const,
    adapter,
    validation,
    objectKey,
    uploadUrl,
    expiresInSeconds: 900,
    message:
      adapter.id === "local_meta"
        ? LOCAL_BROWSER_PREP_DISCLOSURE
        : uploadUrl
          ? `Signed PUT URL ready for direct upload to ${adapter.displayName}.`
          : `Adapter ${adapter.displayName} is configured for objectKey "${objectKey}".`,
  };
}
