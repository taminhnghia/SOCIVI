/**
 * SOCIVI V2.1 — Durable Media Storage Adapters & Validation (MP05).
 *
 * Adapters supported:
 * - local_meta        (metadata-only fallback for dev/pilot; never claims binary durability on serverless)
 * - firebase_storage  (active only when FIREBASE_STORAGE_BUCKET is configured)
 * - cloudflare_r2     (disabled until CLOUDFLARE_R2_ACCOUNT_ID / ACCESS_KEY_ID / SECRET_ACCESS_KEY / BUCKET set)
 * - s3_compatible     (disabled until S3_ENDPOINT / S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY / S3_BUCKET set)
 *
 * Paid storage services are NEVER enabled automatically.
 */
import crypto from "crypto";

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
  requiredEnvVars: string[];
  bucketOrTarget: string | null;
  note: string;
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
  { id: "SOCIVI_CORNER_LIGHT", label: "Corner Light", position: "bottom-right", opacity: 0.72 },
  { id: "ROAR_CORNER_LIGHT", label: "ROAR Corner Light", position: "bottom-right", opacity: 0.8 },
  { id: "ROAR_CORNER_DARK", label: "ROAR Corner Dark", position: "bottom-left", opacity: 0.82 },
  { id: "CENTER_PROOF", label: "Draft Proof Center", position: "center", opacity: 0.25 },
] as const;

export function listMediaStorageAdapters(): MediaStorageAdapterStatus[] {
  const fbBucket = (process.env.FIREBASE_STORAGE_BUCKET || "").trim();
  const r2Configured = Boolean(
    process.env.CLOUDFLARE_R2_ACCOUNT_ID?.trim() &&
      process.env.CLOUDFLARE_R2_ACCESS_KEY_ID?.trim() &&
      process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY?.trim() &&
      process.env.CLOUDFLARE_R2_BUCKET?.trim(),
  );
  const s3Configured = Boolean(
    process.env.S3_ENDPOINT?.trim() &&
      process.env.S3_ACCESS_KEY_ID?.trim() &&
      process.env.S3_SECRET_ACCESS_KEY?.trim() &&
      process.env.S3_BUCKET?.trim(),
  );

  return [
    {
      id: "local_meta",
      displayName: "Local Metadata Catalog",
      paidService: false,
      configured: true,
      enabled: true,
      durable: false,
      requiredEnvVars: [],
      bucketOrTarget: "workspace-metadata",
      note: "Stores asset metadata and filename links only; binary uploads require a configured object storage adapter.",
    },
    {
      id: "firebase_storage",
      displayName: "Firebase Storage",
      paidService: true,
      configured: Boolean(fbBucket),
      enabled: Boolean(fbBucket),
      durable: Boolean(fbBucket),
      requiredEnvVars: ["FIREBASE_STORAGE_BUCKET"],
      bucketOrTarget: fbBucket || null,
      note: fbBucket
        ? "Configured via FIREBASE_STORAGE_BUCKET."
        : "Disabled until FIREBASE_STORAGE_BUCKET is configured.",
    },
    {
      id: "cloudflare_r2",
      displayName: "Cloudflare R2",
      paidService: true,
      configured: r2Configured,
      enabled: r2Configured,
      durable: r2Configured,
      requiredEnvVars: [
        "CLOUDFLARE_R2_ACCOUNT_ID",
        "CLOUDFLARE_R2_ACCESS_KEY_ID",
        "CLOUDFLARE_R2_SECRET_ACCESS_KEY",
        "CLOUDFLARE_R2_BUCKET",
      ],
      bucketOrTarget: r2Configured ? process.env.CLOUDFLARE_R2_BUCKET!.trim() : null,
      note: r2Configured
        ? "Configured via Cloudflare R2 S3-compatible credentials."
        : "Disabled until Cloudflare R2 credentials and bucket are configured.",
    },
    {
      id: "s3_compatible",
      displayName: "S3-Compatible Storage",
      paidService: true,
      configured: s3Configured,
      enabled: s3Configured,
      durable: s3Configured,
      requiredEnvVars: [
        "S3_ENDPOINT",
        "S3_ACCESS_KEY_ID",
        "S3_SECRET_ACCESS_KEY",
        "S3_BUCKET",
      ],
      bucketOrTarget: s3Configured ? process.env.S3_BUCKET!.trim() : null,
      note: s3Configured
        ? "Configured via S3-compatible endpoint and credentials."
        : "Disabled until S3 endpoint, bucket, and credentials are configured.",
    },
  ];
}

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
    const kind = mime.startsWith("video/")
      ? "video"
      : mime.startsWith("audio/")
        ? "audio"
        : "image";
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
  if (input.contentBytes) {
    checksumSha256 = crypto.createHash("sha256").update(input.contentBytes).digest("hex");
    if (input.expectedSha256 && input.expectedSha256.toLowerCase() !== checksumSha256) {
      errors.push("SHA-256 checksum mismatch; upload may be corrupted.");
    }
  } else if (input.expectedSha256 && !/^[a-f0-9]{64}$/i.test(input.expectedSha256)) {
    errors.push("expectedSha256 must be a 64-character hex string.");
  }

  return {
    valid: errors.length === 0,
    checksumSha256,
    errors,
    warnings,
  };
}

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
  return {
    status: "contract_ready" as const,
    adapter,
    validation,
    objectKey,
    uploadUrl: adapter.id === "local_meta" ? null : null,
    expiresInSeconds: 900,
    message:
      adapter.id === "local_meta"
        ? "Metadata-only registration ready (no external binary storage configured)."
        : `Adapter ${adapter.displayName} is configured; sign the PUT URL via your provider SDK for objectKey "${objectKey}".`,
  };
}
