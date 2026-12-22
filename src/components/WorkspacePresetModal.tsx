import React, { useEffect, useState } from "react";
import { CheckCircle2, Film, Layers, SlidersHorizontal, Store, Warehouse, X } from "lucide-react";
import type { Language } from "../types/app";
import {
  applyWorkspacePreset,
  loadWorkspacePresetId,
  WORKSPACE_PRESETS,
  type WorkspacePresetId,
  type WorkspacePresetMeta,
} from "../utils/workspacePresets";

interface WorkspacePresetModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
  onApplied?: (meta: WorkspacePresetMeta) => void;
}

const PRESET_ICONS: Record<WorkspacePresetId, React.ElementType> = {
  retail: Store,
  wholesale: Warehouse,
  creator: Film,
  full: Layers,
};

export function WorkspacePresetModal({
  open,
  lang,
  onClose,
  onApplied,
}: WorkspacePresetModalProps) {
  const [selected, setSelected] = useState<WorkspacePresetId>(() => loadWorkspacePresetId());

  useEffect(() => {
    if (open) setSelected(loadWorkspacePresetId());
  }, [open]);

  if (!open) return null;

  const handleSelect = (id: WorkspacePresetId) => {
    setSelected(id);
    const meta = applyWorkspacePreset(id);
    onApplied?.(meta);
    onClose();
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
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {lang === "vi" ? "Chế Độ Gọn Theo Vai Trò / Ngành" : "Focused Workspace Mode"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {lang === "vi"
                  ? "Tự ghim sẵn đúng 6–8 công cụ dùng mỗi ngày và ẩn bớt tab phụ để thao tác nhanh gấp 3 lần."
                  : "Auto-pin daily essentials and tuck away secondary tabs for a cleaner workflow."}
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

        <div className="p-5 space-y-3">
          {WORKSPACE_PRESETS.map((preset) => {
            const Icon = PRESET_ICONS[preset.id];
            const active = selected === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelect(preset.id)}
                className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 ${
                  active
                    ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/30"
                    : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    active
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {lang === "vi" ? preset.nameVi : preset.nameEn}
                    </span>
                    {active && <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {lang === "vi" ? preset.taglineVi : preset.taglineEn}
                  </p>
                </div>
              </button>
            );
          })}
          <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
            {lang === "vi"
              ? "Lưu ý: Không hề xóa tính năng nào — bạn luôn có thể bấm nút \"Tất cả\" trên thanh tab bất kỳ lúc nào."
              : "Note: Nothing is removed — you can always click \"All\" on any tab bar."}
          </p>
        </div>
      </div>
    </div>
  );
}
