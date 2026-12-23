/**
 * SOCIVI V2.3.0-rc.1 — Canonical Content Lifecycle & Measurable Quality Scoring (MP23 / MP25).
 *
 * Canonical Lifecycle:
 *   IDEA -> DRAFT -> IN_REVIEW -> APPROVED -> SCHEDULED -> PUBLISHING -> PUBLISHED
 * Exceptional / Terminal States:
 *   NEEDS_REVISION, FAILED, PARTIALLY_PUBLISHED, CANCELLED, ARCHIVED
 *
 * Preserves full backward compatibility with V2.x approvalStatus & publishStatus fields.
 * Quality scoring uses strictly deterministic, explainable Brand DNA rules — never arbitrary AI scores.
 */
import type {
  BrandDnaRecord,
  ContentApprovalStatus,
  ContentMasterItem,
  ContentPublishStatus,
} from "../persistence/workspacePlatformStore";

export type CanonicalContentLifecycle =
  | "IDEA"
  | "DRAFT"
  | "IN_REVIEW"
  | "APPROVED"
  | "SCHEDULED"
  | "PUBLISHING"
  | "PUBLISHED"
  | "NEEDS_REVISION"
  | "FAILED"
  | "PARTIALLY_PUBLISHED"
  | "CANCELLED"
  | "ARCHIVED";

export type PublishingJobState =
  | "QUEUED"
  | "RUNNING"
  | "SUCCESSFUL"
  | "PARTIAL_SUCCESS"
  | "FAILED"
  | "RETRY_SCHEDULED"
  | "MANUAL_ACTION_REQUIRED"
  | "CONFIGURATION_REQUIRED"
  | "MANUAL_CONFIRMED";

export const CANONICAL_LIFECYCLE_TRANSITIONS: Record<CanonicalContentLifecycle, readonly CanonicalContentLifecycle[]> = {
  IDEA: ["DRAFT", "ARCHIVED", "CANCELLED"],
  DRAFT: ["IN_REVIEW", "ARCHIVED", "CANCELLED"],
  IN_REVIEW: ["APPROVED", "NEEDS_REVISION", "DRAFT", "CANCELLED"],
  NEEDS_REVISION: ["DRAFT", "IN_REVIEW", "ARCHIVED", "CANCELLED"],
  APPROVED: ["SCHEDULED", "PUBLISHING", "DRAFT", "ARCHIVED", "CANCELLED"],
  SCHEDULED: ["PUBLISHING", "APPROVED", "DRAFT", "CANCELLED"],
  PUBLISHING: ["PUBLISHED", "PARTIALLY_PUBLISHED", "FAILED"],
  PARTIALLY_PUBLISHED: ["PUBLISHING", "PUBLISHED", "FAILED", "ARCHIVED"],
  FAILED: ["SCHEDULED", "PUBLISHING", "DRAFT", "CANCELLED", "ARCHIVED"],
  PUBLISHED: ["ARCHIVED"],
  CANCELLED: ["DRAFT", "ARCHIVED"],
  ARCHIVED: ["DRAFT"],
};

export function deriveCanonicalLifecycle(
  item: Pick<ContentMasterItem, "approvalStatus" | "publishStatus" | "tags">,
): CanonicalContentLifecycle {
  if (item.tags?.includes("archived")) return "ARCHIVED";
  if (item.tags?.includes("idea") && item.approvalStatus === "draft") return "IDEA";
  if (item.publishStatus === "published") return "PUBLISHED";
  if (item.publishStatus === "failed") return "FAILED";
  if (item.publishStatus === "cancelled") return "CANCELLED";
  if (item.publishStatus === "processing" || item.publishStatus === "queued") return "PUBLISHING";
  if (item.publishStatus === "scheduled") return "SCHEDULED";
  if (item.approvalStatus === "changes_requested") return "NEEDS_REVISION";
  if (item.approvalStatus === "pending_approval") return "IN_REVIEW";
  if (item.approvalStatus === "approved") return "APPROVED";
  return "DRAFT";
}

export function mapLifecycleToLegacyFields(target: CanonicalContentLifecycle): {
  approvalStatus: ContentApprovalStatus;
  publishStatus: ContentPublishStatus;
  tagToAdd?: string;
  tagToRemove?: string[];
} {
  switch (target) {
    case "IDEA":
      return { approvalStatus: "draft", publishStatus: "unscheduled", tagToAdd: "idea", tagToRemove: ["archived"] };
    case "DRAFT":
      return { approvalStatus: "draft", publishStatus: "unscheduled", tagToRemove: ["idea", "archived"] };
    case "IN_REVIEW":
      return { approvalStatus: "pending_approval", publishStatus: "unscheduled", tagToRemove: ["idea", "archived"] };
    case "NEEDS_REVISION":
      return { approvalStatus: "changes_requested", publishStatus: "unscheduled", tagToRemove: ["archived"] };
    case "APPROVED":
      return { approvalStatus: "approved", publishStatus: "unscheduled", tagToRemove: ["idea", "archived"] };
    case "SCHEDULED":
      return { approvalStatus: "approved", publishStatus: "scheduled", tagToRemove: ["idea", "archived"] };
    case "PUBLISHING":
      return { approvalStatus: "approved", publishStatus: "processing" };
    case "PUBLISHED":
      return { approvalStatus: "approved", publishStatus: "published" };
    case "PARTIALLY_PUBLISHED":
      return { approvalStatus: "approved", publishStatus: "confirmation_pending" };
    case "FAILED":
      return { approvalStatus: "approved", publishStatus: "failed" };
    case "CANCELLED":
      return { approvalStatus: "draft", publishStatus: "cancelled" };
    case "ARCHIVED":
      return { approvalStatus: "draft", publishStatus: "unscheduled", tagToAdd: "archived" };
  }
}

export function validateLifecycleTransition(
  current: CanonicalContentLifecycle,
  next: CanonicalContentLifecycle,
  options?: { hasApproval?: boolean; isLiveMode?: boolean },
): { ok: boolean; error?: string } {
  if (current === next) return { ok: true };
  const allowed = CANONICAL_LIFECYCLE_TRANSITIONS[current] ?? [];
  if (!allowed.includes(next)) {
    return {
      ok: false,
      error: `Invalid transition from ${current} to ${next}. Allowed next states: ${allowed.join(", ")}.`,
    };
  }
  if ((next === "SCHEDULED" || next === "PUBLISHING" || next === "PUBLISHED") && options?.isLiveMode && options.hasApproval === false) {
    return {
      ok: false,
      error: "Live publishing requires explicit human approval before scheduling or dispatching.",
    };
  }
  return { ok: true };
}

export interface QualityRuleCheck {
  ruleId: string;
  label: string;
  passed: boolean;
  weight: number;
  explanation: string;
}

export interface ContentQualityReport {
  score: number; // 0-100 deterministic weighted sum of measurable checks
  maxScore: number;
  passedCount: number;
  totalRules: number;
  scoringMethod: "deterministic_brand_rules_v1";
  checks: QualityRuleCheck[];
}

/**
 * Evaluates content quality strictly using measurable, explainable Brand DNA & channel rules.
 * Never invents arbitrary AI scores.
 */
export function evaluateMeasurableContentQuality(input: {
  title?: string;
  captionVi?: string;
  captionEn?: string;
  mediaFilenames?: string[];
  targetChannels?: string[];
  ctaLink?: string;
  brand?: Partial<Pick<BrandDnaRecord, "name" | "defaultHashtags" | "forbiddenWords">>;
}): ContentQualityReport {
  const vi = (input.captionVi || "").trim();
  const en = (input.captionEn || "").trim();
  const title = (input.title || "").trim();
  const combined = `${title}\n${vi}\n${en}`.toLowerCase();
  const media = input.mediaFilenames ?? [];
  const channels = input.targetChannels ?? [];
  const hashtagsFound = (vi + " " + en).match(/#[\p{L}\p{N}_]+/gu) ?? [];
  const forbidden = (input.brand?.forbiddenWords ?? []).filter((w) => w && combined.includes(w.toLowerCase()));
  const requiredTags = input.brand?.defaultHashtags ?? [];
  const missingReqTags = requiredTags.filter(
    (t) => !combined.includes(t.toLowerCase()),
  );
  const hasRawMarkdown = /\*\*|__|`{3}/.test(vi) || /\*\*|__|`{3}/.test(en);
  const hasUrl = Boolean(input.ctaLink) || /https?:\/\//i.test(vi) || /https?:\/\//i.test(en);

  const checks: QualityRuleCheck[] = [
    {
      ruleId: "title_present",
      label: "Title present (min 5 chars)",
      passed: title.length >= 5,
      weight: 10,
      explanation: title.length >= 5 ? `Title length: ${title.length} chars.` : "Add a descriptive title (at least 5 characters).",
    },
    {
      ruleId: "caption_vi_length",
      label: "Vietnamese caption ready (20–2,200 chars)",
      passed: vi.length >= 20 && vi.length <= 2200,
      weight: 20,
      explanation:
        vi.length >= 20 && vi.length <= 2200
          ? `Vietnamese caption length: ${vi.length} chars.`
          : `Vietnamese caption is ${vi.length} chars; recommended range is 20–2,200 chars.`,
    },
    {
      ruleId: "bilingual_en_present",
      label: "English variant present",
      passed: en.length >= 15,
      weight: 15,
      explanation: en.length >= 15 ? `English caption length: ${en.length} chars.` : "Add an English caption variant for bilingual publishing.",
    },
    {
      ruleId: "no_raw_markdown",
      label: "No raw markdown syntax (**, __)",
      passed: !hasRawMarkdown,
      weight: 10,
      explanation: !hasRawMarkdown ? "Clean plain social copy detected." : "Remove raw markdown markers (**, __, ```) before posting.",
    },
    {
      ruleId: "no_forbidden_words",
      label: "No forbidden brand phrases",
      passed: forbidden.length === 0,
      weight: 15,
      explanation: forbidden.length === 0 ? "0 forbidden phrases found." : `Remove forbidden phrases: ${forbidden.join(", ")}.`,
    },
    {
      ruleId: "hashtags_present",
      label: "Hashtags & mandatory brand tags",
      passed: hashtagsFound.length > 0 && missingReqTags.length === 0,
      weight: 10,
      explanation:
        hashtagsFound.length > 0 && missingReqTags.length === 0
          ? `Detected ${hashtagsFound.length} hashtag(s); all required tags included.`
          : missingReqTags.length > 0
            ? `Missing required brand hashtag(s): ${missingReqTags.join(", ")}.`
            : "Add at least one relevant hashtag.",
    },
    {
      ruleId: "media_attached",
      label: "Media attachment referenced",
      passed: media.length > 0,
      weight: 10,
      explanation: media.length > 0 ? `${media.length} media file(s) attached.` : "Attach at least one image or video file.",
    },
    {
      ruleId: "channels_and_cta",
      label: "Target channels & link/CTA",
      passed: channels.length > 0 && hasUrl,
      weight: 10,
      explanation:
        channels.length > 0 && hasUrl
          ? `${channels.length} channel(s) selected with link/CTA.`
          : `Missing: ${[channels.length === 0 ? "target channel" : "", !hasUrl ? "destination URL/CTA" : ""].filter(Boolean).join(" & ")}.`,
    },
  ];

  const maxScore = checks.reduce((sum, c) => sum + c.weight, 0);
  const score = checks.reduce((sum, c) => sum + (c.passed ? c.weight : 0), 0);
  const passedCount = checks.filter((c) => c.passed).length;

  return {
    score,
    maxScore,
    passedCount,
    totalRules: checks.length,
    scoringMethod: "deterministic_brand_rules_v1",
    checks,
  };
}
