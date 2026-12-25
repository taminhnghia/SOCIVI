/**
 * Shared TypeScript contract passed from App.tsx into the isolated V2 Social Workspace.
 * Guarantees both Classic (/) and New Social Workspace (/v2) read and mutate the
 * exact same Firebase/Firestore session, workspace state, queues, and audit logs.
 */
import type { User } from "firebase/auth";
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
  ScheduledPost,
  TeamMember,
  UserRole,
} from "../types/app";
import type { AuthenticatedAccount } from "../utils/rbacAuth";
import type { WhiteLabelBrandConfig } from "../utils/brandConfig";
import type { UiVersion, V2RouteId } from "../config/uiVersionRouting";

export interface SociviV2SharedProps {
  lang: Language;
  darkMode: boolean;
  onToggleLang: () => void;
  onToggleDarkMode: () => void;
  brandConfig: WhiteLabelBrandConfig;
  user: User | null;
  activeAccount: AuthenticatedAccount | null;
  currentRole: UserRole;
  isDemoMode: boolean;
  offlineMode: boolean;
  pendingOfflineSyncCount: number;
  twoFactorEnabled: boolean;
  twoFactorVerified: boolean;
  ownerId: string;
  workspaceNamespace: string;
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  contacts: ContactLead[];
  scenarios: AutomationScenario[];
  executionLogs: ExecutionLogEntry[];
  team: TeamMember[];
  auditLogs: CmsAuditLog[];
  backups: CloudBackupSnapshot[];
  persona: PersonaProfile;
  antiBan: AntiBanConfig;
  autoPilotEnabled: boolean;
  nextAutoTickSeconds: number;
  runningScenarioId: string | null;
  v2Enabled: boolean;
  activeV2Route: V2RouteId;
  onNavigateV2: (route: V2RouteId) => void;
  onSwitchUiVersion: (target: UiVersion) => void;
  onToggleV2Rollout: (enabled: boolean) => void;
  hasSectionAccess: (section: NavSection) => boolean;
  onAddPost: (post: Omit<ScheduledPost, "id" | "ownerId">) => Promise<void> | void;
  onUpdatePostStatus: (postId: string, status: ScheduledPost["status"]) => void;
  onReschedulePost: (postId: string, nextScheduledAt: string) => void;
  onDeletePost: (postId: string) => void;
  onAddFanpage: (page: Omit<FanpageAccount, "id" | "ownerId">) => void;
  onToggleFanpageFlag: (pageId: string, field: "crossShareEnabled" | "autoInteractEnabled") => void;
  onUpdatePersona: (persona: PersonaProfile) => void;
  onToggleAutoPilot: () => void;
  onToggleScenario: (scenarioId: string) => void;
  onRunScenarioNow: (scenarioId: string) => void;
  onAddScenarioWithPosts: (
    scenario: AutomationScenario,
    newPosts: Omit<ScheduledPost, "id" | "ownerId">[],
  ) => void;
  onImportContacts: (items: ContactLead[]) => Promise<void> | void;
  onUpdateContact: (contactId: string, patch: Partial<ContactLead>) => Promise<void> | void;
  onUpdateAntiBan: (cfg: AntiBanConfig) => void;
  onToggleTwoFactor: (enabled: boolean, verified: boolean) => void;
  onToggleOfflineMode: (enabled: boolean) => void;
  onCreateBackup: (label: string) => Promise<void> | void;
  onExportWorkspaceJson: () => void;
  onImportWorkspaceJson: (jsonText: string) => boolean;
  onSyncTeam: (members: TeamMember[]) => void;
  onChangeMemberRole: (memberId: string, role: UserRole) => void;
  onAuditAction: (action: string, details: string) => void;
  onOpenAccountModal: () => void;
  onSignOut: () => void;
  onNotify: (message: string) => void;
  onSubmitFeedback: (details: string) => Promise<void> | void;
}
