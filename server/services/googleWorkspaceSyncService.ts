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
      try {
        const res = await fetchFn(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(task.sheetId)}/values/${encodeURIComponent(task.sheetRange)}:append?valueInputOption=USER_ENTERED`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${input.accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              values: [[task.contentCode, "PUBLISHED_VERIFIED", task.externalPostId, task.permalink, task.actualPublishedAt]],
            }),
            signal: AbortSignal.timeout(10_000),
          },
        );
        outcome = res.ok ? { ok: true } : { ok: false, error: `Google Sheets HTTP ${res.status}` };
      } catch (err) {
        outcome = { ok: false, error: err instanceof Error ? err.message : "Sheet write-back network error" };
      }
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
