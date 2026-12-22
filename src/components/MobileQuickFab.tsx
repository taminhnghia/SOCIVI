import React, { useState } from "react";
import {
  ClipboardCopy,
  FileBarChart2,
  Film,
  HardDriveDownload,
  Palette,
  Plus,
  Receipt,
  ShoppingBag,
  SlidersHorizontal,
  Wallet,
  X,
} from "lucide-react";
import type { Language, NavSection } from "../types/app";

interface MobileQuickFabProps {
  lang: Language;
  backupNeedsReminder?: boolean;
  onDeepJump: (section: NavSection, subTab?: string) => void;
  onOpenBrandKit: () => void;
  onOpenBackup: () => void;
  onOpenReport: () => void;
  onOpenCashbook: () => void;
  onOpenSnippets: () => void;
  onOpenPresets: () => void;
}

export function MobileQuickFab({
  lang,
  backupNeedsReminder,
  onDeepJump,
  onOpenBrandKit,
  onOpenBackup,
  onOpenReport,
  onOpenCashbook,
  onOpenSnippets,
  onOpenPresets,
}: MobileQuickFabProps) {
  const [open, setOpen] = useState(false);

  const actions = [
    {
      id: "order",
      label: lang === "vi" ? "Lên đơn & VietQR" : "New Order & VietQR",
      icon: ShoppingBag,
      tone: "bg-emerald-600 text-white",
      onClick: () => onDeepJump("network-crm", "orders"),
    },
    {
      id: "receivables",
      label: lang === "vi" ? "Ghi công nợ B2B" : "Log B2B Receivable",
      icon: Receipt,
      tone: "bg-amber-600 text-white",
      onClick: () => onDeepJump("network-crm", "b2b-receivables"),
    },
    {
      id: "video",
      label: lang === "vi" ? "Tạo Video / Ảnh nhanh" : "Quick Video Studio",
      icon: Film,
      tone: "bg-blue-600 text-white",
      onClick: () => onDeepJump("ai-studio", "video-studio"),
    },
    {
      id: "snippets",
      label: lang === "vi" ? "Mẫu Copy nhanh Zalo" : "Quick Copy Snippets",
      icon: ClipboardCopy,
      tone: "bg-sky-600 text-white",
      onClick: onOpenSnippets,
    },
    {
      id: "cashbook",
      label: lang === "vi" ? "Ghi Thu – Chi nhanh" : "Daily Cashbook",
      icon: Wallet,
      tone: "bg-emerald-700 text-white",
      onClick: onOpenCashbook,
    },
    {
      id: "presets",
      label: lang === "vi" ? "Chế độ gọn theo ngành" : "Workspace Preset",
      icon: SlidersHorizontal,
      tone: "bg-violet-600 text-white",
      onClick: onOpenPresets,
    },
    {
      id: "report",
      label: lang === "vi" ? "Báo cáo tuần / tháng" : "Weekly / Monthly Report",
      icon: FileBarChart2,
      tone: "bg-slate-900 dark:bg-indigo-600 text-white",
      onClick: onOpenReport,
    },
    {
      id: "brandkit",
      label: lang === "vi" ? "Brand Kit dùng chung" : "Shared Brand Kit",
      icon: Palette,
      tone: "bg-indigo-600 text-white",
      onClick: onOpenBrandKit,
    },
    {
      id: "backup",
      label: lang === "vi" ? "Sao lưu & Chuyển máy" : "Backup & Restore",
      icon: HardDriveDownload,
      tone: "bg-teal-600 text-white",
      onClick: onOpenBackup,
    },
  ];

  return (
    <div className="fixed bottom-[136px] right-4 lg:bottom-[74px] lg:right-5 z-40 flex flex-col items-end gap-2">
      {open && (
        <>
          <div
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px] z-0"
            onClick={() => setOpen(false)}
          />
          <div className="relative z-10 flex flex-col items-end gap-2 mb-1">
            {actions.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    item.onClick();
                  }}
                  className="min-h-[42px] pl-3.5 pr-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-2.5 text-xs font-semibold text-slate-900 dark:text-slate-100 transition-transform active:scale-[0.98]"
                >
                  <span className="whitespace-nowrap">{item.label}</span>
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${item.tone}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={lang === "vi" ? "Thao tác nhanh" : "Quick Actions"}
        title={lang === "vi" ? "Tạo nhanh & Tiện ích toàn app" : "Quick Actions"}
        className={`relative z-10 w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-all active:scale-95 ${
          open
            ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rotate-90"
            : "bg-blue-600 hover:bg-blue-700 text-white"
        }`}
      >
        {open ? <X className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
        {!open && backupNeedsReminder && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-400 ring-2 ring-white dark:ring-slate-900"
          />
        )}
      </button>
    </div>
  );
}
