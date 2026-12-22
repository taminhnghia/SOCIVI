import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HardDriveDownload,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import type { Language } from "../types/app";
import {
  applyBackupRestore,
  downloadAppBackupFile,
  getBackupHealth,
  parseBackupJson,
  type BackupHealthInfo,
  type ParsedBackupPreview,
} from "../utils/backupRestore";

interface BackupRestoreModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
  onRestored?: (count: number) => void;
}

export function BackupRestoreModal({
  open,
  lang,
  onClose,
  onRestored,
}: BackupRestoreModalProps) {
  const [health, setHealth] = useState<BackupHealthInfo>(() => getBackupHealth());
  const [preview, setPreview] = useState<ParsedBackupPreview | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setHealth(getBackupHealth());
    setPreview(null);
    setStatusMsg(null);
  }, [open]);

  if (!open) return null;

  const handleDownload = () => {
    const payload = downloadAppBackupFile();
    setHealth(getBackupHealth());
    setStatusMsg(
      lang === "vi"
        ? `Đã tải file sao lưu SocialFlow (${payload.keyCount} phân hệ, ${Math.max(1, Math.round(payload.totalBytes / 1024))} KB).`
        : `Downloaded backup (${payload.keyCount} modules).`,
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPreview(parseBackupJson(reader.result));
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = () => {
    if (!preview?.valid || !preview.data) return;
    const restoredCount = applyBackupRestore(preview.data);
    setHealth(getBackupHealth());
    setPreview(null);
    setStatusMsg(
      lang === "vi"
        ? `Đã khôi phục thành công ${restoredCount} phân hệ dữ liệu! Hệ thống sẽ tự làm mới sau 1 giây.`
        : `Restored ${restoredCount} data modules! Reloading...`,
    );
    onRestored?.(restoredCount);
    window.setTimeout(() => {
      window.location.reload();
    }, 1100);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <HardDriveDownload className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {lang === "vi" ? "Sao Lưu & Chuyển Máy 1-Chạm" : "1-Click Backup & Device Transfer"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {lang === "vi"
                  ? "Đóng gói toàn bộ dữ liệu sản xuất thành 1 file .JSON gọn nhẹ, không phụ thuộc server."
                  : "Export or restore all workspace modules in one portable .JSON file."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Health Summary */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === "vi" ? "Phân hệ đang lưu" : "Stored modules"}
              </div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {health.storedKeyCount}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === "vi" ? "Dung lượng ước tính" : "Est. size"}
              </div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {health.approxKb} KB
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === "vi" ? "Lần backup gần nhất" : "Last backup"}
              </div>
              <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
                {health.lastBackupAt
                  ? new Date(health.lastBackupAt).toLocaleDateString("vi-VN")
                  : lang === "vi"
                    ? "Chưa backup"
                    : "Never"}
              </div>
            </div>
          </div>

          {health.needsReminder && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                {lang === "vi"
                  ? "Khuyên dùng: Đã hơn 7 ngày (hoặc chưa từng) sao lưu file dự phòng. Hãy tải 1 bản về máy / Google Drive ngay để an toàn tuyệt đối."
                  : "Tip: It has been 7+ days since your last backup. Download a snapshot to keep your records safe."}
              </span>
            </div>
          )}

          {/* Export Action */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {lang === "vi" ? "1. Tải bản sao lưu toàn bộ app (.JSON)" : "1. Export Full Backup (.JSON)"}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === "vi"
                ? "Bao gồm: Brand Kit, Công nợ B2B, Lô cận date, Ca trực & KPI, Mega-Sale, Đơn hàng, Danh bạ, Kho sản phẩm & công cụ đã ghim."
                : "Includes Brand Kit, Receivables, Batches, Shifts & KPI, Orders, Catalog, and Pinned Tools."}
            </p>
            <button
              type="button"
              onClick={handleDownload}
              className="w-full min-h-[42px] px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>{lang === "vi" ? "Tải File Sao Lưu Ngay (.JSON)" : "Download Backup Now (.JSON)"}</span>
            </button>
          </div>

          {/* Import / Restore Action */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {lang === "vi" ? "2. Khôi phục / Chuyển dữ liệu sang máy này" : "2. Restore / Transfer to This Device"}
            </div>
            <label className="w-full min-h-[42px] px-4 border border-dashed border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              <span>{lang === "vi" ? "Chọn file SocialFlow_Backup_*.json" : "Choose Backup .json File"}</span>
              <input type="file" accept="application/json,.json" onChange={handleFileChange} className="hidden" />
            </label>

            {preview && !preview.valid && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                {preview.error}
              </div>
            )}

            {preview?.valid && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {lang === "vi"
                      ? `File hợp lệ: ${preview.keyCount} phân hệ (${preview.approxKb} KB) · Xuất lúc ${
                          preview.exportedAt
                            ? new Date(preview.exportedAt).toLocaleString("vi-VN")
                            : "không rõ"
                        }`
                      : `Valid backup: ${preview.keyCount} modules (${preview.approxKb} KB)`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleConfirmRestore}
                  className="w-full min-h-[40px] px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>
                    {lang === "vi"
                      ? "Xác Nhận Khôi Phục & Tải Lại App"
                      : "Confirm Restore & Reload"}
                  </span>
                </button>
              </div>
            )}
          </div>

          {statusMsg && (
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs font-medium text-blue-800 dark:text-blue-200">
              {statusMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
