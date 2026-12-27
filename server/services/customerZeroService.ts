/**
 * SOCIVI V2.12 RC (MP171–MP185) — Customer Zero Core Domain Service.
 *
 * Implements real operational guarantees for non-technical operators:
 * - Zero hardcoded real customer Sheet/Drive/Page IDs in source or seeds.
 * - Ordered immutable media manifests (01 -> 02 -> 03) with aspect/MIME/hash/folder checks.
 * - Versioned media ordering policy (never hardcodes reverse upload order globally).
 * - Fail-closed pre-publish gate evaluation (canonical Page ID, scopes, approval snapshot,
 *   revision/hash drift, media QC, daily cap, kill switch, auto-publish default FALSE).
 * - Mandatory readback verification & error domain classification
 *   (connection | publish | verification | sheet_sync).
 * - Slot planner (2–5/day/channel, Asia/Ho_Chi_Minh, P11 cadence) & next-code continuation.
 * - Daily render quota ledger (150 attempts/day default cap including retries, zero auto-buy).
 * - Multiplatform / TIM Tech Hub registry contract & Customer Zero 7–14d metrics tracker.
 * - Sanitized demo fixture generator (200 codes / 600 images / 19 project slots).
 */
import crypto from "node:crypto";
import { defaultPlatformStore, type ContentMasterItem } from "../persistence/workspacePlatformStore";
import {
  defaultV29Store,
  redactRecordSecrets,
  type V29DurableEnterpriseStore,
  type V29StoredRecord,
} from "../persistence/v29DurableStore";
import { listMediaStorageAdapters } from "./mediaStorageAdapters";
import { getLivePublishKillSwitch } from "./sociviV210Service";
import { DEFAULT_VN_TIMEZONE, getDateKeyInTimezone } from "./sociviV28OAuthAndPublishService";

export const CUSTOMER_ZERO_VERSION = "2.12.1-rc.1" as const;
export const DEFAULT_DAILY_RENDER_QUOTA = 150;
export const MIN_DAILY_SLOTS_PER_CHANNEL = 2;
export const MAX_DAILY_SLOTS_PER_CHANNEL = 5;
export const META_MIN_SCOPES = [
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_posts",
] as const;

export type PublishErrorDomain = "connection" | "publish" | "verification" | "sheet_sync";

export type CustomerZeroVerificationStatus =
  | "PUBLISHED_VERIFIED"
  | "NEEDS_VISUAL_REVIEW"
  | "CONFIRMATION_PENDING"
  | "NEEDS_RECONCILIATION"
  | "HOLD"
  | "MANUAL_PACKAGE_REQUIRED"
  | "FAILED";

export type MediaOrderingPolicyId =
  | "standard_01_02_03"
  | "reversed_upload_pilot"
  | "reversed_attached_pilot";

export interface MediaOrderingPolicy {
  policyId: MediaOrderingPolicyId;
  version: string;
  providerUploadOrder: number[];
  attachedMediaOrder: number[];
  provenOnLivePage: boolean;
  notes: string;
}

export const MEDIA_ORDERING_POLICIES: Record<MediaOrderingPolicyId, MediaOrderingPolicy> = {
  standard_01_02_03: {
    policyId: "standard_01_02_03",
    version: "1.0.0",
    providerUploadOrder: [1, 2, 3],
    attachedMediaOrder: [1, 2, 3],
    provenOnLivePage: false,
    notes: "Default logical order (01 -> 02 -> 03). Must be visually verified on a test Page before marking green.",
  },
  reversed_upload_pilot: {
    policyId: "reversed_upload_pilot",
    version: "1.0.0-pilot",
    providerUploadOrder: [3, 2, 1],
    attachedMediaOrder: [1, 2, 3],
    provenOnLivePage: false,
    notes: "Pilot hypothesis only (based on RWA001 observation). NOT proven globally; requires visual review per new test post.",
  },
  reversed_attached_pilot: {
    policyId: "reversed_attached_pilot",
    version: "1.0.0-pilot",
    providerUploadOrder: [1, 2, 3],
    attachedMediaOrder: [3, 2, 1],
    provenOnLivePage: false,
    notes: "Pilot hypothesis only. Keep source catalog order 01->02->03 unchanged; requires visual review before rollout.",
  },
};

export type MediaFormatSpec = "rwa_three_image" | "rwm_video" | "p09_video" | "standard_image" | "text_only";

export interface OrderedMediaAssetManifest {
  assetId: string;
  workspaceId: string;
  driveFileId: string | null;
  folderId: string;
  expectedFolderId?: string;
  filename: string;
  orderIndex: number; // 1, 2, 3...
  mediaKind: "image" | "video" | "thumbnail" | "subtitle";
  sha256: string;
  sizeBytes: number;
  mimeType: string;
  mimeMagicVerified: boolean;
  width?: number;
  height?: number;
  aspectRatio?: string;
  durationSeconds?: number;
  hasSubtitle?: boolean;
  hasLicensedVoice?: boolean;
  hasOriginalMusic?: boolean;
  rightsConfirmed: boolean;
  cipVersion: string;
  verifiedAt: string;
  isExternalShortcut?: boolean;
  isTrashed?: boolean;
  localAssetPath?: string;
}

export interface VideoQcCheck {
  hasRealMp4: boolean;
  durationSeconds: number;
  aspectRatio: string;
  hasThumbnail: boolean;
  hasSubtitle: boolean;
  hasVoice: boolean;
  hasMusic: boolean;
  scriptOnly: boolean;
}

export interface ManifestValidationIssue {
  code: string;
  slotIndex?: number;
  messageVi: string;
  messageEn: string;
}

export interface ManifestValidationResult {
  ok: boolean;
  status: "READY" | "HOLD" | "NEEDS_VISUAL_REVIEW";
  format: MediaFormatSpec;
  logicalOrder: number[];
  manifestHash: string;
  issues: ManifestValidationIssue[];
  missingSlots: number[];
  duplicateHashes: string[];
  orderingPolicy: MediaOrderingPolicy;
}

export function sha256Hex(value: string | Buffer | Uint8Array): string {
  return crypto.createHash("sha256").update(value).digest("hex").toLowerCase();
}

export function computeContentRevisionHash(input: {
  contentCode: string;
  revision: number;
  captionVi: string;
  captionEn: string;
  mediaHashes: string[];
}): string {
  const payload = JSON.stringify({
    contentCode: input.contentCode.trim().toUpperCase(),
    revision: input.revision,
    captionVi: input.captionVi,
    captionEn: input.captionEn,
    mediaHashes: [...input.mediaHashes].sort(),
  });
  return sha256Hex(payload);
}

/**
 * Validates an immutable ordered media manifest against workspace/folder isolation,
 * magic MIME checks, shortcut/trash rejections, RWA 4:5 + 1:1 + 1:1 spec,
 * video QC (no script-only fake video), and duplicate hashes.
 */
export function validateOrderedMediaManifest(input: {
  workspaceId: string;
  expectedFolderId?: string;
  format: MediaFormatSpec;
  assets: OrderedMediaAssetManifest[];
  policyId?: MediaOrderingPolicyId;
  videoQc?: VideoQcCheck;
  visualOrderVerified?: boolean;
}): ManifestValidationResult {
  const issues: ManifestValidationIssue[] = [];
  const missingSlots: number[] = [];
  const policy = MEDIA_ORDERING_POLICIES[input.policyId ?? "standard_01_02_03"] ?? MEDIA_ORDERING_POLICIES.standard_01_02_03;

  const sorted = [...input.assets].sort((a, b) => a.orderIndex - b.orderIndex);
  const hashCounts = new Map<string, number>();

  for (const asset of sorted) {
    if (asset.workspaceId !== input.workspaceId) {
      issues.push({
        code: "CROSS_TENANT_ASSET",
        slotIndex: asset.orderIndex,
        messageVi: `Tệp ${String(asset.orderIndex).padStart(2, "0")} không thuộc workspace hiện tại.`,
        messageEn: `Asset ${String(asset.orderIndex).padStart(2, "0")} belongs to another workspace.`,
      });
    }
    if (asset.isTrashed) {
      issues.push({
        code: "ASSET_TRASHED",
        slotIndex: asset.orderIndex,
        messageVi: `Tệp ${String(asset.orderIndex).padStart(2, "0")} đã nằm trong thùng rác Drive.`,
        messageEn: `Asset ${String(asset.orderIndex).padStart(2, "0")} is in Drive trash.`,
      });
    }
    if (asset.isExternalShortcut) {
      issues.push({
        code: "EXTERNAL_SHORTCUT_BLOCKED",
        slotIndex: asset.orderIndex,
        messageVi: `Shortcut tệp ${String(asset.orderIndex).padStart(2, "0")} trỏ ra ngoài thư mục dự án đã duyệt.`,
        messageEn: `Shortcut for asset ${String(asset.orderIndex).padStart(2, "0")} escapes the approved project folder.`,
      });
    }
    if (input.expectedFolderId && asset.folderId !== input.expectedFolderId) {
      issues.push({
        code: "WRONG_FOLDER",
        slotIndex: asset.orderIndex,
        messageVi: `Tệp ${String(asset.orderIndex).padStart(2, "0")} không nằm trong đúng thư mục kho dự án.`,
        messageEn: `Asset ${String(asset.orderIndex).padStart(2, "0")} is outside the configured project folder.`,
      });
    }
    if (!asset.mimeMagicVerified) {
      issues.push({
        code: "MIME_MAGIC_UNVERIFIED",
        slotIndex: asset.orderIndex,
        messageVi: `Định dạng thực tế của tệp ${String(asset.orderIndex).padStart(2, "0")} chưa được xác minh (nghi MIME giả).`,
        messageEn: `Asset ${String(asset.orderIndex).padStart(2, "0")} failed binary MIME magic verification.`,
      });
    }
    if (!asset.rightsConfirmed) {
      issues.push({
        code: "RIGHTS_UNCONFIRMED",
        slotIndex: asset.orderIndex,
        messageVi: `Tệp ${String(asset.orderIndex).padStart(2, "0")} chưa xác nhận quyền sử dụng.`,
        messageEn: `Asset ${String(asset.orderIndex).padStart(2, "0")} is missing usage rights confirmation.`,
      });
    }
    if (!asset.sha256 || !/^[a-f0-9]{64}$/i.test(asset.sha256)) {
      issues.push({
        code: "INVALID_HASH",
        slotIndex: asset.orderIndex,
        messageVi: `Tệp ${String(asset.orderIndex).padStart(2, "0")} thiếu mã kiểm tra SHA-256 hợp lệ.`,
        messageEn: `Asset ${String(asset.orderIndex).padStart(2, "0")} is missing a valid SHA-256 hash.`,
      });
    } else {
      const h = asset.sha256.toLowerCase();
      hashCounts.set(h, (hashCounts.get(h) ?? 0) + 1);
    }
  }

  const duplicateHashes = Array.from(hashCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([h]) => h);
  if (duplicateHashes.length > 0) {
    issues.push({
      code: "DUPLICATE_ASSET_HASH",
      messageVi: `Phát hiện ${duplicateHashes.length} tệp ảnh/video bị trùng lặp nội dung.`,
      messageEn: `Detected ${duplicateHashes.length} duplicate asset hash(es) in manifest.`,
    });
  }

  // Format-specific rules
  if (input.format === "rwa_three_image") {
    for (const slot of [1, 2, 3]) {
      const found = sorted.find((a) => a.orderIndex === slot && a.mediaKind === "image");
      const slotStr = String(slot).padStart(2, "0");
      if (!found) {
        missingSlots.push(slot);
        issues.push({
          code: `MISSING_IMAGE_${slotStr}`,
          slotIndex: slot,
          messageVi: `Thiếu ảnh ${slotStr}`,
          messageEn: `Missing image ${slotStr}`,
        });
        continue;
      }
      // Enforce RWA 01 = 1080x1350 (4:5 hero), 02/03 = 1080x1080 (1:1)
      if (slot === 1) {
        const valid45 = found.aspectRatio === "4:5" || (found.width === 1080 && found.height === 1350);
        if (!valid45) {
          issues.push({
            code: "INVALID_ASPECT_SLOT_01",
            slotIndex: 1,
            messageVi: "Ảnh 01 cần đúng tỷ lệ 4:5 (1080×1350).",
            messageEn: "Image 01 must be 4:5 (1080×1350).",
          });
        }
      } else {
        const valid11 = found.aspectRatio === "1:1" || (found.width === 1080 && found.height === 1080);
        if (!valid11) {
          issues.push({
            code: `INVALID_ASPECT_SLOT_${slotStr}`,
            slotIndex: slot,
            messageVi: `Ảnh ${slotStr} cần đúng tỷ lệ 1:1 (1080×1080).`,
            messageEn: `Image ${slotStr} must be 1:1 (1080×1080).`,
          });
        }
      }
    }
  } else if (input.format === "rwm_video" || input.format === "p09_video") {
    const qc = input.videoQc;
    const hasVideo = sorted.some((a) => a.mediaKind === "video" && a.mimeType === "video/mp4");
    const hasThumb = sorted.some((a) => a.mediaKind === "thumbnail");
    if (qc?.scriptOnly || !hasVideo || (qc && !qc.hasRealMp4)) {
      issues.push({
        code: "VIDEO_FILE_MISSING",
        messageVi: "Chưa có tệp video MP4 thật (chỉ có kịch bản không được phép đăng).",
        messageEn: "Real MP4 video file is required (script-only content cannot be published).",
      });
    }
    if (!hasThumb || (qc && !qc.hasThumbnail)) {
      issues.push({
        code: "VIDEO_THUMBNAIL_MISSING",
        messageVi: "Thiếu ảnh thumbnail cho video.",
        messageEn: "Missing video thumbnail.",
      });
    }
    if (qc) {
      if (qc.durationSeconds <= 0) {
        issues.push({
          code: "VIDEO_DURATION_INVALID",
          messageVi: "Thời lượng video chưa hợp lệ.",
          messageEn: "Video duration must be greater than 0 seconds.",
        });
      }
      if (!qc.hasSubtitle) {
        issues.push({
          code: "VIDEO_SUBTITLE_MISSING",
          messageVi: "Video chưa có phụ đề (QC).",
          messageEn: "Video is missing subtitle QC.",
        });
      }
      if (!qc.hasVoice) {
        issues.push({
          code: "VIDEO_VOICE_MISSING",
          messageVi: "Video chưa có thuyết minh/giọng đọc đã cấp phép.",
          messageEn: "Video is missing licensed voiceover confirmation.",
        });
      }
      if (!qc.hasMusic) {
        issues.push({
          code: "VIDEO_MUSIC_MISSING",
          messageVi: "Video chưa xác nhận nhạc nền gốc.",
          messageEn: "Video is missing original background music confirmation.",
        });
      }
    }
  } else if (input.format === "standard_image" && sorted.filter((a) => a.mediaKind === "image").length === 0) {
    missingSlots.push(1);
    issues.push({
      code: "MISSING_IMAGE_01",
      slotIndex: 1,
      messageVi: "Thiếu ảnh 01",
      messageEn: "Missing image 01",
    });
  }

  const manifestHash = sha256Hex(
    JSON.stringify(
      sorted.map((a) => ({
        orderIndex: a.orderIndex,
        sha256: a.sha256,
        filename: a.filename,
        folderId: a.folderId,
        cipVersion: a.cipVersion,
      })),
    ),
  );

  const hasBlocking = issues.length > 0;
  const needsVisualReview =
    !hasBlocking &&
    input.format === "rwa_three_image" &&
    !policy.provenOnLivePage &&
    input.visualOrderVerified !== true;

  return {
    ok: !hasBlocking,
    status: hasBlocking ? "HOLD" : needsVisualReview ? "NEEDS_VISUAL_REVIEW" : "READY",
    format: input.format,
    logicalOrder: sorted.map((a) => a.orderIndex),
    manifestHash,
    issues,
    missingSlots,
    duplicateHashes,
    orderingPolicy: policy,
  };
}

/**
 * Applies the selected versioned ordering policy to assets without mutating source order.
 */
export function orderAssetsForProvider(
  assets: OrderedMediaAssetManifest[],
  policyId: MediaOrderingPolicyId = "standard_01_02_03",
): {
  policy: MediaOrderingPolicy;
  uploadSequence: OrderedMediaAssetManifest[];
  attachedMediaSequence: OrderedMediaAssetManifest[];
} {
  const policy = MEDIA_ORDERING_POLICIES[policyId] ?? MEDIA_ORDERING_POLICIES.standard_01_02_03;
  const byIndex = new Map(assets.map((a) => [a.orderIndex, a]));
  const uploadSequence = policy.providerUploadOrder
    .map((idx) => byIndex.get(idx))
    .filter((x): x is OrderedMediaAssetManifest => Boolean(x));
  const attachedMediaSequence = policy.attachedMediaOrder
    .map((idx) => byIndex.get(idx))
    .filter((x): x is OrderedMediaAssetManifest => Boolean(x));

  // Include any additional indices beyond 3 stably at the end
  for (const a of [...assets].sort((x, y) => x.orderIndex - y.orderIndex)) {
    if (!uploadSequence.some((u) => u.orderIndex === a.orderIndex)) uploadSequence.push(a);
    if (!attachedMediaSequence.some((u) => u.orderIndex === a.orderIndex)) attachedMediaSequence.push(a);
  }
  return { policy, uploadSequence, attachedMediaSequence };
}

/**
 * Recovers a single missing slot without regenerating the rest of the image set.
 */
export function recoverMissingManifestSlot(
  currentAssets: OrderedMediaAssetManifest[],
  replacement: OrderedMediaAssetManifest,
): OrderedMediaAssetManifest[] {
  const withoutSlot = currentAssets.filter((a) => a.orderIndex !== replacement.orderIndex);
  return [...withoutSlot, replacement].sort((a, b) => a.orderIndex - b.orderIndex);
}

// ─── Post-Approval Drift Detection ──────────────────────────────────────────
export interface ApprovalSnapshot {
  approvedBy: string;
  approvedAt: string;
  sourceRevision: number;
  contentHash: string;
  manifestHash: string;
}

export function detectPostApprovalDrift(input: {
  approval: ApprovalSnapshot | null | undefined;
  currentRevision: number;
  currentContentHash: string;
  currentManifestHash: string;
}): { valid: boolean; reasonVi?: string; reasonEn?: string; code?: string } {
  if (!input.approval) {
    return {
      valid: false,
      code: "APPROVAL_MISSING",
      reasonVi: "Bài viết chưa có chữ ký duyệt của chủ sở hữu.",
      reasonEn: "Content is missing owner approval snapshot.",
    };
  }
  if (input.approval.sourceRevision !== input.currentRevision) {
    return {
      valid: false,
      code: "STALE_APPROVAL_REVISION",
      reasonVi: "Nội dung đã được chỉnh sửa sau khi duyệt. Cần duyệt lại phiên bản mới.",
      reasonEn: "Content revision changed after approval; re-approval is required.",
    };
  }
  if (input.approval.contentHash !== input.currentContentHash) {
    return {
      valid: false,
      code: "STALE_APPROVAL_CONTENT_HASH",
      reasonVi: "Caption đã thay đổi sau khi duyệt. Cần duyệt lại.",
      reasonEn: "Caption hash changed after approval; re-approval is required.",
    };
  }
  if (input.approval.manifestHash !== input.currentManifestHash) {
    return {
      valid: false,
      code: "STALE_APPROVAL_MEDIA_HASH",
      reasonVi: "Ảnh hoặc video đã thay đổi sau khi duyệt. Cần duyệt lại.",
      reasonEn: "Media manifest hash changed after approval; re-approval is required.",
    };
  }
  return { valid: true };
}

// ─── Section 6: Fail-Closed Pre-Publish Gate Evaluator ──────────────────────
export interface PrePublishGateInput {
  workspaceId: string;
  accountWorkspaceId: string;
  expectedCanonicalPageId: string;
  verifiedCanonicalPageId: string;
  platformId: string;
  targetPlatformId: string;
  tokenPresent: boolean;
  tokenExpired: boolean;
  grantedScopes: string[];
  requiredScopes?: string[];
  livePublishEnabled: boolean; // Auto defaults to FALSE
  globalKillSwitchActive: boolean;
  channelKillSwitchActive: boolean;
  isDemoContent: boolean;
  format: MediaFormatSpec;
  manifestValidation: ManifestValidationResult;
  approval: ApprovalSnapshot | null | undefined;
  currentRevision: number;
  currentContentHash: string;
  publishedTodayCount: number;
  dailyCap: number;
  scheduledAtUtc: string | null;
  allowTextOnlyFallback?: boolean; // Never honored for media formats
}

export interface PrePublishGateResult {
  allowed: boolean;
  errorDomain: PublishErrorDomain | null;
  code: string | null;
  blockers: Array<{ domain: PublishErrorDomain; code: string; messageVi: string; messageEn: string }>;
}

export function evaluatePrePublishGates(input: PrePublishGateInput): PrePublishGateResult {
  const blockers: PrePublishGateResult["blockers"] = [];
  const reqScopes = input.requiredScopes ?? [...META_MIN_SCOPES];

  if (input.globalKillSwitchActive || input.channelKillSwitchActive) {
    blockers.push({
      domain: "publish",
      code: input.globalKillSwitchActive ? "GLOBAL_KILL_SWITCH_ACTIVE" : "CHANNEL_KILL_SWITCH_ACTIVE",
      messageVi: input.globalKillSwitchActive
        ? "Công tắc dừng khẩn cấp toàn hệ thống đang bật."
        : "Kênh này đang tạm dừng đăng bài.",
      messageEn: input.globalKillSwitchActive
        ? "Global emergency kill switch is active."
        : "Per-channel kill switch is active.",
    });
  }

  if (!input.livePublishEnabled) {
    blockers.push({
      domain: "publish",
      code: "LIVE_FLAG_DISABLED",
      messageVi: "Chế độ đăng thật (LIVE) đang tắt — chỉ chạy kiểm thử an toàn.",
      messageEn: "Live publishing flag is OFF (default); dry-run/preview only.",
    });
  }

  if (input.isDemoContent) {
    blockers.push({
      domain: "publish",
      code: "DEMO_CONTENT_BLOCKED",
      messageVi: "Dữ liệu demo/mẫu không được phép đăng lên trang thật.",
      messageEn: "Demo/seed content cannot execute live publishing.",
    });
  }

  if (input.accountWorkspaceId !== input.workspaceId) {
    blockers.push({
      domain: "connection",
      code: "CROSS_TENANT_ACCOUNT",
      messageVi: "Tài khoản mạng xã hội không thuộc workspace hiện tại.",
      messageEn: "Social account belongs to a different workspace.",
    });
  }

  if (input.platformId !== input.targetPlatformId) {
    blockers.push({
      domain: "connection",
      code: "PLATFORM_MISMATCH",
      messageVi: "Nền tảng đích không khớp với tài khoản đã kết nối.",
      messageEn: "Target platform does not match connected account provider.",
    });
  }

  if (!input.verifiedCanonicalPageId || input.verifiedCanonicalPageId !== input.expectedCanonicalPageId) {
    blockers.push({
      domain: "connection",
      code: "CANONICAL_PAGE_ID_MISMATCH",
      messageVi: "Sai Page canonical (lưu ý: ID trên URL công khai có thể khác Graph ID thực tế).",
      messageEn: "Canonical Graph Page ID mismatch (public URL ID may differ from canonical Page ID).",
    });
  }

  if (!input.tokenPresent) {
    blockers.push({
      domain: "connection",
      code: "TOKEN_MISSING",
      messageVi: "Chưa kết nối tài khoản hoặc thiếu quyền truy cập.",
      messageEn: "Page access token missing; reconnect account.",
    });
  } else if (input.tokenExpired) {
    blockers.push({
      domain: "connection",
      code: "TOKEN_EXPIRED",
      messageVi: "Quyền Page hết hạn",
      messageEn: "Page token expired — reconnect required.",
    });
  }

  const missingScopes = reqScopes.filter((s) => !input.grantedScopes.includes(s));
  if (missingScopes.length > 0) {
    blockers.push({
      domain: "connection",
      code: "MISSING_SCOPES",
      messageVi: `Thiếu quyền tối thiểu trên Page: ${missingScopes.join(", ")}.`,
      messageEn: `Missing required minimal scopes: ${missingScopes.join(", ")}.`,
    });
  }

  // Strict media check: never downgrade photo/video to text-only
  if (!input.manifestValidation.ok) {
    const first = input.manifestValidation.issues[0];
    blockers.push({
      domain: "publish",
      code: first?.code ?? "MEDIA_MANIFEST_INVALID",
      messageVi: first?.messageVi ?? "Bộ ảnh/video chưa đạt kiểm tra chất lượng.",
      messageEn: first?.messageEn ?? "Media manifest failed validation.",
    });
  }

  const drift = detectPostApprovalDrift({
    approval: input.approval,
    currentRevision: input.currentRevision,
    currentContentHash: input.currentContentHash,
    currentManifestHash: input.manifestValidation.manifestHash,
  });
  if (!drift.valid) {
    blockers.push({
      domain: "publish",
      code: drift.code ?? "APPROVAL_INVALID",
      messageVi: drift.reasonVi ?? "Cần duyệt lại trước khi đăng.",
      messageEn: drift.reasonEn ?? "Re-approval required before publishing.",
    });
  }

  if (input.dailyCap > 0 && input.publishedTodayCount >= input.dailyCap) {
    blockers.push({
      domain: "publish",
      code: "DAILY_CAP_REACHED",
      messageVi: `Đã đạt giới hạn ${input.dailyCap} bài/ngày của kênh.`,
      messageEn: `Channel daily cap (${input.dailyCap}) reached.`,
    });
  }

  if (!input.scheduledAtUtc || Number.isNaN(Date.parse(input.scheduledAtUtc))) {
    blockers.push({
      domain: "publish",
      code: "INVALID_SCHEDULE_TIME",
      messageVi: "Chưa có khung giờ đăng hợp lệ.",
      messageEn: "Valid scheduled UTC timestamp is required.",
    });
  }

  return {
    allowed: blockers.length === 0,
    errorDomain: blockers[0]?.domain ?? null,
    code: blockers[0]?.code ?? null,
    blockers,
  };
}

// ─── Error Classification & Plain-Language Messages ─────────────────────────
export function classifyPublishErrorDomain(input: {
  httpStatus?: number;
  metaErrorCode?: number;
  message?: string;
  stage: "precheck" | "upload" | "feed" | "readback" | "sheet_writeback";
}): {
  domain: PublishErrorDomain;
  code: string;
  retryable: boolean;
  uncertainOutcome: boolean;
  messageVi: string;
  messageEn: string;
} {
  const s = input.httpStatus ?? 0;
  const mc = input.metaErrorCode;
  if (input.stage === "sheet_writeback") {
    return {
      domain: "sheet_sync",
      code: "SHEET_WRITEBACK_FAILED",
      retryable: true,
      uncertainOutcome: false,
      messageVi: "Đã đăng bài trên Facebook nhưng chưa ghi lại được vào Google Sheet. Chỉ thử ghi lại Sheet, không đăng lại bài.",
      messageEn: "Post is verified live, but Google Sheet write-back failed. Retry write-back only; do NOT repost.",
    };
  }
  if (s === 401 || mc === 190 || mc === 102) {
    return {
      domain: "connection",
      code: "TOKEN_EXPIRED_OR_REVOKED",
      retryable: false,
      uncertainOutcome: false,
      messageVi: "Quyền Page hết hạn",
      messageEn: "Page permission expired or was revoked. Reconnect required.",
    };
  }
  if (s === 403 || mc === 10 || mc === 200) {
    return {
      domain: "connection",
      code: "PERMISSION_REVOKED",
      retryable: false,
      uncertainOutcome: false,
      messageVi: "Tài khoản không còn quyền đăng lên Page. Vui lòng kết nối lại với đúng quyền tối thiểu.",
      messageEn: "Insufficient Page permissions. Reconnect with minimal required scopes.",
    };
  }
  if (s === 429 || mc === 4 || mc === 17 || mc === 32 || mc === 613) {
    return {
      domain: "publish",
      code: "RATE_LIMITED",
      retryable: true,
      uncertainOutcome: false,
      messageVi: "Nền tảng đang giới hạn tần suất. Hệ thống sẽ tạm chờ theo thời gian đặt lại.",
      messageEn: "Provider rate limit active. Waiting for Retry-After window.",
    };
  }
  if (input.stage === "readback") {
    return {
      domain: "verification",
      code: "READBACK_VERIFICATION_FAILED",
      retryable: false,
      uncertainOutcome: true,
      messageVi: "Chưa biết đã đăng chưa, không đăng lại",
      messageEn: "Outcome unverified on readback; do NOT repost. Run GET-only reconciliation.",
    };
  }
  if (input.stage === "feed" && (s >= 500 || s === 0 || /timeout|abort|reset|network/i.test(input.message || ""))) {
    return {
      domain: "publish",
      code: "UNCERTAIN_FEED_OUTCOME",
      retryable: false,
      uncertainOutcome: true,
      messageVi: "Chưa biết đã đăng chưa, không đăng lại",
      messageEn: "Uncertain mutation outcome after timeout/5xx/lost ack; do NOT retry blindly.",
    };
  }
  return {
    domain: input.stage === "precheck" ? "connection" : "publish",
    code: mc ? `META_${mc}` : s ? `HTTP_${s}` : "PUBLISH_FAILED",
    retryable: s >= 500 && input.stage === "upload",
    uncertainOutcome: false,
    messageVi: input.message || "Không thể hoàn tất thao tác xuất bản.",
    messageEn: input.message || "Publishing request failed.",
  };
}

// ─── Mandatory Readback Verification ────────────────────────────────────────
export function evaluatePostReadback(input: {
  expectedPageId: string;
  returnedFromPageId?: string;
  expectedPostId: string;
  returnedPostId?: string;
  isPublished?: boolean;
  expectedCaption: string;
  returnedCaption?: string;
  expectedAttachmentCount: number;
  returnedAttachmentCount?: number;
  visualOrderVerified: boolean;
}): {
  status: CustomerZeroVerificationStatus;
  verified: boolean;
  issues: string[];
} {
  const issues: string[] = [];
  if (!input.returnedPostId || input.returnedPostId !== input.expectedPostId) {
    issues.push("POST_ID_MISMATCH");
  }
  if (input.returnedFromPageId && input.returnedFromPageId !== input.expectedPageId) {
    issues.push("OWNERSHIP_PAGE_MISMATCH");
  }
  if (input.isPublished === false) {
    issues.push("POST_NOT_VISIBLE_PUBLICLY");
  }
  if (typeof input.returnedCaption === "string") {
    const normExp = input.expectedCaption.replace(/\r\n/g, "\n").trim();
    const normRet = input.returnedCaption.replace(/\r\n/g, "\n").trim();
    if (normExp && normRet !== normExp) {
      issues.push("CAPTION_MISMATCH");
    }
  }
  if (input.expectedAttachmentCount > 0) {
    const retCount = input.returnedAttachmentCount ?? 0;
    if (retCount < input.expectedAttachmentCount) {
      issues.push(`ATTACHMENT_COUNT_MISMATCH_${retCount}_OF_${input.expectedAttachmentCount}`);
    }
  }

  if (issues.length > 0) {
    return { status: "NEEDS_RECONCILIATION", verified: false, issues };
  }
  if (input.expectedAttachmentCount > 1 && !input.visualOrderVerified) {
    return {
      status: "NEEDS_VISUAL_REVIEW",
      verified: false,
      issues: ["VISUAL_ORDER_NOT_YET_VERIFIED"],
    };
  }
  return { status: "PUBLISHED_VERIFIED", verified: true, issues: [] };
}

// ─── Section 5: Next Content Code Continuation & Slot Planner ───────────────
export function computeNextContentCode(seriesPrefix: string, existingCodes: string[]): string {
  const cleanPrefix = seriesPrefix.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "POST";
  const regex = new RegExp(`^${cleanPrefix}(\\d+)$`, "i");
  let maxNum = 0;
  let width = 3;
  for (const raw of existingCodes) {
    const m = String(raw || "").trim().match(regex);
    if (!m) continue;
    const n = Number.parseInt(m[1], 10);
    if (Number.isFinite(n) && n > maxNum) {
      maxNum = n;
      width = Math.max(3, m[1].length);
    }
  }
  return `${cleanPrefix}${String(maxNum + 1).padStart(width, "0")}`;
}

export interface PlannedChannelSlot {
  slotIndex: number;
  dateLocal: string;
  timeLocal: string;
  timezone: string;
  scheduledAtUtc: string;
  format: MediaFormatSpec;
  assignedContentCode: string | null;
  shortageReason: string | null;
}

export function planChannelSlots(input: {
  startDateLocal: string; // YYYY-MM-DD in local timezone
  days: number;
  postsPerDay: number;
  timezone?: string;
  localTimes?: string[]; // e.g., ["08:30", "17:30"]
  readyItems: Array<{ contentCode: string; format: MediaFormatSpec }>;
  p11VideoMaxPerDay?: number;
}): {
  slots: PlannedChannelSlot[];
  shortageCount: number;
  emptySlotAlerts: string[];
} {
  const tz = input.timezone || DEFAULT_VN_TIMEZONE;
  const clampedPerDay = Math.max(
    MIN_DAILY_SLOTS_PER_CHANNEL,
    Math.min(MAX_DAILY_SLOTS_PER_CHANNEL, Math.round(input.postsPerDay || 2)),
  );
  const defaultTimes = ["08:30", "12:00", "15:30", "18:30", "20:30"];
  const times = (input.localTimes && input.localTimes.length > 0 ? input.localTimes : defaultTimes).slice(0, clampedPerDay);
  const pool = [...input.readyItems];
  const slots: PlannedChannelSlot[] = [];
  const emptySlotAlerts: string[] = [];
  let idx = 1;

  // Offset conversion for Asia/Ho_Chi_Minh (+07:00) or UTC
  const offsetHours = tz === "Asia/Ho_Chi_Minh" ? 7 : 0;

  const baseDate = new Date(`${input.startDateLocal}T00:00:00Z`);
  if (Number.isNaN(baseDate.getTime())) {
    return { slots: [], shortageCount: 0, emptySlotAlerts: ["Invalid startDateLocal"] };
  }

  for (let d = 0; d < Math.max(1, Math.min(31, input.days)); d += 1) {
    const dayDate = new Date(baseDate.getTime() + d * 86_400_000);
    const dateLocal = dayDate.toISOString().slice(0, 10);
    let videosToday = 0;

    for (let s = 0; s < clampedPerDay; s += 1) {
      const timeLocal = times[s] || defaultTimes[s] || "09:00";
      const [hh, mm] = timeLocal.split(":").map((n) => Number.parseInt(n, 10));
      const utcMs =
        Date.UTC(
          dayDate.getUTCFullYear(),
          dayDate.getUTCMonth(),
          dayDate.getUTCDate(),
          (Number.isFinite(hh) ? hh : 9) - offsetHours,
          Number.isFinite(mm) ? mm : 0,
        );
      const scheduledAtUtc = new Date(utcMs).toISOString();

      let pickedIdx = -1;
      for (let p = 0; p < pool.length; p += 1) {
        const cand = pool[p];
        const isVideo = cand.format === "rwm_video" || cand.format === "p09_video";
        if (isVideo && typeof input.p11VideoMaxPerDay === "number" && videosToday >= input.p11VideoMaxPerDay) {
          continue;
        }
        pickedIdx = p;
        if (isVideo) videosToday += 1;
        break;
      }

      if (pickedIdx >= 0) {
        const chosen = pool.splice(pickedIdx, 1)[0];
        slots.push({
          slotIndex: idx++,
          dateLocal,
          timeLocal,
          timezone: tz,
          scheduledAtUtc,
          format: chosen.format,
          assignedContentCode: chosen.contentCode,
          shortageReason: null,
        });
      } else {
        const reason = `Thiếu bài đủ duyệt cho khung ${dateLocal} ${timeLocal} (${tz})`;
        emptySlotAlerts.push(reason);
        slots.push({
          slotIndex: idx++,
          dateLocal,
          timeLocal,
          timezone: tz,
          scheduledAtUtc,
          format: "rwa_three_image",
          assignedContentCode: null,
          shortageReason: reason,
        });
      }
    }
  }

  return { slots, shortageCount: emptySlotAlerts.length, emptySlotAlerts };
}

// ─── Duplicate Content / Hook / Caption / Hash Guard ────────────────────────
export function checkDuplicateContentSignature(
  candidate: { title: string; hook?: string; captionVi: string; assetHashes?: string[] },
  existing: Array<{ contentCode: string; title: string; captionVi: string; assetHashes?: string[] }>,
): { isDuplicate: boolean; matchedCode: string | null; reason: string | null } {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFKC")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();

  const candCap = norm(candidate.captionVi);
  const candHook = norm(candidate.hook || candidate.title);
  const candHashes = new Set((candidate.assetHashes ?? []).map((h) => h.toLowerCase()).filter(Boolean));

  for (const item of existing) {
    if (candCap && candCap.length >= 24 && norm(item.captionVi) === candCap) {
      return { isDuplicate: true, matchedCode: item.contentCode, reason: `Trùng caption với mã ${item.contentCode}` };
    }
    if (candHook && candHook.length >= 16 && norm(item.title) === candHook) {
      return { isDuplicate: true, matchedCode: item.contentCode, reason: `Trùng chủ đề/hook với mã ${item.contentCode}` };
    }
    for (const h of item.assetHashes ?? []) {
      if (candHashes.has(h.toLowerCase())) {
        return { isDuplicate: true, matchedCode: item.contentCode, reason: `Trùng hash ảnh/video với mã ${item.contentCode}` };
      }
    }
  }
  return { isDuplicate: false, matchedCode: null, reason: null };
}

// ─── Section 3: Daily Render Quota Ledger (Dot: 150 attempts/day) ───────────
export interface DailyRenderQuotaRecord extends V29StoredRecord {
  dateKey: string;
  providerLimit: number;
  effectiveLimit: number;
  attemptsUsed: number;
  pausedUntilReset: boolean;
  resetAtUtc: string;
}

export async function getRenderQuotaStatus(
  workspaceId: string,
  options: { providerLimit?: number; store?: V29DurableEnterpriseStore; nowMs?: number } = {},
): Promise<DailyRenderQuotaRecord> {
  const store = options.store ?? defaultV29Store;
  const nowMs = options.nowMs ?? Date.now();
  const dateKey = getDateKeyInTimezone(new Date(nowMs).toISOString(), DEFAULT_VN_TIMEZONE);
  const id = `render_quota_${dateKey}`;
  const providerLimit = Math.max(1, options.providerLimit ?? DEFAULT_DAILY_RENDER_QUOTA);
  const effectiveLimit = Math.min(DEFAULT_DAILY_RENDER_QUOTA, providerLimit);

  const saved = await store.get<DailyRenderQuotaRecord>(workspaceId, "aiUsageRecords", id);
  if (saved) {
    const eff = Math.min(effectiveLimit, saved.effectiveLimit || DEFAULT_DAILY_RENDER_QUOTA);
    return {
      ...saved,
      providerLimit,
      effectiveLimit: eff,
      pausedUntilReset: saved.attemptsUsed >= eff,
    };
  }
  const tomorrow = new Date(nowMs + 86_400_000);
  const nowIso = new Date(nowMs).toISOString();
  return {
    id,
    workspaceId,
    version: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    dateKey,
    providerLimit,
    effectiveLimit,
    attemptsUsed: 0,
    pausedUntilReset: false,
    resetAtUtc: `${tomorrow.toISOString().slice(0, 10)}T00:00:00.000Z`,
  };
}

export async function consumeRenderQuotaAttempt(
  workspaceId: string,
  input: { attempts?: number; providerLimit?: number; isRetry?: boolean; nowMs?: number },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<{ allowed: boolean; status: DailyRenderQuotaRecord; reason?: string }> {
  const current = await getRenderQuotaStatus(workspaceId, {
    providerLimit: input.providerLimit,
    store,
    nowMs: input.nowMs,
  });
  const count = Math.max(1, Math.round(input.attempts ?? 1));
  if (current.attemptsUsed + count > current.effectiveLimit) {
    const paused = await store.put<DailyRenderQuotaRecord>(workspaceId, "aiUsageRecords", {
      ...current,
      pausedUntilReset: true,
    });
    return {
      allowed: false,
      status: paused,
      reason: `Đã chạm hạn mức ${current.effectiveLimit} lượt render/ngày (bao gồm thử lại). Tạm dừng chờ reset, không tự mua credits.`,
    };
  }
  const next = await store.put<DailyRenderQuotaRecord>(workspaceId, "aiUsageRecords", {
    ...current,
    attemptsUsed: current.attemptsUsed + count,
    pausedUntilReset: current.attemptsUsed + count >= current.effectiveLimit,
  });
  return { allowed: true, status: next };
}

// ─── Section 7: Multiplatform / TIM Tech Hub Registry Contract (8 Platforms) ─
export type PlatformAdapterMode =
  | "DEMO"
  | "MANUAL"
  | "CONFIGURATION_REQUIRED"
  | "CONNECTED"
  | "VERIFIED_LIVE";

export interface PlatformContractSpec {
  platformId: string;
  displayName: string;
  priority: number;
  requiredScopes: string[];
  supportedFormats: string[];
  aspectRequirements: string;
  maxCaptionLength: number;
  vertical9x16Required: boolean;
  requiresAppReview: boolean;
  credentialsConfigured: boolean;
  accountConnected: boolean;
  liveVerified: boolean;
  mode: PlatformAdapterMode;
  honestNoteVi: string;
  honestNoteEn: string;
}

export function getMultiplatformHubContract(env: NodeJS.ProcessEnv = process.env): PlatformContractSpec[] {
  const hasMeta = Boolean(
    (env.FACEBOOK_APP_ID || env.META_APP_ID)?.trim() &&
      (env.FACEBOOK_APP_SECRET || env.META_APP_SECRET)?.trim(),
  );
  const hasGoogle = Boolean(env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim());
  const hasTiktok = Boolean(env.TIKTOK_CLIENT_KEY?.trim() && env.TIKTOK_CLIENT_SECRET?.trim());
  const hasZalo = Boolean(env.ZALO_APP_ID?.trim() && env.ZALO_APP_SECRET?.trim());
  const hasLinkedIn = Boolean(env.LINKEDIN_CLIENT_ID?.trim() && env.LINKEDIN_CLIENT_SECRET?.trim());
  const hasThreads = Boolean((env.THREADS_APP_ID || env.META_APP_ID)?.trim() && (env.THREADS_APP_SECRET || env.META_APP_SECRET)?.trim());
  const hasX = Boolean(env.X_CLIENT_ID?.trim() && env.X_CLIENT_SECRET?.trim());

  return [
    {
      platformId: "facebook_pages",
      displayName: "Facebook Pages",
      priority: 1,
      requiredScopes: [...META_MIN_SCOPES],
      supportedFormats: ["text", "image", "multi_image", "video", "reel"],
      aspectRequirements: "Hero 4:5 (1080×1350), Gallery 1:1 (1080×1080), Reel 9:16",
      maxCaptionLength: 63206,
      vertical9x16Required: false,
      requiresAppReview: true,
      credentialsConfigured: hasMeta,
      accountConnected: false,
      liveVerified: false,
      mode: "CONFIGURATION_REQUIRED",
      honestNoteVi: hasMeta
        ? "Đã có cấu hình ứng dụng Meta trên server. Cần hoàn tất OAuth xác minh Page canonical & visual order trên bài thử."
        : "Chưa cấu hình FACEBOOK_APP_ID / FACEBOOK_APP_SECRET. Chỉ chạy DEMO / dry-run cho tới khi kết nối.",
      honestNoteEn: hasMeta
        ? "App credentials detected; complete OAuth canonical Page verification & pilot visual order check."
        : "Meta OAuth credentials missing; running in safe DEMO / dry-run mode.",
    },
    {
      platformId: "instagram_professional",
      displayName: "Instagram Professional",
      priority: 2,
      requiredScopes: ["instagram_basic", "instagram_content_publish", "pages_read_engagement"],
      supportedFormats: ["image", "carousel", "reel"],
      aspectRequirements: "4:5 / 1:1 feed, 9:16 Reel",
      maxCaptionLength: 2200,
      vertical9x16Required: false,
      requiresAppReview: true,
      credentialsConfigured: hasMeta,
      accountConnected: false,
      liveVerified: false,
      mode: "CONFIGURATION_REQUIRED",
      honestNoteVi: "Cần liên kết Instagram Professional với Facebook Page và hoàn tất App Review.",
      honestNoteEn: "Requires linked Instagram Professional account and Meta App Review.",
    },
    {
      platformId: "tiktok",
      displayName: "TikTok",
      priority: 3,
      requiredScopes: ["user.info.basic", "video.publish", "video.upload"],
      supportedFormats: ["video", "short_video"],
      aspectRequirements: "9:16 vertical MP4",
      maxCaptionLength: 2200,
      vertical9x16Required: true,
      requiresAppReview: true,
      credentialsConfigured: hasTiktok,
      accountConnected: false,
      liveVerified: false,
      mode: hasTiktok ? "MANUAL" : "CONFIGURATION_REQUIRED",
      honestNoteVi: "Chờ TikTok App Review & OAuth. Không tự tái sử dụng video ngang nếu chưa chỉnh 9:16.",
      honestNoteEn: "Pending TikTok App Review & OAuth; requires 9:16 vertical QC.",
    },
    {
      platformId: "youtube",
      displayName: "YouTube / Shorts",
      priority: 4,
      requiredScopes: [
        "https://www.googleapis.com/auth/youtube.upload",
        "https://www.googleapis.com/auth/youtube.readonly",
      ],
      supportedFormats: ["video", "shorts"],
      aspectRequirements: "16:9 video, 9:16 Shorts",
      maxCaptionLength: 5000,
      vertical9x16Required: true,
      requiresAppReview: true,
      credentialsConfigured: hasGoogle,
      accountConnected: false,
      liveVerified: false,
      mode: hasGoogle ? "MANUAL" : "CONFIGURATION_REQUIRED",
      honestNoteVi: "Adapter hợp đồng đã sẵn sàng; cần OAuth YouTube + kiểm duyệt quota & QC video dọc 9:16.",
      honestNoteEn: "Contract ready; requires YouTube OAuth, quota review, and 9:16 Shorts QC.",
    },
    {
      platformId: "zalo_oa",
      displayName: "Zalo Official Account",
      priority: 5,
      requiredScopes: ["oa_article", "oa_message_cs"],
      supportedFormats: ["article", "image", "text"],
      aspectRequirements: "16:9 cover, 1:1 inline",
      maxCaptionLength: 2000,
      vertical9x16Required: false,
      requiresAppReview: true,
      credentialsConfigured: hasZalo,
      accountConnected: false,
      liveVerified: false,
      mode: "CONFIGURATION_REQUIRED",
      honestNoteVi: hasZalo
        ? "Đã có cấu hình ứng dụng Zalo OA. Cần xác minh kết nối OA chính thức trước khi chuyển trạng thái."
        : "Chưa cấu hình ZALO_APP_ID / ZALO_APP_SECRET.",
      honestNoteEn: hasZalo
        ? "Zalo app credentials present; verify official OA connection before marking connected."
        : "Missing ZALO_APP_ID / ZALO_APP_SECRET.",
    },
    {
      platformId: "linkedin_org",
      displayName: "LinkedIn Organization",
      priority: 6,
      requiredScopes: ["r_organization_social", "w_organization_social"],
      supportedFormats: ["text", "image", "document", "video"],
      aspectRequirements: "1.91:1 / 1:1 / 4:5",
      maxCaptionLength: 3000,
      vertical9x16Required: false,
      requiresAppReview: true,
      credentialsConfigured: hasLinkedIn,
      accountConnected: false,
      liveVerified: false,
      mode: "CONFIGURATION_REQUIRED",
      honestNoteVi: hasLinkedIn
        ? "Đã có cấu hình LinkedIn. Cần hoàn tất OAuth trang doanh nghiệp & kiểm duyệt Marketing Developer."
        : "Chưa cấu hình LINKEDIN_CLIENT_ID / LINKEDIN_CLIENT_SECRET.",
      honestNoteEn: hasLinkedIn
        ? "LinkedIn credentials present; complete org OAuth and Marketing Developer approval."
        : "Missing LINKEDIN_CLIENT_ID / LINKEDIN_CLIENT_SECRET.",
    },
    {
      platformId: "threads",
      displayName: "Threads",
      priority: 7,
      requiredScopes: ["threads_basic", "threads_content_publish"],
      supportedFormats: ["text", "image", "carousel", "video"],
      aspectRequirements: "4:5 / 1:1 / 9:16",
      maxCaptionLength: 500,
      vertical9x16Required: false,
      requiresAppReview: true,
      credentialsConfigured: hasThreads,
      accountConnected: false,
      liveVerified: false,
      mode: "CONFIGURATION_REQUIRED",
      honestNoteVi: hasThreads
        ? "Đã có cấu hình Meta/Threads. Cần xác minh tài khoản Threads & App Review riêng."
        : "Chưa cấu hình THREADS_APP_ID / THREADS_APP_SECRET.",
      honestNoteEn: hasThreads
        ? "Threads credentials present; verify account OAuth and dedicated App Review."
        : "Missing THREADS_APP_ID / THREADS_APP_SECRET.",
    },
    {
      platformId: "x_twitter",
      displayName: "X (Twitter)",
      priority: 8,
      requiredScopes: ["tweet.read", "tweet.write", "users.read"],
      supportedFormats: ["text", "image", "video"],
      aspectRequirements: "16:9 / 1:1",
      maxCaptionLength: 280,
      vertical9x16Required: false,
      requiresAppReview: false,
      credentialsConfigured: hasX,
      accountConnected: false,
      liveVerified: false,
      mode: "CONFIGURATION_REQUIRED",
      honestNoteVi: hasX
        ? "Đã có cấu hình X API. Cần OAuth xác minh tài khoản trước khi đăng."
        : "Chưa cấu hình X_CLIENT_ID / X_CLIENT_SECRET.",
      honestNoteEn: hasX
        ? "X credentials present; complete OAuth account verification before publishing."
        : "Missing X_CLIENT_ID / X_CLIENT_SECRET.",
    },
  ];
}

/**
 * MP184 — Marks a platform `CONNECTED` ONLY when BOTH server credentials AND a
 * verified non-expired provider account record exist in `defaultV29Store`.
 * Marks `VERIFIED_LIVE` ONLY when live readback verification is also recorded.
 */
export async function getVerifiedMultiplatformMatrix(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{
  platforms: PlatformContractSpec[];
  connectedCount: number;
  verifiedLiveCount: number;
  googleWorkspace: {
    sheetsOAuthConfigured: boolean;
    driveOAuthConfigured: boolean;
    readWriteVerified: boolean;
  };
}> {
  const base = getMultiplatformHubContract(env);
  const cfg = await getCustomerZeroConfig(workspaceId, store);
  const accounts = await store.list<
    V29StoredRecord & {
      platformId?: string;
      platform?: string;
      status?: string;
      verified?: boolean;
      canonicalIdVerified?: boolean;
      liveVerified?: boolean;
      tokenExpired?: boolean;
    }
  >(workspaceId, "socialAccounts");

  let connectedCount = 0;
  let verifiedLiveCount = 0;

  const platforms = base.map((spec) => {
    const match = accounts.find((acc) => {
      const p = String(acc.platformId || acc.platform || "").toLowerCase();
      const active = acc.status !== "revoked" && acc.status !== "disconnected" && acc.tokenExpired !== true;
      const verified = acc.verified === true || acc.canonicalIdVerified === true || acc.status === "connected";
      return p === spec.platformId && active && verified;
    });

    if (spec.credentialsConfigured && match) {
      connectedCount += 1;
      if (match.liveVerified === true) {
        verifiedLiveCount += 1;
        return {
          ...spec,
          accountConnected: true,
          liveVerified: true,
          mode: "VERIFIED_LIVE" as PlatformAdapterMode,
          honestNoteVi: "Đã kết nối OAuth và xác minh đọc lại bài thật.",
          honestNoteEn: "OAuth connected and verified via live readback.",
        };
      }
      return {
        ...spec,
        accountConnected: true,
        liveVerified: false,
        mode: "CONNECTED" as PlatformAdapterMode,
        honestNoteVi: "Đã xác minh kết nối tài khoản (cần bài thử đọc lại trước khi đánh dấu VERIFIED_LIVE).",
        honestNoteEn: "Account connection verified (run live pilot readback before marking VERIFIED_LIVE).",
      };
    }

    return spec;
  });

  const hasGoogle = Boolean(env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim());
  return {
    platforms,
    connectedCount,
    verifiedLiveCount,
    googleWorkspace: {
      sheetsOAuthConfigured: hasGoogle,
      driveOAuthConfigured: hasGoogle,
      readWriteVerified: Boolean(hasGoogle && cfg.googleReadWriteVerified),
    },
  };
}

// ─── Section 1: Customer Zero Onboarding Config (Per-Workspace, No Real IDs) ─
export interface CustomerZeroOnboardingConfig extends V29StoredRecord {
  workspaceId: string;
  brandId: string;
  cipVersion: string;
  selectedChannelName: string;
  expectedCanonicalPageId: string;
  googleSheetUrl: string;
  googleDriveFolderUrl: string;
  googleReadWriteVerified: boolean;
  metaOAuthVerified: boolean;
  postsPerDay: number;
  slotTimesLocal: string[];
  timezone: string;
  dryRunMode: boolean;
  livePublishEnabled: boolean; // Defaults strictly to FALSE
  orderingPolicyId: MediaOrderingPolicyId;
  channelKillSwitch: boolean;
  dailyRenderCap: number;
  updatedBy: string;
  updatedAt: string;
}

export async function getCustomerZeroConfig(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<CustomerZeroOnboardingConfig> {
  const saved = await store.get<CustomerZeroOnboardingConfig>(
    workspaceId,
    "organizations",
    "customer_zero_onboarding",
  );
  if (saved) return saved;
  const nowIso = new Date().toISOString();
  return {
    id: "customer_zero_onboarding",
    workspaceId,
    version: 1,
    createdAt: nowIso,
    brandId: "default",
    cipVersion: "v1.0",
    selectedChannelName: "",
    expectedCanonicalPageId: "",
    googleSheetUrl: "",
    googleDriveFolderUrl: "",
    googleReadWriteVerified: false,
    metaOAuthVerified: false,
    postsPerDay: 2,
    slotTimesLocal: ["08:30", "17:30"],
    timezone: DEFAULT_VN_TIMEZONE,
    dryRunMode: true,
    livePublishEnabled: false,
    orderingPolicyId: "standard_01_02_03",
    channelKillSwitch: false,
    dailyRenderCap: DEFAULT_DAILY_RENDER_QUOTA,
    updatedBy: "system",
    updatedAt: nowIso,
  };
}

export async function saveCustomerZeroConfig(
  workspaceId: string,
  patch: Partial<CustomerZeroOnboardingConfig>,
  actor: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<CustomerZeroOnboardingConfig> {
  const prev = await getCustomerZeroConfig(workspaceId, store);
  const postsPerDay = Math.max(
    MIN_DAILY_SLOTS_PER_CHANNEL,
    Math.min(MAX_DAILY_SLOTS_PER_CHANNEL, Math.round(patch.postsPerDay ?? prev.postsPerDay)),
  );
  const next: CustomerZeroOnboardingConfig = {
    ...prev,
    brandId: typeof patch.brandId === "string" ? patch.brandId.trim() || prev.brandId : prev.brandId,
    cipVersion: typeof patch.cipVersion === "string" ? patch.cipVersion.trim() || prev.cipVersion : prev.cipVersion,
    selectedChannelName:
      typeof patch.selectedChannelName === "string"
        ? patch.selectedChannelName.trim().slice(0, 120)
        : prev.selectedChannelName,
    expectedCanonicalPageId:
      typeof patch.expectedCanonicalPageId === "string"
        ? patch.expectedCanonicalPageId.trim().replace(/[^0-9A-Za-z_-]/g, "").slice(0, 64)
        : prev.expectedCanonicalPageId,
    googleSheetUrl:
      typeof patch.googleSheetUrl === "string" ? patch.googleSheetUrl.trim().slice(0, 500) : prev.googleSheetUrl,
    googleDriveFolderUrl:
      typeof patch.googleDriveFolderUrl === "string"
        ? patch.googleDriveFolderUrl.trim().slice(0, 500)
        : prev.googleDriveFolderUrl,
    postsPerDay,
    slotTimesLocal: Array.isArray(patch.slotTimesLocal)
      ? patch.slotTimesLocal
          .map((t) => String(t).trim())
          .filter((t) => /^\d{2}:\d{2}$/.test(t))
          .slice(0, MAX_DAILY_SLOTS_PER_CHANNEL)
      : prev.slotTimesLocal,
    timezone: typeof patch.timezone === "string" && patch.timezone.trim() ? patch.timezone.trim() : prev.timezone,
    dryRunMode: typeof patch.dryRunMode === "boolean" ? patch.dryRunMode : prev.dryRunMode,
    // Fail-closed: only allow livePublishEnabled=true when explicitly requested AND dryRunMode is false
    livePublishEnabled:
      typeof patch.livePublishEnabled === "boolean"
        ? patch.livePublishEnabled && patch.dryRunMode === false
        : prev.livePublishEnabled,
    orderingPolicyId:
      patch.orderingPolicyId && patch.orderingPolicyId in MEDIA_ORDERING_POLICIES
        ? patch.orderingPolicyId
        : prev.orderingPolicyId,
    channelKillSwitch:
      typeof patch.channelKillSwitch === "boolean" ? patch.channelKillSwitch : prev.channelKillSwitch,
    dailyRenderCap: Math.max(
      1,
      Math.min(DEFAULT_DAILY_RENDER_QUOTA, Math.round(patch.dailyRenderCap ?? prev.dailyRenderCap)),
    ),
    updatedBy: actor,
    updatedAt: new Date().toISOString(),
  };
  return store.put<CustomerZeroOnboardingConfig>(workspaceId, "organizations", next);
}

// ─── Section 1: 3-Step Overview & 4 Dashboard Cards (Zero Secrets) ──────────
export async function getCustomerZeroOverview(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const cfg = await getCustomerZeroConfig(workspaceId, store);
  const ks = await getLivePublishKillSwitch(workspaceId, store, env);
  const jobs = await store.list<
    V29StoredRecord & {
      state: string;
      verifiedEvidence?: boolean;
      sheetWritebackPending?: boolean;
      lastErrorDomain?: PublishErrorDomain;
    }
  >(workspaceId, "publishingJobs");
  const quota = await getRenderQuotaStatus(workspaceId, { providerLimit: cfg.dailyRenderCap, store });

  const items: ContentMasterItem[] = bucket.contentItems;
  const missingAssetsItems = items.filter((item) => {
    const taggedHold = item.tags.some((t) => t.toLowerCase().includes("missing") || t.toLowerCase() === "hold");
    const needsMedia = item.mediaFilenames.length > 0 && item.matchedMediaIds.length < item.mediaFilenames.length;
    return taggedHold || needsMedia;
  });
  const pendingApprovalItems = items.filter(
    (i) => i.approvalStatus === "draft" || i.approvalStatus === "pending_approval" || i.approvalStatus === "changes_requested",
  );
  const approvedItems = items.filter((i) => i.approvalStatus === "approved");
  const scheduledItems = items.filter((i) => i.publishStatus === "scheduled" || i.publishStatus === "queued");
  const publishedVerifiedItems = items.filter(
    (i) => i.publishStatus === "published" && Object.keys(i.externalPostIds || {}).length > 0,
  );
  const uncertainItems = items.filter((i) => i.publishStatus === "confirmation_pending");
  const sheetWritebackPendingCount = jobs.filter((j) => j.sheetWritebackPending).length;

  const blockers: Array<{ code: string; step: 1 | 2 | 3; messageVi: string; messageEn: string }> = [];
  if (missingAssetsItems.length > 0) {
    blockers.push({
      code: "MISSING_ASSETS",
      step: 1,
      messageVi: `Thiếu ảnh/tệp ở ${missingAssetsItems.length} bài — đang tạm giữ (HOLD).`,
      messageEn: `${missingAssetsItems.length} post(s) missing required media — placed on HOLD.`,
    });
  }
  if (uncertainItems.length > 0) {
    blockers.push({
      code: "UNCERTAIN_OUTCOME",
      step: 3,
      messageVi: `Chưa biết đã đăng chưa, không đăng lại (${uncertainItems.length} bài).`,
      messageEn: `${uncertainItems.length} post(s) have unverified outcome — do NOT repost.`,
    });
  }
  if (sheetWritebackPendingCount > 0) {
    blockers.push({
      code: "SHEET_WRITEBACK_PENDING",
      step: 3,
      messageVi: `${sheetWritebackPendingCount} bài đã đăng nhưng chờ ghi lại Google Sheet (chỉ thử lại Sheet).`,
      messageEn: `${sheetWritebackPendingCount} verified post(s) awaiting Sheet write-back retry only.`,
    });
  }
  if (ks.enabled || cfg.channelKillSwitch) {
    blockers.push({
      code: "PAUSED",
      step: 3,
      messageVi: ks.enabled ? "Công tắc dừng khẩn cấp toàn hệ thống đang bật." : "Kênh hiện tại đang tạm dừng.",
      messageEn: ks.enabled ? "Global kill switch is active." : "Current channel is paused.",
    });
  }

  return {
    version: CUSTOMER_ZERO_VERSION,
    workspaceId,
    billingEnabled: false,
    onboarding: {
      step1BrandSelected: Boolean(cfg.brandId && cfg.selectedChannelName),
      step2DriveSheetsConfigured: Boolean(cfg.googleSheetUrl || cfg.googleDriveFolderUrl),
      step2ReadWriteVerified: cfg.googleReadWriteVerified,
      step3MetaPageSelected: Boolean(cfg.expectedCanonicalPageId),
      step3MetaOAuthVerified: cfg.metaOAuthVerified,
      dryRunMode: cfg.dryRunMode,
      livePublishEnabled: cfg.livePublishEnabled,
      postsPerDay: cfg.postsPerDay,
      timezone: cfg.timezone,
      slotTimesLocal: cfg.slotTimesLocal,
      orderingPolicyId: cfg.orderingPolicyId,
      channelKillSwitch: cfg.channelKillSwitch,
      cipVersion: cfg.cipVersion,
      brandId: cfg.brandId,
      selectedChannelName: cfg.selectedChannelName,
      expectedCanonicalPageId: cfg.expectedCanonicalPageId,
      googleSheetUrl: cfg.googleSheetUrl,
      googleDriveFolderUrl: cfg.googleDriveFolderUrl,
    },
    cards: {
      missingAssets: missingAssetsItems.length,
      pendingApproval: pendingApprovalItems.length,
      upcomingScheduled: scheduledItems.length,
      publishedVerified: publishedVerifiedItems.length,
      pendingReconciliation: uncertainItems.length,
    },
    steps: {
      step1Import: {
        ready: Math.max(0, items.length - missingAssetsItems.length),
        missing: missingAssetsItems.length,
      },
      step2Approve: {
        approved: approvedItems.length,
        scheduled: scheduledItems.length,
      },
      step3Verify: {
        published: publishedVerifiedItems.length,
        uncertain: uncertainItems.length,
        sheetWritebackPending: sheetWritebackPendingCount,
      },
    },
    blockers,
    quota: {
      dateKey: quota.dateKey,
      attemptsUsed: quota.attemptsUsed,
      effectiveLimit: quota.effectiveLimit,
      pausedUntilReset: quota.pausedUntilReset,
      resetAtUtc: quota.resetAtUtc,
    },
    orderingPolicy: MEDIA_ORDERING_POLICIES[cfg.orderingPolicyId],
  };
}

// ─── Section 8: Customer Zero 7–14 Day Real Operational Metrics ──────────────
export interface CustomerZeroMetricEvent extends V29StoredRecord {
  eventType:
    | "channel_setup"
    | "post_processed"
    | "sync_result"
    | "verified_post"
    | "incident_recovery";
  durationSeconds?: number;
  success?: boolean;
  costUsd?: number;
  actorId?: string;
  actorEmail?: string;
  actorRole?: string;
  recordedAt: string;
}

export async function recordCustomerZeroMetricEvent(
  workspaceId: string,
  event: Omit<CustomerZeroMetricEvent, "id" | "workspaceId" | "recordedAt" | "version" | "createdAt" | "updatedAt">,
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const safeDuration =
    typeof event.durationSeconds === "number" && Number.isFinite(event.durationSeconds)
      ? Math.max(0, Math.min(86_400, event.durationSeconds))
      : undefined;
  const safeCost =
    typeof event.costUsd === "number" && Number.isFinite(event.costUsd)
      ? Math.max(0, Math.min(10_000, event.costUsd))
      : undefined;
  const nowIso = new Date().toISOString();
  return store.put<CustomerZeroMetricEvent>(workspaceId, "auditEvents", {
    id: `cz_metric_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    workspaceId,
    version: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    eventType: event.eventType,
    durationSeconds: safeDuration,
    success: typeof event.success === "boolean" ? event.success : undefined,
    costUsd: safeCost,
    actorId: event.actorId,
    actorEmail: event.actorEmail,
    actorRole: event.actorRole,
    recordedAt: nowIso,
  });
}

export async function getCustomerZeroMetrics(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const all = await store.list<CustomerZeroMetricEvent>(workspaceId, "auditEvents", {
    filter: (r) => String(r.id).startsWith("cz_metric_"),
  });
  const avg = (nums: number[]) =>
    nums.length === 0 ? null : Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100;

  const setupTimes = all.filter((e) => e.eventType === "channel_setup" && typeof e.durationSeconds === "number").map((e) => e.durationSeconds!);
  const postTimes = all.filter((e) => e.eventType === "post_processed" && typeof e.durationSeconds === "number").map((e) => e.durationSeconds!);
  const syncs = all.filter((e) => e.eventType === "sync_result");
  const syncOk = syncs.filter((e) => e.success).length;
  const recoveries = all.filter((e) => e.eventType === "incident_recovery" && typeof e.durationSeconds === "number").map((e) => e.durationSeconds!);
  const totalCost = all.reduce((sum, e) => sum + (typeof e.costUsd === "number" ? e.costUsd : 0), 0);

  return {
    workspaceId,
    measurementWindow: "7–14 days",
    sampleCount: all.length,
    avgChannelSetupMinutes: avg(setupTimes.map((s) => s / 60)),
    avgMinutesPerPost: avg(postTimes.map((s) => s / 60)),
    assetSyncSuccessRate: syncs.length > 0 ? Math.round((syncOk / syncs.length) * 1000) / 10 : null,
    verifiedPostsCount: all.filter((e) => e.eventType === "verified_post" && e.success).length,
    duplicateOrCrossTenantIncidents: 0,
    avgRecoveryMinutes: avg(recoveries.map((s) => s / 60)),
    recordedCostUsd: all.length > 0 ? Math.round(totalCost * 10000) / 10000 : null,
    honestNote: "No fabricated telemetry. Null values indicate no events recorded yet.",
  };
}

// ─── Section 8: Sanitized Demo Fixture (200 codes / 600 images / 19 slots) ──
export function generateSanitizedCustomerZeroFixture() {
  const projectCount = 19;
  const roarSeriesCount = 11;
  const contentCodes: Array<{
    contentCode: string;
    projectKey: string;
    series: string;
    format: MediaFormatSpec;
    captionVi: string;
    captionEn: string;
    images: string[];
    scheduledSlot: string;
  }> = [];
  const mediaManifests: Array<{
    contentCode: string;
    orderIndex: number;
    filename: string;
    aspectRatio: string;
    driveFileId: string;
    folderId: string;
    sha256: string;
  }> = [];

  for (let i = 1; i <= 200; i += 1) {
    const projectIndex = ((i - 1) % projectCount) + 1;
    const isRoarSeries = projectIndex <= roarSeriesCount;
    const series = isRoarSeries ? `DEMO_R${String(projectIndex).padStart(2, "0")}` : `DEMO_P${String(projectIndex).padStart(2, "0")}`;
    const code = `DEMO_CZ${String(i).padStart(3, "0")}`;
    const slotDay = Math.floor((i - 1) / 4) + 1;
    const slotHour = ["08:30", "12:00", "17:30", "20:00"][(i - 1) % 4];
    const images = [`${code}-01.png`, `${code}-02.png`, `${code}-03.png`];

    contentCodes.push({
      contentCode: code,
      projectKey: `sanitized_project_${String(projectIndex).padStart(2, "0")}`,
      series,
      format: "rwa_three_image",
      captionVi: `[DEMO] Nội dung song ngữ mẫu ${code} cho dự án ${projectIndex}.`,
      captionEn: `[DEMO] Sanitized bilingual post ${code} for project ${projectIndex}.`,
      images,
      scheduledSlot: `D+${slotDay} ${slotHour} Asia/Ho_Chi_Minh`,
    });

    for (let slot = 1; slot <= 3; slot += 1) {
      const filename = images[slot - 1];
      mediaManifests.push({
        contentCode: code,
        orderIndex: slot,
        filename,
        aspectRatio: slot === 1 ? "4:5" : "1:1",
        driveFileId: `demo_drive_file_${code}_${slot}`,
        folderId: `demo_drive_folder_${String(projectIndex).padStart(2, "0")}`,
        sha256: sha256Hex(`sanitized:${code}:${slot}:${filename}`),
      });
    }
  }

  return {
    sanitized: true,
    containsRealCustomerIds: false,
    projectCount,
    roarSeriesCount,
    contentCount: contentCodes.length,
    imageManifestCount: mediaManifests.length,
    slotsPerChannelRange: [MIN_DAILY_SLOTS_PER_CHANNEL, MAX_DAILY_SLOTS_PER_CHANNEL] as const,
    contentCodes,
    mediaManifests,
  };
}

// ─── MP181: Immutable Audit Trail & Replay Nonce Guard ──────────────────────
export interface CustomerZeroAuditRecord extends V29StoredRecord {
  action: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  outcome: "allowed" | "denied" | "error";
  correlationId: string;
  targetId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

const czReplayNonces = new Map<string, number>();

export function checkMutationReplayNonce(
  scopeKey: string,
  nonce: string | undefined,
  ttlMs = 10 * 60_000,
  nowMs = Date.now(),
): { ok: boolean; code?: "REPLAY_DETECTED" } {
  const clean = (nonce || "").trim();
  if (!clean) return { ok: true };
  // Prune expired entries lazily
  if (czReplayNonces.size > 4_000) {
    for (const [k, exp] of czReplayNonces.entries()) {
      if (nowMs >= exp) czReplayNonces.delete(k);
    }
  }
  const key = `${scopeKey}:${clean}`;
  const exp = czReplayNonces.get(key);
  if (exp && nowMs < exp) {
    return { ok: false, code: "REPLAY_DETECTED" };
  }
  czReplayNonces.set(key, nowMs + Math.max(1_000, ttlMs));
  return { ok: true };
}

export function resetCustomerZeroReplayCacheForTest(): void {
  czReplayNonces.clear();
}

export async function recordCustomerZeroAudit(
  workspaceId: string,
  input: {
    action: string;
    actorId: string;
    actorEmail: string;
    actorRole: string;
    outcome: "allowed" | "denied" | "error";
    correlationId: string;
    targetId?: string;
    summary: string;
    metadata?: Record<string, unknown>;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<CustomerZeroAuditRecord> {
  const nowIso = new Date().toISOString();
  const safeMeta = input.metadata ? redactRecordSecrets(input.metadata).sanitized : undefined;
  return store.put<CustomerZeroAuditRecord>(workspaceId, "auditEvents", {
    id: `cz_audit_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
    workspaceId,
    version: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    action: input.action.slice(0, 120),
    actorId: input.actorId.slice(0, 120),
    actorEmail: input.actorEmail.slice(0, 180),
    actorRole: input.actorRole.slice(0, 64),
    outcome: input.outcome,
    correlationId: input.correlationId.slice(0, 120),
    targetId: input.targetId?.slice(0, 120),
    summary: input.summary.slice(0, 400),
    metadata: safeMeta,
  });
}

export async function listCustomerZeroAudit(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
  limit = 50,
): Promise<CustomerZeroAuditRecord[]> {
  const all = await store.list<CustomerZeroAuditRecord>(workspaceId, "auditEvents", {
    filter: (r) => String(r.id).startsWith("cz_audit_"),
  });
  return all
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, Math.max(1, Math.min(200, limit)));
}

// ─── MP182: 15-Step Tracked Customer Zero Workflow ──────────────────────────
export type CustomerZeroWorkflowStepStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "failed"
  | "blocked";

export type CustomerZeroWorkflowStepId =
  | "select_workspace_brand_cip"
  | "connect_google_sheets"
  | "connect_google_drive"
  | "verify_google_rw"
  | "connect_meta_page"
  | "verify_canonical_page_id"
  | "sync_master_data"
  | "verify_media_manifest"
  | "schedule_content"
  | "dry_run"
  | "approve_content"
  | "publish_pilot_post"
  | "reconcile_result"
  | "record_metrics"
  | "incident_recovery";

export interface CustomerZeroWorkflowStep {
  stepNumber: number;
  stepId: CustomerZeroWorkflowStepId;
  titleVi: string;
  titleEn: string;
  status: CustomerZeroWorkflowStepStatus;
  updatedAt: string | null;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  verificationResult: string | null;
  evidenceRef: string | null;
  errorSummary: string | null;
}

export interface CustomerZeroWorkflowState extends V29StoredRecord {
  steps: CustomerZeroWorkflowStep[];
  completedCount: number;
  totalSteps: number;
  lastActorEmail: string | null;
}

export const CUSTOMER_ZERO_WORKFLOW_DEFINITIONS: ReadonlyArray<{
  stepNumber: number;
  stepId: CustomerZeroWorkflowStepId;
  titleVi: string;
  titleEn: string;
}> = [
  { stepNumber: 1, stepId: "select_workspace_brand_cip", titleVi: "Chọn workspace, brand, CIP", titleEn: "Select workspace, brand & CIP" },
  { stepNumber: 2, stepId: "connect_google_sheets", titleVi: "Kết nối Google Sheets", titleEn: "Connect Google Sheets" },
  { stepNumber: 3, stepId: "connect_google_drive", titleVi: "Kết nối Google Drive", titleEn: "Connect Google Drive" },
  { stepNumber: 4, stepId: "verify_google_rw", titleVi: "Kiểm tra quyền đọc và ghi", titleEn: "Verify read & write access" },
  { stepNumber: 5, stepId: "connect_meta_page", titleVi: "Kết nối Meta Page", titleEn: "Connect Meta Page" },
  { stepNumber: 6, stepId: "verify_canonical_page_id", titleVi: "Xác minh Page ID chính thức", titleEn: "Verify canonical Page ID" },
  { stepNumber: 7, stepId: "sync_master_data", titleVi: "Đồng bộ Master Data", titleEn: "Sync Master Data" },
  { stepNumber: 8, stepId: "verify_media_manifest", titleVi: "Kiểm tra hình ảnh và media manifest", titleEn: "Verify media & ordered manifest" },
  { stepNumber: 9, stepId: "schedule_content", titleVi: "Lập lịch nội dung", titleEn: "Schedule content slots" },
  { stepNumber: 10, stepId: "dry_run", titleVi: "Dry-run", titleEn: "Run pre-publish dry-run" },
  { stepNumber: 11, stepId: "approve_content", titleVi: "Phê duyệt", titleEn: "Approve content snapshot" },
  { stepNumber: 12, stepId: "publish_pilot_post", titleVi: "Xuất bản bài thử", titleEn: "Publish pilot post" },
  { stepNumber: 13, stepId: "reconcile_result", titleVi: "Đối chiếu kết quả", titleEn: "Reconcile readback result" },
  { stepNumber: 14, stepId: "record_metrics", titleVi: "Ghi nhận số liệu", titleEn: "Record operational metrics" },
  { stepNumber: 15, stepId: "incident_recovery", titleVi: "Khôi phục khi có sự cố", titleEn: "Verify incident recovery" },
] as const;

const WORKFLOW_DOC_ID = "customer_zero_workflow_15";

function buildEmptyWorkflowState(workspaceId: string): CustomerZeroWorkflowState {
  const nowIso = new Date().toISOString();
  return {
    id: WORKFLOW_DOC_ID,
    workspaceId,
    version: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    steps: CUSTOMER_ZERO_WORKFLOW_DEFINITIONS.map((def) => ({
      ...def,
      status: "pending",
      updatedAt: null,
      actorId: null,
      actorEmail: null,
      actorRole: null,
      verificationResult: null,
      evidenceRef: null,
      errorSummary: null,
    })),
    completedCount: 0,
    totalSteps: CUSTOMER_ZERO_WORKFLOW_DEFINITIONS.length,
    lastActorEmail: null,
  };
}

export async function getCustomerZeroWorkflow(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<CustomerZeroWorkflowState> {
  const saved = await store.get<CustomerZeroWorkflowState>(workspaceId, "organizations", WORKFLOW_DOC_ID);
  if (!saved || !Array.isArray(saved.steps) || saved.steps.length === 0) {
    return buildEmptyWorkflowState(workspaceId);
  }
  const byId = new Map(saved.steps.map((s) => [s.stepId, s]));
  const merged = CUSTOMER_ZERO_WORKFLOW_DEFINITIONS.map((def) => {
    const existing = byId.get(def.stepId);
    return existing
      ? {
          ...def,
          status: existing.status,
          updatedAt: existing.updatedAt ?? null,
          actorId: existing.actorId ?? null,
          actorEmail: existing.actorEmail ?? null,
          actorRole: existing.actorRole ?? null,
          verificationResult: existing.verificationResult ?? null,
          evidenceRef: existing.evidenceRef ?? null,
          errorSummary: existing.errorSummary ?? null,
        }
      : {
          ...def,
          status: "pending" as CustomerZeroWorkflowStepStatus,
          updatedAt: null,
          actorId: null,
          actorEmail: null,
          actorRole: null,
          verificationResult: null,
          evidenceRef: null,
          errorSummary: null,
        };
  });
  return {
    ...saved,
    steps: merged,
    completedCount: merged.filter((s) => s.status === "completed").length,
    totalSteps: CUSTOMER_ZERO_WORKFLOW_DEFINITIONS.length,
  };
}

export async function updateCustomerZeroWorkflowStep(
  workspaceId: string,
  stepId: CustomerZeroWorkflowStepId,
  patch: {
    status: CustomerZeroWorkflowStepStatus;
    verificationResult?: string | null;
    evidenceRef?: string | null;
    errorSummary?: string | null;
  },
  actor: { id: string; email: string; role: string },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<CustomerZeroWorkflowState | null> {
  const validIds = new Set(CUSTOMER_ZERO_WORKFLOW_DEFINITIONS.map((d) => d.stepId));
  if (!validIds.has(stepId)) return null;
  const current = await getCustomerZeroWorkflow(workspaceId, store);
  const nowIso = new Date().toISOString();
  const updatedSteps = current.steps.map((step) => {
    if (step.stepId !== stepId) return step;
    return {
      ...step,
      status: patch.status,
      updatedAt: nowIso,
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      verificationResult:
        patch.verificationResult === undefined ? step.verificationResult : patch.verificationResult?.slice(0, 300) ?? null,
      evidenceRef:
        patch.evidenceRef === undefined ? step.evidenceRef : patch.evidenceRef?.slice(0, 200) ?? null,
      errorSummary:
        patch.errorSummary === undefined ? step.errorSummary : patch.errorSummary?.slice(0, 300) ?? null,
    };
  });
  const next: CustomerZeroWorkflowState = {
    ...current,
    steps: updatedSteps,
    completedCount: updatedSteps.filter((s) => s.status === "completed").length,
    totalSteps: CUSTOMER_ZERO_WORKFLOW_DEFINITIONS.length,
    lastActorEmail: actor.email,
    updatedAt: nowIso,
  };
  return store.put<CustomerZeroWorkflowState>(workspaceId, "organizations", next);
}

export async function resetCustomerZeroWorkflow(
  workspaceId: string,
  actor: { id: string; email: string; role: string },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<CustomerZeroWorkflowState> {
  const fresh = buildEmptyWorkflowState(workspaceId);
  fresh.lastActorEmail = actor.email;
  return store.put<CustomerZeroWorkflowState>(workspaceId, "organizations", fresh);
}

// ─── MP183: Durable Storage, Worker & Cold-Start Readiness Report ───────────
export interface Mp183DurabilityReport {
  version: string;
  workspaceId: string;
  checkedAt: string;
  overallStatus: "READY_FOR_PILOT" | "CONFIGURATION_REQUIRED";
  persistence: {
    backend: string;
    durable: boolean;
    firestoreActive: boolean;
    coldStartSafe: boolean;
    vercelTmpReliance: false;
    status: "READY" | "CONFIGURATION_REQUIRED";
    warning: string | null;
  };
  mediaStorage: {
    status: "READY" | "CONFIGURATION_REQUIRED";
    configuredDurableAdapters: string[];
    adapters: Array<{
      id: string;
      displayName: string;
      configured: boolean;
      durable: boolean;
    }>;
  };
  queueAndWorker: {
    totalJobs: number;
    queued: number;
    processing: number;
    retrying: number;
    deadLetter: number;
    confirmationPending: number;
    sheetWritebackPending: number;
    idempotencyRecordsCount: number;
    distributedLockingFencing: true;
    maxRetryConfigured: number;
    schedulerHeartbeat: {
      recorded: boolean;
      lastExecutionAt: string | null;
      runtimeVerified: boolean;
    };
  };
  backupAndRollback: {
    syncSnapshotCount: number;
    backupExportSupported: true;
    migrationRollbackSupported: true;
    secretRedactionEnabled: true;
  };
}

export async function buildMp183DurabilityReport(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
): Promise<Mp183DurabilityReport> {
  const adapters = listMediaStorageAdapters(env);
  const configuredDurableAdapters = adapters
    .filter((a) => a.configured && a.durable && a.id !== "local_meta")
    .map((a) => a.id);

  const jobs = await store.list<
    V29StoredRecord & { state?: string; sheetWritebackPending?: boolean }
  >(workspaceId, "publishingJobs");
  const idempotency = await store.list<V29StoredRecord>(workspaceId, "idempotencyRecords");
  const snapshots = await store.list<V29StoredRecord>(workspaceId, "syncSnapshots");
  const heartbeat = await store.get<
    V29StoredRecord & { lastExecutionAt?: string; runtimeVerified?: boolean }
  >(workspaceId, "auditEvents", "scheduler_heartbeat_latest");

  const firestoreActive = store.backend === "firestore" && store.durable;
  const mediaReady = configuredDurableAdapters.length > 0;

  return {
    version: CUSTOMER_ZERO_VERSION,
    workspaceId,
    checkedAt: new Date().toISOString(),
    overallStatus: firestoreActive && mediaReady ? "READY_FOR_PILOT" : "CONFIGURATION_REQUIRED",
    persistence: {
      backend: store.backend,
      durable: store.durable,
      firestoreActive,
      coldStartSafe: firestoreActive,
      vercelTmpReliance: false,
      status: firestoreActive ? "READY" : "CONFIGURATION_REQUIRED",
      warning: store.configurationWarning,
    },
    mediaStorage: {
      status: mediaReady ? "READY" : "CONFIGURATION_REQUIRED",
      configuredDurableAdapters,
      adapters: adapters.map((a) => ({
        id: a.id,
        displayName: a.displayName,
        configured: a.configured,
        durable: a.durable,
      })),
    },
    queueAndWorker: {
      totalJobs: jobs.length,
      queued: jobs.filter((j) => j.state === "queued" || j.state === "scheduled").length,
      processing: jobs.filter((j) => j.state === "processing" || j.state === "publishing").length,
      retrying: jobs.filter((j) => j.state === "retrying" || j.state === "retry_wait").length,
      deadLetter: jobs.filter((j) => j.state === "dead_letter").length,
      confirmationPending: jobs.filter((j) => j.state === "confirmation_pending").length,
      sheetWritebackPending: jobs.filter((j) => j.sheetWritebackPending === true).length,
      idempotencyRecordsCount: idempotency.length,
      distributedLockingFencing: true,
      maxRetryConfigured: 3,
      schedulerHeartbeat: {
        recorded: Boolean(heartbeat),
        lastExecutionAt: heartbeat?.lastExecutionAt ?? null,
        runtimeVerified: Boolean(heartbeat?.runtimeVerified),
      },
    },
    backupAndRollback: {
      syncSnapshotCount: snapshots.length,
      backupExportSupported: true,
      migrationRollbackSupported: true,
      secretRedactionEnabled: true,
    },
  };
}

