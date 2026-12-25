/**
 * SOCIVI V2.3.0-rc.1 — Unified Social & Content OS Shell (MP21–MP30).
 * - 8 primary intention-based navigation items + 4 Administration items.
 * - 3 presentation-only Experience Modes: Simple, Professional, Agency.
 * - Persistent Universal Create menu, Command Palette (Ctrl/Cmd+K), Breadcrumbs,
 *   Favorites, Recent Items, Global AI Copilot Drawer, and 5-Step Onboarding Wizard.
 * - Task-oriented Home Command Center with accurate setup checklist progress and
 *   actionable destination cards (zero fabricated KPIs).
 * - Dynamic real catalog counts from /api/socivi/v23/catalog/summary.
 * - Flat design, zero gradients: Navy #101C35 | Teal #2DD4BF | Indigo #6366F1 | Light #F8FAFC.
 */
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Bot,
  Building2,
  CalendarDays,
  ChevronRight,
  Clock,
  Coffee,
  Download,
  FolderKanban,
  HardDrive,
  HelpCircle,
  Home,
  Inbox,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Upload,
  Users,
  Wand2,
  Workflow,
  X,
} from "lucide-react";
import { SociviLogo } from "../../components/SociviLogo";
import { SOCIVI_BRAND } from "../../config/brand";
import {
  EXPERIENCE_MODE_META,
  SOCIVI_PRIMARY_NAV,
  UNIVERSAL_CREATE_OPTIONS,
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
import { SociviOnboardingModal } from "./SociviOnboardingModal";
import { SociviOnePost } from "./SociviOnePost";
import { SociviAiCopilotDrawer } from "./SociviAiCopilotDrawer";
import { SociviOperationalWorkbenches } from "./SociviOperationalWorkbenches";
import {
  SociviLifecycleStrip,
  SociviManualAnalyticsPanel,
  SociviPersistenceBackupPanel,
  SociviPlanningGapsPanel,
  SociviTeamPermissionsPanel,
} from "./SociviV25Panels";
import {
  SociviAiOpsAssistantPanel,
  SociviEcosystemPilotsV26Panel,
  SociviOpsControlCenter,
  SociviSocialConnectionCenter,
  SociviUniversalComposer,
} from "./SociviV26Panels";
import {
  SociviAiContentFactoryPanel,
  SociviContentMasterSyncPanel,
  SociviPilotsV27Panel,
  SociviReadinessV27Panel,
  SociviSmartCalendarV27Panel,
  SociviSocialMatrixV27Panel,
} from "./SociviV27Panels";
import {
  SociviV28AiFactoryPanel,
  SociviV28ConnectionCenterPanel,
  SociviV28SyncPanel,
  SociviV28WorkflowDryRunPanel,
} from "./SociviV28Panels";
import {
  SociviV29EnterpriseOpsPanel,
  SociviV29OAuthAndVaultPanel,
  SociviV29WorkflowEnginePanel,
} from "./SociviV29Panels";
import {
  SociviV210PilotsPanel,
  SociviV210ReadinessPanel,
} from "./SociviV210Panels";
import { SociviV211GoLiveCenterPanel } from "./SociviV211Panels";
import { fetchDashboardAggregate, type DashboardAggregateResponse } from "../../services/sociviApiClient";

const VisualWorkflowStudio = lazy(() =>
  import("../platform/VisualWorkflowStudio").then((m) => ({ default: m.VisualWorkflowStudio })),
);
const V13GrowthHubView = lazy(() =>
  import("../dashboard/V13GrowthHubView").then((m) => ({ default: m.V13GrowthHubView })),
);

const PRIMARY_ICON_MAP: Record<SociviPrimaryNavId, React.ComponentType<{ className?: string }>> = {
  home: Home,
  planning: CalendarDays,
  content: FolderKanban,
  "creative-studio": Wand2,
  publishing: Layers,
  engagement: Inbox,
  automation: Workflow,
  analytics: BarChart3,
  "brand-management": Sparkles,
  connections: Plug,
  settings: Settings,
  "team-permissions": Users,
  "agency-center": Building2,
  "help-center": HelpCircle,
};

interface SociviAgent {
  agentId: string;
  name: string;
  roleVi: string;
  roleEn: string;
  allowedTools: string[];
  knowledgeScope?: string;
  generationType?: string;
  monthlyBudgetUsd: number;
  executionLimitPerDay?: number;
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

interface SetupChecklistResponse {
  completedCount: number;
  totalCount: number;
  progressPct: number;
  steps: Array<{
    id: string;
    labelEn: string;
    labelVi: string;
    completed: boolean;
    optional: boolean;
    targetView: SociviSubViewId;
    detail?: string;
  }>;
}

interface CatalogSummaryResponse {
  counts: {
    aiAgents: number;
    workflowTemplates: number;
    workflowCategories: number;
    ecosystemContracts: number;
    ecosystemEvents: number;
    universalConnectors: number;
    socialProviders: number;
    commercialPlans: number;
    importTemplates: number;
    schedulerModes: number;
  };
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

const STORAGE_FAV_KEY = "socivi_v23_favorites";
const STORAGE_RECENT_KEY = "socivi_v23_recent";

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
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [favorites, setFavorites] = useState<SociviSubViewId[]>(() => loadStoredList(STORAGE_FAV_KEY));
  const [recentViews, setRecentViews] = useState<SociviSubViewId[]>(() => loadStoredList(STORAGE_RECENT_KEY));
  const [pausedAgentIds, setPausedAgentIds] = useState<string[]>([]);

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
  const [checklist, setChecklist] = useState<SetupChecklistResponse | null>(null);
  const [catalog, setCatalog] = useState<CatalogSummaryResponse | null>(null);
  const [summaryWindow, setSummaryWindow] = useState<"today" | "week" | "month">("month");
  const [dashboard, setDashboard] = useState<DashboardAggregateResponse | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [v24Summary, setV24Summary] = useState<{
    kpis: Record<string, number>;
    brands: Array<{ brandId: string; name: string }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [magicStep, setMagicStep] = useState(0);

  // Simple Automation quick state
  const [simpleWhen, setSimpleWhen] = useState("New approved content");
  const [simpleCond, setSimpleCond] = useState("Has bilingual captions");
  const [simpleAct, setSimpleAct] = useState("Prepare OnePost queue (approval gate)");
  const [simpleMsg, setSimpleMsg] = useState<string | null>(null);

  // Interactive AI Studio & V2.3 states
  const [aiFlowPrompt, setAiFlowPrompt] = useState("Tự động đọc Excel, kiểm tra trùng, dịch song ngữ và chờ duyệt trước khi đăng");
  const [aiFlowMsg, setAiFlowMsg] = useState<string | null>(null);
  const [complianceInput, setComplianceInput] = useState("Cà phê rang mộc nguyên bản chuẩn gu mỗi sáng #ROARCoffee");
  const [complianceResult, setComplianceResult] = useState<{ compliant: boolean; score: number; flaggedWords: string[]; recommendations: string[] } | null>(null);
  const [autopilotResult, setAutopilotResult] = useState<{ strategySummary: string; plannedTotalPosts: number; previewReturned: number } | null>(null);
  const [pkgMsg, setPkgMsg] = useState<string | null>(null);
  const [roar150Report, setRoar150Report] = useState<{ contentCount: number; mediaReferencedCount: number; totalChunks: number; validation: { validRows: number; errorRows: number; warningRows: number; disclosure: string } } | null>(null);
  const [schedulerPaused, setSchedulerPausedState] = useState(false);
  const [dailyBriefing, setDailyBriefing] = useState<{ summary: string; topPriorities: string[] } | null>(null);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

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
        // ignore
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
        // ignore
      }
      return next;
    });
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      // Single aggregated dashboard request replaces old 14-request startup fan-out (MP45/MP55)
      const [agg, cntRes] = await Promise.all([
        fetchDashboardAggregate({ workspaceId, window: summaryWindow }),
        fetch("/api/socivi/content", { headers: { "x-workspace-id": workspaceId } }),
      ]);
      setDashboard(agg);
      setInfo({
        executionMode: agg.executionMode,
        timezone: agg.timezone,
        store: {
          backend: agg.store.backend,
          durable: agg.store.durable,
          warning: agg.store.warning,
        },
      });
      setChecklist(agg.setupChecklist as SetupChecklistResponse);
      setCatalog({
        counts: {
          aiAgents: agg.catalogCounts.aiAgents,
          workflowTemplates: agg.catalogCounts.workflowTemplates,
          workflowCategories: 0,
          ecosystemContracts: agg.catalogCounts.ecosystemContracts,
          ecosystemEvents: 0,
          universalConnectors: agg.catalogCounts.universalConnectors,
          socialProviders: agg.catalogCounts.socialProviders,
          commercialPlans: 6,
          importTemplates: 3,
          schedulerModes: 4,
        },
      });
      setSchedulerPausedState(agg.scheduler.paused);
      setV24Summary({
        kpis: {
          scheduled: agg.kpis.scheduled,
          drafts: agg.kpis.drafts,
          pendingApprovals: agg.kpis.inReview,
          failedJobs: agg.kpis.failedJobs,
        },
        brands: agg.brands,
      });
      if (cntRes.ok) {
        setContentItems(((await cntRes.json()) as { items?: PlatformContentItem[] }).items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [workspaceId, summaryWindow]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // On-demand module loading to keep initial load lean (MP42 / MP55)
  useEffect(() => {
    const controller = new AbortController();
    if (section === "ai-agents" && agents.length === 0) {
      fetch("/api/socivi/agents", { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d?.agents && setAgents(d.agents))
        .catch(() => {});
    }
    if (section === "integrations" && adapters.length === 0) {
      Promise.all([
        fetch("/api/socivi/universal-connect", { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/socivi/ecosystem-contracts", { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/socivi/ecosystem/events", { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([uc, eco, ev]) => {
          if (uc?.adapters) setAdapters(uc.adapters);
          if (eco?.contracts) setEcosystemContracts(eco.contracts);
          if (ev?.events) setEcosystemEvents(ev.events);
        })
        .catch(() => {});
    }
    if (section === "settings") {
      Promise.all([
        fetch("/api/socivi/plans", { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/socivi/media/storage-adapters", { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
        fetch(`/api/socivi/quotas?planId=${encodeURIComponent(selectedPlanId)}`, {
          headers: { "x-workspace-id": workspaceId },
          signal: controller.signal,
        }).then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([pl, st, q]) => {
          if (pl?.plans) setPlans(pl.plans);
          if (st?.adapters) setStorageAdapters(st.adapters);
          if (q) setQuotaStatus(q);
        })
        .catch(() => {});
    }
    if (section === "overview" && !schedulerHealth) {
      Promise.all([
        fetch("/api/socivi/scheduler/health", { headers: { "x-workspace-id": workspaceId }, signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/socivi/agents/daily-briefing", { headers: { "x-workspace-id": workspaceId }, signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([sch, br]) => {
          if (sch) setSchedulerHealth(sch);
          if (br) setDailyBriefing(br);
        })
        .catch(() => {});
    }
    return () => controller.abort();
  }, [section, workspaceId, selectedPlanId, agents.length, adapters.length, schedulerHealth]);

  // Global keyboard shortcuts (Ctrl/Cmd+K search, Escape close drawers)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setQuickCreateOpen(false);
        setCopilotOpen(false);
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

  const handleSyncRepositories = async () => {
    setSyncMsg(null);
    const res = await fetch("/api/socivi/v23/repositories/sync-from-store", {
      method: "POST",
      headers,
    });
    if (res.ok) {
      const data = (await res.json()) as { backend: string; durable: boolean; syncedBrands: number; syncedContent: number };
      setSyncMsg(
        `Synced ${data.syncedBrands} brand(s) & ${data.syncedContent} content item(s) -> ${data.backend} (durable: ${String(data.durable)}).`,
      );
    }
  };

  const handleRunRoar150Acceptance = async () => {
    const res = await fetch("/api/socivi/v23/magic-upload/v3/roar-150-acceptance", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ count: 150 }),
    });
    if (res.ok) {
      setRoar150Report((await res.json()) as typeof roar150Report);
      setMagicStep(4);
    }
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

  const handleCreateSimpleAutomation = async () => {
    const prompt = `WHEN ${simpleWhen} IF ${simpleCond} THEN ${simpleAct}`;
    const res = await fetch("/api/socivi/workflows/ai-generate", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ prompt, saveAsDraft: true }),
    });
    if (res.ok) {
      setSimpleMsg(
        lang === "vi"
          ? `Đã lưu quy trình nháp: ${simpleWhen} → ${simpleCond} → ${simpleAct}`
          : `Saved draft automation: ${simpleWhen} → ${simpleCond} → ${simpleAct}`,
      );
    }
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
        brandName: workspaceId === "roar-coffee-pilot" ? "ROAR Coffee" : workspaceId === "nexo-pilot" ? "NEXO ERP" : "SOCIVI Brand",
        product: "Multi-channel Content Program",
        objective: "Tăng nhận diện & lead B2B",
        durationDays: 30,
        postsPerDay: 2,
      }),
    });
    setAutopilotResult((await res.json()) as typeof autopilotResult);
  };

  const seedRoar = async () => {
    await fetch("/api/socivi/pilot/roar/seed", { method: "POST", headers: { "x-workspace-id": "roar-coffee-pilot" } });
    setWorkspaceId("roar-coffee-pilot");
    await loadAll();
  };

  const seedNexo = async () => {
    await fetch("/api/socivi/pilot/nexo/seed", { method: "POST", headers: { "x-workspace-id": "nexo-pilot" } });
    setWorkspaceId("nexo-pilot");
    await loadAll();
  };

  const toggleSchedulerPause = async () => {
    const endpoint = schedulerPaused ? "/api/socivi/scheduler/resume" : "/api/socivi/scheduler/pause";
    const res = await fetch(endpoint, { method: "POST" });
    if (res.ok) {
      setSchedulerPausedState(Boolean(((await res.json()) as { pauseState?: { paused?: boolean } }).pauseState?.paused));
    }
  };

  const executionMode = (info?.executionMode as "DEMO" | "SANDBOX" | "LIVE") || "DEMO";
  const activePrimary = findPrimaryNavForSubView(section);
  const visiblePrimaryItems = SOCIVI_PRIMARY_NAV.filter((i) => i.section === "primary" && i.modes.includes(uxMode));
  const visibleAdminItems = SOCIVI_PRIMARY_NAV.filter((i) => i.section === "admin" && i.modes.includes(uxMode));
  const activeSubTabs = activePrimary.subTabs.filter((t) => t.modes.includes(uxMode));
  const isFav = favorites.includes(section);

  const scheduledTodayCount = contentItems.filter((c) => c.publishStatus === "scheduled").length;
  const draftCount = contentItems.filter((c) => c.approvalStatus === "draft").length;
  const pendingApprovalCount = contentItems.filter((c) => c.approvalStatus === "pending_approval").length;
  const failedCount = contentItems.filter((c) => c.publishStatus === "failed").length;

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
          className="rounded-md bg-[#101C35] px-3.5 py-1.5 text-xs font-medium text-white"
        >
          ← {lang === "vi" ? "Quay lại SOCIVI OS" : "Back to SOCIVI OS"}
        </button>
        <SociviLandingShowcase lang={lang} onLaunchOs={() => setShowShowcase(false)} />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-[#F8FAFC]">
      {onboardingOpen && (
        <SociviOnboardingModal
          lang={lang}
          workspaceId={workspaceId}
          onClose={() => setOnboardingOpen(false)}
          onSelectWorkspace={(ws) => setWorkspaceId(ws)}
          onNavigate={navigateTo}
          onComplete={() => void loadAll()}
        />
      )}

      <SociviAiCopilotDrawer
        open={copilotOpen}
        lang={lang}
        workspaceId={workspaceId}
        activeView={section}
        onClose={() => setCopilotOpen(false)}
        onNavigate={navigateTo}
      />

      {/* Global Command Search Palette */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#101C35]/40 px-4 pt-20"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-lg border border-slate-200 bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === "vi" ? "Tìm module, lệnh nhanh... (Ctrl+K)" : "Jump to workspace or tool... (Ctrl+K)"}
                className="flex-1 text-sm text-[#101C35] outline-none"
              />
              <button type="button" onClick={() => setSearchOpen(false)} className="text-slate-400 hover:text-[#101C35]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-72 space-y-1 overflow-y-auto p-2">
              {searchableItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs hover:bg-[#F8FAFC]"
                >
                  <span className="font-medium text-[#101C35]">{item.label}</span>
                  <span className="text-[11px] text-slate-500">{item.group}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex min-h-[700px] flex-col lg:flex-row">
        {/* Collapsible Desktop Sidebar: 8 Primary + 4 Admin */}
        <aside
          className={`hidden shrink-0 flex-col border-r border-slate-800 bg-[#101C35] text-white transition-all lg:flex ${
            sidebarCollapsed ? "w-16" : "w-60"
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/10 p-3">
            {!sidebarCollapsed && <SociviLogo inverted size={26} />}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="rounded-md p-1.5 text-slate-300 hover:bg-white/10"
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          </div>

          <nav className="flex-1 space-y-0.5 overflow-y-auto p-2">
            {visiblePrimaryItems.map((item) => {
              const Icon = PRIMARY_ICON_MAP[item.id];
              const isActive = activePrimary.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.defaultSubView)}
                  className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                    isActive ? "bg-[#2DD4BF] text-[#101C35]" : "text-slate-200 hover:bg-white/10"
                  }`}
                  title={lang === "vi" ? item.vi : item.en}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{lang === "vi" ? item.vi : item.en}</span>}
                </button>
              );
            })}

            <div className="my-2 border-t border-white/10 pt-2">
              {!sidebarCollapsed && (
                <div className="px-2.5 pb-1 text-[10px] font-medium text-slate-400">
                  {lang === "vi" ? "Quản trị" : "Administration"}
                </div>
              )}
              {visibleAdminItems.map((item) => {
                const Icon = PRIMARY_ICON_MAP[item.id];
                const isActive = activePrimary.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.defaultSubView)}
                    className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                      isActive ? "bg-[#2DD4BF] text-[#101C35]" : "text-slate-300 hover:bg-white/10"
                    }`}
                    title={lang === "vi" ? item.vi : item.en}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{lang === "vi" ? item.vi : item.en}</span>}
                  </button>
                );
              })}
            </div>
          </nav>

          {!sidebarCollapsed && (
            <div className="space-y-2 border-t border-white/10 p-3 text-[11px]">
              <div className="text-[10px] font-medium text-slate-400">
                {lang === "vi" ? "Chế độ hiển thị" : "Display Mode"}
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-md bg-slate-900 p-1">
                {(["simple", "professional", "agency"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setUxMode(mode)}
                    title={lang === "vi" ? EXPERIENCE_MODE_META[mode].descVi : EXPERIENCE_MODE_META[mode].descEn}
                    className={`rounded py-1 text-[10px] font-semibold ${
                      uxMode === mode ? "bg-[#2DD4BF] text-[#101C35]" : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {mode === "professional" ? "Pro" : EXPERIENCE_MODE_META[mode].labelEn}
                  </button>
                ))}
              </div>
              <div className="font-mono text-[10px] text-slate-400">
                v{SOCIVI_BRAND.version} · {executionMode}
              </div>
            </div>
          )}
        </aside>

        {/* Main Workspace Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
            <div className="flex min-w-0 items-center gap-2 text-xs">
              <span className="hidden text-slate-400 sm:inline">SOCIVI</span>
              <ChevronRight className="hidden h-3.5 w-3.5 text-slate-300 sm:inline" />
              <span className="truncate font-semibold text-[#101C35]">
                {lang === "vi" ? activePrimary.vi : activePrimary.en}
              </span>
              <button
                type="button"
                onClick={() => toggleFavorite(section)}
                className={`rounded p-1 ${isFav ? "text-amber-500" : "text-slate-300 hover:text-slate-600"}`}
                aria-label={lang === "vi" ? "Ghim yêu thích" : "Pin favorite"}
              >
                <Star className="h-3.5 w-3.5" fill={isFav ? "currentColor" : "none"} />
              </button>
              <span className="text-[11px] font-mono text-slate-500">· {executionMode}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={workspaceId}
                onChange={(e) => setWorkspaceId(e.target.value)}
                className="rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 font-medium text-[#101C35]"
              >
                <option value="roar-coffee-pilot">roar-coffee-pilot (DEMO)</option>
                <option value="nexo-pilot">nexo-pilot (DEMO)</option>
                <option value="demo">demo (DEMO)</option>
                <option value="default">default (DEMO)</option>
              </select>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-slate-600 hover:text-[#101C35] whitespace-nowrap"
                >
                  <ShieldAlert className="h-3.5 w-3.5 text-[#6366F1]" />
                  <span className="font-mono tabular-nums">{dashboard?.notifications.length ?? 0}</span>
                </button>
                {notifOpen && (
                  <div className="absolute right-0 z-30 mt-1 w-72 rounded-md border border-slate-200 bg-white p-2 text-xs">
                    <div className="mb-1.5 flex items-center justify-between px-1 font-semibold text-[#101C35]">
                      <span>{lang === "vi" ? "Thông báo vận hành" : "Notifications"}</span>
                      <button type="button" onClick={() => setNotifOpen(false)} className="text-slate-400 hover:text-slate-700">×</button>
                    </div>
                    {(dashboard?.notifications ?? []).length === 0 ? (
                      <p className="px-1 py-2 text-slate-500">{lang === "vi" ? "Không có cảnh báo mới." : "No active alerts."}</p>
                    ) : (
                      <ul className="space-y-1">
                        {dashboard?.notifications.map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                navigateTo(n.targetView as SociviSubViewId);
                              }}
                              className="w-full rounded px-2 py-1.5 text-left text-[11px] hover:bg-slate-50"
                            >
                              {n.title}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-slate-600 hover:text-[#101C35] whitespace-nowrap"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{lang === "vi" ? "Tìm (Ctrl+K)" : "Search (⌘K)"}</span>
              </button>

              <button
                type="button"
                onClick={() => setCopilotOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-[#6366F1] hover:bg-indigo-50 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Copilot</span>
              </button>

              {/* Persistent Universal Create Button */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setQuickCreateOpen((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-md bg-[#101C35] px-3 py-1.5 font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  <span>{lang === "vi" ? "Tạo mới" : "Create"}</span>
                </button>
                {quickCreateOpen && (
                  <div className="absolute right-0 z-30 mt-1 w-56 rounded-md border border-slate-200 bg-white py-1">
                    {UNIVERSAL_CREATE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => navigateTo(opt.targetView)}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-[#101C35] hover:bg-[#F8FAFC]"
                      >
                        <span>{lang === "vi" ? opt.labelVi : opt.labelEn}</span>
                        {opt.shortcut && <span className="font-mono text-[10px] text-slate-400">{opt.shortcut}</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Mobile Primary Nav Strip */}
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto bg-[#101C35] px-2 py-2 lg:hidden">
            {[...visiblePrimaryItems, ...visibleAdminItems].map((item) => {
              const Icon = PRIMARY_ICON_MAP[item.id];
              const isActive = activePrimary.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.defaultSubView)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                    isActive ? "bg-[#2DD4BF] text-[#101C35]" : "text-slate-200 hover:bg-white/10"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{lang === "vi" ? item.vi : item.en}</span>
                </button>
              );
            })}
          </div>

          {/* Contextual Submenu Tabs */}
          {activeSubTabs.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4">
              {activeSubTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigateTo(tab.id)}
                  className={`border-b-2 px-2 py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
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

          {/* Main Content Viewport */}
          <main className="flex-1 space-y-5 p-4 md:p-6">
            {loading && (
              <div className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs text-slate-500">
                {lang === "vi" ? "Đang đồng bộ dữ liệu workspace..." : "Syncing workspace data..."}
              </div>
            )}

            {/* 1. HOME / TASK-ORIENTED COMMAND CENTER (MP22) */}
            {section === "overview" && (
              <div className="space-y-5">
                {/* Workspace Setup Checklist */}
                {checklist && (
                  <div className="rounded-lg border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base font-semibold text-[#101C35]">
                          {lang === "vi" ? "Trung tâm điều hành SOCIVI" : "SOCIVI Command Center"}
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {lang === "vi"
                            ? `Hoàn thiện thiết lập: ${checklist.completedCount}/${checklist.totalCount} bước (${checklist.progressPct}%) · Chế độ ${executionMode}`
                            : `Setup checklist: ${checklist.completedCount}/${checklist.totalCount} complete (${checklist.progressPct}%) · ${executionMode} mode`}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setOnboardingOpen(true)}
                          className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-[#101C35] hover:bg-slate-50"
                        >
                          {lang === "vi" ? "Mở hướng dẫn thiết lập" : "Open setup wizard"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowShowcase(true)}
                          className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-[#101C35]"
                        >
                          {lang === "vi" ? "Giới thiệu nền tảng" : "Platform showcase"}
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded bg-slate-100">
                      <div className="h-full bg-[#2DD4BF]" style={{ width: `${checklist.progressPct}%` }} />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
                      {checklist.steps.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => navigateTo(st.targetView)}
                          className={`hover:underline ${st.completed ? "font-medium text-teal-700" : "text-slate-600"}`}
                        >
                          {st.completed ? "✓" : "○"} {lang === "vi" ? st.labelVi : st.labelEn}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* V2.4 Time Window Filter & Daily Workbench Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-medium text-slate-500">
                      {lang === "vi" ? "Bàn làm việc:" : "Daily Workbench:"}
                    </span>
                    {[
                      { labelVi: "Tạo bài", labelEn: "Create", target: "content" as SociviSubViewId },
                      { labelVi: "Kiểm duyệt", labelEn: "Approvals", target: "content" as SociviSubViewId },
                      { labelVi: "Đăng thủ công", labelEn: "Manual Publish", target: "publish" as SociviSubViewId },
                      { labelVi: "Sức khỏe dữ liệu", labelEn: "Data Health", target: "settings" as SociviSubViewId },
                      { labelVi: "15 Pilot Brands", labelEn: "15 Pilots", target: "agency" as SociviSubViewId },
                    ].map((act) => (
                      <button
                        key={act.labelEn}
                        type="button"
                        onClick={() => navigateTo(act.target)}
                        className="whitespace-nowrap rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#101C35] hover:bg-slate-50"
                      >
                        {lang === "vi" ? act.labelVi : act.labelEn}
                      </button>
                    ))}
                  </div>
                  <div className="inline-flex rounded border border-slate-200 bg-white p-0.5 text-[11px]">
                    {(["today", "week", "month"] as const).map((win) => (
                      <button
                        key={win}
                        type="button"
                        onClick={() => setSummaryWindow(win)}
                        className={`rounded px-2.5 py-1 font-medium capitalize ${
                          summaryWindow === win ? "bg-[#101C35] text-white" : "text-slate-600 hover:text-[#101C35]"
                        }`}
                      >
                        {win === "today" ? (lang === "vi" ? "Hôm nay" : "Today") : win === "week" ? (lang === "vi" ? "Tuần" : "Week") : lang === "vi" ? "Tháng" : "Month"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Actionable Command Center Cards (Real Workspace Records — Zero Fabricated KPIs) */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {[
                    { label: lang === "vi" ? "Lịch đăng sắp tới" : "Scheduled Posts", val: v24Summary?.kpis.scheduled ?? scheduledTodayCount, target: "calendar" as SociviSubViewId },
                    { label: lang === "vi" ? "Bản nháp cần xử lý" : "Drafts Needing Action", val: v24Summary?.kpis.drafts ?? draftCount, target: "content" as SociviSubViewId },
                    { label: lang === "vi" ? "Chờ phê duyệt" : "Approval Requests", val: v24Summary?.kpis.pendingApprovals ?? pendingApprovalCount, target: "content" as SociviSubViewId },
                    { label: lang === "vi" ? "Job xuất bản lỗi" : "Failed Jobs", val: v24Summary?.kpis.failedJobs ?? failedCount, target: "publish" as SociviSubViewId },
                  ].map((card) => (
                    <button
                      key={card.label}
                      type="button"
                      onClick={() => navigateTo(card.target)}
                      className="rounded-lg border border-slate-200 bg-white p-4 text-left transition-colors hover:bg-slate-50"
                    >
                      <div className="text-xs text-slate-500">{card.label}</div>
                      <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#101C35]">{card.val}</div>
                    </button>
                  ))}
                </div>

                {/* Real Dynamic Catalog Snapshot (No stale hardcoded counts) */}
                <div className="grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 text-xs sm:grid-cols-5">
                  <div>
                    <div className="text-slate-500">{lang === "vi" ? "Mẫu tự động hóa" : "Workflow Templates"}</div>
                    <div className="font-mono text-lg font-semibold tabular-nums text-[#101C35]">
                      {catalog?.counts.workflowTemplates ?? "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">{lang === "vi" ? "AI Agents" : "AI Agents"}</div>
                    <div className="font-mono text-lg font-semibold tabular-nums text-[#101C35]">
                      {catalog?.counts.aiAgents ?? agents.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">{lang === "vi" ? "Nhà cung cấp MXH" : "Social Providers"}</div>
                    <div className="font-mono text-lg font-semibold tabular-nums text-[#101C35]">
                      {catalog?.counts.socialProviders ?? "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">{lang === "vi" ? "Universal Connect" : "Connectors"}</div>
                    <div className="font-mono text-lg font-semibold tabular-nums text-[#101C35]">
                      {catalog?.counts.universalConnectors ?? adapters.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">{lang === "vi" ? "Hệ sinh thái TIM" : "TIM Ecosystem"}</div>
                    <div className="font-mono text-lg font-semibold tabular-nums text-[#101C35]">
                      {catalog?.counts.ecosystemContracts ?? ecosystemContracts.length}
                    </div>
                  </div>
                </div>

                {/* V2.6 Operations Control Center & Contextual AI Operations Assistant */}
                <SociviOpsControlCenter workspaceId={workspaceId} lang={lang} />
                <SociviAiOpsAssistantPanel workspaceId={workspaceId} lang={lang} />

                {/* Scheduler Health & AI Daily Briefing */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-semibold text-[#101C35]">
                        <Clock className="h-4 w-4 text-[#6366F1]" />
                        <span>{lang === "vi" ? "Sức khỏe Scheduler" : "Scheduler Health"}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void toggleSchedulerPause()}
                        className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                          schedulerPaused ? "bg-[#2DD4BF] text-[#101C35]" : "bg-[#101C35] text-white"
                        }`}
                      >
                        {schedulerPaused ? (lang === "vi" ? "Tiếp tục" : "Resume") : lang === "vi" ? "Tạm dừng" : "Pause"}
                      </button>
                    </div>
                    <div className="font-mono text-[11px] text-slate-600">
                      {schedulerHealth?.scheduler?.mode || "loading"} · {schedulerHealth?.scheduler?.ready24x7 ? "24/7 READY" : "LIMITED"} · TZ: {schedulerHealth?.workspaceTimezone || SOCIVI_BRAND.defaultTimezone}
                    </div>
                    <p className="text-slate-500">
                      {schedulerHealth?.scheduler?.limitationDisclosure ||
                        schedulerHealth?.scheduler?.warning ||
                        (lang === "vi" ? "Chưa ghi nhận worker heartbeat." : "No worker heartbeat recorded yet.")}
                    </p>
                  </div>

                  <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-5 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-[#101C35]">
                      <Bot className="h-4 w-4 text-[#6366F1]" />
                      <span>{lang === "vi" ? "Điểm tin AI hôm nay" : "AI Daily Briefing"}</span>
                    </div>
                    {dailyBriefing ? (
                      <>
                        <p className="text-slate-600">{dailyBriefing.summary}</p>
                        <ul className="list-disc space-y-0.5 pl-4 text-slate-700">
                          {dailyBriefing.topPriorities.map((p) => (
                            <li key={p}>{p}</li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      <p className="text-slate-500">N/A</p>
                    )}
                  </div>
                </div>

                {/* Isolated ROAR Coffee & NEXO Pilots */}
                <div className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5 md:flex-row md:items-center">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-[#101C35]">
                      {lang === "vi" ? "Workspace Pilot cô lập (DEMO)" : "Isolated Pilot Workspaces (DEMO)"}
                    </h3>
                    <p className="text-xs text-slate-500">
                      roar-coffee-pilot (CJ000–CJ150 · 4:5, 1:1, 1:1) · nexo-pilot (NX B2B · 2 approved posts/day)
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void seedRoar()}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#101C35] px-3.5 py-2 text-xs font-medium text-[#2DD4BF]"
                    >
                      <Coffee className="h-4 w-4" /> Seed ROAR
                    </button>
                    <button
                      type="button"
                      onClick={() => void seedNexo()}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#6366F1] px-3.5 py-2 text-xs font-medium text-white"
                    >
                      <Layers className="h-4 w-4" /> Seed NEXO
                    </button>
                  </div>
                </div>

                {(favorites.length > 0 || recentViews.length > 0) && (
                  <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-4 text-xs md:grid-cols-2">
                    <div>
                      <div className="mb-1.5 font-semibold text-[#101C35]">{lang === "vi" ? "Đã ghim" : "Favorites"}</div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {favorites.length === 0 ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          favorites.map((id) => (
                            <button key={id} type="button" onClick={() => navigateTo(id)} className="font-medium text-[#6366F1] hover:underline">
                              {id}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1.5 font-semibold text-[#101C35]">{lang === "vi" ? "Gần đây" : "Recent"}</div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {recentViews.map((id) => (
                          <button key={id} type="button" onClick={() => navigateTo(id)} className="text-slate-700 hover:underline">
                            {id}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 2. MAGIC UPLOAD 3.0 (MP24) */}
            {section === "magic-upload" && (
              <div className="space-y-4">
                <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#101C35]">Magic Upload 3.0 — 7-Step Smart Content Factory</h3>
                    <button
                      type="button"
                      onClick={() => void handleRunRoar150Acceptance()}
                      className="rounded-md bg-[#101C35] px-3 py-1.5 text-xs font-medium text-[#2DD4BF]"
                    >
                      {lang === "vi" ? "Chạy kiểm thử 150 bài / 450 ảnh (Dry-Run)" : "Run 150-Item / 450-Image Dry-Run"}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
                    {MAGIC_UPLOAD_STEPS.map((st, idx) => (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => setMagicStep(idx)}
                        className={`rounded border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                          idx === magicStep
                            ? "border-[#101C35] bg-[#101C35] text-[#2DD4BF]"
                            : idx < magicStep
                              ? "border-[#2DD4BF] bg-[#F8FAFC] text-teal-700"
                              : "border-slate-200 bg-white text-slate-500"
                        }`}
                      >
                        {lang === "vi" ? st.vi : st.en}
                      </button>
                    ))}
                  </div>
                  {roar150Report && (
                    <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-[#101C35]">
                      <div className="font-semibold">
                        ROAR 150 Acceptance: {roar150Report.validation.validRows}/{roar150Report.contentCount} valid rows · {roar150Report.mediaReferencedCount} image refs · {roar150Report.totalChunks} resumable chunks · {roar150Report.validation.errorRows} errors
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">{roar150Report.validation.disclosure}</p>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-5 md:flex-row md:items-center">
                  <div>
                    <h3 className="text-sm font-semibold text-[#101C35]">Portable Content Package (`campaign.socivi.zip`)</h3>
                    <p className="text-xs text-slate-500">
                      SHA-256 checksums · Zero secrets exported · ZIP-bomb &amp; path-traversal guarded
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleExportSociviZip()}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#101C35] px-3 py-2 text-xs font-medium text-white"
                    >
                      <Download className="h-3.5 w-3.5 text-[#2DD4BF]" /> Export .socivi.zip
                    </button>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#101C35]">
                      <Upload className="h-3.5 w-3.5" /> Import .socivi.zip
                      <input type="file" accept=".zip" onChange={handleImportSociviZip} className="hidden" />
                    </label>
                  </div>
                </div>
                {pkgMsg && <div className="rounded-md border border-[#2DD4BF] bg-white px-4 py-2.5 text-xs text-[#101C35]">{pkgMsg}</div>}
                <BulkImportCenter workspaceId={workspaceId} lang={lang} onImported={() => void loadAll()} />
              </div>
            )}

            {/* 3. CREATIVE STUDIO (MP25) */}
            {section === "ai-studio" && (
              <div className="space-y-4">
                <SociviV28AiFactoryPanel workspaceId={workspaceId} lang={lang} />
                <SociviAiContentFactoryPanel workspaceId={workspaceId} lang={lang} />
                <div className="grid grid-cols-1 gap-4 text-xs lg:grid-cols-2">
                <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
                  <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-[#101C35]">
                    <Workflow className="h-4 w-4 text-[#6366F1]" /> Flow Studio — Rule-Based Draft Generator
                  </h3>
                  <textarea
                    rows={3}
                    value={aiFlowPrompt}
                    onChange={(e) => setAiFlowPrompt(e.target.value)}
                    className="w-full rounded-md border border-slate-200 bg-[#F8FAFC] p-3"
                  />
                  <button type="button" onClick={() => void handleGenerateAiFlow()} className="rounded-md bg-[#6366F1] px-4 py-2 font-medium text-white">
                    {lang === "vi" ? "Tạo Workflow nháp (Cần duyệt)" : "Generate Draft Workflow"}
                  </button>
                  {aiFlowMsg && <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-2.5 text-slate-700">{aiFlowMsg}</div>}
                </div>

                <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
                  <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-[#101C35]">
                    <ShieldCheck className="h-4 w-4 text-teal-600" /> Brand DNA Compliance Check
                  </h3>
                  <textarea
                    rows={3}
                    value={complianceInput}
                    onChange={(e) => setComplianceInput(e.target.value)}
                    className="w-full rounded-md border border-slate-200 bg-[#F8FAFC] p-3"
                  />
                  <button type="button" onClick={() => void handleBrandCheck()} className="rounded-md bg-[#101C35] px-4 py-2 font-medium text-white">
                    {lang === "vi" ? "Kiểm tra quy tắc thương hiệu" : "Check Compliance"}
                  </button>
                  {complianceResult && (
                    <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-2.5">
                      <div className="font-semibold">
                        Rule Score: {complianceResult.score}/100 · {complianceResult.compliant ? "PASS" : "FLAGGED"}
                      </div>
                      {complianceResult.flaggedWords.length > 0 && (
                        <div className="text-red-700">Flagged: {complianceResult.flaggedWords.join(", ")}</div>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#101C35]">Campaign Autopilot Planner (7 / 30 / 90 / 365 Days · Approval Gate)</h3>
                    <button type="button" onClick={() => void handleRunAutopilot()} className="rounded-md bg-[#2DD4BF] px-4 py-2 font-semibold text-[#101C35]">
                      {lang === "vi" ? "Lập kế hoạch 30 ngày" : "Generate 30-Day Plan"}
                    </button>
                  </div>
                  {autopilotResult && (
                    <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3">
                      <div className="font-medium text-[#101C35]">{autopilotResult.strategySummary}</div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        Planned: {autopilotResult.plannedTotalPosts} posts (Preview: {autopilotResult.previewReturned}) · Human Approval Required
                      </div>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-2">
                  <SociviCreativeStudio lang={lang} />
                </div>
                </div>
              </div>
            )}

            {/* AI WORKFORCE (DYNAMIC COUNT — NO HARDCODED 8!) */}
            {section === "ai-agents" && (
              <div className="space-y-3">
                <div className="text-xs text-slate-600">
                  {lang === "vi"
                    ? `${agents.length} AI Agents được quản trị — không tự đăng LIVE nếu chưa có phê duyệt.`
                    : `${agents.length} governed AI Agents — autonomous live publishing is disabled.`}
                </div>
                <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-2 xl:grid-cols-5">
                  {agents.map((ag) => {
                    const paused = pausedAgentIds.includes(ag.agentId);
                    return (
                      <div key={ag.agentId} className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#101C35]">{ag.name}</span>
                          <span className="font-mono text-[11px] text-[#6366F1]">${ag.monthlyBudgetUsd}/mo</span>
                        </div>
                        <p className="text-[11px] text-slate-600">{lang === "vi" ? ag.roleVi : ag.roleEn}</p>
                        <div className="font-mono text-[10px] text-slate-500">
                          {ag.generationType || "rule_based"} · {ag.executionLimitPerDay ?? 20}/day
                        </div>
                        <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                          <span className="text-[10px] font-medium text-amber-700">
                            {paused ? "PAUSED" : "ACTIVE"}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPausedAgentIds((prev) =>
                                prev.includes(ag.agentId) ? prev.filter((x) => x !== ag.agentId) : [...prev, ag.agentId],
                              )
                            }
                            className="text-[11px] font-medium text-[#6366F1] hover:underline"
                          >
                            {paused ? (lang === "vi" ? "Tiếp tục" : "Resume") : lang === "vi" ? "Tạm dừng" : "Pause"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CONTENT HUB / PLANNING CALENDAR + CAMPAIGNS */}
            {(section === "content" || section === "calendar" || section === "campaigns") && (
              <div className="space-y-6">
                <SociviLifecycleStrip workspaceId={workspaceId} lang={lang} />
                {section === "calendar" && (
                  <SociviSmartCalendarV27Panel
                    workspaceId={workspaceId}
                    lang={lang}
                    onMutated={() => void loadAll()}
                  />
                )}
                {section === "content" && (
                  <>
                    <SociviV28SyncPanel workspaceId={workspaceId} lang={lang} onSynced={() => void loadAll()} />
                    <SociviContentMasterSyncPanel workspaceId={workspaceId} lang={lang} />
                  </>
                )}
                {(section === "calendar" || section === "campaigns") && (
                  <SociviPlanningGapsPanel
                    workspaceId={workspaceId}
                    lang={lang}
                    onCreatePost={() => navigateTo("publish")}
                  />
                )}
                {section !== "campaigns" && (
                  <ContentMasterData
                    workspaceId={workspaceId}
                    items={contentItems}
                    lang={lang}
                    initialView={section === "calendar" ? "calendar" : "table"}
                    onRefresh={() => void loadAll()}
                  />
                )}
                <SociviOperationalWorkbenches
                  lang={lang}
                  workspaceId={workspaceId}
                  initialTab={section === "calendar" || section === "campaigns" ? "campaigns" : "approvals"}
                />
              </div>
            )}

            {section === "media" && <MediaLibraryView workspaceId={workspaceId} lang={lang} />}

            {/* AUTOMATION: Simple (WHEN->CONDITION->ACTION) + Advanced Flow Builder */}
            {(section === "workflows" || section === "templates") && (
              <div className="space-y-4">
                <SociviV29WorkflowEnginePanel workspaceId={workspaceId} lang={lang} />
                <SociviV28WorkflowDryRunPanel workspaceId={workspaceId} lang={lang} />
                <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-xs">
                  <div className="font-semibold text-[#101C35]">
                    {lang === "vi" ? "Tự động hóa đơn giản (WHEN → CONDITION → ACTION)" : "Simple Automation (WHEN → CONDITION → ACTION)"}
                  </div>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
                    <select value={simpleWhen} onChange={(e) => setSimpleWhen(e.target.value)} className="rounded-md border border-slate-200 px-2.5 py-2">
                      <option>New approved content</option>
                      <option>Spreadsheet import finished</option>
                      <option>Every morning at 08:00</option>
                      <option>New inbound lead</option>
                    </select>
                    <select value={simpleCond} onChange={(e) => setSimpleCond(e.target.value)} className="rounded-md border border-slate-200 px-2.5 py-2">
                      <option>Has bilingual captions</option>
                      <option>Passes Brand DNA rules</option>
                      <option>Outside quiet hours</option>
                    </select>
                    <select value={simpleAct} onChange={(e) => setSimpleAct(e.target.value)} className="rounded-md border border-slate-200 px-2.5 py-2">
                      <option>Prepare OnePost queue (approval gate)</option>
                      <option>Generate AI Daily Briefing</option>
                      <option>Notify CRM / NEXO ERP webhook</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => void handleCreateSimpleAutomation()}
                      className="rounded-md bg-[#101C35] px-3 py-2 font-medium text-[#2DD4BF]"
                    >
                      {lang === "vi" ? "Lưu quy trình nháp" : "Save draft rule"}
                    </button>
                  </div>
                  {simpleMsg && <div className="text-teal-700">{simpleMsg}</div>}
                </div>

                <Suspense fallback={<div className="rounded-lg border border-slate-200 bg-white p-6 text-xs text-slate-500">Loading Flow Studio...</div>}>
                  <VisualWorkflowStudio
                    workspaceId={workspaceId}
                    executionMode={executionMode}
                    lang={lang}
                    initialTab={section === "templates" ? "templates" : "studio"}
                  />
                </Suspense>
              </div>
            )}

            {/* ONEPOST 4.0 PUBLISHER + V2.6 UNIVERSAL COMPOSER + V2.5 MANUAL PUBLISHING & APPROVALS */}
            {(section === "publish" || section === "manual-publish" || section === "approvals") && (
              <div className="space-y-6">
                {section === "publish" && (
                  <SociviUniversalComposer workspaceId={workspaceId} lang={lang} />
                )}
                {section === "publish" && (
                  <SociviOnePost
                    workspaceId={workspaceId}
                    lang={lang}
                    items={contentItems}
                    executionMode={executionMode}
                    onRefresh={() => void loadAll()}
                  />
                )}
                <SociviOperationalWorkbenches
                  lang={lang}
                  workspaceId={workspaceId}
                  initialTab={section === "approvals" ? "approvals" : "manual-publish"}
                />
                {section === "publish" && (
                  <Suspense fallback={<div className="rounded-lg border border-slate-200 bg-white p-6 text-xs text-slate-500">Loading Channel Hub...</div>}>
                    <V13GrowthHubView workspaceId={workspaceId} />
                  </Suspense>
                )}
              </div>
            )}

            {(section === "inbox" || section === "commerce") && (
              <Suspense fallback={<div className="rounded-lg border border-slate-200 bg-white p-6 text-xs text-slate-500">Loading Growth Hub...</div>}>
                <V13GrowthHubView workspaceId={workspaceId} />
              </Suspense>
            )}

            {/* HONEST ANALYTICS */}
            {section === "analytics" && (
              <div className="space-y-4">
                <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#101C35]">
                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                    <span>{lang === "vi" ? "Phân tích trung thực (N/A khi chưa có dữ liệu đo thật)" : "Honest Analytics (N/A when unmeasured)"}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs lg:grid-cols-5">
                    {[
                      { label: "Live Reach", value: "N/A" },
                      { label: "Impressions", value: "N/A" },
                      { label: "Engagement", value: "N/A" },
                      { label: "Content Items", value: String(contentItems.length) },
                      { label: "AI Cost Logged", value: "$0.00" },
                    ].map((m) => (
                      <div key={m.label} className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3">
                        <div className="text-[11px] text-slate-500">{m.label}</div>
                        <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#101C35]">{m.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <SociviManualAnalyticsPanel workspaceId={workspaceId} lang={lang} />
                <Suspense fallback={<div className="rounded-lg border border-slate-200 bg-white p-6 text-xs text-slate-500">Loading Growth Hub...</div>}>
                  <V13GrowthHubView workspaceId={workspaceId} />
                </Suspense>
              </div>
            )}

            {/* CONNECTIONS & ECOSYSTEM */}
            {section === "integrations" && (
              <div className="space-y-4">
                <SociviV29OAuthAndVaultPanel workspaceId={workspaceId} lang={lang} />
                <SociviV28ConnectionCenterPanel workspaceId={workspaceId} lang={lang} />
                <SociviSocialConnectionCenter workspaceId={workspaceId} lang={lang} />
                <SociviSocialMatrixV27Panel workspaceId={workspaceId} lang={lang} />
                <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-semibold text-[#101C35]">
                    Universal Connect ({adapters.length} Adapters · {ecosystemEvents.length} Standardized Events)
                  </h3>
                  <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 lg:grid-cols-5">
                    {adapters.map((a) => (
                      <div key={a.id} className="rounded-md border border-slate-200 bg-[#F8FAFC] p-2.5">
                        <div className="truncate font-medium text-[#101C35]">{a.name}</div>
                        <div className="truncate font-mono text-[10px] text-slate-500">{a.status}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <EcosystemIntegrationsView workspaceId={workspaceId} lang={lang} />
              </div>
            )}

            {section === "brand" && (
              <div className="space-y-6">
                <BrandCenterFactory workspaceId={workspaceId} lang={lang} onSavedContent={() => void loadAll()} />
                <SociviOperationalWorkbenches lang={lang} workspaceId={workspaceId} initialTab="brand-kb" />
              </div>
            )}

            {/* HELP CENTER */}
            {section === "help" && (
              <div className="grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-semibold text-[#101C35]">{lang === "vi" ? "Phím tắt" : "Keyboard Shortcuts"}</h3>
                  <ul className="space-y-1.5 text-slate-600">
                    <li><span className="font-mono font-semibold text-[#101C35]">Ctrl / Cmd + K</span> — {lang === "vi" ? "Mở thanh tìm kiếm & điều hướng nhanh" : "Open Command Palette"}</li>
                    <li><span className="font-mono font-semibold text-[#101C35]">Esc</span> — {lang === "vi" ? "Đóng hộp thoại, menu Tạo mới & Copilot" : "Close drawers, modals & menus"}</li>
                  </ul>
                </div>
                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-semibold text-[#101C35]">{lang === "vi" ? "Nguyên tắc vận hành an toàn" : "Honest Operating Modes"}</h3>
                  <p className="text-slate-600">
                    DEMO · MANUAL · CONFIGURATION_REQUIRED · LIVE. {lang === "vi" ? "SOCIVI không tự động bật dịch vụ trả phí hoặc tự đăng LIVE khi chưa có xác nhận." : "SOCIVI never auto-enables paid services or dispatches LIVE posts without explicit approval."}
                  </p>
                </div>
              </div>
            )}

            {/* AGENCY CENTER */}
            {section === "agency" && (
              <div className="space-y-4 text-xs">
                <SociviV29EnterpriseOpsPanel workspaceId={workspaceId} lang={lang} />
                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-semibold text-[#101C35]">
                    {lang === "vi" ? "Agency Center — Đa thương hiệu & Cô lập Workspace" : "Agency Center — Multi-Brand & Workspace Isolation"}
                  </h3>
                  <p className="mt-1 text-slate-500">
                    {lang === "vi"
                      ? "Chế độ Agency chỉ là tùy chọn hiển thị; máy chủ luôn kiểm tra quyền truy cập cho từng workspace."
                      : "Agency mode is a presentation preference only; the server always enforces workspace authorization."}
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {["roar-coffee-pilot", "nexo-pilot", "demo", "default"].map((ws) => (
                      <button
                        key={ws}
                        type="button"
                        onClick={() => setWorkspaceId(ws)}
                        className={`rounded-md border p-3 text-left ${
                          workspaceId === ws ? "border-[#101C35] bg-[#101C35] text-white" : "border-slate-200 bg-[#F8FAFC] text-[#101C35]"
                        }`}
                      >
                        <div className="font-mono font-semibold">{ws}</div>
                        <div className={`mt-0.5 text-[11px] ${workspaceId === ws ? "text-[#2DD4BF]" : "text-slate-500"}`}>
                          Allowlisted DEMO
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
                <SociviEcosystemPilotsV26Panel
                  workspaceId={workspaceId}
                  lang={lang}
                  onSelectWorkspace={(ws) => setWorkspaceId(ws)}
                />
                <SociviV210PilotsPanel workspaceId={workspaceId} lang={lang} />
                <SociviPilotsV27Panel workspaceId={workspaceId} lang={lang} />
                <SociviOperationalWorkbenches lang={lang} workspaceId={workspaceId} initialTab="ecosystem-pilots" />
              </div>
            )}

            {/* TEAM & PERMISSIONS */}
            {section === "team" && (
              <SociviTeamPermissionsPanel workspaceId={workspaceId} lang={lang} />
            )}

            {/* SETTINGS */}
            {section === "settings" && (
              <div className="space-y-5 text-xs">
                <SociviV211GoLiveCenterPanel workspaceId={workspaceId} lang={lang} />
                <SociviV210ReadinessPanel workspaceId={workspaceId} lang={lang} />
                <SociviV29EnterpriseOpsPanel workspaceId={workspaceId} lang={lang} />
                <SociviReadinessV27Panel workspaceId={workspaceId} lang={lang} />
                <SociviOpsControlCenter workspaceId={workspaceId} lang={lang} />
                <SociviPersistenceBackupPanel workspaceId={workspaceId} lang={lang} />
                <SociviOperationalWorkbenches lang={lang} workspaceId={workspaceId} initialTab="data-health" />
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#101C35]">SOCIVI V2.11 Diagnostics</h3>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSyncRepositories()}
                        className="rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-[#101C35]"
                      >
                        Sync Repositories
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownloadBackup()}
                        className="inline-flex items-center gap-1 rounded-md bg-[#101C35] px-2.5 py-1 text-[11px] font-medium text-[#2DD4BF]"
                      >
                        <Download className="h-3 w-3" /> Backup JSON
                      </button>
                    </div>
                  </div>
                  <div>Brand: <span className="font-semibold">{SOCIVI_BRAND.productName}</span></div>
                  <div>Version: <span className="font-mono font-semibold">{SOCIVI_BRAND.version}</span></div>
                  <div>Workspace: <span className="font-mono">{workspaceId}</span></div>
                  <div>Store Backend: <span className="font-mono">{info?.store?.backend || "loading..."}</span></div>
                  <div>Execution Mode: <span className="font-mono font-semibold">{executionMode}</span></div>
                  {syncMsg && <div className="rounded border border-slate-200 bg-[#F8FAFC] p-2 text-teal-700">{syncMsg}</div>}
                  {info?.store?.warning && (
                    <div className="rounded border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-800">{info.store.warning}</div>
                  )}
                </div>

                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#101C35]">Commercial Plans ({plans.length} · billingEnabled: false)</h3>
                    <select
                      value={selectedPlanId}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                      className="rounded-md border border-slate-200 bg-[#F8FAFC] px-2 py-1 text-[11px] font-medium"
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
                            <span className="text-slate-600">{k}</span>
                            <span className="font-mono tabular-nums text-[#101C35]">
                              {c.used} / {c.unlimited ? "∞" : c.limit}
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded bg-slate-100">
                            <div
                              className={`h-full ${c.exceeded ? "bg-red-500" : "bg-[#2DD4BF]"}`}
                              style={{ width: `${c.unlimited ? 5 : Math.max(4, c.utilizationPct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2">
                  <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-[#101C35]">
                    <HardDrive className="h-4 w-4 text-teal-600" /> Media Storage Adapters (Paid Adapters Disabled Until Configured)
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {storageAdapters.map((ad) => (
                      <div key={ad.id} className="space-y-1 rounded-md border border-slate-200 bg-[#F8FAFC] p-3">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-[#101C35]">{ad.displayName}</span>
                          <span className="font-mono text-[10px] text-slate-600">{ad.enabled ? "ENABLED" : "DISABLED"}</span>
                        </div>
                        <p className="text-[10px] text-slate-500">{ad.note}</p>
                      </div>
                    ))}
                  </div>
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
