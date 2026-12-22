/**
 * SocialFlow SF-MP02 — Unified 13-Section AI Social Automation Platform Shell.
 * Product: SocialFlow | Create. Automate. Publish. Convert.
 * Reuses V13GrowthHubView for Publish/Inbox/Commerce/Analytics to avoid duplication.
 */
import React, { Suspense, lazy, useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  Coffee,
  Database,
  FileSpreadsheet,
  Home,
  Image,
  Inbox,
  Layers,
  Palette,
  Send,
  Settings,
  ShoppingBag,
  Sparkles,
  Workflow,
  Search,
} from "lucide-react";
import { BulkImportCenter } from "./BulkImportCenter";
import { ContentMasterData, type PlatformContentItem } from "./ContentMasterData";
import { MediaLibraryView } from "./MediaLibraryView";
import { BrandCenterFactory } from "./BrandCenterFactory";
import { EcosystemIntegrationsView } from "./EcosystemIntegrationsView";

const VisualWorkflowStudio = lazy(() =>
  import("./VisualWorkflowStudio").then((m) => ({ default: m.VisualWorkflowStudio })),
);
const V13GrowthHubView = lazy(() =>
  import("../dashboard/V13GrowthHubView").then((m) => ({ default: m.V13GrowthHubView })),
);

type SectionId =
  | "home"
  | "publish"
  | "calendar"
  | "content"
  | "media"
  | "workflows"
  | "templates"
  | "inbox"
  | "commerce"
  | "analytics"
  | "integrations"
  | "brand"
  | "settings";

interface DiagnosticsPayload {
  version: string;
  workspaceId: string;
  executionMode: "DEMO" | "SANDBOX" | "LIVE";
  store: { backend: string; filePath?: string; lastPersistedAt?: string };
  featureFlags: Record<string, boolean>;
  counts: Record<string, number>;
  aiBudget: { monthlyBudgetUsd: number; usedUsd: number; callsCount: number };
  mediaQuota: { usedBytes: number; quotaBytes: number };
  workspaces: string[];
}

interface ExtendedProviderItem {
  id: string;
  displayName: string;
  officialApi?: string;
  configured?: boolean;
  effectiveStatus?: string;
  tier?: string;
}

const SECTIONS: Array<{ id: SectionId; vi: string; en: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "home", vi: "Trang chủ", en: "Home", icon: Home },
  { id: "publish", vi: "Xuất bản", en: "Publish", icon: Send },
  { id: "calendar", vi: "Lịch nội dung", en: "Calendar", icon: CalendarDays },
  { id: "content", vi: "Kho nội dung", en: "Content", icon: Database },
  { id: "media", vi: "Media", en: "Media", icon: Image },
  { id: "workflows", vi: "Workflows", en: "Workflows", icon: Workflow },
  { id: "templates", vi: "Templates", en: "Templates", icon: Sparkles },
  { id: "inbox", vi: "Hộp thư", en: "Inbox", icon: Inbox },
  { id: "commerce", vi: "Bán hàng", en: "Commerce", icon: ShoppingBag },
  { id: "analytics", vi: "Phân tích", en: "Analytics", icon: BarChart3 },
  { id: "integrations", vi: "Hệ sinh thái", en: "Integrations", icon: Layers },
  { id: "brand", vi: "Brand Center", en: "Brand Center", icon: Palette },
  { id: "settings", vi: "Cài đặt", en: "Settings", icon: Settings },
];

export function SocialFlowPlatformHub({ lang = "vi" }: { lang?: "vi" | "en" }) {
  const [section, setSection] = useState<SectionId>("home");
  const [workspaceId, setWorkspaceId] = useState<string>("roar-coffee-pilot");
  const [diagnostics, setDiagnostics] = useState<DiagnosticsPayload | null>(null);
  const [contentItems, setContentItems] = useState<PlatformContentItem[]>([]);
  const [providers, setProviders] = useState<ExtendedProviderItem[]>([]);
  const [showImport, setShowImport] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [modeBusy, setModeBusy] = useState(false);

  const loadWorkspace = useCallback(async () => {
    const headers = { "x-workspace-id": workspaceId };
    const [diagRes, cntRes, provRes] = await Promise.all([
      fetch("/api/platform/diagnostics", { headers }),
      fetch("/api/platform/content", { headers }),
      fetch("/api/platform/providers", { headers }),
    ]);
    const diagJson = (await diagRes.json()) as DiagnosticsPayload;
    const cntJson = (await cntRes.json()) as { items?: PlatformContentItem[] };
    const provJson = (await provRes.json()) as {
      core?: ExtendedProviderItem[];
      extended?: ExtendedProviderItem[];
      providers?: ExtendedProviderItem[];
    };
    setDiagnostics(diagJson);
    setContentItems(cntJson.items ?? []);
    setProviders(
      provJson.providers ?? [...(provJson.core ?? []), ...(provJson.extended ?? [])],
    );
  }, [workspaceId]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const executionMode = diagnostics?.executionMode ?? "DEMO";

  const changeMode = async (nextMode: "DEMO" | "SANDBOX" | "LIVE") => {
    setModeBusy(true);
    try {
      await fetch("/api/platform/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
        body: JSON.stringify({ executionMode: nextMode }),
      });
      await loadWorkspace();
    } finally {
      setModeBusy(false);
    }
  };

  const toggleFlag = async (flagKey: string, currentVal: boolean) => {
    await fetch("/api/platform/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({ featureFlags: { [flagKey]: !currentVal } }),
    });
    await loadWorkspace();
  };

  const seedRoarPilot = async () => {
    await fetch("/api/platform/pilot/roar/seed", { method: "POST" });
    setWorkspaceId("roar-coffee-pilot");
    await loadWorkspace();
  };

  const modeTone =
    executionMode === "LIVE"
      ? "bg-rose-600 text-white"
      : executionMode === "SANDBOX"
        ? "bg-amber-500 text-slate-950"
        : "bg-emerald-600 text-white";

  return (
    <div className="space-y-4">
      {/* Top Bar: Identity, Workspace Switcher, DEMO/SANDBOX/LIVE Switch, Global Search */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base sm:text-lg font-bold tracking-tight">
                SocialFlow SF-MP02
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/10 text-slate-200">
                v{diagnostics?.version ?? "1.4.0-rc.1"}
              </span>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${modeTone}`}>
                {executionMode} MODE
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              AI Social Automation Platform · Create. Automate. Publish. Convert.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={workspaceId}
              onChange={(e) => setWorkspaceId(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 border border-slate-700 text-white"
            >
              {(diagnostics?.workspaces ?? ["default", "roar-coffee-pilot"]).map((ws) => (
                <option key={ws} value={ws}>
                  Workspace: {ws}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-lg bg-slate-800 p-0.5 border border-slate-700">
              {(["DEMO", "SANDBOX", "LIVE"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={modeBusy}
                  onClick={() => void changeMode(m)}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md ${
                    executionMode === m ? "bg-white text-slate-900" : "text-slate-300 hover:text-white"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setSection("content");
                setShowImport(true);
              }}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Import
            </button>
          </div>
        </div>

        {/* Global Search + 13-Section Navigation Strip */}
        <div className="flex flex-col md:flex-row md:items-center gap-2">
          <div className="relative md:w-56 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && globalQuery.trim()) setSection("content");
              }}
              placeholder={lang === "vi" ? "Tìm nhanh (CJ001, workflow)..." : "Quick search..."}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-800 border border-slate-700 text-white placeholder:text-slate-400"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const active = section === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setSection(sec.id);
                    if (sec.id !== "content") setShowImport(false);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    active ? "bg-white text-slate-900" : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{lang === "vi" ? sec.vi : sec.en}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section Views */}
      {section === "home" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: lang === "vi" ? "Nội dung Master" : "Content Items", value: diagnostics?.counts.contentItems ?? 0 },
              { label: lang === "vi" ? "Tài sản Media" : "Media Assets", value: diagnostics?.counts.mediaAssets ?? 0 },
              { label: "Workflows", value: diagnostics?.counts.workflows ?? 0 },
              { label: lang === "vi" ? "Hàng đợi DLQ" : "Dead-Letter Runs", value: diagnostics?.counts.deadLetterRuns ?? 0 },
            ].map((card) => (
              <div key={card.label} className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-xs text-slate-500">{card.label}</div>
                <div className="text-2xl font-bold font-mono text-slate-900 mt-1">{card.value}</div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === "vi" ? "11 Social Provider Adapters (6 core + 5 mở rộng)" : "11 Social Provider Adapters"}
                </h3>
                <p className="text-xs text-slate-500">
                  Store: <span className="font-mono">{diagnostics?.store.backend ?? "loading..."}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => void seedRoarPilot()}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 inline-flex items-center gap-1.5 self-start"
              >
                <Coffee className="w-3.5 h-3.5" />
                {lang === "vi" ? "Nạp ROAR Coffee Pilot (DEMO)" : "Seed ROAR Coffee Pilot"}
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-xs">
              {providers.map((p) => (
                <div key={p.id} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="font-semibold text-slate-900 truncate">{p.displayName}</div>
                  <div className="text-[11px] text-slate-500 font-mono truncate">
                    {p.effectiveStatus ?? (p.configured ? "configured" : "configuration_required")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {(section === "content" || section === "calendar") && (
        <div className="space-y-4">
          {section === "content" && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowImport((v) => !v)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-blue-200 bg-blue-50 text-blue-800 inline-flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {showImport
                  ? lang === "vi" ? "Ẩn Import Center" : "Hide Import Center"
                  : lang === "vi" ? "Mở Import Center (XLSX/CSV/ZIP)" : "Open Import Center"}
              </button>
            </div>
          )}
          {showImport && section === "content" && (
            <BulkImportCenter workspaceId={workspaceId} lang={lang} onImported={() => void loadWorkspace()} />
          )}
          <ContentMasterData
            workspaceId={workspaceId}
            items={contentItems}
            lang={lang}
            initialView={section === "calendar" ? "calendar" : "table"}
            onRefresh={() => void loadWorkspace()}
          />
        </div>
      )}

      {section === "media" && <MediaLibraryView workspaceId={workspaceId} lang={lang} />}

      {(section === "workflows" || section === "templates") && (
        <Suspense fallback={<div className="p-6 text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">Loading Visual Workflow Studio...</div>}>
          <VisualWorkflowStudio
            workspaceId={workspaceId}
            executionMode={executionMode}
            lang={lang}
            initialTab={section === "templates" ? "templates" : "studio"}
          />
        </Suspense>
      )}

      {(section === "publish" || section === "inbox" || section === "commerce" || section === "analytics") && (
        <Suspense fallback={<div className="p-6 text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">Loading Social Growth Hub...</div>}>
          <V13GrowthHubView workspaceId={workspaceId} />
        </Suspense>
      )}

      {section === "integrations" && <EcosystemIntegrationsView workspaceId={workspaceId} lang={lang} />}

      {section === "brand" && (
        <BrandCenterFactory workspaceId={workspaceId} lang={lang} onSavedContent={() => void loadWorkspace()} />
      )}

      {section === "settings" && diagnostics && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Diagnostics & Deployment Readiness</h3>
            <div className="space-y-1.5 text-slate-700">
              <div>Version: <span className="font-mono font-bold">{diagnostics.version}</span></div>
              <div>Workspace: <span className="font-mono font-bold">{diagnostics.workspaceId}</span></div>
              <div>Execution Mode: <span className="font-mono font-bold">{diagnostics.executionMode}</span></div>
              <div>Persistence Backend: <span className="font-mono font-bold">{diagnostics.store.backend}</span></div>
              <div>AI Budget: <span className="font-mono">${diagnostics.aiBudget.usedUsd.toFixed(2)} / ${diagnostics.aiBudget.monthlyBudgetUsd.toFixed(2)}</span></div>
              <div>Media Quota: <span className="font-mono">{(diagnostics.mediaQuota.usedBytes / 1_000_000).toFixed(2)} MB / {(diagnostics.mediaQuota.quotaBytes / 1_000_000).toFixed(0)} MB</span></div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Feature Flags</h3>
            <div className="space-y-2">
              {Object.entries(diagnostics.featureFlags).map(([k, v]) => (
                <label key={k} className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-100">
                  <span className="font-mono text-slate-800">{k}</span>
                  <input type="checkbox" checked={Boolean(v)} onChange={() => void toggleFlag(k, Boolean(v))} />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
