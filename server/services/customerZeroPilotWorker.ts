/**
 * SOCIVI V2.14.1 Production Hardening — Customer Zero (ROAR P11) Pilot Worker,
 * 16-Page Canonical Registry, REAL P11 Sheet Queue A:V Contract,
 * Private Drive Media Binary/Hash Verification, Durable Dispatch Markers,
 * Provider Readback, Visual Review Gate, Exact-Row Sheet Writeback & ROAR V2.5 Tiers.
 *
 * REAL P11 Sheet `Hàng đợi xuất bản` A:V column order (exact, zero guessed columns):
 *   A: post_code            (Mã bài)
 *   B: page_name            (Tên Page)
 *   C: canonical_page_id    (Page ID)
 *   D: format               (Format)
 *   E: scheduled_at_iso     (Giờ ISO)
 *   F: timezone             (Timezone)
 *   G: caption_vi_en        (Caption VI–EN)
 *   H: media_url_01         (URL ảnh 1)
 *   I: media_url_02         (URL ảnh 2)
 *   J: media_url_03         (URL ảnh 3)
 *   K: drive_file_id_01     (Drive ID ảnh 1)
 *   L: drive_file_id_02     (Drive ID ảnh 2)
 *   M: drive_file_id_03     (Drive ID ảnh 3)
 *   N: drive_folder_id      (Thư mục Drive)
 *   O: approval_status      (Duyệt)
 *   P: qc_status            (QC)
 *   Q: auto_dispatch_enabled (AUTO)
 *   R: publish_status       (Trạng thái)
 *   S: provider_post_id     (Post ID)
 *   T: permalink            (Permalink)
 *   U: last_verified_at     (Lần xác minh cuối)
 *   V: notes                (Ghi chú)
 */
import crypto from "node:crypto";
import type { FetchLike } from "../integrations/social/providers";
import {
  defaultV29Store,
  type V29DurableEnterpriseStore,
  type V29StoredRecord,
} from "../persistence/v29DurableStore";
import {
  enqueueSheetWritebackOnly,
  readPrivateDriveMediaBytes,
  upsertSheetRowByContentCode,
} from "./googleWorkspaceSyncService";

export const ROAR_CUSTOMER_ZERO_PAGE_ID = "1549809328209675" as const;
export const ROAR_P11_MASTER_SHEET_ID = "1D3GZmpv3tMQdFIKIu1Gp6hQqWAIwuHgmTcEk_3DmH2E" as const;
export const ROAR_P11_DRIVE_FOLDER_ID = "1KIU7In4f6Lh0waUty3FzGEPpS00TfLq5" as const;
export const ROAR_SKU_MASTER_FILE_ID = "1ooSR5I-WXuebT2SDdD5CsG45zXfeYeie" as const;
export const TIM_MASTER_DATA_SHEET_ID = "16OSMB5g9k5eiNYB3cKeViDoq5U4O7KJg0xd9iaBZT9k" as const;

export const ROAR_HISTORY_PROTECTED_CODES = ["RWA001", "RWA002", "RWA003", "RWA004", "RWA005"] as const;
export const ROAR_MANUAL_HOLD_CODES: readonly string[] = [] as const;
export const VN02_HISTORY_PROTECTED_CODES = ["C208"] as const;
export const ALL_PROTECTED_PUBLISHED_CODES = [
  ...ROAR_HISTORY_PROTECTED_CODES,
  ...VN02_HISTORY_PROTECTED_CODES,
] as const;

export interface VerifiedHistoricalReceipt {
  channelKey: string;
  canonicalPageId: string;
  contentCode: string;
  providerPostId: string;
  permalink: string | null;
  answerCommentId?: string | null;
  publishedAtIso: string;
  source: "manual_reconciled";
}

export const KNOWN_PUBLISHED_HISTORY_RECEIPTS: readonly VerifiedHistoricalReceipt[] = [
  {
    channelKey: "P11",
    canonicalPageId: ROAR_CUSTOMER_ZERO_PAGE_ID,
    contentCode: "RWA005",
    providerPostId: "122108269179590929",
    permalink: "https://www.facebook.com/roarcoffeeworldmenu/posts/pfbid0qjAM1RXmnz2LFdGuMoWMw1wJHnDHnSWfvPzjPgYFyDAtJDdW4xRMVch5Py332iFgl",
    publishedAtIso: "2026-12-29T14:01:00+07:00",
    source: "manual_reconciled",
  },
  {
    channelKey: "VN02",
    canonicalPageId: "254326994722851",
    contentCode: "C208",
    providerPostId: "1804978471627741",
    permalink: null,
    answerCommentId: "2193393741259666",
    publishedAtIso: "2026-12-29T13:49:00+07:00",
    source: "manual_reconciled",
  },
] as const;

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
    notes: "Customer Zero pilot page (https://www.facebook.com/roarcoffeeworldmenu/). RWA001–RWA005 PUBLISHED; do NOT use RWA005 as pilot.",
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

// ─── Exact Real P11 Sheet `Hàng đợi xuất bản` A:V Contract ───────────────────
export const RWA_QUEUE_COLUMNS_A_TO_V = [
  "post_code", // A: mã bài
  "page_name", // B: tên Page
  "canonical_page_id", // C: Page ID
  "format", // D: format
  "scheduled_at_iso", // E: giờ ISO
  "timezone", // F: timezone
  "caption_vi_en", // G: caption VI–EN
  "media_url_01", // H: URL ảnh 1
  "media_url_02", // I: URL ảnh 2
  "media_url_03", // J: URL ảnh 3
  "drive_file_id_01", // K: Drive ID ảnh 1
  "drive_file_id_02", // L: Drive ID ảnh 2
  "drive_file_id_03", // M: Drive ID ảnh 3
  "drive_folder_id", // N: thư mục Drive
  "approval_status", // O: duyệt
  "qc_status", // P: QC
  "auto_dispatch_enabled", // Q: AUTO
  "publish_status", // R: trạng thái
  "provider_post_id", // S: Post ID
  "permalink", // T: permalink
  "last_verified_at", // U: lần xác minh cuối
  "notes", // V: ghi chú
] as const;

export interface RwaQueueRow {
  rowNumber?: number;
  post_code: string;
  page_name: string;
  canonical_page_id: string;
  format: string;
  scheduled_at_iso: string;
  timezone: string;
  caption_vi_en: string;
  media_url_01: string;
  media_url_02: string;
  media_url_03: string;
  drive_file_id_01: string;
  drive_file_id_02: string;
  drive_file_id_03: string;
  drive_folder_id: string;
  approval_status: string;
  qc_status: string;
  auto_dispatch_enabled: boolean;
  publish_status: string;
  provider_post_id: string;
  permalink: string;
  last_verified_at: string;
  notes: string;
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

export type ContentPackageFormat = "SINGLE_IMAGE" | "THREE_IMAGE_CAROUSEL";

export type NormalizedQcStatus = "QC_PASSED" | "HOLD" | "FAILED" | "NEEDS_REVIEW" | "PENDING";

/**
 * Normalizes Sheet QC aliases (`PASS`, `PASSED`, `QC_PASSED`) without altering
 * the meaning of `HOLD`, `FAILED`, or `NEEDS_REVIEW`.
 */
export function normalizeQcStatus(raw: string | null | undefined): NormalizedQcStatus {
  const s = String(raw ?? "").trim().toUpperCase();
  if (s === "PASS" || s === "PASSED" || s === "QC_PASSED") return "QC_PASSED";
  if (s === "HOLD") return "HOLD";
  if (s === "FAIL" || s === "FAILED") return "FAILED";
  if (s === "NEEDS_REVIEW" || s === "REVIEW") return "NEEDS_REVIEW";
  return "PENDING";
}

export function detectContentPackageFormat(
  row: Pick<
    RwaQueueRow,
    "format" | "media_url_01" | "media_url_02" | "media_url_03" | "drive_file_id_01" | "drive_file_id_02" | "drive_file_id_03"
  >,
): ContentPackageFormat {
  const fmt = String(row.format || "").trim().toUpperCase();
  if (/SINGLE|1_IMAGE|ONE_IMAGE|PHOTO_SINGLE|SERIES_B|SERIES_C/.test(fmt)) {
    return "SINGLE_IMAGE";
  }
  if (/3_IMAGE|THREE_IMAGE|CAROUSEL|MULTI/.test(fmt)) {
    return "THREE_IMAGE_CAROUSEL";
  }
  const hasSlot2 = Boolean(row.drive_file_id_02 || row.media_url_02);
  const hasSlot3 = Boolean(row.drive_file_id_03 || row.media_url_03);
  return hasSlot2 || hasSlot3 ? "THREE_IMAGE_CAROUSEL" : "SINGLE_IMAGE";
}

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
    page_name: s(1),
    canonical_page_id: s(2),
    format: s(3),
    scheduled_at_iso: s(4),
    timezone: s(5) || "Asia/Ho_Chi_Minh",
    caption_vi_en: s(6),
    media_url_01: s(7),
    media_url_02: s(8),
    media_url_03: s(9),
    drive_file_id_01: s(10),
    drive_file_id_02: s(11),
    drive_file_id_03: s(12),
    drive_folder_id: s(13),
    approval_status: s(14).toUpperCase(),
    qc_status: s(15).toUpperCase(),
    auto_dispatch_enabled: autoRaw === "TRUE" || autoRaw === "YES" || autoRaw === "1",
    publish_status: s(17).toUpperCase(),
    provider_post_id: s(18),
    permalink: s(19),
    last_verified_at: s(20),
    notes: s(21),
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

export function computeRwaPayloadSha256(
  row: Pick<
    RwaQueueRow,
    | "post_code"
    | "canonical_page_id"
    | "format"
    | "scheduled_at_iso"
    | "caption_vi_en"
    | "media_url_01"
    | "media_url_02"
    | "media_url_03"
    | "drive_file_id_01"
    | "drive_file_id_02"
    | "drive_file_id_03"
    | "drive_folder_id"
  >,
  binarySha256List?: readonly string[],
): string {
  const canonical = JSON.stringify({
    code: row.post_code.trim().toUpperCase(),
    page: row.canonical_page_id.trim(),
    format: row.format.trim(),
    scheduledAtIso: row.scheduled_at_iso.trim(),
    caption: row.caption_vi_en.trim(),
    urls: [row.media_url_01.trim(), row.media_url_02.trim(), row.media_url_03.trim()],
    driveIds: [row.drive_file_id_01.trim(), row.drive_file_id_02.trim(), row.drive_file_id_03.trim()],
    folderId: row.drive_folder_id.trim(),
    binarySha256List: binarySha256List ? [...binarySha256List] : undefined,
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
  | "INVALID_SCHEDULE_ISO"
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
  binarySha256List?: readonly string[];
  visualOrderVerified?: boolean;
}): RwaRowValidationResult {
  const { row, workspaceId } = input;
  const expectedPageId = (input.expectedCanonicalPageId || ROAR_CUSTOMER_ZERO_PAGE_ID).trim();
  const codeUpper = row.post_code.trim().toUpperCase();
  const contentFormat = detectContentPackageFormat(row);
  const normalizedQc = normalizeQcStatus(row.qc_status);
  const computedPayloadSha256 = computeRwaPayloadSha256(row, input.binarySha256List);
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

  // 1. Protect historical published posts (RWA001–RWA005, C208 + dynamic reconciled published set)
  if ((ALL_PROTECTED_PUBLISHED_CODES as readonly string[]).includes(codeUpper)) {
    return base("PUBLISHED_HISTORY_PROTECTED", "DUPLICATE_BLOCKED", [
      `${codeUpper} belongs to verified historical published posts (RWA001–RWA005 / C208) and must NEVER be reposted.`,
    ]);
  }
  if (
    row.publish_status === "PUBLISHED" ||
    row.publish_status === "PUBLISHED_VERIFIED" ||
    Boolean(row.provider_post_id) ||
    Boolean(row.permalink) ||
    input.alreadyPublishedCodes?.has(codeUpper)
  ) {
    return base("DUPLICATE_BLOCKED", "DUPLICATE_BLOCKED", [
      `${codeUpper} already has a published status, Post ID, permalink, or reconciled receipt.`,
    ]);
  }

  // 2. Canonical Page ID verification (col C)
  if (!row.canonical_page_id || row.canonical_page_id !== expectedPageId) {
    return base("WRONG_PAGE_BLOCKED", "BLOCKED", [
      `canonical_page_id (${row.canonical_page_id || "empty"}) does not match expected verified Page ID ${expectedPageId}.`,
    ]);
  }

  // 3. Explicit HOLD / READY_MANUAL / FAILED / NEEDS_REVIEW guard
  if (
    ROAR_MANUAL_HOLD_CODES.includes(codeUpper) ||
    normalizedQc === "HOLD" ||
    normalizedQc === "FAILED" ||
    normalizedQc === "NEEDS_REVIEW" ||
    row.publish_status === "READY_MANUAL" ||
    row.publish_status === "HOLD"
  ) {
    return base("HOLD_BLOCKED", "HOLD", [
      `${codeUpper} is held for manual review (QC=${normalizedQc}, status=${row.publish_status || "HOLD"}).`,
    ]);
  }

  // 4. Required fields by Content Package format (SINGLE_IMAGE requires only slot 01; THREE_IMAGE_CAROUSEL requires 3 unique slots)
  const isSingle = contentFormat === "SINGLE_IMAGE";
  const hasSlot1Drive = Boolean(row.drive_file_id_01);
  const hasSlot1Url = Boolean(row.media_url_01);
  const hasAllDriveIds = isSingle
    ? hasSlot1Drive
    : Boolean(row.drive_file_id_01 && row.drive_file_id_02 && row.drive_file_id_03);
  const hasAllUrls = isSingle
    ? hasSlot1Url
    : Boolean(row.media_url_01 && row.media_url_02 && row.media_url_03);
  if (!codeUpper || !row.caption_vi_en || !row.drive_folder_id || (!hasAllDriveIds && !hasAllUrls)) {
    return base("MISSING_REQUIRED_FIELDS", "HOLD", [
      isSingle
        ? "SINGLE_IMAGE requires post_code (A), caption_vi_en (G), drive_folder_id (N), and slot 01 media URL (H) or Drive ID (K)."
        : "THREE_IMAGE_CAROUSEL requires post_code (A), caption_vi_en (G), drive_folder_id (N), and 3 media URLs (H:J) or Drive IDs (K:M).",
    ]);
  }

  // 5. Schedule ISO check (col E)
  if (!row.scheduled_at_iso || Number.isNaN(Date.parse(row.scheduled_at_iso))) {
    return base("INVALID_SCHEDULE_ISO", "HOLD", [
      `scheduled_at_iso (col E) must be a valid ISO-8601 timestamp (got "${row.scheduled_at_iso || "empty"}").`,
    ]);
  }

  // 6. Enforce unique media references preserving slot order for THREE_IMAGE_CAROUSEL
  if (!isSingle) {
    const refs = hasAllDriveIds
      ? [row.drive_file_id_01, row.drive_file_id_02, row.drive_file_id_03]
      : [row.media_url_01, row.media_url_02, row.media_url_03];
    if (new Set(refs).size !== 3) {
      return base("MEDIA_ORDER_INVALID", "HOLD", [
        "Three media slots (01, 02, 03) must reference 3 distinct assets in exact order.",
      ]);
    }
    if (!hasAllDriveIds) {
      if (!/01/.test(row.media_url_01) || !/02/.test(row.media_url_02) || !/03/.test(row.media_url_03)) {
        return base("MEDIA_ORDER_INVALID", "HOLD", [
          "Media URLs must preserve explicit 01 -> 02 -> 03 sequence when Drive IDs are absent.",
        ]);
      }
    }
  }

  // 7. Payload hash drift detection (MEDIA_CHANGED)
  const storedHash = (input.previousPayloadSha256 || "").trim().toLowerCase();
  if (storedHash && storedHash !== computedPayloadSha256) {
    return base("MEDIA_CHANGED", "MEDIA_CHANGED", [
      "Caption, schedule, or media binary/IDs changed after previous approval checkpoint — re-QC required.",
    ]);
  }

  // 8. Approval (O), normalized QC (P), and Auto-dispatch (Q) flags
  if (row.approval_status !== "APPROVED") {
    return base("APPROVAL_REQUIRED", "DRAFT", [`approval_status (col O) must be APPROVED (got ${row.approval_status || "empty"}).`]);
  }
  if (normalizedQc !== "QC_PASSED") {
    return base("QC_REQUIRED", "QC_PENDING", [`qc_status (col P) must normalize to QC_PASSED (PASS/PASSED/QC_PASSED; got ${row.qc_status || "empty"}).`]);
  }
  if (!row.auto_dispatch_enabled) {
    return base("AUTO_DISPATCH_DISABLED", "HOLD", ["auto_dispatch_enabled (col Q) is FALSE — automated dispatch blocked."]);
  }

  return base(
    "OK",
    input.visualOrderVerified ? "DRY_RUN_PASSED" : "NEEDS_VISUAL_REVIEW",
    input.visualOrderVerified
      ? [`${contentFormat} passed all V2.14.2 dry-run checks (live dispatch still requires explicit runtime authorization).`]
      : [`${contentFormat} passed technical checks; visual review is required before marking PUBLISHED_VERIFIED.`],
    true,
  );
}

// ─── PR #1 Integration: Private Drive Media Binary & Hash Verification ───────
export interface VerifiedDriveMediaAsset {
  slot: 1 | 2 | 3;
  fileId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  mimeMagicVerified: boolean;
}

export async function verifyRwaDriveMediaPack(input: {
  row: RwaQueueRow;
  accessToken: string;
  fetchFn?: FetchLike;
}): Promise<
  | { ok: true; assets: VerifiedDriveMediaAsset[]; binarySha256List: string[]; packHash: string }
  | { ok: false; code: string; failedSlot?: 1 | 2 | 3; error: string }
> {
  const format = detectContentPackageFormat(input.row);
  const driveIds: Array<{ slot: 1 | 2 | 3; fileId: string }> =
    format === "SINGLE_IMAGE"
      ? [{ slot: 1, fileId: input.row.drive_file_id_01 }]
      : [
          { slot: 1, fileId: input.row.drive_file_id_01 },
          { slot: 2, fileId: input.row.drive_file_id_02 },
          { slot: 3, fileId: input.row.drive_file_id_03 },
        ];
  if (!input.row.drive_folder_id || driveIds.some((d) => !d.fileId)) {
    return {
      ok: false,
      code: "MISSING_DRIVE_IDS",
      error:
        format === "SINGLE_IMAGE"
          ? "drive_folder_id (N) and Drive ID slot 01 (K) are required for SINGLE_IMAGE verification."
          : "drive_folder_id (N) and all 3 Drive IDs (K:M) are required for THREE_IMAGE_CAROUSEL verification.",
    };
  }
  const assets: VerifiedDriveMediaAsset[] = [];
  for (const item of driveIds) {
    const res = await readPrivateDriveMediaBytes({
      fileId: item.fileId,
      expectedFolderId: input.row.drive_folder_id,
      accessToken: input.accessToken,
      fetchFn: input.fetchFn,
    });
    if (!res.ok) {
      return { ok: false, code: res.code, failedSlot: item.slot, error: res.error };
    }
    assets.push({
      slot: item.slot,
      fileId: res.fileId,
      filename: res.filename,
      mimeType: res.mimeType,
      sizeBytes: res.sizeBytes,
      sha256: res.sha256,
      mimeMagicVerified: res.mimeMagicVerified,
    });
  }
  const binarySha256List = assets.map((a) => a.sha256);
  const packHash = crypto.createHash("sha256").update(binarySha256List.join(":")).digest("hex");
  return { ok: true, assets, binarySha256List, packHash };
}

// ─── PR #1 Integration: Durable Dispatch Marker (Atomic Idempotency) ─────────
export interface RwaDispatchMarker extends V29StoredRecord {
  idempotencyKey: string;
  contentCode: string;
  canonicalPageId: string;
  rowNumber: number | null;
  state: PublishLifecycleState;
  payloadSha256: string;
  approvedPayloadSha256?: string | null;
  dryRunPassedAt?: string | null;
  liveDispatchClaimedAt?: string | null;
  leaseOwner?: string | null;
  leaseExpiresAt?: string | null;
  attemptCount?: number;
  providerPostId: string | null;
  permalink: string | null;
  lastVerifiedAt: string | null;
  visualOrderVerified: boolean;
  visualReviewedBy?: string | null;
  visualReviewedAt?: string | null;
  sheetWritebackStatus: "PENDING" | "SYNCED" | "FAILED";
  notes: string;
}

export async function claimDurableRwaDispatchMarker(
  input: {
    workspaceId: string;
    row: RwaQueueRow;
    payloadSha256: string;
    mode: "dry_run" | "dispatch";
    leaseOwner?: string;
    leaseDurationMs?: number;
    nowMs?: number;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<
  | { ok: true; marker: RwaDispatchMarker; reusedDryRun: boolean }
  | {
      ok: false;
      code:
        | "DUPLICATE_BLOCKED"
        | "MEDIA_CHANGED"
        | "IN_FLIGHT_LOCKED"
        | "STALE_LEASE_RECONCILE_REQUIRED"
        | "PUBLISHED_HISTORY_PROTECTED";
      marker?: RwaDispatchMarker;
      error: string;
    }
> {
  const codeUpper = input.row.post_code.trim().toUpperCase();
  if ((ALL_PROTECTED_PUBLISHED_CODES as readonly string[]).includes(codeUpper)) {
    return {
      ok: false,
      code: "PUBLISHED_HISTORY_PROTECTED",
      error: `${codeUpper} is permanently protected (historically published).`,
    };
  }
  const idempotencyKey = buildRwaIdempotencyKey({
    workspaceId: input.workspaceId,
    provider: "facebook_pages",
    canonicalPageId: input.row.canonical_page_id,
    contentCode: codeUpper,
  });
  const docId = `rwa_mk_${idempotencyKey.slice(0, 24)}`;
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const leaseMs = Math.max(5_000, input.leaseDurationMs ?? 60_000);
  const leaseOwner = input.leaseOwner || `worker_${process.pid}`;

  return store.transact<
    | { ok: true; marker: RwaDispatchMarker; reusedDryRun: boolean }
    | {
        ok: false;
        code: "DUPLICATE_BLOCKED" | "MEDIA_CHANGED" | "IN_FLIGHT_LOCKED" | "STALE_LEASE_RECONCILE_REQUIRED";
        marker?: RwaDispatchMarker;
        error: string;
      }
  >(input.workspaceId, "idempotencyRecords", async (tx) => {
    const existing = await tx.get<RwaDispatchMarker>(docId);

    if (existing) {
      if (
        existing.state === "PUBLISHED_VERIFIED" ||
        existing.state === "NEEDS_VISUAL_REVIEW" ||
        existing.state === "DUPLICATE_BLOCKED" ||
        Boolean(existing.providerPostId)
      ) {
        return {
          ok: false,
          code: "DUPLICATE_BLOCKED",
          marker: existing,
          error: `${codeUpper} already has a published/readback marker (postId=${existing.providerPostId ?? "reconciled"}).`,
        };
      }
      if (existing.payloadSha256 && existing.payloadSha256 !== input.payloadSha256) {
        const drifted: RwaDispatchMarker = {
          ...existing,
          state: "MEDIA_CHANGED",
          notes: "Payload or Drive binary SHA-256 changed after prior checkpoint — re-QC required.",
          updatedAt: nowIso,
        };
        tx.set(drifted);
        return {
          ok: false,
          code: "MEDIA_CHANGED",
          marker: drifted,
          error: `${codeUpper} payload hash drifted from durable checkpoint.`,
        };
      }
      if (input.mode === "dispatch") {
        if (existing.state === "PROVIDER_UNCERTAIN") {
          return {
            ok: false,
            code: "IN_FLIGHT_LOCKED",
            marker: existing,
            error: `${codeUpper} is PROVIDER_UNCERTAIN — reconcile via GET readback instead of reposting.`,
          };
        }
        if (existing.state === "DISPATCHING") {
          const leaseExpMs = existing.leaseExpiresAt ? Date.parse(existing.leaseExpiresAt) : 0;
          if (leaseExpMs && nowMs > leaseExpMs) {
            // Stale lease MUST enter PROVIDER_UNCERTAIN — NEVER blindly repost!
            const uncertain: RwaDispatchMarker = {
              ...existing,
              state: "PROVIDER_UNCERTAIN",
              leaseOwner: null,
              leaseExpiresAt: null,
              notes: "Lease expired during DISPATCHING — moved to PROVIDER_UNCERTAIN for GET reconciliation.",
              updatedAt: nowIso,
            };
            tx.set(uncertain);
            return {
              ok: false,
              code: "STALE_LEASE_RECONCILE_REQUIRED",
              marker: uncertain,
              error: `${codeUpper} lease expired while DISPATCHING — reconcile via GET readback before any retry.`,
            };
          }
          return {
            ok: false,
            code: "IN_FLIGHT_LOCKED",
            marker: existing,
            error: `${codeUpper} is actively leased by ${existing.leaseOwner ?? "another worker"}.`,
          };
        }
      }

      // Dry-run checkpoint NEVER consumes live dispatch authorization or sets DISPATCHING/PUBLISHED
      if (input.mode === "dry_run") {
        const updatedDry: RwaDispatchMarker = {
          ...existing,
          dryRunPassedAt: nowIso,
          updatedAt: nowIso,
        };
        tx.set(updatedDry);
        return { ok: true, marker: updatedDry, reusedDryRun: true };
      }

      const claimed: RwaDispatchMarker = {
        ...existing,
        state: "DISPATCHING",
        liveDispatchClaimedAt: nowIso,
        leaseOwner,
        leaseExpiresAt: new Date(nowMs + leaseMs).toISOString(),
        attemptCount: (existing.attemptCount ?? 0) + 1,
        approvedPayloadSha256: existing.approvedPayloadSha256 ?? existing.payloadSha256,
        updatedAt: nowIso,
      };
      tx.set(claimed);
      return { ok: true, marker: claimed, reusedDryRun: false };
    }

    const created: RwaDispatchMarker = {
      id: docId,
      workspaceId: input.workspaceId,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      idempotencyKey,
      contentCode: codeUpper,
      canonicalPageId: input.row.canonical_page_id,
      rowNumber: input.row.rowNumber ?? null,
      state: input.mode === "dispatch" ? "DISPATCHING" : "DRY_RUN_PASSED",
      payloadSha256: input.payloadSha256,
      approvedPayloadSha256: input.payloadSha256,
      dryRunPassedAt: input.mode === "dry_run" ? nowIso : null,
      liveDispatchClaimedAt: input.mode === "dispatch" ? nowIso : null,
      leaseOwner: input.mode === "dispatch" ? leaseOwner : null,
      leaseExpiresAt: input.mode === "dispatch" ? new Date(nowMs + leaseMs).toISOString() : null,
      attemptCount: input.mode === "dispatch" ? 1 : 0,
      providerPostId: null,
      permalink: null,
      lastVerifiedAt: null,
      visualOrderVerified: false,
      sheetWritebackStatus: "PENDING",
      notes: input.mode === "dispatch" ? "Durable dispatch lock & lease acquired." : "Dry-run checkpoint recorded (does not consume live authorization).",
    };
    tx.set(created);
    return { ok: true, marker: created, reusedDryRun: false };
  });
}

// ─── PR #1 Integration: Scheduler Tick (Dry-Run Default, Never Auto-Publishes) ─
export async function executeRwaSchedulerTick(
  input: {
    workspaceId: string;
    rows: ReadonlyArray<RwaQueueRow>;
    driveAccessToken?: string | null;
    fetchFn?: FetchLike;
    dryRun?: boolean;
    livePublishAuthorized?: boolean;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<{
  ok: true;
  dryRun: boolean;
  autoLivePublishEnv: boolean;
  processed: number;
  eligibleForAuthorizedDispatch: number;
  blocked: number;
  held: number;
  duplicatesBlocked: number;
  results: Array<{
    postCode: string;
    rowNumber: number | null;
    code: string;
    state: PublishLifecycleState;
    mediaBinaryVerified: boolean;
    idempotencyKey: string;
    notes: string;
  }>;
}> {
  const autoLivePublishEnv = process.env.SOCIVI_AUTO_LIVE_PUBLISH === "true";
  const effectiveDryRun = input.dryRun !== false || !autoLivePublishEnv || input.livePublishAuthorized !== true;

  let eligibleForAuthorizedDispatch = 0;
  let blocked = 0;
  let held = 0;
  let duplicatesBlocked = 0;
  const results: Array<{
    postCode: string;
    rowNumber: number | null;
    code: string;
    state: PublishLifecycleState;
    mediaBinaryVerified: boolean;
    idempotencyKey: string;
    notes: string;
  }> = [];

  for (const row of input.rows) {
    let binarySha256List: string[] | undefined;
    let mediaBinaryVerified = false;
    if (input.driveAccessToken && row.drive_file_id_01 && row.drive_file_id_02 && row.drive_file_id_03 && row.drive_folder_id) {
      const pack = await verifyRwaDriveMediaPack({
        row,
        accessToken: input.driveAccessToken,
        fetchFn: input.fetchFn,
      });
      if (!pack.ok) {
        held += 1;
        results.push({
          postCode: row.post_code,
          rowNumber: row.rowNumber ?? null,
          code: pack.code,
          state: "HOLD",
          mediaBinaryVerified: false,
          idempotencyKey: buildRwaIdempotencyKey({
            workspaceId: input.workspaceId,
            provider: "facebook_pages",
            canonicalPageId: row.canonical_page_id || ROAR_CUSTOMER_ZERO_PAGE_ID,
            contentCode: row.post_code || "MISSING",
          }),
          notes: pack.error,
        });
        continue;
      }
      binarySha256List = pack.binarySha256List;
      mediaBinaryVerified = true;
    }

    const validation = validateRwaQueueRow({
      workspaceId: input.workspaceId,
      row,
      binarySha256List,
    });

    if (!validation.allowedForDispatch) {
      if (validation.code === "PUBLISHED_HISTORY_PROTECTED" || validation.code === "DUPLICATE_BLOCKED") {
        duplicatesBlocked += 1;
      } else if (validation.nextState === "BLOCKED") {
        blocked += 1;
      } else {
        held += 1;
      }
      results.push({
        postCode: row.post_code,
        rowNumber: row.rowNumber ?? null,
        code: validation.code,
        state: validation.nextState,
        mediaBinaryVerified,
        idempotencyKey: validation.idempotencyKey,
        notes: validation.reasons[0] || "Blocked by validation.",
      });
      continue;
    }

    const claim = await claimDurableRwaDispatchMarker(
      {
        workspaceId: input.workspaceId,
        row,
        payloadSha256: validation.computedPayloadSha256,
        mode: effectiveDryRun ? "dry_run" : "dispatch",
      },
      store,
    );
    if (!claim.ok) {
      if (claim.code === "DUPLICATE_BLOCKED" || claim.code === "PUBLISHED_HISTORY_PROTECTED") duplicatesBlocked += 1;
      else held += 1;
      results.push({
        postCode: row.post_code,
        rowNumber: row.rowNumber ?? null,
        code: claim.code,
        state: claim.code === "MEDIA_CHANGED" ? "MEDIA_CHANGED" : "DUPLICATE_BLOCKED",
        mediaBinaryVerified,
        idempotencyKey: validation.idempotencyKey,
        notes: claim.error,
      });
      continue;
    }

    eligibleForAuthorizedDispatch += 1;
    results.push({
      postCode: row.post_code,
      rowNumber: row.rowNumber ?? null,
      code: effectiveDryRun ? "DRY_RUN_PASSED" : "DISPATCH_CLAIMED",
      state: claim.marker.state,
      mediaBinaryVerified,
      idempotencyKey: validation.idempotencyKey,
      notes: effectiveDryRun
        ? "Passed dry-run validation & durable checkpoint (live publish OFF)."
        : "Dispatch lock claimed; await provider POST + mandatory GET readback.",
    });
  }

  return {
    ok: true,
    dryRun: effectiveDryRun,
    autoLivePublishEnv,
    processed: input.rows.length,
    eligibleForAuthorizedDispatch,
    blocked,
    held,
    duplicatesBlocked,
    results,
  };
}

/**
 * Reconciles an uncertain provider dispatch via GET readback without EVER blindly reposting,
 * updates durable marker, and enqueues exact-row Sheet writeback (cols R:V ONLY).
 */
export function buildReconciliationDecision(input: {
  contentCode: string;
  providerReadbackFound: boolean;
  providerPostId?: string | null;
  permalink?: string | null;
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

export async function recordProviderReadbackAndEnqueueWriteback(
  input: {
    workspaceId: string;
    contentCode: string;
    canonicalPageId: string;
    sheetId?: string;
    providerPostId: string | null;
    permalink?: string | null;
    visualOrderConfirmed?: boolean;
    notes?: string;
    accessToken?: string;
    fetchFn?: FetchLike;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<{
  ok: true;
  decision: ReturnType<typeof buildReconciliationDecision>;
  writebackPatch: ReturnType<typeof buildSheetWritebackOnlyPatch>;
  writebackTaskId: string | null;
  sheetUpdatedLive: boolean;
}> {
  const codeUpper = input.contentCode.trim().toUpperCase();
  const nowIso = new Date().toISOString();
  const decision = buildReconciliationDecision({
    contentCode: codeUpper,
    providerReadbackFound: Boolean(input.providerPostId),
    providerPostId: input.providerPostId,
    permalink: input.permalink,
    visualOrderConfirmed: input.visualOrderConfirmed,
  });

  const idempotencyKey = buildRwaIdempotencyKey({
    workspaceId: input.workspaceId,
    provider: "facebook_pages",
    canonicalPageId: input.canonicalPageId,
    contentCode: codeUpper,
  });
  const docId = `rwa_mk_${idempotencyKey.slice(0, 24)}`;
  const prev = await store.get<RwaDispatchMarker>(input.workspaceId, "idempotencyRecords", docId);
  const sheetId = input.sheetId || ROAR_P11_MASTER_SHEET_ID;
  let sheetUpdatedLive = false;
  let writebackTaskId: string | null = null;

  const writebackPatch = buildSheetWritebackOnlyPatch({
    contentCode: codeUpper,
    publishStatus: decision.nextState,
    providerPostId: input.providerPostId,
    permalink: input.permalink ?? null,
    lastVerifiedAt: input.providerPostId ? nowIso : null,
    notes: input.notes ?? decision.reason,
  });

  if (input.providerPostId && input.accessToken) {
    const up = await upsertSheetRowByContentCode({
      sheetId,
      sheetRange: "Hàng đợi xuất bản!A:V",
      contentCode: codeUpper,
      writebackOnly: true,
      writebackFields: {
        contentCode: codeUpper,
        status: decision.nextState,
        externalPostId: input.providerPostId,
        permalink: input.permalink ?? "",
        verifiedAt: nowIso,
        syncNote: input.notes ?? decision.reason,
      },
      accessToken: input.accessToken,
      fetchFn: input.fetchFn,
    });
    sheetUpdatedLive = up.ok;
  }

  if (input.providerPostId && !sheetUpdatedLive) {
    const task = await enqueueSheetWritebackOnly(
      {
        workspaceId: input.workspaceId,
        jobId: docId,
        contentCode: codeUpper,
        sheetId,
        sheetRange: "Hàng đợi xuất bản!A:V",
        externalPostId: input.providerPostId,
        permalink: input.permalink ?? "",
        actualPublishedAt: nowIso,
        lastError: input.accessToken ? "Live Sheet writeback failed — queued for writeback-only retry." : "CONFIGURATION_REQUIRED: Google OAuth token missing.",
      },
      store,
    );
    writebackTaskId = task.id;
  }

  await store.put<RwaDispatchMarker>(input.workspaceId, "idempotencyRecords", {
    id: docId,
    workspaceId: input.workspaceId,
    version: (prev?.version ?? 0) + 1,
    createdAt: prev?.createdAt ?? nowIso,
    updatedAt: nowIso,
    idempotencyKey,
    contentCode: codeUpper,
    canonicalPageId: input.canonicalPageId,
    rowNumber: prev?.rowNumber ?? null,
    state: decision.nextState,
    payloadSha256: prev?.payloadSha256 ?? "",
    providerPostId: input.providerPostId ?? prev?.providerPostId ?? null,
    permalink: input.permalink ?? prev?.permalink ?? null,
    lastVerifiedAt: input.providerPostId ? nowIso : prev?.lastVerifiedAt ?? null,
    visualOrderVerified: Boolean(input.visualOrderConfirmed),
    sheetWritebackStatus: sheetUpdatedLive ? "SYNCED" : "PENDING",
    notes: input.notes ?? decision.reason,
  });

  return { ok: true, decision, writebackPatch, writebackTaskId, sheetUpdatedLive };
}

/**
 * Builds an isolated exact-row Sheet writeback-only patch (Columns R–V of REAL P11 Sheet):
 *   R: publish_status | S: provider_post_id | T: permalink | U: last_verified_at | V: notes
 * Never calls provider publish APIs.
 */
export function buildSheetWritebackOnlyPatch(input: {
  contentCode: string;
  publishStatus: PublishLifecycleState;
  providerPostId?: string | null;
  permalink?: string | null;
  lastVerifiedAt?: string | null;
  notes?: string | null;
}): {
  contentCode: string;
  writebackOnly: true;
  triggersProviderPublish: false;
  rangeHint: "R:V";
  columns: {
    publish_status: string;
    provider_post_id: string;
    permalink: string;
    last_verified_at: string;
    notes: string;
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
      permalink: input.permalink ?? "",
      last_verified_at: input.lastVerifiedAt ?? "",
      notes: input.notes ?? "",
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

// ═══════════════════════════════════════════════════════════════════════════════
// SOCIVI V2.14.2 — CUSTOMER ZERO MULTI-CHANNEL PUBLISHING EXTENSIONS
// ═══════════════════════════════════════════════════════════════════════════════

// ─── A. Reconciled History Protection (Never rely on constants alone) ────────
export async function reconcileManualPublishedHistory(
  input: {
    workspaceId: string;
    receipts: ReadonlyArray<{
      channelKey: string;
      canonicalPageId: string;
      contentCode: string;
      providerPostId: string;
      permalink?: string | null;
      answerCommentId?: string | null;
      publishedAtIso?: string;
    }>;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<{ ok: true; reconciledCount: number; docIds: string[] }> {
  const docIds: string[] = [];
  const nowIso = new Date().toISOString();
  for (const r of input.receipts) {
    const codeUpper = r.contentCode.trim().toUpperCase();
    if (!codeUpper || !r.canonicalPageId || !r.providerPostId) continue;
    const idempotencyKey = buildRwaIdempotencyKey({
      workspaceId: input.workspaceId,
      provider: "facebook_pages",
      canonicalPageId: r.canonicalPageId,
      contentCode: codeUpper,
    });
    const docId = `rwa_mk_${idempotencyKey.slice(0, 24)}`;
    const prev = await store.get<RwaDispatchMarker>(input.workspaceId, "idempotencyRecords", docId);
    await store.put<RwaDispatchMarker>(input.workspaceId, "idempotencyRecords", {
      id: docId,
      workspaceId: input.workspaceId,
      version: (prev?.version ?? 0) + 1,
      createdAt: prev?.createdAt ?? nowIso,
      updatedAt: nowIso,
      idempotencyKey,
      contentCode: codeUpper,
      canonicalPageId: r.canonicalPageId,
      rowNumber: prev?.rowNumber ?? null,
      state: "PUBLISHED_VERIFIED",
      payloadSha256: prev?.payloadSha256 ?? "",
      providerPostId: r.providerPostId,
      permalink: r.permalink ?? prev?.permalink ?? null,
      lastVerifiedAt: r.publishedAtIso ?? nowIso,
      visualOrderVerified: true,
      sheetWritebackStatus: "SYNCED",
      notes: `Reconciled manual-published history (${r.channelKey}, postId=${r.providerPostId}${r.answerCommentId ? `, commentId=${r.answerCommentId}` : ""}).`,
    });
    docIds.push(docId);
  }
  return { ok: true, reconciledCount: docIds.length, docIds };
}

export function evaluateMixPlan9To1(input: {
  items: ReadonlyArray<{ contentCode: string; contentFormat: ContentPackageFormat; isLegacyPreExisting?: boolean }>;
  targetSingleCountPerBatch?: number;
  batchSize?: number;
}): {
  newItemsCount: number;
  singleCount: number;
  threeImageCount: number;
  legacyPreservedCount: number;
  expectedSingleRatio: number;
  actualSingleRatio: number;
  aligned: boolean;
} {
  const batchSize = Math.max(1, input.batchSize ?? 10);
  const targetSingle = Math.max(0, Math.min(batchSize, input.targetSingleCountPerBatch ?? 9));
  const newItems = input.items.filter((i) => !i.isLegacyPreExisting);
  const legacyPreservedCount = input.items.length - newItems.length;
  const singleCount = newItems.filter((i) => i.contentFormat === "SINGLE_IMAGE").length;
  const threeImageCount = newItems.filter((i) => i.contentFormat === "THREE_IMAGE_CAROUSEL").length;
  const expectedSingleRatio = targetSingle / batchSize;
  const actualSingleRatio = newItems.length > 0 ? singleCount / newItems.length : 1;
  return {
    newItemsCount: newItems.length,
    singleCount,
    threeImageCount,
    legacyPreservedCount,
    expectedSingleRatio,
    actualSingleRatio,
    aligned: newItems.length < batchSize ? true : Math.abs(actualSingleRatio - expectedSingleRatio) <= 0.1,
  };
}

// ─── B. Content Package Contract & Public Safe View (Zero Answer Leak) ───────
export interface ContentPackageSlot {
  orderIndex: 1 | 2 | 3;
  fileRef: string;
  driveFileId: string | null;
  dimensions: string;
  aspectSpec: "4:5" | "1:1";
  mimeType: string | null;
  binarySha256: string | null;
  qcStatus: NormalizedQcStatus;
}

export interface ContentPackageContract {
  workspaceId: string;
  brandId: string;
  channelId: string;
  contentCode: string;
  contentFormat: ContentPackageFormat;
  caption: string;
  mediaSlots: ContentPackageSlot[];
  mediaVersion: number;
  payloadChecksum: string;
  approvalStatus: string;
  qcStatus: NormalizedQcStatus;
  scheduledAt: string;
  timezone: string;
  providerReceipts: Array<{ providerPostId: string; permalink: string | null; verifiedAt: string }>;
  answerCommentPolicy: "NONE" | "PRIVATE_AFTER_PUBLISH" | "MANUAL_ONLY";
}

export function toPublicContentPackageView<
  T extends ContentPackageContract & { privateAnswerText?: string; answerText?: string; altText?: string },
>(pkg: T): Omit<T, "privateAnswerText" | "answerText"> {
  const { privateAnswerText: _p, answerText: _a, ...safe } = pkg;
  return safe;
}

// ─── C. 35-Channel Operations Registry (16 Verified + 19 HOLD_MISSING_DESTINATION) ─
export interface ChannelOperationsEntry {
  channelKey: string;
  canonicalPageId: string | null;
  canonicalUrl: string | null;
  group: "roar_world" | "tim_tech" | "vietnam_media" | "pending_destination";
  brandName: string;
  platform: "facebook_pages" | "instagram_business" | "tiktok" | "youtube" | "linkedin" | "zalo_oa";
  masterSheetId: string | null;
  driveFolderId: string | null;
  supportedFormats: ContentPackageFormat[];
  cadencePerDay: string;
  timezone: string;
  masterDestinationStatus: "VERIFIED_IN_MASTER" | "HOLD_MISSING_DESTINATION";
  sociviOAuthVerified: false;
  capabilityStatus: "UNSUPPORTED" | "SUPPORTED" | "CONFIGURATION_REQUIRED" | "CONFIGURED" | "VERIFIED_LIVE";
  enabledByDefault: false;
  autoLivePublish: false;
  isCustomerZeroPilot: boolean;
  holdReason: string | null;
}

export const UNMAPPED_CHANNEL_PLACEHOLDERS: readonly ChannelOperationsEntry[] = Array.from({ length: 19 }, (_, i) => {
  const num = String(i + 1).padStart(2, "0");
  return {
    channelKey: `PENDING_${num}`,
    canonicalPageId: null,
    canonicalUrl: null,
    group: "pending_destination" as const,
    brandName: "Unmapped Master Slot",
    platform: "facebook_pages" as const,
    masterSheetId: null,
    driveFolderId: null,
    supportedFormats: ["SINGLE_IMAGE"] as ContentPackageFormat[],
    cadencePerDay: "0",
    timezone: "Asia/Ho_Chi_Minh",
    masterDestinationStatus: "HOLD_MISSING_DESTINATION" as const,
    sociviOAuthVerified: false as const,
    capabilityStatus: "CONFIGURATION_REQUIRED" as const,
    enabledByDefault: false as const,
    autoLivePublish: false as const,
    isCustomerZeroPilot: false,
    holdReason: "HOLD_MISSING_DESTINATION — awaiting canonical Page URL/ID in Master sheet.",
  };
});

export const CHANNEL_OPERATIONS_REGISTRY: readonly ChannelOperationsEntry[] = [
  ...CANONICAL_CHANNEL_REGISTRY.map((c): ChannelOperationsEntry => ({
    channelKey: c.channelKey,
    canonicalPageId: c.canonicalPageId,
    canonicalUrl: c.channelKey === "P11" ? "https://www.facebook.com/roarcoffeeworldmenu/" : null,
    group: c.group,
    brandName: c.displayName,
    platform: "facebook_pages",
    masterSheetId: c.channelKey === "P11" ? ROAR_P11_MASTER_SHEET_ID : null,
    driveFolderId: c.channelKey === "P11" ? ROAR_P11_DRIVE_FOLDER_ID : null,
    supportedFormats: ["SINGLE_IMAGE", "THREE_IMAGE_CAROUSEL"],
    cadencePerDay: c.channelKey === "VN01" || c.channelKey === "VN02" ? "4-5" : "2-3",
    timezone: "Asia/Ho_Chi_Minh",
    masterDestinationStatus: "VERIFIED_IN_MASTER",
    // Master verification does NOT prove SOCIVI OAuth publishing permissions!
    sociviOAuthVerified: false,
    capabilityStatus: "CONFIGURATION_REQUIRED",
    enabledByDefault: false,
    autoLivePublish: false,
    isCustomerZeroPilot: c.isCustomerZeroPilot,
    holdReason: "SOCIVI Meta OAuth publishing permission not yet verified live.",
  })),
  ...UNMAPPED_CHANNEL_PLACEHOLDERS,
];

export interface PlatformPriorityEntry {
  phase: 1 | 2 | 3 | 4;
  platformId: string;
  displayName: string;
  supportedFormats: string[];
  status: "UNSUPPORTED" | "SUPPORTED" | "CONFIGURATION_REQUIRED" | "CONFIGURED" | "VERIFIED_LIVE";
  notes: string;
}

export const PLATFORM_PRIORITY_MATRIX: readonly PlatformPriorityEntry[] = [
  {
    phase: 1,
    platformId: "facebook_pages",
    displayName: "Facebook Pages (Official Graph API)",
    supportedFormats: ["SINGLE_IMAGE", "THREE_IMAGE_CAROUSEL"],
    status: "CONFIGURATION_REQUIRED",
    notes: "Primary Customer Zero target. Requires live Meta OAuth & per-Page permission verification.",
  },
  {
    phase: 2,
    platformId: "instagram_business",
    displayName: "Instagram Business (Official API)",
    supportedFormats: ["SINGLE_IMAGE", "THREE_IMAGE_CAROUSEL"],
    status: "CONFIGURATION_REQUIRED",
    notes: "Requires Professional account linked to verified Facebook Page and App Review.",
  },
  {
    phase: 3,
    platformId: "tiktok",
    displayName: "TikTok (Content Posting API)",
    supportedFormats: ["VIDEO"],
    status: "SUPPORTED",
    notes: "Distinguish video vs photo capabilities; official API review pending.",
  },
  {
    phase: 3,
    platformId: "youtube",
    displayName: "YouTube (Data API v3)",
    supportedFormats: ["VIDEO", "SHORTS"],
    status: "SUPPORTED",
    notes: "Separate Shorts vs standard video capability; Google OAuth scope pending.",
  },
  {
    phase: 4,
    platformId: "linkedin",
    displayName: "LinkedIn (Official Share API)",
    supportedFormats: ["SINGLE_IMAGE"],
    status: "CONFIGURATION_REQUIRED",
    notes: "Pending LinkedIn developer app credentials.",
  },
  {
    phase: 4,
    platformId: "zalo_oa",
    displayName: "Zalo OA (Official API)",
    supportedFormats: ["SINGLE_IMAGE"],
    status: "CONFIGURATION_REQUIRED",
    notes: "Pending Zalo OA webhook and access token verification.",
  },
] as const;

// ─── D. Header-Validated Sheet Schema Adapter ────────────────────────────────
export interface SheetHeaderMappingResult {
  ok: boolean;
  missingHeaders: string[];
  columnIndexByField: Record<string, number>;
}

export function validateAndMapSheetHeaders(
  headerRow: ReadonlyArray<unknown>,
  requiredFieldAliases: Record<string, readonly string[]>,
): SheetHeaderMappingResult {
  const norm = (v: unknown) =>
    String(v ?? "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");

  const normalizedHeaders = headerRow.map(norm);
  const columnIndexByField: Record<string, number> = {};
  const missingHeaders: string[] = [];

  for (const [field, aliases] of Object.entries(requiredFieldAliases)) {
    const aliasSet = new Set(aliases.map(norm));
    const idx = normalizedHeaders.findIndex((h) => aliasSet.has(h));
    if (idx === -1) missingHeaders.push(field);
    else columnIndexByField[field] = idx;
  }

  return { ok: missingHeaders.length === 0, missingHeaders, columnIndexByField };
}

export const P11_REQUIRED_SHEET_HEADER_ALIASES: Record<string, readonly string[]> = {
  post_code: ["post_code", "ma_bai", "content_code"],
  canonical_page_id: ["canonical_page_id", "page_id"],
  format: ["format", "dinh_dang"],
  scheduled_at_iso: ["scheduled_at_iso", "gio_iso", "scheduled_at"],
  caption_vi_en: ["caption_vi_en", "caption"],
  approval_status: ["approval_status", "duyet", "approval"],
  qc_status: ["qc_status", "qc"],
  publish_status: ["publish_status", "trang_thai", "status"],
};

// ─── E. Integrated Publishing Pipeline Step (Mockable Provider Adapter) ─────
export interface PublishingProviderAdapter {
  uploadMedia(input: { fileId: string; slot: 1 | 2 | 3; sha256: string }): Promise<{ mediaId: string }>;
  publishPost(input: {
    canonicalPageId: string;
    caption: string;
    mediaIds: string[];
    contentFormat: ContentPackageFormat;
  }): Promise<{ providerPostId: string }>;
  readbackPost(input: { providerPostId: string }): Promise<{
    found: boolean;
    providerPostId?: string;
    canonicalPageId?: string;
    caption?: string;
    attachmentCount?: number;
    permalink?: string | null;
    visualOrderProvable?: boolean;
  }>;
}

export async function executePublishingPipelineStep(
  input: {
    workspaceId: string;
    row: RwaQueueRow;
    expectedCanonicalPageId: string;
    providerAdapter?: PublishingProviderAdapter;
    driveAccessToken?: string | null;
    fetchFn?: FetchLike;
    dryRun?: boolean;
    livePublishAuthorized?: boolean;
    leaseOwner?: string;
    alreadyPublishedCodes?: ReadonlySet<string>;
    sheetWritebackFn?: (patch: ReturnType<typeof buildSheetWritebackOnlyPatch>) => Promise<{ ok: boolean; error?: string }>;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<{
  ok: boolean;
  state: PublishLifecycleState;
  code: string;
  providerPostId: string | null;
  permalink: string | null;
  writebackStatus: "NOT_APPLICABLE" | "SYNCED" | "WRITEBACK_PENDING";
  reason: string;
}> {
  const autoLiveEnv = process.env.SOCIVI_AUTO_LIVE_PUBLISH === "true";
  const effectiveDryRun = input.dryRun !== false || !autoLiveEnv || input.livePublishAuthorized !== true;

  if (!effectiveDryRun) {
    store.assertDurableForLive(`publish:${input.row.post_code}`);
  }

  let binarySha256List: string[] | undefined;
  if (input.driveAccessToken && input.row.drive_folder_id && input.row.drive_file_id_01) {
    const pack = await verifyRwaDriveMediaPack({
      row: input.row,
      accessToken: input.driveAccessToken,
      fetchFn: input.fetchFn,
    });
    if (!pack.ok) {
      return {
        ok: false,
        state: "HOLD",
        code: pack.code,
        providerPostId: null,
        permalink: null,
        writebackStatus: "NOT_APPLICABLE",
        reason: pack.error,
      };
    }
    binarySha256List = pack.binarySha256List;
  }

  const validation = validateRwaQueueRow({
    workspaceId: input.workspaceId,
    row: input.row,
    expectedCanonicalPageId: input.expectedCanonicalPageId,
    alreadyPublishedCodes: input.alreadyPublishedCodes,
    binarySha256List,
  });
  if (!validation.allowedForDispatch) {
    return {
      ok: false,
      state: validation.nextState,
      code: validation.code,
      providerPostId: null,
      permalink: null,
      writebackStatus: "NOT_APPLICABLE",
      reason: validation.reasons[0] || "Blocked by validation.",
    };
  }

  const claim = await claimDurableRwaDispatchMarker(
    {
      workspaceId: input.workspaceId,
      row: input.row,
      payloadSha256: validation.computedPayloadSha256,
      mode: effectiveDryRun ? "dry_run" : "dispatch",
      leaseOwner: input.leaseOwner,
    },
    store,
  );
  if (!claim.ok) {
    return {
      ok: false,
      state: claim.marker?.state ?? "DUPLICATE_BLOCKED",
      code: claim.code,
      providerPostId: claim.marker?.providerPostId ?? null,
      permalink: claim.marker?.permalink ?? null,
      writebackStatus: "NOT_APPLICABLE",
      reason: claim.error,
    };
  }

  if (effectiveDryRun || !input.providerAdapter) {
    return {
      ok: true,
      state: "DRY_RUN_PASSED",
      code: "DRY_RUN_PASSED",
      providerPostId: null,
      permalink: null,
      writebackStatus: "NOT_APPLICABLE",
      reason: "Dry-run checkpoint saved without consuming live dispatch authorization or calling provider POST.",
    };
  }

  const format = detectContentPackageFormat(input.row);
  const slots: Array<{ slot: 1 | 2 | 3; fileId: string }> =
    format === "SINGLE_IMAGE"
      ? [{ slot: 1, fileId: input.row.drive_file_id_01 || input.row.media_url_01 }]
      : [
          { slot: 1, fileId: input.row.drive_file_id_01 || input.row.media_url_01 },
          { slot: 2, fileId: input.row.drive_file_id_02 || input.row.media_url_02 },
          { slot: 3, fileId: input.row.drive_file_id_03 || input.row.media_url_03 },
        ];

  const uploadedMediaIds: string[] = [];
  for (let i = 0; i < slots.length; i += 1) {
    const up = await input.providerAdapter.uploadMedia({
      fileId: slots[i].fileId,
      slot: slots[i].slot,
      sha256: binarySha256List?.[i] || validation.computedPayloadSha256,
    });
    uploadedMediaIds.push(up.mediaId);
  }

  // Provider POST: any timeout/network error MUST transition to PROVIDER_UNCERTAIN (never blind repost!)
  let providerPostId: string;
  try {
    const postRes = await input.providerAdapter.publishPost({
      canonicalPageId: input.row.canonical_page_id,
      caption: input.row.caption_vi_en,
      mediaIds: uploadedMediaIds,
      contentFormat: format,
    });
    providerPostId = String(postRes.providerPostId || "").trim();
    if (!providerPostId) throw new Error("Provider returned empty post ID.");
  } catch (err) {
    await store.put<RwaDispatchMarker>(input.workspaceId, "idempotencyRecords", {
      ...claim.marker,
      state: "PROVIDER_UNCERTAIN",
      leaseOwner: null,
      leaseExpiresAt: null,
      notes: `Post outcome uncertain (${err instanceof Error ? err.message : "network error"}) — reconcile via GET readback; NEVER repost blindly.`,
      updatedAt: new Date().toISOString(),
    });
    return {
      ok: false,
      state: "PROVIDER_UNCERTAIN",
      code: "TIMEOUT_AFTER_POST",
      providerPostId: null,
      permalink: null,
      writebackStatus: "NOT_APPLICABLE",
      reason: "Timeout or error during provider POST; moved to PROVIDER_UNCERTAIN.",
    };
  }

  // Mandatory GET readback verification
  const rb = await input.providerAdapter.readbackPost({ providerPostId }).catch(() => ({
    found: false as const,
    providerPostId: undefined,
    canonicalPageId: undefined,
    attachmentCount: undefined,
    permalink: null,
    visualOrderProvable: false,
  }));
  const rbPageMatches = !rb.canonicalPageId || rb.canonicalPageId === input.expectedCanonicalPageId;
  const rbCountMatches = rb.attachmentCount === undefined || rb.attachmentCount === uploadedMediaIds.length;
  if (!rb.found || !rbPageMatches || !rbCountMatches) {
    await store.put<RwaDispatchMarker>(input.workspaceId, "idempotencyRecords", {
      ...claim.marker,
      state: "PROVIDER_UNCERTAIN",
      providerPostId,
      permalink: rb.permalink ?? null,
      leaseOwner: null,
      leaseExpiresAt: null,
      notes: "Mandatory GET readback failed or mismatched canonical Page/media count — manual check required.",
      updatedAt: new Date().toISOString(),
    });
    return {
      ok: false,
      state: "PROVIDER_UNCERTAIN",
      code: "READBACK_VERIFICATION_FAILED",
      providerPostId,
      permalink: rb.permalink ?? null,
      writebackStatus: "NOT_APPLICABLE",
      reason: "Provider GET readback failed or mismatched expected Page/media count.",
    };
  }

  // Payload order is NOT proof of visual display order — default to NEEDS_VISUAL_REVIEW
  const finalState: PublishLifecycleState = "NEEDS_VISUAL_REVIEW";
  const nowIso = new Date().toISOString();
  const patch = buildSheetWritebackOnlyPatch({
    contentCode: input.row.post_code,
    publishStatus: finalState,
    providerPostId,
    permalink: rb.permalink ?? null,
    lastVerifiedAt: nowIso,
    notes: "Provider GET readback verified; awaiting authenticated visual review.",
  });

  let writebackStatus: "SYNCED" | "WRITEBACK_PENDING" = "WRITEBACK_PENDING";
  if (input.sheetWritebackFn) {
    const wb = await input.sheetWritebackFn(patch).catch((e) => ({ ok: false, error: e instanceof Error ? e.message : "writeback error" }));
    if (wb.ok) writebackStatus = "SYNCED";
  }
  if (writebackStatus === "WRITEBACK_PENDING") {
    await enqueueSheetWritebackOnly(
      {
        workspaceId: input.workspaceId,
        jobId: claim.marker.id,
        contentCode: input.row.post_code,
        sheetId: ROAR_P11_MASTER_SHEET_ID,
        sheetRange: "Hàng đợi xuất bản!A:V",
        externalPostId: providerPostId,
        permalink: rb.permalink ?? "",
        actualPublishedAt: nowIso,
        lastError: "Sheet writeback pending independent retry (never reposts).",
      },
      store,
    );
  }

  await store.put<RwaDispatchMarker>(input.workspaceId, "idempotencyRecords", {
    ...claim.marker,
    state: finalState,
    providerPostId,
    permalink: rb.permalink ?? null,
    lastVerifiedAt: nowIso,
    leaseOwner: null,
    leaseExpiresAt: null,
    visualOrderVerified: false,
    sheetWritebackStatus: writebackStatus === "SYNCED" ? "SYNCED" : "PENDING",
    notes: patch.columns.notes,
    updatedAt: nowIso,
  });

  return {
    ok: true,
    state: finalState,
    code: "AWAITING_VISUAL_REVIEW",
    providerPostId,
    permalink: rb.permalink ?? null,
    writebackStatus,
    reason: "Provider POST + GET readback verified; awaiting authenticated visual review before PUBLISHED_VERIFIED.",
  };
}

/**
 * Server-authoritative visual review confirmation.
 * Rejects forged client-supplied post IDs — only transitions an EXISTING provider-verified receipt.
 */
export async function confirmVisualReviewByAuthenticatedReviewer(
  input: {
    workspaceId: string;
    canonicalPageId: string;
    contentCode: string;
    providerPostId: string;
    reviewerEmail: string;
    reviewerRole: string;
    visualPassed: boolean;
    evidenceRef: string;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<
  | { ok: true; state: PublishLifecycleState; marker: RwaDispatchMarker }
  | { ok: false; code: "RECEIPT_NOT_FOUND" | "PROVIDER_POST_ID_MISMATCH" | "MISSING_EVIDENCE"; error: string }
> {
  const codeUpper = input.contentCode.trim().toUpperCase();
  if (!input.evidenceRef.trim()) {
    return { ok: false, code: "MISSING_EVIDENCE", error: "Visual review requires a screenshot/evidence reference." };
  }
  const idempotencyKey = buildRwaIdempotencyKey({
    workspaceId: input.workspaceId,
    provider: "facebook_pages",
    canonicalPageId: input.canonicalPageId,
    contentCode: codeUpper,
  });
  const docId = `rwa_mk_${idempotencyKey.slice(0, 24)}`;
  const existing = await store.get<RwaDispatchMarker>(input.workspaceId, "idempotencyRecords", docId);
  if (!existing || !existing.providerPostId) {
    return {
      ok: false,
      code: "RECEIPT_NOT_FOUND",
      error: "No provider-verified receipt found for this content code. Client-supplied post IDs cannot create verified receipts.",
    };
  }
  if (existing.providerPostId !== input.providerPostId.trim()) {
    return {
      ok: false,
      code: "PROVIDER_POST_ID_MISMATCH",
      error: `Expected verified providerPostId ${existing.providerPostId}, got ${input.providerPostId}.`,
    };
  }

  const nowIso = new Date().toISOString();
  const nextState: PublishLifecycleState = input.visualPassed ? "PUBLISHED_VERIFIED" : "HOLD";
  const updated = await store.put<RwaDispatchMarker>(input.workspaceId, "idempotencyRecords", {
    ...existing,
    state: nextState,
    visualOrderVerified: input.visualPassed,
    visualReviewedBy: input.reviewerEmail,
    visualReviewedAt: nowIso,
    notes: `Visual review ${input.visualPassed ? "PASSED" : "FAILED"} by ${input.reviewerEmail} (${input.reviewerRole}), evidence=${input.evidenceRef.trim()}.`,
    updatedAt: nowIso,
  });
  return { ok: true, state: nextState, marker: updated };
}

// ─── F. VN01/VN02 Interactive Content & Private Answer Comment Job ───────────
export interface AnswerCommentJobRecord extends V29StoredRecord {
  recordKind: "v2142_answer_comment_job";
  questionContentCode: string;
  canonicalPageId: string;
  parentPostId: string;
  answerTextPrivate: string;
  answerVersion: string;
  answerApproved: boolean;
  answerApprovedBy: string | null;
  scheduledAtIso: string;
  idempotencyKey: string;
  status: "PENDING" | "COMMENTED_VERIFIED" | "MANUAL_COMMENT_TASK" | "DUPLICATE_BLOCKED" | "HELD_UNAPPROVED";
  providerCommentId: string | null;
  commentPermalink: string | null;
  notes: string;
}

export function buildAnswerCommentIdempotencyKey(input: {
  workspaceId: string;
  platform: string;
  canonicalPageId: string;
  parentPostId: string;
  answerVersion: string;
}): string {
  return crypto
    .createHash("sha256")
    .update(
      [
        input.workspaceId.trim().toLowerCase(),
        input.platform.trim().toLowerCase(),
        input.canonicalPageId.trim(),
        input.parentPostId.trim(),
        input.answerVersion.trim().toLowerCase(),
      ].join("::"),
    )
    .digest("hex");
}

export async function createPrivateAnswerCommentJob(
  input: {
    workspaceId: string;
    questionContentCode: string;
    canonicalPageId: string;
    parentPostId: string;
    answerText: string;
    answerVersion?: string;
    answerApproved?: boolean;
    answerApprovedBy?: string | null;
    scheduledAtIso: string;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<AnswerCommentJobRecord> {
  const answerVersion = input.answerVersion || "v1";
  const idempotencyKey = buildAnswerCommentIdempotencyKey({
    workspaceId: input.workspaceId,
    platform: "facebook_pages",
    canonicalPageId: input.canonicalPageId,
    parentPostId: input.parentPostId,
    answerVersion,
  });
  const docId = `ans_${idempotencyKey.slice(0, 20)}`;
  return store.put<AnswerCommentJobRecord>(input.workspaceId, "syncSnapshots", {
    id: docId,
    workspaceId: input.workspaceId,
    recordKind: "v2142_answer_comment_job",
    questionContentCode: input.questionContentCode.trim().toUpperCase(),
    canonicalPageId: input.canonicalPageId.trim(),
    parentPostId: input.parentPostId.trim(),
    answerTextPrivate: input.answerText.trim(),
    answerVersion,
    answerApproved: input.answerApproved === true,
    answerApprovedBy: input.answerApprovedBy ?? null,
    scheduledAtIso: input.scheduledAtIso,
    idempotencyKey,
    status: input.answerApproved ? "PENDING" : "HELD_UNAPPROVED",
    providerCommentId: null,
    commentPermalink: null,
    notes: "Answer stored privately on server — never exposed in captions, images, alt text, or public previews.",
  });
}

export async function executeAnswerCommentJob(
  input: {
    workspaceId: string;
    jobId: string;
    hasOfficialCommentPermission: boolean;
    commentAdapter?: {
      listComments(parentPostId: string): Promise<Array<{ id: string; message: string }>>;
      postComment(parentPostId: string, message: string): Promise<{ commentId: string; permalink?: string | null }>;
    };
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<{
  ok: boolean;
  status: AnswerCommentJobRecord["status"];
  providerCommentId: string | null;
  reason: string;
}> {
  const job = await store.get<AnswerCommentJobRecord>(input.workspaceId, "syncSnapshots", input.jobId);
  if (!job || job.recordKind !== "v2142_answer_comment_job") {
    return { ok: false, status: "HELD_UNAPPROVED", providerCommentId: null, reason: "Answer comment job not found." };
  }

  // Hard protection for C208 existing answer comment
  if (job.questionContentCode === "C208" || job.parentPostId === "1804978471627741") {
    await store.put<AnswerCommentJobRecord>(input.workspaceId, "syncSnapshots", {
      ...job,
      status: "DUPLICATE_BLOCKED",
      providerCommentId: "2193393741259666",
      notes: "C208 already has published answer comment 2193393741259666 — blocked permanently.",
    });
    return {
      ok: false,
      status: "DUPLICATE_BLOCKED",
      providerCommentId: "2193393741259666",
      reason: "C208 already has published answer comment 2193393741259666 — never comment again.",
    };
  }
  if (job.status === "COMMENTED_VERIFIED" || job.providerCommentId) {
    return {
      ok: false,
      status: "DUPLICATE_BLOCKED",
      providerCommentId: job.providerCommentId,
      reason: "Answer comment already verified for this parent post & answerVersion.",
    };
  }
  if (!job.answerApproved) {
    return {
      ok: false,
      status: "HELD_UNAPPROVED",
      providerCommentId: null,
      reason: "Answer text must be explicitly approved before commenting.",
    };
  }
  if (!input.hasOfficialCommentPermission || !input.commentAdapter) {
    await store.put<AnswerCommentJobRecord>(input.workspaceId, "syncSnapshots", {
      ...job,
      status: "MANUAL_COMMENT_TASK",
      notes: "Official comment API/permission unavailable — created explicit manual comment task.",
    });
    return {
      ok: false,
      status: "MANUAL_COMMENT_TASK",
      providerCommentId: null,
      reason: "Official comment API/permission unavailable — manual task created instead of bypassing platform rules.",
    };
  }

  const existing = await input.commentAdapter.listComments(job.parentPostId);
  const alreadyCommented = existing.some((c) => c.message.trim() === job.answerTextPrivate.trim());
  if (alreadyCommented) {
    await store.put<AnswerCommentJobRecord>(input.workspaceId, "syncSnapshots", {
      ...job,
      status: "DUPLICATE_BLOCKED",
      notes: "Matching answer comment already exists on provider post.",
    });
    return {
      ok: false,
      status: "DUPLICATE_BLOCKED",
      providerCommentId: existing[0]?.id ?? null,
      reason: "Matching answer comment already exists on provider post.",
    };
  }

  const posted = await input.commentAdapter.postComment(job.parentPostId, job.answerTextPrivate);
  await store.put<AnswerCommentJobRecord>(input.workspaceId, "syncSnapshots", {
    ...job,
    status: "COMMENTED_VERIFIED",
    providerCommentId: posted.commentId,
    commentPermalink: posted.permalink ?? null,
    notes: "Official answer comment posted & verified.",
  });
  return {
    ok: true,
    status: "COMMENTED_VERIFIED",
    providerCommentId: posted.commentId,
    reason: "Answer comment posted and receipt persisted.",
  };
}

// ─── G. Operations Digest (ICT 08:30 / 13:30 / 21:00 — Real Counts Only) ────
export const OPERATIONS_DIGEST_TIMES_ICT = ["08:30", "13:30", "21:00"] as const;

export async function computeOperationsDigest(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const markers = await store.list<RwaDispatchMarker>(workspaceId, "idempotencyRecords", {
    limit: 1000,
    filter: (d) => String(d.id).startsWith("rwa_mk_"),
  });
  const writebacks = await store.list<V29StoredRecord & { status?: string }>(workspaceId, "syncSnapshots", {
    limit: 1000,
    filter: (d) => String(d.id).startsWith("wb_") && d.status === "pending",
  });
  const answerJobs = await store.list<AnswerCommentJobRecord>(workspaceId, "syncSnapshots", {
    limit: 1000,
    filter: (d) => d.recordKind === "v2142_answer_comment_job",
  });

  const verifiedDestinations = CHANNEL_OPERATIONS_REGISTRY.filter((c) => c.masterDestinationStatus === "VERIFIED_IN_MASTER").length;
  const missingDestinations = CHANNEL_OPERATIONS_REGISTRY.filter((c) => c.masterDestinationStatus === "HOLD_MISSING_DESTINATION").length;

  return {
    ok: true as const,
    workspaceId,
    timezone: "Asia/Ho_Chi_Minh" as const,
    scheduleSlotsIct: OPERATIONS_DIGEST_TIMES_ICT,
    autoSent: false as const,
    generatedAt: new Date().toISOString(),
    channels: {
      total: CHANNEL_OPERATIONS_REGISTRY.length,
      verifiedDestinations,
      missingDestinations,
    },
    counts: {
      publishedVerified: markers.filter((m) => m.state === "PUBLISHED_VERIFIED").length,
      needsVisualReview: markers.filter((m) => m.state === "NEEDS_VISUAL_REVIEW").length,
      providerUncertain: markers.filter((m) => m.state === "PROVIDER_UNCERTAIN").length,
      hold: markers.filter((m) => m.state === "HOLD").length,
      mediaChanged: markers.filter((m) => m.state === "MEDIA_CHANGED").length,
      writebackPending: writebacks.length,
      answerCommentsPending: answerJobs.filter((j) => j.status === "PENDING" || j.status === "MANUAL_COMMENT_TASK" || j.status === "HELD_UNAPPROVED").length,
    },
  };
}

