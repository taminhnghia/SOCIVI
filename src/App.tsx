import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import {
  onAuthStateChanged,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCopy,
  Cloud,
  CloudOff,
  Cpu,
  FileBarChart2,
  Flame,
  Globe,
  HardDriveDownload,
  LayoutDashboard,
  Link2,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  Sun,
  Truck,
  Type,
  UserCog,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { AccountAuthModal } from "./components/AccountAuthModal";
import { CommandPaletteModal } from "./components/CommandPaletteModal";
import { LangToggle } from "./components/LangToggle";
import { LoginGateView } from "./components/LoginGateView";
import { MobileQuickFab } from "./components/MobileQuickFab";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { SupportChatWidget } from "./components/SupportChatWidget";
import { UiVersionSwitcher } from "./components/UiVersionSwitcher";
import {
  getV2RouteDef,
  isV2RolloutEnabled,
  mapClassicSectionToV2Route,
  mapV2RouteToClassicSection,
  resolveUiFromLocation,
  saveUiPreference,
  setV2RolloutEnabled,
  type UiVersion,
  type V2RouteId,
} from "./config/uiVersionRouting";
import { BACKUP_EVENT, getBackupHealth } from "./utils/backupRestore";
import {
  BRAND_UPDATED_EVENT,
  loadWhiteLabelBrandConfig,
  type WhiteLabelBrandConfig,
} from "./utils/brandConfig";
import { mapSaaSPlanIdToCreditTier } from "./utils/creditsRateLimit";
import { CROSS_JUMP_EVENT, type CrossJumpPayload } from "./utils/crossToolBridge";
import {
  applyFontScaleToDom,
  loadFontScale,
  saveFontScale,
  type AppFontScale,
} from "./utils/fontScale";

const BrandKitModal = lazy(() =>
  import("./components/BrandKitModal").then((m) => ({ default: m.BrandKitModal })),
);
const BackupRestoreModal = lazy(() =>
  import("./components/BackupRestoreModal").then((m) => ({ default: m.BackupRestoreModal })),
);
const ExecutiveReportModal = lazy(() =>
  import("./components/ExecutiveReportModal").then((m) => ({ default: m.ExecutiveReportModal })),
);
const WorkspacePresetModal = lazy(() =>
  import("./components/WorkspacePresetModal").then((m) => ({ default: m.WorkspacePresetModal })),
);
const MiniCashbookModal = lazy(() =>
  import("./components/MiniCashbookModal").then((m) => ({ default: m.MiniCashbookModal })),
);
const QuickSnippetsDrawer = lazy(() =>
  import("./components/QuickSnippetsDrawer").then((m) => ({ default: m.QuickSnippetsDrawer })),
);

// Code-split heavy views & portals via React.lazy for fast initial load
const AdminCmsView = lazy(() =>
  import("./components/AdminCmsView").then((m) => ({ default: m.AdminCmsView })),
);
const AiStudioView = lazy(() =>
  import("./components/AiStudioView").then((m) => ({ default: m.AiStudioView })),
);
const AnalyticsView = lazy(() =>
  import("./components/AnalyticsView").then((m) => ({ default: m.AnalyticsView })),
);
const AutomationView = lazy(() =>
  import("./components/AutomationView").then((m) => ({ default: m.AutomationView })),
);
const MiniCatalogPortalView = lazy(() =>
  import("./components/MiniCatalogPortalView").then((m) => ({
    default: m.MiniCatalogPortalView,
  })),
);
const NetworkCrmView = lazy(() =>
  import("./components/NetworkCrmView").then((m) => ({ default: m.NetworkCrmView })),
);
const OrderTrackingPortalView = lazy(() =>
  import("./components/OrderTrackingPortalView").then((m) => ({
    default: m.OrderTrackingPortalView,
  })),
);
const OverviewView = lazy(() =>
  import("./components/OverviewView").then((m) => ({ default: m.OverviewView })),
);
const RoasterMobileView = lazy(() =>
  import("./components/RoasterMobileView").then((m) => ({ default: m.RoasterMobileView })),
);
const SchedulerView = lazy(() =>
  import("./components/SchedulerView").then((m) => ({ default: m.SchedulerView })),
);
const SecurityCloudView = lazy(() =>
  import("./components/SecurityCloudView").then((m) => ({ default: m.SecurityCloudView })),
);
const SelfOrderPortalView = lazy(() =>
  import("./components/SelfOrderPortalView").then((m) => ({
    default: m.SelfOrderPortalView,
  })),
);
const SocialConnectionsView = lazy(() =>
  import("./components/SocialConnectionsView").then((m) => ({
    default: m.SocialConnectionsView,
  })),
);
const CoffeeExperiencePortalView = lazy(() =>
  import("./components/CoffeeExperiencePortalView").then((m) => ({
    default: m.CoffeeExperiencePortalView,
  })),
);
const B2BCafeProfitCalculatorView = lazy(() =>
  import("./components/B2BCafeProfitCalculatorView").then((m) => ({
    default: m.B2BCafeProfitCalculatorView,
  })),
);
const WarRoomTvView = lazy(() =>
  import("./components/WarRoomTvView").then((m) => ({
    default: m.WarRoomTvView,
  })),
);
const SaaSLandingView = lazy(() =>
  import("./components/SaaSLandingView").then((m) => ({
    default: m.SaaSLandingView,
  })),
);
const LegalDocsView = lazy(() =>
  import("./components/LegalDocsView").then((m) => ({
    default: m.LegalDocsView,
  })),
);
const WikiGuideView = lazy(() =>
  import("./components/WikiGuideView").then((m) => ({
    default: m.WikiGuideView,
  })),
);
const ClientApprovalPortalView = lazy(() =>
  import("./components/ClientApprovalPortalView").then((m) => ({
    default: m.ClientApprovalPortalView,
  })),
);
const ReviewCollectorPortalView = lazy(() =>
  import("./components/ReviewCollectorPortalView").then((m) => ({
    default: m.ReviewCollectorPortalView,
  })),
);
const PromoLandingPortalView = lazy(() =>
  import("./components/PromoLandingPortalView").then((m) => ({
    default: m.PromoLandingPortalView,
  })),
);
const SociviV2Shell = lazy(() =>
  import("./v2/SociviV2Shell").then((m) => ({
    default: m.SociviV2Shell,
  })),
);

// Hover-triggered chunk prefetch map so switching tabs feels 0ms instant
const PREFETCH_LOADERS: Record<NavSection, () => Promise<unknown>> = {
  overview: () => import("./components/OverviewView"),
  automation: () => import("./components/AutomationView"),
  "ai-studio": () => import("./components/AiStudioView"),
  scheduler: () => import("./components/SchedulerView"),
  connections: () => import("./components/SocialConnectionsView"),
  "network-crm": () => import("./components/NetworkCrmView"),
  analytics: () => import("./components/AnalyticsView"),
  "security-cloud": () => import("./components/SecurityCloudView"),
  "admin-cms": () => import("./components/AdminCmsView"),
  "wiki-guide": () => import("./components/WikiGuideView"),
};
const prefetchedSections = new Set<NavSection>();
function prefetchSection(section: NavSection): void {
  if (prefetchedSections.has(section)) return;
  prefetchedSections.add(section);
  void PREFETCH_LOADERS[section]?.().catch(() => {
    prefetchedSections.delete(section);
  });
}
import {
  INITIAL_ALERTS,
  INITIAL_ANTI_BAN,
  INITIAL_AUDIT_LOGS,
  INITIAL_BACKUPS,
  INITIAL_CONTACTS,
  INITIAL_FANPAGES,
  INITIAL_PERSONA,
  INITIAL_POSTS,
  INITIAL_SCENARIOS,
  INITIAL_TEAM,
  INITIAL_TREND_RADAR,
  STUDIO_ASSETS,
} from "./data/seedData";
import { createRoarCoffeePreset } from "./data/roarCoffeePreset";
import {
  auth,
  clearGoogleAccessToken,
  db,
  formatFirebaseAuthError,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
} from "./firebase";
import { TRANSLATIONS } from "./i18n/translations";
import {
  getAiEngineMode,
  setAiEngineMode,
  subscribeAiEngineMode,
  type AiEngineMode,
} from "./utils/aiClient";
import {
  exportCeoMonthlyReportExcel,
  exportCeoMonthlyReportPdf,
  exportCeoMonthlyReportWord,
  loadDailySnapshots,
  saveDailyAutoSnapshot,
} from "./utils/ceoReportsAndForecast";
import { saveOrders } from "./utils/orderLabelsPdf";
import {
  canAccessSection,
  canOpenRoasterMode,
  fetchManagedMembers,
  logoutMemberAccount,
  resolveGoogleUserAccount,
  ROLE_META,
  type AuthenticatedAccount,
} from "./utils/rbacAuth";
import { subscribeWorkspaceSync } from "./utils/workspaceSync";
import {
  ensureProductionDataSafeOnBoot,
  hydrateWorkspaceVaultFromCloud,
  scheduleCloudVaultSync,
} from "./utils/productionDataGuard";
import {
  ensureGoogleUserSubscription,
  evaluateSubscriptionAccess,
  isSuperAdminEmail,
  type SaaSSubscriptionRecord,
} from "./utils/saasSubscriptionEngine";
import {
  formatRelativeTimeVi,
  markAllSaaSNotificationsRead,
  markSaaSNotificationRead,
  maybeNotifyExpiringSoon,
  subscribeSaaSNotifications,
  type SaaSNotificationItem,
} from "./utils/saasNotifications";
import {
  SubscriptionAccessGate,
  SubscriptionStatusBanner,
} from "./components/SubscriptionAccessGate";
import type {
  AntiBanConfig,
  AutomationScenario,
  CloudBackupSnapshot,
  CmsAuditLog,
  ContactLead,
  ExecutionLogEntry,
  FanpageAccount,
  Language,
  NavSection,
  PersonaProfile,
  PushAlert,
  ScheduledPost,
  TeamMember,
  UserRole,
} from "./types/app";

const STORAGE_KEY = "socialflow_workspace_v1";
ensureProductionDataSafeOnBoot();

let docIdCounter = 0;

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
}

function createUniqueDocId(prefix: string): string {
  docIdCounter = (docIdCounter + 1) % 100000;
  const rand = Math.random().toString(36).slice(2, 7);
  return sanitizeId(`${prefix}_${Date.now()}_${docIdCounter}_${rand}`);
}

function isLocalSeedId(id: string): boolean {
  return (
    id.startsWith("fp-") ||
    id.startsWith("roar-fp-") ||
    id.startsWith("post-") ||
    id.startsWith("roar-post-") ||
    id.startsWith("lead-") ||
    id.startsWith("roar-lead-")
  );
}

const VALID_POST_CONTENT_TYPES = new Set(["post", "short_video", "image_series", "group_post"]);
const VALID_PLATFORMS = new Set(["facebook", "tiktok", "instagram", "youtube", "threads", "group"]);
const VALID_POST_STATUSES = new Set(["draft", "pending_approval", "scheduled", "published"]);
const VALID_FRIEND_STATUSES = new Set(["discovered", "requested", "connected", "nurturing"]);
const VALID_PAGE_STATUSES = new Set(["active", "warmup", "paused"]);

const DEMO_STORAGE_KEY = "socialflow_workspace_demo_v1";

function getWorkspaceStorageKey(namespace: string): string {
  return namespace === "demo"
    ? DEMO_STORAGE_KEY
    : `socialflow_workspace_acct_${sanitizeId(namespace)}`;
}

function readWorkspaceStore(namespace: string): Record<string, unknown> | null {
  try {
    const key = getWorkspaceStorageKey(namespace);
    const raw =
      localStorage.getItem(key) ??
      (namespace === "demo" ? localStorage.getItem(STORAGE_KEY) : null);
    if (!raw) return null;
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function loadLocal<T>(field: string, fallback: T, namespace = "demo"): T {
  const parsed = readWorkspaceStore(namespace);
  if (!parsed) return fallback;
  return (parsed[field] as T) ?? fallback;
}

function createBlankAccountPersona(displayName: string, email?: string | null): PersonaProfile {
  return {
    name: displayName || "Tài khoản SocialFlow",
    roleTitle: email ? `Không gian làm việc · ${email}` : "Chủ sở hữu hệ thống SocialFlow",
    tone: "Chuyên nghiệp, rõ ràng, tự nhiên và đúng bản sắc thương hiệu riêng.",
    writingPrinciples:
      "Tập trung vào giá trị thực tế cho khách hàng mục tiêu, mở đầu ngắn gọn và kết bài bằng lời kêu gọi hành động rõ ràng.",
    memoryNotes: [],
  };
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => loadLocal<Language>("lang", "vi"));
  const [activeNav, setActiveNav] = useState<NavSection>("overview");
  const [v2RolloutEnabled, setV2RolloutEnabledState] = useState<boolean>(() => isV2RolloutEnabled());
  const [activeUiVersion, setActiveUiVersion] = useState<UiVersion>(() =>
    resolveUiFromLocation({
      pathname: typeof window !== "undefined" ? window.location.pathname : "/",
      v2Enabled: isV2RolloutEnabled(),
    }).version,
  );
  const [activeV2Route, setActiveV2Route] = useState<V2RouteId>(() =>
    resolveUiFromLocation({
      pathname: typeof window !== "undefined" ? window.location.pathname : "/",
      v2Enabled: isV2RolloutEnabled(),
    }).v2Route,
  );
  useEffect(() => {
    const onPopState = () => {
      const next = resolveUiFromLocation({
        pathname: window.location.pathname,
        v2Enabled: v2RolloutEnabled,
      });
      setActiveUiVersion(next.version);
      setActiveV2Route(next.v2Route);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [v2RolloutEnabled]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [launchTopic, setLaunchTopic] = useState("");
  const [studioInitialTab, setStudioInitialTab] = useState<string | undefined>(undefined);
  const [schedulerInitialTab, setSchedulerInitialTab] = useState<string | undefined>(undefined);
  const [crmInitialTab, setCrmInitialTab] = useState<string | undefined>(undefined);
  const [automationInitialTab, setAutomationInitialTab] = useState<string | undefined>(undefined);
  const [cmsInitialTab, setCmsInitialTab] = useState<string | undefined>(undefined);
  const [workspaceVersion, setWorkspaceVersion] = useState(0);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [roasterModeOpen, setRoasterModeOpen] = useState(false);
  const [userSubscription, setUserSubscription] = useState<SaaSSubscriptionRecord | null>(null);
  const [subscriptionLoaded, setSubscriptionLoaded] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [demoPreviewWhilePending, setDemoPreviewWhilePending] = useState(false);
  const [saasNotifications, setSaasNotifications] = useState<SaaSNotificationItem[]>([]);
  const [brandConfig, setBrandConfig] = useState<WhiteLabelBrandConfig>(() =>
    loadWhiteLabelBrandConfig(),
  );
  const prevTopNotifIdRef = useRef<string | null>(null);

  useEffect(() => {
    const refreshBrand = () => setBrandConfig(loadWhiteLabelBrandConfig());
    window.addEventListener(BRAND_UPDATED_EVENT, refreshBrand);
    window.addEventListener("storage", refreshBrand);
    return () => {
      window.removeEventListener(BRAND_UPDATED_EVENT, refreshBrand);
      window.removeEventListener("storage", refreshBrand);
    };
  }, []);
  const [activeAccount, setActiveAccount] = useState<AuthenticatedAccount | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.sessionStorage.getItem("socialflow_session_account_v1");
      return raw ? (JSON.parse(raw) as AuthenticatedAccount) : null;
    } catch {
      return null;
    }
  });
  const [demoUnlocked, setDemoUnlocked] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.sessionStorage.getItem("socialflow_demo_unlocked_v1") === "1";
    } catch {
      return false;
    }
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem("socialflow_theme_v1") === "dark";
    } catch {
      return false;
    }
  });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastUndo, setToastUndo] = useState<{ label: string; onUndo: () => void } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const syncedFanpageIdsRef = useRef<Set<string>>(new Set());
  const syncedPostIdsRef = useRef<Set<string>>(new Set());
  const syncedContactIdsRef = useRef<Set<string>>(new Set());
  const loadedNamespaceRef = useRef<string>("demo");

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", darkMode);
    try {
      window.localStorage.setItem("socialflow_theme_v1", darkMode ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const [fontScale, setFontScale] = useState<AppFontScale>(() => loadFontScale());
  const [brandKitOpen, setBrandKitOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [cashbookOpen, setCashbookOpen] = useState(false);
  const [snippetsOpen, setSnippetsOpen] = useState(false);
  const [backupNeedsReminder, setBackupNeedsReminder] = useState<boolean>(
    () => getBackupHealth().needsReminder,
  );

  useEffect(() => {
    applyFontScaleToDom(fontScale);
  }, [fontScale]);

  useEffect(() => {
    const syncBackup = () => setBackupNeedsReminder(getBackupHealth().needsReminder);
    window.addEventListener(BACKUP_EVENT, syncBackup);
    return () => window.removeEventListener(BACKUP_EVENT, syncBackup);
  }, []);

  useEffect(() => {
    const onCrossJump = (evt: Event) => {
      const detail = (evt as CustomEvent<CrossJumpPayload>).detail;
      if (!detail?.section) return;
      handleDeepJump(detail.section, detail.subTab);
      if (detail.toast) {
        showToast(detail.toast);
      }
    };
    window.addEventListener(CROSS_JUMP_EVENT, onCrossJump);
    return () => window.removeEventListener(CROSS_JUMP_EVENT, onCrossJump);
  }, []);

  const handleToggleFontScale = () => {
    setFontScale((prev) => {
      const next: AppFontScale = prev === "large" ? "standard" : "large";
      saveFontScale(next);
      showToast(
        next === "large"
          ? lang === "vi"
            ? "Đã bật chế độ Cỡ Chữ Lớn (A+) dễ đọc toàn app"
            : "Large text readability mode enabled"
          : lang === "vi"
            ? "Đã chuyển về Cỡ Chữ Tiêu Chuẩn"
            : "Standard text size restored",
      );
      return next;
    });
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (activeAccount) {
        window.sessionStorage.setItem("socialflow_session_account_v1", JSON.stringify(activeAccount));
      } else {
        window.sessionStorage.removeItem("socialflow_session_account_v1");
      }
    } catch {
      // ignore sessionStorage errors
    }
  }, [activeAccount]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (demoUnlocked) {
        window.sessionStorage.setItem("socialflow_demo_unlocked_v1", "1");
      } else {
        window.sessionStorage.removeItem("socialflow_demo_unlocked_v1");
      }
    } catch {
      // ignore sessionStorage errors
    }
  }, [demoUnlocked]);

  const showToast = (message: string, undo?: { label: string; onUndo: () => void }) => {
    setToastMsg(message);
    setToastUndo(undo ?? null);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(
      () => {
        setToastMsg(null);
        setToastUndo(null);
      },
      undo ? 5500 : 3200,
    );
  };

  const [trackPortalState, setTrackPortalState] = useState<{
    open: boolean;
    code?: string;
  }>(() => {
    if (typeof window === "undefined") return { open: false };
    const params = new URLSearchParams(window.location.search);
    if (params.get("track") === "1") {
      return { open: true, code: params.get("code") || undefined };
    }
    return { open: false };
  });

  const [catalogPortalState, setCatalogPortalState] = useState<{
    open: boolean;
    refCode?: string;
  }>(() => {
    if (typeof window === "undefined") return { open: false };
    const params = new URLSearchParams(window.location.search);
    if (params.get("catalog") === "1") {
      return { open: true, refCode: params.get("ref") || undefined };
    }
    return { open: false };
  });

  const [portalState, setPortalState] = useState<{
    open: boolean;
    sku?: string;
    refCode?: string;
    lot?: string;
  }>(() => {
    if (typeof window === "undefined") return { open: false };
    const params = new URLSearchParams(window.location.search);
    if (params.get("order") === "1") {
      return {
        open: true,
        sku: params.get("sku") || undefined,
        refCode: params.get("ref") || undefined,
        lot: params.get("lot") || undefined,
      };
    }
    return { open: false };
  });

  const [experiencePortalState, setExperiencePortalState] = useState<{
    open: boolean;
    mode: "quiz" | "brew";
  }>(() => {
    if (typeof window === "undefined") return { open: false, mode: "quiz" };
    const params = new URLSearchParams(window.location.search);
    if (params.get("quiz") === "1") return { open: true, mode: "quiz" };
    if (params.get("brew") === "1") return { open: true, mode: "brew" };
    return { open: false, mode: "quiz" };
  });

  const [b2bCalcOpen, setB2bCalcOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("calc") === "1";
  });

  const [warRoomOpen, setWarRoomOpen] = useState(false);
  const [unauthView, setUnauthView] = useState<"landing" | "login">(() => {
    if (typeof window === "undefined") return "landing";
    return new URLSearchParams(window.location.search).get("login") === "1" ? "login" : "landing";
  });
  const [landingOverlayOpen, setLandingOverlayOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const params = new URLSearchParams(window.location.search);
    if (params.get("app") === "1" || params.get("login") === "1") return false;
    return true;
  });
  const [legalDocMode, setLegalDocMode] = useState<"privacy" | "terms" | null>(() => {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(window.location.search);
    if (params.get("privacy") === "1") return "privacy";
    if (params.get("terms") === "1") return "terms";
    return null;
  });
  const [publicWikiOpen, setPublicWikiOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("wiki") === "1";
  });
  const [approvalPortalToken, setApprovalPortalToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search).get("approval") || null;
  });
  const [reviewPortalToken, setReviewPortalToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search).get("review") || null;
  });
  const [promoPortalSlug, setPromoPortalSlug] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search).get("promo") || null;
  });

  // Auth & Cloud Sync State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [offlineMode, setOfflineMode] = useState<boolean>(() => !navigator.onLine);
  const [aiEngine, setAiEngine] = useState<AiEngineMode>(() => getAiEngineMode());
  const [pendingOfflineSyncCount, setPendingOfflineSyncCount] = useState(0);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean>(() =>
    loadLocal("twoFactorEnabled", false),
  );
  const [twoFactorVerified, setTwoFactorVerified] = useState<boolean>(() =>
    loadLocal("twoFactorVerified", false),
  );

  // Core Domain State (persisted to localStorage + synced to Firestore when signed in)
  const [fanpages, setFanpages] = useState<FanpageAccount[]>(() =>
    loadLocal("fanpages", INITIAL_FANPAGES),
  );
  const [posts, setPosts] = useState<ScheduledPost[]>(() =>
    loadLocal("posts", INITIAL_POSTS),
  );
  const [contacts, setContacts] = useState<ContactLead[]>(() =>
    loadLocal("contacts", INITIAL_CONTACTS),
  );
  const [backups, setBackups] = useState<CloudBackupSnapshot[]>(() =>
    loadLocal("backups", INITIAL_BACKUPS),
  );
  const [persona, setPersona] = useState<PersonaProfile>(() =>
    loadLocal("persona", INITIAL_PERSONA),
  );
  const [antiBan, setAntiBan] = useState<AntiBanConfig>(() =>
    loadLocal("antiBan", INITIAL_ANTI_BAN),
  );
  const [team, setTeam] = useState<TeamMember[]>(() => loadLocal("team", INITIAL_TEAM));
  const [auditLogs, setAuditLogs] = useState<CmsAuditLog[]>(() =>
    loadLocal("auditLogs", INITIAL_AUDIT_LOGS),
  );
  const [alerts, setAlerts] = useState<PushAlert[]>(INITIAL_ALERTS);
  const [scenarios, setScenarios] = useState<AutomationScenario[]>(() =>
    loadLocal("scenarios", INITIAL_SCENARIOS),
  );
  const [executionLogs, setExecutionLogs] = useState<ExecutionLogEntry[]>(() =>
    loadLocal("executionLogs", [
      {
        id: "ex-init-1",
        scenarioName: "Bão View Chéo Đa Fanpage 24h",
        stepTitle: "Kéo view chéo giãn cách 45 phút sang Fanpage vệ tinh",
        channel: "Kinh Doanh Thực Chiến 24h",
        timestamp: "09:05:12",
        outcome: "Hoàn tất · +1.420 lượt xem chuyển tiếp",
      },
      {
        id: "ex-init-2",
        scenarioName: "Kết Bạn Chuẩn Tệp SĐT & Chăm Sóc Tự Nhiên",
        stepTitle: "Gửi lời mời kết bạn giãn cách an toàn",
        channel: "Facebook Cá nhân",
        timestamp: "08:40:05",
        outcome: "Đã gửi 12 lời mời · An toàn Anti-Ban",
      },
    ]),
  );
  const [autoPilotEnabled, setAutoPilotEnabled] = useState<boolean>(true);
  const nextAutoTickSeconds = 30;
  const [runningScenarioId, setRunningScenarioId] = useState<string | null>(null);

  const t = TRANSLATIONS[lang];
  const isRealSignedInAccount = Boolean(user || activeAccount);
  const workspaceNamespace = demoPreviewWhilePending
    ? "demo"
    : user
      ? `google_${user.uid}`
      : activeAccount
        ? `member_${activeAccount.id}`
        : "demo";
  const ownerId = user?.uid || activeAccount?.id || "local-demo";
  const currentRole: UserRole = activeAccount?.role ?? "admin";
  const currentCustomSections = activeAccount?.customSections;
  const subscriptionEval = useMemo(
    () =>
      evaluateSubscriptionAccess(
        userSubscription,
        user?.email || activeAccount?.email || null,
      ),
    [userSubscription, user?.email, activeAccount?.email],
  );
  const hasSectionAccess = (sec: NavSection) => {
    if (sec === "wiki-guide") return true;
    if (!canAccessSection(currentRole, sec, currentCustomSections)) return false;
    if (user && !subscriptionEval.isSuperAdmin && subscriptionEval.allowed) {
      return subscriptionEval.allowedSections.includes(sec);
    }
    return true;
  };

  // Switch workspace cleanly whenever active account changes (Google Account vs Member vs Demo)
  useEffect(() => {
    if (loadedNamespaceRef.current === workspaceNamespace) return;

    const stored = readWorkspaceStore(workspaceNamespace);
    if (workspaceNamespace === "demo") {
      setFanpages((stored?.fanpages as FanpageAccount[]) ?? INITIAL_FANPAGES);
      setPosts((stored?.posts as ScheduledPost[]) ?? INITIAL_POSTS);
      setContacts((stored?.contacts as ContactLead[]) ?? INITIAL_CONTACTS);
      setBackups((stored?.backups as CloudBackupSnapshot[]) ?? INITIAL_BACKUPS);
      setPersona((stored?.persona as PersonaProfile) ?? INITIAL_PERSONA);
      setAntiBan((stored?.antiBan as AntiBanConfig) ?? INITIAL_ANTI_BAN);
      setAuditLogs((stored?.auditLogs as CmsAuditLog[]) ?? INITIAL_AUDIT_LOGS);
      setScenarios((stored?.scenarios as AutomationScenario[]) ?? INITIAL_SCENARIOS);
      setExecutionLogs((stored?.executionLogs as ExecutionLogEntry[]) ?? []);
      setAlerts(INITIAL_ALERTS);
    } else {
      const accountName = user?.displayName || activeAccount?.displayName || "Tài khoản của bạn";
      const accountEmail = user?.email || activeAccount?.email || null;
      setFanpages((stored?.fanpages as FanpageAccount[]) ?? []);
      setPosts((stored?.posts as ScheduledPost[]) ?? []);
      setContacts((stored?.contacts as ContactLead[]) ?? []);
      setBackups((stored?.backups as CloudBackupSnapshot[]) ?? []);
      setPersona(
        (stored?.persona as PersonaProfile) ??
          createBlankAccountPersona(accountName, accountEmail),
      );
      setAntiBan((stored?.antiBan as AntiBanConfig) ?? INITIAL_ANTI_BAN);
      setAuditLogs((stored?.auditLogs as CmsAuditLog[]) ?? []);
      setScenarios((stored?.scenarios as AutomationScenario[]) ?? []);
      setExecutionLogs((stored?.executionLogs as ExecutionLogEntry[]) ?? []);
      setAlerts([
        {
          id: `al-acct-${Date.now()}`,
          title:
            lang === "vi"
              ? `Không gian riêng: ${accountName}`
              : `Private Workspace: ${accountName}`,
          message:
            lang === "vi"
              ? "Dữ liệu tài khoản này hoàn toàn tách biệt với bản Demo và đồng bộ riêng theo tài khoản của bạn."
              : "This workspace is strictly isolated to your signed-in account.",
          severity: "info",
          time: lang === "vi" ? "Vừa xong" : "Just now",
          read: false,
        },
      ]);
    }
    loadedNamespaceRef.current = workspaceNamespace;
    setWorkspaceVersion((v) => v + 1);
  }, [workspaceNamespace, user, activeAccount, lang]);

  // Debounced per-account localStorage persistence (450ms) — strictly isolated per namespace
  useEffect(() => {
    if (loadedNamespaceRef.current !== workspaceNamespace) return;
    const targetKey = getWorkspaceStorageKey(workspaceNamespace);
    const handle = window.setTimeout(() => {
      try {
        localStorage.setItem(
          targetKey,
          JSON.stringify({
            lang,
            fanpages,
            posts,
            contacts,
            backups,
            persona,
            antiBan,
            team,
            auditLogs,
            scenarios,
            executionLogs: executionLogs.slice(0, 40),
            twoFactorEnabled,
            twoFactorVerified,
          }),
        );
        if (user && !offlineMode && workspaceNamespace !== "demo") {
          scheduleCloudVaultSync(user.uid, workspaceNamespace);
        }
      } catch {
        // Storage quota ignored cleanly
      }
    }, 450);
    return () => window.clearTimeout(handle);
  }, [
    workspaceNamespace,
    user,
    offlineMode,
    lang,
    fanpages,
    posts,
    contacts,
    backups,
    persona,
    antiBan,
    team,
    auditLogs,
    scenarios,
    executionLogs,
    twoFactorEnabled,
    twoFactorVerified,
  ]);

  // Real-time Cross-Tab Workspace Sync (Orders, Roaster completions, Catalog edits)
  useEffect(() => {
    return subscribeWorkspaceSync((msg) => {
      setWorkspaceVersion((v) => v + 1);
      if (user && !offlineMode && workspaceNamespace !== "demo") {
        scheduleCloudVaultSync(user.uid, workspaceNamespace);
      }
      if (msg.summary) showToast(msg.summary);
    });
  }, [user, offlineMode, workspaceNamespace]);

  // Hydrate persistent Cloud Vault once per Google sign-in (survives Vercel redeploys & device switches)
  const hydratedVaultUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (!authReady || !user || offlineMode || workspaceNamespace === "demo") return;
    if (hydratedVaultUidRef.current === user.uid) return;
    hydratedVaultUidRef.current = user.uid;

    void hydrateWorkspaceVaultFromCloud(user.uid, workspaceNamespace).then(({ hydratedKeys }) => {
      if (hydratedKeys > 0) {
        const stored = readWorkspaceStore(workspaceNamespace);
        if (stored) {
          if (Array.isArray(stored.fanpages)) setFanpages(stored.fanpages as FanpageAccount[]);
          if (Array.isArray(stored.posts)) setPosts(stored.posts as ScheduledPost[]);
          if (Array.isArray(stored.contacts)) setContacts(stored.contacts as ContactLead[]);
          if (Array.isArray(stored.backups)) setBackups(stored.backups as CloudBackupSnapshot[]);
          if (stored.persona) setPersona(stored.persona as PersonaProfile);
          if (stored.antiBan) setAntiBan(stored.antiBan as AntiBanConfig);
          if (Array.isArray(stored.auditLogs)) setAuditLogs(stored.auditLogs as CmsAuditLog[]);
          if (Array.isArray(stored.scenarios)) setScenarios(stored.scenarios as AutomationScenario[]);
        }
        void fetchManagedMembers().then((members) => {
          if (members.length > 0) setTeam(members);
        });
        setWorkspaceVersion((v) => v + 1);
      }
    });
  }, [authReady, user, offlineMode, workspaceNamespace]);

  // Automatic Daily Safety Snapshot (runs once after initial render, max 7 daily checkpoints, zero secrets)
  const snapshotTakenRef = useRef(false);
  useEffect(() => {
    if (snapshotTakenRef.current) return;
    const tId = window.setTimeout(() => {
      snapshotTakenRef.current = true;
      saveDailyAutoSnapshot({ fanpages, posts, contacts, scenarios, persona });
    }, 1500);
    return () => window.clearTimeout(tId);
  }, [fanpages, posts, contacts, scenarios, persona]);

  // Performance-Optimized Auto-Pilot Engine (fires once every 30s — zero 1-second root re-renders!)
  useEffect(() => {
    if (!autoPilotEnabled) return;
    const timer = window.setInterval(() => {
      setScenarios((current) => {
        let executedInfo: { scenarioName: string; stepTitle: string; channel: string } | null =
          null;
        const updated = current.map((sc) => {
          if (!sc.enabled || executedInfo) return sc;
          const pendingIdx = sc.steps.findIndex((st) => st.status === "pending");
          if (pendingIdx === -1) return sc;
          const targetStep = sc.steps[pendingIdx];
          executedInfo = {
            scenarioName: sc.name,
            stepTitle: targetStep.actionTitle,
            channel: targetStep.channel,
          };
          const nextSteps = sc.steps.map((st, idx) =>
            idx === pendingIdx ? { ...st, status: "done" as const } : st,
          );
          return {
            ...sc,
            runsCompleted: sc.runsCompleted + 1,
            lastRunAt: new Date().toLocaleTimeString("vi-VN"),
            steps: nextSteps,
          };
        });

        if (executedInfo) {
          const info = executedInfo as {
            scenarioName: string;
            stepTitle: string;
            channel: string;
          };
          setExecutionLogs((logs) => [
            {
              id: `ex-${Date.now()}`,
              scenarioName: info.scenarioName,
              stepTitle: info.stepTitle,
              channel: info.channel,
              timestamp: new Date().toLocaleTimeString("vi-VN"),
              outcome:
                lang === "vi"
                  ? "Tự động chạy theo lịch · Thành công"
                  : "Auto-scheduled run · Completed",
            },
            ...logs.slice(0, 39),
          ]);
        }
        return updated;
      });
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [autoPilotEnabled, lang]);

  // Listen to browser online/offline events
  useEffect(() => {
    const onOnline = () => setOfflineMode(false);
    const onOffline = () => setOfflineMode(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    return subscribeAiEngineMode(setAiEngine);
  }, []);

  // Global Power Keyboard Shortcuts: Ctrl+K, N (New Order), G+O/A/S/C/R (Jump), ? (Palette)
  useEffect(() => {
    let awaitingGo = false;
    let goTimer: number | null = null;

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (awaitingGo) {
        awaitingGo = false;
        if (goTimer) window.clearTimeout(goTimer);
        const goMap: Record<string, NavSection> = {
          o: "overview",
          a: "automation",
          s: "scheduler",
          k: "connections",
          c: "network-crm",
          r: "analytics",
        };
        if (goMap[k] && canAccessSection(currentRole, goMap[k], currentCustomSections)) {
          e.preventDefault();
          setActiveNav(goMap[k]);
        }
        return;
      }

      if (k === "g") {
        awaitingGo = true;
        if (goTimer) window.clearTimeout(goTimer);
        goTimer = window.setTimeout(() => {
          awaitingGo = false;
        }, 900);
        return;
      }

      if (k === "n" && canAccessSection(currentRole, "network-crm", currentCustomSections)) {
        e.preventDefault();
        setCrmInitialTab("orders");
        setActiveNav("network-crm");
        showToast(
          lang === "vi"
            ? "Phím tắt [N]: Mở nhanh Sổ Đơn Hàng & Tạo đơn mới."
            : "Shortcut [N]: Jumped to Orders & New Order form.",
        );
        return;
      }

      if (e.key === "?") {
        e.preventDefault();
        setCmdOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (goTimer) window.clearTimeout(goTimer);
    };
  }, [currentRole, currentCustomSections, lang]);

  const handleToggleAiEngine = () => {
    const next: AiEngineMode = aiEngine === "local" ? "gemini" : "local";
    setAiEngineMode(next);
    setAiEngine(next);
  };

  // Sync managed team directory on mount & enforce RBAC route guard
  useEffect(() => {
    void fetchManagedMembers().then((members) => {
      if (members.length > 0) setTeam(members);
    });
  }, []);

  useEffect(() => {
    if (
      currentRole !== "roaster" &&
      !canAccessSection(currentRole, activeNav, currentCustomSections)
    ) {
      setActiveNav("overview");
    }
  }, [currentRole, currentCustomSections, activeNav]);

  // Firebase Auth listener (resolves Google ID role from RBAC directory)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser?.email) {
        try {
          const resolved = await resolveGoogleUserAccount(
            firebaseUser.email,
            firebaseUser.displayName,
          );
          setActiveAccount(resolved);
        } catch {
          // keep fallback state
        }
        try {
          const sub = await ensureGoogleUserSubscription(
            firebaseUser.uid,
            firebaseUser.email,
            firebaseUser.displayName,
            offlineMode,
          );
          setUserSubscription(sub);
          setSubscriptionLoaded(true);
        } catch {
          setSubscriptionLoaded(true);
        }
      } else {
        setUserSubscription(null);
        setSubscriptionLoaded(false);
        setShowUpgradeModal(false);
      }

      if (firebaseUser && !offlineMode) {
        try {
          const profileRef = doc(db, "users", firebaseUser.uid);
          await setDoc(
            profileRef,
            {
              uid: firebaseUser.uid,
              displayName: (firebaseUser.displayName || "SocialFlow User").slice(0, 120),
              role: "viewer",
              twoFactorEnabled,
              language: lang,
              personaName: persona.name.slice(0, 120),
              personaTone: persona.tone.slice(0, 500),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: false },
          ).catch(() => {
            // Document may already exist; update non-privileged fields cleanly
            return updateDoc(profileRef, {
              displayName: (firebaseUser.displayName || "SocialFlow User").slice(0, 120),
              language: lang,
              updatedAt: serverTimestamp(),
            });
          });
        } catch (err) {
          console.warn("User profile sync note:", err);
        }
      }
    });
    return () => unsub();
  }, [offlineMode]);

  // Real-time Firestore listener for current Google user's subscription (instant unlock when Admin approves 7-day trial or activates paid package)
  useEffect(() => {
    if (!authReady || !user || !user.email || offlineMode) return;
    if (isSuperAdminEmail(user.email)) return;

    const uid = user.uid;
    const email = user.email;
    const subRef = doc(db, "saasSubscriptions", uid);
    const unsub = onSnapshot(
      subRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as SaaSSubscriptionRecord;
        const normalized: SaaSSubscriptionRecord = {
          uid: data.uid || uid,
          email: (data.email || email).toLowerCase(),
          displayName: data.displayName || user.displayName || email.split("@")[0],
          status: data.status || "pending_approval",
          plan: data.plan || "pending",
          billingCycle: data.billingCycle || "trial",
          autoRenew: Boolean(data.autoRenew),
          paymentStatus: data.paymentStatus || "none",
          licenseKey: data.licenseKey || "",
          startedAtMs: Number(data.startedAtMs || 0),
          expiresAtMs: Number(data.expiresAtMs || 0),
          lastPaymentAtMs: Number(data.lastPaymentAtMs || 0),
          notes: data.notes || "",
        };
        setUserSubscription((prev) => {
          const prevAllowed = prev ? evaluateSubscriptionAccess(prev, email).allowed : false;
          const nextEval = evaluateSubscriptionAccess(normalized, email);
          if (!prevAllowed && nextEval.allowed) {
            setDemoPreviewWhilePending(false);
            setShowUpgradeModal(false);
            showToast(
              lang === "vi"
                ? `Tài khoản đã được duyệt: ${nextEval.planLabelVi} (Còn ${nextEval.daysLeft} ngày)!`
                : `Account approved: ${nextEval.planLabelEn}!`,
            );
          }
          if (nextEval.allowed && nextEval.daysLeft <= 2) {
            void maybeNotifyExpiringSoon({
              uid,
              email,
              displayName: normalized.displayName,
              planLabelVi: nextEval.planLabelVi,
              daysLeft: nextEval.daysLeft,
              isTrial: nextEval.effectiveStatus === "trial_7d",
              offlineMode,
            });
          }
          return normalized;
        });
      },
      (err) => {
        console.warn("Live subscription onSnapshot note:", err);
      },
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid, user?.email, offlineMode]);

  // Real-time Admin & User SaaS Lifecycle Notifications Listener
  useEffect(() => {
    if (!authReady || !user) {
      setSaasNotifications([]);
      prevTopNotifIdRef.current = null;
      return;
    }
    const isSuper = isSuperAdminEmail(user.email);
    const unsub = subscribeSaaSNotifications({
      uid: user.uid,
      isAdmin: isSuper,
      offlineMode,
      onUpdate: (items) => {
        const newest = items[0];
        if (
          newest &&
          !newest.read &&
          prevTopNotifIdRef.current !== null &&
          prevTopNotifIdRef.current !== newest.id
        ) {
          showToast(newest.title);
          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            try {
              new Notification(newest.title, { body: newest.message });
            } catch {
              // ignore browser notification errors
            }
          }
        }
        prevTopNotifIdRef.current = newest?.id || "";
        setSaasNotifications(items);
      },
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid, user?.email, offlineMode]);

  // Real-time Firestore listeners (strictly gated on authReady && user && !offlineMode)
  useEffect(() => {
    if (!authReady || !user || offlineMode) {
      syncedFanpageIdsRef.current.clear();
      syncedPostIdsRef.current.clear();
      syncedContactIdsRef.current.clear();
      return;
    }

    const uid = user.uid;
    const unsubs: (() => void)[] = [];
    const handleListenerError = (error: unknown, path: string) => {
      const code = (error as { code?: string })?.code || "";
      if (code === "unavailable") {
        console.warn(`Cloud Firestore temporarily unavailable for ${path}; using local cache.`);
        return;
      }
      handleFirestoreError(error, OperationType.LIST, path);
    };

    const fanpagesQuery = query(collection(db, "fanpages"), where("ownerId", "==", uid));
    unsubs.push(
      onSnapshot(
        fanpagesQuery,
        (snap) => {
          const cloudIds = new Set(snap.docs.map((d) => d.id));
          syncedFanpageIdsRef.current = cloudIds;
          const loaded = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FanpageAccount, "id">),
          }));
          setFanpages((prev) => {
            const unsyncedLocal = prev.filter((item) => item.ownerId === uid && !cloudIds.has(item.id));
            return [...loaded, ...unsyncedLocal];
          });
        },
        (error) => handleListenerError(error, "fanpages"),
      ),
    );

    const postsQuery = query(collection(db, "scheduledPosts"), where("ownerId", "==", uid));
    unsubs.push(
      onSnapshot(
        postsQuery,
        (snap) => {
          const cloudIds = new Set(snap.docs.map((d) => d.id));
          syncedPostIdsRef.current = cloudIds;
          const loaded = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ScheduledPost, "id">),
          }));
          setPosts((prev) => {
            const unsyncedLocal = prev.filter((item) => item.ownerId === uid && !cloudIds.has(item.id));
            return [...loaded, ...unsyncedLocal];
          });
        },
        (error) => handleListenerError(error, "scheduledPosts"),
      ),
    );

    const contactsQuery = query(collection(db, "contacts"), where("ownerId", "==", uid));
    unsubs.push(
      onSnapshot(
        contactsQuery,
        (snap) => {
          const cloudIds = new Set(snap.docs.map((d) => d.id));
          syncedContactIdsRef.current = cloudIds;
          const loaded = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ContactLead, "id">),
          }));
          setContacts((prev) => {
            const unsyncedLocal = prev.filter((item) => item.ownerId === uid && !cloudIds.has(item.id));
            return [...loaded, ...unsyncedLocal];
          });
        },
        (error) => handleListenerError(error, "contacts"),
      ),
    );

    return () => unsubs.forEach((fn) => fn());
  }, [authReady, user, offlineMode]);

  const pushSystemAlert = (
    title: string,
    message: string,
    severity: PushAlert["severity"] = "info",
  ) => {
    setAlerts((prev) => [
      {
        id: `al-${Date.now()}`,
        title,
        message,
        severity,
        time: lang === "vi" ? "Vừa xong" : "Just now",
        read: false,
      },
      ...prev,
    ]);
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      new Notification(title, { body: message });
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
      pushSystemAlert(
        lang === "vi" ? "Đăng nhập Google ID thành công" : "Google ID Connected",
        lang === "vi"
          ? "Tài khoản Google đã xác thực với Firebase Firestore thành công."
          : "Google account authenticated with Firebase Firestore.",
        "success",
      );
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err, lang));
    }
  };

  const handleSignOut = async () => {
    clearGoogleAccessToken();
    await logoutMemberAccount();
    try {
      await signOut(auth);
    } catch {
      // ignore if firebase auth wasn't active
    }
    setActiveAccount(null);
    setDemoUnlocked(false);
    setDemoPreviewWhilePending(false);
    setSaasNotifications([]);
    setRoasterModeOpen(false);
    setTwoFactorVerified(false);
    setUnauthView("landing");
    setLandingOverlayOpen(true);
    try {
      window.sessionStorage.removeItem("socialflow_session_account_v1");
      window.sessionStorage.removeItem("socialflow_demo_unlocked_v1");
    } catch {
      // ignore
    }
    showToast(lang === "vi" ? "Đã đăng xuất tài khoản." : "Signed out.");
  };

  const handleAddFanpage = async (page: Omit<FanpageAccount, "id" | "ownerId">) => {
    const newId = createUniqueDocId("fp");
    const safeName = (page.name || "Fanpage mới").trim().slice(0, 140) || "Fanpage mới";
    const safeHandle = (page.handle || "@roarcoffee").trim().slice(0, 100) || "@roarcoffee";
    const safePlatform = VALID_PLATFORMS.has(page.platform) ? page.platform : "facebook";
    const safeStatus = VALID_PAGE_STATUSES.has(page.status) ? page.status : "active";
    const fullRecord: FanpageAccount = {
      id: newId,
      ownerId,
      ...page,
      name: safeName,
      handle: safeHandle,
      platform: safePlatform,
      status: safeStatus,
    };
    setFanpages((prev) => [fullRecord, ...prev]);

    if (user && !offlineMode) {
      try {
        await setDoc(doc(db, "fanpages", newId), {
          ownerId: user.uid,
          name: safeName,
          platform: safePlatform,
          handle: safeHandle,
          followers: Math.min(100000000, Math.max(0, Number(page.followers) || 0)),
          dailyViews: Math.min(100000000, Math.max(0, Number(page.dailyViews) || 0)),
          engagementRate: Math.min(100, Math.max(0, Number(page.engagementRate) || 0)),
          safetyScore: Math.min(100, Math.max(0, Number(page.safetyScore) || 95)),
          crossShareEnabled: Boolean(page.crossShareEnabled),
          autoInteractEnabled: Boolean(page.autoInteractEnabled),
          status: safeStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        syncedFanpageIdsRef.current.add(newId);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `fanpages/${newId}`);
      }
    } else if (offlineMode) {
      setPendingOfflineSyncCount((c) => c + 1);
    }
  };

  const handleToggleFanpageFlag = async (
    id: string,
    field: "crossShareEnabled" | "autoInteractEnabled",
  ) => {
    const target = fanpages.find((p) => p.id === id);
    if (!target) return;
    const nextValue = !target[field];
    setFanpages((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: nextValue } : p)));

    if (user && !offlineMode && !isLocalSeedId(id) && syncedFanpageIdsRef.current.has(id)) {
      try {
        await updateDoc(doc(db, "fanpages", id), {
          [field]: nextValue,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `fanpages/${id}`);
      }
    } else if (offlineMode) {
      setPendingOfflineSyncCount((c) => c + 1);
    }
  };

  const handleReschedulePost = (id: string, newScheduledAt: string) => {
    setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, scheduledAt: newScheduledAt } : p)));
    showToast(
      lang === "vi"
        ? `Đã dời lịch bài đăng sang ${newScheduledAt}.`
        : `Rescheduled post to ${newScheduledAt}.`,
    );
  };

  const handleAddPost = async (post: Omit<ScheduledPost, "id" | "ownerId">) => {
    const newId = createUniqueDocId("post");
    const safeTitle = (post.title || "Bài đăng tự động").trim().slice(0, 200) || "Bài đăng tự động";
    const safeContent =
      (post.content || safeTitle).trim().slice(0, 5000) || "Nội dung đang cập nhật";
    const safeContentType = VALID_POST_CONTENT_TYPES.has(post.contentType)
      ? post.contentType
      : "post";
    const safePlatform = VALID_PLATFORMS.has(post.platform) ? post.platform : "facebook";
    const safeTargetPage =
      (post.targetPage || fanpages[0]?.name || "ROAR COFFEE Vietnam").trim().slice(0, 140) ||
      "ROAR COFFEE Vietnam";
    const safeScheduledAt =
      (post.scheduledAt || new Date().toISOString().slice(0, 16).replace("T", " "))
        .trim()
        .slice(0, 64) || "2026-12-06 09:00";
    const safeCrossSharePages = Array.isArray(post.crossSharePages)
      ? post.crossSharePages
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim().slice(0, 140))
          .slice(0, 10)
      : [];
    const safeStatus = VALID_POST_STATUSES.has(post.status) ? post.status : "scheduled";
    const safeEstimatedReach = Math.min(
      100000000,
      Math.max(0, Math.round(Number(post.estimatedReach) || 0)),
    );

    const fullPost: ScheduledPost = {
      id: newId,
      ownerId,
      ...post,
      title: safeTitle,
      content: safeContent,
      contentType: safeContentType,
      platform: safePlatform,
      targetPage: safeTargetPage,
      scheduledAt: safeScheduledAt,
      crossSharePages: safeCrossSharePages,
      status: safeStatus,
      estimatedReach: safeEstimatedReach,
    };
    setPosts((prev) => [fullPost, ...prev]);
    pushSystemAlert(
      lang === "vi" ? "Đã thêm lịch đăng tự động" : "Scheduled Post Added",
      `${safeTitle} (${safeScheduledAt})`,
      "success",
    );

    if (user && !offlineMode) {
      try {
        await setDoc(doc(db, "scheduledPosts", newId), {
          ownerId: user.uid,
          title: safeTitle,
          content: safeContent,
          contentType: safeContentType,
          platform: safePlatform,
          targetPage: safeTargetPage,
          scheduledAt: safeScheduledAt,
          crossSharePages: safeCrossSharePages,
          status: safeStatus,
          estimatedReach: safeEstimatedReach,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        syncedPostIdsRef.current.add(newId);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `scheduledPosts/${newId}`);
      }
    } else if (offlineMode) {
      setPendingOfflineSyncCount((c) => c + 1);
    }
  };

  const handleUpdatePostStatus = async (id: string, status: ScheduledPost["status"]) => {
    const existingPost = posts.find((p) => p.id === id);
    const safeStatus = VALID_POST_STATUSES.has(status) ? status : "scheduled";
    setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, status: safeStatus } : p)));
    if (
      user &&
      !offlineMode &&
      !isLocalSeedId(id) &&
      syncedPostIdsRef.current.has(id) &&
      existingPost?.status !== "published"
    ) {
      try {
        await updateDoc(doc(db, "scheduledPosts", id), {
          status: safeStatus,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `scheduledPosts/${id}`);
      }
    }
  };

  const handleDeletePost = async (id: string) => {
    const idx = posts.findIndex((p) => p.id === id);
    const removed = idx >= 0 ? posts[idx] : null;
    setPosts((prev) => prev.filter((p) => p.id !== id));

    if (removed) {
      showToast(
        lang === "vi"
          ? `Đã xóa bài "${removed.title.slice(0, 32)}..." khỏi lịch.`
          : `Deleted "${removed.title.slice(0, 32)}..." from schedule.`,
        {
          label: lang === "vi" ? "Hoàn tác (5s)" : "Undo (5s)",
          onUndo: () => {
            setPosts((prev) => {
              if (prev.some((p) => p.id === removed.id)) return prev;
              const next = [...prev];
              next.splice(Math.min(idx, next.length), 0, removed);
              return next;
            });
            showToast(lang === "vi" ? "Đã khôi phục bài đăng vào lịch!" : "Restored scheduled post!");
          },
        },
      );
    }

    if (user && !offlineMode && !isLocalSeedId(id) && syncedPostIdsRef.current.has(id)) {
      try {
        await deleteDoc(doc(db, "scheduledPosts", id));
        syncedPostIdsRef.current.delete(id);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `scheduledPosts/${id}`);
      }
    }
  };

  const handleImportContacts = async (newContacts: ContactLead[]) => {
    const normalized = newContacts.map((c) => ({
      ...c,
      id: createUniqueDocId("lead"),
      ownerId,
      fullName: (c.fullName || "Khách hàng mới").trim().slice(0, 120) || "Khách hàng mới",
      phone: (c.phone || "Chưa có SĐT").trim().slice(0, 32) || "Chưa có SĐT",
      city: (c.city || "TP.HCM").trim().slice(0, 80) || "TP.HCM",
      interest: (c.interest || "Cà phê rang mộc").trim().slice(0, 140) || "Cà phê rang mộc",
      sourceGroup: (c.sourceGroup || "SocialFlow CRM").trim().slice(0, 140),
      friendStatus: VALID_FRIEND_STATUSES.has(c.friendStatus) ? c.friendStatus : "discovered",
      lastInteractionSummary: (c.lastInteractionSummary || "").trim().slice(0, 600),
    }));
    setContacts((prev) => [...normalized, ...prev]);

    if (user && !offlineMode) {
      for (const lead of normalized.slice(0, 20)) {
        try {
          await setDoc(doc(db, "contacts", lead.id), {
            ownerId: user.uid,
            fullName: lead.fullName,
            phone: lead.phone,
            city: lead.city,
            interest: lead.interest,
            sourceGroup: lead.sourceGroup,
            friendStatus: lead.friendStatus,
            lastInteractionSummary: lead.lastInteractionSummary,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          syncedContactIdsRef.current.add(lead.id);
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `contacts/${lead.id}`);
        }
      }
    } else if (offlineMode) {
      setPendingOfflineSyncCount((c) => c + normalized.length);
    }
  };

  const handleUpdateContact = async (id: string, patch: Partial<ContactLead>) => {
    setContacts((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    if (user && !offlineMode && !isLocalSeedId(id) && syncedContactIdsRef.current.has(id)) {
      const safePatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      let hasAllowedField = false;
      if (patch.friendStatus && VALID_FRIEND_STATUSES.has(patch.friendStatus)) {
        safePatch.friendStatus = patch.friendStatus;
        hasAllowedField = true;
      }
      if (typeof patch.lastInteractionSummary === "string") {
        safePatch.lastInteractionSummary = patch.lastInteractionSummary.trim().slice(0, 600);
        hasAllowedField = true;
      }
      if (!hasAllowedField) return;
      try {
        await updateDoc(doc(db, "contacts", id), safePatch);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `contacts/${id}`);
      }
    }
  };

  const handleCreateBackup = async (label: string) => {
    const bkId = createUniqueDocId("bk");
    const safeLabel = (label || "Bản sao lưu thủ công").trim().slice(0, 140) || "Bản sao lưu";
    const snap: CloudBackupSnapshot = {
      id: bkId,
      ownerId,
      label: safeLabel,
      pagesCount: fanpages.length,
      postsCount: posts.length,
      contactsCount: contacts.length,
      mode: "manual",
      createdAtLabel: new Date().toLocaleString("vi-VN"),
    };
    setBackups((prev) => [snap, ...prev]);
    setPendingOfflineSyncCount(0);
    pushSystemAlert(
      lang === "vi" ? "Sao lưu đám mây hoàn tất" : "Cloud Backup Completed",
      `${safeLabel} · ${fanpages.length} pages · ${posts.length} posts`,
      "success",
    );

    if (user && !offlineMode) {
      try {
        await setDoc(doc(db, "backups", bkId), {
          ownerId: user.uid,
          label: safeLabel,
          pagesCount: Math.min(10000, Math.max(0, fanpages.length)),
          postsCount: Math.min(100000, Math.max(0, posts.length)),
          contactsCount: Math.min(1000000, Math.max(0, contacts.length)),
          mode: "manual",
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `backups/${bkId}`);
      }
    }
  };

  const handleSubmitFeedback = async (details: string) => {
    const logId = createUniqueDocId("log");
    const safeDetails = (details || "Góp ý hệ thống").trim().slice(0, 600) || "Góp ý hệ thống";
    const entry: CmsAuditLog = {
      id: logId,
      actorId: ownerId,
      actorName: user?.displayName || "Quản trị viên",
      action: lang === "vi" ? "Gửi phản hồi cải tiến hệ thống" : "Submitted product feedback",
      category: "feedback",
      details: safeDetails,
      timestamp: new Date().toLocaleString("vi-VN"),
    };
    setAuditLogs((prev) => [entry, ...prev]);

    if (user && !offlineMode) {
      try {
        await setDoc(doc(db, "auditLogs", logId), {
          actorId: user.uid,
          actorName: (user.displayName || "User").trim().slice(0, 120) || "User",
          action: entry.action.slice(0, 200),
          category: "feedback",
          details: safeDetails,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `auditLogs/${logId}`);
      }
    }
  };

  const handleEnableBrowserNotifications = async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        pushSystemAlert(
          lang === "vi" ? "Đã bật thông báo đẩy" : "Push Notifications Enabled",
          lang === "vi"
            ? "Bạn sẽ nhận cảnh báo thời gian thực khi có đột biến lượt xem hoặc ngưỡng Anti-Ban."
            : "You will receive live browser alerts for view spikes and anti-ban limits.",
          "info",
        );
      }
    }
  };

  const handleToggleScenario = (id: string) => {
    setScenarios((prev) =>
      prev.map((sc) => (sc.id === id ? { ...sc, enabled: !sc.enabled } : sc)),
    );
  };

  const handleRunScenarioNow = async (id: string) => {
    const target = scenarios.find((s) => s.id === id);
    if (!target || runningScenarioId) return;
    setRunningScenarioId(id);

    // Reset steps to pending first, then execute step-by-step visibly
    setScenarios((prev) =>
      prev.map((sc) =>
        sc.id === id
          ? {
              ...sc,
              enabled: true,
              steps: sc.steps.map((st) => ({ ...st, status: "pending" as const })),
            }
          : sc,
      ),
    );

    for (let i = 0; i < target.steps.length; i += 1) {
      const step = target.steps[i];
      setScenarios((prev) =>
        prev.map((sc) =>
          sc.id === id
            ? {
                ...sc,
                steps: sc.steps.map((st, idx) =>
                  idx === i ? { ...st, status: "running" as const } : st,
                ),
              }
            : sc,
        ),
      );
      await new Promise((resolve) => window.setTimeout(resolve, 420));
      setScenarios((prev) =>
        prev.map((sc) =>
          sc.id === id
            ? {
                ...sc,
                steps: sc.steps.map((st, idx) =>
                  idx === i ? { ...st, status: "done" as const } : st,
                ),
              }
            : sc,
        ),
      );
      setExecutionLogs((logs) => [
        {
          id: `ex-${Date.now()}-${i}`,
          scenarioName: target.name,
          stepTitle: step.actionTitle,
          channel: step.channel,
          timestamp: new Date().toLocaleTimeString("vi-VN"),
          outcome:
            lang === "vi"
              ? `Hoàn tất · Giãn cách Anti-Ban ${step.delaySeconds}s`
              : `Done · Anti-Ban jitter ${step.delaySeconds}s`,
        },
        ...logs.slice(0, 39),
      ]);
    }

    setScenarios((prev) =>
      prev.map((sc) =>
        sc.id === id
          ? {
              ...sc,
              runsCompleted: sc.runsCompleted + 1,
              lastRunAt: new Date().toLocaleTimeString("vi-VN"),
            }
          : sc,
      ),
    );
    setAuditLogs((logs) => [
      {
        id: `log-${Date.now()}`,
        actorId: ownerId,
        actorName: user?.displayName || persona.name,
        action:
          lang === "vi"
            ? `Thực thi trọn chuỗi kịch bản "${target.name}"`
            : `Executed full scenario "${target.name}"`,
        category: "automation",
        details: `${target.steps.length} bước hoàn tất an toàn.`,
        timestamp: new Date().toLocaleString("vi-VN"),
      },
      ...logs,
    ]);
    pushSystemAlert(
      lang === "vi" ? "Hoàn tất kịch bản tự động" : "Scenario Completed",
      `${target.name} (${target.steps.length}/${target.steps.length})`,
      "success",
    );
    setRunningScenarioId(null);
  };

  const handleAddScenarioWithPosts = (
    scenario: AutomationScenario,
    newPosts: Omit<ScheduledPost, "id" | "ownerId">[],
  ) => {
    setScenarios((prev) => [scenario, ...prev]);
    newPosts.forEach((p) => {
      void handleAddPost(p);
    });
  };

  const handleApplyRoarPreset = () => {
    const preset = createRoarCoffeePreset(ownerId);
    setPersona(preset.persona);
    setFanpages(preset.fanpages);
    setPosts(preset.posts);
    setContacts(preset.contacts);
    setScenarios(preset.scenarios);
    pushSystemAlert(
      lang === "vi" ? "Đã nạp bộ mẫu ROAR COFFEE®" : "ROAR COFFEE® Workspace Loaded",
      lang === "vi"
        ? "Đã cài đặt sẵn 5 kênh (B2C + B2B HORECA), 4 bài mẫu, 5 khách hàng tiềm năng và 2 kịch bản tự chạy cho roarcoffee.vn."
        : "Configured 5 channels, 4 posts, 5 CRM leads, and 2 auto-scenarios for roarcoffee.vn.",
      "success",
    );
  };

  const handleExportWorkspaceJson = () => {
    const readSafeJson = (key: string) => {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : undefined;
      } catch {
        return undefined;
      }
    };

    const payload = {
      app: "SocialFlow",
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      persona,
      fanpages,
      posts,
      contacts,
      scenarios,
      antiBan,
      // Full sales & integration workspace modules (never exports RAM-only secret tokens)
      productCatalog: readSafeJson("socialflow_product_catalog_v1"),
      b2bKanban: readSafeJson("socialflow_b2b_kanban_v1"),
      quickReplyMacros: readSafeJson("socialflow_quick_reply_macros_v1"),
      orders: readSafeJson("socialflow_orders_v1"),
      autonomousRules: readSafeJson("socialflow_auto_rules_v1"),
      bankVietQr: readSafeJson("socialflow_bank_vietqr_v1"),
      affiliates: readSafeJson("socialflow_affiliates_v1"),
      hotAlertSettings: readSafeJson("socialflow_hot_alert_cfg_v1"),
      autoPublishConfig: readSafeJson("socialflow_autopublish_cfg_v1"),
      socialGrowthCfg: readSafeJson("socialflow_social_growth_cfg_v1"),
      postDeliveryCare: readSafeJson("socialflow_post_care_v1"),
      recurringSubscriptions: readSafeJson("socialflow_recurring_subs_v1"),
      rawMaterialsBom: readSafeJson("socialflow_raw_materials_v1"),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `socialflow-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportWorkspaceJson = (rawJson: string): boolean => {
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      if (parsed.app !== "SocialFlow") return false;
      if (parsed.persona && typeof parsed.persona === "object") {
        setPersona(parsed.persona as PersonaProfile);
      }
      if (Array.isArray(parsed.fanpages)) setFanpages(parsed.fanpages as FanpageAccount[]);
      if (Array.isArray(parsed.posts)) setPosts(parsed.posts as ScheduledPost[]);
      if (Array.isArray(parsed.contacts)) setContacts(parsed.contacts as ContactLead[]);
      if (Array.isArray(parsed.scenarios)) setScenarios(parsed.scenarios as AutomationScenario[]);
      if (parsed.antiBan && typeof parsed.antiBan === "object") {
        setAntiBan(parsed.antiBan as AntiBanConfig);
      }
      // Restore extended sales, catalog, Kanban, macros & non-secret integration settings
      const writeSafeJson = (key: string, val: unknown) => {
        if (val !== undefined) {
          try {
            localStorage.setItem(key, JSON.stringify(val));
          } catch {
            // ignore storage errors
          }
        }
      };
      if (Array.isArray(parsed.productCatalog)) {
        writeSafeJson("socialflow_product_catalog_v1", parsed.productCatalog);
      }
      if (Array.isArray(parsed.b2bKanban)) {
        writeSafeJson("socialflow_b2b_kanban_v1", parsed.b2bKanban);
      }
      if (Array.isArray(parsed.quickReplyMacros)) {
        writeSafeJson("socialflow_quick_reply_macros_v1", parsed.quickReplyMacros);
      }
      if (Array.isArray(parsed.orders)) {
        writeSafeJson("socialflow_orders_v1", parsed.orders);
      }
      if (parsed.autonomousRules && typeof parsed.autonomousRules === "object") {
        writeSafeJson("socialflow_auto_rules_v1", parsed.autonomousRules);
      }
      if (parsed.bankVietQr && typeof parsed.bankVietQr === "object") {
        writeSafeJson("socialflow_bank_vietqr_v1", parsed.bankVietQr);
      }
      if (Array.isArray(parsed.affiliates)) {
        writeSafeJson("socialflow_affiliates_v1", parsed.affiliates);
      }
      if (parsed.hotAlertSettings && typeof parsed.hotAlertSettings === "object") {
        writeSafeJson("socialflow_hot_alert_cfg_v1", parsed.hotAlertSettings);
      }
      if (parsed.autoPublishConfig && typeof parsed.autoPublishConfig === "object") {
        writeSafeJson("socialflow_autopublish_cfg_v1", parsed.autoPublishConfig);
      }
      if (parsed.socialGrowthCfg && typeof parsed.socialGrowthCfg === "object") {
        writeSafeJson("socialflow_social_growth_cfg_v1", parsed.socialGrowthCfg);
      }
      if (Array.isArray(parsed.postDeliveryCare)) {
        writeSafeJson("socialflow_post_care_v1", parsed.postDeliveryCare);
      }
      if (Array.isArray(parsed.recurringSubscriptions)) {
        writeSafeJson("socialflow_recurring_subs_v1", parsed.recurringSubscriptions);
      }
      if (Array.isArray(parsed.rawMaterialsBom)) {
        writeSafeJson("socialflow_raw_materials_v1", parsed.rawMaterialsBom);
      }
      setWorkspaceVersion((v) => v + 1);
      pushSystemAlert(
        lang === "vi" ? "Khôi phục toàn bộ Workspace thành công" : "Full Workspace Restored",
        lang === "vi"
          ? "Đã khôi phục Fanpage, Lịch đăng, CRM, Kho Giá SKU, Sổ Đơn VietQR, CTV & Hoa Hồng, Pipeline Sỉ Kanban và cấu hình tích hợp."
          : "Restored pages, schedules, CRM, Product Catalog, VietQR Orders, Affiliates, B2B Kanban, and integration settings.",
        "success",
      );
      return true;
    } catch {
      return false;
    }
  };

  const openSelfOrderPortal = (params?: { sku?: string; refCode?: string; lot?: string }) => {
    setCatalogPortalState({ open: false });
    setTrackPortalState({ open: false });
    setPortalState({
      open: true,
      sku: params?.sku,
      refCode: params?.refCode,
      lot: params?.lot,
    });
  };

  const exitSelfOrderPortal = () => {
    setPortalState({ open: false });
    setWorkspaceVersion((v) => v + 1);
    if (typeof window !== "undefined" && window.location.search.includes("order=1")) {
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, "", cleanUrl);
    }
  };

  const openMiniCatalogPortal = (refCode?: string) => {
    setPortalState({ open: false });
    setTrackPortalState({ open: false });
    setCatalogPortalState({ open: true, refCode });
  };

  const exitMiniCatalogPortal = () => {
    setCatalogPortalState({ open: false });
    if (typeof window !== "undefined" && window.location.search.includes("catalog=1")) {
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, "", cleanUrl);
    }
  };

  const openOrderTrackerPortal = (code?: string) => {
    setPortalState({ open: false });
    setCatalogPortalState({ open: false });
    setTrackPortalState({ open: true, code });
  };

  const exitOrderTrackerPortal = () => {
    setTrackPortalState({ open: false });
    if (typeof window !== "undefined" && window.location.search.includes("track=1")) {
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, "", cleanUrl);
    }
  };

  const openExperiencePortal = (mode: "quiz" | "brew") => {
    setPortalState({ open: false });
    setCatalogPortalState({ open: false });
    setTrackPortalState({ open: false });
    setB2bCalcOpen(false);
    setWarRoomOpen(false);
    setExperiencePortalState({ open: true, mode });
  };

  const exitExperiencePortal = () => {
    setExperiencePortalState({ open: false, mode: "quiz" });
    if (
      typeof window !== "undefined" &&
      (window.location.search.includes("quiz=1") || window.location.search.includes("brew=1"))
    ) {
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, "", cleanUrl);
    }
  };

  const openB2bCalcPortal = () => {
    setPortalState({ open: false });
    setCatalogPortalState({ open: false });
    setTrackPortalState({ open: false });
    setExperiencePortalState({ open: false, mode: "quiz" });
    setWarRoomOpen(false);
    setB2bCalcOpen(true);
  };

  const exitB2bCalcPortal = () => {
    setB2bCalcOpen(false);
    if (typeof window !== "undefined" && window.location.search.includes("calc=1")) {
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, "", cleanUrl);
    }
  };

  const handleRestoreLatestDailySnapshot = () => {
    const snapshots = loadDailySnapshots();
    if (snapshots.length === 0) {
      showToast(
        lang === "vi"
          ? "Chưa có bản chụp Daily Snapshot nào để khôi phục."
          : "No daily snapshot found to restore.",
      );
      return;
    }
    const latest = snapshots[0];
    setFanpages(latest.data.fanpages);
    setPosts(latest.data.posts);
    setContacts(latest.data.contacts);
    setScenarios(latest.data.scenarios);
    setPersona(latest.data.persona);
    if (Array.isArray(latest.data.orders)) {
      saveOrders(latest.data.orders);
    }
    setWorkspaceVersion((v) => v + 1);
    showToast(
      lang === "vi"
        ? `Đã khôi phục bản chụp ngày ${latest.id} (${latest.savedAtLabel}) · ${latest.counts.orders} đơn & ${latest.counts.posts} bài!`
        : `Restored daily snapshot ${latest.id} (${latest.savedAtLabel})!`,
    );
  };

  const handleDeepJump = (section: NavSection, subTab?: string) => {
    if (!hasSectionAccess(section)) {
      showToast(
        lang === "vi"
          ? `Quyền hiện tại (${ROLE_META[currentRole].shortVi}) không được phép truy cập mục này.`
          : `Your current role (${currentRole}) cannot access this section.`,
      );
      return;
    }
    if (section === "ai-studio") setStudioInitialTab(subTab);
    if (section === "scheduler") setSchedulerInitialTab(subTab);
    if (section === "network-crm") setCrmInitialTab(subTab);
    if (section === "automation") setAutomationInitialTab(subTab);
    if (section === "admin-cms") setCmsInitialTab(subTab);
    setActiveNav(section);
  };

  const rawNavGroups: {
    groupLabel: string;
    items: { id: NavSection; label: string; icon: React.ElementType }[];
  }[] = [
    {
      groupLabel: lang === "vi" ? "Điều hành" : "Command",
      items: [
        { id: "overview", label: t.nav.overview, icon: LayoutDashboard },
        { id: "automation", label: t.nav.automation, icon: Zap },
      ],
    },
    {
      groupLabel: lang === "vi" ? "Sáng tạo & Đăng bài" : "Create & Publish",
      items: [
        { id: "ai-studio", label: t.nav["ai-studio"], icon: Sparkles },
        { id: "scheduler", label: t.nav.scheduler, icon: CalendarClock },
        { id: "connections", label: t.nav.connections, icon: Link2 },
      ],
    },
    {
      groupLabel: lang === "vi" ? "Bán hàng & Hệ thống" : "Sales & System",
      items: [
        { id: "network-crm", label: t.nav["network-crm"], icon: Users },
        { id: "analytics", label: t.nav.analytics, icon: BarChart3 },
        { id: "security-cloud", label: t.nav["security-cloud"], icon: ShieldCheck },
        { id: "admin-cms", label: t.nav["admin-cms"], icon: UserCog },
      ],
    },
  ];

  const navGroups = rawNavGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((it) => hasSectionAccess(it.id)),
    }))
    .filter((group) => group.items.length > 0);

  const mobilePrimaryTabs: { id: NavSection; shortLabel: string; icon: React.ElementType }[] = (
    [
      { id: "overview" as NavSection, shortLabel: lang === "vi" ? "Tổng quan" : "Home", icon: LayoutDashboard },
      { id: "scheduler" as NavSection, shortLabel: lang === "vi" ? "Lịch đăng" : "Schedule", icon: CalendarClock },
      { id: "network-crm" as NavSection, shortLabel: lang === "vi" ? "CRM & Sỉ" : "CRM", icon: Users },
      { id: "ai-studio" as NavSection, shortLabel: lang === "vi" ? "Studio" : "Studio", icon: Sparkles },
    ]
  ).filter((tab) => hasSectionAccess(tab.id));

  const unreadAlertsCount =
    alerts.filter((a) => !a.read).length + saasNotifications.filter((n) => !n.read).length;

  const lazyFallback = (
    <div className="space-y-5 animate-pulse py-2" aria-busy="true">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-6 w-52 bg-slate-200 rounded-lg" />
          <div className="h-3.5 w-80 max-w-[70vw] bg-slate-200/80 rounded-md" />
        </div>
        <div className="h-10 w-36 bg-slate-200 rounded-xl hidden sm:block" />
      </div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="h-3 w-24 bg-slate-200 rounded" />
            <div className="h-7 w-28 bg-slate-200 rounded" />
            <div className="h-3 w-32 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="h-56 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="h-4 w-44 bg-slate-200 rounded" />
          <div className="h-36 w-full bg-slate-100 rounded-lg" />
        </div>
        <div className="h-56 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="h-4 w-44 bg-slate-200 rounded" />
          <div className="h-36 w-full bg-slate-100 rounded-lg" />
        </div>
      </div>
    </div>
  );

  // Fullscreen Public Agency Client Approval Portal (?approval=<token>)
  if (approvalPortalToken) {
    return (
      <Suspense fallback={lazyFallback}>
        <ClientApprovalPortalView
          token={approvalPortalToken}
          lang={lang}
          onExitPortal={() => {
            setApprovalPortalToken(null);
            if (typeof window !== "undefined") {
              const url = new URL(window.location.href);
              url.searchParams.delete("approval");
              window.history.replaceState({}, "", url.pathname + url.search);
            }
          }}
        />
      </Suspense>
    );
  }

  // Fullscreen Public Customer Review Collector (?review=<token>)
  if (reviewPortalToken) {
    return (
      <Suspense fallback={lazyFallback}>
        <ReviewCollectorPortalView
          token={reviewPortalToken}
          lang={lang}
          onExitPortal={() => {
            setReviewPortalToken(null);
            if (typeof window !== "undefined") {
              const url = new URL(window.location.href);
              url.searchParams.delete("review");
              window.history.replaceState({}, "", url.pathname + url.search);
            }
          }}
        />
      </Suspense>
    );
  }

  // Fullscreen Public Mini Flash Sale & Promo Page (?promo=<slug>)
  if (promoPortalSlug) {
    return (
      <Suspense fallback={lazyFallback}>
        <PromoLandingPortalView
          slug={promoPortalSlug}
          lang={lang}
          onExitPortal={() => {
            setPromoPortalSlug(null);
            if (typeof window !== "undefined") {
              const url = new URL(window.location.href);
              url.searchParams.delete("promo");
              window.history.replaceState({}, "", url.pathname + url.search);
            }
          }}
        />
      </Suspense>
    );
  }

  // Fullscreen Public Order & Roast Tracking Portal (?track=1)
  if (trackPortalState.open) {
    return (
      <Suspense fallback={lazyFallback}>
        <OrderTrackingPortalView
          lang={lang}
          initialQuery={trackPortalState.code}
          onExitPortal={exitOrderTrackerPortal}
          onReorderSku={(sku, refCode, lot) => openSelfOrderPortal({ sku, refCode, lot })}
        />
      </Suspense>
    );
  }

  // Fullscreen Public Mini-Catalog Bio Link (?catalog=1)
  if (catalogPortalState.open) {
    return (
      <Suspense fallback={lazyFallback}>
        <MiniCatalogPortalView
          lang={lang}
          initialRefCode={catalogPortalState.refCode}
          onExitPortal={exitMiniCatalogPortal}
          onOrderSku={(sku, refCode) => openSelfOrderPortal({ sku, refCode })}
        />
      </Suspense>
    );
  }

  // Fullscreen Public Coffee Taste Quiz (?quiz=1) & Brew Timer (?brew=1)
  if (experiencePortalState.open) {
    return (
      <Suspense fallback={lazyFallback}>
        <CoffeeExperiencePortalView
          lang={lang}
          initialMode={experiencePortalState.mode}
          onExitPortal={exitExperiencePortal}
          onOrderSku={(sku) => {
            setExperiencePortalState({ open: false, mode: "quiz" });
            openSelfOrderPortal({ sku });
          }}
        />
      </Suspense>
    );
  }

  // Fullscreen Public B2B Cafe COGS & Profit Calculator (?calc=1)
  if (b2bCalcOpen) {
    return (
      <Suspense fallback={lazyFallback}>
        <B2BCafeProfitCalculatorView
          lang={lang}
          onExitPortal={exitB2bCalcPortal}
          onOrderSku={(sku) => {
            setB2bCalcOpen(false);
            openSelfOrderPortal({ sku });
          }}
        />
      </Suspense>
    );
  }

  // Fullscreen Live CEO War-Room & Roastery TV Mode
  if (warRoomOpen) {
    return (
      <Suspense fallback={lazyFallback}>
        <WarRoomTvView
          lang={lang}
          fanpages={fanpages}
          posts={posts}
          autoPilotEnabled={autoPilotEnabled}
          onExit={() => setWarRoomOpen(false)}
        />
      </Suspense>
    );
  }

  // Fullscreen Public Self-Order Portal (?order=1)
  if (portalState.open) {
    return (
      <Suspense fallback={lazyFallback}>
        <SelfOrderPortalView
          lang={lang}
          initialSku={portalState.sku}
          initialRefCode={portalState.refCode}
          initialLotCode={portalState.lot}
          onExitPortal={exitSelfOrderPortal}
          onOrderCreated={(order) => {
            pushSystemAlert(
              lang === "vi" ? "Đơn mới từ Cổng Tự Đặt QR!" : "New Self-Order Portal Order!",
              `${order.orderCode} · ${order.customerName} (${order.qty}× ${order.sku})`,
              "success",
            );
          }}
        />
      </Suspense>
    );
  }

  // Public Privacy Policy (?privacy=1) & Terms of Service (?terms=1) for Google OAuth Branding
  if (legalDocMode) {
    return (
      <Suspense fallback={lazyFallback}>
        <LegalDocsView
          mode={legalDocMode}
          lang={lang}
          onSwitchMode={setLegalDocMode}
          onBack={() => {
            setLegalDocMode(null);
            if (typeof window !== "undefined") {
              const url = new URL(window.location.href);
              url.searchParams.delete("privacy");
              url.searchParams.delete("terms");
              window.history.replaceState({}, "", url.pathname + url.search);
            }
          }}
        />
      </Suspense>
    );
  }

  // Public Wiki User Guide (?wiki=1 or opened from Landing / Login footer)
  if (publicWikiOpen) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={STUDIO_ASSETS.logo}
                alt="SOCIVI"
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-lg object-cover shrink-0"
              />
              <span className="text-sm font-bold tracking-tight truncate">
                SOCIVI · {lang === "vi" ? "Hướng dẫn Wiki" : "Wiki Guide"}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <LangToggle lang={lang} onChange={setLang} size="sm" />
              <button
                type="button"
                onClick={() => {
                  setPublicWikiOpen(false);
                  if (typeof window !== "undefined") {
                    const url = new URL(window.location.href);
                    if (url.searchParams.has("wiki")) {
                      url.searchParams.delete("wiki");
                      window.history.replaceState({}, "", url.pathname + url.search);
                    }
                  }
                }}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
              >
                {lang === "vi" ? "← Quay lại" : "← Back"}
              </button>
            </div>
          </div>
        </header>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          <Suspense fallback={lazyFallback}>
            <WikiGuideView
              lang={lang}
              currentRole={currentRole}
              canAccessTarget={(sec) =>
                Boolean(user || activeAccount || demoUnlocked) && hasSectionAccess(sec)
              }
              onDeepJump={(sec, subTab) => {
                setPublicWikiOpen(false);
                if (user || activeAccount || demoUnlocked) {
                  setLandingOverlayOpen(false);
                  handleDeepJump(sec, subTab);
                } else {
                  setLandingOverlayOpen(false);
                  setUnauthView("login");
                }
              }}
            />
          </Suspense>
        </div>
      </div>
    );
  }

  // Full-screen SaaS Commercial Landing Page & Login Gate
  // (Public QR customer portals above remain directly accessible without login)
  const isAuthenticatedGatePassed = Boolean(user || activeAccount || demoUnlocked);

  if (landingOverlayOpen || (!isAuthenticatedGatePassed && unauthView === "landing")) {
    return (
      <Suspense fallback={lazyFallback}>
        <SaaSLandingView
          lang={lang}
          isSignedIn={isAuthenticatedGatePassed}
          onToggleLang={() => setLang((prev) => (prev === "vi" ? "en" : "vi"))}
          onOpenLogin={() => {
            setLandingOverlayOpen(false);
            setUnauthView("login");
          }}
          onStartFreeTrial={(planName) => {
            setLandingOverlayOpen(false);
            setDemoUnlocked(true);
            showToast(
              lang === "vi"
                ? `Đã mở khóa dùng thử ${planName || "SocialFlow 7 ngày"}!`
                : `Unlocked ${planName || "SocialFlow 7-day trial"}!`,
            );
          }}
          onBackToApp={
            isAuthenticatedGatePassed ? () => setLandingOverlayOpen(false) : undefined
          }
          onOpenWiki={() => {
            if (isAuthenticatedGatePassed) {
              setLandingOverlayOpen(false);
              handleDeepJump("wiki-guide");
            } else {
              setPublicWikiOpen(true);
            }
          }}
        />
      </Suspense>
    );
  }

  if (!isAuthenticatedGatePassed) {
    return (
      <LoginGateView
        lang={lang}
        darkMode={darkMode}
        firebaseReady={Boolean(auth)}
        authError={authError}
        onToggleLang={() => setLang((prev) => (prev === "vi" ? "en" : "vi"))}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
        onGoogleLogin={handleGoogleSignIn}
        onAuthenticated={(acc) => {
          setActiveAccount(acc);
          setDemoUnlocked(false);
          showToast(
            lang === "vi"
              ? `Chào mừng ${acc.displayName} (${ROLE_META[acc.role].shortVi})`
              : `Welcome ${acc.displayName}`,
          );
        }}
        onEnterDemoWorkspace={() => {
          setDemoUnlocked(true);
          showToast(
            lang === "vi"
              ? "Đã mở không gian làm việc Nội bộ (0đ)."
              : "Opened local workspace preview.",
          );
        }}
        onBackToLanding={() => setUnauthView("landing")}
        onOpenWiki={() => setPublicWikiOpen(true)}
      />
    );
  }

  // Commercial SaaS Gate for signed-in Google customers (Pending 7-Day Trial Approval / Expired / Unpaid Cutoff)
  if (
    user &&
    subscriptionLoaded &&
    userSubscription &&
    !subscriptionEval.isSuperAdmin &&
    ((!subscriptionEval.allowed && !demoPreviewWhilePending) || showUpgradeModal)
  ) {
    return (
      <SubscriptionAccessGate
        lang={lang}
        subscription={userSubscription}
        evaluation={subscriptionEval}
        notifications={saasNotifications}
        offlineMode={offlineMode}
        onRefreshStatus={async () => {
          if (!user.email) return;
          const refreshed = await ensureGoogleUserSubscription(
            user.uid,
            user.email,
            user.displayName,
            offlineMode,
          );
          setUserSubscription(refreshed);
          const ev = evaluateSubscriptionAccess(refreshed, user.email);
          if (ev.allowed) {
            setShowUpgradeModal(false);
            setDemoPreviewWhilePending(false);
            showToast(
              lang === "vi"
                ? `Đã kích hoạt: ${ev.planLabelVi} (Còn ${ev.daysLeft} ngày)!`
                : `Activated: ${ev.planLabelEn}`,
            );
          } else {
            showToast(
              lang === "vi"
                ? "Tài khoản vẫn đang chờ Admin duyệt hoặc gia hạn."
                : "Still awaiting Admin approval or renewal.",
            );
          }
        }}
        onSubscriptionUpdated={(next) => {
          setUserSubscription(next);
          if (showUpgradeModal) {
            showToast(
              lang === "vi"
                ? "Đã gửi yêu cầu nâng cấp/gia hạn tới Admin!"
                : "Upgrade request sent to Admin!",
            );
          }
        }}
        onEnterDemoMode={() => {
          if (showUpgradeModal) {
            setShowUpgradeModal(false);
            return;
          }
          setDemoPreviewWhilePending(true);
          showToast(
            lang === "vi"
              ? "Đã vào Bản Demo! Bạn vẫn đăng nhập Google và sẽ nhận thông báo ngay khi Admin duyệt 7 ngày."
              : "Entered Demo preview while staying signed in for instant approval notifications.",
          );
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  // Dedicated Minimal Mobile Roastery & Packing View (forced for roaster role, optional preview for admin/manager)
  if (currentRole === "roaster" || roasterModeOpen) {
    return (
      <>
        <Suspense fallback={lazyFallback}>
          <RoasterMobileView
            lang={lang}
            currentRole={currentRole}
            activeAccount={activeAccount}
            onExitToDashboard={
              currentRole !== "roaster" ? () => setRoasterModeOpen(false) : undefined
            }
            onOpenAccountModal={() => setAccountModalOpen(true)}
            onSignOut={handleSignOut}
            onNotify={showToast}
          />
        </Suspense>
        <AccountAuthModal
          open={accountModalOpen}
          lang={lang}
          activeAccount={activeAccount}
          firebaseReady={Boolean(auth)}
          onClose={() => setAccountModalOpen(false)}
          onGoogleLogin={handleGoogleSignIn}
          onAccountAuthenticated={(acc) => {
            setActiveAccount(acc);
            if (acc.role !== "roaster") setRoasterModeOpen(false);
            showToast(
              lang === "vi"
                ? `Đã chuyển sang ${acc.displayName} (${ROLE_META[acc.role].shortVi})`
                : `Switched to ${acc.displayName}`,
            );
          }}
          onSignOut={handleSignOut}
        />
      </>
    );
  }

  // MP161 Dual-UI History & Context-Preserving Interface Switcher
  const handleNavigateV2 = (routeId: V2RouteId) => {
    setActiveV2Route(routeId);
    const targetPath = getV2RouteDef(routeId).path;
    if (typeof window !== "undefined" && window.location.pathname !== targetPath) {
      window.history.pushState({ ui: "v2", routeId }, "", targetPath);
    }
  };

  const handleSwitchUiVersion = (target: UiVersion) => {
    saveUiPreference(target);
    if (target === "v2" && v2RolloutEnabled) {
      const mappedRoute = mapClassicSectionToV2Route(activeNav);
      setActiveV2Route(mappedRoute);
      setActiveUiVersion("v2");
      const targetPath = getV2RouteDef(mappedRoute).path;
      if (typeof window !== "undefined" && window.location.pathname !== targetPath) {
        window.history.pushState({ ui: "v2", routeId: mappedRoute }, "", targetPath);
      }
      showToast(
        lang === "vi"
          ? "Đã chuyển sang New Social Workspace (/v2) — dùng chung phiên đăng nhập & dữ liệu."
          : "Switched to New Social Workspace (/v2) — same session & data.",
      );
      return;
    }
    const mappedClassic = mapV2RouteToClassicSection(activeV2Route);
    setActiveNav(mappedClassic);
    setActiveUiVersion("classic");
    if (typeof window !== "undefined" && window.location.pathname !== "/") {
      window.history.pushState({ ui: "classic" }, "", "/");
    }
    showToast(
      lang === "vi"
        ? "Đã quay lại Classic Workspace (/)."
        : "Switched back to Classic Workspace (/).",
    );
  };

  const handleToggleV2Rollout = (enabled: boolean) => {
    setV2RolloutEnabled(enabled);
    setV2RolloutEnabledState(enabled);
    if (!enabled) {
      saveUiPreference("classic");
      setActiveUiVersion("classic");
      if (typeof window !== "undefined" && window.location.pathname.startsWith("/v2")) {
        window.history.pushState({ ui: "classic" }, "", "/");
      }
      showToast(
        lang === "vi"
          ? "Đã tắt cờ Preview /v2 và quay về Classic Workspace."
          : "Disabled /v2 preview flag and returned to Classic Workspace.",
      );
    } else {
      showToast(
        lang === "vi"
          ? "Đã bật cờ Preview /v2."
          : "Enabled /v2 preview flag.",
      );
    }
  };

  // Dedicated Second-Generation Social Workspace (/v2 & /v2/*) — shares 100% of state, auth & backend
  if (activeUiVersion === "v2" && v2RolloutEnabled) {
    return (
      <>
        <Suspense fallback={lazyFallback}>
          <SociviV2Shell
            lang={lang}
            darkMode={darkMode}
            onToggleLang={() => setLang((prev) => (prev === "vi" ? "en" : "vi"))}
            onToggleDarkMode={() => setDarkMode((v) => !v)}
            brandConfig={brandConfig}
            user={user}
            activeAccount={activeAccount}
            currentRole={currentRole}
            isDemoMode={!isRealSignedInAccount}
            offlineMode={offlineMode}
            pendingOfflineSyncCount={pendingOfflineSyncCount}
            twoFactorEnabled={twoFactorEnabled}
            twoFactorVerified={twoFactorVerified}
            ownerId={ownerId}
            workspaceNamespace={workspaceNamespace}
            fanpages={fanpages}
            posts={posts}
            contacts={contacts}
            scenarios={scenarios}
            executionLogs={executionLogs}
            team={team}
            auditLogs={auditLogs}
            backups={backups}
            persona={persona}
            antiBan={antiBan}
            autoPilotEnabled={autoPilotEnabled}
            nextAutoTickSeconds={nextAutoTickSeconds}
            runningScenarioId={runningScenarioId}
            v2Enabled={v2RolloutEnabled}
            activeV2Route={activeV2Route}
            onNavigateV2={handleNavigateV2}
            onSwitchUiVersion={handleSwitchUiVersion}
            onToggleV2Rollout={handleToggleV2Rollout}
            hasSectionAccess={hasSectionAccess}
            onAddPost={handleAddPost}
            onUpdatePostStatus={handleUpdatePostStatus}
            onReschedulePost={handleReschedulePost}
            onDeletePost={handleDeletePost}
            onAddFanpage={handleAddFanpage}
            onToggleFanpageFlag={handleToggleFanpageFlag}
            onUpdatePersona={setPersona}
            onToggleAutoPilot={() => setAutoPilotEnabled((v) => !v)}
            onToggleScenario={handleToggleScenario}
            onRunScenarioNow={handleRunScenarioNow}
            onAddScenarioWithPosts={handleAddScenarioWithPosts}
            onImportContacts={handleImportContacts}
            onUpdateContact={handleUpdateContact}
            onUpdateAntiBan={setAntiBan}
            onToggleTwoFactor={(enabled, verified) => {
              setTwoFactorEnabled(enabled);
              setTwoFactorVerified(verified);
            }}
            onToggleOfflineMode={setOfflineMode}
            onCreateBackup={handleCreateBackup}
            onExportWorkspaceJson={handleExportWorkspaceJson}
            onImportWorkspaceJson={handleImportWorkspaceJson}
            onSyncTeam={(members) => setTeam(members)}
            onChangeMemberRole={(memberId, role) =>
              setTeam((prev) => prev.map((m) => (m.id === memberId ? { ...m, role } : m)))
            }
            onAuditAction={(action, details) => {
              const entry: CmsAuditLog = {
                id: `audit-${Date.now()}`,
                actorId: ownerId,
                actorName: activeAccount?.displayName || user?.displayName || persona.name,
                action,
                category: "security",
                details,
                timestamp: new Date().toLocaleString("vi-VN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  day: "2-digit",
                  month: "2-digit",
                }),
              };
              setAuditLogs((prev) => [entry, ...prev].slice(0, 120));
            }}
            onOpenAccountModal={() => setAccountModalOpen(true)}
            onSignOut={handleSignOut}
            onNotify={showToast}
            onSubmitFeedback={handleSubmitFeedback}
          />
        </Suspense>
        <AccountAuthModal
          open={accountModalOpen}
          lang={lang}
          activeAccount={activeAccount}
          firebaseReady={Boolean(auth)}
          onClose={() => setAccountModalOpen(false)}
          onGoogleLogin={handleGoogleSignIn}
          onAccountAuthenticated={(acc) => {
            setActiveAccount(acc);
            showToast(
              lang === "vi"
                ? `Đã chuyển sang ${acc.displayName}`
                : `Switched to ${acc.displayName}`,
            );
          }}
          onSignOut={handleSignOut}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/80 shadow-[1px_0_0_rgba(16,28,53,0.02)] z-30">
        <div className="h-14 px-4 flex items-center border-b border-slate-200/80">
          <button
            type="button"
            onClick={() => setActiveNav("overview")}
            className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#101C35] whitespace-nowrap group"
          >
            <img
              src={brandConfig.enabled ? brandConfig.logoUrl : STUDIO_ASSETS.logo}
              alt={`${brandConfig.enabled ? brandConfig.brandName : t.brand} Logo`}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover shrink-0 shadow-xs ring-1 ring-slate-200 group-hover:scale-[1.03] transition-transform"
            />
            <span className="truncate">{brandConfig.enabled ? brandConfig.brandName : t.brand}</span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.groupLabel} className="space-y-1">
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {group.groupLabel}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => prefetchSection(item.id)}
                    onFocus={() => prefetchSection(item.id)}
                    onClick={() => {
                      if (item.id === "admin-cms") setCmsInitialTab("trial-approvals");
                      setActiveNav(item.id);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-xl transition-colors whitespace-nowrap ${
                      active
                        ? "bg-[#F1F5F9] text-[#101C35] font-semibold"
                        : "text-slate-600 hover:bg-slate-50 hover:text-[#101C35]"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? "text-[#0D9488]" : "text-slate-400"}`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Sidebar Footer: SaaS Sales & Customer Manager, PWA Install, Engine Mode, Account */}
        <div className="p-3 border-t border-slate-200 space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setLandingOverlayOpen(true)}
              className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 transition-colors whitespace-nowrap"
            >
              <Store className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="truncate">
                {lang === "vi" ? "Trang bán SaaS" : "Sales Page"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleDeepJump("admin-cms", "saas-customers")}
              className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[11px] font-semibold text-blue-800 transition-colors whitespace-nowrap"
            >
              <Users className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="truncate">
                {lang === "vi" ? "Khách SaaS" : "SaaS CRM"}
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => handleDeepJump("wiki-guide")}
            onMouseEnter={() => prefetchSection("wiki-guide")}
            className={`w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeNav === "wiki-guide"
                ? "border-blue-300 bg-blue-50 text-blue-800"
                : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="truncate">
              {lang === "vi" ? "Hướng dẫn sử dụng (Wiki)" : "Wiki User Guide"}
            </span>
          </button>
          <PWAInstallButton lang={lang} />
          <button
            type="button"
            onClick={handleToggleAiEngine}
            title={
              lang === "vi"
                ? "Bấm để chuyển giữa Động cơ Nội bộ (0đ, không cần Gemini) và Gemini Cloud"
                : "Toggle between Standalone Local Engine (free, no Gemini) and Gemini Cloud"
            }
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
              aiEngine === "local"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                : "bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100"
            }`}
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <Cpu className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {aiEngine === "local"
                  ? lang === "vi"
                    ? "Nội bộ (0đ · No Gemini)"
                    : "Local Engine (Free)"
                  : "Gemini Cloud"}
              </span>
            </span>
            <span className="text-[10px] font-semibold opacity-75 shrink-0">
              {lang === "vi" ? "Đổi" : "Switch"}
            </span>
          </button>
          <div className="flex items-center justify-between gap-2 px-1">
            <LangToggle lang={lang} onChange={setLang} size="sm" />
            <button
              type="button"
              onClick={() => setOfflineMode((v) => !v)}
              className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
                offlineMode ? "text-amber-700" : "text-emerald-700"
              }`}
            >
              {offlineMode ? <CloudOff className="w-3.5 h-3.5" /> : <Cloud className="w-3.5 h-3.5" />}
              <span>{offlineMode ? "Offline" : "Cloud"}</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 p-2 rounded-lg bg-slate-50 border border-slate-200">
            <img
              src={user?.photoURL || STUDIO_ASSETS.avatar}
              alt="User profile"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shrink-0 bg-slate-200"
            />
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="min-w-0 flex-1 text-left"
            >
              <div className="text-xs font-semibold text-slate-900 truncate flex items-center gap-1.5">
                <span className="truncate">
                  {activeAccount?.displayName || user?.displayName || persona.name}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                <span className="font-semibold text-blue-700">
                  {ROLE_META[currentRole].shortVi}
                </span>
                <span>·</span>
                <span className="truncate">
                  {activeAccount
                    ? activeAccount.authType === "google"
                      ? "Google ID"
                      : `@${activeAccount.username}`
                    : lang === "vi"
                      ? "Đăng nhập / Đổi TK"
                      : "Sign in / Switch"}
                </span>
              </div>
            </button>
            {activeAccount || user ? (
              <button
                type="button"
                onClick={handleSignOut}
                title={t.actions.signOut}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAccountModalOpen(true)}
                title={lang === "vi" ? "Đăng nhập Google ID / Thành viên" : "Sign in"}
                className="p-1.5 text-blue-600 hover:text-blue-700 rounded-md"
              >
                <LogIn className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Up Bottom Sheet ("Thêm" Menu — Thumb-Zone Ergonomic) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative bg-white rounded-t-3xl z-10 border-t border-slate-200 max-h-[86dvh] pb-safe flex flex-col shadow-2xl">
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto my-3 shrink-0" />
            <div className="px-5 pb-3 flex items-center justify-between gap-2 border-b border-slate-100">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={brandConfig.enabled ? brandConfig.logoUrl : STUDIO_ASSETS.logo}
                  alt={`${brandConfig.enabled ? brandConfig.brandName : t.brand} Logo`}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-lg object-cover shrink-0 ring-1 ring-slate-200"
                />
                <span className="text-base font-bold text-[#101C35] truncate">
                  {brandConfig.enabled ? brandConfig.brandName : t.brand}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <LangToggle lang={lang} onChange={setLang} size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-[#101C35] hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <nav className="flex-1 p-3 space-y-3 overflow-y-auto">
              {navGroups.map((group) => (
                <div key={group.groupLabel} className="space-y-1">
                  <div className="px-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {group.groupLabel}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeNav === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => prefetchSection(item.id)}
                        onFocus={() => prefetchSection(item.id)}
                        onClick={() => {
                          setActiveNav(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full min-h-[46px] flex items-center gap-3.5 px-4 text-sm font-medium rounded-2xl active:scale-[0.99] transition-colors ${
                          active ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <Icon className="w-5 h-5 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
            <div className="p-4 border-t border-slate-200 grid grid-cols-2 gap-2.5 bg-slate-50 rounded-b-none">
              <div className="col-span-2">
                <PWAInstallButton lang={lang} />
              </div>
              <button
                type="button"
                onClick={handleToggleAiEngine}
                className={`col-span-2 min-h-[44px] px-3.5 text-xs font-semibold rounded-xl border inline-flex items-center justify-between gap-2 ${
                  aiEngine === "local"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-blue-50 border-blue-200 text-blue-800"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Cpu className="w-4 h-4 shrink-0" />
                  <span>
                    {aiEngine === "local"
                      ? lang === "vi"
                        ? "Động cơ Nội bộ (0đ · Không cần Gemini)"
                        : "Local Engine (Free · No Gemini)"
                      : lang === "vi"
                        ? "Đang dùng: Gemini Cloud"
                        : "Active: Gemini Cloud"}
                  </span>
                </span>
                <span className="text-[11px] opacity-80">{lang === "vi" ? "Đổi" : "Switch"}</span>
              </button>
              <button
                type="button"
                onClick={() => setLang((prev) => (prev === "vi" ? "en" : "vi"))}
                className="min-h-[44px] px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <Globe className="w-4 h-4" />
                <span>{lang === "vi" ? "Tiếng Việt / EN" : "English / VI"}</span>
              </button>
              <button
                type="button"
                onClick={() => setDarkMode((v) => !v)}
                className="min-h-[44px] px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4" />}
                <span>{darkMode ? (lang === "vi" ? "Chế độ Sáng" : "Light") : (lang === "vi" ? "Chế độ Tối" : "Dark")}</span>
              </button>
              <button
                type="button"
                onClick={() => setOfflineMode((v) => !v)}
                className={`min-h-[44px] px-3 text-xs font-medium rounded-xl border inline-flex items-center justify-center gap-1.5 ${
                  offlineMode
                    ? "bg-amber-50 border-amber-200 text-amber-800"
                    : "bg-emerald-50 border-emerald-200 text-emerald-700"
                }`}
              >
                {offlineMode ? <CloudOff className="w-4 h-4" /> : <Cloud className="w-4 h-4" />}
                <span>{offlineMode ? "Offline" : "Cloud Sync"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openMiniCatalogPortal();
                }}
                className="min-h-[44px] px-3 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <Store className="w-4 h-4" />
                <span>{lang === "vi" ? "Mini-Catalog" : "Catalog"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setLandingOverlayOpen(true);
                }}
                className="min-h-[44px] px-3 text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span className="truncate">{lang === "vi" ? "Trang bán SaaS" : "SaaS Page"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleDeepJump("admin-cms", "saas-customers");
                }}
                className="min-h-[44px] px-3 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <Users className="w-4 h-4 shrink-0" />
                <span className="truncate">{lang === "vi" ? "Khách mua SaaS" : "SaaS Clients"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openOrderTrackerPortal();
                }}
                className="col-span-2 min-h-[44px] px-3 text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <Truck className="w-4 h-4" />
                <span>{lang === "vi" ? "Tra cứu đơn hàng khách (?track=1)" : "Track Order Portal"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleDeepJump("wiki-guide");
                }}
                className="col-span-2 min-h-[44px] px-3 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <BookOpen className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{lang === "vi" ? "Hướng dẫn sử dụng (Wiki 11 chương)" : "Wiki User Guide (11 Chapters)"}</span>
              </button>
              {canOpenRoasterMode(currentRole) && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setRoasterModeOpen(true);
                  }}
                  className="col-span-2 min-h-[44px] px-3 text-xs font-semibold text-orange-800 bg-orange-50 border border-orange-200 rounded-xl inline-flex items-center justify-center gap-1.5"
                >
                  <Flame className="w-4 h-4" />
                  <span>{lang === "vi" ? "Xưởng rang Mobile" : "Roastery Mobile"}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAccountModalOpen(true);
                }}
                className="col-span-2 min-h-[46px] px-4 text-sm font-semibold text-white bg-blue-600 rounded-xl inline-flex items-center justify-center gap-2.5"
              >
                <img
                  src={user?.photoURL || STUDIO_ASSETS.avatar}
                  alt="User profile"
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover shrink-0 ring-2 ring-white/40"
                />
                <span className="truncate">
                  {activeAccount
                    ? `${activeAccount.displayName} · ${ROLE_META[activeAccount.role].shortVi}`
                    : lang === "vi"
                      ? "Tài khoản Google ID / Thành viên"
                      : "Google ID / Member Account"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Clean Single-Row Luminous Top Bar: Mobile (Menu + Logo + Title + VI/EN + Icons) & Executive Desktop */}
        <header className="sticky top-0 z-20 h-[56px] lg:h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-[0_1px_0_rgba(16,28,53,0.03)] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={lang === "vi" ? "Mở menu điều hướng" : "Open navigation menu"}
              className="lg:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#101C35] transition-colors shrink-0"
            >
              <Menu className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setActiveNav("overview")}
              className="lg:hidden shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
              aria-label="SOCIVI Home"
            >
              <img
                src={brandConfig.enabled ? brandConfig.logoUrl : STUDIO_ASSETS.logo}
                alt={brandConfig.enabled ? brandConfig.brandName : t.brand}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-lg object-cover ring-1 ring-slate-200"
              />
            </button>
            <div className="text-sm font-medium text-slate-500 truncate">
              <span className="hidden lg:inline text-slate-400">
                {brandConfig.enabled ? brandConfig.brandName : t.brand} /{" "}
              </span>
              <span className="text-[#101C35] font-semibold text-[15px] lg:text-sm">
                {t.nav[activeNav]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <UiVersionSwitcher
              currentVersion="classic"
              v2Enabled={v2RolloutEnabled}
              lang={lang}
              onSwitch={handleSwitchUiVersion}
              compact
            />
            <LangToggle lang={lang} onChange={setLang} size="sm" />

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label={lang === "vi" ? "Tìm nhanh (Ctrl+K)" : "Quick Search (Ctrl+K)"}
              className="min-h-[40px] min-w-[40px] lg:min-h-[36px] lg:min-w-0 inline-flex items-center justify-center gap-2 lg:px-3 text-xs text-slate-600 hover:text-[#101C35] lg:bg-slate-50 hover:bg-slate-100 lg:border lg:border-slate-200 rounded-xl lg:rounded-lg transition-colors whitespace-nowrap"
            >
              <Search className="w-[18px] h-[18px] lg:w-3.5 lg:h-3.5 text-slate-600 lg:text-slate-500" />
              <span className="hidden lg:inline">
                {lang === "vi" ? "Tìm nhanh..." : "Quick search..."}
              </span>
              <kbd className="hidden xl:inline-block px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-500 bg-white border border-slate-200 rounded">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setSnippetsOpen(true)}
              title={lang === "vi" ? "Kho Mẫu Copy nhanh Zalo/FB" : "Quick Copy Snippets"}
              aria-label="Quick Snippets"
              className="hidden xl:inline-flex min-h-[36px] min-w-[36px] items-center justify-center text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors"
            >
              <ClipboardCopy className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setCashbookOpen(true)}
              title={lang === "vi" ? "Sổ Thu – Chi & Dòng tiền thực" : "Daily Cashbook"}
              aria-label="Mini Cashbook"
              className="hidden xl:inline-flex min-h-[36px] min-w-[36px] items-center justify-center text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors"
            >
              <Wallet className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setPresetsOpen(true)}
              title={lang === "vi" ? "Chế độ gọn theo vai trò (Lẻ / Sỉ / Creator)" : "Workspace Presets"}
              aria-label="Workspace Presets"
              className="hidden xl:inline-flex min-h-[36px] min-w-[36px] items-center justify-center text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setBrandKitOpen(true)}
              title={lang === "vi" ? "Brand Kit dùng chung toàn app" : "Shared Brand Kit"}
              aria-label="Brand Kit"
              className="hidden xl:inline-flex min-h-[36px] min-w-[36px] items-center justify-center text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors"
            >
              <Palette className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setReportOpen(true)}
              title={lang === "vi" ? "Báo cáo chốt tuần / tháng 1 trang (PNG/PDF)" : "1-Page Executive Report"}
              aria-label="Executive Report"
              className="hidden xl:inline-flex min-h-[36px] min-w-[36px] items-center justify-center text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors"
            >
              <FileBarChart2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              title={lang === "vi" ? "Sao lưu & Chuyển máy 1-chạm (.JSON)" : "1-Click Backup & Transfer"}
              aria-label="Backup and Restore"
              className="relative hidden xl:inline-flex min-h-[36px] min-w-[36px] items-center justify-center text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors"
            >
              <HardDriveDownload className="w-4 h-4" />
              {backupNeedsReminder && (
                <span
                  aria-hidden="true"
                  className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500"
                />
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleFontScale}
              title={
                fontScale === "large"
                  ? lang === "vi"
                    ? "Cỡ chữ: Lớn (Bấm để về Tiêu chuẩn)"
                    : "Text size: Large (Click for Standard)"
                  : lang === "vi"
                    ? "Cỡ chữ: Tiêu chuẩn (Bấm để bật Cỡ chữ Lớn A+)"
                    : "Text size: Standard (Click for Large)"
              }
              aria-label="Toggle font size scale"
              className={`hidden lg:inline-flex min-h-[36px] px-2 items-center justify-center gap-0.5 text-xs font-bold border rounded-lg transition-colors ${
                fontScale === "large"
                  ? "bg-blue-600 text-white border-blue-600"
                  : "text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border-slate-200"
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>{fontScale === "large" ? "A+" : "A"}</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              title={
                darkMode
                  ? lang === "vi"
                    ? "Chuyển sang giao diện Sáng"
                    : "Switch to Light Mode"
                  : lang === "vi"
                    ? "Chuyển sang giao diện Tối (Dark Mode)"
                    : "Switch to Dark Mode"
              }
              aria-label="Toggle dark mode"
              className="hidden lg:inline-flex min-h-[36px] min-w-[36px] items-center justify-center text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="hidden lg:block">
              <PWAInstallButton lang={lang} compact />
            </div>

            {/* Push Alerts Drawer Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAlertsOpen((v) => !v);
                  setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
                }}
                aria-label={t.actions.notifications}
                className="relative min-h-[42px] min-w-[42px] lg:min-h-[36px] lg:min-w-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl lg:rounded-lg transition-colors"
              >
                <Bell className="w-[18px] h-[18px] lg:w-4 lg:h-4" />
                {unreadAlertsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 text-[10px] font-mono font-bold text-white bg-blue-600 rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
                    {unreadAlertsCount}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-32px)] sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {lang === "vi"
                        ? "Trung tâm Thông báo Admin & User"
                        : "Real-Time Notification Center"}
                    </span>
                    <div className="flex items-center gap-2.5">
                      {saasNotifications.some((n) => !n.read) && (
                        <button
                          type="button"
                          onClick={() => {
                            void markAllSaaSNotificationsRead(saasNotifications, offlineMode);
                            setSaasNotifications((prev) =>
                              prev.map((n) => ({ ...n, read: true })),
                            );
                          }}
                          className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
                        >
                          {lang === "vi" ? "Đã đọc hết" : "Mark all read"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleEnableBrowserNotifications}
                        className="text-[11px] font-semibold text-blue-600 hover:text-blue-700"
                      >
                        {lang === "vi" ? "Bật đẩy" : "Push"}
                      </button>
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                    {saasNotifications.length > 0 && (
                      <div className="px-4 py-1.5 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        {subscriptionEval.isSuperAdmin
                          ? lang === "vi"
                            ? `Tác vụ Khách hàng SaaS (${saasNotifications.length})`
                            : `SaaS Customer Activity (${saasNotifications.length})`
                          : lang === "vi"
                            ? `Thông báo Tài khoản & Gói (${saasNotifications.length})`
                            : `Account & Subscription Alerts (${saasNotifications.length})`}
                      </div>
                    )}
                    {saasNotifications.map((ntf) => (
                      <button
                        key={ntf.id}
                        type="button"
                        onClick={() => {
                          if (!ntf.read) {
                            void markSaaSNotificationRead(ntf.id, offlineMode);
                            setSaasNotifications((prev) =>
                              prev.map((item) =>
                                item.id === ntf.id ? { ...item, read: true } : item,
                              ),
                            );
                          }
                          setAlertsOpen(false);
                          if (subscriptionEval.isSuperAdmin) {
                            handleDeepJump("admin-cms", "trial-approvals");
                          } else if (
                            ntf.eventType === "trial_approved" ||
                            ntf.eventType === "package_activated" ||
                            ntf.eventType === "package_renewed"
                          ) {
                            setDemoPreviewWhilePending(false);
                            setShowUpgradeModal(false);
                          } else if (
                            ntf.eventType === "expiring_soon" ||
                            ntf.eventType === "access_cutoff"
                          ) {
                            setShowUpgradeModal(true);
                          }
                        }}
                        className={`w-full text-left p-3.5 space-y-1 hover:bg-slate-50 transition-colors ${
                          !ntf.read ? "bg-blue-50/40" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                            {!ntf.read && (
                              <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                            )}
                            <span
                              className={
                                ntf.severity === "success"
                                  ? "text-emerald-800"
                                  : ntf.severity === "warning"
                                    ? "text-amber-800"
                                    : "text-slate-900"
                              }
                            >
                              {ntf.title}
                            </span>
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatRelativeTimeVi(ntf.createdAtMs, lang)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{ntf.message}</p>
                        {subscriptionEval.isSuperAdmin && (
                          <div className="text-[11px] font-semibold text-blue-600 pt-0.5">
                            {lang === "vi" ? "Mở Duyệt 7 ngày & Gói →" : "Open Approvals →"}
                          </div>
                        )}
                      </button>
                    ))}

                    {alerts.length > 0 && (
                      <div className="px-4 py-1.5 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        {lang === "vi" ? "Vận hành hệ thống" : "System Operations"}
                      </div>
                    )}
                    {alerts.map((al) => (
                      <div key={al.id} className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900">{al.title}</span>
                          <span className="text-[11px] text-slate-400 shrink-0">{al.time}</span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{al.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Mobile: Crisp Avatar Button; Desktop: Compact Role Pill + Primary CTA */}
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              aria-label="Account & Role"
              className="lg:hidden min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl hover:bg-slate-100 transition-colors"
            >
              <img
                src={user?.photoURL || STUDIO_ASSETS.avatar}
                alt="Account"
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover ring-1 ring-slate-200"
              />
            </button>

            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className={`hidden lg:inline-flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${ROLE_META[currentRole].badgeClass}`}
            >
              <UserCog className="w-3.5 h-3.5" />
              <span>
                {activeAccount
                  ? `${activeAccount.displayName.split(" ")[0]} · ${ROLE_META[currentRole].shortVi}`
                  : ROLE_META[currentRole].shortVi}
              </span>
            </button>

            {hasSectionAccess("automation") && (
              <button
                type="button"
                onClick={() => setActiveNav("automation")}
                className="hidden lg:inline-flex items-center gap-1.5 min-h-[36px] px-3.5 text-xs font-semibold text-white bg-[#101C35] hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-[#2DD4BF]" />
                <span>{t.actions.newCampaign}</span>
              </button>
            )}
          </div>
        </header>

        {authError && (
          <div className="mx-4 sm:mx-6 mt-4 p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between">
            <span>{authError}</span>
            <button type="button" onClick={() => setAuthError(null)} className="font-medium">
              {lang === "vi" ? "Đóng" : "Dismiss"}
            </button>
          </div>
        )}

        {!isRealSignedInAccount && (
          <div className="mx-4 sm:mx-6 mt-4 px-4 py-2.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl flex flex-wrap items-center justify-between gap-2">
            <span>
              {lang === "vi"
                ? "Đang xem Bản Dùng Thử Nội Bộ (dữ liệu mẫu Demo) — Đăng nhập Google ID để lưu dữ liệu riêng theo tài khoản của bạn."
                : "Demo preview mode (sample data) — Sign in with Google ID for your private account workspace."}
            </span>
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="px-3 py-1.5 font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
            >
              {lang === "vi" ? "Đăng nhập Google ID" : "Sign in with Google"}
            </button>
          </div>
        )}

        {demoPreviewWhilePending && user && !subscriptionEval.allowed && (
          <div className="mx-4 sm:mx-6 mt-4 px-4 py-2.5 text-xs text-blue-950 bg-blue-50 border border-blue-200 rounded-xl flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">
              {lang === "vi"
                ? `Bạn đang trải nghiệm Bản Demo (${user.email}) trong lúc chờ Admin duyệt Dùng thử 7 ngày — Hệ thống sẽ tự động báo chuông & chuyển sang không gian riêng ngay khi được duyệt.`
                : `Demo preview active (${user.email}) while awaiting 7-day trial approval.`}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  if (!user.email) return;
                  const refreshed = await ensureGoogleUserSubscription(
                    user.uid,
                    user.email,
                    user.displayName,
                    offlineMode,
                  );
                  setUserSubscription(refreshed);
                  const ev = evaluateSubscriptionAccess(refreshed, user.email);
                  if (ev.allowed) {
                    setDemoPreviewWhilePending(false);
                    showToast(
                      lang === "vi"
                        ? `Đã được duyệt: ${ev.planLabelVi}! Đang chuyển vào không gian riêng...`
                        : `Approved: ${ev.planLabelEn}!`,
                    );
                  } else {
                    showToast(
                      lang === "vi"
                        ? "Admin chưa bấm duyệt — bạn vẫn có thể tiếp tục trải nghiệm Bản Demo."
                        : "Still awaiting Admin approval.",
                    );
                  }
                }}
                className="px-3 py-1.5 font-semibold text-blue-700 bg-white hover:bg-blue-100 border border-blue-200 rounded-lg whitespace-nowrap"
              >
                {lang === "vi" ? "Kiểm tra duyệt" : "Check Status"}
              </button>
              <button
                type="button"
                onClick={() => setDemoPreviewWhilePending(false)}
                className="px-3 py-1.5 font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
              >
                {lang === "vi" ? "Cổng duyệt 7N / Mua gói" : "Trial / Upgrade Gate"}
              </button>
            </div>
          </div>
        )}

        {user && userSubscription && !subscriptionEval.isSuperAdmin && subscriptionEval.allowed && (
          <div className="mx-4 sm:mx-6 mt-4">
            <SubscriptionStatusBanner
              lang={lang}
              subscription={userSubscription}
              evaluation={subscriptionEval}
              onRequestUpgrade={() => setShowUpgradeModal(true)}
            />
          </div>
        )}

        <main className="flex-1 px-3 py-4 sm:p-6 lg:p-7 max-w-[1360px] w-full mx-auto pb-24 lg:pb-16">
          <Suspense fallback={lazyFallback}>
            {activeNav === "overview" && (
              <OverviewView
                lang={lang}
                fanpages={fanpages}
                posts={posts}
                contacts={contacts}
                activePersonaName={persona.name}
                activeScenariosCount={scenarios.filter((s) => s.enabled).length}
                autoPilotEnabled={autoPilotEnabled}
                nextAutoTickSeconds={nextAutoTickSeconds}
                onQuickLaunchTopic={(topic) => {
                  setLaunchTopic(topic);
                  handleDeepJump("ai-studio", "trend");
                }}
                onNavigateScheduler={() => handleDeepJump("scheduler", "schedule")}
                onNavigateAutomation={() => handleDeepJump("automation")}
                onDeepJump={handleDeepJump}
                onApplyRoarPreset={handleApplyRoarPreset}
                onOpenTasteQuiz={() => openExperiencePortal("quiz")}
                onOpenBrewTimer={() => openExperiencePortal("brew")}
                onOpenB2bCalc={openB2bCalcPortal}
                onOpenWarRoom={() => setWarRoomOpen(true)}
              />
            )}

            {activeNav === "automation" && hasSectionAccess("automation") && (
              <AutomationView
                key={`auto-${workspaceVersion}`}
                lang={lang}
                initialTab={automationInitialTab}
                scenarios={scenarios}
                executionLogs={executionLogs}
                trendRadar={INITIAL_TREND_RADAR}
                fanpages={fanpages}
                posts={posts}
                contacts={contacts}
                persona={persona}
                ownerId={ownerId}
                autoPilotEnabled={autoPilotEnabled}
                nextAutoTickSeconds={nextAutoTickSeconds}
                runningScenarioId={runningScenarioId}
                onToggleAutoPilot={() => setAutoPilotEnabled((v) => !v)}
                onToggleScenario={handleToggleScenario}
                onRunScenarioNow={handleRunScenarioNow}
                onAddScenarioWithPosts={handleAddScenarioWithPosts}
                onScheduleSinglePost={handleAddPost}
                onUpdatePostStatus={handleUpdatePostStatus}
                onImportContacts={handleImportContacts}
                onUpdateContact={handleUpdateContact}
              />
            )}

            {activeNav === "ai-studio" && hasSectionAccess("ai-studio") && (
              <AiStudioView
                key={`studio-${workspaceVersion}`}
                lang={lang}
                initialTopic={launchTopic}
                initialTab={studioInitialTab}
                persona={persona}
                fanpages={fanpages}
                accountKey={user?.email || activeAccount?.email || "workspace_default"}
                defaultPlanTier={mapSaaSPlanIdToCreditTier(
                  userSubscription?.plan,
                  userSubscription?.status,
                )}
                onRequestUpgrade={() => setLandingOverlayOpen(true)}
                onUpdatePersona={setPersona}
                onSchedulePost={handleAddPost}
              />
            )}

            {activeNav === "scheduler" && hasSectionAccess("scheduler") && (
              <SchedulerView
                key={`sched-${workspaceVersion}`}
                lang={lang}
                initialTab={schedulerInitialTab}
                fanpages={fanpages}
                posts={posts}
                persona={persona}
                onAddFanpage={handleAddFanpage}
                onToggleFanpageFlag={handleToggleFanpageFlag}
                onAddPost={handleAddPost}
                onUpdatePostStatus={handleUpdatePostStatus}
                onReschedulePost={handleReschedulePost}
                onDeletePost={handleDeletePost}
              />
            )}

            {activeNav === "connections" && hasSectionAccess("connections") && (
              <SocialConnectionsView
                lang={lang}
                fanpages={fanpages}
                onAddFanpage={handleAddFanpage}
                onJumpScheduler={() => handleDeepJump("scheduler", "schedule")}
              />
            )}

            {activeNav === "network-crm" && hasSectionAccess("network-crm") && (
              <NetworkCrmView
                key={`crm-${workspaceVersion}`}
                lang={lang}
                initialTab={crmInitialTab}
                contacts={contacts}
                fanpages={fanpages}
                posts={posts}
                persona={persona}
                antiBan={antiBan}
                ownerId={ownerId}
                onImportContacts={handleImportContacts}
                onUpdateContact={handleUpdateContact}
                onOpenSelfOrderPortal={openSelfOrderPortal}
                onOpenReviewPortal={(token) => setReviewPortalToken(token)}
                onOpenPromoPortal={(slug) => setPromoPortalSlug(slug)}
              />
            )}

            {activeNav === "analytics" && hasSectionAccess("analytics") && (
              <AnalyticsView
                lang={lang}
                fanpages={fanpages}
                posts={posts}
                contacts={contacts}
              />
            )}

            {activeNav === "security-cloud" && hasSectionAccess("security-cloud") && (
              <SecurityCloudView
                lang={lang}
                antiBan={antiBan}
                twoFactorEnabled={twoFactorEnabled}
                twoFactorVerified={twoFactorVerified}
                offlineMode={offlineMode}
                pendingOfflineSyncCount={pendingOfflineSyncCount}
                backups={backups}
                isAuthenticated={Boolean(user || activeAccount)}
                onUpdateAntiBan={setAntiBan}
                onToggleTwoFactor={(enabled, verified) => {
                  setTwoFactorEnabled(enabled);
                  setTwoFactorVerified(verified);
                }}
                onToggleOfflineMode={setOfflineMode}
                onCreateBackup={handleCreateBackup}
                onExportWorkspaceJson={handleExportWorkspaceJson}
                onImportWorkspaceJson={handleImportWorkspaceJson}
              />
            )}

            {activeNav === "wiki-guide" && (
              <WikiGuideView
                lang={lang}
                currentRole={currentRole}
                canAccessTarget={hasSectionAccess}
                onDeepJump={handleDeepJump}
              />
            )}

            {activeNav === "admin-cms" && hasSectionAccess("admin-cms") && (
              <AdminCmsView
                lang={lang}
                initialTab={cmsInitialTab}
                ownerNamespace={workspaceNamespace}
                isDemoMode={!isRealSignedInAccount}
                offlineMode={offlineMode}
                currentRole={currentRole}
                activeAccount={activeAccount}
                team={team}
                posts={posts}
                auditLogs={auditLogs}
                onSyncTeam={(members) => {
                  setTeam(members);
                  if (activeAccount) {
                    const matched = members.find(
                      (m) =>
                        m.id === activeAccount.id ||
                        (m.email &&
                          activeAccount.email &&
                          m.email.toLowerCase() === activeAccount.email.toLowerCase()),
                    );
                    if (matched) {
                      setActiveAccount((prev) =>
                        prev
                          ? {
                              ...prev,
                              displayName: matched.displayName,
                              role: matched.role,
                              status: matched.status || prev.status,
                              customSections: matched.customSections,
                            }
                          : prev,
                      );
                    }
                  }
                }}
                onChangeMemberRole={(memberId, role) =>
                  setTeam((prev) => prev.map((m) => (m.id === memberId ? { ...m, role } : m)))
                }
                onAuditAction={(action, details) => {
                  const entry: CmsAuditLog = {
                    id: `audit-${Date.now()}`,
                    actorId: ownerId,
                    actorName: activeAccount?.displayName || user?.displayName || persona.name,
                    action,
                    category: "security",
                    details,
                    timestamp: new Date().toLocaleString("vi-VN", {
                      hour: "2-digit",
                      minute: "2-digit",
                      day: "2-digit",
                      month: "2-digit",
                    }),
                  };
                  setAuditLogs((prev) => [entry, ...prev].slice(0, 120));
                }}
                onApprovePost={(postId) => handleUpdatePostStatus(postId, "scheduled")}
                onSubmitFeedback={handleSubmitFeedback}
                onOpenAccountModal={() => setAccountModalOpen(true)}
                onNotify={showToast}
              />
            )}
          </Suspense>

          {/* Clean Workspace Footer with Wiki Guide & Legal Links */}
          <footer className="mt-10 pt-5 pb-2 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {brandConfig.enabled ? brandConfig.brandName : "SOCIVI"}
              </span>
              <span className="rounded bg-[#101C35] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#2DD4BF]">
                v2.13.0-rc.1
              </span>
              <span>·</span>
              <span>
                © {new Date().getFullYear()}{" "}
                {brandConfig.enabled && brandConfig.hidePoweredBySocialFlow
                  ? brandConfig.brandName
                  : "SOCIVI AI Social Automation OS"}
              </span>
              <span className="hidden sm:inline">·</span>
              <span className="hidden sm:inline font-mono text-[11px]">Ctrl + K</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button
                type="button"
                onClick={() => handleDeepJump("wiki-guide")}
                onMouseEnter={() => prefetchSection("wiki-guide")}
                className={`inline-flex items-center gap-1.5 font-semibold transition-colors whitespace-nowrap ${
                  activeNav === "wiki-guide"
                    ? "text-blue-700 dark:text-blue-400 underline"
                    : "text-blue-600 dark:text-blue-400 hover:text-blue-800 hover:underline"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {lang === "vi"
                    ? "Hướng dẫn sử dụng (Wiki 11 chương)"
                    : "Wiki User Guide (11 Chapters)"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setLegalDocMode("privacy")}
                className="hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap"
              >
                {lang === "vi" ? "Bảo mật" : "Privacy"}
              </button>
              <button
                type="button"
                onClick={() => setLegalDocMode("terms")}
                className="hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap"
              >
                {lang === "vi" ? "Điều khoản" : "Terms"}
              </button>
            </div>
          </footer>
        </main>
      </div>

      {/* Clean Floating Toast Notification with Optional 5s Undo Action */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-[72px] lg:bottom-6 left-3 right-3 sm:left-auto sm:right-4 z-50 sm:max-w-md px-3.5 sm:px-4 py-3 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-xl border border-slate-700 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="leading-snug">{toastMsg}</span>
          </div>
          {toastUndo && (
            <button
              type="button"
              onClick={() => {
                const fn = toastUndo.onUndo;
                setToastUndo(null);
                fn();
              }}
              className="min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{toastUndo.label}</span>
            </button>
          )}
        </div>
      )}

      {/* Fixed Mobile Bottom Tab Bar (Bright Luminous, Safe-Area Aware, Thumb-Zone Ergonomic) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_20px_rgba(16,28,53,0.05)] pb-safe"
      >
        <div className="h-[58px] flex items-center justify-around px-1">
          {mobilePrimaryTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeNav === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onTouchStart={() => prefetchSection(tab.id)}
                onClick={() => setActiveNav(tab.id)}
                className={`relative flex-1 min-h-[48px] h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? "text-[#101C35]" : "text-slate-500 hover:text-[#101C35]"
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#0D9488]"
                  />
                )}
                <Icon className={`w-[20px] h-[20px] ${active ? "text-[#0D9488]" : ""}`} />
                <span className={`text-[10px] tracking-tight leading-none whitespace-nowrap ${active ? "font-semibold" : "font-medium"}`}>
                  {tab.shortLabel}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`relative flex-1 min-h-[48px] h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
              ["automation", "connections", "analytics", "security-cloud", "admin-cms", "wiki-guide"].includes(activeNav)
                ? "text-[#101C35]"
                : "text-slate-500 hover:text-[#101C35]"
            }`}
          >
            {["automation", "connections", "analytics", "security-cloud", "admin-cms", "wiki-guide"].includes(activeNav) && (
              <span
                aria-hidden="true"
                className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#0D9488]"
              />
            )}
            <Menu className={`w-[20px] h-[20px] ${["automation", "connections", "analytics", "security-cloud", "admin-cms", "wiki-guide"].includes(activeNav) ? "text-[#0D9488]" : ""}`} />
            <span className="text-[10px] font-medium tracking-tight leading-none whitespace-nowrap">
              {lang === "vi" ? "Menu" : "Menu"}
            </span>
          </button>
        </div>
      </nav>

      <AccountAuthModal
        open={accountModalOpen}
        lang={lang}
        activeAccount={activeAccount}
        firebaseReady={Boolean(auth)}
        onClose={() => setAccountModalOpen(false)}
        onGoogleLogin={handleGoogleSignIn}
        onAccountAuthenticated={(acc) => {
          setActiveAccount(acc);
          showToast(
            lang === "vi"
              ? `Đã đăng nhập: ${acc.displayName} (${ROLE_META[acc.role].shortVi})`
              : `Signed in: ${acc.displayName}`,
          );
        }}
        onSignOut={handleSignOut}
        onOpenAdminPanel={
          hasSectionAccess("admin-cms") ? () => handleDeepJump("admin-cms", "team") : undefined
        }
        onOpenRoasterMode={
          canOpenRoasterMode(currentRole) ? () => setRoasterModeOpen(true) : undefined
        }
      />

      <CommandPaletteModal
        open={cmdOpen}
        lang={lang}
        contacts={contacts}
        fanpages={fanpages}
        posts={posts}
        onClose={() => setCmdOpen(false)}
        onJump={handleDeepJump}
        onOpenSelfOrderPortal={openSelfOrderPortal}
        onOpenMiniCatalog={() => openMiniCatalogPortal()}
        onOpenOrderTracker={() => openOrderTrackerPortal()}
        onOpenTasteQuiz={() => openExperiencePortal("quiz")}
        onOpenBrewTimer={() => openExperiencePortal("brew")}
        onOpenB2bCalc={openB2bCalcPortal}
        onOpenWarRoom={() => setWarRoomOpen(true)}
        onOpenRoasterMode={
          canOpenRoasterMode(currentRole) ? () => setRoasterModeOpen(true) : undefined
        }
        onOpenAccountModal={() => setAccountModalOpen(true)}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
        onOpenBrandKit={() => setBrandKitOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
        onOpenExecutiveReport={() => setReportOpen(true)}
        onToggleFontScale={handleToggleFontScale}
        onOpenWorkspacePresets={() => setPresetsOpen(true)}
        onOpenCashbook={() => setCashbookOpen(true)}
        onOpenSnippets={() => setSnippetsOpen(true)}
        onOpenSaaSLanding={() => setLandingOverlayOpen(true)}
        onExportCeoWord={() => {
          void exportCeoMonthlyReportWord(persona.name);
          showToast(lang === "vi" ? "Đang tải Báo Cáo CEO (.DOC Word)..." : "Downloading CEO Word...");
        }}
        onExportCeoPdf={() => {
          void exportCeoMonthlyReportPdf(persona.name);
          showToast(lang === "vi" ? "Đang tải Báo Cáo CEO (.PDF)..." : "Downloading CEO PDF...");
        }}
        onExportCeoExcel={() => {
          void exportCeoMonthlyReportExcel();
          showToast(lang === "vi" ? "Đang tải Sổ Kế Toán (.XLSX)..." : "Downloading Ledger XLSX...");
        }}
        onRestoreDailySnapshot={handleRestoreLatestDailySnapshot}
      />

      <Suspense fallback={null}>
        {brandKitOpen && (
          <BrandKitModal
            open={brandKitOpen}
            lang={lang}
            onClose={() => setBrandKitOpen(false)}
            onSaved={(cfg) => {
              setBrandConfig(cfg);
              showToast(
                lang === "vi"
                  ? `Đã đồng bộ Brand Kit "${cfg.brandName}" tới toàn bộ Studio & Báo cáo!`
                  : `Synced Brand Kit "${cfg.brandName}" across all Studios!`,
              );
            }}
          />
        )}
        {backupOpen && (
          <BackupRestoreModal
            open={backupOpen}
            lang={lang}
            onClose={() => setBackupOpen(false)}
            onRestored={(count) => {
              showToast(
                lang === "vi"
                  ? `Đã khôi phục ${count} phân hệ dữ liệu!`
                  : `Restored ${count} modules!`,
              );
            }}
          />
        )}
        {reportOpen && (
          <ExecutiveReportModal
            open={reportOpen}
            lang={lang}
            fanpages={fanpages}
            posts={posts}
            contacts={contacts}
            onClose={() => setReportOpen(false)}
          />
        )}
        {presetsOpen && (
          <WorkspacePresetModal
            open={presetsOpen}
            lang={lang}
            onClose={() => setPresetsOpen(false)}
            onApplied={(meta) => {
              showToast(
                lang === "vi"
                  ? `Đã chuyển sang chế độ "${meta.nameVi}" — các công cụ trọng tâm đã được ghim gọn lên đầu!`
                  : `Switched to "${meta.nameEn}" mode!`,
              );
            }}
          />
        )}
        {cashbookOpen && (
          <MiniCashbookModal
            open={cashbookOpen}
            lang={lang}
            onClose={() => setCashbookOpen(false)}
          />
        )}
        {snippetsOpen && (
          <QuickSnippetsDrawer
            open={snippetsOpen}
            lang={lang}
            onClose={() => setSnippetsOpen(false)}
            onCopied={(title) => {
              showToast(
                lang === "vi" ? `Đã copy mẫu: ${title}` : `Copied snippet: ${title}`,
              );
            }}
          />
        )}
      </Suspense>

      <MobileQuickFab
        lang={lang}
        backupNeedsReminder={backupNeedsReminder}
        onDeepJump={handleDeepJump}
        onOpenBrandKit={() => setBrandKitOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
        onOpenReport={() => setReportOpen(true)}
        onOpenCashbook={() => setCashbookOpen(true)}
        onOpenSnippets={() => setSnippetsOpen(true)}
        onOpenPresets={() => setPresetsOpen(true)}
      />
      <OfflineIndicator lang={lang} />
      <SupportChatWidget lang={lang} personaName={persona.name} />
    </div>
  );
}
