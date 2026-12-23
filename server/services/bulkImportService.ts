/**
 * SocialFlow SF-MP02 — Bulk Content Import Service.
 * Supports XLSX, CSV, JSON, TXT, Markdown, and ZIP content packages (via fflate).
 * Features:
 * - Automatic content ID detection (CJ001, RWM001, RCF001, NX001, J001, RB001, etc.).
 * - Automatic media filename matching against workspace Media Library.
 * - Duplicate detection, error reporting, partial import, rollback by batchId, templates.
 */
import ExcelJS from "exceljs";
import { unzipSync, strFromU8 } from "fflate";
import crypto from "crypto";
import {
  defaultPlatformStore,
  type ContentMasterItem,
  type ImportBatchRecord,
  WorkspacePlatformStore,
} from "../persistence/workspacePlatformStore";

export const DEFAULT_CONTENT_CODE_REGEX = /(?:^|[^A-Z0-9])([A-Z]{1,4}\d{3,5})(?=[^A-Z0-9]|$)/i;

export interface ParsedImportRow {
  rowNumber: number;
  contentCode: string;
  brandId: string;
  campaign: string;
  series: string;
  pillar: string;
  title: string;
  captionVi: string;
  captionEn: string;
  imagePrompt: string;
  videoPrompt: string;
  mediaFilenames: string[];
  targetChannels: string[];
  scheduledAt: string | null;
}

export function detectContentCode(text: string, pattern = DEFAULT_CONTENT_CODE_REGEX): string | null {
  const m = String(text || "").match(pattern);
  return m ? m[1].toUpperCase() : null;
}

function normalizeColumnMap(raw: Record<string, unknown>, rowIndex: number, customMap?: Record<string, string>): ParsedImportRow {
  const get = (keys: string[], mapKey?: string): string => {
    if (mapKey && customMap?.[mapKey] && raw[customMap[mapKey]] !== undefined) {
      return String(raw[customMap[mapKey]] ?? "").trim();
    }
    for (const k of keys) {
      for (const rk of Object.keys(raw)) {
        if (rk.toLowerCase().replace(/[\s_-]/g, "") === k.toLowerCase().replace(/[\s_-]/g, "")) {
          return String(raw[rk] ?? "").trim();
        }
      }
    }
    return "";
  };

  const title = get(["title", "tieude", "name", "topic"], "title");
  const rawCode = get(["contentcode", "contentid", "code", "id", "ma"], "contentCode");
  const detectedCode = rawCode || detectContentCode(title) || `IMP${String(rowIndex + 1).padStart(3, "0")}`;
  const mediaRaw = get(["media", "mediafilenames", "filename", "files", "image", "anh"], "mediaFilenames");
  const channelsRaw = get(["channels", "targetchannels", "platforms", "kenh"], "targetChannels");
  const scheduledRaw = get(["scheduledat", "schedule", "publishdate", "ngaydang", "date"], "scheduledAt");

  return {
    rowNumber: rowIndex + 1,
    contentCode: detectedCode.toUpperCase(),
    brandId: get(["brand", "brandid", "thuonghieu"], "brandId") || "default",
    campaign: get(["campaign", "chiendich"], "campaign") || "General",
    series: get(["series", "chuoibai"], "series") || "",
    pillar: get(["pillar", "contentpillar", "trucot"], "pillar") || "",
    title,
    captionVi: get(["captionvi", "caption", "noidungvi", "vi"], "captionVi"),
    captionEn: get(["captionen", "englishcaption", "noidungen", "en"], "captionEn"),
    imagePrompt: get(["imageprompt", "promptanh"], "imagePrompt"),
    videoPrompt: get(["videoprompt", "promptvideo"], "videoPrompt"),
    mediaFilenames: mediaRaw ? mediaRaw.split(/[;,|]/).map((s) => s.trim()).filter(Boolean) : [],
    targetChannels: channelsRaw
      ? channelsRaw.split(/[;,|]/).map((s) => s.trim()).filter(Boolean)
      : ["facebook_pages"],
    scheduledAt: scheduledRaw || null,
  };
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

export function parseCsvRowsSafe(csvText: string): Array<Record<string, unknown>> {
  const text = String(csvText || "").replace(/^\uFEFF/, "");
  if (!text.trim()) return [];
  const matrix: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      row.push(field);
      matrix.push(row);
      row = [];
      field = "";
      if (text[i + 1] === "\n") i += 1;
    } else if (ch === "\n") {
      row.push(field);
      matrix.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    matrix.push(row);
  }
  const nonEmpty = matrix.filter((r) => r.some((cell) => cell.trim() !== ""));
  if (nonEmpty.length < 2) return [];
  const headers = nonEmpty[0].map((h, idx) => h.trim() || `column_${idx + 1}`);
  return nonEmpty.slice(1).map((cells) => {
    const rec: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      rec[h] = (cells[idx] ?? "").trim();
    });
    return rec;
  });
}

function columnLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i += 1) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

/**
 * Synchronous, zip-safe XLSX first-sheet parser powered by fflate (zero SheetJS dependency).
 */
function parseXlsxBufferSync(buf: Buffer): Array<Record<string, unknown>> {
  const files = unzipSync(new Uint8Array(buf));
  const sharedStringsXml = files["xl/sharedStrings.xml"] ? strFromU8(files["xl/sharedStrings.xml"]) : "";
  const sharedStrings: string[] = [];
  for (const match of sharedStringsXml.matchAll(/<si[\s\S]*?<\/si>/g)) {
    const textParts = Array.from(match[0].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)).map((m) =>
      decodeXmlEntities(m[1] || ""),
    );
    sharedStrings.push(textParts.join(""));
  }

  const sheetKey =
    Object.keys(files)
      .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
      .sort()[0] || "xl/worksheets/sheet1.xml";
  if (!files[sheetKey]) return [];
  const sheetXml = strFromU8(files[sheetKey]);

  const grid: string[][] = [];
  for (const rowMatch of sheetXml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    for (const cellMatch of rowMatch[1].matchAll(/<c\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cellMatch[1] || "";
      const body = cellMatch[2] || "";
      const refMatch = attrs.match(/r="([A-Z]+)\d+"/i);
      const colIdx = refMatch ? columnLettersToIndex(refMatch[1].toUpperCase()) : cells.length;
      const typeMatch = attrs.match(/t="([^"]+)"/);
      const cellType = typeMatch ? typeMatch[1] : "";
      let value = "";
      if (cellType === "inlineStr") {
        value = Array.from(body.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g))
          .map((m) => decodeXmlEntities(m[1] || ""))
          .join("");
      } else {
        const vMatch = body.match(/<v>([\s\S]*?)<\/v>/);
        const raw = vMatch ? decodeXmlEntities(vMatch[1]) : "";
        value = cellType === "s" ? sharedStrings[Number(raw)] ?? "" : raw;
      }
      cells[colIdx] = value.trim();
    }
    if (cells.some((c) => Boolean(c))) grid.push(cells);
  }
  if (grid.length < 2) return [];
  const headers = grid[0].map((h, i) => (h || "").trim() || `column_${i + 1}`);
  return grid.slice(1).map((cells) => {
    const rec: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      rec[h] = cells[i] ?? "";
    });
    return rec;
  });
}

/**
 * Full-featured async XLSX reader powered by ExcelJS.
 */
export async function parseXlsxRowsAsync(buffer: Buffer): Promise<Array<Record<string, unknown>>> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as Parameters<typeof wb.xlsx.load>[0]);
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const headers: string[] = [];
  ws.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(cell.text ?? "").trim() || `column_${colNumber}`;
  });
  const rows: Array<Record<string, unknown>> = [];
  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const rec: Record<string, unknown> = {};
    let hasData = false;
    for (let c = 1; c < headers.length; c += 1) {
      const key = headers[c];
      if (!key) continue;
      const val = row.getCell(c).text ?? "";
      rec[key] = val;
      if (val.trim()) hasData = true;
    }
    if (hasData) rows.push(rec);
  });
  return rows;
}

export function parseImportPayload(input: {
  sourceType: ImportBatchRecord["sourceType"];
  rawText?: string;
  base64Data?: string;
  columnMap?: Record<string, string>;
}): { rows: ParsedImportRow[]; zipMediaFiles: string[] } {
  const zipMediaFiles: string[] = [];

  if (input.sourceType === "xlsx" && input.base64Data) {
    const buf = Buffer.from(input.base64Data, "base64");
    const json = parseXlsxBufferSync(buf);
    return {
      rows: json.map((r, i) => normalizeColumnMap(r, i, input.columnMap)),
      zipMediaFiles,
    };
  }

  if (input.sourceType === "zip" && input.base64Data) {
    const buf = new Uint8Array(Buffer.from(input.base64Data, "base64"));
    const files = unzipSync(buf);
    const rows: ParsedImportRow[] = [];
    for (const [name, content] of Object.entries(files)) {
      const lower = name.toLowerCase();
      if (/\.(png|jpg|jpeg|webp|mp4|mov|mp3)$/.test(lower)) {
        zipMediaFiles.push(name.split("/").pop() || name);
      } else if (lower.endsWith(".csv")) {
        const sub = parseImportPayload({ sourceType: "csv", rawText: strFromU8(content), columnMap: input.columnMap });
        rows.push(...sub.rows);
      } else if (lower.endsWith(".json")) {
        const sub = parseImportPayload({ sourceType: "json", rawText: strFromU8(content), columnMap: input.columnMap });
        rows.push(...sub.rows);
      }
    }
    return { rows, zipMediaFiles };
  }

  const text = String(input.rawText || "").trim();
  if (!text) return { rows: [], zipMediaFiles };

  if (input.sourceType === "json") {
    const parsed = JSON.parse(text) as unknown;
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    return {
      rows: arr.map((r, i) => normalizeColumnMap((r ?? {}) as Record<string, unknown>, i, input.columnMap)),
      zipMediaFiles,
    };
  }

  if (input.sourceType === "csv" || input.sourceType === "google_sheets") {
    const json = parseCsvRowsSafe(text);
    return {
      rows: json.map((r, i) => normalizeColumnMap(r, i, input.columnMap)),
      zipMediaFiles,
    };
  }

  // TXT or Markdown: split on --- or double blank lines
  const blocks = text.split(/\n-{3,}\n|\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return {
    rows: blocks.map((block, idx) => {
      const lines = block.split("\n").map((l) => l.replace(/^#+\s*/, "").trim());
      const title = lines[0] || `Draft ${idx + 1}`;
      const captionVi = lines.slice(1).join("\n") || title;
      const code = detectContentCode(block) || `TXT${String(idx + 1).padStart(3, "0")}`;
      return normalizeColumnMap({ contentCode: code, title, captionVi }, idx, input.columnMap);
    }),
    zipMediaFiles,
  };
}

export function executeBulkImport(
  input: {
    workspaceId: string;
    sourceType: ImportBatchRecord["sourceType"];
    fileName: string;
    rawText?: string;
    base64Data?: string;
    columnMap?: Record<string, string>;
    allowPartial?: boolean;
    skipDuplicates?: boolean;
  },
  store: WorkspacePlatformStore = defaultPlatformStore,
): ImportBatchRecord {
  const bucket = store.ensureWorkspace(input.workspaceId);
  const { rows } = parseImportPayload(input);
  const batchId = `imp_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();

  const existingCodes = new Set(bucket.contentItems.map((c) => c.contentCode.toUpperCase()));
  const mediaByFilename = new Map(bucket.mediaAssets.map((m) => [m.filename.toLowerCase(), m]));

  const importedItemIds: string[] = [];
  const errors: Array<{ row: number; message: string }> = [];
  let duplicateCount = 0;

  for (const row of rows) {
    if (!row.title && !row.captionVi) {
      errors.push({ row: row.rowNumber, message: "Thiếu cả tiêu đề và nội dung tiếng Việt." });
      continue;
    }
    if (existingCodes.has(row.contentCode)) {
      duplicateCount += 1;
      if (input.skipDuplicates !== false) {
        errors.push({ row: row.rowNumber, message: `Trùng mã nội dung: ${row.contentCode}` });
        continue;
      }
    }
    existingCodes.add(row.contentCode);

    const matchedMediaIds: string[] = [];
    for (const fn of row.mediaFilenames) {
      const m = mediaByFilename.get(fn.toLowerCase());
      if (m) matchedMediaIds.push(m.assetId);
    }

    const id = `cnt_${row.contentCode}_${crypto.randomBytes(3).toString("hex")}`;
    const item: ContentMasterItem = {
      id,
      contentCode: row.contentCode,
      workspaceId: input.workspaceId,
      brandId: row.brandId,
      campaign: row.campaign,
      series: row.series,
      pillar: row.pillar,
      title: row.title || row.contentCode,
      captionVi: row.captionVi,
      captionEn: row.captionEn,
      otherLanguages: {},
      imagePrompt: row.imagePrompt,
      videoPrompt: row.videoPrompt,
      mediaFilenames: row.mediaFilenames,
      matchedMediaIds,
      targetChannels: row.targetChannels,
      scheduledAt: row.scheduledAt,
      timezone: bucket.settings.timezone,
      approvalStatus: "draft",
      publishStatus: row.scheduledAt ? "scheduled" : "unscheduled",
      externalPostIds: {},
      metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
      tags: row.series ? [row.series] : [],
      version: 1,
      versionHistory: [
        { version: 1, at: now, actor: "bulk_import", note: `Imported from ${input.fileName}`, snapshotTitle: row.title || row.contentCode },
      ],
      importBatchId: batchId,
      createdAt: now,
      updatedAt: now,
    };
    bucket.contentItems.unshift(item);
    importedItemIds.push(id);
    for (const mid of matchedMediaIds) {
      const asset = bucket.mediaAssets.find((a) => a.assetId === mid);
      if (asset && !asset.usedByContentIds.includes(id)) asset.usedByContentIds.push(id);
    }
  }

  const batch: ImportBatchRecord = {
    batchId,
    workspaceId: input.workspaceId,
    sourceType: input.sourceType,
    fileName: input.fileName,
    totalRows: rows.length,
    importedCount: importedItemIds.length,
    duplicateCount,
    errorCount: errors.length,
    importedItemIds,
    errors,
    rolledBack: false,
    createdAt: now,
  };
  bucket.importBatches.unshift(batch);
  store.appendAudit(input.workspaceId, "bulk_import", "import.executed", `${input.fileName}: ${importedItemIds.length}/${rows.length} imported`);
  store.persist();
  return batch;
}

export function rollbackImportBatch(
  workspaceId: string,
  batchId: string,
  store: WorkspacePlatformStore = defaultPlatformStore,
): ImportBatchRecord | null {
  const bucket = store.ensureWorkspace(workspaceId);
  const batch = bucket.importBatches.find((b) => b.batchId === batchId);
  if (!batch || batch.rolledBack) return batch ?? null;
  const toRemove = new Set(batch.importedItemIds);
  bucket.contentItems = bucket.contentItems.filter((item) => !toRemove.has(item.id));
  for (const asset of bucket.mediaAssets) {
    asset.usedByContentIds = asset.usedByContentIds.filter((id) => !toRemove.has(id));
  }
  batch.rolledBack = true;
  store.appendAudit(workspaceId, "bulk_import", "import.rolled_back", `Rolled back ${batchId} (${toRemove.size} items removed)`);
  store.persist();
  return batch;
}

export function buildCsvImportTemplate(): string {
  const header = "contentCode,brandId,campaign,series,pillar,title,captionVi,captionEn,imagePrompt,videoPrompt,mediaFilenames,targetChannels,scheduledAt";
  const sample = 'CJ001,roar-coffee,Launch Q1,ROAR Coffee Journey,Origin,"Hành trình hạt Arabica Cầu Đất","Khám phá vùng đất sương mù Cầu Đất nơi tạo nên hương vị thanh thoát.","Discover misty Cau Dat highlands where crisp floral notes begin.","Cau Dat coffee farm sunrise cinematic","Drone shot over coffee hills","CJ001.jpg","facebook_pages;instagram_professional","2026-12-25T09:00:00+07:00"';
  return `${header}\n${sample}\n`;
}
