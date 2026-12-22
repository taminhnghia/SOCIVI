import React, { useRef, useState } from "react";
import { CheckCircle2, Download, HardDrive, RefreshCw, ShieldAlert, Upload } from "lucide-react";
import type { Language } from "../types/app";
import {
  applyVaultBackup,
  buildFullInternalVaultBackup,
  parseAndValidateVaultBackup,
  scanLocalVaultSummary,
  type FullVaultSnapshot,
} from "../utils/internalSuitePack3";

interface FullVaultBackupPanelProps {
  lang: Language;
}

function formatKb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function FullVaultBackupPanel({ lang }: FullVaultBackupPanelProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [summary, setSummary] = useState(() => scanLocalVaultSummary());
  const [pendingSnapshot, setPendingSnapshot] = useState<FullVaultSnapshot | null>(null);
  const [restoreMode, setRestoreMode] = useState<"merge" | "overwrite">("merge");
  const [statusMessage, setStatusMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const handleRefresh = () => {
    setSummary(scanLocalVaultSummary());
  };

  const handleExportAllJson = () => {
    const snap = buildFullInternalVaultBackup();
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `socialflow-full-vault-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMessage({
      kind: "ok",
      text: `Đã xuất file sao lưu toàn bộ ${snap.totalKeys} nhóm dữ liệu (${formatKb(snap.totalBytes)}) về máy!`,
    });
  };

  const handleSelectRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const text = await file.text();
    const checked = parseAndValidateVaultBackup(text);
    if (!checked.valid || !checked.snapshot) {
      setPendingSnapshot(null);
      setStatusMessage({ kind: "err", text: checked.error || "File sao lưu không hợp lệ." });
      return;
    }
    setPendingSnapshot(checked.snapshot);
    setStatusMessage(null);
  };

  const handleConfirmRestore = () => {
    if (!pendingSnapshot) return;
    const res = applyVaultBackup(pendingSnapshot, restoreMode);
    setPendingSnapshot(null);
    setSummary(scanLocalVaultSummary());
    setStatusMessage({
      kind: "ok",
      text: `Đã khôi phục ${res.restoredCount} nhóm dữ liệu (bỏ qua ${res.skippedCount} nhóm đã có). Tải lại trang để cập nhật toàn bộ giao diện.`,
    });
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi"
                ? "Trung Tâm Sao Lưu & Khôi Phục Toàn Bộ Dữ Liệu Nội Bộ (1 Chạm)"
                : "Full Local Vault Backup & Restore"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Đóng gói toàn bộ CRM, Đơn hàng, Kho Media, Hook, Vòng quay, Kịch bản Sales & Cấu hình thành 1 file .JSON an toàn 100% trên thiết bị.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Quét lại</span>
          </button>
          <button
            type="button"
            onClick={handleExportAllJson}
            className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất toàn bộ (.JSON)</span>
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Nhập file khôi phục</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleSelectRestoreFile(e)}
            className="hidden"
          />
        </div>
      </div>

      {/* Live Storage Breakdown by Module */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {summary.modules.map((m) => (
          <div
            key={m.moduleLabel}
            className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1"
          >
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
              {m.moduleLabel}
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              {m.keyCount} mục · {formatKb(m.sizeBytes)}
            </div>
          </div>
        ))}
      </div>

      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
        Tổng dung lượng dữ liệu nội bộ hiện tại: <strong className="text-slate-900 dark:text-white">{summary.totalKeys} nhóm dữ liệu · {formatKb(summary.totalBytes)}</strong>
      </div>

      {/* Restore Confirmation Preview Box */}
      {pendingSnapshot && (
        <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-3">
          <div className="text-xs font-semibold text-blue-900 dark:text-blue-200">
            Sẵn sàng khôi phục bản sao lưu ngày {new Date(pendingSnapshot.exportedAt).toLocaleString("vi-VN")} ({pendingSnapshot.totalKeys} nhóm dữ liệu · {formatKb(pendingSnapshot.totalBytes)})
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="vaultRestoreMode"
                checked={restoreMode === "merge"}
                onChange={() => setRestoreMode("merge")}
              />
              <span>Gộp an toàn (chỉ bổ sung mục chưa có)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="vaultRestoreMode"
                checked={restoreMode === "overwrite"}
                onChange={() => setRestoreMode("overwrite")}
              />
              <span>Ghi đè toàn bộ theo file sao lưu</span>
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleConfirmRestore}
              className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              Xác nhận khôi phục ngay
            </button>
            <button
              type="button"
              onClick={() => setPendingSnapshot(null)}
              className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Hủy
            </button>
          </div>
        </div>
      )}

      {statusMessage && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
            statusMessage.kind === "ok"
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
              : "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200"
          }`}
        >
          {statusMessage.kind === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0 text-red-600" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}
    </div>
  );
}
