import React from "react";
import type { Language } from "../types/app";

interface LangToggleProps {
  lang: Language;
  onChange: (next: Language) => void;
  size?: "sm" | "md";
  className?: string;
}

export function LangToggle({
  lang,
  onChange,
  size = "sm",
  className = "",
}: LangToggleProps) {
  const isSm = size === "sm";

  return (
    <div
      role="group"
      aria-label={lang === "vi" ? "Chọn ngôn ngữ" : "Select language"}
      className={`inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 shrink-0 ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange("vi")}
        aria-pressed={lang === "vi"}
        className={`${
          isSm ? "min-h-[30px] px-2.5 text-[11px]" : "min-h-[36px] px-3 text-xs"
        } font-semibold rounded-[9px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          lang === "vi"
            ? "bg-white dark:bg-slate-900 text-[#101C35] dark:text-white shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700"
            : "text-slate-500 dark:text-slate-400 hover:text-[#101C35] dark:hover:text-white"
        }`}
      >
        VI
      </button>
      <button
        type="button"
        onClick={() => onChange("en")}
        aria-pressed={lang === "en"}
        className={`${
          isSm ? "min-h-[30px] px-2.5 text-[11px]" : "min-h-[36px] px-3 text-xs"
        } font-semibold rounded-[9px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          lang === "en"
            ? "bg-white dark:bg-slate-900 text-[#101C35] dark:text-white shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700"
            : "text-slate-500 dark:text-slate-400 hover:text-[#101C35] dark:hover:text-white"
        }`}
      >
        EN
      </button>
    </div>
  );
}
