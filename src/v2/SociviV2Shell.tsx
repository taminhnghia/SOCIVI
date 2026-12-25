/**
 * SOCIVI MP161 — Isolated V2 Social Workspace Application Shell (/v2/*).
 *
 * - Completely independent shell and navigation system under `.socivi-v2-root`.
 * - Strictly scoped CSS imported only when V2 mounts (`./v2.css`).
 * - Shares 100% of authentication, Firebase/Firestore, APIs, permissions, queues,
 *   and workspace data passed from App.tsx.
 * - Route-level React.lazy loading for every `/v2/*` view.
 * - Includes visible "New UI Preview" indicator and 1-click fallback to Classic UI.
 */
import React, { Suspense, lazy, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  FolderKanban,
  Home,
  Image,
  Inbox,
  Layers,
  LogOut,
  Menu,
  Moon,
  PenSquare,
  Plug,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Users,
  Workflow,
  X,
} from "lucide-react";
import { V2_ROUTES, getV2RouteDef, type V2RouteId } from "../config/uiVersionRouting";
import { UiVersionSwitcher } from "../components/UiVersionSwitcher";
import { SociviLogo } from "../components/SociviLogo";
import type { SociviV2SharedProps } from "./types";
import "./v2.css";

const V2CommandHome = lazy(() =>
  import("./views/V2CommandHome").then((m) => ({ default: m.V2CommandHome })),
);
const V2ComposerView = lazy(() =>
  import("./views/V2ContentViews").then((m) => ({ default: m.V2ComposerView })),
);
const V2ContentLibraryView = lazy(() =>
  import("./views/V2ContentViews").then((m) => ({ default: m.V2ContentLibraryView })),
);
const V2CalendarView = lazy(() =>
  import("./views/V2ContentViews").then((m) => ({ default: m.V2CalendarView })),
);
const V2SettingsAndRolloutView = lazy(() =>
  import("./views/V2SettingsAndRolloutView").then((m) => ({ default: m.V2SettingsAndRolloutView })),
);
const V2CreateView = lazy(() =>
  import("./views/V2SharedFeatureViews").then((m) => ({ default: m.V2CreateView })),
);
const V2MediaView = lazy(() =>
  import("./views/V2SharedFeatureViews").then((m) => ({ default: m.V2MediaView })),
);
const V2InboxView = lazy(() =>
  import("./views/V2SharedFeatureViews").then((m) => ({ default: m.V2InboxView })),
);
const V2AutomationView = lazy(() =>
  import("./views/V2SharedFeatureViews").then((m) => ({ default: m.V2AutomationView })),
);
const V2AnalyticsView = lazy(() =>
  import("./views/V2SharedFeatureViews").then((m) => ({ default: m.V2AnalyticsView })),
);
const V2ConnectionsView = lazy(() =>
  import("./views/V2SharedFeatureViews").then((m) => ({ default: m.V2ConnectionsView })),
);
const V2BrandsView = lazy(() =>
  import("./views/V2SharedFeatureViews").then((m) => ({ default: m.V2BrandsView })),
);
const V2TeamView = lazy(() =>
  import("./views/V2SharedFeatureViews").then((m) => ({ default: m.V2TeamView })),
);
const V2HelpView = lazy(() =>
  import("./views/V2SharedFeatureViews").then((m) => ({ default: m.V2HelpView })),
);

const ROUTE_ICONS: Record<V2RouteId, React.ComponentType<{ className?: string }>> = {
  home: Home,
  calendar: CalendarDays,
  content: FolderKanban,
  composer: PenSquare,
  create: Sparkles,
  media: Image,
  queue: Layers,
  inbox: Inbox,
  automation: Workflow,
  analytics: BarChart3,
  brands: Building2,
  connections: Plug,
  team: Users,
  settings: Settings,
  help: BookOpen,
};

const GROUP_LABELS: Record<"workspace" | "production" | "growth" | "admin", { vi: string; en: string }> = {
  workspace: { vi: "Không gian chính", en: "Workspace" },
  production: { vi: "Sản xuất & Xuất bản", en: "Production" },
  growth: { vi: "Tương tác & Tăng trưởng", en: "Engagement" },
  admin: { vi: "Quản trị", en: "Administration" },
};

export const SociviV2Shell: React.FC<SociviV2SharedProps> = (props) => {
  const {
    lang,
    darkMode,
    brandConfig,
    activeAccount,
    user,
    activeV2Route,
    v2Enabled,
    onNavigateV2,
    onSwitchUiVersion,
    onToggleLang,
    onToggleDarkMode,
    hasSectionAccess,
    onOpenAccountModal,
    onSignOut,
  } = props;

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const visibleRoutes = V2_ROUTES.filter(
    (r) => r.rbacSection === "overview" || r.rbacSection === "wiki-guide" || hasSectionAccess(r.rbacSection),
  );
  const currentRouteDef = getV2RouteDef(activeV2Route);
  const groupedSections: Array<"workspace" | "production" | "growth" | "admin"> = [
    "workspace",
    "production",
    "growth",
    "admin",
  ];

  const handleNavClick = (routeId: V2RouteId) => {
    onNavigateV2(routeId);
    setMobileNavOpen(false);
  };

  const renderNavList = () => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="SOCIVI V2 Navigation">
      {groupedSections.map((groupKey) => {
        const items = visibleRoutes.filter((r) => r.section === groupKey);
        if (items.length === 0) return null;
        return (
          <div key={groupKey} className="space-y-1">
            <div className="px-2.5 text-[11px] font-medium text-[var(--v2-ink-subtle)]">
              {GROUP_LABELS[groupKey][lang]}
            </div>
            {items.map((item) => {
              const Icon = ROUTE_ICONS[item.id];
              const isActive = activeV2Route === item.id;
              return (
                <a
                  key={item.id}
                  href={item.path}
                  data-active={isActive ? "true" : "false"}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item.id);
                  }}
                  className="v2-nav-item flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] whitespace-nowrap"
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-[#6366F1] dark:text-[#818CF8]" : "opacity-75"}`} />
                  <span className="truncate">{lang === "vi" ? item.labelVi : item.labelEn}</span>
                </a>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  const renderRouteContent = () => {
    switch (activeV2Route) {
      case "home":
        return <V2CommandHome ctx={props} />;
      case "calendar":
        return <V2CalendarView ctx={props} />;
      case "content":
        return <V2ContentLibraryView ctx={props} />;
      case "composer":
        return <V2ComposerView ctx={props} />;
      case "queue":
        return <V2ContentLibraryView ctx={props} queueOnly />;
      case "create":
        return <V2CreateView ctx={props} />;
      case "media":
        return <V2MediaView ctx={props} />;
      case "inbox":
        return <V2InboxView ctx={props} />;
      case "automation":
        return <V2AutomationView ctx={props} />;
      case "analytics":
        return <V2AnalyticsView ctx={props} />;
      case "brands":
        return <V2BrandsView ctx={props} />;
      case "connections":
        return <V2ConnectionsView ctx={props} />;
      case "team":
        return <V2TeamView ctx={props} />;
      case "settings":
        return <V2SettingsAndRolloutView ctx={props} />;
      case "help":
        return <V2HelpView ctx={props} />;
    }
  };

  return (
    <div className="socivi-v2-root min-h-screen flex">
      {/* Desktop Independent V2 Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r v2-hairline bg-[var(--v2-surface)] z-30">
        <div className="h-14 px-4 flex items-center justify-between border-b v2-hairline">
          <a
            href="/v2"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick("home");
            }}
            className="flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <SociviLogo size={24} showWordmark={false} />
            <span className="font-bold tracking-tight text-base text-[var(--v2-ink)]">
              {brandConfig.enabled ? brandConfig.brandName : "SOCIVI"}
            </span>
          </a>
          <span className="text-[11px] font-medium text-[#6366F1] dark:text-[#818CF8] whitespace-nowrap">
            New UI Preview
          </span>
        </div>

        {renderNavList()}

        <div className="border-t v2-hairline p-3 space-y-2">
          <button
            type="button"
            onClick={onOpenAccountModal}
            className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[var(--v2-surface-subtle)] transition-colors"
          >
            <div className="min-w-0">
              <div className="font-medium text-[var(--v2-ink)] truncate">
                {activeAccount?.displayName || user?.displayName || (lang === "vi" ? "Tài khoản nội bộ" : "Workspace User")}
              </div>
              <div className="text-[11px] text-[var(--v2-ink-subtle)] truncate">
                {activeAccount?.email || user?.email || props.workspaceNamespace}
              </div>
            </div>
          </button>
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={onToggleLang}
              className="text-[11px] font-medium text-[var(--v2-ink-muted)] hover:text-[var(--v2-ink)]"
            >
              {lang === "vi" ? "Tiếng Việt / EN" : "English / VI"}
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-label={lang === "vi" ? "Đổi giao diện sáng/tối" : "Toggle theme"}
                className="rounded p-1.5 text-[var(--v2-ink-muted)] hover:bg-[var(--v2-surface-subtle)]"
              >
                {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                aria-label={lang === "vi" ? "Đăng xuất" : "Sign out"}
                className="rounded p-1.5 text-[var(--v2-ink-muted)] hover:bg-[var(--v2-surface-subtle)] hover:text-rose-600"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[var(--v2-surface)] border-r v2-hairline">
            <div className="h-14 px-4 flex items-center justify-between border-b v2-hairline">
              <span className="font-bold text-base text-[var(--v2-ink)]">SOCIVI · New UI Preview</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="rounded-lg p-1.5 text-[var(--v2-ink-muted)] hover:bg-[var(--v2-surface-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavList()}
            <div className="border-t v2-hairline p-3">
              <UiVersionSwitcher
                currentVersion="v2"
                v2Enabled={v2Enabled}
                lang={lang}
                onSwitch={(t) => {
                  setMobileNavOpen(false);
                  onSwitchUiVersion(t);
                }}
              />
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-14 border-b v2-hairline bg-[var(--v2-surface)] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label={lang === "vi" ? "Mở menu" : "Open menu"}
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--v2-border)] text-[var(--v2-ink)]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[var(--v2-ink-subtle)] whitespace-nowrap">
                {lang === "vi" ? "New Social Workspace" : "New Social Workspace"}
              </span>
              <span className="hidden sm:inline text-[var(--v2-ink-subtle)]" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[var(--v2-ink)] truncate">
                {lang === "vi" ? currentRouteDef.labelVi : currentRouteDef.labelEn}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <UiVersionSwitcher
              currentVersion="v2"
              v2Enabled={v2Enabled}
              lang={lang}
              onSwitch={onSwitchUiVersion}
              compact
            />
            <button
              type="button"
              onClick={() => onNavigateV2("composer")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4F46E5] whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{lang === "vi" ? "Soạn bài" : "Compose"}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <Suspense
            fallback={
              <div className="v2-surface rounded-lg p-8 text-xs text-[var(--v2-ink-subtle)]">
                {lang === "vi" ? "Đang tải giao diện..." : "Loading view..."}
              </div>
            }
          >
            {renderRouteContent()}
          </Suspense>
        </main>
      </div>
    </div>
  );
};
