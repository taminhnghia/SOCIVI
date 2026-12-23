import type { Request, Response, NextFunction } from "express";
import { resolveSessionMember, type MemberRole, type PublicMemberProfile } from "../memberAuth";

/**
 * SOCIVI V2.2 — 12 Governed RBAC Roles + legacy compatibility aliases.
 */
export type SociviRbacRole =
  | "super_admin"
  | "organization_owner"
  | "workspace_admin"
  | "brand_manager"
  | "content_creator"
  | "designer"
  | "reviewer"
  | "publisher"
  | "analyst"
  | "sales_agent"
  | "viewer"
  | "client";

export type CanonicalRole =
  | SociviRbacRole
  | "workspace_owner"
  | "manager"
  | "editor"
  | "staff";

export const SOCIVI_RBAC_ROLES: readonly SociviRbacRole[] = [
  "super_admin",
  "organization_owner",
  "workspace_admin",
  "brand_manager",
  "content_creator",
  "designer",
  "reviewer",
  "publisher",
  "analyst",
  "sales_agent",
  "viewer",
  "client",
] as const;

export type SociviPermission =
  | "workspace:manage"
  | "members:manage"
  | "brand:edit"
  | "content:create"
  | "content:edit"
  | "content:approve"
  | "media:upload"
  | "media:edit"
  | "publish:schedule"
  | "publish:live"
  | "workflow:manage"
  | "workflow:execute"
  | "inbox:reply"
  | "analytics:read"
  | "integrations:manage"
  | "audit:read"
  | "billing:view";

const ALL_PERMISSIONS: readonly SociviPermission[] = [
  "workspace:manage",
  "members:manage",
  "brand:edit",
  "content:create",
  "content:edit",
  "content:approve",
  "media:upload",
  "media:edit",
  "publish:schedule",
  "publish:live",
  "workflow:manage",
  "workflow:execute",
  "inbox:reply",
  "analytics:read",
  "integrations:manage",
  "audit:read",
  "billing:view",
];

export const ROLE_PERMISSIONS: Record<CanonicalRole, ReadonlySet<SociviPermission>> = {
  super_admin: new Set(ALL_PERMISSIONS),
  organization_owner: new Set(ALL_PERMISSIONS),
  workspace_owner: new Set(ALL_PERMISSIONS),
  workspace_admin: new Set(ALL_PERMISSIONS.filter((p) => p !== "billing:view")),
  manager: new Set([
    "brand:edit",
    "content:create",
    "content:edit",
    "content:approve",
    "media:upload",
    "media:edit",
    "publish:schedule",
    "publish:live",
    "workflow:manage",
    "workflow:execute",
    "inbox:reply",
    "analytics:read",
    "audit:read",
  ]),
  brand_manager: new Set([
    "brand:edit",
    "content:create",
    "content:edit",
    "content:approve",
    "media:upload",
    "media:edit",
    "publish:schedule",
    "analytics:read",
    "audit:read",
  ]),
  content_creator: new Set(["content:create", "content:edit", "media:upload", "analytics:read"]),
  editor: new Set(["content:create", "content:edit", "media:upload", "publish:schedule", "analytics:read"]),
  designer: new Set(["media:upload", "media:edit", "content:edit"]),
  reviewer: new Set(["content:approve", "analytics:read", "audit:read"]),
  publisher: new Set(["publish:schedule", "publish:live", "analytics:read"]),
  analyst: new Set(["analytics:read", "audit:read"]),
  sales_agent: new Set(["inbox:reply", "analytics:read"]),
  staff: new Set(["content:create", "media:upload", "inbox:reply"]),
  viewer: new Set(["analytics:read"]),
  client: new Set(["content:approve", "analytics:read"]),
};

export function hasPermission(role: CanonicalRole, permission: SociviPermission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export interface AuthenticatedContext {
  member: PublicMemberProfile;
  canonicalRole: CanonicalRole;
  workspaceId: string;
  organizationId: string;
  authorizedWorkspaceIds: string[];
}

const ROLE_TO_CANONICAL: Record<MemberRole, CanonicalRole> = {
  admin: "workspace_owner",
  manager: "manager",
  editor: "editor",
  roaster: "staff",
  viewer: "viewer",
};

const SUPER_ADMIN_EMAILS = new Set([
  "taminhnghia.vn@gmail.com",
  "taminhnghia.com@gmail.com",
]);

export function mapToCanonicalRole(member: PublicMemberProfile): CanonicalRole {
  if (member.role === "admin" && SUPER_ADMIN_EMAILS.has(member.email.toLowerCase())) {
    return "super_admin";
  }
  return ROLE_TO_CANONICAL[member.role] || "viewer";
}

/**
 * Resolves authenticated identity strictly from verified Authorization Bearer token.
 * NEVER trusts client-supplied `userId`, `x-user-id`, `x-role`, or body role claims.
 */
export function getAuthContext(req: Request): AuthenticatedContext | null {
  const member = resolveSessionMember(req.header("authorization"));
  if (!member) return null;
  const canonicalRole = mapToCanonicalRole(member);
  const requestedWorkspace = String(req.header("x-workspace-id") || "").trim();
  const safeWorkspaceId = /^[a-zA-Z0-9_-]{1,64}$/.test(requestedWorkspace)
    ? requestedWorkspace
    : member.id;
  const authorizedWorkspaceIds = [member.id, "default", "roar-coffee-pilot", "nexo-pilot"];
  return {
    member,
    canonicalRole,
    workspaceId: canonicalRole === "super_admin" && requestedWorkspace ? safeWorkspaceId : member.id,
    organizationId: `org_${member.id}`,
    authorizedWorkspaceIds: canonicalRole === "super_admin" ? ["*"] : authorizedWorkspaceIds,
  };
}

export function requireAuthenticated(req: Request, res: Response, next: NextFunction): void {
  const ctx = getAuthContext(req);
  if (!ctx) {
    res.status(401).json({ error: "Phiên đăng nhập chưa hợp lệ hoặc đã hết hạn." });
    return;
  }
  (req as Request & { authContext?: AuthenticatedContext }).authContext = ctx;
  next();
}

export function requireRole(allowed: readonly CanonicalRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ctx = getAuthContext(req);
    if (!ctx) {
      res.status(401).json({ error: "Cần đăng nhập để thực hiện thao tác này." });
      return;
    }
    if (!allowed.includes(ctx.canonicalRole)) {
      res.status(403).json({ error: "Tài khoản không có quyền thực hiện thao tác này." });
      return;
    }
    (req as Request & { authContext?: AuthenticatedContext }).authContext = ctx;
    next();
  };
}

export function requirePermission(permission: SociviPermission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ctx = getAuthContext(req);
    if (!ctx) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (!hasPermission(ctx.canonicalRole, permission)) {
      res.status(403).json({ error: `Missing required permission: ${permission}.` });
      return;
    }
    (req as Request & { authContext?: AuthenticatedContext }).authContext = ctx;
    next();
  };
}

export function canAccessWorkspace(
  ctx: AuthenticatedContext,
  targetWorkspaceId: string,
): boolean {
  if (ctx.canonicalRole === "super_admin") return true;
  return ctx.workspaceId === targetWorkspaceId || ctx.member.id === targetWorkspaceId;
}
