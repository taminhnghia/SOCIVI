/**
 * SOCIVI V2 (/v2/*) — Lazy-loaded Shared Feature Views (MP154–MP160).
 * Reuses existing production engines, API clients, RBAC, and Firebase/Firestore
 * state directly inside the isolated V2 Social Workspace canvas with zero duplication.
 */
import React, { Suspense, lazy } from "react";
import { INITIAL_TREND_RADAR } from "../../data/seedData";
import type { SociviV2SharedProps } from "../types";

const AiStudioView = lazy(() =>
  import("../../components/AiStudioView").then((m) => ({ default: m.AiStudioView })),
);
const MediaLibraryView = lazy(() =>
  import("../../features/platform/MediaLibraryView").then((m) => ({ default: m.MediaLibraryView })),
);
const NetworkCrmView = lazy(() =>
  import("../../components/NetworkCrmView").then((m) => ({ default: m.NetworkCrmView })),
);
const AutomationView = lazy(() =>
  import("../../components/AutomationView").then((m) => ({ default: m.AutomationView })),
);
const AnalyticsView = lazy(() =>
  import("../../components/AnalyticsView").then((m) => ({ default: m.AnalyticsView })),
);
const SocialConnectionsView = lazy(() =>
  import("../../components/SocialConnectionsView").then((m) => ({ default: m.SocialConnectionsView })),
);
const AdminCmsView = lazy(() =>
  import("../../components/AdminCmsView").then((m) => ({ default: m.AdminCmsView })),
);
const WikiGuideView = lazy(() =>
  import("../../components/WikiGuideView").then((m) => ({ default: m.WikiGuideView })),
);
const BrandCenterFactory = lazy(() =>
  import("../../features/platform/BrandCenterFactory").then((m) => ({ default: m.BrandCenterFactory })),
);

const PanelFallback: React.FC<{ lang: "vi" | "en" }> = ({ lang }) => (
  <div className="v2-surface rounded-lg p-8 text-xs text-[var(--v2-ink-subtle)]">
    {lang === "vi" ? "Đang tải mô-đun..." : "Loading module..."}
  </div>
);

export const V2CreateView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => (
  <Suspense fallback={<PanelFallback lang={ctx.lang} />}>
    <AiStudioView
      lang={ctx.lang}
      initialTopic=""
      initialTab="trend"
      persona={ctx.persona}
      fanpages={ctx.fanpages}
      accountKey={ctx.user?.email || ctx.activeAccount?.email || "workspace_default"}
      onRequestUpgrade={() => ctx.onSwitchUiVersion("classic")}
      onUpdatePersona={ctx.onUpdatePersona}
      onSchedulePost={ctx.onAddPost}
    />
  </Suspense>
);

export const V2MediaView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => (
  <div className="space-y-4">
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-[var(--v2-ink)]">
        {ctx.lang === "vi" ? "Thư viện Media" : "Media Library"}
      </h1>
      <p className="mt-1 text-sm text-[var(--v2-ink-muted)]">
        {ctx.lang === "vi"
          ? "Dùng chung thư mục, nhãn và hạn ngạch lưu trữ với Classic Workspace."
          : "Shares folders, tags, and cloud storage quotas with Classic Workspace."}
      </p>
    </div>
    <Suspense fallback={<PanelFallback lang={ctx.lang} />}>
      <MediaLibraryView workspaceId={ctx.workspaceNamespace || "roar-coffee-pilot"} lang={ctx.lang} />
    </Suspense>
  </div>
);

export const V2InboxView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => (
  <Suspense fallback={<PanelFallback lang={ctx.lang} />}>
    <NetworkCrmView
      lang={ctx.lang}
      contacts={ctx.contacts}
      fanpages={ctx.fanpages}
      posts={ctx.posts}
      persona={ctx.persona}
      antiBan={ctx.antiBan}
      ownerId={ctx.ownerId}
      onImportContacts={ctx.onImportContacts}
      onUpdateContact={ctx.onUpdateContact}
    />
  </Suspense>
);

export const V2AutomationView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => (
  <Suspense fallback={<PanelFallback lang={ctx.lang} />}>
    <AutomationView
      lang={ctx.lang}
      scenarios={ctx.scenarios}
      executionLogs={ctx.executionLogs}
      trendRadar={INITIAL_TREND_RADAR}
      fanpages={ctx.fanpages}
      posts={ctx.posts}
      contacts={ctx.contacts}
      persona={ctx.persona}
      ownerId={ctx.ownerId}
      autoPilotEnabled={ctx.autoPilotEnabled}
      nextAutoTickSeconds={ctx.nextAutoTickSeconds}
      runningScenarioId={ctx.runningScenarioId}
      onToggleAutoPilot={ctx.onToggleAutoPilot}
      onToggleScenario={ctx.onToggleScenario}
      onRunScenarioNow={ctx.onRunScenarioNow}
      onAddScenarioWithPosts={ctx.onAddScenarioWithPosts}
      onScheduleSinglePost={ctx.onAddPost}
      onUpdatePostStatus={ctx.onUpdatePostStatus}
      onImportContacts={ctx.onImportContacts}
      onUpdateContact={ctx.onUpdateContact}
    />
  </Suspense>
);

export const V2AnalyticsView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => (
  <Suspense fallback={<PanelFallback lang={ctx.lang} />}>
    <AnalyticsView
      lang={ctx.lang}
      fanpages={ctx.fanpages}
      posts={ctx.posts}
      contacts={ctx.contacts}
    />
  </Suspense>
);

export const V2ConnectionsView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => (
  <Suspense fallback={<PanelFallback lang={ctx.lang} />}>
    <SocialConnectionsView
      lang={ctx.lang}
      fanpages={ctx.fanpages}
      onAddFanpage={ctx.onAddFanpage}
      onJumpScheduler={() => ctx.onNavigateV2("calendar")}
    />
  </Suspense>
);

export const V2BrandsView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => (
  <div className="space-y-5">
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-[var(--v2-ink)]">
        {ctx.lang === "vi" ? "Thương hiệu & Brand DNA" : "Brands & Brand DNA"}
      </h1>
      <p className="mt-1 text-sm text-[var(--v2-ink-muted)]">
        {ctx.lang === "vi"
          ? "Chỉnh sửa giọng văn, màu thương hiệu và nội dung mẫu dùng chung trên toàn hệ thống."
          : "Edit shared brand tone, palette, and campaign pillars across both UI versions."}
      </p>
    </div>
    <Suspense fallback={<PanelFallback lang={ctx.lang} />}>
      <BrandCenterFactory
        workspaceId={ctx.workspaceNamespace || "roar-coffee-pilot"}
        lang={ctx.lang}
      />
    </Suspense>
  </div>
);

export const V2TeamView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => (
  <Suspense fallback={<PanelFallback lang={ctx.lang} />}>
    <AdminCmsView
      lang={ctx.lang}
      initialTab="team"
      ownerNamespace={ctx.workspaceNamespace}
      isDemoMode={ctx.isDemoMode}
      offlineMode={ctx.offlineMode}
      currentRole={ctx.currentRole}
      activeAccount={ctx.activeAccount}
      team={ctx.team}
      posts={ctx.posts}
      auditLogs={ctx.auditLogs}
      onSyncTeam={ctx.onSyncTeam}
      onChangeMemberRole={ctx.onChangeMemberRole}
      onAuditAction={ctx.onAuditAction}
      onApprovePost={(postId) => ctx.onUpdatePostStatus(postId, "scheduled")}
      onSubmitFeedback={ctx.onSubmitFeedback}
      onOpenAccountModal={ctx.onOpenAccountModal}
      onNotify={ctx.onNotify}
    />
  </Suspense>
);

export const V2HelpView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => (
  <Suspense fallback={<PanelFallback lang={ctx.lang} />}>
    <WikiGuideView
      lang={ctx.lang}
      currentRole={ctx.currentRole}
      canAccessTarget={ctx.hasSectionAccess}
      onDeepJump={(section) => {
        if (section === "overview") ctx.onNavigateV2("home");
        else if (section === "scheduler") ctx.onNavigateV2("calendar");
        else if (section === "ai-studio") ctx.onNavigateV2("create");
        else if (section === "connections") ctx.onNavigateV2("connections");
        else if (section === "network-crm") ctx.onNavigateV2("inbox");
        else if (section === "automation") ctx.onNavigateV2("automation");
        else if (section === "analytics") ctx.onNavigateV2("analytics");
        else if (section === "security-cloud") ctx.onNavigateV2("settings");
        else if (section === "admin-cms") ctx.onNavigateV2("team");
        else ctx.onNavigateV2("help");
      }}
    />
  </Suspense>
);
