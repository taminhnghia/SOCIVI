import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LogIn,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  UserPlus,
} from "lucide-react";
import { STUDIO_ASSETS } from "../data/seedData";
import type { Language } from "../types/app";
import {
  claimInitialAdminAccount,
  getAuthSystemStatus,
  loginMemberAccount,
  registerMemberAccount,
  ROLE_META,
  type AuthenticatedAccount,
} from "../utils/rbacAuth";

interface LoginGateViewProps {
  lang: Language;
  darkMode: boolean;
  firebaseReady: boolean;
  authError: string | null;
  onToggleLang: () => void;
  onToggleDarkMode: () => void;
  onGoogleLogin: () => Promise<void>;
  onAuthenticated: (account: AuthenticatedAccount) => void;
  onEnterDemoWorkspace: () => void;
  onBackToLanding?: () => void;
  onOpenWiki?: () => void;
}

type GateTab = "login" | "register" | "claim";

export function LoginGateView({
  lang,
  darkMode,
  firebaseReady,
  authError,
  onToggleLang,
  onToggleDarkMode,
  onGoogleLogin,
  onAuthenticated,
  onEnterDemoWorkspace,
  onBackToLanding,
  onOpenWiki,
}: LoginGateViewProps) {
  const [tab, setTab] = useState<GateTab>("login");
  const [needsAdminClaim, setNeedsAdminClaim] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Login form
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // Register / Admin Claim form
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    void getAuthSystemStatus().then((st) => {
      setNeedsAdminClaim(st.needsAdminClaim);
    });
  }, []);

  useEffect(() => {
    if (authError) setErrorMsg(authError);
  }, [authError]);

  const handleMemberLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const res = await loginMemberAccount({ identifier, password });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setPassword("");
      setSuccessMsg(
        lang === "vi"
          ? `Chào mừng ${res.account.displayName} (${ROLE_META[res.account.role].shortVi})!`
          : `Welcome back, ${res.account.displayName}!`,
      );
      window.setTimeout(() => onAuthenticated(res.account), 280);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (newPassword !== confirmPassword) {
      setErrorMsg(lang === "vi" ? "Mật khẩu nhập lại không khớp." : "Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await registerMemberAccount({
        displayName,
        username,
        email,
        password: newPassword,
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMsg(
        lang === "vi"
          ? "Tạo tài khoản thành công! Đang vào không gian làm việc..."
          : "Account created! Entering workspace...",
      );
      window.setTimeout(() => onAuthenticated(res.account), 350);
    } finally {
      setBusy(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (newPassword !== confirmPassword) {
      setErrorMsg(lang === "vi" ? "Mật khẩu xác nhận chưa khớp." : "Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await claimInitialAdminAccount({
        displayName: displayName || "Quản trị viên ROAR",
        username,
        email,
        password: newPassword,
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setNeedsAdminClaim(false);
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMsg(
        lang === "vi"
          ? "Khởi tạo Quản trị viên thành công! Đang mở hệ thống..."
          : "Administrator initialized! Opening workspace...",
      );
      window.setTimeout(() => onAuthenticated(res.account), 350);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleClick = async () => {
    setErrorMsg(null);
    setGoogleBusy(true);
    try {
      await onGoogleLogin();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === "vi"
            ? "Không thể kết nối Google ID lúc này."
            : "Unable to sign in with Google ID right now.",
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Left Brand Showcase Panel (Desktop) */}
      <aside className="hidden lg:flex lg:w-[46%] xl:w-[44%] bg-slate-950 text-white p-10 xl:p-14 flex-col justify-between relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-28 w-96 h-96 rounded-full bg-blue-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-amber-500/15 blur-3xl"
        />

        <div className="relative z-10 flex items-center gap-3">
          <img
            src={STUDIO_ASSETS.logo}
            alt="SocialFlow Logo"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-xl object-cover shadow-md ring-1 ring-white/20"
          />
          <span className="text-xl font-bold tracking-tight">SocialFlow</span>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium tracking-wide text-blue-300">
              {lang === "vi"
                ? "Nền tảng vận hành đa kênh · ROAR COFFEE®"
                : "Multi-Channel Growth Suite · ROAR COFFEE®"}
            </p>
            <h1 className="text-3xl xl:text-4xl font-bold tracking-tight leading-tight text-white">
              {lang === "vi"
                ? "Tự động hóa nội dung, chăm sóc khách và tăng trưởng đa mạng xã hội."
                : "Automate content, customer care, and multi-channel organic growth."}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {lang === "vi"
                ? "Quản lý tập trung Fanpage, lịch đăng bài 7 ngày, CRM đơn hàng B2B/B2C và động cơ AI nội bộ 0đ trong một không gian duy nhất."
                : "Centralize fanpages, 7-day schedules, B2B/B2C CRM orders, and zero-cost local automation in one calm workspace."}
            </p>
          </div>

          <div className="pt-4 border-t border-white/10 space-y-3 text-sm text-slate-300">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
              <span>
                {lang === "vi"
                  ? "Phân quyền 5 vai trò (Admin · Quản lý · Editor · Xưởng rang · Xem báo cáo)"
                  : "5-role RBAC access control across teams and mobile roastery"}
              </span>
            </div>
            <div className="flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
              <span>
                {lang === "vi"
                  ? "Chạy toàn trình 1 chạm: Tạo bài · Kéo view chéo · Tìm & chăm sóc khách"
                  : "1-click full-funnel orchestration for content, cross-views & CRM"}
              </span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-3 pt-6 border-t border-white/10">
          <img
            src={STUDIO_ASSETS.avatar}
            alt="SocialFlow Founder"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-full object-cover ring-2 ring-white/20 shrink-0"
          />
          <div className="min-w-0 text-xs">
            <div className="font-semibold text-white truncate">ROAR COFFEE® Workspace</div>
            <div className="text-slate-400 truncate">roarcoffee.vn · Cloud &amp; Offline Sync</div>
          </div>
        </div>
      </aside>

      {/* Right Auth Column (Mobile-First Full Viewport) */}
      <main className="flex-1 flex flex-col min-h-screen lg:min-h-0">
        {/* Minimal Top Utility Bar */}
        <div className="px-5 sm:px-8 pt-5 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5 lg:hidden">
              <img
                src={STUDIO_ASSETS.logo}
                alt="SocialFlow Logo"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover ring-1 ring-blue-600/15"
              />
              <span className="text-base font-bold tracking-tight text-slate-900">SocialFlow</span>
            </div>
            {onBackToLanding && (
              <button
                type="button"
                onClick={onBackToLanding}
                className="min-h-[40px] px-3 text-xs font-medium text-slate-600 hover:text-slate-950 bg-white border border-slate-200 rounded-xl inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{lang === "vi" ? "Trang giới thiệu & Bảng giá" : "Product & Pricing"}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLang}
              className="min-h-[40px] px-3 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl inline-flex items-center gap-1.5 transition-colors"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "VI" : "EN"}</span>
            </button>
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label="Toggle dark mode"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Centered Login Card */}
        <div className="flex-1 flex items-center justify-center px-5 sm:px-8 py-6 sm:py-10">
          <div className="w-full max-w-[420px] space-y-6">
            {/* Heading */}
            <div className="space-y-1.5 text-center lg:text-left">
              <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
                {tab === "login"
                  ? lang === "vi"
                    ? "Đăng nhập hệ thống"
                    : "Sign in to SocialFlow"
                  : tab === "register"
                    ? lang === "vi"
                      ? "Tạo tài khoản thành viên"
                      : "Create member account"
                    : lang === "vi"
                      ? "Khởi tạo Quản trị viên"
                      : "Initialize Administrator"}
              </h2>
              <p className="text-sm text-slate-500">
                {lang === "vi"
                  ? "Xác thực bằng Google ID hoặc tài khoản nội bộ trước khi truy cập dữ liệu."
                  : "Sign in with Google ID or your member account to open the workspace."}
              </p>
            </div>

            {/* Primary Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
              {/* Google Sign-In */}
              <button
                type="button"
                disabled={googleBusy || !firebaseReady}
                onClick={() => void handleGoogleClick()}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-4 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl disabled:opacity-50 transition-colors active:scale-[0.99]"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                <span>
                  {googleBusy
                    ? lang === "vi"
                      ? "Đang kết nối Google ID..."
                      : "Connecting Google ID..."
                    : lang === "vi"
                      ? "Tiếp tục với Google ID"
                      : "Continue with Google ID"}
                </span>
              </button>

              <div className="relative flex items-center">
                <div className="flex-1 border-t border-slate-200" />
                <span className="px-3 text-xs text-slate-400">
                  {lang === "vi" ? "hoặc tài khoản thành viên" : "or member account"}
                </span>
                <div className="flex-1 border-t border-slate-200" />
              </div>

              {/* Clean Segmented Tabs */}
              <div
                className={`grid gap-1 p-1 bg-slate-100 rounded-xl ${
                  needsAdminClaim ? "grid-cols-3" : "grid-cols-2"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setTab("login");
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] px-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    tab === "login"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {lang === "vi" ? "Đăng nhập" : "Sign In"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("register");
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] px-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    tab === "register"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {lang === "vi" ? "Đăng ký" : "Register"}
                </button>
                {needsAdminClaim && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab("claim");
                      setErrorMsg(null);
                    }}
                    className={`min-h-[40px] px-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      tab === "claim"
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-blue-700 hover:bg-blue-50"
                    }`}
                  >
                    {lang === "vi" ? "Tạo Admin" : "Setup Admin"}
                  </button>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium leading-relaxed">
                  {errorMsg}
                </div>
              )}

              {successMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Tab 1: Member Sign In */}
              {tab === "login" && (
                <form onSubmit={handleMemberLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      {lang === "vi" ? "Tên đăng nhập hoặc Email" : "Username or Email"}
                    </label>
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="admin hoặc email@roarcoffee.vn"
                      className="w-full min-h-[46px] px-3.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      {lang === "vi" ? "Mật khẩu" : "Password"}
                    </label>
                    <div className="relative">
                      <input
                        type={showPwd ? "text" : "password"}
                        required
                        minLength={6}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full min-h-[46px] pl-3.5 pr-11 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((v) => !v)}
                        aria-label={showPwd ? "Hide password" : "Show password"}
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700"
                      >
                        {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl transition-colors active:scale-[0.99]"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>
                      {busy
                        ? lang === "vi"
                          ? "Đang xác thực..."
                          : "Signing in..."
                        : lang === "vi"
                          ? "Đăng nhập vào ứng dụng"
                          : "Sign in to workspace"}
                    </span>
                  </button>
                </form>
              )}

              {/* Tab 2: Register */}
              {tab === "register" && (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        {lang === "vi" ? "Họ & Tên" : "Full Name"}
                      </label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Nguyễn Văn A"
                        className="w-full min-h-[44px] px-3.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        {lang === "vi" ? "Tên đăng nhập" : "Username"}
                      </label>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="minh.editor"
                        className="w-full min-h-[44px] px-3.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-700">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nhanvien@roarcoffee.vn"
                      className="w-full min-h-[44px] px-3.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        {lang === "vi" ? "Mật khẩu (≥ 8 ký tự)" : "Password (≥ 8 chars)"}
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        {lang === "vi" ? "Nhập lại mật khẩu" : "Confirm"}
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>
                      {busy
                        ? lang === "vi"
                          ? "Đang tạo tài khoản..."
                          : "Creating..."
                        : lang === "vi"
                          ? "Tạo tài khoản & Vào app"
                          : "Create Account"}
                    </span>
                  </button>
                </form>
              )}

              {/* Tab 3: First-Run Admin Claim */}
              {tab === "claim" && needsAdminClaim && (
                <form onSubmit={handleClaimAdmin} className="space-y-3.5">
                  <p className="text-xs text-slate-600 leading-relaxed bg-blue-50/70 border border-blue-100 rounded-xl p-3">
                    {lang === "vi"
                      ? "Thiết lập lần đầu: Tạo tài khoản Quản trị viên (Admin) nội bộ để quản lý toàn bộ nhân sự và bảo mật."
                      : "First-run setup: Create your local Administrator account to manage team access."}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        {lang === "vi" ? "Tên Admin" : "Admin Name"}
                      </label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Nguyễn Văn A"
                        className="w-full min-h-[44px] px-3.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        {lang === "vi" ? "Tên đăng nhập" : "Username"}
                      </label>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="admin"
                        className="w-full min-h-[44px] px-3.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-700">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@roarcoffee.vn"
                      className="w-full min-h-[44px] px-3.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        {lang === "vi" ? "Mật khẩu (≥ 8 ký tự)" : "Password (≥ 8 chars)"}
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        {lang === "vi" ? "Xác nhận" : "Confirm"}
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl transition-colors"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {busy
                        ? lang === "vi"
                          ? "Đang thiết lập..."
                          : "Setting up..."
                        : lang === "vi"
                          ? "Kích hoạt Admin & Vào app"
                          : "Activate Admin"}
                    </span>
                  </button>
                </form>
              )}
            </div>

            {/* Secondary Quick Workspace Access (for 0đ local/offline preview without blocking user) */}
            <div className="text-center space-y-2">
              <button
                type="button"
                onClick={onEnterDemoWorkspace}
                className="min-h-[44px] px-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-700 transition-colors"
              >
                <span>
                  {lang === "vi"
                    ? "Hoặc trải nghiệm nhanh chế độ Nội bộ (không cần tài khoản)"
                    : "Or continue with quick local workspace preview"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <footer className="px-5 sm:px-8 py-4 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>© {new Date().getFullYear()} SocialFlow</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
              v1.3.0-rc.1
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {onOpenWiki && (
              <button
                type="button"
                onClick={onOpenWiki}
                className="font-semibold text-blue-700 hover:text-blue-800 hover:underline transition-colors"
              >
                {lang === "vi" ? "Hướng dẫn sử dụng (Wiki)" : "Wiki User Guide"}
              </button>
            )}
            <a href="?privacy=1" className="hover:text-slate-900">
              {lang === "vi" ? "Bảo mật" : "Privacy"}
            </a>
            <a href="?terms=1" className="hover:text-slate-900">
              {lang === "vi" ? "Điều khoản" : "Terms"}
            </a>
          </div>
        </footer>
      </main>
    </div>
  );
}
