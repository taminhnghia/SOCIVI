/**
 * SocialFlow SF-MP02 — Bulk Content Import Center.
 * Supports XLSX, CSV, JSON, TXT, Markdown, ZIP (base64), downloadable CSV template,
 * content code detection, media matching, partial import, dedup, rollback & history.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Download, RotateCcw, Upload, FileSpreadsheet, AlertCircle, CheckCircle2 } from "lucide-react";

interface ImportBatch {
  batchId: string;
  sourceType: string;
  fileName: string;
  totalRows: number;
  importedCount: number;
  duplicateCount: number;
  errorCount: number;
  errors: Array<{ row: number; message: string }>;
  rolledBack: boolean;
  createdAt: string;
}

export function BulkImportCenter({
  workspaceId,
  lang,
  onImported,
}: {
  workspaceId: string;
  lang: "vi" | "en";
  onImported?: () => void;
}) {
  const [sourceType, setSourceType] = useState<"csv" | "xlsx" | "json" | "txt" | "markdown" | "zip">("csv");
  const [fileName, setFileName] = useState("content-plan.csv");
  const [rawText, setRawText] = useState("");
  const [allowPartial, setAllowPartial] = useState(true);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [batches, setBatches] = useState<ImportBatch[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const loadHistory = useCallback(async () => {
    const res = await fetch("/api/platform/import/history", {
      headers: { "x-workspace-id": workspaceId },
    });
    const json = (await res.json()) as { batches?: ImportBatch[] };
    setBatches(json.batches ?? []);
  }, [workspaceId]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const detectSourceType = (name: string): typeof sourceType => {
    const lower = name.toLowerCase();
    if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) return "xlsx";
    if (lower.endsWith(".json")) return "json";
    if (lower.endsWith(".zip")) return "zip";
    if (lower.endsWith(".md") || lower.endsWith(".markdown")) return "markdown";
    if (lower.endsWith(".txt")) return "txt";
    return "csv";
  };

  const runImport = async (payload: {
    sourceType: typeof sourceType;
    fileName: string;
    rawText?: string;
    base64Data?: string;
  }) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/platform/import/run", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
        body: JSON.stringify({ ...payload, allowPartial, skipDuplicates }),
      });
      const json = (await res.json()) as { batch?: ImportBatch; error?: string };
      if (!res.ok || !json.batch) {
        setFeedback({ kind: "err", text: json.error || "Import failed" });
        return;
      }
      setFeedback({
        kind: "ok",
        text: `${lang === "vi" ? "Hoàn tất import" : "Import done"}: ${json.batch.importedCount}/${json.batch.totalRows} · dup ${json.batch.duplicateCount} · err ${json.batch.errorCount}`,
      });
      await loadHistory();
      onImported?.();
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const detected = detectSourceType(file.name);
    setSourceType(detected);
    setFileName(file.name);

    const reader = new FileReader();
    if (detected === "xlsx" || detected === "zip") {
      reader.onload = () => {
        const result = String(reader.result || "");
        const base64 = result.includes(",") ? result.split(",")[1] : result;
        void runImport({ sourceType: detected, fileName: file.name, base64Data: base64 });
      };
      reader.readAsDataURL(file);
    } else {
      reader.onload = () => {
        const text = String(reader.result || "");
        setRawText(text);
        void runImport({ sourceType: detected, fileName: file.name, rawText: text });
      };
      reader.readAsText(file);
    }
    e.target.value = "";
  };

  const handleRollback = async (batchId: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/platform/import/${batchId}/rollback`, {
        method: "POST",
        headers: { "x-workspace-id": workspaceId },
      });
      if (res.ok) {
        setFeedback({ kind: "ok", text: lang === "vi" ? `Đã hoàn tác batch ${batchId}.` : `Rolled back ${batchId}.` });
        await loadHistory();
        onImported?.();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {lang === "vi" ? "Trung tâm Import nội dung hàng loạt" : "Bulk Content Import Center"}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              XLSX · CSV · JSON · TXT · Markdown · ZIP — auto-detect CJ001 / RWM001 / RCF001 / NX001 / J001 / RB001
            </p>
          </div>
          <a
            href="/api/platform/import/template"
            className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 self-start"
          >
            <Download className="w-3.5 h-3.5" />
            {lang === "vi" ? "Tải mẫu CSV" : "Download CSV Template"}
          </a>
        </div>

        <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-6 cursor-pointer bg-slate-50/70 transition-colors">
          <Upload className="w-6 h-6 text-blue-600" />
          <div className="text-xs font-semibold text-slate-800">
            {lang === "vi" ? "Chọn file để import ngay (.xlsx, .csv, .json, .txt, .md, .zip)" : "Select file to import (.xlsx, .csv, .json, .txt, .md, .zip)"}
          </div>
          <input
            type="file"
            accept=".xlsx,.xls,.csv,.json,.txt,.md,.markdown,.zip"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-700">
            <input
              type="checkbox"
              checked={allowPartial}
              onChange={(e) => setAllowPartial(e.target.checked)}
              className="rounded"
            />
            {lang === "vi" ? "Cho phép import một phần (bỏ qua dòng lỗi)" : "Allow partial import (skip invalid rows)"}
          </label>
          <label className="inline-flex items-center gap-2 text-slate-700">
            <input
              type="checkbox"
              checked={skipDuplicates}
              onChange={(e) => setSkipDuplicates(e.target.checked)}
              className="rounded"
            />
            {lang === "vi" ? "Tự bỏ qua trùng lặp mã nội dung" : "Skip duplicate content codes"}
          </label>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as typeof sourceType)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="csv">CSV</option>
              <option value="json">JSON</option>
              <option value="txt">TXT</option>
              <option value="markdown">Markdown</option>
            </select>
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 flex-1 min-w-[160px]"
            />
            <button
              type="button"
              disabled={busy || !rawText.trim()}
              onClick={() => void runImport({ sourceType, fileName, rawText })}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {lang === "vi" ? "Import văn bản" : "Import Text"}
            </button>
          </div>
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={
              lang === "vi"
                ? "Dán CSV/JSON/Markdown trực tiếp tại đây..."
                : "Paste CSV, JSON, or Markdown content directly here..."
            }
            className="w-full p-3 text-xs font-mono rounded-xl border border-slate-200 bg-slate-50"
          />
        </div>

        {feedback && (
          <div
            className={`px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 ${
              feedback.kind === "ok"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-800 border border-rose-200"
            }`}
          >
            {feedback.kind === "ok" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {feedback.text}
          </div>
        )}
      </div>

      {/* Import History */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h4 className="text-sm font-bold text-slate-900">
          {lang === "vi" ? "Lịch sử Import" : "Import History"} ({batches.length})
        </h4>
        {batches.length === 0 ? (
          <div className="text-xs text-slate-500 py-4 text-center">
            {lang === "vi" ? "Chưa có lần import nào." : "No import batches yet."}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {batches.map((b) => (
              <div key={b.batchId} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">
                    {b.fileName} <span className="font-mono text-slate-400">({b.sourceType.toUpperCase()})</span>
                    {b.rolledBack && <span className="ml-2 text-amber-700 font-semibold">[ROLLED BACK]</span>}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Total: {b.totalRows} · Imported: {b.importedCount} · Duplicate: {b.duplicateCount} · Errors: {b.errorCount}
                  </div>
                  {b.errors.length > 0 && (
                    <div className="text-[11px] text-rose-600 mt-0.5">
                      Row {b.errors[0].row}: {b.errors[0].message}
                    </div>
                  )}
                </div>
                {!b.rolledBack && b.importedCount > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRollback(b.batchId)}
                    className="px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 font-semibold inline-flex items-center gap-1 self-start sm:self-center"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Rollback
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
