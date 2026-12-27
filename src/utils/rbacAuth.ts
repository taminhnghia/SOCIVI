// Unified Dual-Identity RBAC & Account Auth Engine (Google ID + Member Accounts)
// - Server mode: verifies passwords via server scrypt + in-memory Bearer session token (NEVER stored in localStorage)
// - 0-cost Static mode (Vercel Free): hashes passwords via Web Crypto PBKDF2-SHA-256 + per-user random salt
// - Enforces strict 5-role RBAC across navigation, financials, team governance, and mobile Roaster mode.

import type { Language, NavSection, TeamMember, UserRole } from "../types/app";

export interface AuthenticatedAccount {
  id: string;
  displayName: string;
  username: string;
  email: string;
  authType: "google" | "member";
  role: UserRole;
  status: "active" | "suspended";
  customSections?: NavSection[];
}

interface StaticMemberRecord extends TeamMember {
  username: string;
  email: string;
  authType: "google" | "member";
  status: "active" | "suspended";
  passwordSaltHex?: string;
  passwordHashHex?: string;
  createdAt: string;
}

const STATIC_MEMBERS_KEY = "socialflow_rbac_members_v1";
export const INITIAL_OWNER_GOOGLE_EMAIL = "taminhnghia.vn@gmail.com";
export const OWNER_GOOGLE_EMAILS = new Set<string>([
  "taminhnghia.vn@gmail.com",
  "taminhnghia.com@gmail.com",
]);

export const ALL_NAV_SECTIONS: {
  id: NavSection;
  labelVi: string;
  labelEn: string;
  groupVi: string;
}[] = [
  { id: "overview", labelVi: "Tổng quan", labelEn: "Overview", groupVi: "Điều hành" },
  { id: "automation", labelVi: "Tự động hóa", labelEn: "Automation", groupVi: "Điều hành" },
  { id: "ai-studio", labelVi: "Studio Nội dung AI", labelEn: "AI Studio", groupVi: "Nội dung & Kênh" },
  { id: "scheduler", labelVi: "Lịch đăng & Fanpage", labelEn: "Scheduler", groupVi: "Nội dung & Kênh" },
  { id: "connections", labelVi: "Kết nối MXH", labelEn: "Connections", groupVi: "Nội dung & Kênh" },
  { id: "network-crm", labelVi: "CRM & Sổ Đơn", labelEn: "CRM & Orders", groupVi: "Bán hàng & Hệ thống" },
  { id: "analytics", labelVi: "Phân tích & ROI", labelEn: "Analytics & ROI", groupVi: "Bán hàng & Hệ thống" },
  { id: "security-cloud", labelVi: "Bảo mật & Tích hợp", labelEn: "Security & Cloud", groupVi: "Bán hàng & Hệ thống" },
  { id: "admin-cms", labelVi: "Quản lý User & Admin", labelEn: "Users & Admin", groupVi: "Bán hàng & Hệ thống" },
];

// Strictly in-memory Bearer token (never persisted to localStorage/sessionStorage)
let inMemoryBearerToken: string | null = null;
let serverAuthAvailable: boolean | null = null;

export function getMemberBearerAuthHeader(): Record<string, string> {
  return inMemoryBearerToken ? { Authorization: `Bearer ${inMemoryBearerToken}` } : {};
}

export const ROLE_META: Record<
  UserRole,
  {
    labelVi: string;
    labelEn: string;
    shortVi: string;
    badgeClass: string;
    descVi: string;
    descEn: string;
  }
> = {
  admin: {
    labelVi: "Quản trị viên (Admin)",
    labelEn: "Administrator",
    shortVi: "Admin",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
    descVi: "Toàn quyền hệ thống, quản trị thành viên, phân quyền, bảo mật 2FA, tài chính & sao lưu.",
    descEn: "Full control: member governance, RBAC permissions, financials, security & backups.",
  },
  manager: {
    labelVi: "Quản lý vận hành (Manager)",
    labelEn: "Operations Manager",
    shortVi: "Quản lý",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    descVi: "Duyệt nội dung, quản lý Fanpage, CRM, Sổ Đơn, Tự động hóa & Báo cáo ROI.",
    descEn: "Approve posts, manage fanpages, CRM, Orders, Automation & ROI analytics.",
  },
  editor: {
    labelVi: "Sáng tạo nội dung (Editor)",
    labelEn: "Content Editor",
    shortVi: "Nội dung",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    descVi: "Sử dụng Studio AI & Lịch đăng bài; ẩn tài chính, công nợ và quản trị tài khoản.",
    descEn: "Use AI Studio & Scheduler; hides financials, receivables, and admin governance.",
  },
  roaster: {
    labelVi: "Xưởng Rang & Đóng Gói (Staff)",
    labelEn: "Roastery & Packing Staff",
    shortVi: "Xưởng rang",
    badgeClass: "bg-orange-50 text-orange-800 border-orange-200",
    descVi: "Màn hình tối giản điện thoại: mẻ rang hôm nay, tích rang xong, in Tem QR & đẩy GHTK (ẩn doanh thu/lãi).",
    descEn: "Minimal mobile screen: today's roast kg, pack, print QR labels & ship (hides revenue/profit).",
  },
  viewer: {
    labelVi: "Xem báo cáo (Viewer)",
    labelEn: "Report Viewer",
    shortVi: "Chỉ xem",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    descVi: "Chỉ xem Tổng quan & Phân tích hiệu suất; không chỉnh sửa dữ liệu hay cài đặt.",
    descEn: "Read-only access to Overview and Analytics dashboards.",
  },
};

export function getDefaultSectionsForRole(role: UserRole): NavSection[] {
  if (role === "admin") return ALL_NAV_SECTIONS.map((s) => s.id);
  if (role === "manager") {
    return ALL_NAV_SECTIONS.map((s) => s.id).filter((s) => s !== "security-cloud");
  }
  if (role === "editor") return ["overview", "ai-studio", "scheduler", "connections"];
  if (role === "roaster") return [];
  return ["overview", "analytics"];
}

export function canAccessSection(
  role: UserRole,
  section: NavSection,
  customSections?: NavSection[] | null,
): boolean {
  if (section === "wiki-guide") return true;
  if (role === "admin") return true;
  if (Array.isArray(customSections) && customSections.length > 0) {
    return customSections.includes(section);
  }
  if (role === "manager") return section !== "security-cloud";
  if (role === "editor") return ["overview", "ai-studio", "scheduler", "connections"].includes(section);
  if (role === "roaster") return false; // Roasters stay in dedicated mobile Roastery screen
  return ["overview", "analytics"].includes(section);
}

export function canManageMembers(role: UserRole): boolean {
  return role === "admin";
}

export function canApproveContent(role: UserRole): boolean {
  return role === "admin" || role === "manager";
}

export function canViewFinancials(role: UserRole): boolean {
  return role === "admin" || role === "manager";
}

export function canOpenRoasterMode(role: UserRole): boolean {
  return role === "admin" || role === "manager" || role === "roaster";
}

export function getRoleLabel(role: UserRole, lang: Language): string {
  return lang === "vi" ? ROLE_META[role].labelVi : ROLE_META[role].labelEn;
}

// --- Web Crypto PBKDF2-SHA-256 helpers for 0-cost static hosting ---
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function hashPasswordWebCrypto(
  password: string,
  existingSaltHex?: string,
): Promise<{ saltHex: string; hashHex: string }> {
  const salt = existingSaltHex
    ? hexToBytes(existingSaltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations: 100_000,
      hash: "SHA-256",
    },
    baseKey,
    256,
  );
  return {
    saltHex: bytesToHex(salt),
    hashHex: bytesToHex(new Uint8Array(bits)),
  };
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function loadStaticMembers(): StaticMemberRecord[] {
  const fallback: StaticMemberRecord[] = [
    {
      id: "tm-google-owner",
      displayName: "Minh Nghĩa (Chủ sở hữu · Google ID)",
      username: "owner",
      email: INITIAL_OWNER_GOOGLE_EMAIL,
      authType: "google",
      role: "admin",
      status: "active",
      twoFactorEnabled: true,
      assignedPages: 5,
      lastActive: "Đang hoạt động",
      createdAt: "2026-12-01",
    },
    {
      id: "tm-google-owner-com",
      displayName: "Minh Nghĩa (Admin · Google ID)",
      username: "taminhnghia",
      email: "taminhnghia.com@gmail.com",
      authType: "google",
      role: "admin",
      status: "active",
      twoFactorEnabled: true,
      assignedPages: 5,
      lastActive: "Đang hoạt động",
      createdAt: "2026-12-01",
    },
  ];
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STATIC_MEMBERS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return fallback;
    // Auto-heal owner accounts if previously cached as viewer
    let healed = false;
    const list = (parsed as StaticMemberRecord[]).map((m) => {
      if (m.email && OWNER_GOOGLE_EMAILS.has(m.email.trim().toLowerCase()) && m.role !== "admin") {
        healed = true;
        return { ...m, role: "admin" as UserRole, status: "active" as const };
      }
      return m;
    });
    if (healed) {
      window.localStorage.setItem(STATIC_MEMBERS_KEY, JSON.stringify(list));
    }
    return list;
  } catch {
    return fallback;
  }
}

function saveStaticMembers(list: StaticMemberRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STATIC_MEMBERS_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

function toPublicTeamMember(rec: StaticMemberRecord): TeamMember {
  return {
    id: rec.id,
    displayName: rec.displayName,
    username: rec.username,
    email: rec.email,
    authType: rec.authType,
    role: rec.role,
    status: rec.status,
    twoFactorEnabled: rec.twoFactorEnabled,
    assignedPages: rec.assignedPages,
    customSections: rec.customSections,
    lastActive: rec.lastActive,
    createdAt: rec.createdAt,
  };
}

async function tryServerJson(
  url: string,
  init?: RequestInit,
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> } | null> {
  if (serverAuthAvailable === false || typeof window === "undefined") return null;
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...((init?.headers as Record<string, string>) || {}),
    };
    if (inMemoryBearerToken) {
      headers.Authorization = `Bearer ${inMemoryBearerToken}`;
    }
    const res = await window.fetch(url, { ...init, headers });
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("application/json") || res.status === 404 || res.status === 405) {
      serverAuthAvailable = false;
      return null;
    }
    serverAuthAvailable = true;
    const data = (await res.json()) as Record<string, unknown>;
    return { ok: res.ok, status: res.status, data };
  } catch {
    serverAuthAvailable = false;
    return null;
  }
}

export async function getAuthSystemStatus(): Promise<{
  needsAdminClaim: boolean;
  totalMembers: number;
}> {
  const srv = await tryServerJson("/api/auth/status", { method: "GET" });
  if (srv?.ok) {
    return {
      needsAdminClaim: Boolean(srv.data.needsAdminClaim),
      totalMembers: Number(srv.data.totalMembers || 1),
    };
  }
  const list = loadStaticMembers();
  const hasPwdAdmin = list.some(
    (m) => m.authType === "member" && m.role === "admin" && Boolean(m.passwordHashHex),
  );
  return { needsAdminClaim: !hasPwdAdmin, totalMembers: list.length };
}

export async function claimInitialAdminAccount(payload: {
  displayName: string;
  username: string;
  email: string;
  password: string;
}): Promise<{ ok: true; account: AuthenticatedAccount } | { ok: false; error: string }> {
  const srv = await tryServerJson("/api/auth/claim-admin", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (srv) {
    if (!srv.ok) return { ok: false, error: String(srv.data.error || "Không thể khởi tạo Admin.") };
    inMemoryBearerToken = String(srv.data.token || "");
    return { ok: true, account: srv.data.member as AuthenticatedAccount };
  }

  // Static Vercel Free PBKDF2 flow
  const list = loadStaticMembers();
  if (list.some((m) => m.authType === "member" && m.role === "admin" && Boolean(m.passwordHashHex))) {
    return { ok: false, error: "Tài khoản Quản trị viên đã được thiết lập trước đó." };
  }
  const username = payload.username.trim().toLowerCase();
  const email = (payload.email || `${username}@roarcoffee.local`).trim().toLowerCase();
  if (username.length < 3 || !/^[a-z0-9._@-]{3,60}$/.test(username)) {
    return { ok: false, error: "Tên đăng nhập từ 3–60 ký tự (chữ thường, số, ., _, -, @)." };
  }
  if (payload.password.length < 8) {
    return { ok: false, error: "Mật khẩu Quản trị viên tối thiểu 8 ký tự." };
  }
  const { saltHex, hashHex } = await hashPasswordWebCrypto(payload.password);
  const rec: StaticMemberRecord = {
    id: `mem-admin-${Date.now()}`,
    displayName: payload.displayName.trim().slice(0, 80) || "Quản trị viên (Admin)",
    username,
    email,
    authType: "member",
    role: "admin",
    status: "active",
    twoFactorEnabled: true,
    assignedPages: 5,
    passwordSaltHex: saltHex,
    passwordHashHex: hashHex,
    lastActive: "Vừa khởi tạo",
    createdAt: new Date().toISOString().slice(0, 10),
  };
  saveStaticMembers([rec, ...list]);
  return { ok: true, account: rec };
}

export async function loginMemberAccount(payload: {
  identifier: string;
  password: string;
}): Promise<{ ok: true; account: AuthenticatedAccount } | { ok: false; error: string }> {
  const srv = await tryServerJson("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (srv) {
    if (!srv.ok) return { ok: false, error: String(srv.data.error || "Đăng nhập thất bại.") };
    inMemoryBearerToken = String(srv.data.token || "");
    return { ok: true, account: srv.data.member as AuthenticatedAccount };
  }

  // Static Vercel Free PBKDF2 verification
  const idClean = payload.identifier.trim().toLowerCase();
  const list = loadStaticMembers();
  const found = list.find(
    (m) =>
      Boolean(m.passwordSaltHex && m.passwordHashHex) &&
      (m.username.toLowerCase() === idClean || m.email.toLowerCase() === idClean),
  );
  if (!found || !found.passwordSaltHex || !found.passwordHashHex) {
    return { ok: false, error: "Sai tên đăng nhập/email hoặc mật khẩu." };
  }
  if (found.status !== "active") {
    return { ok: false, error: "Tài khoản này đang bị tạm khóa bởi Quản trị viên." };
  }
  const { hashHex } = await hashPasswordWebCrypto(payload.password, found.passwordSaltHex);
  if (!timingSafeHexEqual(hashHex, found.passwordHashHex)) {
    return { ok: false, error: "Sai tên đăng nhập/email hoặc mật khẩu." };
  }
  found.lastActive = `Đăng nhập ${new Date().toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
  saveStaticMembers(list);
  return { ok: true, account: found };
}

export async function registerMemberAccount(payload: {
  displayName: string;
  username: string;
  email: string;
  password: string;
}): Promise<{ ok: true; account: AuthenticatedAccount } | { ok: false; error: string }> {
  const srv = await tryServerJson("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (srv) {
    if (!srv.ok) return { ok: false, error: String(srv.data.error || "Đăng ký thất bại.") };
    inMemoryBearerToken = String(srv.data.token || "");
    return { ok: true, account: srv.data.member as AuthenticatedAccount };
  }

  const list = loadStaticMembers();
  const username = payload.username.trim().toLowerCase();
  const email = payload.email.trim().toLowerCase();
  if (payload.displayName.trim().length < 2) {
    return { ok: false, error: "Họ tên hiển thị tối thiểu 2 ký tự." };
  }
  if (username.length < 3 || !/^[a-z0-9._-]{3,40}$/.test(username)) {
    return { ok: false, error: "Tên đăng nhập từ 3–40 ký tự (chữ thường, số, ., _, -)." };
  }
  if (!email.includes("@")) {
    return { ok: false, error: "Email không hợp lệ." };
  }
  if (payload.password.length < 8) {
    return { ok: false, error: "Mật khẩu tối thiểu 8 ký tự." };
  }
  if (list.some((m) => m.username.toLowerCase() === username || m.email.toLowerCase() === email)) {
    return { ok: false, error: "Tên đăng nhập hoặc email đã tồn tại." };
  }
  const { saltHex, hashHex } = await hashPasswordWebCrypto(payload.password);
  const rec: StaticMemberRecord = {
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    displayName: payload.displayName.trim().slice(0, 80),
    username,
    email,
    authType: "member",
    role: "viewer",
    status: "active",
    twoFactorEnabled: false,
    assignedPages: 0,
    passwordSaltHex: saltHex,
    passwordHashHex: hashHex,
    lastActive: "Vừa đăng ký",
    createdAt: new Date().toISOString().slice(0, 10),
  };
  saveStaticMembers([...list, rec]);
  return { ok: true, account: rec };
}

export async function logoutMemberAccount(): Promise<void> {
  if (inMemoryBearerToken) {
    await tryServerJson("/api/auth/logout", { method: "POST" });
  }
  inMemoryBearerToken = null;
}

export async function resolveGoogleUserAccount(
  email: string,
  displayName?: string | null,
): Promise<AuthenticatedAccount> {
  const cleanEmail = email.trim().toLowerCase();
  const list = loadStaticMembers();
  const localExisting = list.find((m) => m.email.toLowerCase() === cleanEmail);

  const srv = await tryServerJson("/api/auth/google-role", {
    method: "POST",
    body: JSON.stringify({ email: cleanEmail, displayName: displayName || "" }),
  });
  if (srv?.ok && srv.data.member) {
    if (typeof srv.data.token === "string" && srv.data.token) {
      inMemoryBearerToken = srv.data.token;
    }
    const serverMember = srv.data.member as AuthenticatedAccount;
    // Preserve custom role/sections if admin configured them locally on Vercel static/serverless
    const mergedRole: UserRole = OWNER_GOOGLE_EMAILS.has(cleanEmail)
      ? "admin"
      : localExisting?.role || serverMember.role || "admin";
    const merged: StaticMemberRecord = {
      id: localExisting?.id || serverMember.id,
      displayName: (displayName || localExisting?.displayName || serverMember.displayName || cleanEmail.split("@")[0]).slice(0, 80),
      username: localExisting?.username || serverMember.username || cleanEmail.split("@")[0]?.slice(0, 32) || "google_user",
      email: cleanEmail,
      authType: "google",
      role: mergedRole,
      status: OWNER_GOOGLE_EMAILS.has(cleanEmail) ? "active" : (localExisting?.status || serverMember.status || "active"),
      twoFactorEnabled: true,
      assignedPages: localExisting?.assignedPages ?? (mergedRole === "admin" ? 5 : 1),
      customSections: localExisting?.customSections ?? serverMember.customSections,
      lastActive: `Google ID · ${new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      })}`,
      createdAt: localExisting?.createdAt || new Date().toISOString().slice(0, 10),
    };
    const nextList = localExisting
      ? list.map((m) => (m.email.toLowerCase() === cleanEmail ? merged : m))
      : [...list, merged];
    saveStaticMembers(nextList);
    return merged;
  }

  if (localExisting) {
    if (OWNER_GOOGLE_EMAILS.has(cleanEmail) && localExisting.role !== "admin") {
      localExisting.role = "admin";
      localExisting.status = "active";
    }
    localExisting.lastActive = `Google ID · ${new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
    saveStaticMembers(list);
    return localExisting;
  }
  // Every new Google user owns their own isolated personal workspace -> admin by default
  // (Pre-provisioned team members already exist in `list` and keep their assigned role)
  const role: UserRole = "admin";
  const rec: StaticMemberRecord = {
    id: `g-${Date.now()}`,
    displayName: (displayName || cleanEmail.split("@")[0] || "Google Member").slice(0, 80),
    username: cleanEmail.split("@")[0]?.slice(0, 32) || "google_user",
    email: cleanEmail,
    authType: "google",
    role,
    status: "active",
    twoFactorEnabled: true,
    assignedPages: 5,
    lastActive: "Vừa đăng nhập Google ID",
    createdAt: new Date().toISOString().slice(0, 10),
  };
  saveStaticMembers([...list, rec]);
  return rec;
}

export async function fetchManagedMembers(): Promise<TeamMember[]> {
  const localList = loadStaticMembers();
  const srv = await tryServerJson("/api/auth/members", { method: "GET" });
  if (srv?.ok && Array.isArray(srv.data.members) && srv.data.members.length > 0) {
    // Local/cloud-hydrated persistent records are authoritative over ephemeral serverless RAM
    // so Vercel redeploys/cold-starts NEVER revert roles or delete created users.
    const serverMembers = srv.data.members as TeamMember[];
    const mergedMap = new Map<string, TeamMember>();
    for (const loc of localList) {
      const key = (loc.email || loc.id).toLowerCase();
      mergedMap.set(key, toPublicTeamMember(loc));
    }
    for (const m of serverMembers) {
      const key = (m.email || m.id).toLowerCase();
      if (!mergedMap.has(key)) {
        mergedMap.set(key, m);
      }
    }
    return Array.from(mergedMap.values());
  }
  return localList.map(toPublicTeamMember);
}

export async function adminCreateManagedMember(payload: {
  displayName: string;
  username?: string;
  email: string;
  authType: "google" | "member";
  role: UserRole;
  password?: string;
  assignedPages?: number;
  customSections?: NavSection[];
}): Promise<{ ok: true; members: TeamMember[] } | { ok: false; error: string }> {
  const srv = await tryServerJson("/api/auth/members", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  // If server responded with explicit validation error (400), surface it; if 403/500 (e.g. Vercel serverless cold-start), continue to local durable store
  if (srv && srv.status === 400 && !srv.ok) {
    return { ok: false, error: String(srv.data.error || "Không thể tạo thành viên.") };
  }

  const list = loadStaticMembers();
  const email = payload.email.trim().toLowerCase();
  const username = (payload.username || email.split("@")[0] || "").trim().toLowerCase();
  if (payload.displayName.trim().length < 2) {
    return { ok: false, error: "Họ tên tối thiểu 2 ký tự." };
  }
  if (!email.includes("@")) {
    return { ok: false, error: "Email không hợp lệ." };
  }
  if (list.some((m) => m.email.toLowerCase() === email || (username && m.username.toLowerCase() === username))) {
    return { ok: false, error: "Email hoặc tên đăng nhập đã tồn tại." };
  }

  let passwordSaltHex: string | undefined;
  let passwordHashHex: string | undefined;
  if (payload.authType === "member") {
    if (!payload.password || payload.password.length < 8) {
      return { ok: false, error: "Mật khẩu thành viên cần tối thiểu 8 ký tự." };
    }
    const h = await hashPasswordWebCrypto(payload.password);
    passwordSaltHex = h.saltHex;
    passwordHashHex = h.hashHex;
  }

  const serverCreated = srv?.ok ? (srv.data.member as TeamMember | undefined) : undefined;
  const rec: StaticMemberRecord = {
    id: serverCreated?.id || `mem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    displayName: payload.displayName.trim().slice(0, 80),
    username: username || `mem${Date.now().toString().slice(-4)}`,
    email,
    authType: payload.authType,
    role: payload.role,
    status: "active",
    twoFactorEnabled: payload.authType === "google",
    assignedPages: Math.max(0, Math.min(20, Number(payload.assignedPages) || 1)),
    customSections:
      Array.isArray(payload.customSections) && payload.customSections.length > 0
        ? payload.customSections
        : undefined,
    passwordSaltHex,
    passwordHashHex,
    lastActive: payload.authType === "google" ? "Chờ đăng nhập Google ID" : "Tài khoản mới tạo",
    createdAt: new Date().toISOString().slice(0, 10),
  };
  const next = [...list, rec];
  saveStaticMembers(next);
  return { ok: true, members: next.map(toPublicTeamMember) };
}

export async function adminUpdateManagedMember(
  id: string,
  patch: {
    displayName?: string;
    role?: UserRole;
    status?: "active" | "suspended";
    assignedPages?: number;
    customSections?: NavSection[] | null;
    newPassword?: string;
  },
): Promise<{ ok: true; members: TeamMember[] } | { ok: false; error: string }> {
  const srv = await tryServerJson(`/api/auth/members/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  if (srv && srv.status === 400 && !srv.ok) {
    return { ok: false, error: String(srv.data.error || "Không thể cập nhật.") };
  }

  const list = loadStaticMembers();
  const target = list.find((m) => m.id === id);
  if (!target) {
    if (srv?.ok && Array.isArray(srv.data.members)) {
      return { ok: true, members: srv.data.members as TeamMember[] };
    }
    return { ok: false, error: "Không tìm thấy thành viên." };
  }
  const activeAdmins = list.filter((m) => m.role === "admin" && m.status === "active");
  if (
    target.role === "admin" &&
    activeAdmins.length <= 1 &&
    ((patch.role && patch.role !== "admin") || patch.status === "suspended")
  ) {
    return { ok: false, error: "Không thể hạ quyền hoặc khóa Quản trị viên duy nhất." };
  }

  if (typeof patch.displayName === "string" && patch.displayName.trim().length >= 2) {
    target.displayName = patch.displayName.trim().slice(0, 80);
  }
  if (patch.role) target.role = patch.role;
  if (patch.status) target.status = patch.status;
  if (typeof patch.assignedPages === "number") target.assignedPages = patch.assignedPages;
  if (patch.customSections === null) {
    target.customSections = undefined;
  } else if (Array.isArray(patch.customSections)) {
    target.customSections = patch.customSections;
  }
  if (patch.newPassword) {
    if (patch.newPassword.length < 8) {
      return { ok: false, error: "Mật khẩu mới tối thiểu 8 ký tự." };
    }
    const h = await hashPasswordWebCrypto(patch.newPassword);
    target.passwordSaltHex = h.saltHex;
    target.passwordHashHex = h.hashHex;
  }
  saveStaticMembers(list);
  return { ok: true, members: list.map(toPublicTeamMember) };
}

export async function adminDeleteManagedMember(
  id: string,
): Promise<{ ok: true; members: TeamMember[] } | { ok: false; error: string }> {
  const srv = await tryServerJson(`/api/auth/members/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (srv && srv.status === 400 && !srv.ok) {
    return { ok: false, error: String(srv.data.error || "Không thể xóa thành viên.") };
  }

  const list = loadStaticMembers();
  const target = list.find((m) => m.id === id);
  if (!target) {
    if (srv?.ok && Array.isArray(srv.data.members)) {
      return { ok: true, members: srv.data.members as TeamMember[] };
    }
    return { ok: false, error: "Không tìm thấy thành viên." };
  }
  const activeAdmins = list.filter((m) => m.role === "admin" && m.status === "active");
  if (target.role === "admin" && activeAdmins.length <= 1) {
    return { ok: false, error: "Không thể xóa Quản trị viên duy nhất." };
  }
  const next = list.filter((m) => m.id !== id);
  saveStaticMembers(next);
  return { ok: true, members: next.map(toPublicTeamMember) };
}

export function generateStrongPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "@#$%&*!";
  const all = upper + lower + digits + symbols;
  const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < Math.max(10, length)) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/**
 * Issues or resets a password credential by email (used by Admin both in Users & RBAC and Trial Approvals).
 * If the user doesn't exist in RBAC members yet (e.g., fresh Google signup), creates a linked member record automatically.
 */
export async function adminIssueOrResetPasswordByEmail(payload: {
  email: string;
  displayName?: string;
  newPassword: string;
  role?: UserRole;
}): Promise<{ ok: true; members: TeamMember[]; member: TeamMember } | { ok: false; error: string }> {
  const cleanEmail = payload.email.trim().toLowerCase();
  if (!cleanEmail.includes("@")) {
    return { ok: false, error: "Email tài khoản không hợp lệ." };
  }
  if (!payload.newPassword || payload.newPassword.length < 8) {
    return { ok: false, error: "Mật khẩu mới cần tối thiểu 8 ký tự." };
  }

  const list = loadStaticMembers();
  const existing = list.find((m) => m.email.toLowerCase() === cleanEmail);
  if (existing) {
    const res = await adminUpdateManagedMember(existing.id, {
      newPassword: payload.newPassword,
    });
    if (!res.ok) return res;
    const updatedMember =
      res.members.find((m) => m.id === existing.id) || toPublicTeamMember(existing);
    return { ok: true, members: res.members, member: updatedMember };
  }

  const usernameBase = cleanEmail.split("@")[0].replace(/[^a-z0-9._-]/g, "").slice(0, 32) || "user";
  const created = await adminCreateManagedMember({
    displayName: (payload.displayName || usernameBase).trim().slice(0, 80),
    username: usernameBase,
    email: cleanEmail,
    authType: "member",
    role: payload.role || "manager",
    password: payload.newPassword,
    assignedPages: 3,
  });
  if (!created.ok) return created;
  const createdMember =
    created.members.find((m) => (m.email || "").toLowerCase() === cleanEmail) ||
    created.members[created.members.length - 1];
  return { ok: true, members: created.members, member: createdMember };
}
