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
    Boolean(row.permalink) ||
    input.alreadyPublishedCodes?.has(codeUpper)
  ) {
    return base("DUPLICATE_BLOCKED", "DUPLICATE_BLOCKED", [
      `${codeUpper} already has a published status, Post ID, or permalink.`,
    ]);
  }

  // 2. Canonical Page ID verification (col C)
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

  // 4. Required fields from real A:V schema
  const hasAllDriveIds = Boolean(row.drive_file_id_01 && row.drive_file_id_02 && row.drive_file_id_03);
  const hasAllUrls = Boolean(row.media_url_01 && row.media_url_02 && row.media_url_03);
  if (!codeUpper || !row.caption_vi_en || !row.drive_folder_id || (!hasAllDriveIds && !hasAllUrls)) {
    return base("MISSING_REQUIRED_FIELDS", "HOLD", [
      "Missing post_code (A), caption_vi_en (G), drive_folder_id (N), or 3 media URLs (H:J) / Drive IDs (K:M).",
    ]);
  }

  // 5. Schedule ISO check (col E)
  if (!row.scheduled_at_iso || Number.isNaN(Date.parse(row.scheduled_at_iso))) {
    return base("INVALID_SCHEDULE_ISO", "HOLD", [
      `scheduled_at_iso (col E) must be a valid ISO-8601 timestamp (got "${row.scheduled_at_iso || "empty"}").`,
    ]);
  }

  // 6. Enforce unique media references preserving 01 -> 02 -> 03 slot order
  const refs = hasAllDriveIds
    ? [row.drive_file_id_01, row.drive_file_id_02, row.drive_file_id_03]
    : [row.media_url_01, row.media_url_02, row.media_url_03];
  if (new Set(refs).size !== 3) {
    return base("MEDIA_ORDER_INVALID", "HOLD", [
      "Three media slots (01, 02, 03) must reference 3 distinct assets in exact order.",
    ]);
  }
  if (!hasAllDriveIds) {
    // URL fallback: enforce explicit 01/02/03 sequence markers to prevent RWA001 reversed-image regression
    if (!/01/.test(row.media_url_01) || !/02/.test(row.media_url_02) || !/03/.test(row.media_url_03)) {
      return base("MEDIA_ORDER_INVALID", "HOLD", [
        "Media URLs must preserve explicit 01 -> 02 -> 03 sequence when Drive IDs are absent.",
      ]);
    }
  }

  // 7. Payload hash drift detection (MEDIA_CHANGED)
  const storedHash = (input.previousPayloadSha256 || "").trim().toLowerCase();
  if (storedHash && storedHash !== computedPayloadSha256) {
    return base("MEDIA_CHANGED", "MEDIA_CHANGED", [
      "Caption, schedule, or media binary/IDs changed after previous approval checkpoint — re-QC required.",
    ]);
  }

  // 8. Approval (O), QC (P), and Auto-dispatch (Q) flags
  if (row.approval_status !== "APPROVED") {
    return base("APPROVAL_REQUIRED", "DRAFT", [`approval_status (col O) must be APPROVED (got ${row.approval_status || "empty"}).`]);
  }
  if (row.qc_status !== "PASSED" && row.qc_status !== "QC_PASSED") {
    return base("QC_REQUIRED", "QC_PENDING", [`qc_status (col P) must be PASSED/QC_PASSED (got ${row.qc_status || "empty"}).`]);
  }
  if (!row.auto_dispatch_enabled) {
    return base("AUTO_DISPATCH_DISABLED", "HOLD", ["auto_dispatch_enabled (col Q) is FALSE — automated dispatch blocked."]);
  }

  return base(
    "OK",
    input.visualOrderVerified ? "DRY_RUN_PASSED" : "NEEDS_VISUAL_REVIEW",
    input.visualOrderVerified
      ? ["Row passed all Gate B/V2.14.1 dry-run checks (live dispatch still requires explicit runtime authorization)."]
      : ["Row passed technical checks; visual review of 01 -> 02 -> 03 order is still required before marking PUBLISHED_VERIFIED."],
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
  const driveIds: Array<{ slot: 1 | 2 | 3; fileId: string }> = [
    { slot: 1, fileId: input.row.drive_file_id_01 },
    { slot: 2, fileId: input.row.drive_file_id_02 },
    { slot: 3, fileId: input.row.drive_file_id_03 },
  ];
  if (!input.row.drive_folder_id || driveIds.some((d) => !d.fileId)) {
    return {
      ok: false,
      code: "MISSING_DRIVE_IDS",
      error: "drive_folder_id (N) and all 3 Drive IDs (K:M) are required for private Drive binary verification.",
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
  providerPostId: string | null;
  permalink: string | null;
  lastVerifiedAt: string | null;
  visualOrderVerified: boolean;
  sheetWritebackStatus: "PENDING" | "SYNCED" | "FAILED";
  notes: string;
}

export async function claimDurableRwaDispatchMarker(
  input: {
    workspaceId: string;
    row: RwaQueueRow;
    payloadSha256: string;
    mode: "dry_run" | "dispatch";
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<
  | { ok: true; marker: RwaDispatchMarker; reusedDryRun: boolean }
  | { ok: false; code: "DUPLICATE_BLOCKED" | "MEDIA_CHANGED" | "IN_FLIGHT_LOCKED" | "PUBLISHED_HISTORY_PROTECTED"; marker?: RwaDispatchMarker; error: string }
> {
  const codeUpper = input.row.post_code.trim().toUpperCase();
  if ((ROAR_HISTORY_PROTECTED_CODES as readonly string[]).includes(codeUpper)) {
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

  return store.transact<
    | { ok: true; marker: RwaDispatchMarker; reusedDryRun: boolean }
    | { ok: false; code: "DUPLICATE_BLOCKED" | "MEDIA_CHANGED" | "IN_FLIGHT_LOCKED"; marker?: RwaDispatchMarker; error: string }
  >(input.workspaceId, "idempotencyRecords", async (tx) => {
    const existing = await tx.get<RwaDispatchMarker>(docId);
    const nowIso = new Date().toISOString();

    if (existing) {
      if (
        existing.state === "PUBLISHED_VERIFIED" ||
        existing.state === "NEEDS_VISUAL_REVIEW" ||
        Boolean(existing.providerPostId)
      ) {
        return {
          ok: false,
          code: "DUPLICATE_BLOCKED",
          marker: existing,
          error: `${codeUpper} already has a published/readback marker (postId=${existing.providerPostId ?? "pending"}).`,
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
      if (input.mode === "dispatch" && (existing.state === "DISPATCHING" || existing.state === "PROVIDER_UNCERTAIN")) {
        return {
          ok: false,
          code: "IN_FLIGHT_LOCKED",
          marker: existing,
          error: `${codeUpper} is already ${existing.state} — reconcile via GET readback instead of reposting.`,
        };
      }
      const updated: RwaDispatchMarker = {
        ...existing,
        state: input.mode === "dispatch" ? "DISPATCHING" : existing.state,
        updatedAt: nowIso,
      };
      tx.set(updated);
      return { ok: true, marker: updated, reusedDryRun: input.mode === "dry_run" };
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
      providerPostId: null,
      permalink: null,
      lastVerifiedAt: null,
      visualOrderVerified: false,
      sheetWritebackStatus: "PENDING",
      notes: input.mode === "dispatch" ? "Durable dispatch lock acquired." : "Dry-run checkpoint recorded.",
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
