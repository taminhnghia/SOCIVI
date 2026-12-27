/**
 * SOCIVI V2.12 RC (MP171–MP185) — Native Google Sheets & Drive Server Adapter.
 *
 * Security & Honesty Guarantees:
 * - Zero hardcoded real customer Sheet/Drive IDs in source code.
 * - Uses scoped server-side OAuth credentials (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`)
 *   and workspace-scoped access token stored only in encrypted server vault (or injected in tests).
 * - Never makes private Drive folders public; reads binary bytes strictly server-side (`alt=media`).
 * - Blocks SSRF, invalid hosts, external shortcuts escaping the configured folder, and trashed files.
 * - Supports safe CSV/XLSX fallback via existing ExcelJS parser and `syncV29MasterDataWithRollback`.
 * - Write-back retry queue retries ONLY Sheet write-back — NEVER reposts to Facebook.
 */
import crypto from "node:crypto";
import type { FetchLike } from "../integrations/social/providers";
import { defaultV29Store, type V29DurableEnterpriseStore, type V29StoredRecord } from "../persistence/v29DurableStore";
import { detectFileSignature } from "./mediaStorageAdapters";
import { sha256Hex } from "./customerZeroService";
import { decryptCredentialVersioned, encryptCredentialVersioned } from "./sociviV29EnterpriseService";

export type GoogleAdapterStatus =
  | "CONNECTED"
  | "CONFIGURATION_REQUIRED"
  | "PERMISSION_REQUIRED"
  | "ERROR";

export const GOOGLE_REQUIRED_SCOPES = [
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/drive.readonly",
] as const;

export interface ParsedGoogleResource {
  kind: "sheet" | "drive_folder" | "drive_file";
  id: string;
  gid?: string | null;
}

export const ALLOWED_SHEET_WRITEBACK_FIELDS = [
  "contentCode",
  "status",
  "externalPostId",
  "permalink",
  "actualPublishedAt",
  "verifiedAt",
  "syncNote",
] as const;

export type AllowedSheetWritebackField = (typeof ALLOWED_SHEET_WRITEBACK_FIELDS)[number];

const SHEET_RANGE_REGEX = /^([A-Za-z0-9_ ]{1,60})!A([1-9]\d{0,5})?:([A-Z]{1,2})([1-9]\d{0,5})?$/;
const sheetWriteLocks = new Map<string, Promise<unknown>>();

function a1ColToIndex(col: string): number {
  let num = 0;
  for (let i = 0; i < col.length; i += 1) {
    num = num * 26 + (col.charCodeAt(i) - 64);
  }
  return num;
}

async function withSheetWriteLock<T>(lockKey: string, fn: () => Promise<T>): Promise<T> {
  const prev = sheetWriteLocks.get(lockKey) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => current, () => current);
  sheetWriteLocks.set(lockKey, chained);
  await prev.catch(() => undefined);
  try {
    return await fn();
  } finally {
    release();
    if (sheetWriteLocks.get(lockKey) === chained) {
      sheetWriteLocks.delete(lockKey);
    }
  }
}

export function validateSheetRange(sheetRange: string): {
  valid: boolean;
  tabName: string;
  startRow: number;
  endColIndex: number;
  endRow: number | null;
  error?: string;
} {
  const trimmed = String(sheetRange || "").trim();
  const m = trimmed.match(SHEET_RANGE_REGEX);
  if (!m) {
    return {
      valid: false,
      tabName: "",
      startRow: 1,
      endColIndex: 0,
      endRow: null,
      error: `Invalid sheetRange "${trimmed}". Expected e.g. MasterData!A:Z.`,
    };
  }
  const tabName = m[1].trim();
  const startRow = m[2] ? Number.parseInt(m[2], 10) : 1;
  const endColIndex = a1ColToIndex(m[3]);
  const endRow = m[4] ? Number.parseInt(m[4], 10) : null;
  if (!tabName || endColIndex < 1 || endColIndex > 52) {
    return {
      valid: false,
      tabName,
      startRow,
      endColIndex,
      endRow,
      error: "Sheet column range must be within A:AZ (1..52 columns).",
    };
  }
  if (endRow !== null && endRow < startRow) {
    return {
      valid: false,
      tabName,
      startRow,
      endColIndex,
      endRow,
      error: "Sheet end row cannot be before start row.",
    };
  }
  return { valid: true, tabName, startRow, endColIndex, endRow };
}

export function validateOAuthRedirectUri(
  rawUri: string,
  env: NodeJS.ProcessEnv = process.env,
): { ok: true; redirectUri: string } | { ok: false; code: string; error: string } {
  const candidate = String(rawUri || "").trim();
  if (!candidate) {
    return { ok: false, code: "INVALID_REDIRECT_URI", error: "OAuth redirect_uri is required." };
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, code: "INVALID_REDIRECT_URI", error: "OAuth redirect_uri is not a valid URL." };
  }
  if (parsed.username || parsed.password || parsed.hash) {
    return { ok: false, code: "INVALID_REDIRECT_URI", error: "OAuth redirect_uri must not contain userinfo or fragments." };
  }
  const isLocalDev =
    env.NODE_ENV !== "production" &&
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  if (parsed.protocol !== "https:" && !isLocalDev) {
    return { ok: false, code: "INVALID_REDIRECT_URI", error: "OAuth redirect_uri must use HTTPS." };
  }

  const normalized = parsed.toString();
  const allowlistRaw = [
    env.GOOGLE_REDIRECT_URI || "",
    env.ALLOWED_OAUTH_REDIRECT_URIS || "",
  ]
    .join(",")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (allowlistRaw.length > 0) {
    const allowed = allowlistRaw.some((entry) => {
      try {
        return new URL(entry).toString() === normalized;
      } catch {
        return false;
      }
    });
    if (!allowed) {
      return {
        ok: false,
        code: "INVALID_REDIRECT_URI",
        error: "OAuth redirect_uri is not in the server allowlist (GOOGLE_REDIRECT_URI / ALLOWED_OAUTH_REDIRECT_URIS).",
      };
    }
  } else if (env.APP_URL?.trim()) {
    try {
      const appOrigin = new URL(env.APP_URL.trim()).origin;
      if (parsed.origin !== appOrigin) {
        return {
          ok: false,
          code: "INVALID_REDIRECT_URI",
          error: "OAuth redirect_uri origin must match APP_URL.",
        };
      }
    } catch {
      return { ok: false, code: "INVALID_REDIRECT_URI", error: "APP_URL is malformed." };
    }
  } else if (env.NODE_ENV === "production") {
    return {
      ok: false,
      code: "INVALID_REDIRECT_URI",
      error: "Configure GOOGLE_REDIRECT_URI, ALLOWED_OAUTH_REDIRECT_URIS, or APP_URL in production.",
    };
  }

  return { ok: true, redirectUri: normalized };
}

/**
 * Safely parses Google Sheets / Drive URLs or bare IDs.
 * Rejects non-Google hosts to prevent SSRF / open redirect abuse.
 */
export function parseGoogleResourceUrl(raw: string, expectedKind: ParsedGoogleResource["kind"]): ParsedGoogleResource | null {
  const input = (raw || "").trim();
  if (!input) return null;

  // Bare resource ID (strict safe charset)
  if (/^[A-Za-z0-9_-]{12,120}$/.test(input)) {
    return { kind: expectedKind, id: input, gid: null };
  }

  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  const host = parsed.hostname.toLowerCase();

  if (expectedKind === "sheet") {
    if (host !== "docs.google.com") return null;
    const m = parsed.pathname.match(/^\/spreadsheets\/d\/([A-Za-z0-9_-]{12,120})/);
    if (!m) return null;
    const gidMatch = (parsed.hash + parsed.search).match(/gid=(\d+)/);
    return { kind: "sheet", id: m[1], gid: gidMatch ? gidMatch[1] : null };
  }

  if (host !== "drive.google.com") return null;
  if (expectedKind === "drive_folder") {
    const m = parsed.pathname.match(/^\/drive\/(?:u\/\d+\/)?folders\/([A-Za-z0-9_-]{12,120})/);
    return m ? { kind: "drive_folder", id: m[1] } : null;
  }

  const f = parsed.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]{12,120})/);
  if (f) return { kind: "drive_file", id: f[1] };
  const idParam = parsed.searchParams.get("id");
  if (idParam && /^[A-Za-z0-9_-]{12,120}$/.test(idParam)) {
    return { kind: "drive_file", id: idParam };
  }
  return null;
}

export function getGoogleWorkspaceOAuthConfig(env: NodeJS.ProcessEnv = process.env) {
  const clientId = (env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (env.GOOGLE_CLIENT_SECRET || "").trim();
  const redirectUri = (env.GOOGLE_REDIRECT_URI || "").trim();
  const configured = Boolean(clientId && clientSecret);
  return {
    configured,
    hasRedirectUri: Boolean(redirectUri),
    missingEnvVars: [
      !clientId ? "GOOGLE_CLIENT_ID" : null,
      !clientSecret ? "GOOGLE_CLIENT_SECRET" : null,
      !redirectUri ? "GOOGLE_REDIRECT_URI" : null,
    ].filter((x): x is string => Boolean(x)),
    requiredScopes: [...GOOGLE_REQUIRED_SCOPES],
    status: (configured ? "CONFIGURATION_REQUIRED" : "CONFIGURATION_REQUIRED") as GoogleAdapterStatus,
  };
}

/**
 * Tests read/write permission against a configured Google Sheet and read permission
 * against a Drive folder using a server-only OAuth access token.
 */
export async function testGoogleSheetAndDriveAccess(input: {
  sheetUrl: string;
  driveFolderUrl: string;
  accessToken?: string;
  fetchFn?: FetchLike;
  env?: NodeJS.ProcessEnv;
}): Promise<{
  ok: boolean;
  status: GoogleAdapterStatus;
  sheetRead: boolean;
  sheetWriteProbe: boolean;
  driveRead: boolean;
  sheetTitle?: string;
  driveFolderName?: string;
  messageVi: string;
  messageEn: string;
}> {
  const env = input.env ?? process.env;
  const oauthCfg = getGoogleWorkspaceOAuthConfig(env);
  const parsedSheet = input.sheetUrl ? parseGoogleResourceUrl(input.sheetUrl, "sheet") : null;
  const parsedFolder = input.driveFolderUrl ? parseGoogleResourceUrl(input.driveFolderUrl, "drive_folder") : null;

  if (input.sheetUrl && !parsedSheet) {
    return {
      ok: false,
      status: "ERROR",
      sheetRead: false,
      sheetWriteProbe: false,
      driveRead: false,
      messageVi: "Đường dẫn Google Sheet không hợp lệ.",
      messageEn: "Invalid Google Sheet URL.",
    };
  }
  if (input.driveFolderUrl && !parsedFolder) {
    return {
      ok: false,
      status: "ERROR",
      sheetRead: false,
      sheetWriteProbe: false,
      driveRead: false,
      messageVi: "Đường dẫn thư mục Google Drive không hợp lệ.",
      messageEn: "Invalid Google Drive folder URL.",
    };
  }

  if (!input.accessToken) {
    return {
      ok: false,
      status: "CONFIGURATION_REQUIRED",
      sheetRead: false,
      sheetWriteProbe: false,
      driveRead: false,
      messageVi: oauthCfg.configured
        ? "Chưa hoàn tất cấp quyền Google Drive/Sheets trong workspace. Vui lòng dùng fallback CSV/XLSX trong lúc chờ OAuth."
        : `Chưa cấu hình Google OAuth (${oauthCfg.missingEnvVars.join(", ")}). Fallback CSV/XLSX vẫn sẵn sàng.`,
      messageEn: oauthCfg.configured
        ? "Google OAuth token not connected for this workspace yet. CSV/XLSX fallback remains active."
        : `Google OAuth missing (${oauthCfg.missingEnvVars.join(", ")}). CSV/XLSX fallback remains active.`,
    };
  }

  const fetchFn = input.fetchFn ?? fetch;
  const authHeader = { Authorization: `Bearer ${input.accessToken}` };
  let sheetRead = false;
  let sheetWriteProbe = false;
  let driveRead = false;
  let sheetTitle: string | undefined;
  let driveFolderName: string | undefined;

  try {
    if (parsedSheet) {
      const sRes = await fetchFn(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(parsedSheet.id)}?fields=properties.title,sheets.properties`,
        { method: "GET", headers: authHeader, signal: AbortSignal.timeout(10_000) },
      );
      if (sRes.status === 401 || sRes.status === 403) {
        return {
          ok: false,
          status: "PERMISSION_REQUIRED",
          sheetRead: false,
          sheetWriteProbe: false,
          driveRead: false,
          messageVi: "Không đủ quyền đọc Google Sheet. Vui lòng cấp lại quyền tối thiểu.",
          messageEn: "Insufficient permission to read Google Sheet.",
        };
      }
      if (sRes.ok) {
        const data = (await sRes.json().catch(() => ({}))) as { properties?: { title?: string } };
        sheetTitle = data.properties?.title;
        sheetRead = true;
        // Check capabilities.canEdit on Drive metadata without mutating Sheet rows
        const capRes = await fetchFn(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(parsedSheet.id)}?fields=capabilities(canEdit)`,
          { method: "GET", headers: authHeader, signal: AbortSignal.timeout(10_000) },
        );
        if (capRes.ok) {
          const cap = (await capRes.json().catch(() => ({}))) as { capabilities?: { canEdit?: boolean } };
          sheetWriteProbe = Boolean(cap.capabilities?.canEdit);
        }
      }
    }

    if (parsedFolder) {
      const fRes = await fetchFn(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(parsedFolder.id)}?fields=id,name,mimeType,trashed`,
        { method: "GET", headers: authHeader, signal: AbortSignal.timeout(10_000) },
      );
      if (fRes.status === 401 || fRes.status === 403) {
        return {
          ok: false,
          status: "PERMISSION_REQUIRED",
          sheetRead,
          sheetWriteProbe,
          driveRead: false,
          sheetTitle,
          messageVi: "Không đủ quyền đọc thư mục Google Drive.",
          messageEn: "Insufficient permission to read Google Drive folder.",
        };
      }
      if (fRes.ok) {
        const fData = (await fRes.json().catch(() => ({}))) as { name?: string; trashed?: boolean; mimeType?: string };
        if (fData.trashed) {
          return {
            ok: false,
            status: "ERROR",
            sheetRead,
            sheetWriteProbe,
            driveRead: false,
            sheetTitle,
            messageVi: "Thư mục Google Drive đã bị đưa vào thùng rác.",
            messageEn: "Configured Google Drive folder is in trash.",
          };
        }
        driveFolderName = fData.name;
        driveRead = fData.mimeType === "application/vnd.google-apps.folder";
      }
    }

    const ok = (!parsedSheet || (sheetRead && sheetWriteProbe)) && (!parsedFolder || driveRead);
    return {
      ok,
      status: ok ? "CONNECTED" : "PERMISSION_REQUIRED",
      sheetRead,
      sheetWriteProbe,
      driveRead,
      sheetTitle,
      driveFolderName,
      messageVi: ok
        ? "Đã xác minh quyền đọc/ghi Google Sheet và đọc thư mục Drive."
        : "Đã kết nối nhưng thiếu quyền ghi Sheet hoặc đọc thư mục Drive.",
      messageEn: ok
        ? "Verified Google Sheet read/write and Drive folder read permissions."
        : "Connected, but missing Sheet write or Drive folder read permission.",
    };
  } catch (err) {
    return {
      ok: false,
      status: "ERROR",
      sheetRead,
      sheetWriteProbe,
      driveRead,
      messageVi: "Không thể kết nối Google API để kiểm tra quyền.",
      messageEn: err instanceof Error ? err.message : "Failed to verify Google API permissions.",
    };
  }
}

/**
 * Fetches private Drive file bytes strictly server-side (never exposes folder publicly).
 * Rejects trashed files, shortcuts escaping configured folder, and spoofed MIME payloads.
 */
export async function readPrivateDriveMediaBytes(input: {
  fileId: string;
  expectedFolderId: string;
  accessToken: string;
  maxSizeBytes?: number;
  fetchFn?: FetchLike;
}): Promise<
  | {
      ok: true;
      fileId: string;
      filename: string;
      mimeType: string;
      sizeBytes: number;
      sha256: string;
      bytes: Uint8Array;
      mimeMagicVerified: boolean;
    }
  | { ok: false; code: string; error: string }
> {
  if (!/^[A-Za-z0-9_-]{12,120}$/.test(input.fileId)) {
    return { ok: false, code: "INVALID_FILE_ID", error: "Invalid Drive file ID." };
  }
  const fetchFn = input.fetchFn ?? fetch;
  const authHeader = { Authorization: `Bearer ${input.accessToken}` };

  const metaRes = await fetchFn(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(input.fileId)}?fields=id,name,mimeType,parents,trashed,shortcutDetails,size`,
    { method: "GET", headers: authHeader, signal: AbortSignal.timeout(10_000) },
  );
  if (!metaRes.ok) {
    return { ok: false, code: `DRIVE_META_${metaRes.status}`, error: `Cannot inspect Drive file (HTTP ${metaRes.status}).` };
  }
  const meta = (await metaRes.json().catch(() => ({}))) as {
    id?: string;
    name?: string;
    mimeType?: string;
    parents?: string[];
    trashed?: boolean;
    shortcutDetails?: { targetId?: string; targetMimeType?: string };
    size?: string;
  };
  if (meta.trashed) {
    return { ok: false, code: "ASSET_TRASHED", error: "Drive file is trashed." };
  }
  if (meta.mimeType === "application/vnd.google-apps.shortcut") {
    return { ok: false, code: "EXTERNAL_SHORTCUT_BLOCKED", error: "External Drive shortcuts are rejected." };
  }
  if (input.expectedFolderId && !meta.parents?.includes(input.expectedFolderId)) {
    return { ok: false, code: "WRONG_FOLDER", error: "Drive file is outside the configured project folder." };
  }
  const limit = input.maxSizeBytes ?? 25 * 1024 * 1024;
  if (meta.size && Number(meta.size) > limit) {
    return { ok: false, code: "FILE_TOO_LARGE", error: "Drive file exceeds server media limit." };
  }

  const binRes = await fetchFn(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(input.fileId)}?alt=media`,
    { method: "GET", headers: authHeader, signal: AbortSignal.timeout(20_000) },
  );
  if (!binRes.ok) {
    return { ok: false, code: `DRIVE_DOWNLOAD_${binRes.status}`, error: `Cannot download Drive file bytes (HTTP ${binRes.status}).` };
  }
  const bytes = new Uint8Array(await binRes.arrayBuffer());
  if (bytes.length > limit) {
    return { ok: false, code: "FILE_TOO_LARGE", error: "Downloaded bytes exceed server limit." };
  }
  const sig = detectFileSignature(bytes);
  if (!sig.safe) {
    return { ok: false, code: "UNSAFE_BINARY", error: "File signature check rejected unsafe payload." };
  }
  const declaredMime = (meta.mimeType || "application/octet-stream").toLowerCase();
  const mimeMagicVerified = Boolean(!sig.detectedMime || sig.detectedMime === declaredMime);
  if (!mimeMagicVerified) {
    return {
      ok: false,
      code: "MIME_MAGIC_MISMATCH",
      error: `MIME mismatch: declared ${declaredMime}, detected ${sig.detectedMime}.`,
    };
  }

  return {
    ok: true,
    fileId: input.fileId,
    filename: meta.name || `${input.fileId}.bin`,
    mimeType: declaredMime,
    sizeBytes: bytes.length,
    sha256: sha256Hex(bytes),
    bytes,
    mimeMagicVerified: true,
  };
}

// ─── Sheet Row Mapping (Standardized Customer Zero Schema) ──────────────────
export function mapMasterSheetRow(row: Record<string, unknown>, fallbackTimezone = "Asia/Ho_Chi_Minh") {
  const get = (...keys: string[]) => {
    for (const k of keys) {
      const v = row[k];
      if (v !== undefined && v !== null && String(v).trim() !== "") return String(v).trim();
    }
    return "";
  };

  const splitList = (raw: string) =>
    raw
      .split(/[,\n;|]+/)
      .map((s) => s.trim())
      .filter(Boolean);

  const tz = get("timezone", "Timezone", "tz") || fallbackTimezone;
  const rawSchedule = get("scheduledAt", "scheduled_at", "scheduleUtc", "publishAt");
  const rawDate = get("date", "publishDate", "plannedDate");
  const rawTime = get("time", "publishTime", "plannedTime") || "09:00";

  let scheduledAtUtc: string | null = null;
  if (rawSchedule && !Number.isNaN(Date.parse(rawSchedule))) {
    scheduledAtUtc = new Date(Date.parse(rawSchedule)).toISOString();
  } else if (rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    const offset = tz === "Asia/Ho_Chi_Minh" ? "+07:00" : "Z";
    const hhmm = /^\d{2}:\d{2}/.test(rawTime) ? rawTime.slice(0, 5) : "09:00";
    const parsed = Date.parse(`${rawDate}T${hhmm}:00${offset}`);
    if (!Number.isNaN(parsed)) scheduledAtUtc = new Date(parsed).toISOString();
  }

  return {
    contentCode: get("contentCode", "code", "Code", "ma_bai"),
    project: get("project", "brandId", "brand", "du_an"),
    channel: get("channel", "targetChannel", "kenh"),
    canonicalPageId: get("canonicalPageId", "pageCanonicalId", "pageId"),
    platform: get("platform", "nen_tang") || "facebook_pages",
    format: get("format", "dinh_dang") || "rwa_three_image",
    timezone: tz,
    scheduledAt: scheduledAtUtc,
    title: get("title", "Title", "hook", "tieu_de"),
    captionVi: get("captionVi", "caption_vi", "Caption VI"),
    captionEn: get("captionEn", "caption_en", "Caption EN"),
    mediaFilenames: splitList(get("mediaFilenames", "media_filenames", "images", "assets")),
    driveFileIds: splitList(get("driveFileIds", "drive_file_ids")),
    driveUrls: splitList(get("driveUrls", "drive_urls")),
    assetHashes: splitList(get("assetHashes", "hashes", "sha256")),
    cipVersion: get("cipVersion", "cip_version") || "v1.0",
    revision: Number.parseInt(get("revision", "version") || "1", 10) || 1,
    approvalStatus: get("approvalStatus", "approval"),
    qcStatus: get("qcStatus", "qc"),
    status: get("status", "publishStatus"),
    externalPostId: get("postId", "externalPostId"),
    permalink: get("permalink", "postUrl"),
    actualPublishedAt: get("actualTime", "actualPublishedAt"),
    notes: get("notes", "journal"),
  };
}

// ─── Write-Back Retry Queue (NEVER REPOSTS TO FACEBOOK!) ────────────────────
export interface SheetWritebackTask extends V29StoredRecord {
  workspaceId: string;
  jobId: string;
  contentCode: string;
  sheetId: string;
  sheetRange: string;
  externalPostId: string;
  permalink: string;
  actualPublishedAt: string;
  attempts: number;
  lastError: string | null;
  status: "pending" | "synced" | "failed";
  updatedAt: string;
}

export async function enqueueSheetWritebackOnly(
  input: {
    workspaceId: string;
    jobId: string;
    contentCode: string;
    sheetId: string;
    sheetRange?: string;
    externalPostId: string;
    permalink: string;
    actualPublishedAt: string;
    lastError?: string | null;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<SheetWritebackTask> {
  const id = `wb_${crypto.createHash("sha256").update(`${input.workspaceId}:${input.jobId}`).digest("hex").slice(0, 16)}`;
  const prev = await store.get<SheetWritebackTask>(input.workspaceId, "syncSnapshots", id);
  return store.put<SheetWritebackTask>(input.workspaceId, "syncSnapshots", {
    id,
    workspaceId: input.workspaceId,
    jobId: input.jobId,
    contentCode: input.contentCode,
    sheetId: input.sheetId,
    sheetRange: input.sheetRange || "MasterData!A:Z",
    externalPostId: input.externalPostId,
    permalink: input.permalink,
    actualPublishedAt: input.actualPublishedAt,
    attempts: prev?.attempts ?? 0,
    lastError: input.lastError ?? null,
    status: "pending",
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Retries writing verified Post ID / permalink / actual time back into the matching
 * Google Sheet row (matched by contentCode, NOT old row index). NEVER triggers any social POST!
 */
export async function retryPendingSheetWritebacks(
  input: {
    workspaceId: string;
    accessToken?: string;
    fetchFn?: FetchLike;
    writeRowFn?: (task: SheetWritebackTask) => Promise<{ ok: boolean; error?: string }>;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
) {
  const pending = await store.list<SheetWritebackTask>(input.workspaceId, "syncSnapshots", {
    filter: (r) => String(r.id).startsWith("wb_") && r.status === "pending",
  });
  if (pending.length === 0) {
    return { ok: true as const, attempted: 0, synced: 0, failed: 0, repostedCount: 0 };
  }

  let synced = 0;
  let failed = 0;
  const fetchFn = input.fetchFn ?? fetch;

  for (const task of pending) {
    let outcome: { ok: boolean; error?: string };
    if (input.writeRowFn) {
      outcome = await input.writeRowFn(task);
    } else if (!input.accessToken) {
      outcome = { ok: false, error: "CONFIGURATION_REQUIRED: Google OAuth access token missing." };
    } else {
      const up = await upsertSheetRowByContentCode({
        sheetId: task.sheetId,
        sheetRange: task.sheetRange,
        contentCode: task.contentCode,
        writebackOnly: true,
        writebackFields: {
          contentCode: task.contentCode,
          status: "PUBLISHED_VERIFIED",
          externalPostId: task.externalPostId,
          permalink: task.permalink,
          actualPublishedAt: task.actualPublishedAt,
          verifiedAt: new Date().toISOString(),
        },
        accessToken: input.accessToken,
        fetchFn,
      });
      outcome = { ok: up.ok, error: up.error };
    }

    await store.put<SheetWritebackTask>(input.workspaceId, "syncSnapshots", {
      ...task,
      attempts: task.attempts + 1,
      status: outcome.ok ? "synced" : "pending",
      lastError: outcome.ok ? null : outcome.error ?? "Write-back failed",
      updatedAt: new Date().toISOString(),
    });
    if (outcome.ok) synced += 1;
    else failed += 1;
  }

  return { ok: true as const, attempted: pending.length, synced, failed, repostedCount: 0 };
}

// ─── MP187 / V2.13.1: Hardened Row Upsert by Unique contentCode ─────────────
function columnIndexToA1(index1Based: number): string {
  let n = Math.max(1, index1Based);
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

export async function upsertSheetRowByContentCode(input: {
  sheetId: string;
  sheetRange: string;
  contentCode: string;
  values?: Array<string | number | boolean | null>;
  writebackOnly?: boolean;
  writebackFields?: Partial<Record<AllowedSheetWritebackField, string | number | boolean | null>>;
  accessToken: string;
  fetchFn?: FetchLike;
}): Promise<{
  ok: boolean;
  mode?: "updated" | "inserted";
  rowNumber?: number;
  code?: string;
  duplicateRows?: number[];
  updatedColumns?: string[];
  error?: string;
}> {
  const fetchFn = input.fetchFn ?? fetch;
  const codeKey = String(input.contentCode || "").trim().toUpperCase();
  if (!codeKey) return { ok: false, code: "CONTENT_CODE_REQUIRED", error: "contentCode is required for idempotent upsert." };
  if (!/^[A-Za-z0-9_-]{12,120}$/.test(String(input.sheetId || "").trim())) {
    return { ok: false, code: "INVALID_SHEET_ID", error: "Invalid Google Sheet ID." };
  }

  const rangeCheck = validateSheetRange(input.sheetRange);
  if (!rangeCheck.valid) {
    return { ok: false, code: "INVALID_SHEET_RANGE", error: rangeCheck.error };
  }

  // Enforce explicit field allowlist for writeback-only operations
  let rowValues: Array<string | number | boolean | null>;
  let updatedColumns: string[];
  if (input.writebackOnly || input.writebackFields) {
    const fields = input.writebackFields ?? {};
    const disallowed = Object.keys(fields).filter(
      (k) => !(ALLOWED_SHEET_WRITEBACK_FIELDS as readonly string[]).includes(k),
    );
    if (disallowed.length > 0) {
      return {
        ok: false,
        code: "DISALLOWED_WRITEBACK_FIELDS",
        error: `Writeback attempted to update non-allowlisted field(s): ${disallowed.join(", ")}.`,
      };
    }
    if (input.writebackFields) {
      rowValues = ALLOWED_SHEET_WRITEBACK_FIELDS.map((key) =>
        key === "contentCode" ? codeKey : (fields[key] ?? null),
      );
      updatedColumns = [...ALLOWED_SHEET_WRITEBACK_FIELDS];
    } else {
      const provided = Array.isArray(input.values) ? input.values : [];
      if (provided.length > ALLOWED_SHEET_WRITEBACK_FIELDS.length) {
        return {
          ok: false,
          code: "WRITEBACK_COLUMN_LIMIT_EXCEEDED",
          error: `Writeback is limited to ${ALLOWED_SHEET_WRITEBACK_FIELDS.length} allowlisted columns.`,
        };
      }
      rowValues = provided.slice(0, ALLOWED_SHEET_WRITEBACK_FIELDS.length);
      updatedColumns = ALLOWED_SHEET_WRITEBACK_FIELDS.slice(0, rowValues.length);
    }
  } else {
    rowValues = Array.isArray(input.values) ? input.values : [];
    if (rowValues.length === 0) {
      return { ok: false, code: "EMPTY_VALUES", error: "At least one value is required." };
    }
    if (rowValues.length > rangeCheck.endColIndex) {
      return {
        ok: false,
        code: "RANGE_COLUMN_BOUNDS_EXCEEDED",
        error: `Row contains ${rowValues.length} values, exceeding range limit (${rangeCheck.endColIndex}).`,
      };
    }
    updatedColumns = rowValues.map((_, i) => columnIndexToA1(i + 1));
  }

  const lockKey = `${input.sheetId.trim()}:${rangeCheck.tabName}`;
  const authHeader = {
    Authorization: `Bearer ${input.accessToken}`,
    "Content-Type": "application/json",
  };

  return withSheetWriteLock(lockKey, async () => {
    try {
      const readUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(input.sheetId)}/values/${encodeURIComponent(input.sheetRange)}`;
      const readRes = await fetchFn(readUrl, {
        method: "GET",
        headers: { Authorization: `Bearer ${input.accessToken}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (!readRes.ok) {
        return { ok: false, code: `SHEETS_READ_${readRes.status}`, error: `Google Sheets read HTTP ${readRes.status}` };
      }
      const readJson = (await readRes.json().catch(() => ({}))) as { values?: unknown[][] };
      const rows = Array.isArray(readJson.values) ? readJson.values : [];

      const matchingIndices: number[] = [];
      for (let i = 0; i < rows.length; i += 1) {
        const cell = String(rows[i]?.[0] ?? "").trim().toUpperCase();
        if (cell === codeKey) {
          matchingIndices.push(i);
        }
      }

      if (matchingIndices.length > 1) {
        return {
          ok: false,
          code: "DUPLICATE_CONTENT_CODE_IN_SHEET",
          duplicateRows: matchingIndices.map((idx) => rangeCheck.startRow + idx),
          error: `Duplicate contentCode "${codeKey}" detected on rows ${matchingIndices.map((idx) => rangeCheck.startRow + idx).join(", ")}. Aborting write to prevent overwriting the wrong row.`,
        };
      }

      const matchIdx = matchingIndices.length === 1 ? matchingIndices[0] : -1;
      const rowNumber = matchIdx >= 0 ? rangeCheck.startRow + matchIdx : rangeCheck.startRow + rows.length;
      if (rangeCheck.endRow !== null && rowNumber > rangeCheck.endRow) {
        return {
          ok: false,
          code: "RANGE_ROW_BOUNDS_EXCEEDED",
          error: `Target row ${rowNumber} exceeds configured sheet range end row ${rangeCheck.endRow}.`,
        };
      }

      const endCol = columnIndexToA1(Math.max(1, rowValues.length));
      const targetRange = `${rangeCheck.tabName}!A${rowNumber}:${endCol}${rowNumber}`;
      const putUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(input.sheetId)}/values/${encodeURIComponent(targetRange)}?valueInputOption=USER_ENTERED`;

      const putRes = await fetchFn(putUrl, {
        method: "PUT",
        headers: authHeader,
        body: JSON.stringify({ range: targetRange, majorDimension: "ROWS", values: [rowValues] }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!putRes.ok) {
        return { ok: false, code: `SHEETS_WRITE_${putRes.status}`, error: `Google Sheets upsert HTTP ${putRes.status}` };
      }
      return {
        ok: true,
        mode: matchIdx >= 0 ? "updated" : "inserted",
        rowNumber,
        updatedColumns,
      };
    } catch (err) {
      return { ok: false, code: "SHEETS_NETWORK_ERROR", error: err instanceof Error ? err.message : "Sheet upsert network error" };
    }
  });
}

// ─── MP187 & MP188: Durable Google OAuth State / PKCE / Nonce & Token Vault ──
const GOOGLE_CRED_ID = "google_workspace_oauth";

interface DurableGoogleOAuthSession extends V29StoredRecord {
  provider: "google_workspace";
  stateHash: string;
  nonce: string;
  codeVerifierEnvelope: string;
  redirectUri: string;
  scopes: string[];
  actorEmail: string;
  expiresAtMs: number;
  consumedAt: string | null;
}

interface EncryptedGoogleCredential extends V29StoredRecord {
  provider: "google_workspace";
  accessEnvelope: string;
  refreshEnvelope: string | null;
  expiresAtMs: number;
  scopes: string[];
  connectedEmail: string | null;
  keyId: string;
  ephemeralKeyUsed: boolean;
}

const GOOGLE_OAUTH_INDEX_WS = "__oauth_index__";

interface GoogleOAuthStateIndex extends V29StoredRecord {
  targetWorkspaceId: string;
  stateHash: string;
  expiresAtMs: number;
}

export async function resolveWorkspaceForGoogleOAuthState(
  state: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
): Promise<string | null> {
  if (!state) return null;
  const stateHash = sha256Hex(state);
  const idx = await store.get<GoogleOAuthStateIndex>(
    GOOGLE_OAUTH_INDEX_WS,
    "oauthSessions",
    `goauth_idx_${stateHash.slice(0, 24)}`,
  );
  if (!idx || idx.stateHash !== stateHash || Date.now() > idx.expiresAtMs) return null;
  return idx.targetWorkspaceId || null;
}

export async function createGoogleOAuthSession(
  input: {
    workspaceId: string;
    actorEmail: string;
    redirectUri?: string;
    ttlMs?: number;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
) {
  const oauthCfg = getGoogleWorkspaceOAuthConfig(env);
  const rawRedirectUri = (input.redirectUri || env.GOOGLE_REDIRECT_URI || "").trim();
  let redirectUri = rawRedirectUri;
  if (rawRedirectUri) {
    const uriCheck = validateOAuthRedirectUri(rawRedirectUri, env);
    if (!uriCheck.ok) {
      return {
        ok: false as const,
        code: uriCheck.code,
        error: uriCheck.error,
        status: "ERROR" as GoogleAdapterStatus,
        missingEnvVars: oauthCfg.missingEnvVars,
        state: null,
        nonce: null,
        expiresAt: null,
        authUrl: null,
      };
    }
    redirectUri = uriCheck.redirectUri;
  }

  const state = crypto.randomBytes(24).toString("base64url");
  const nonce = crypto.randomBytes(16).toString("base64url");
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
  const stateHash = sha256Hex(state);
  const expiresAtMs = Date.now() + Math.max(60_000, input.ttlMs ?? 10 * 60_000);
  const verifierEnc = encryptCredentialVersioned(codeVerifier, env);
  const nowIso = new Date().toISOString();

  await store.put<DurableGoogleOAuthSession>(input.workspaceId, "oauthSessions", {
    id: `goauth_${stateHash.slice(0, 24)}`,
    workspaceId: input.workspaceId,
    version: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    provider: "google_workspace",
    stateHash,
    nonce,
    codeVerifierEnvelope: verifierEnc.envelope,
    redirectUri,
    scopes: [...GOOGLE_REQUIRED_SCOPES],
    actorEmail: input.actorEmail,
    expiresAtMs,
    consumedAt: null,
  });

  // Durable state->workspace pointer for real browser GET /google/oauth/callback
  await store.put<GoogleOAuthStateIndex>(GOOGLE_OAUTH_INDEX_WS, "oauthSessions", {
    id: `goauth_idx_${stateHash.slice(0, 24)}`,
    workspaceId: GOOGLE_OAUTH_INDEX_WS,
    version: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    targetWorkspaceId: input.workspaceId,
    stateHash,
    expiresAtMs,
  });

  if (!oauthCfg.configured || !redirectUri) {
    return {
      ok: false as const,
      status: "CONFIGURATION_REQUIRED" as GoogleAdapterStatus,
      missingEnvVars: oauthCfg.missingEnvVars,
      state,
      nonce,
      expiresAt: new Date(expiresAtMs).toISOString(),
      authUrl: null,
    };
  }

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID!.trim(),
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_REQUIRED_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });
  return {
    ok: true as const,
    status: "CONFIGURATION_REQUIRED" as GoogleAdapterStatus,
    state,
    nonce,
    expiresAt: new Date(expiresAtMs).toISOString(),
    authUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
  };
}

export async function completeGoogleOAuthCallback(
  input: {
    workspaceId: string;
    state: string;
    code: string;
    nonce?: string;
    redirectUri?: string;
    fetchFn?: FetchLike;
    nowMs?: number;
  },
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
): Promise<
  | { ok: true; status: "CONNECTED"; expiresAt: string; hasRefreshToken: boolean; scopes: string[] }
  | { ok: false; code: string; error: string }
> {
  if (!input.state || !input.code) {
    return { ok: false, code: "MISSING_OAUTH_PARAMS", error: "state and code are required." };
  }
  const nowMs = input.nowMs ?? Date.now();
  const stateHash = sha256Hex(input.state);
  const sessionId = `goauth_${stateHash.slice(0, 24)}`;

  const consumed = await store.transact<
    | { ok: true; session: DurableGoogleOAuthSession }
    | { ok: false; code: string; error: string }
  >(input.workspaceId, "oauthSessions", async (tx) => {
    const sess = await tx.get<DurableGoogleOAuthSession>(sessionId);
    if (!sess || sess.workspaceId !== input.workspaceId || sess.stateHash !== stateHash) {
      return { ok: false, code: "INVALID_OAUTH_STATE", error: "OAuth state not found or workspace mismatch." };
    }
    if (sess.consumedAt) {
      return { ok: false, code: "OAUTH_STATE_REPLAYED", error: "OAuth state has already been consumed." };
    }
    if (nowMs > sess.expiresAtMs) {
      return { ok: false, code: "OAUTH_STATE_EXPIRED", error: "OAuth state expired." };
    }
    if (input.nonce && input.nonce !== sess.nonce) {
      return { ok: false, code: "INVALID_OAUTH_NONCE", error: "OAuth nonce mismatch." };
    }
    if (input.redirectUri && input.redirectUri.trim() !== sess.redirectUri) {
      return { ok: false, code: "INVALID_REDIRECT_URI", error: "Callback redirect_uri does not match initiated session." };
    }
    tx.set({ ...sess, consumedAt: new Date(nowMs).toISOString() });
    return { ok: true, session: sess };
  });

  if (!consumed.ok) return consumed;

  const clientId = (env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (env.GOOGLE_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) {
    return { ok: false, code: "CONFIGURATION_REQUIRED", error: "GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET missing." };
  }

  const uriCheck = validateOAuthRedirectUri(consumed.session.redirectUri, env);
  if (!uriCheck.ok) {
    return { ok: false, code: uriCheck.code, error: uriCheck.error };
  }

  const codeVerifier = decryptCredentialVersioned(consumed.session.codeVerifierEnvelope, env);
  const fetchFn = input.fetchFn ?? fetch;
  const tokenRes = await fetchFn("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: input.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: consumed.session.redirectUri,
      grant_type: "authorization_code",
      code_verifier: codeVerifier,
    }).toString(),
    signal: AbortSignal.timeout(12_000),
  });
  if (!tokenRes.ok) {
    return { ok: false, code: `GOOGLE_TOKEN_HTTP_${tokenRes.status}`, error: `Google token exchange failed (${tokenRes.status}).` };
  }
  const tok = (await tokenRes.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };
  if (!tok.access_token) {
    return { ok: false, code: "MISSING_ACCESS_TOKEN", error: "Google response did not include access_token." };
  }

  const accessEnc = encryptCredentialVersioned(tok.access_token, env);
  const refreshEnc = tok.refresh_token ? encryptCredentialVersioned(tok.refresh_token, env) : null;
  const expiresAtMs = nowMs + Math.max(60, tok.expires_in ?? 3600) * 1000;
  const scopes = tok.scope ? tok.scope.split(/\s+/).filter(Boolean) : consumed.session.scopes;
  const nowIso = new Date(nowMs).toISOString();

  await store.put<EncryptedGoogleCredential>(input.workspaceId, "encryptedCredentials", {
    id: GOOGLE_CRED_ID,
    workspaceId: input.workspaceId,
    version: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    provider: "google_workspace",
    accessEnvelope: accessEnc.envelope,
    refreshEnvelope: refreshEnc?.envelope ?? null,
    expiresAtMs,
    scopes,
    connectedEmail: consumed.session.actorEmail || null,
    keyId: accessEnc.keyId,
    ephemeralKeyUsed: accessEnc.ephemeralKeyUsed,
  });

  return {
    ok: true,
    status: "CONNECTED",
    expiresAt: new Date(expiresAtMs).toISOString(),
    hasRefreshToken: Boolean(refreshEnc),
    scopes,
  };
}

export async function refreshGoogleWorkspaceToken(
  input: { workspaceId: string; fetchFn?: FetchLike; nowMs?: number },
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ ok: boolean; accessToken?: string; expiresAt?: string; code?: string; error?: string }> {
  const rec = await store.get<EncryptedGoogleCredential>(input.workspaceId, "encryptedCredentials", GOOGLE_CRED_ID);
  if (!rec || !rec.refreshEnvelope) {
    return { ok: false, code: "NO_REFRESH_TOKEN", error: "No Google refresh token stored for this workspace." };
  }
  const clientId = (env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (env.GOOGLE_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) {
    return { ok: false, code: "CONFIGURATION_REQUIRED", error: "Google OAuth app credentials missing." };
  }

  const refreshToken = decryptCredentialVersioned(rec.refreshEnvelope, env);
  const fetchFn = input.fetchFn ?? fetch;
  const res = await fetchFn("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }).toString(),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    return { ok: false, code: `GOOGLE_REFRESH_HTTP_${res.status}`, error: `Token refresh failed (${res.status}).` };
  }
  const tok = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (!tok.access_token) {
    return { ok: false, code: "MISSING_ACCESS_TOKEN", error: "Google refresh did not return access_token." };
  }
  const nowMs = input.nowMs ?? Date.now();
  const accessEnc = encryptCredentialVersioned(tok.access_token, env);
  const refreshEnc = tok.refresh_token ? encryptCredentialVersioned(tok.refresh_token, env).envelope : rec.refreshEnvelope;
  const expiresAtMs = nowMs + Math.max(60, tok.expires_in ?? 3600) * 1000;

  await store.put<EncryptedGoogleCredential>(input.workspaceId, "encryptedCredentials", {
    ...rec,
    accessEnvelope: accessEnc.envelope,
    refreshEnvelope: refreshEnc,
    expiresAtMs,
    keyId: accessEnc.keyId,
    ephemeralKeyUsed: accessEnc.ephemeralKeyUsed,
  });

  return { ok: true, accessToken: tok.access_token, expiresAt: new Date(expiresAtMs).toISOString() };
}

export async function getStoredGoogleAccessToken(
  input: { workspaceId: string; fetchFn?: FetchLike; nowMs?: number },
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string | null> {
  const rec = await store.get<EncryptedGoogleCredential>(input.workspaceId, "encryptedCredentials", GOOGLE_CRED_ID);
  if (!rec || !rec.accessEnvelope) return null;
  const nowMs = input.nowMs ?? Date.now();
  if (rec.expiresAtMs > nowMs + 60_000) {
    try {
      return decryptCredentialVersioned(rec.accessEnvelope, env);
    } catch {
      return null;
    }
  }
  const refreshed = await refreshGoogleWorkspaceToken(input, store, env);
  return refreshed.ok ? refreshed.accessToken ?? null : null;
}

export async function getGoogleOAuthConnectionStatus(
  workspaceId: string,
  store: V29DurableEnterpriseStore = defaultV29Store,
  env: NodeJS.ProcessEnv = process.env,
) {
  const cfg = getGoogleWorkspaceOAuthConfig(env);
  const rec = await store.get<EncryptedGoogleCredential>(workspaceId, "encryptedCredentials", GOOGLE_CRED_ID);
  const connected = Boolean(cfg.configured && rec && rec.accessEnvelope);
  return {
    ...cfg,
    status: (connected ? "CONNECTED" : "CONFIGURATION_REQUIRED") as GoogleAdapterStatus,
    connected,
    hasRefreshToken: Boolean(rec?.refreshEnvelope),
    expiresAt: rec?.expiresAtMs ? new Date(rec.expiresAtMs).toISOString() : null,
    connectedEmail: rec?.connectedEmail ?? null,
    keyId: rec?.keyId ?? null,
    ephemeralKeyUsed: Boolean(rec?.ephemeralKeyUsed),
  };
}

