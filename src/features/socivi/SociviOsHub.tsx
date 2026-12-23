/**
 * SOCIVI V2.1 — Unified AI Social Automation OS Shell (MP04 / MP05 / MP09 / MP10).
 * - 9 primary navigation items with contextual submenus covering all 16 underlying views.
 * - 3 experience modes: Simple, Professional, Agency.
 * - Collapsible sidebar, org/workspace switcher, global search command palette, Quick Create,
 *   recently used & favorite tools (localStorage), breadcrumbs, honest Scheduler Health banner,
 *   Magic Upload 2.0 7-step pipeline indicator, ROAR/NEXO 3-image ratio spec (4:5, 1:1, 1:1),
 *   honest Analytics N/A reporting, 6-plan SaaS Quota Metering (billingEnabled: false),
 *   and Media Storage Adapter status.
 * - Flat design, zero gradients: Navy #101C35 | Teal #2DD4BF | Indigo #6366F1 | Light #F8FAFC.
 */
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Bot,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coffee,
  Download,
  FolderOpen,
  HardDrive,
  Home,
  Inbox,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Star,
  Upload,
  Wand2,
  Workflow,
  X,
} from "lucide-react";
import { SociviLogo } from "../../components/SociviLogo";
import { SOCIVI_BRAND } from "../../config/brand";
import {
  EXPERIENCE_MODE_META,
  SOCIVI_PRIMARY_NAV,
  findPrimaryNavForSubView,
  type SociviExperienceMode,
  type SociviPrimaryNavId,
  type SociviSubViewId,
} from "../../config/navigation";
import { BulkImportCenter } from "../platform/BulkImportCenter";
import { ContentMasterData, type PlatformContentItem } from "../platform/ContentMasterData";
import { MediaLibraryView } from "../platform/MediaLibraryView";
import { BrandCenterFactory } from "../platform/BrandCenterFactory";
import { EcosystemIntegrationsView } from "../platform/EcosystemIntegrationsView";
import { SociviLandingShowcase } from "./SociviLandingShowcase";
import { SociviCreativeStudio } from "./SociviCreativeStudio";

const VisualWorkflowStudio = lazy(() =>
  import("../platform/VisualWorkflowStudio").then((m) => ({ default: m.VisualWorkflowStudio })),
);
const V13GrowthHubView = lazy(() =>
  import("../dashboard/V13GrowthHubView").then((m) => ({ default: m.V13GrowthHubView })),
);

const PRIMARY_ICON_MAP: Record<SociviPrimaryNavId, React.ComponentType<{ className?: string }>> = {
  home: Home,
  "content-studio": Wand2,
  library: FolderOpen,
  "publish-calendar": Send,
  "flow-studio": Workflow,
  "inbox-crm": Inbox,
  "analytics-revenue": BarChart3,
  integrations: Layers,
  settings: Settings,
};

interface SociviAgent {
  agentId: string;
  name: string;
  roleVi: string;
  roleEn: string;
  allowedTools: string[];
  knowledgeScope?: string;
  generationType?: string;
  costLimitUsd?: number;
  monthlyBudgetUsd: number;
  requiresHumanApprovalFor: string[];
  enabled: boolean;
}

interface UniversalAdapter {
  id: string;
  name: string;
  category: string;
  status: string;
  authType: string;
}

interface CommercialPlan {
  planId: string;
  name: string;
  active: boolean;
  billingEnabled: boolean;
  quotas: {
    workspaces: number;
    brands: number;
    socialAccounts: number;
    monthlyPosts: number;
    aiCredits: number;
    storageMb: number;
    workflowRuns: number;
  };
}

interface StorageAdapterStatus {
  id: string;
  displayName: string;
  paidService: boolean;
  configured: boolean;
  enabled: boolean;
  durable: boolean;
  note: string;
}

interface SchedulerHealthResponse {
  workspaceTimezone?: string;
  lastHeartbeat?: string | null;
  scheduler?: {
    mode: string;
    ready24x7: boolean;
    nextExpectedExecution: string | null;
    limitationDisclosure: string | null;
    warning: string | null;
  };
}

interface QuotaCheckEntry {
  used: number;
  limit: number;
  unlimited: boolean;
  exceeded: boolean;
  utilizationPct: number;
}

interface QuotaStatusResponse {
  planId: string;
  planName: string;
  billingEnabled: boolean;
  anyExceeded: boolean;
  checks: Record<string, QuotaCheckEntry>;
}

const MAGIC_UPLOAD_STEPS = [
  { key: "upload", vi: "1. Tải lên", en: "1. Upload" },
  { key: "detect", vi: "2. Nhận diện", en: "2. Detect" },
  { key: "map", vi: "3. Ghép cột", en: "3. Map" },
  { key: "validate", vi: "4. Kiểm tra", en: "4. Validate" },
  { key: "preview", vi: "5. Xem trước", en: "5. Preview" },
  { key: "confirm", vi: "6. Xác nhận", en: "6. Confirm" },
  { key: "schedule", vi: "7. Lên lịch", en: "7. Schedule" },
] as const;

const STORAGE_FAV_KEY = "socivi_v21_favorites";
const STORAGE_RECENT_KEY = "socivi_v21_recent";

function loadStoredList(key: string): SociviSubViewId[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is SociviSubViewId => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function SociviOsHub({ lang = "vi" }: { lang?: "vi" | "en" }) {
  const [section, setSection] = useState<SociviSubViewId>("overview");
  const [uxMode, setUxMode] = useState<SociviExperienceMode>("professional");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [workspaceId, setWorkspaceId] = useState("roar-coffee-pilot");
  const [selectedPlanId, setSelectedPlanId] = useState("free");
  const [showShowcase, setShowShowcase] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [favorites, setFavorites] = useState<SociviSubViewId[]>(() => loadStoredList(STORAGE_FAV_KEY));
  const [recentViews, setRecentViews] = useState<SociviSubViewId[]>(() => loadStoredList(STORAGE_RECENT_KEY));

  const [info, setInfo] = useState<{ executionMode?: string; timezone?: string; store?: { backend?: string; durable?: boolean; schemaVersion?: number; warning?: string | null } } | null>(null);
  const [contentItems, setContentItems] = useState<PlatformContentItem[]>([]);
  const [agents, setAgents] = useState<SociviAgent[]>([]);
  const [adapters, setAdapters] = useState<UniversalAdapter[]>([]);
  const [ecosystemContracts, setEcosystemContracts] = useState<Array<{ systemKey: string; displayName: string; domain: string; status: string }>>([]);
  const [ecosystemEvents, setEcosystemEvents] = useState<Array<{ eventType: string; labelEn: string; labelVi: string }>>([]);
  const [plans, setPlans] = useState<CommercialPlan[]>([]);
  const [storageAdapters, setStorageAdapters] = useState<StorageAdapterStatus[]>([]);
  const [schedulerHealth, setSchedulerHealth] = useState<SchedulerHealthResponse | null>(null);
  const [quotaStatus, setQuotaStatus] = useState<QuotaStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [magicStep, setMagicStep] = useState(0);

  // Interactive AI Studio state
  const [aiFlowPrompt, setAiFlowPrompt] = useState("Tự động đọc Excel, kiểm tra trùng, dịch song ngữ và chờ duyệt trước khi đăng");
  const [aiFlowMsg, setAiFlowMsg] = useState<string | null>(null);
  const [complianceInput, setComplianceInput] = useState("Cà phê rang mộc nguyên bản chuẩn gu mỗi sáng #ROARCoffee");
  const [complianceResult, setComplianceResult] = useState<{ compliant: boolean; score: number; flaggedWords: string[]; recommendations: string[] } | null>(null);
  const [autopilotResult, setAutopilotResult] = useState<{ strategySummary: string; plannedTotalPosts: number; previewReturned: number } | null>(null);
  const [pkgMsg, setPkgMsg] = useState<string | null>(null);
  const [schedulerPaused, setSchedulerPausedState] = useState(false);
  const [dailyBriefing, setDailyBriefing] = useState<{ summary: string; topPriorities: string[] } | null>(null);

  const headers = useMemo(() => ({ "x-workspace-id": workspaceId }), [workspaceId]);

  const navigateTo = useCallback((target: SociviSubViewId) => {
    setSection(target);
    setSearchOpen(false);
    setQuickCreateOpen(false);
    setRecentViews((prev) => {
      const next = [target, ...prev.filter((x) => x !== target)].slice(0, 5);
      try {
        localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const toggleFavorite = useCallback((target: SociviSubViewId) => {
    setFavorites((prev) => {
      const next = prev.includes(target) ? prev.filter((x) => x !== target) : [target, ...prev].slice(0, 6);
      try {
        localStorage.setItem(STORAGE_FAV_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [infoRes, cntRes, agRes, ucRes, ecoRes, evRes, plRes, stRes, schRes, qRes] = await Promise.all([
        fetch("/api/socivi/info", { headers: { "x-workspace-id": workspaceId } }),
        fetch("/api/socivi/content", { headers: { "x-workspace-id": workspaceId } }),
        fetch("/api/socivi/agents"),
        fetch("/api/socivi/universal-connect"),
        fetch("/api/socivi/ecosystem-contracts"),
        fetch("/api/socivi/ecosystem/events"),
        fetch("/api/socivi/plans"),
        fetch("/api/socivi/media/storage-adapters"),
        fetch("/api/socivi/scheduler/health", { headers: { "x-workspace-id": workspaceId } }),
        fetch(`/api/socivi/quotas?planId=${encodeURIComponent(selectedPlanId)}`, { headers: { "x-workspace-id": workspaceId } }),
      ]);
      if (infoRes.ok) setInfo((await infoRes.json()) as typeof info);
      if (cntRes.ok) {
        const cntJson = (await cntRes.json()) as { items?: PlatformContentItem[] };
        setContentItems(cntJson.items ?? []);
      }
      if (agRes.ok) setAgents(((await agRes.json()) as { agents?: SociviAgent[] }).agents ?? []);
      if (ucRes.ok) setAdapters(((await ucRes.json()) as { adapters?: UniversalAdapter[] }).adapters ?? []);
      if (ecoRes.ok) setEcosystemContracts(((await ecoRes.json()) as { contracts?: typeof ecosystemContracts }).contracts ?? []);
      if (evRes.ok) setEcosystemEvents(((await evRes.json()) as { events?: typeof ecosystemEvents }).events ?? []);
      if (plRes.ok) setPlans(((await plRes.json()) as { plans?: CommercialPlan[] }).plans ?? []);
      if (stRes.ok) setStorageAdapters(((await stRes.json()) as { adapters?: StorageAdapterStatus[] }).adapters ?? []);
      if (schRes.ok) setSchedulerHealth((await schRes.json()) as SchedulerHealthResponse);
      if (qRes.ok) setQuotaStatus((await qRes.json()) as QuotaStatusResponse);
      const [modeRes, briefRes] = await Promise.all([
        fetch("/api/socivi/scheduler/modes"),
        fetch("/api/socivi/agents/daily-briefing", { headers: { "x-workspace-id": workspaceId } }),
      ]);
      if (modeRes.ok) {
        const mJson = (await modeRes.json()) as { pauseState?: { paused?: boolean } };
        setSchedulerPausedState(Boolean(mJson.pauseState?.paused));
      }
      if (briefRes.ok) setDailyBriefing((await briefRes.json()) as { summary: string; topPriorities: string[] });
    } finally {
      setLoading(false);
    }
  }, [workspaceId, selectedPlanId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Global keyboard shortcut for command search (Ctrl/Cmd + K)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleExportSociviZip = async () => {
    setPkgMsg(null);
    const res = await fetch("/api/socivi/packages/export", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({}),
    });
    const json = (await res.json()) as { fileName?: string; base64Zip?: string; manifest?: { counts?: { contentItems?: number } } };
    if (json.base64Zip && json.fileName) {
      const bin = atob(json.base64Zip);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = json.fileName;
      a.click();
      URL.revokeObjectURL(url);
      setPkgMsg(`${lang === "vi" ? "Đã xuất gói" : "Exported"} ${json.fileName} (${json.manifest?.counts?.contentItems ?? 0} items, secretsIncluded: false)`);
    }
  };

  const handleDownloadBackup = async () => {
    const res = await fetch("/api/socivi/backup", { headers });
    if (!res.ok) return;
    const blob = new Blob([await res.text()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `socivi-backup-${workspaceId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSociviZip = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = String(reader.result || "");
      const base64Zip = raw.includes(",") ? raw.split(",")[1] : raw;
      const res = await fetch("/api/socivi/packages/import", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ base64Zip }),
      });
      const json = (await res.json()) as { importedItems?: number; skippedDuplicates?: number; error?: string };
      if (res.ok) {
        setPkgMsg(`${lang === "vi" ? "Đã nhập gói .socivi.zip" : "Imported .socivi.zip"}: ${json.importedItems ?? 0} imported, ${json.skippedDuplicates ?? 0} skipped`);
        setMagicStep(5);
        await loadAll();
      } else {
        setPkgMsg(json.error || "Package import failed");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleGenerateAiFlow = async () => {
    const res = await fetch("/api/socivi/workflows/ai-generate", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ prompt: aiFlowPrompt, saveAsDraft: true }),
    });
    const json = (await res.json()) as { explanationVi?: string; explanationEn?: string };
    setAiFlowMsg(lang === "vi" ? json.explanationVi || "Đã tạo workflow nháp." : json.explanationEn || "Draft workflow created.");
  };

  const handleBrandCheck = async () => {
    const res = await fetch("/api/socivi/brand-brain/check", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ text: complianceInput }),
    });
    setComplianceResult((await res.json()) as typeof complianceResult);
  };

  const handleRunAutopilot = async () => {
    const res = await fetch("/api/socivi/campaigns/autopilot", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({
        brandName: workspaceId === "roar-coffee-pilot" ? "ROAR Coffee" : "SOCIVI Brand",
        product: "Specialty Coffee & NEXO Social",
        objective: "Tăng nhận diện & lead B2B",
        durationDays: 14,
        postsPerDay: 2,
      }),
    });
    setAutopilotResult((await res.json()) as typeof autopilotResult);
  };

  const seedRoar = async () => {
    await fetch("/api/socivi/pilot/roar/seed", { method: "POST" });
    setWorkspaceId("roar-coffee-pilot");
    await loadAll();
  };

  const seedNexo = async () => {
    await fetch("/api/socivi/pilot/nexo/seed", { method: "POST" });
    setWorkspaceId("nexo-pilot");
    await loadAll();
  };

  const toggleSchedulerPause = async () => {
    const endpoint = schedulerPaused ? "/api/socivi/scheduler/resume" : "/api/socivi/scheduler/pause";
    const res = await fetch(endpoint, { method: "POST" });
    if (res.ok) {
      const json = (await res.json()) as { pauseState?: { paused?: boolean } };
      setSchedulerPausedState(Boolean(json.pauseState?.paused));
    }
  };

  const executionMode = (info?.executionMode as "DEMO" | "SANDBOX" | "LIVE") || "DEMO";
  const activePrimary = findPrimaryNavForSubView(section);
  const visiblePrimaryNav = SOCIVI_PRIMARY_NAV.filter((item) => item.modes.includes(uxMode));
  const activeSubTabs = activePrimary.subTabs.filter((t) => t.modes.includes(uxMode));
  const isFav = favorites.includes(section);

  const searchableItems = useMemo(() => {
    const all = SOCIVI_PRIMARY_NAV.flatMap((p) =>
      p.subTabs.map((t) => ({
        id: t.id,
        label: lang === "vi" ? t.vi : t.en,
        group: lang === "vi" ? p.vi : p.en,
      })),
    );
    const q = searchQuery.trim().toLowerCase();
    return q ? all.filter((item) => `${item.label} ${item.group}`.toLowerCase().includes(q)) : all;
  }, [lang, searchQuery]);

  if (showShowcase) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setShowShowcase(false)}
          className="px-3.5 py-1.5 rounded-lg bg-[#101C35] text-white text-xs font-semibold"
        >
          ← {lang === "vi" ? "Quay lại SOCIVI OS" : "Back to SOCIVI OS"}
        </button>
        <SociviLandingShowcase lang={lang} onLaunchOs={() => setShowShowcase(false)} />
      </div>
    );
  }

  return (
    <div className="bg-[#F8FAFC] rounded-2xl border border-slate-200 overflow-hidden">
      {/* Global Command Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#101C35]/40 flex items-start justify-center pt-20 px-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === "vi" ? "Tìm module, công cụ... (Ctrl+K)" : "Jump to tool or view... (Ctrl+K)"}
                className="flex-1 text-sm outline-none text-[#101C35]"
              />
              <button type="button" onClick={() => setSearchOpen(false)} className="text-slate-400 hover:text-[#101C35]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2 space-y-1">
              {searchableItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#F8FAFC] flex items-center justify-between text-xs"
                >
                  <span className="font-semibold text-[#101C35]">{item.label}</span>
                  <span className="text-[11px] text-slate-500">{item.group}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row min-h-[680px]">
        {/* Collapsible Desktop Sidebar (9 Primary Items) */}
        <aside
          className={`hidden lg:flex flex-col bg-[#101C35] text-white border-r border-slate-800 transition-all shrink-0 ${
            sidebarCollapsed ? "w-16" : "w-60"
          }`}
        >
          <div className="p-3 border-b border-white/10 flex items-center justify-between gap-2">
            {!sidebarCollapsed && <SociviLogo inverted size={26} />}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>

          <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
            {visiblePrimaryNav.map((item) => {
              const Icon = PRIMARY_ICON_MAP[item.id];
              const isActive = activePrimary.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.defaultSubView)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    isActive ? "bg-[#2DD4BF] text-[#101C35]" : "text-slate-200 hover:bg-white/10"
                  }`}
                  title={lang === "vi" ? item.vi : item.en}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{lang === "vi" ? item.vi : item.en}</span>}
                </button>
              );
            })}
          </nav>

          {!sidebarCollapsed && (
            <div className="p-3 border-t border-white/10 space-y-2 text-[11px]">
              <div className="text-slate-400 font-semibold uppercase tracking-wide text-[10px]">
                {lang === "vi" ? "Chế độ trải nghiệm" : "Experience Mode"}
              </div>
              <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-lg">
                {(["simple", "professional", "agency"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setUxMode(mode)}
                    className={`py-1 rounded-md text-[10px] font-bold ${
                      uxMode === mode ? "bg-[#2DD4BF] text-[#101C35]" : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {lang === "vi" ? EXPERIENCE_MODE_META[mode].labelVi : mode === "professional" ? "Pro" : EXPERIENCE_MODE_META[mode].labelEn}
                  </button>
                ))}
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                v{SOCIVI_BRAND.version} · {executionMode}
              </div>
            </div>
          )}
        </aside>

        {/* Main Workspace Area */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Unified Header Bar */}
          <header className="bg-white border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="text-slate-400 hidden sm:inline">SOCIVI</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300 hidden sm:inline" />
              <span className="font-bold text-[#101C35] truncate">
                {lang === "vi" ? activePrimary.vi : activePrimary.en}
              </span>
              <button
                type="button"
                onClick={() => toggleFavorite(section)}
                className={`p-1 rounded-md ${isFav ? "text-amber-500" : "text-slate-300 hover:text-slate-500"}`}
                title={lang === "vi" ? "Yêu thích" : "Pin favorite"}
              >
                <Star className="w-3.5 h-3.5" fill={isFav ? "currentColor" : "none"} />
              </button>
              <span className="px-2 py-0.5 rounded bg-[#101C35] text-[#2DD4BF] font-mono text-[10px] font-bold">
                {executionMode}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={workspaceId}
                onChange={(e) => setWorkspaceId(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-[#101C35] font-semibold"
              >
                <option value="roar-coffee-pilot">WS: roar-coffee-pilot (DEMO)</option>
                <option value="nexo-pilot">WS: nexo-pilot (DEMO)</option>
                <option value="default">WS: default</option>
              </select>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:text-[#101C35] inline-flex items-center gap-1.5"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{lang === "vi" ? "Tìm..." : "Search"}</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setQuickCreateOpen((v) => !v)}
                  className="px-3 py-1.5 rounded-lg bg-[#6366F1] text-white font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === "vi" ? "Tạo nhanh" : "Quick Create"}</span>
                </button>
                {quickCreateOpen && (
                  <div className="absolute right-0 mt-1 w-48 bg-white rounded-xl border border-slate-200 py-1 z-30">
                    <button
                      type="button"
                      onClick={() => navigateTo("magic-upload")}
                      className="w-full text-left px-3 py-2 hover:bg-[#F8FAFC] text-xs font-medium text-[#101C35]"
                    >
                      Magic Upload 2.0
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo("ai-studio")}
                      className="w-full text-left px-3 py-2 hover:bg-[#F8FAFC] text-xs font-medium text-[#101C35]"
                    >
                      {lang === "vi" ? "Kế hoạch chiến dịch AI" : "AI Campaign Plan"}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo("workflows")}
                      className="w-full text-left px-3 py-2 hover:bg-[#F8FAFC] text-xs font-medium text-[#101C35]"
                    >
                      {lang === "vi" ? "Workflow tự động mới" : "New Automation Flow"}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo("content")}
                      className="w-full text-left px-3 py-2 hover:bg-[#F8FAFC] text-xs font-medium text-[#101C35]"
                    >
                      {lang === "vi" ? "Nội dung Master Data" : "Master Content Item"}
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowShowcase(true)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[#101C35] hover:bg-[#F8FAFC] font-semibold"
              >
                {lang === "vi" ? "Giới thiệu" : "Showcase"}
              </button>
            </div>
          </header>

          {/* Mobile 9-Item Primary Nav Strip */}
          <div className="lg:hidden bg-[#101C35] px-2 py-2 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {visiblePrimaryNav.map((item) => {
              const Icon = PRIMARY_ICON_MAP[item.id];
              const isActive = activePrimary.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.defaultSubView)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    isActive ? "bg-[#2DD4BF] text-[#101C35]" : "text-slate-200 hover:bg-white/10"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{lang === "vi" ? item.vi : item.en.split(" / ")[0]}</span>
                </button>
              );
            })}
          </div>

          {/* Contextual Submenu Tabs */}
          {activeSubTabs.length > 1 && (
            <div className="bg-white border-b border-slate-200 px-4 flex items-center gap-2 overflow-x-auto">
              {activeSubTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigateTo(tab.id)}
                  className={`py-2.5 px-2 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                    section === tab.id
                      ? "border-[#2DD4BF] text-[#101C35]"
                      : "border-transparent text-slate-500 hover:text-[#101C35]"
                  }`}
                >
                  {lang === "vi" ? tab.vi : tab.en}
                </button>
              ))}
            </div>
          )}

          {/* Main Content Body */}
          <main className="flex-1 p-4 space-y-4">
            {loading && (
              <div className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-500">
                {lang === "vi" ? "Đang đồng bộ dữ liệu workspace..." : "Loading workspace data..."}
              </div>
            )}

            {/* HOME / COMMAND CENTER */}
            {section === "overview" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { label: lang === "vi" ? "Nội dung Master" : "Master Content", val: contentItems.length },
                    { label: lang === "vi" ? "AI Agents" : "AI Agents", val: agents.length },
                    { label: "Universal Connect", val: adapters.length },
                    { label: lang === "vi" ? "Hệ sinh thái" : "Ecosystem Contracts", val: ecosystemContracts.length },
                  ].map((k) => (
                    <div key={k.label} className="bg-white border border-slate-200 rounded-2xl p-4">
                      <div className="text-xs text-slate-500">{k.label}</div>
                      <div className="text-2xl font-extrabold font-mono text-[#101C35] mt-1">{k.val}</div>
                    </div>
                  ))}
                </div>

                {/* Honest Scheduler Health Card */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#101C35]">
                      <Clock className="w-4 h-4 text-[#6366F1]" />
                      <span>{lang === "vi" ? "Trạng thái Scheduler" : "Scheduler Health"}</span>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                          schedulerHealth?.scheduler?.ready24x7
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {schedulerHealth?.scheduler?.mode || "loading"} · {schedulerHealth?.scheduler?.ready24x7 ? "24/7 READY" : "LIMITED"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      {schedulerHealth?.scheduler?.limitationDisclosure ||
                        schedulerHealth?.scheduler?.warning ||
                        (lang === "vi"
                          ? "Múi giờ mặc định: Asia/Ho_Chi_Minh. Chưa có heartbeat gần đây."
                          : "Default timezone: Asia/Ho_Chi_Minh. No recent heartbeat recorded.")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void toggleSchedulerPause()}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold ${
                        schedulerPaused ? "bg-[#2DD4BF] text-[#101C35]" : "bg-[#101C35] text-white"
                      }`}
                    >
                      {schedulerPaused ? (lang === "vi" ? "Tiếp tục" : "Resume") : (lang === "vi" ? "Tạm dừng" : "Pause")}
                    </button>
                    <div className="text-[11px] font-mono text-slate-500">
                      TZ: {schedulerHealth?.workspaceTimezone || SOCIVI_BRAND.defaultTimezone}
                    </div>
                  </div>
                </div>

                {/* AI Daily Briefing (Live Workspace Facts Only) */}
                {dailyBriefing && (
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1.5 text-xs">
                    <div className="font-bold text-[#101C35] inline-flex items-center gap-2">
                      <Bot className="w-4 h-4 text-[#6366F1]" />
                      {lang === "vi" ? "Điểm tin vận hành AI hôm nay" : "AI Daily Briefing"}
                    </div>
                    <p className="text-[11px] text-slate-600">{dailyBriefing.summary}</p>
                    <ul className="list-disc pl-4 text-[11px] text-slate-700 space-y-0.5">
                      {dailyBriefing.topPriorities.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Isolated ROAR Coffee & NEXO ERP Pilot Cards */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-bold text-[#101C35]">
                      ROAR Coffee &amp; NEXO ERP Isolated Pilots V2.2 (DEMO Mode)
                    </h3>
                    <p className="text-xs text-slate-600">
                      {lang === "vi"
                        ? "Tách biệt hoàn toàn roar-coffee-pilot và nexo-pilot — không đăng thật lên mạng xã hội."
                        : "Strictly isolated roar-coffee-pilot and nexo-pilot workspaces (DEMO mode, zero live posts)."}
                    </p>
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-[#F8FAFC] border border-slate-200 text-[#101C35]">Image 01: 4:5</span>
                      <span className="px-2 py-0.5 rounded bg-[#F8FAFC] border border-slate-200 text-[#101C35]">Image 02: 1:1</span>
                      <span className="px-2 py-0.5 rounded bg-[#F8FAFC] border border-slate-200 text-[#101C35]">Image 03: 1:1</span>
                      <span className="px-2 py-0.5 rounded bg-[#F8FAFC] border border-slate-200 text-[#101C35]">NP + NX</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 self-start md:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => void seedRoar()}
                      className="px-3.5 py-2 rounded-xl bg-[#101C35] text-[#2DD4BF] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Coffee className="w-4 h-4" />
                      {lang === "vi" ? "ROAR Pilot" : "Seed ROAR"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void seedNexo()}
                      className="px-3.5 py-2 rounded-xl bg-[#6366F1] text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Layers className="w-4 h-4" />
                      {lang === "vi" ? "NEXO Pilot" : "Seed NEXO"}
                    </button>
                  </div>
                </div>

                {/* Favorites & Recently Used */}
                {(favorites.length > 0 || recentViews.length > 0) && (
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <div className="font-bold text-[#101C35] mb-2">{lang === "vi" ? "Công cụ yêu thích" : "Favorites"}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {favorites.length === 0 ? (
                          <span className="text-slate-400">{lang === "vi" ? "Chưa ghim công cụ nào" : "No pinned tools yet"}</span>
                        ) : (
                          favorites.map((id) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => navigateTo(id)}
                              className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-slate-200 text-[#101C35] font-medium"
                            >
                              {id}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="font-bold text-[#101C35] mb-2">{lang === "vi" ? "Mở gần đây" : "Recently Used"}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {recentViews.map((id) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => navigateTo(id)}
                            className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-slate-200 text-slate-700 font-medium"
                          >
                            {id}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* MAGIC UPLOAD 2.0 */}
            {section === "magic-upload" && (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#101C35]">Magic Upload 2.0 — Guided Pipeline</h3>
                    <span className="text-[11px] font-mono text-slate-500">
                      CJ001-01.jpg (4:5) · CJ001-02.jpg (1:1) · RWM001-video.mp4 · NX001-cover.png
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
                    {MAGIC_UPLOAD_STEPS.map((st, idx) => (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => setMagicStep(idx)}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                          idx === magicStep
                            ? "bg-[#101C35] text-[#2DD4BF] border-[#101C35]"
                            : idx < magicStep
                              ? "bg-[#F8FAFC] text-[#0D9488] border-[#2DD4BF]"
                              : "bg-white text-slate-500 border-slate-200"
                        }`}
                      >
                        {lang === "vi" ? st.vi : st.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#101C35]">
                      Portable Content Package (`campaign.socivi.zip`)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Schema v2.1 · SHA-256 Checksums · Zero Secrets Exported · ZIP-Bomb &amp; Path-Traversal Guarded
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleExportSociviZip()}
                      className="px-3 py-2 rounded-xl bg-[#101C35] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#2DD4BF]" />
                      Export .socivi.zip
                    </button>
                    <label className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#101C35] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Import .socivi.zip
                      <input type="file" accept=".zip" onChange={handleImportSociviZip} className="hidden" />
                    </label>
                  </div>
                </div>
                {pkgMsg && (
                  <div className="px-4 py-2.5 rounded-xl bg-white border border-[#2DD4BF] text-xs font-medium text-[#101C35]">
                    {pkgMsg}
                  </div>
                )}
                <BulkImportCenter workspaceId={workspaceId} lang={lang} onImported={() => void loadAll()} />
              </div>
            )}

            {/* AI STUDIO */}
            {section === "ai-studio" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#101C35] inline-flex items-center gap-2">
                    <Workflow className="w-4 h-4 text-[#6366F1]" />
                    Flow Studio — AI Mode (Rule-Based Draft · Approval Gate)
                  </h3>
                  <textarea
                    rows={3}
                    value={aiFlowPrompt}
                    onChange={(e) => setAiFlowPrompt(e.target.value)}
                    className="w-full p-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleGenerateAiFlow()}
                    className="px-4 py-2 rounded-xl bg-[#6366F1] text-white font-semibold"
                  >
                    {lang === "vi" ? "Tạo Workflow nháp (Cần duyệt)" : "Generate Draft Workflow"}
                  </button>
                  {aiFlowMsg && <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-slate-700">{aiFlowMsg}</div>}
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#101C35] inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
                    Brand Brain Compliance Check
                  </h3>
                  <textarea
                    rows={3}
                    value={complianceInput}
                    onChange={(e) => setComplianceInput(e.target.value)}
                    className="w-full p-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleBrandCheck()}
                    className="px-4 py-2 rounded-xl bg-[#101C35] text-white font-semibold"
                  >
                    {lang === "vi" ? "Kiểm tra chuẩn thương hiệu" : "Check Compliance"}
                  </button>
                  {complianceResult && (
                    <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1">
                      <div className="font-bold">
                        Score: {complianceResult.score}/100 · {complianceResult.compliant ? "PASS" : "FLAGGED"}
                      </div>
                      {complianceResult.flaggedWords.length > 0 && (
                        <div className="text-rose-700">Flagged: {complianceResult.flaggedWords.join(", ")}</div>
                      )}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 lg:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#101C35]">Campaign Autopilot Planner (14 Days · 2 Posts/Day)</h3>
                    <button
                      type="button"
                      onClick={() => void handleRunAutopilot()}
                      className="px-4 py-2 rounded-xl bg-[#2DD4BF] text-[#101C35] font-bold"
                    >
                      {lang === "vi" ? "Lập kế hoạch chiến dịch" : "Generate Campaign Plan"}
                    </button>
                  </div>
                  {autopilotResult && (
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200">
                      <div className="font-semibold text-[#101C35]">{autopilotResult.strategySummary}</div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Total Planned: {autopilotResult.plannedTotalPosts} posts (Preview: {autopilotResult.previewReturned}) · Human Approval Required
                      </div>
                    </div>
                  )}
                </div>
                <div className="lg:col-span-2">
                  <SociviCreativeStudio lang={lang} />
                </div>
              </div>
            )}

            {/* AI AGENTS (8 SCOPED AGENTS) */}
            {section === "ai-agents" && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
                {agents.map((ag) => (
                  <div key={ag.agentId} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#101C35]">{ag.name}</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#6366F1] text-white font-mono text-[10px]">
                        ${ag.monthlyBudgetUsd}/mo
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">{lang === "vi" ? ag.roleVi : ag.roleEn}</p>
                    <div className="text-[10px] font-mono text-slate-500">
                      Type: {ag.generationType || "rule_based"} · Scope: {ag.knowledgeScope || "workspace"}
                    </div>
                    <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-50 px-2 py-1 rounded">
                      <CheckCircle2 className="w-3 h-3" />
                      Approval: {ag.requiresHumanApprovalFor.join(", ")}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* CONTENT / CALENDAR */}
            {(section === "content" || section === "calendar") && (
              <ContentMasterData
                workspaceId={workspaceId}
                items={contentItems}
                lang={lang}
                initialView={section === "calendar" ? "calendar" : "table"}
                onRefresh={() => void loadAll()}
              />
            )}

            {section === "media" && <MediaLibraryView workspaceId={workspaceId} lang={lang} />}

            {(section === "workflows" || section === "templates") && (
              <Suspense fallback={<div className="p-6 text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">Loading SOCIVI Flow Studio...</div>}>
                <VisualWorkflowStudio
                  workspaceId={workspaceId}
                  executionMode={executionMode}
                  lang={lang}
                  initialTab={section === "templates" ? "templates" : "studio"}
                />
              </Suspense>
            )}

            {section === "analytics" && (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#101C35]">
                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                    <span>{lang === "vi" ? "Phân tích trung thực (Không tạo số liệu giả)" : "Honest Analytics (No Fabricated Metrics)"}</span>
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                    {[
                      { label: "Live Reach", value: "N/A" },
                      { label: "Impressions", value: "N/A" },
                      { label: "Engagement", value: "N/A" },
                      { label: "Content Items", value: String(contentItems.length) },
                      { label: "AI Cost Logged", value: "$0.00" },
                    ].map((m) => (
                      <div key={m.label} className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200">
                        <div className="text-[11px] text-slate-500">{m.label}</div>
                        <div className="text-lg font-bold font-mono text-[#101C35] mt-0.5">{m.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <Suspense fallback={<div className="p-6 text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">Loading Growth Hub...</div>}>
                  <V13GrowthHubView workspaceId={workspaceId} />
                </Suspense>
              </div>
            )}

            {(section === "publish" || section === "inbox" || section === "commerce") && (
              <Suspense fallback={<div className="p-6 text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">Loading Growth Hub...</div>}>
                <V13GrowthHubView workspaceId={workspaceId} />
              </Suspense>
            )}

            {section === "integrations" && (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#101C35]">
                    Universal Connect ({adapters.length} Adapters · {ecosystemEvents.length} Standardized Events · SSRF Guarded)
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-xs">
                    {adapters.map((a) => (
                      <div key={a.id} className="p-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC]">
                        <div className="font-semibold text-[#101C35] truncate">{a.name}</div>
                        <div className="text-[10px] font-mono text-slate-500 truncate">{a.status}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {ecosystemEvents.map((ev) => (
                      <span key={ev.eventType} className="px-2 py-0.5 rounded bg-[#F8FAFC] border border-slate-200 font-mono text-[10px] text-[#101C35]">
                        {ev.eventType}
                      </span>
                    ))}
                  </div>
                </div>
                <EcosystemIntegrationsView workspaceId={workspaceId} lang={lang} />
              </div>
            )}

            {section === "brand" && (
              <BrandCenterFactory workspaceId={workspaceId} lang={lang} onSavedContent={() => void loadAll()} />
            )}

            {section === "settings" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#101C35]">SOCIVI V2.2 Diagnostics</h3>
                    <button
                      type="button"
                      onClick={() => void handleDownloadBackup()}
                      className="px-2.5 py-1 rounded-lg bg-[#101C35] text-[#2DD4BF] text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      Backup JSON
                    </button>
                  </div>
                  <div>Brand: <span className="font-bold">{SOCIVI_BRAND.productName}</span></div>
                  <div>Version: <span className="font-mono font-bold">{SOCIVI_BRAND.version}</span></div>
                  <div>Workspace: <span className="font-mono">{workspaceId}</span></div>
                  <div>Timezone: <span className="font-mono">{info?.timezone || SOCIVI_BRAND.defaultTimezone}</span></div>
                  <div>Store Backend: <span className="font-mono">{info?.store?.backend || "loading..."} (schema v{info?.store?.schemaVersion || 2})</span></div>
                  <div>Execution Mode: <span className="font-mono font-bold">{executionMode}</span></div>
                  {info?.store?.warning && (
                    <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px]">
                      {info.store.warning}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#101C35]">
                      Commercial Plans ({plans.length} Tiers · billingEnabled: false)
                    </h3>
                    <select
                      value={selectedPlanId}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                      className="px-2 py-1 rounded-lg border border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold"
                    >
                      {plans.map((p) => (
                        <option key={p.planId} value={p.planId}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  {quotaStatus && (
                    <div className="space-y-1.5 pt-1">
                      {Object.entries(quotaStatus.checks).map(([k, c]) => (
                        <div key={k} className="space-y-0.5">
                          <div className="flex justify-between text-[11px]">
                            <span className="font-medium text-slate-600">{k}</span>
                            <span className="font-mono text-[#101C35]">
                              {c.used} / {c.unlimited ? "∞" : c.limit}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full ${c.exceeded ? "bg-rose-500" : "bg-[#2DD4BF]"}`}
                              style={{ width: `${c.unlimited ? 5 : Math.max(4, c.utilizationPct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 lg:col-span-2">
                  <h3 className="text-sm font-bold text-[#101C35] inline-flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-[#0D9488]" />
                    Durable Media Storage Adapters (Paid Adapters Disabled Until Configured)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {storageAdapters.map((ad) => (
                      <div key={ad.id} className="p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-[#101C35]">{ad.displayName}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-bold ${
                              ad.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {ad.enabled ? "ENABLED" : "DISABLED"}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500">{ad.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
