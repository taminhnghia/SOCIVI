/**
 * SOCIVI V2.8.0-rc.1 — Secure Spreadsheet Utility (MP86).
 * Replaces vulnerable xlsx@0.18.5 with maintained ExcelJS + safe RFC-4180 CSV parser.
 * Never evaluates spreadsheet formulas or executes embedded macros.
 */
import ExcelJS from "exceljs";

export interface SpreadsheetSheetInput {
  name: string;
  rows: Array<Record<string, unknown>>;
}

function sanitizeSheetName(name: string): string {
  const cleaned = String(name || "Sheet1").replace(/[\\/*?:[\]]/g, "_").trim();
  return (cleaned || "Sheet1").slice(0, 31);
}

function cellValueToPrimitive(value: unknown): unknown {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    const obj = value as { text?: unknown; result?: unknown; richText?: Array<{ text?: string }> };
    if (Array.isArray(obj.richText)) {
      return obj.richText.map((part) => String(part?.text ?? "")).join("");
    }
    if (obj.result !== undefined) return cellValueToPrimitive(obj.result);
    if (obj.text !== undefined) return String(obj.text);
    return JSON.stringify(obj);
  }
  return value;
}

/**
 * Download an .xlsx workbook containing one or more sheets using ExcelJS.
 */
export async function downloadWorkbookXlsx(
  filename: string,
  sheets: SpreadsheetSheetInput[],
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SOCIVI";
  workbook.created = new Date();

  for (const sheet of sheets) {
    const ws = workbook.addWorksheet(sanitizeSheetName(sheet.name));
    const rows = sheet.rows ?? [];
    if (rows.length > 0) {
      const headers = Array.from(
        rows.reduce((set, row) => {
          for (const key of Object.keys(row)) set.add(key);
          return set;
        }, new Set<string>()),
      );
      ws.columns = headers.map((h) => ({ header: h, key: h, width: Math.min(48, Math.max(14, h.length + 4)) }));
      for (const row of rows) {
        const clean: Record<string, unknown> = {};
        for (const h of headers) {
          const val = row[h];
          clean[h] = val === undefined || val === null ? "" : val;
        }
        ws.addRow(clean);
      }
      ws.getRow(1).font = { bold: true };
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * RFC-4180 CSV parser supporting quoted fields, escaped quotes, and CRLF/LF newlines.
 */
export function parseCsvRows(csvText: string): Array<Record<string, unknown>> {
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
    const record: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      record[h] = (cells[idx] ?? "").trim();
    });
    return record;
  });
}

/**
 * Read rows from a browser File (.xlsx or .csv) using ExcelJS / safe CSV parser.
 */
export async function readSpreadsheetFileRows(file: File): Promise<Array<Record<string, unknown>>> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".csv") || file.type === "text/csv") {
    return parseCsvRows(await file.text());
  }

  const workbook = new ExcelJS.Workbook();
  const buffer = await file.arrayBuffer();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];

  const headerRow = sheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(cellValueToPrimitive(cell.value) ?? "").trim() || `column_${colNumber}`;
  });
  if (headers.length === 0) return [];

  const rows: Array<Record<string, unknown>> = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const rec: Record<string, unknown> = {};
    let hasValue = false;
    for (let col = 1; col < headers.length; col += 1) {
      const key = headers[col];
      if (!key) continue;
      const val = cellValueToPrimitive(row.getCell(col).value);
      rec[key] = val;
      if (String(val ?? "").trim() !== "") hasValue = true;
    }
    if (hasValue) rows.push(rec);
  });
  return rows;
}
