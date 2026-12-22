import React, { useEffect, useMemo, useState } from "react";
import { Star } from "lucide-react";
import type { Language, NavSection } from "../types/app";
import {
  loadPinnedToolIds,
  PINNED_TOOLS_EVENT,
  togglePinnedToolId,
} from "../utils/pinnedTools";
import {
  getWorkspacePresetMeta,
  loadWorkspacePresetId,
  WORKSPACE_PRESET_EVENT,
} from "../utils/workspacePresets";

export interface GroupedTabItem {
  id: string;
  label: string;
  groupId: string;
  icon?: React.ElementType;
}

export interface TabGroupMeta {
  id: string;
  labelVi: string;
  labelEn: string;
}

interface GroupedTabBarProps {
  lang: Language;
  section: NavSection;
  groups: TabGroupMeta[];
  tabs: GroupedTabItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
}

export function GroupedTabBar({
  lang,
  section,
  groups,
  tabs,
  activeTab,
  onSelectTab,
}: GroupedTabBarProps) {
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => loadPinnedToolIds());
  const [selectedGroup, setSelectedGroup] = useState<string>(() =>
    getWorkspacePresetMeta(loadWorkspacePresetId()).focusPinnedByDefault ? "pinned" : "all",
  );

  useEffect(() => {
    const syncPins = () => setPinnedIds(loadPinnedToolIds());
    const syncPreset = () => {
      const meta = getWorkspacePresetMeta(loadWorkspacePresetId());
      setSelectedGroup(meta.focusPinnedByDefault ? "pinned" : "all");
    };
    window.addEventListener(PINNED_TOOLS_EVENT, syncPins);
    window.addEventListener(WORKSPACE_PRESET_EVENT, syncPreset);
    return () => {
      window.removeEventListener(PINNED_TOOLS_EVENT, syncPins);
      window.removeEventListener(WORKSPACE_PRESET_EVENT, syncPreset);
    };
  }, []);

  const sectionPinnedTabIds = useMemo(() => {
    const prefix = `${section}:`;
    return new Set(
      pinnedIds.filter((x) => x.startsWith(prefix)).map((x) => x.slice(prefix.length)),
    );
  }, [pinnedIds, section]);

  const activeFullId = `${section}:${activeTab}`;
  const isActivePinned = pinnedIds.includes(activeFullId);

  const visibleTabs = useMemo(() => {
    if (selectedGroup === "pinned") {
      const pinnedList = tabs.filter((t) => sectionPinnedTabIds.has(t.id) || t.id === activeTab);
      return pinnedList.length > 0 ? pinnedList : tabs.slice(0, 5);
    }
    if (selectedGroup === "all") {
      // Float pinned tabs to the front for quick thumb reach
      return [...tabs].sort((a, b) => {
        const ap = sectionPinnedTabIds.has(a.id) ? 0 : 1;
        const bp = sectionPinnedTabIds.has(b.id) ? 0 : 1;
        return ap - bp;
      });
    }
    return tabs.filter((t) => t.groupId === selectedGroup || t.id === activeTab);
  }, [tabs, selectedGroup, sectionPinnedTabIds, activeTab]);

  return (
    <div className="space-y-2">
      {/* Row 1: Compact Category Filter + Pin Current Tool */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar mobile-scroll-tabs min-w-0">
          <button
            type="button"
            onClick={() => setSelectedGroup("all")}
            className={`min-h-[34px] px-2.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              selectedGroup === "all"
                ? "bg-slate-900 dark:bg-blue-600 text-white"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            {lang === "vi" ? `Tất cả (${tabs.length})` : `All (${tabs.length})`}
          </button>
          <button
            type="button"
            onClick={() => setSelectedGroup("pinned")}
            className={`min-h-[34px] inline-flex items-center gap-1 px-2.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              selectedGroup === "pinned"
                ? "bg-amber-600 text-white"
                : "text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40"
            }`}
          >
            <Star className="w-3 h-3 fill-current" />
            <span>
              {lang === "vi"
                ? `Đã ghim (${sectionPinnedTabIds.size})`
                : `Pinned (${sectionPinnedTabIds.size})`}
            </span>
          </button>
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedGroup(g.id)}
              className={`min-h-[34px] px-2.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedGroup === g.id
                  ? "bg-slate-900 dark:bg-blue-600 text-white"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {lang === "vi" ? g.labelVi : g.labelEn}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setPinnedIds(togglePinnedToolId(activeFullId))}
          title={isActivePinned ? "Bỏ ghim công cụ này" : "Ghim công cụ này lên đầu"}
          className={`min-h-[34px] inline-flex items-center gap-1 px-2.5 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
            isActivePinned
              ? "border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300"
              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          }`}
        >
          <Star className={`w-3 h-3 ${isActivePinned ? "fill-amber-500 text-amber-500" : ""}`} />
          <span className="hidden sm:inline">
            {isActivePinned
              ? lang === "vi"
                ? "Đang ghim"
                : "Pinned"
              : lang === "vi"
                ? "Ghim tab này"
                : "Pin tab"}
          </span>
        </button>
      </div>

      {/* Row 2: Filtered Tool Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl overflow-x-auto no-scrollbar mobile-scroll-tabs">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const pinned = sectionPinnedTabIds.has(tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? "bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
              <span>{tab.label}</span>
              {pinned && (
                <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500 shrink-0" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
