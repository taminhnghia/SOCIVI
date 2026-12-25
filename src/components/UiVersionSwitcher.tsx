/**
 * SOCIVI MP161 — Shared Interface Version Switcher.
 * Switches smoothly between Classic Workspace (/) and New Social Workspace (/v2)
 * without requiring re-login, while preserving equivalent page context.
 */
import React from "react";
import { ArrowLeftRight } from "lucide-react";
import type { UiVersion } from "../config/uiVersionRouting";

interface UiVersionSwitcherProps {
  currentVersion: UiVersion;
  v2Enabled: boolean;
  lang: "vi" | "en";
  onSwitch: (target: UiVersion) => void;
  compact?: boolean;
}

export const UiVersionSwitcher: React.FC<UiVersionSwitcherProps> = ({
  currentVersion,
  v2Enabled,
  lang,
  onSwitch,
  compact = false,
}) => {
  if (!v2Enabled && currentVersion === "classic") {
    return null;
  }

  const nextTarget: UiVersion = currentVersion === "classic" ? "v2" : "classic";

  const label =
    currentVersion === "classic"
      ? compact
        ? lang === "vi"
          ? "Mở V2"
          : "Try V2"
        : lang === "vi"
          ? "New Social Workspace"
          : "New Social Workspace"
      : compact
        ? "Classic"
        : lang === "vi"
          ? "Classic Workspace"
          : "Classic Workspace";

  return (
    <button
      type="button"
      onClick={() => onSwitch(nextTarget)}
      data-testid="ui-version-switcher"
      aria-label={
        currentVersion === "classic"
          ? lang === "vi"
            ? "Chuyển sang New Social Workspace (/v2)"
            : "Switch to New Social Workspace (/v2)"
          : lang === "vi"
            ? "Quay lại Classic Workspace (/)"
            : "Switch back to Classic Workspace (/)"
      }
      className={
        currentVersion === "classic"
          ? "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#101C35] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors"
          : "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#101C35] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors"
      }
    >
      <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-[#6366F1]" />
      <span>{label}</span>
    </button>
  );
};
