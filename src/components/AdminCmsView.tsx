import React, { useEffect, useMemo, useState } from "react";
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MessageSquarePlus,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wand2,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import { AdminCreditsPanel } from "./AdminCreditsPanel";
import type {
  CmsAuditLog,
  Language,
  NavSection,
  ScheduledPost,
  TeamMember,
  UserRole,
} from "../types/app";
import {
  ALL_NAV_SECTIONS,
  adminCreateManagedMember,
  adminDeleteManagedMember,
  adminUpdateManagedMember,
  canAccessSection,
  canApproveContent,
  canManageMembers,
  canOpenRoasterMode,
  canViewFinancials,
  fetchManagedMembers,
  generateStrongPassword,
  getDefaultSectionsForRole,
  ROLE_META,
  type AuthenticatedAccount,
} from "../utils/rbacAuth";
import { SaaSCustomerManagerPanel } from "./SaaSCustomerManagerPanel";
import { TrialAndPackageApprovalPanel } from "./TrialAndPackageApprovalPanel";

interface AdminCmsViewProps {
  lang: Language;
  initialTab?: string;
  ownerNamespace?: string;
  isDemoMode?: boolean;
  offlineMode?: boolean;
  currentRole: UserRole;
  activeAccount?: AuthenticatedAccount | null;
  team: TeamMember[];
  posts: ScheduledPost[];
  auditLogs: CmsAuditLog[];
  onSyncTeam?: (members: TeamMember[]) => void;
  onChangeMemberRole: (memberId: string, role: UserRole) => void;
  onApprovePost: (postId: string) => void;
  onSubmitFeedback: (details: string) => void;
  onAuditAction?: (action: string, details: string) => void;
  onOpenAccountModal?: () => void;
  onNotify?: (msg: string) => void;
}

const ALL_ROLES: UserRole[] = ["admin", "manager", "editor", "roaster", "viewer"];

export function AdminCmsView({
  lang,
  initialTab,
  ownerNamespace = "demo",
  isDemoMode = true,
  offlineMode = false,
  currentRole,
  activeAccount,
  team,
  posts,
  auditLogs,
  onSyncTeam,
  onChangeMemberRole,
  onApprovePost,
  onSubmitFeedback,
  onAuditAction,
  onOpenAccountModal,
  onNotify,
}: AdminCmsViewProps) {
  const t = TRANSLATIONS[lang].cms;
  const [activeTab, setActiveTab] = useState<
    "trial-approvals" | "team" | "saas-customers" | "approval" | "audit" | "feedback"
  >(() =>
    initialTab === "trial-approvals" ||
    initialTab === "team" ||
    initialTab === "approval" ||
    initialTab === "audit" ||
    initialTab === "feedback" ||
    initialTab === "saas-customers"
      ? initialTab
      : "trial-approvals",
  );

  useEffect(() => {
    if (
      initialTab === "trial-approvals" ||
      initialTab === "team" ||
      initialTab === "approval" ||
      initialTab === "audit" ||
      initialTab === "feedback" ||
      initialTab === "saas-customers"
    ) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);

  // Admin User Governance State
  const [managedMembers, setManagedMembers] = useState<TeamMember[]>(team);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [govError, setGovError] = useState<string | null>(null);
  const [govSuccess, setGovSuccess] = useState<string | null>(null);

  // Search, Filters & RBAC Matrix Panel
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole | "suspended">("all");
  const [showMatrix, setShowMatrix] = useState(false);

  // Create Member Form State
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newAuthType, setNewAuthType] = useState<"member" | "google">("google");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("manager");
  const [newPassword, setNewPassword] = useState("");
  const [newAssignedPages, setNewAssignedPages] = useState(3);
  const [newUseCustomSections, setNewUseCustomSections] = useState(false);
  const [newCustomSections, setNewCustomSections] = useState<NavSection[]>(
    getDefaultSectionsForRole("manager"),
  );
  const [creating, setCreating] = useState(false);

  // Inline Permission / Profile Editor State
  const [editTargetId, setEditTargetId] = useState<string | null>(null);
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editAssignedPages, setEditAssignedPages] = useState(1);
  const [editRole, setEditRole] = useState<UserRole>("editor");
  const [editUseCustomSections, setEditUseCustomSections] = useState(false);
  const [editCustomSections, setEditCustomSections] = useState<NavSection[]>([]);

  // Reset / Issue Password State (both inline drawer & dedicated quick-reset panel)
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState("");
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState("");
  const [showResetPwd, setShowResetPwd] = useState(true);
  const [showQuickPwdPanel, setShowQuickPwdPanel] = useState(false);
  const [quickPwdMemberId, setQuickPwdMemberId] = useState<string>("");
  const [issuedCredential, setIssuedCredential] = useState<{
    displayName: string;
    identifier: string;
    password: string;
  } | null>(null);
  const [copiedCredential, setCopiedCredential] = useState(false);

  const isAdmin = currentRole === "admin";
  const pendingPosts = posts.filter((p) => p.status === "pending_approval" || p.status === "draft");

  const refreshMembers = async () => {
    setLoadingMembers(true);
    try {
      const list = await fetchManagedMembers();
      if (list.length > 0) {
        setManagedMembers(list);
        onSyncTeam?.(list);
      }
    } finally {
      setLoadingMembers(false);
    }
  };

  useEffect(() => {
    void refreshMembers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const total = managedMembers.length;
    const admins = managedMembers.filter((m) => m.role === "admin" && m.status !== "suspended").length;
    const active = managedMembers.filter((m) => m.status !== "suspended").length;
    const suspended = managedMembers.filter((m) => m.status === "suspended").length;
    const googleCount = managedMembers.filter((m) => m.authType === "google").length;
    return { total, admins, active, suspended, googleCount };
  }, [managedMembers]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return managedMembers.filter((m) => {
      if (roleFilter === "suspended") {
        if (m.status !== "suspended") return false;
      } else if (roleFilter !== "all" && m.role !== roleFilter) {
        return false;
      }
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        (m.email || "").toLowerCase().includes(q) ||
        (m.username || "").toLowerCase().includes(q)
      );
    });
  }, [managedMembers, roleFilter, searchQuery]);

  const flashSuccess = (msg: string) => {
    setGovError(null);
    setGovSuccess(msg);
    onNotify?.(msg);
    window.setTimeout(() => setGovSuccess(null), 3500);
  };

  const openPermissionEditor = (member: TeamMember) => {
    if (editTargetId === member.id) {
      setEditTargetId(null);
      return;
    }
    setResetTargetId(null);
    setEditTargetId(member.id);
    setEditDisplayName(member.displayName);
    setEditAssignedPages(member.assignedPages || 0);
    setEditRole(member.role);
    const hasCustom = Array.isArray(member.customSections) && member.customSections.length > 0;
    setEditUseCustomSections(hasCustom);
    setEditCustomSections(
      hasCustom ? member.customSections! : getDefaultSectionsForRole(member.role),
    );
  };

  const toggleSectionInList = (list: NavSection[], sec: NavSection): NavSection[] => {
    return list.includes(sec) ? list.filter((x) => x !== sec) : [...list, sec];
  };

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setGovError(null);
    setCreating(true);
    try {
      const res = await adminCreateManagedMember({
        displayName: newDisplayName,
        username: newAuthType === "member" ? newUsername : undefined,
        email: newEmail,
        authType: newAuthType,
        role: newRole,
        password: newAuthType === "member" ? newPassword : undefined,
        assignedPages: newAssignedPages,
        customSections:
          newRole !== "admin" && newUseCustomSections && newCustomSections.length > 0
            ? newCustomSections
            : undefined,
      });
      if (!res.ok) {
        setGovError(res.error);
        return;
      }
      setManagedMembers(res.members);
      onSyncTeam?.(res.members);
      onAuditAction?.(
        "Cấp tài khoản User",
        `${newDisplayName.trim()} (${newEmail.trim()}) · Quyền: ${ROLE_META[newRole].shortVi}`,
      );
      setNewDisplayName("");
      setNewUsername("");
      setNewEmail("");
      setNewPassword("");
      setNewUseCustomSections(false);
      setShowCreateForm(false);
      flashSuccess(
        lang === "vi"
          ? `Đã tạo tài khoản ${newAuthType === "google" ? "Google ID" : "Thành viên"} (${ROLE_META[newRole].shortVi}).`
          : "User account created successfully.",
      );
    } finally {
      setCreating(false);
    }
  };

  const handleRoleChange = async (member: TeamMember, role: UserRole) => {
    if (!isAdmin) return;
    setGovError(null);
    const res = await adminUpdateManagedMember(member.id, {
      role,
      // Reset custom overrides if promoted to admin
      customSections: role === "admin" ? null : undefined,
    });
    if (!res.ok) {
      setGovError(res.error);
      return;
    }
    setManagedMembers(res.members);
    onSyncTeam?.(res.members);
    onChangeMemberRole(member.id, role);
    onAuditAction?.(
      "Thay đổi phân quyền RBAC",
      `${member.displayName} (${member.email || member.username || member.id}): ${ROLE_META[member.role].shortVi} → ${ROLE_META[role].shortVi}`,
    );
    flashSuccess(
      lang === "vi"
        ? `Đã cập nhật vai trò ${member.displayName} thành ${ROLE_META[role].shortVi}.`
        : `Updated ${member.displayName} to ${role}.`,
    );
  };

  const handleSavePermissionEditor = async (member: TeamMember) => {
    if (!isAdmin) return;
    setGovError(null);
    const customPayload =
      editRole === "admin" || !editUseCustomSections
        ? null
        : editCustomSections.length > 0
          ? editCustomSections
          : ["overview" as NavSection];
    const res = await adminUpdateManagedMember(member.id, {
      displayName: editDisplayName.trim() || member.displayName,
      role: editRole,
      assignedPages: editAssignedPages,
      customSections: customPayload,
    });
    if (!res.ok) {
      setGovError(res.error);
      return;
    }
    setManagedMembers(res.members);
    onSyncTeam?.(res.members);
    onChangeMemberRole(member.id, editRole);
    onAuditAction?.(
      "Cập nhật phân quyền chi tiết",
      `${editDisplayName.trim() || member.displayName} · Vai trò: ${ROLE_META[editRole].shortVi}${
        customPayload ? ` · Tùy chỉnh ${customPayload.length}/9 phân hệ` : " · Chuẩn vai trò"
      }`,
    );
    setEditTargetId(null);
    flashSuccess(
      lang === "vi"
        ? `Đã lưu cấu hình quyền cho ${editDisplayName.trim() || member.displayName}.`
        : "Saved user permissions.",
    );
  };

  const handleToggleSuspend = async (member: TeamMember) => {
    if (!isAdmin) return;
    setGovError(null);
    const nextStatus = member.status === "suspended" ? "active" : "suspended";
    const res = await adminUpdateManagedMember(member.id, { status: nextStatus });
    if (!res.ok) {
      setGovError(res.error);
      return;
    }
    setManagedMembers(res.members);
    onSyncTeam?.(res.members);
    onAuditAction?.(
      nextStatus === "suspended" ? "Khóa tài khoản User" : "Mở khóa tài khoản User",
      `${member.displayName} (${member.email || member.username || member.id})`,
    );
    flashSuccess(
      nextStatus === "suspended"
        ? lang === "vi"
          ? `Đã tạm khóa tài khoản ${member.displayName}.`
          : `Suspended ${member.displayName}.`
        : lang === "vi"
          ? `Đã mở khóa tài khoản ${member.displayName}.`
          : `Reactivated ${member.displayName}.`,
    );
  };

  const handleSaveResetPassword = async (member: TeamMember, requireConfirm = false) => {
    if (!isAdmin) return;
    setGovError(null);
    if (!resetPasswordVal || resetPasswordVal.length < 8) {
      setGovError(
        lang === "vi"
          ? "Mật khẩu mới cần tối thiểu 8 ký tự."
          : "New password must be at least 8 characters.",
      );
      return;
    }
    if (requireConfirm && resetPasswordConfirm && resetPasswordConfirm !== resetPasswordVal) {
      setGovError(
        lang === "vi"
          ? "Mật khẩu nhập lại không khớp."
          : "Confirmation password does not match.",
      );
      return;
    }
    const issuedPlain = resetPasswordVal;
    const res = await adminUpdateManagedMember(member.id, { newPassword: issuedPlain });
    if (!res.ok) {
      setGovError(res.error);
      return;
    }
    setManagedMembers(res.members);
    onSyncTeam?.(res.members);
    onAuditAction?.(
      "Cấp lại / Đổi mật khẩu User",
      `${member.displayName} (${member.email || member.username})`,
    );
    setIssuedCredential({
      displayName: member.displayName,
      identifier: member.email || member.username || member.id,
      password: issuedPlain,
    });
    setCopiedCredential(false);
    setResetTargetId(null);
    setShowQuickPwdPanel(false);
    setResetPasswordVal("");
    setResetPasswordConfirm("");
    flashSuccess(
      lang === "vi"
        ? `Đã cấp lại mật khẩu mới cho ${member.displayName}! Bạn có thể sao chép gửi cho user ngay bên dưới.`
        : `Password updated for ${member.displayName}.`,
    );
  };

  const handleCopyIssuedCredential = async () => {
    if (!issuedCredential) return;
    const text = `Thông tin đăng nhập SocialFlow (${issuedCredential.displayName}):\n- Tài khoản / Email: ${issuedCredential.identifier}\n- Mật khẩu mới: ${issuedCredential.password}\n- Đăng nhập tại: ${typeof window !== "undefined" ? window.location.origin : "https://socialflow-v1-1.vercel.app"}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCredential(true);
      window.setTimeout(() => setCopiedCredential(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDeleteMember = async (member: TeamMember) => {
    if (!isAdmin) return;
    setGovError(null);
    const res = await adminDeleteManagedMember(member.id);
    if (!res.ok) {
      setGovError(res.error);
      return;
    }
    setManagedMembers(res.members);
    onSyncTeam?.(res.members);
    onAuditAction?.("Xóa tài khoản User", `${member.displayName} (${member.email || member.username})`);
    flashSuccess(
      lang === "vi"
        ? `Đã xóa tài khoản ${member.displayName}.`
        : `Removed member ${member.displayName}.`,
    );
  };

  const handleFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackText.trim()) return;
    onSubmitFeedback(feedbackText.trim());
    setFeedbackText("");
    setFeedbackSent(true);
    setTimeout(() => setFeedbackSent(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {lang === "vi" ? "Quản lý User & Phân quyền Admin" : "User Management & Admin RBAC"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.subtitle}</p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start overflow-x-auto max-w-full no-scrollbar">
          {[
            {
              id: "trial-approvals",
              label: lang === "vi" ? "Duyệt 7 ngày & Gói" : "Trials & Plans",
            },
            {
              id: "team",
              label:
                lang === "vi"
                  ? `User & Phân quyền (${managedMembers.length})`
                  : `Users & RBAC (${managedMembers.length})`,
            },
            { id: "saas-customers", label: lang === "vi" ? "Khách hàng SaaS" : "SaaS Customers" },
            { id: "approval", label: `${t.approvalTab} (${pendingPosts.length})` },
            { id: "audit", label: t.auditTab },
            { id: "feedback", label: t.feedbackTab },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB: 7-Day Trial Approvals, Paid Packages, Auto-Renewal & Unpaid Cutoff */}
      {activeTab === "trial-approvals" && (
        <TrialAndPackageApprovalPanel
          lang={lang}
          offlineMode={offlineMode}
          isAdmin={isAdmin}
          onAuditAction={onAuditAction}
          onNotify={onNotify}
        />
      )}

      {/* TAB: User Management & Admin RBAC */}
      {activeTab === "team" && (
        <div className="space-y-5">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {lang === "vi" ? "Tổng User hệ thống" : "Total Users"}
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                  {stats.total}
                </span>
                <span className="text-[11px] text-slate-500">
                  {stats.googleCount} Google · {stats.total - stats.googleCount} TV
                </span>
              </div>
            </div>

            <div className="bg-white border border-blue-200 rounded-xl p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 inline-flex items-center gap-1">
                <Crown className="w-3.5 h-3.5" />
                <span>{lang === "vi" ? "Quản trị viên (Admin)" : "Administrators"}</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-blue-700 font-mono tabular-nums">
                  {stats.admins}
                </span>
                <span className="text-[11px] text-blue-600 font-medium">
                  {lang === "vi" ? "Toàn quyền 9/9" : "Full 9/9"}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                {lang === "vi" ? "Đang hoạt động" : "Active Accounts"}
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-emerald-700 font-mono tabular-nums">
                  {stats.active}
                </span>
                <span className="text-[11px] text-emerald-600 font-medium">
                  {lang === "vi" ? "Đã cấp quyền" : "Authorized"}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {lang === "vi" ? "Tài khoản đang khóa" : "Suspended"}
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                  {stats.suspended}
                </span>
                <span className="text-[11px] text-slate-500">
                  {lang === "vi" ? "Bị thu hồi phiên" : "Blocked"}
                </span>
              </div>
            </div>
          </div>

          {/* 5-Role RBAC Matrix Legend */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {ALL_ROLES.map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setRoleFilter((prev) => (prev === role ? "all" : role))}
                className={`text-left bg-white border rounded-xl p-3.5 space-y-1.5 transition-colors ${
                  roleFilter === role
                    ? "border-blue-500 ring-2 ring-blue-100"
                    : currentRole === role
                      ? "border-blue-300"
                      : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${ROLE_META[role].badgeClass}`}
                  >
                    {ROLE_META[role].shortVi}
                  </span>
                  {currentRole === role && (
                    <span className="text-[10px] font-bold text-blue-700">
                      {lang === "vi" ? "Quyền bạn" : "Active"}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {lang === "vi" ? ROLE_META[role].descVi : ROLE_META[role].descEn}
                </p>
              </button>
            ))}
          </div>

          {!isAdmin && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
              <div className="inline-flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  {lang === "vi"
                    ? "Chỉ Quản trị viên (Admin) mới có quyền thêm User, cấp/thu hồi quyền Admin, khóa hoặc tùy chỉnh phân hệ."
                    : "Only Administrators can create users, assign Admin roles, suspend accounts, or edit permissions."}
                </span>
              </div>
              {onOpenAccountModal && (
                <button
                  type="button"
                  onClick={onOpenAccountModal}
                  className="min-h-[36px] px-3 py-1.5 font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-lg shrink-0"
                >
                  {lang === "vi" ? "Đổi sang tài khoản Admin" : "Switch to Admin"}
                </button>
              )}
            </div>
          )}

          {govError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {govError}
            </div>
          )}
          {govSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 inline-flex items-center gap-2 w-full">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{govSuccess}</span>
            </div>
          )}

          {/* Issued Credential Handover Card */}
          {isAdmin && issuedCredential && (
            <div className="p-4 rounded-xl bg-slate-900 text-white space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm inline-flex items-center gap-1.5 text-emerald-400">
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {lang === "vi"
                      ? `Đã cấp mật khẩu mới cho ${issuedCredential.displayName}`
                      : `Issued new password for ${issuedCredential.displayName}`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyIssuedCredential()}
                    className="min-h-[32px] px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>
                      {copiedCredential
                        ? lang === "vi"
                          ? "Đã sao chép gửi Zalo/Email!"
                          : "Copied!"
                        : lang === "vi"
                          ? "Sao chép thông tin đăng nhập"
                          : "Copy Credentials"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIssuedCredential(null)}
                    className="px-2 py-1 text-slate-400 hover:text-white"
                  >
                    {lang === "vi" ? "Đóng" : "Dismiss"}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono text-xs">
                <div className="px-3 py-2 rounded-lg bg-white/10">
                  <span className="text-slate-400">Tài khoản: </span>
                  <span className="font-bold text-white">{issuedCredential.identifier}</span>
                </div>
                <div className="px-3 py-2 rounded-lg bg-white/10">
                  <span className="text-slate-400">Mật khẩu mới: </span>
                  <span className="font-bold text-amber-300">{issuedCredential.password}</span>
                </div>
              </div>
            </div>
          )}

          {/* Dedicated Quick Password Reset / Issuance Panel */}
          {isAdmin && showQuickPwdPanel && (
            <div className="bg-white border-2 border-blue-200 rounded-xl p-5 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    {lang === "vi"
                      ? "Cấp lại / Đổi Mật Khẩu cho User (Hỗ trợ cả Google ID & Thành viên)"
                      : "Reset / Issue User Password (All Account Types)"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQuickPwdPanel(false)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  {lang === "vi" ? "Đóng" : "Close"}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {lang === "vi" ? "Chọn tài khoản User" : "Select User Account"}
                  </label>
                  <select
                    value={quickPwdMemberId}
                    onChange={(e) => setQuickPwdMemberId(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">
                      {lang === "vi" ? "-- Chọn user cần cấp/đổi mật khẩu --" : "-- Select a user --"}
                    </option>
                    {managedMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.displayName} ({m.email || m.username}) · {ROLE_META[m.role].shortVi}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {lang === "vi" ? "Mật khẩu mới (≥ 8 ký tự)" : "New Password (≥ 8 chars)"}
                  </label>
                  <div className="relative">
                    <input
                      type={showResetPwd ? "text" : "password"}
                      minLength={8}
                      value={resetPasswordVal}
                      onChange={(e) => setResetPasswordVal(e.target.value)}
                      placeholder={lang === "vi" ? "Nhập hoặc bấm Tạo MK mạnh" : "Enter or generate"}
                      className="w-full min-h-[40px] pl-3 pr-9 py-2 border border-slate-200 rounded-lg font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPwd((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showResetPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {lang === "vi" ? "Xác nhận mật khẩu mới" : "Confirm New Password"}
                  </label>
                  <input
                    type={showResetPwd ? "text" : "password"}
                    value={resetPasswordConfirm}
                    onChange={(e) => setResetPasswordConfirm(e.target.value)}
                    placeholder={lang === "vi" ? "Nhập lại mật khẩu mới..." : "Confirm password..."}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const pwd = generateStrongPassword(12);
                    setResetPasswordVal(pwd);
                    setResetPasswordConfirm(pwd);
                    setShowResetPwd(true);
                  }}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>{lang === "vi" ? "Tạo mật khẩu mạnh tự động" : "Auto-Generate Strong Password"}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQuickPwdPanel(false)}
                    className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    {lang === "vi" ? "Hủy" : "Cancel"}
                  </button>
                  <button
                    type="button"
                    disabled={!quickPwdMemberId || resetPasswordVal.length < 8}
                    onClick={() => {
                      const target = managedMembers.find((m) => m.id === quickPwdMemberId);
                      if (target) void handleSaveResetPassword(target, true);
                    }}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{lang === "vi" ? "Cấp lại / Lưu mật khẩu ngay" : "Save New Password"}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Collapsible RBAC Permission Matrix Table */}
          {showMatrix && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
                <div className="inline-flex items-center gap-2">
                  <Shield className="w-4 h-4 text-blue-600" />
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                    {lang === "vi"
                      ? "Ma trận Phân quyền Chuẩn (5 Vai trò × 9 Phân hệ & Chức năng)"
                      : "Standard RBAC Permission Matrix (5 Roles × 9 Modules)"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMatrix(false)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  {lang === "vi" ? "Thu gọn" : "Collapse"}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">
                        {lang === "vi" ? "Phân hệ / Quyền thao tác" : "Module / Capability"}
                      </th>
                      {ALL_ROLES.map((r) => (
                        <th key={r} className="py-2.5 px-3 text-center font-semibold">
                          {ROLE_META[r].shortVi}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ALL_NAV_SECTIONS.map((sec) => (
                      <tr key={sec.id} className="hover:bg-slate-50/60">
                        <td className="py-2 px-4 font-medium text-slate-800">
                          {lang === "vi" ? sec.labelVi : sec.labelEn}
                          <span className="ml-2 text-[10px] text-slate-400">{sec.groupVi}</span>
                        </td>
                        {ALL_ROLES.map((r) => {
                          const allowed = canAccessSection(r, sec.id);
                          return (
                            <td key={r} className="py-2 px-3 text-center">
                              {allowed ? (
                                <Check className="w-4 h-4 text-emerald-600 mx-auto" />
                              ) : (
                                <Minus className="w-3.5 h-3.5 text-slate-300 mx-auto" />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                    {[
                      {
                        label: lang === "vi" ? "Xem Tài chính, Doanh thu & Công nợ" : "View Financials & ROI",
                        check: (r: UserRole) => canViewFinancials(r),
                      },
                      {
                        label: lang === "vi" ? "Phê duyệt bài đăng & Chiến dịch" : "Approve Posts & Campaigns",
                        check: (r: UserRole) => canApproveContent(r),
                      },
                      {
                        label: lang === "vi" ? "Thêm / Xóa User & Phân quyền Admin" : "Manage Users & Admin Roles",
                        check: (r: UserRole) => canManageMembers(r),
                      },
                      {
                        label: lang === "vi" ? "Màn hình Xưởng Rang & Đóng gói Mobile" : "Roastery Mobile Mode",
                        check: (r: UserRole) => canOpenRoasterMode(r),
                      },
                    ].map((cap) => (
                      <tr key={cap.label} className="bg-blue-50/25 hover:bg-blue-50/50">
                        <td className="py-2 px-4 font-semibold text-slate-900">{cap.label}</td>
                        {ALL_ROLES.map((r) => (
                          <td key={r} className="py-2 px-3 text-center">
                            {cap.check(r) ? (
                              <Check className="w-4 h-4 text-blue-600 mx-auto" />
                            ) : (
                              <Minus className="w-3.5 h-3.5 text-slate-300 mx-auto" />
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Admin Create User Form */}
          {isAdmin && showCreateForm && (
            <form
              onSubmit={handleCreateMember}
              className="bg-white border border-blue-200 rounded-xl p-5 space-y-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-blue-600" />
                  <span>
                    {lang === "vi"
                      ? "Cấp Tài Khoản User Mới (Google ID hoặc Thành viên)"
                      : "Provision New User Account (Google ID or Member)"}
                  </span>
                </h3>
                <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setNewAuthType("google")}
                    className={`px-3 py-1 rounded-md font-semibold ${
                      newAuthType === "google" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                    }`}
                  >
                    {lang === "vi" ? "Cấp quyền Google ID" : "Pre-authorize Google ID"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewAuthType("member")}
                    className={`px-3 py-1 rounded-md font-semibold ${
                      newAuthType === "member" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                    }`}
                  >
                    {lang === "vi" ? "Tài khoản Mật khẩu" : "Password Member"}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    {lang === "vi" ? "Họ & Tên nhân sự" : "Display Name"}
                  </label>
                  <input
                    type="text"
                    required
                    value={newDisplayName}
                    onChange={(e) => setNewDisplayName(e.target.value)}
                    placeholder="VD: Nguyễn Minh Anh (Quản lý)"
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    {newAuthType === "google"
                      ? lang === "vi"
                        ? "Email Gmail cần cấp quyền"
                        : "Google ID Email"
                      : "Email"}
                  </label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder={
                      newAuthType === "google"
                        ? "nhanvien@gmail.com"
                        : "sale@congty.vn"
                    }
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    {lang === "vi" ? "Vai trò phân quyền (RBAC)" : "Assigned RBAC Role"}
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => {
                      const nextRole = e.target.value as UserRole;
                      setNewRole(nextRole);
                      setNewCustomSections(getDefaultSectionsForRole(nextRole));
                    }}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {lang === "vi" ? ROLE_META[r].labelVi : ROLE_META[r].labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                {newAuthType === "member" && (
                  <>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        {lang === "vi" ? "Tên đăng nhập" : "Username"}
                      </label>
                      <input
                        type="text"
                        required
                        value={newUsername}
                        onChange={(e) => setNewUsername(e.target.value)}
                        placeholder="minhanh.ops"
                        className="w-full min-h-[40px] px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        {lang === "vi" ? "Mật khẩu ban đầu (≥ 8 ký tự)" : "Initial Password (≥ 8 chars)"}
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full min-h-[40px] px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    {lang === "vi" ? "Số Fanpage phụ trách" : "Assigned Pages"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={newAssignedPages}
                    onChange={(e) => setNewAssignedPages(Number(e.target.value) || 0)}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              {newRole !== "admin" && (
                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUseCustomSections}
                      onChange={(e) => setNewUseCustomSections(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>
                      {lang === "vi"
                        ? "Tùy chỉnh phân hệ truy cập riêng cho User này (ghi đè chuẩn vai trò)"
                        : "Customize allowed modules for this user"}
                    </span>
                  </label>
                  {newUseCustomSections && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {ALL_NAV_SECTIONS.map((sec) => {
                        const checked = newCustomSections.includes(sec.id);
                        return (
                          <label
                            key={sec.id}
                            className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer ${
                              checked
                                ? "bg-blue-50 border-blue-200 text-blue-900 font-medium"
                                : "bg-slate-50 border-slate-200 text-slate-600"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setNewCustomSections((prev) => toggleSectionInList(prev, sec.id))
                              }
                              className="rounded border-slate-300 text-blue-600"
                            />
                            <span className="truncate">{lang === "vi" ? sec.labelVi : sec.labelEn}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  {lang === "vi" ? "Hủy" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {creating
                      ? lang === "vi"
                        ? "Đang lưu..."
                        : "Saving..."
                      : lang === "vi"
                        ? "Tạo tài khoản & Cấp quyền"
                        : "Create & Assign Role"}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* Members Directory Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    {lang === "vi"
                      ? "Danh sách User (Google ID & Thành viên)"
                      : "Users Directory (Google ID & Members)"}
                  </h2>
                  {activeAccount && (
                    <span className="text-[11px] text-slate-500 hidden sm:inline">
                      · {lang === "vi" ? "Đang đăng nhập:" : "Signed in:"} {activeAccount.email}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowMatrix((v) => !v)}
                    className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-lg ${
                      showMatrix
                        ? "bg-blue-50 text-blue-700 border-blue-200"
                        : "text-slate-700 hover:bg-slate-100 border-slate-200"
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>{lang === "vi" ? "Ma trận phân quyền" : "RBAC Matrix"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void refreshMembers()}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 border border-slate-200 rounded-lg"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingMembers ? "animate-spin" : ""}`} />
                    <span className="hidden sm:inline">{lang === "vi" ? "Làm mới" : "Refresh"}</span>
                  </button>
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowCreateForm(false);
                          setShowQuickPwdPanel((v) => !v);
                          if (!quickPwdMemberId && managedMembers.length > 0) {
                            setQuickPwdMemberId(managedMembers[0].id);
                          }
                        }}
                        className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg ${
                          showQuickPwdPanel
                            ? "bg-amber-50 text-amber-800 border-amber-300"
                            : "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200"
                        }`}
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>{lang === "vi" ? "Cấp / Đổi MK" : "Reset Password"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowQuickPwdPanel(false);
                          setShowCreateForm((v) => !v);
                        }}
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{lang === "vi" ? "Thêm User" : "Add User"}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Search & Role Filter Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      lang === "vi"
                        ? "Tìm theo tên, email hoặc @username..."
                        : "Search by name, email or @username..."
                    }
                    className="w-full min-h-[36px] pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar text-[11px]">
                  {(
                    [
                      { id: "all", label: lang === "vi" ? "Tất cả" : "All" },
                      { id: "admin", label: "Admin" },
                      { id: "manager", label: lang === "vi" ? "Quản lý" : "Manager" },
                      { id: "editor", label: lang === "vi" ? "Nội dung" : "Editor" },
                      { id: "roaster", label: lang === "vi" ? "Xưởng rang" : "Roaster" },
                      { id: "viewer", label: lang === "vi" ? "Chỉ xem" : "Viewer" },
                      { id: "suspended", label: lang === "vi" ? "Đang khóa" : "Locked" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setRoleFilter(f.id)}
                      className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap ${
                        roleFilter === f.id
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-5 font-medium">{lang === "vi" ? "Tài khoản" : "Account"}</th>
                    <th className="py-3 px-3 font-medium">{lang === "vi" ? "Loại" : "Type"}</th>
                    <th className="py-3 px-3 font-medium">{lang === "vi" ? "Trạng thái" : "Status"}</th>
                    <th className="py-3 px-3 font-medium">{lang === "vi" ? "Phân quyền RBAC" : "RBAC Role"}</th>
                    {isAdmin && (
                      <th className="py-3 px-5 font-medium text-right">
                        {lang === "vi" ? "Quản trị" : "Governance"}
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredMembers.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 5 : 4} className="py-8 text-center text-xs text-slate-500">
                        {lang === "vi"
                          ? "Không tìm thấy tài khoản nào khớp bộ lọc."
                          : "No accounts match the current filter."}
                      </td>
                    </tr>
                  ) : (
                    filteredMembers.map((member) => {
                      const isSuspended = member.status === "suspended";
                      const isCurrentUser =
                        activeAccount &&
                        ((member.email &&
                          activeAccount.email &&
                          member.email.toLowerCase() === activeAccount.email.toLowerCase()) ||
                          member.id === activeAccount.id);
                      const hasCustomPerms =
                        member.role !== "admin" &&
                        Array.isArray(member.customSections) &&
                        member.customSections.length > 0;
                      const accessibleCount =
                        member.role === "admin"
                          ? ALL_NAV_SECTIONS.length
                          : hasCustomPerms
                            ? member.customSections!.length
                            : getDefaultSectionsForRole(member.role).length;

                      return (
                        <React.Fragment key={member.id}>
                          <tr
                            className={`hover:bg-slate-50 ${
                              isSuspended ? "opacity-65 bg-slate-50/50" : ""
                            }`}
                          >
                            <td className="py-3.5 px-5">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                                    member.role === "admin"
                                      ? "bg-blue-600 text-white"
                                      : "bg-slate-100 text-slate-700"
                                  }`}
                                >
                                  {(member.displayName || "U").slice(0, 1).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 text-xs sm:text-sm flex items-center gap-1.5 flex-wrap">
                                    <span>{member.displayName}</span>
                                    {isCurrentUser && (
                                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                                        {lang === "vi" ? "Bạn" : "You"}
                                      </span>
                                    )}
                                    {hasCustomPerms && (
                                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200">
                                        {lang === "vi"
                                          ? `Tùy chỉnh ${accessibleCount}/9`
                                          : `Custom ${accessibleCount}/9`}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2">
                                    {member.email && <span>{member.email}</span>}
                                    {member.username && <span className="font-mono">@{member.username}</span>}
                                    <span>· {member.lastActive}</span>
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-3 text-xs">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium border ${
                                  member.authType === "google"
                                    ? "bg-blue-50 text-blue-700 border-blue-200"
                                    : "bg-slate-100 text-slate-700 border-slate-200"
                                }`}
                              >
                                {member.authType === "google"
                                  ? "Google ID"
                                  : lang === "vi"
                                    ? "Thành viên"
                                    : "Member"}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-xs">
                              {isSuspended ? (
                                <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                                  <Ban className="w-3.5 h-3.5" />
                                  <span>{lang === "vi" ? "Đang khóa" : "Suspended"}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>{lang === "vi" ? "Hoạt động" : "Active"}</span>
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="flex items-center gap-1.5">
                                <select
                                  value={member.role}
                                  disabled={!isAdmin}
                                  onChange={(e) =>
                                    void handleRoleChange(member, e.target.value as UserRole)
                                  }
                                  className="min-h-[34px] px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-800 disabled:opacity-50"
                                >
                                  {ALL_ROLES.map((r) => (
                                    <option key={r} value={r}>
                                      {ROLE_META[r].shortVi} ({r})
                                    </option>
                                  ))}
                                </select>
                                <span className="text-[11px] font-mono text-slate-400 hidden xl:inline">
                                  {accessibleCount}/9
                                </span>
                              </div>
                            </td>
                            {isAdmin && (
                              <td className="py-3.5 px-5 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openPermissionEditor(member)}
                                    title={
                                      lang === "vi"
                                        ? "Tùy chỉnh phân hệ & Thông tin"
                                        : "Customize permissions"
                                    }
                                    className={`min-h-[32px] px-2 py-1 text-[11px] font-medium rounded-md inline-flex items-center gap-1 ${
                                      editTargetId === member.id
                                        ? "bg-blue-600 text-white"
                                        : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                                    }`}
                                  >
                                    <SlidersHorizontal className="w-3 h-3" />
                                    <span className="hidden md:inline">
                                      {lang === "vi" ? "Phân quyền" : "Perms"}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditTargetId(null);
                                      setResetTargetId(resetTargetId === member.id ? null : member.id);
                                      setResetPasswordVal("");
                                      setResetPasswordConfirm("");
                                      setShowResetPwd(true);
                                    }}
                                    title={
                                      lang === "vi"
                                        ? "Cấp lại / Đổi mật khẩu đăng nhập"
                                        : "Reset or issue password"
                                    }
                                    className={`min-h-[32px] px-2 py-1 text-[11px] font-medium rounded-md inline-flex items-center gap-1 ${
                                      resetTargetId === member.id
                                        ? "bg-amber-600 text-white"
                                        : "text-slate-700 bg-slate-100 hover:bg-slate-200"
                                    }`}
                                  >
                                    <KeyRound className="w-3 h-3" />
                                    <span className="hidden md:inline">
                                      {lang === "vi" ? "Cấp/Đổi MK" : "Pwd"}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleToggleSuspend(member)}
                                    title={
                                      isSuspended
                                        ? lang === "vi"
                                          ? "Mở khóa tài khoản"
                                          : "Reactivate"
                                        : lang === "vi"
                                          ? "Tạm khóa tài khoản"
                                          : "Suspend"
                                    }
                                    className={`min-h-[32px] px-2 py-1 text-[11px] font-medium rounded-md inline-flex items-center gap-1 ${
                                      isSuspended
                                        ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                        : "bg-amber-50 text-amber-800 hover:bg-amber-100"
                                    }`}
                                  >
                                    {isSuspended ? (
                                      <UserCheck className="w-3 h-3" />
                                    ) : (
                                      <Ban className="w-3 h-3" />
                                    )}
                                    <span className="hidden md:inline">
                                      {isSuspended
                                        ? lang === "vi"
                                          ? "Mở"
                                          : "Enable"
                                        : lang === "vi"
                                          ? "Khóa"
                                          : "Lock"}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteMember(member)}
                                    title={lang === "vi" ? "Xóa thành viên" : "Delete member"}
                                    className="min-h-[32px] p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>

                          {/* Inline Granular Permission & Profile Editor Drawer */}
                          {isAdmin && editTargetId === member.id && (
                            <tr className="bg-blue-50/40">
                              <td colSpan={5} className="px-5 py-4">
                                <div className="space-y-4 text-xs">
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                      <label className="block font-semibold text-slate-700 mb-1">
                                        {lang === "vi" ? "Tên hiển thị" : "Display Name"}
                                      </label>
                                      <input
                                        type="text"
                                        value={editDisplayName}
                                        onChange={(e) => setEditDisplayName(e.target.value)}
                                        className="w-full min-h-[36px] px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                                      />
                                    </div>
                                    <div>
                                      <label className="block font-semibold text-slate-700 mb-1">
                                        {lang === "vi" ? "Vai trò chính (RBAC)" : "Primary Role"}
                                      </label>
                                      <select
                                        value={editRole}
                                        onChange={(e) => {
                                          const r = e.target.value as UserRole;
                                          setEditRole(r);
                                          if (!editUseCustomSections) {
                                            setEditCustomSections(getDefaultSectionsForRole(r));
                                          }
                                        }}
                                        className="w-full min-h-[36px] px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                                      >
                                        {ALL_ROLES.map((r) => (
                                          <option key={r} value={r}>
                                            {lang === "vi" ? ROLE_META[r].labelVi : ROLE_META[r].labelEn}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                    <div>
                                      <label className="block font-semibold text-slate-700 mb-1">
                                        {lang === "vi" ? "Số Fanpage phụ trách" : "Assigned Pages"}
                                      </label>
                                      <input
                                        type="number"
                                        min={0}
                                        max={20}
                                        value={editAssignedPages}
                                        onChange={(e) =>
                                          setEditAssignedPages(Number(e.target.value) || 0)
                                        }
                                        className="w-full min-h-[36px] px-3 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                                      />
                                    </div>
                                  </div>

                                  {editRole === "admin" ? (
                                    <div className="p-3 rounded-lg bg-blue-100/70 text-blue-900 font-medium flex items-center gap-2">
                                      <Crown className="w-4 h-4 shrink-0" />
                                      <span>
                                        {lang === "vi"
                                          ? "Vai trò Quản trị viên (Admin) tự động có toàn quyền 9/9 phân hệ, quản trị User, khách SaaS và bảo mật hệ thống."
                                          : "Administrator automatically has full access to all 9 modules, user management, and security settings."}
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="space-y-2.5">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <label className="inline-flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                                          <input
                                            type="checkbox"
                                            checked={editUseCustomSections}
                                            onChange={(e) => {
                                              const next = e.target.checked;
                                              setEditUseCustomSections(next);
                                              if (next && editCustomSections.length === 0) {
                                                setEditCustomSections(
                                                  getDefaultSectionsForRole(editRole),
                                                );
                                              }
                                            }}
                                            className="rounded border-slate-300 text-blue-600"
                                          />
                                          <span>
                                            {lang === "vi"
                                              ? "Bật phân quyền phân hệ tùy chỉnh (chọn từng mục được phép xem)"
                                              : "Enable custom per-module access overrides"}
                                          </span>
                                        </label>
                                        {editUseCustomSections && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setEditCustomSections(
                                                getDefaultSectionsForRole(editRole),
                                              )
                                            }
                                            className="text-[11px] font-medium text-blue-700 hover:underline"
                                          >
                                            {lang === "vi"
                                              ? "Đặt lại theo chuẩn vai trò"
                                              : "Reset to role defaults"}
                                          </button>
                                        )}
                                      </div>

                                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                        {ALL_NAV_SECTIONS.map((sec) => {
                                          const checked = editUseCustomSections
                                            ? editCustomSections.includes(sec.id)
                                            : getDefaultSectionsForRole(editRole).includes(sec.id);
                                          return (
                                            <label
                                              key={sec.id}
                                              className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border ${
                                                checked
                                                  ? "bg-white border-blue-300 text-slate-900 font-medium"
                                                  : "bg-slate-100/70 border-slate-200 text-slate-500"
                                              } ${editUseCustomSections ? "cursor-pointer" : "opacity-75"}`}
                                            >
                                              <input
                                                type="checkbox"
                                                disabled={!editUseCustomSections}
                                                checked={checked}
                                                onChange={() =>
                                                  setEditCustomSections((prev) =>
                                                    toggleSectionInList(prev, sec.id),
                                                  )
                                                }
                                                className="rounded border-slate-300 text-blue-600"
                                              />
                                              <span className="truncate">
                                                {lang === "vi" ? sec.labelVi : sec.labelEn}
                                              </span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}

                                  <div className="flex items-center justify-end gap-2 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => setEditTargetId(null)}
                                      className="min-h-[34px] px-3 py-1 text-slate-600 hover:bg-slate-200 rounded-lg font-medium"
                                    >
                                      {lang === "vi" ? "Đóng" : "Close"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleSavePermissionEditor(member)}
                                      className="min-h-[34px] px-4 py-1 font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                                    >
                                      {lang === "vi" ? "Lưu phân quyền" : "Save Permissions"}
                                    </button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}

                          {/* Inline Reset / Issue Password Drawer */}
                          {isAdmin && resetTargetId === member.id && (
                            <tr className="bg-amber-50/50">
                              <td colSpan={5} className="px-5 py-3.5">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
                                    <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                                    <span>
                                      {lang === "vi"
                                        ? `Cấp / Đổi mật khẩu cho ${member.displayName}:`
                                        : `Issue / Reset password for ${member.displayName}:`}
                                    </span>
                                  </span>
                                  <div className="relative">
                                    <input
                                      type={showResetPwd ? "text" : "password"}
                                      minLength={8}
                                      value={resetPasswordVal}
                                      onChange={(e) => setResetPasswordVal(e.target.value)}
                                      placeholder={
                                        lang === "vi" ? "Tối thiểu 8 ký tự..." : "Min 8 chars..."
                                      }
                                      className="min-h-[34px] pl-3 pr-8 py-1 border border-slate-300 rounded-lg bg-white font-mono"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setShowResetPwd((v) => !v)}
                                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                                    >
                                      {showResetPwd ? (
                                        <EyeOff className="w-3.5 h-3.5" />
                                      ) : (
                                        <Eye className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setResetPasswordVal(generateStrongPassword(12));
                                      setShowResetPwd(true);
                                    }}
                                    className="min-h-[34px] px-2.5 py-1 font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg inline-flex items-center gap-1"
                                  >
                                    <Wand2 className="w-3.5 h-3.5" />
                                    <span>{lang === "vi" ? "Tạo MK mạnh" : "Generate"}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleSaveResetPassword(member, false)}
                                    className="min-h-[34px] px-3.5 py-1 font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                                  >
                                    {lang === "vi" ? "Lưu mật khẩu mới" : "Save Password"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setResetTargetId(null)}
                                    className="min-h-[34px] px-2.5 py-1 text-slate-600 hover:bg-slate-200 rounded-lg"
                                  >
                                    {lang === "vi" ? "Hủy" : "Cancel"}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SaaS Customers, Licenses & Partners */}
      {activeTab === "saas-customers" && (
        <div className="space-y-6">
          <AdminCreditsPanel lang={lang} defaultAccountEmail={ownerNamespace} />
          <SaaSCustomerManagerPanel
            key={ownerNamespace}
            lang={lang}
            ownerNamespace={ownerNamespace}
            isDemoMode={isDemoMode}
            onNotify={onNotify}
          />
        </div>
      )}

      {/* TAB: Content Approval */}
      {activeTab === "approval" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">{t.approvalTab}</h2>
          </div>
          {pendingPosts.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {pendingPosts.map((post) => (
                <div
                  key={post.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-slate-900">{post.title}</div>
                    <div className="text-xs text-slate-500">
                      {post.targetPage} · {post.scheduledAt}
                    </div>
                    <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
                      {post.content}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={currentRole !== "admin" && currentRole !== "manager"}
                    onClick={() => onApprovePost(post.id)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{lang === "vi" ? "Phê duyệt & Lên lịch" : "Approve & Schedule"}</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">
              {lang === "vi"
                ? "Tất cả nội dung đã được kiểm duyệt và sẵn sàng đăng tự động."
                : "All content items have been reviewed and approved."}
            </div>
          )}
        </div>
      )}

      {/* TAB: Audit Log */}
      {activeTab === "audit" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
            <Shield className="w-4 h-4 text-slate-700" />
            <h2 className="text-sm font-semibold text-slate-900">{t.auditTab}</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {log.action} · <span className="font-normal text-slate-500">{log.actorName}</span>
                  </div>
                  <div className="text-slate-600 mt-0.5">{log.details}</div>
                </div>
                <span className="font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                  {log.timestamp}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: Feedback */}
      {activeTab === "feedback" && (
        <form
          onSubmit={handleFeedback}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 max-w-2xl"
        >
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              {lang === "vi"
                ? "Gửi phản hồi cải tiến thuật toán & trải nghiệm người dùng"
                : "Submit Product & Algorithm Improvement Feedback"}
            </h2>
          </div>
          <textarea
            rows={4}
            required
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            placeholder={
              lang === "vi"
                ? "Mô tả điểm cần tối ưu trong lịch đăng, chất lượng nội dung AI hoặc quy tắc chống khóa tài khoản..."
                : "Share feedback to refine scheduling rules, AI tone, or anti-ban thresholds..."
            }
            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <div className="flex items-center justify-between gap-3">
            {feedbackSent ? (
              <span className="text-xs font-medium text-emerald-700">
                {lang === "vi"
                  ? "Đã ghi nhận phản hồi vào nhật ký cải tiến hệ thống."
                  : "Feedback logged into the system improvement audit trail."}
              </span>
            ) : (
              <span className="text-xs text-slate-500">
                {lang === "vi"
                  ? "Phản hồi được lưu trực tiếp vào Admin CMS & đồng bộ đám mây."
                  : "Stored in Admin CMS & synced to cloud audit logs."}
              </span>
            )}
            <button
              type="submit"
              className="min-h-[38px] px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
            >
              {lang === "vi" ? "Gửi phản hồi" : "Submit Feedback"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
