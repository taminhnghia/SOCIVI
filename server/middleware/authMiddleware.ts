import type { Request, Response, NextFunction } from "express";
import { resolveSessionMember, type MemberRole, type PublicMemberProfile } from "../memberAuth";

export type CanonicalRole =
  | "super_admin"
  | "workspace_owner"
  | "manager"
  | "editor"
  | "staff"
  | "viewer";

export interface AuthenticatedContext {
  member: PublicMemberProfile;
  canonicalRole: CanonicalRole;
  workspaceId: string;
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

export function getAuthContext(req: Request): AuthenticatedContext | null {
  const member = resolveSessionMember(req.header("authorization"));
  if (!member) return null;
  const canonicalRole = mapToCanonicalRole(member);
  const requestedWorkspace = String(req.header("x-workspace-id") || "").trim();
  const safeWorkspaceId = /^[a-zA-Z0-9_-]{1,64}$/.test(requestedWorkspace)
    ? requestedWorkspace
    : member.id;
  return {
    member,
    canonicalRole,
    workspaceId: canonicalRole === "super_admin" && requestedWorkspace ? safeWorkspaceId : member.id,
  };
}

/**
 * Requires an active verified session token.
 * Set enforce=true for strict admin endpoints; helper supports phased rollout
 * without locking out preview flows when `REQUIRE_BACKEND_AUTH=true` is unset.
 */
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

export function canAccessWorkspace(
  ctx: AuthenticatedContext,
  targetWorkspaceId: string,
): boolean {
  if (ctx.canonicalRole === "super_admin") return true;
  return ctx.workspaceId === targetWorkspaceId || ctx.member.id === targetWorkspaceId;
}
