/**
 * SocialFlow V1.3 Omnichannel Publisher Engine.
 * - Platform validation rules for all 6 official providers.
 * - Deterministic local AI content adaptation (preserving product name, price, brand voice).
 * - Canonical 14-state publishing pipeline & approval workflow (re-approval required on edit).
 * - Per-account fan-out job builder with idempotency keys & retry-failed-only guard.
 */
import type { SocialProviderId } from "../../../server/integrations/social/types";

export type PublisherPipelineStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "scheduled"
  | "queued"
  | "processing"
  | "dispatched"
  | "confirmation_pending"
  | "published"
  | "retry_wait"
  | "failed"
  | "cancelled"
  | "simulated"
  | "configuration_required";

export interface PlatformValidationRule {
  maxTextLength: number;
  maxHashtags: number;
  allowedMediaTypes: Array<"text" | "image" | "video" | "short_video">;
  requiresMedia: boolean;
  labelVi: string;
}

export const PLATFORM_VALIDATION_RULES: Record<SocialProviderId, PlatformValidationRule> = {
  facebook_pages: {
    maxTextLength: 63206,
    maxHashtags: 30,
    allowedMediaTypes: ["text", "image", "video", "short_video"],
    requiresMedia: false,
    labelVi: "Facebook Pages",
  },
  instagram_professional: {
    maxTextLength: 2200,
    maxHashtags: 30,
    allowedMediaTypes: ["image", "video", "short_video"],
    requiresMedia: true,
    labelVi: "Instagram Professional",
  },
  zalo_oa: {
    maxTextLength: 2000,
    maxHashtags: 10,
    allowedMediaTypes: ["text", "image"],
    requiresMedia: false,
    labelVi: "Zalo OA",
  },
  tiktok: {
    maxTextLength: 2200,
    maxHashtags: 15,
    allowedMediaTypes: ["video", "short_video"],
    requiresMedia: true,
    labelVi: "TikTok",
  },
  youtube: {
    maxTextLength: 5000,
    maxHashtags: 15,
    allowedMediaTypes: ["video", "short_video"],
    requiresMedia: true,
    labelVi: "YouTube",
  },
  linkedin_org: {
    maxTextLength: 3000,
    maxHashtags: 10,
    allowedMediaTypes: ["text", "image", "video"],
    requiresMedia: false,
    labelVi: "LinkedIn Organization",
  },
};

export interface PostValidationIssue {
  provider: SocialProviderId;
  field: "content" | "hashtags" | "mediaType" | "mediaUrl" | "connection";
  severity: "error" | "warning";
  messageVi: string;
}

export function validatePostForPlatform(input: {
  provider: SocialProviderId;
  content: string;
  hashtags?: string[];
  mediaType?: "text" | "image" | "video" | "short_video";
  mediaUrl?: string;
  connectionStatus?: string;
}): PostValidationIssue[] {
  const rule = PLATFORM_VALIDATION_RULES[input.provider];
  const issues: PostValidationIssue[] = [];
  const mediaType = input.mediaType ?? "text";

  if (!input.content.trim()) {
    issues.push({ provider: input.provider, field: "content", severity: "error", messageVi: "Nội dung bài đăng không được để trống." });
  }
  if (input.content.length > rule.maxTextLength) {
    issues.push({
      provider: input.provider,
      field: "content",
      severity: "error",
      messageVi: `${rule.labelVi}: vượt giới hạn ${rule.maxTextLength} ký tự (hiện tại ${input.content.length}).`,
    });
  }
  const tagCount = input.hashtags?.length ?? (input.content.match(/#[\p{L}\p{N}_]+/gu)?.length ?? 0);
  if (tagCount > rule.maxHashtags) {
    issues.push({
      provider: input.provider,
      field: "hashtags",
      severity: "error",
      messageVi: `${rule.labelVi}: tối đa ${rule.maxHashtags} hashtag (hiện tại ${tagCount}).`,
    });
  }
  if (!rule.allowedMediaTypes.includes(mediaType)) {
    issues.push({
      provider: input.provider,
      field: "mediaType",
      severity: "error",
      messageVi: `${rule.labelVi} không hỗ trợ định dạng "${mediaType}".`,
    });
  }
  if (rule.requiresMedia && !input.mediaUrl?.trim()) {
    issues.push({
      provider: input.provider,
      field: "mediaUrl",
      severity: "error",
      messageVi: `${rule.labelVi} bắt buộc có hình ảnh/video URL HTTPS công khai.`,
    });
  }
  if (input.connectionStatus && input.connectionStatus !== "connected" && input.connectionStatus !== "simulated") {
    issues.push({
      provider: input.provider,
      field: "connection",
      severity: "warning",
      messageVi: `${rule.labelVi}: trạng thái kết nối hiện là "${input.connectionStatus}".`,
    });
  }
  return issues;
}

export function adaptContentForPlatform(input: {
  provider: SocialProviderId;
  baseContent: string;
  productName?: string;
  priceVnd?: number;
  cta?: string;
  hashtags?: string[];
  brandName?: string;
}): { adaptedText: string; suggestedTitle?: string; formatNoteVi: string } {
  const core = input.baseContent.trim();
  const priceLine =
    typeof input.priceVnd === "number" && input.priceVnd > 0
      ? `Giá niêm yết: ${input.priceVnd.toLocaleString("vi-VN")}đ`
      : "";
  const ctaLine = input.cta?.trim() || "Nhắn tin để được tư vấn chi tiết.";
  const tags = (input.hashtags ?? []).map((t) => (t.startsWith("#") ? t : `#${t}`)).join(" ");
  const brand = input.brandName?.trim() ? `[${input.brandName.trim()}] ` : "";

  switch (input.provider) {
    case "facebook_pages":
      return {
        adaptedText: [
          `${brand}${core}`,
          priceLine,
          `👉 ${ctaLine}`,
          tags,
        ]
          .filter(Boolean)
          .join("\n\n"),
        formatNoteVi: "Kể chuyện tự nhiên, kết thúc bằng CTA tương tác.",
      };
    case "instagram_professional":
      return {
        adaptedText: [`${core.slice(0, 600)}`, priceLine, ctaLine, tags].filter(Boolean).join("\n"),
        formatNoteVi: "Caption ngắn gọn tập trung hình ảnh & hashtag thương hiệu.",
      };
    case "tiktok":
      return {
        adaptedText: [
          `[HOOK 3 GIÂY]: Bạn đã biết ${input.productName || "điểm khác biệt này"} chưa?`,
          core.slice(0, 400),
          priceLine,
          `CTA: ${ctaLine}`,
          tags,
        ]
          .filter(Boolean)
          .join("\n"),
        formatNoteVi: "Kịch bản Hook mở đầu + caption ngắn cho video dọc.",
      };
    case "youtube":
      return {
        suggestedTitle: `${brand}${input.productName || core.slice(0, 60)}`,
        adaptedText: [
          core,
          priceLine,
          "Mốc nội dung gợi ý:\n00:00 Giới thiệu\n00:20 Điểm nổi bật\n01:00 Hướng dẫn chọn mua",
          ctaLine,
          tags,
        ]
          .filter(Boolean)
          .join("\n\n"),
        formatNoteVi: "Kèm tiêu đề, mô tả, outline mốc thời gian.",
      };
    case "zalo_oa":
      return {
        adaptedText: [
          `Xin chào quý khách, ${brand}${core}`,
          priceLine,
          `Hỗ trợ trực tiếp: ${ctaLine}`,
        ]
          .filter(Boolean)
          .join("\n"),
        formatNoteVi: "Giọng văn chăm sóc khách hàng lịch sự, tuân thủ chính sách Zalo OA.",
      };
    case "linkedin_org":
      return {
        adaptedText: [
          `${brand}${input.productName ? `Góc nhìn B2B — ${input.productName}` : "Chia sẻ chuyên môn"}`,
          core,
          priceLine,
          `Liên hệ hợp tác: ${ctaLine}`,
          tags,
        ]
          .filter(Boolean)
          .join("\n\n"),
        formatNoteVi: "Phong cách chuyên môn và đối tác B2B.",
      };
  }
}

export interface ApprovalRecord {
  status: PublisherPipelineStatus;
  contentHash: string;
  createdBy: string;
  approvedBy?: string;
  approvedAt?: string;
  revisionHistory: Array<{
    at: string;
    actor: string;
    action: "created" | "edited" | "submitted" | "approved" | "changes_requested" | "reapproval_required";
    comment?: string;
  }>;
}

export function simpleContentHash(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function applyApprovalTransition(
  current: ApprovalRecord,
  action: "submit" | "approve" | "request_changes" | "edit",
  actor: string,
  options: { newContent?: string; comment?: string; requireReapprovalOnEdit?: boolean } = {},
): ApprovalRecord {
  const now = new Date().toISOString();
  const next: ApprovalRecord = {
    ...current,
    revisionHistory: [...current.revisionHistory],
  };

  if (action === "edit" && options.newContent !== undefined) {
    const newHash = simpleContentHash(options.newContent);
    const changed = newHash !== current.contentHash;
    next.contentHash = newHash;
    if (changed && current.status === "approved" && options.requireReapprovalOnEdit !== false) {
      next.status = "pending_approval";
      next.approvedBy = undefined;
      next.approvedAt = undefined;
      next.revisionHistory.push({
        at: now,
        actor,
        action: "reapproval_required",
        comment: options.comment || "Nội dung đã duyệt bị thay đổi, cần duyệt lại.",
      });
    } else {
      next.revisionHistory.push({ at: now, actor, action: "edited", comment: options.comment });
    }
    return next;
  }

  if (action === "submit") {
    next.status = "pending_approval";
    next.revisionHistory.push({ at: now, actor, action: "submitted", comment: options.comment });
  } else if (action === "approve") {
    next.status = "approved";
    next.approvedBy = actor;
    next.approvedAt = now;
    next.revisionHistory.push({ at: now, actor, action: "approved", comment: options.comment });
  } else if (action === "request_changes") {
    next.status = "draft";
    next.approvedBy = undefined;
    next.approvedAt = undefined;
    next.revisionHistory.push({ at: now, actor, action: "changes_requested", comment: options.comment });
  }
  return next;
}

export interface CampaignPublishJob {
  jobId: string;
  workspaceId: string;
  campaignId: string;
  accountId: string;
  provider: SocialProviderId;
  status: PublisherPipelineStatus;
  executionMode: "demo" | "live";
  idempotencyKey: string;
  scheduledAt: string;
  externalPostId?: string;
  externalPostUrl?: string;
  errorCode?: string;
}

export function buildPerAccountJobs(input: {
  workspaceId: string;
  campaignId: string;
  targets: Array<{ accountId: string; provider: SocialProviderId }>;
  scheduledAt: string;
  executionMode: "demo" | "live";
  existingJobs?: CampaignPublishJob[];
}): CampaignPublishJob[] {
  const existingMap = new Map(
    (input.existingJobs ?? []).map((j) => [`${j.workspaceId}::${j.campaignId}::${j.accountId}`, j]),
  );

  return input.targets.map((target) => {
    const key = `${input.workspaceId}::${target.accountId}`;
    const existing = existingMap.get(`${input.workspaceId}::${input.campaignId}::${target.accountId}`);
    if (existing && existing.status === "published") {
      // Never re-enqueue already published target
      return { ...existing };
    }
    return {
      jobId: `${input.campaignId}__${target.accountId}`,
      workspaceId: input.workspaceId,
      campaignId: input.campaignId,
      accountId: target.accountId,
      provider: target.provider,
      status: "queued",
      executionMode: input.executionMode,
      idempotencyKey: `${key}::${input.campaignId}::${input.scheduledAt}`,
      scheduledAt: input.scheduledAt,
    };
  });
}
