/**
 * SOCIVI V3.0 Gate B — Customer Zero (ROAR P11) Pilot Worker,
 * 16-Page Canonical Registry, Exact Sheet Queue A:V Validator,
 * Publish Lifecycle State Machine & ROAR Master V2.5 Pricing Tiers.
 *
 * Non-negotiable safety invariants:
 * - All 16 canonical pages default to enabledByDefault: false, autoLivePublish: false.
 * - RWA001–RWA004 are historically PUBLISHED and strictly blocked from repost.
 * - RWA005 is APPROVED / QC HOLD / AUTO=FALSE / READY_MANUAL and blocked from automated dispatch.
 * - Writeback retry NEVER calls provider publish endpoints.
 * - Uncertain provider responses enter PROVIDER_UNCERTAIN reconciliation — never blind retry/repost.
 * - ROAR Master V2.5 pricing tiers are reference-only until commercial terms, VAT, shipping, and stock are confirmed.
 */
import crypto from "node:crypto";

export const ROAR_CUSTOMER_ZERO_PAGE_ID = "1549809328209675" as const;
export const ROAR_P11_MASTER_SHEET_ID = "1D3GZmpv3tMQdFIKIu1Gp6hQqWAIwuHgmTcEk_3DmH2E" as const;
export const ROAR_P11_DRIVE_FOLDER_ID = "1KIU7In4f6Lh0waUty3FzGEPpS00TfLq5" as const;
export const ROAR_SKU_MASTER_FILE_ID = "1ooSR5I-WXuebT2SDdD5CsG45zXfeYeie" as const;
export const TIM_MASTER_DATA_SHEET_ID = "16OSMB5g9k5eiNYB3cKeViDoq5U4O7KJg0xd9iaBZT9k" as const;

export const ROAR_HISTORY_PROTECTED_CODES = ["RWA001", "RWA002", "RWA003", "RWA004"] as const;
export const ROAR_MANUAL_HOLD_CODES = ["RWA005"] as const;

export interface CanonicalPageRegistryEntry {
  channelKey: string;
  canonicalPageId: string;
  group: "roar_world" | "tim_tech" | "vietnam_media";
  displayName: string;
  enabledByDefault: false;
  autoLivePublish: false;
  isCustomerZeroPilot: boolean;
  notes?: string;
}

export const CANONICAL_CHANNEL_REGISTRY: readonly CanonicalPageRegistryEntry[] = [
  { channelKey: "P01", canonicalPageId: "1422050457665905", group: "roar_world", displayName: "ROAR Channel P01", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  { channelKey: "P02", canonicalPageId: "1575140902340837", group: "roar_world", displayName: "ROAR Channel P02", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  { channelKey: "P03", canonicalPageId: "1443524738852809", group: "roar_world", displayName: "ROAR Channel P03", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  { channelKey: "P04", canonicalPageId: "1496189630241402", group: "roar_world", displayName: "ROAR Channel P04", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  { channelKey: "P05", canonicalPageId: "1597463880113481", group: "roar_world", displayName: "ROAR Channel P05", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  { channelKey: "P06", canonicalPageId: "1561301640397841", group: "roar_world", displayName: "ROAR Channel P06", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  { channelKey: "P07", canonicalPageId: "1467970693075821", group: "roar_world", displayName: "ROAR Channel P07", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  { channelKey: "P08", canonicalPageId: "1518759794646490", group: "roar_world", displayName: "ROAR Channel P08", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  { channelKey: "P09", canonicalPageId: "1580499228476186", group: "roar_world", displayName: "ROAR Channel P09", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  { channelKey: "P10", canonicalPageId: "1465808873292555", group: "roar_world", displayName: "ROAR Channel P10", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  {
    channelKey: "P11",
    canonicalPageId: ROAR_CUSTOMER_ZERO_PAGE_ID,
    group: "roar_world",
    displayName: "ROAR Coffee World Menu",
    enabledByDefault: false,
    autoLivePublish: false,
    isCustomerZeroPilot: true,
    notes: "Customer Zero pilot page (https://www.facebook.com/roarcoffeeworldmenu/). RWA001–RWA004 PUBLISHED; RWA005 HOLD/READY_MANUAL.",
  },
  { channelKey: "T01", canonicalPageId: "1504990312695708", group: "tim_tech", displayName: "VinaOffice", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  { channelKey: "T02", canonicalPageId: "1548914294966898", group: "tim_tech", displayName: "NEXO ERP", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  { channelKey: "VN01", canonicalPageId: "1202226536311609", group: "vietnam_media", displayName: "VN Channel 01", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  { channelKey: "VN02", canonicalPageId: "254326994722851", group: "vietnam_media", displayName: "VN Channel 02", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
  { channelKey: "VN03", canonicalPageId: "1106999029173138", group: "vietnam_media", displayName: "VN Channel 03", enabledByDefault: false, autoLivePublish: false, isCustomerZeroPilot: false },
] as const;

export function findCanonicalChannelByKeyOrId(keyOrPageId: string): CanonicalPageRegistryEntry | null {
  const norm = String(keyOrPageId || "").trim();
  if (!norm) return null;
  return (
    CANONICAL_CHANNEL_REGISTRY.find(
      (c) => c.channelKey.toUpperCase() === norm.toUpperCase() || c.canonicalPageId === norm,
    ) ?? null
  );
}

// ─── Exact P11 Master Sheet `Hàng đợi xuất bản` A:V Mapping ──────────────────
export const RWA_QUEUE_COLUMNS_A_TO_V = [
  "post_code", // A
  "channel_key", // B
  "canonical_page_id", // C
  "content_title", // D
  "caption_vi", // E
  "caption_en", // F
  "hashtags", // G
  "media_folder_id", // H
  "media_file_01", // I (4:5 hero)
  "media_file_02", // J (1:1 detail)
  "media_file_03", // K (1:1 detail)
  "media_aspect_spec", // L (4:5 -> 1:1 -> 1:1)
  "scheduled_date_local", // M
  "scheduled_time_local", // N
  "approval_status", // O
  "qc_status", // P
  "auto_dispatch_enabled", // Q
  "publish_status", // R
  "provider_post_id", // S
  "payload_sha256", // T
  "sheet_writeback_status", // U
  "error_notes", // V
] as const;

export interface RwaQueueRow {
  rowNumber?: number;
  post_code: string;
  channel_key: string;
  canonical_page_id: string;
  content_title: string;
  caption_vi: string;
  caption_en: string;
  hashtags: string;
  media_folder_id: string;
  media_file_01: string;
  media_file_02: string;
  media_file_03: string;
  media_aspect_spec: string;
  scheduled_date_local: string;
  scheduled_time_local: string;
  approval_status: string;
  qc_status: string;
  auto_dispatch_enabled: boolean;
  publish_status: string;
  provider_post_id: string;
  payload_sha256: string;
  sheet_writeback_status: string;
  error_notes: string;
}

export type PublishLifecycleState =
  | "DRAFT"
  | "CONTENT_APPROVED"
  | "QC_PENDING"
  | "QC_PASSED"
  | "READY"
  | "DRY_RUN_PASSED"
  | "AUTHORIZED"
  | "QUEUED"
  | "DISPATCHING"
  | "PROVIDER_READBACK"
  | "NEEDS_VISUAL_REVIEW"
  | "PUBLISHED_VERIFIED"
  | "HOLD"
  | "BLOCKED"
  | "DUPLICATE_BLOCKED"
  | "MEDIA_CHANGED"
  | "PROVIDER_UNCERTAIN"
  | "SHEET_WRITEBACK_PENDING"
  | "FAILED_RETRYABLE"
  | "FAILED_PERMANENT";

export const VALID_PUBLISH_TRANSITIONS: Readonly<Record<PublishLifecycleState, readonly PublishLifecycleState[]>> = {
  DRAFT: ["CONTENT_APPROVED", "HOLD", "BLOCKED"],
  CONTENT_APPROVED: ["QC_PENDING", "HOLD", "BLOCKED"],
  QC_PENDING: ["QC_PASSED", "HOLD", "BLOCKED"],
  QC_PASSED: ["READY", "HOLD", "BLOCKED"],
  READY: ["DRY_RUN_PASSED", "HOLD", "DUPLICATE_BLOCKED", "MEDIA_CHANGED", "BLOCKED"],
  DRY_RUN_PASSED: ["AUTHORIZED", "HOLD", "MEDIA_CHANGED", "BLOCKED"],
  AUTHORIZED: ["QUEUED", "HOLD", "DUPLICATE_BLOCKED", "BLOCKED"],
  QUEUED: ["DISPATCHING", "HOLD", "DUPLICATE_BLOCKED", "MEDIA_CHANGED"],
  DISPATCHING: ["PROVIDER_READBACK", "PROVIDER_UNCERTAIN", "FAILED_RETRYABLE", "FAILED_PERMANENT"],
  PROVIDER_READBACK: ["NEEDS_VISUAL_REVIEW", "PUBLISHED_VERIFIED", "PROVIDER_UNCERTAIN", "FAILED_RETRYABLE"],
  NEEDS_VISUAL_REVIEW: ["PUBLISHED_VERIFIED", "HOLD", "FAILED_PERMANENT"],
  PUBLISHED_VERIFIED: ["SHEET_WRITEBACK_PENDING"],
  HOLD: ["QC_PENDING", "READY", "BLOCKED"],
  BLOCKED: ["DRAFT", "HOLD"],
  DUPLICATE_BLOCKED: [],
  MEDIA_CHANGED: ["QC_PENDING", "HOLD"],
  PROVIDER_UNCERTAIN: ["PROVIDER_READBACK", "NEEDS_VISUAL_REVIEW", "PUBLISHED_VERIFIED", "HOLD"],
  SHEET_WRITEBACK_PENDING: ["PUBLISHED_VERIFIED", "FAILED_RETRYABLE"],
  FAILED_RETRYABLE: ["QUEUED", "HOLD", "FAILED_PERMANENT"],
  FAILED_PERMANENT: [],
};

export function canTransitionPublishState(from: PublishLifecycleState, to: PublishLifecycleState): boolean {
  return VALID_PUBLISH_TRANSITIONS[from]?.includes(to) ?? false;
}

export function parseRwaQueueRowArray(values: ReadonlyArray<unknown>, rowNumber?: number): RwaQueueRow {
  const s = (idx: number) => String(values[idx] ?? "").trim();
  const autoRaw = s(16).toUpperCase();
  return {
    rowNumber,
    post_code: s(0).toUpperCase(),
    channel_key: s(1).toUpperCase(),
    canonical_page_id: s(2),
    content_title: s(3),
    caption_vi: s(4),
    caption_en: s(5),
    hashtags: s(6),
    media_folder_id: s(7),
    media_file_01: s(8),
    media_file_02: s(9),
    media_file_03: s(10),
    media_aspect_spec: s(11) || "4:5 -> 1:1 -> 1:1",
    scheduled_date_local: s(12),
    scheduled_time_local: s(13),
    approval_status: s(14).toUpperCase(),
    qc_status: s(15).toUpperCase(),
    auto_dispatch_enabled: autoRaw === "TRUE" || autoRaw === "YES" || autoRaw === "1",
    publish_status: s(17).toUpperCase(),
    provider_post_id: s(18),
    payload_sha256: s(19).toLowerCase(),
    sheet_writeback_status: s(20).toUpperCase(),
    error_notes: s(21),
  };
}

export function buildRwaIdempotencyKey(input: {
  workspaceId: string;
  provider: string;
  canonicalPageId: string;
  contentCode: string;
}): string {
  const parts = [
    input.workspaceId.trim().toLowerCase(),
    input.provider.trim().toLowerCase(),
    input.canonicalPageId.trim(),
    input.contentCode.trim().toUpperCase(),
  ];
  return crypto.createHash("sha256").update(parts.join("::")).digest("hex");
}

export function computeRwaPayloadSha256(row: Pick<
  RwaQueueRow,
  "post_code" | "canonical_page_id" | "caption_vi" | "caption_en" | "media_file_01" | "media_file_02" | "media_file_03"
>): string {
  const canonical = JSON.stringify({
    code: row.post_code.trim().toUpperCase(),
    page: row.canonical_page_id.trim(),
    vi: row.caption_vi.trim(),
    en: row.caption_en.trim(),
    media: [row.media_file_01.trim(), row.media_file_02.trim(), row.media_file_03.trim()],
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export type RwaRowValidationCode =
  | "OK"
  | "PUBLISHED_HISTORY_PROTECTED"
  | "DUPLICATE_BLOCKED"
  | "HOLD_BLOCKED"
  | "AUTO_DISPATCH_DISABLED"
  | "WRONG_PAGE_BLOCKED"
  | "MEDIA_ORDER_INVALID"
  | "MEDIA_CHANGED"
  | "MISSING_REQUIRED_FIELDS"
  | "APPROVAL_REQUIRED"
  | "QC_REQUIRED";

export interface RwaRowValidationResult {
  allowedForDispatch: boolean;
  code: RwaRowValidationCode;
  nextState: PublishLifecycleState;
  idempotencyKey: string;
  computedPayloadSha256: string;
  requiresVisualReview: boolean;
  reasons: string[];
}

export function validateRwaQueueRow(input: {
  workspaceId: string;
  row: RwaQueueRow;
  expectedCanonicalPageId?: string;
  alreadyPublishedCodes?: ReadonlySet<string>;
  previousPayloadSha256?: string | null;
  visualOrderVerified?: boolean;
}): RwaRowValidationResult {
  const { row, workspaceId } = input;
  const expectedPageId = (input.expectedCanonicalPageId || ROAR_CUSTOMER_ZERO_PAGE_ID).trim();
  const codeUpper = row.post_code.trim().toUpperCase();
  const computedPayloadSha256 = computeRwaPayloadSha256(row);
  const idempotencyKey = buildRwaIdempotencyKey({
    workspaceId,
    provider: "facebook_pages",
    canonicalPageId: row.canonical_page_id || expectedPageId,
    contentCode: codeUpper || "MISSING",
  });

  const base = (
    code: RwaRowValidationCode,
    nextState: PublishLifecycleState,
    reasons: string[],
    allowedForDispatch = false,
  ): RwaRowValidationResult => ({
    allowedForDispatch,
    code,
    nextState,
    idempotencyKey,
    computedPayloadSha256,
    requiresVisualReview: !input.visualOrderVerified,
    reasons,
  });

  // 1. Protect historical published posts (RWA001–RWA004 + any dynamic published set)
  if ((ROAR_HISTORY_PROTECTED_CODES as readonly string[]).includes(codeUpper)) {
    return base("PUBLISHED_HISTORY_PROTECTED", "DUPLICATE_BLOCKED", [
      `${codeUpper} belongs to verified historical published posts (RWA001–RWA004) and must NEVER be reposted.`,
    ]);
  }
  if (
    row.publish_status === "PUBLISHED" ||
    row.publish_status === "PUBLISHED_VERIFIED" ||
    Boolean(row.provider_post_id) ||
    input.alreadyPublishedCodes?.has(codeUpper)
  ) {
    return base("DUPLICATE_BLOCKED", "DUPLICATE_BLOCKED", [
      `${codeUpper} already has a published record or provider_post_id.`,
    ]);
  }

  // 2. Canonical Page ID verification
  if (!row.canonical_page_id || row.canonical_page_id !== expectedPageId) {
    return base("WRONG_PAGE_BLOCKED", "BLOCKED", [
      `canonical_page_id (${row.canonical_page_id || "empty"}) does not match expected verified Page ID ${expectedPageId}.`,
    ]);
  }

  // 3. Explicit RWA005 / HOLD / READY_MANUAL guard
  if (
    (ROAR_MANUAL_HOLD_CODES as readonly string[]).includes(codeUpper) ||
    row.qc_status === "HOLD" ||
    row.publish_status === "READY_MANUAL" ||
    row.publish_status === "HOLD"
  ) {
    return base("HOLD_BLOCKED", "HOLD", [
      `${codeUpper} is held for manual review (QC=${row.qc_status || "HOLD"}, status=${row.publish_status || "HOLD"}).`,
    ]);
  }

  // 4. Required fields & 3-image ordered media check (01 -> 02 -> 03)
  if (!codeUpper || (!row.caption_vi && !row.caption_en) || !row.media_file_01 || !row.media_file_02 || !row.media_file_03) {
    return base("MISSING_REQUIRED_FIELDS", "HOLD", [
      "Missing post_code, caption, or required 3 media filenames (01, 02, 03).",
    ]);
  }
  const hasOrder01 = /01/.test(row.media_file_01);
  const hasOrder02 = /02/.test(row.media_file_02);
  const hasOrder03 = /03/.test(row.media_file_03);
  if (!hasOrder01 || !hasOrder02 || !hasOrder03) {
    return base("MEDIA_ORDER_INVALID", "HOLD", [
      "Media files must explicitly preserve 01 -> 02 -> 03 sequence (4:5 -> 1:1 -> 1:1) to prevent RWA001 reversed-image regression.",
    ]);
  }

  // 5. Payload hash drift detection (MEDIA_CHANGED)
  const storedHash = (input.previousPayloadSha256 || row.payload_sha256 || "").trim().toLowerCase();
  if (storedHash && storedHash !== computedPayloadSha256) {
    return base("MEDIA_CHANGED", "MEDIA_CHANGED", [
      "Content caption or media filenames changed after previous approval checkpoint — re-QC required.",
    ]);
  }

  // 6. Approval, QC & Auto-dispatch flags
  if (row.approval_status !== "APPROVED") {
    return base("APPROVAL_REQUIRED", "DRAFT", [`approval_status must be APPROVED (got ${row.approval_status || "empty"}).`]);
  }
  if (row.qc_status !== "PASSED" && row.qc_status !== "QC_PASSED") {
    return base("QC_REQUIRED", "QC_PENDING", [`qc_status must be PASSED/QC_PASSED (got ${row.qc_status || "empty"}).`]);
  }
  if (!row.auto_dispatch_enabled) {
    return base("AUTO_DISPATCH_DISABLED", "HOLD", ["auto_dispatch_enabled (col Q) is FALSE — automated dispatch blocked."]);
  }

  return base(
    "OK",
    input.visualOrderVerified ? "DRY_RUN_PASSED" : "NEEDS_VISUAL_REVIEW",
    input.visualOrderVerified
      ? ["Row passed all Gate B dry-run checks (live dispatch still requires explicit runtime authorization)."]
      : ["Row passed technical checks; visual review of 01 -> 02 -> 03 order is still required before marking PUBLISHED_VERIFIED."],
    true,
  );
}

/**
 * Reconciles an uncertain provider dispatch without EVER blindly reposting.
 */
export function buildReconciliationDecision(input: {
  contentCode: string;
  providerReadbackFound: boolean;
  providerPostId?: string | null;
  visualOrderConfirmed?: boolean;
}): {
  action: "MARK_NEEDS_VISUAL_REVIEW" | "MARK_PUBLISHED_VERIFIED" | "HOLD_FOR_MANUAL_CHECK";
  nextState: PublishLifecycleState;
  allowRepost: false;
  reason: string;
} {
  if (input.providerReadbackFound && input.providerPostId) {
    if (input.visualOrderConfirmed) {
      return {
        action: "MARK_PUBLISHED_VERIFIED",
        nextState: "PUBLISHED_VERIFIED",
        allowRepost: false,
        reason: `Verified live provider post ${input.providerPostId} and visual image order for ${input.contentCode}.`,
      };
    }
    return {
      action: "MARK_NEEDS_VISUAL_REVIEW",
      nextState: "NEEDS_VISUAL_REVIEW",
      allowRepost: false,
      reason: `Found provider post ${input.providerPostId} for ${input.contentCode}; awaiting visual 01->02->03 check before final verification.`,
    };
  }
  return {
    action: "HOLD_FOR_MANUAL_CHECK",
    nextState: "PROVIDER_UNCERTAIN",
    allowRepost: false,
    reason: `Provider readback did not confirm ${input.contentCode}; placed on manual reconciliation hold. Blind repost is strictly forbidden.`,
  };
}

/**
 * Builds an isolated Sheet writeback-only patch (Columns R–V).
 * Never calls provider publish APIs.
 */
export function buildSheetWritebackOnlyPatch(input: {
  contentCode: string;
  publishStatus: PublishLifecycleState;
  providerPostId?: string | null;
  payloadSha256: string;
  sheetWritebackStatus: "SYNCED" | "PENDING" | "FAILED";
  errorNotes?: string | null;
}): {
  contentCode: string;
  writebackOnly: true;
  triggersProviderPublish: false;
  rangeHint: "R:V";
  columns: {
    publish_status: string;
    provider_post_id: string;
    payload_sha256: string;
    sheet_writeback_status: string;
    error_notes: string;
  };
} {
  return {
    contentCode: input.contentCode.trim().toUpperCase(),
    writebackOnly: true,
    triggersProviderPublish: false,
    rangeHint: "R:V",
    columns: {
      publish_status: input.publishStatus,
      provider_post_id: input.providerPostId ?? "",
      payload_sha256: input.payloadSha256,
      sheet_writeback_status: input.sheetWritebackStatus,
      error_notes: input.errorNotes ?? "",
    },
  };
}

// ─── ROAR Master V2.5 Reference Pricing Tiers (RC-RBN-ROS18-*) ───────────────
export interface RoarPricingTier {
  tierId: string;
  skuPrefix: string;
  minKg: number;
  maxKg: number | null;
  labelVi: string;
  labelEn: string;
  unitPricePerKgVnd: number;
  referenceOnly: true;
  commercialTermsConfirmed: false;
  vatConfirmed: false;
  shippingConfirmed: false;
  stockConfirmed: false;
}

export const ROAR_MASTER_V25_PRICING_TIERS: readonly RoarPricingTier[] = [
  {
    tierId: "t_1kg",
    skuPrefix: "RC-RBN-ROS18",
    minKg: 1,
    maxKg: 4.99,
    labelVi: "1–4 kg (Lẻ / Mẫu thử)",
    labelEn: "1–4 kg (Retail / Sample)",
    unitPricePerKgVnd: 240_000,
    referenceOnly: true,
    commercialTermsConfirmed: false,
    vatConfirmed: false,
    shippingConfirmed: false,
    stockConfirmed: false,
  },
  {
    tierId: "t_5_19kg",
    skuPrefix: "RC-RBN-ROS18",
    minKg: 5,
    maxKg: 19.99,
    labelVi: "5–19 kg (Quán nhỏ)",
    labelEn: "5–19 kg (Small Cafe)",
    unitPricePerKgVnd: 225_000,
    referenceOnly: true,
    commercialTermsConfirmed: false,
    vatConfirmed: false,
    shippingConfirmed: false,
    stockConfirmed: false,
  },
  {
    tierId: "t_20_49kg",
    skuPrefix: "RC-RBN-ROS18",
    minKg: 20,
    maxKg: 49.99,
    labelVi: "20–49 kg (Quán vừa)",
    labelEn: "20–49 kg (Mid Cafe)",
    unitPricePerKgVnd: 210_000,
    referenceOnly: true,
    commercialTermsConfirmed: false,
    vatConfirmed: false,
    shippingConfirmed: false,
    stockConfirmed: false,
  },
  {
    tierId: "t_50_99kg",
    skuPrefix: "RC-RBN-ROS18",
    minKg: 50,
    maxKg: 99.99,
    labelVi: "50–99 kg (Đại lý / Chuỗi nhỏ)",
    labelEn: "50–99 kg (Distributor / Small Chain)",
    unitPricePerKgVnd: 195_000,
    referenceOnly: true,
    commercialTermsConfirmed: false,
    vatConfirmed: false,
    shippingConfirmed: false,
    stockConfirmed: false,
  },
  {
    tierId: "t_100kg_plus",
    skuPrefix: "RC-RBN-ROS18",
    minKg: 100,
    maxKg: null,
    labelVi: "100+ kg (Sỉ lớn / HORECA)",
    labelEn: "100+ kg (Bulk / HORECA)",
    unitPricePerKgVnd: 180_000,
    referenceOnly: true,
    commercialTermsConfirmed: false,
    vatConfirmed: false,
    shippingConfirmed: false,
    stockConfirmed: false,
  },
] as const;

export function lookupRoarV25TierByKg(monthlyKg: number): RoarPricingTier {
  const safeKg = Number.isFinite(monthlyKg) && monthlyKg > 0 ? monthlyKg : 1;
  if (safeKg >= 100) return ROAR_MASTER_V25_PRICING_TIERS[4];
  if (safeKg >= 50) return ROAR_MASTER_V25_PRICING_TIERS[3];
  if (safeKg >= 20) return ROAR_MASTER_V25_PRICING_TIERS[2];
  if (safeKg >= 5) return ROAR_MASTER_V25_PRICING_TIERS[1];
  return ROAR_MASTER_V25_PRICING_TIERS[0];
}
