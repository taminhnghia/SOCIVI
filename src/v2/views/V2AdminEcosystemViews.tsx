/**
 * SOCIVI V2 (/v2/brands, /v2/connections, /v2/team) — MP174 & MP175 upgrade.
 * - Brand Center, Campaigns & Onboarding Wizard.
 * - 8-Platform OAuth Matrix with exact 6 states (CONNECTED, EXPIRED, RECONNECT_REQUIRED,
 *   PERMISSION_REQUIRED, NOT_CONFIGURED, ERROR), minimal scopes, and PKCE readiness test.
 * - Extended 8-role RBAC overview (Owner/Admin/Manager/Editor/Creator/Analyst/Approver/Viewer)
 *   + Logout All Devices session revocation button.
 * - Pure VI and pure EN localization throughout.
 */
import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  LogOut,
  Plug,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { SocialPlatform, UserRole } from "../../types/app";
import type { SociviV2SharedProps } from "../types";
import {
  V2Banner,
  V2Card,
  V2EmptyState,
  V2Field,
  V2LoadingSkeleton,
  V2Modal,
  V2PageHeader,
  V2SegmentedTabs,
  V2StatCard,
  V2StatusText,
  v2BtnPrimary,
  v2BtnSecondary,
} from "../components/V2Primitives";
import { PLATFORM_OPTIONS } from "../utils/v2Helpers";

const BrandCenterFactory = lazy(() =>
  import("../../features/platform/BrandCenterFactory").then((m) => ({
    default: m.BrandCenterFactory,
  })),
);
const LegacyConnectionsView = lazy(() =>
  import("../../components/SocialConnectionsView").then((m) => ({
    default: m.SocialConnectionsView,
  })),
);
const LegacyAdminCmsView = lazy(() =>
  import("../../components/AdminCmsView").then((m) => ({
    default: m.AdminCmsView,
  })),
);

interface OAuthPlatformRow {
  id: string;
  displayName: string;
  officialApi: string;
  pkceSupported: boolean;
  webhookSignatureSupported: boolean;
  requiredEnvVars: string[];
  minimalScopes: string[];
  status: "CONNECTED" | "EXPIRED" | "RECONNECT_REQUIRED" | "PERMISSION_REQUIRED" | "NOT_CONFIGURED" | "ERROR";
  connectedAccounts: number;
  lastError: string | null;
}

interface MetaConfigInfo {
  configured: boolean;
  graphApiVersion: string;
  missingEnvVars: string[];
  requiredScopes: string[];
}

interface RbacMatrixInfo {
  roles: string[];
  capabilities: Record<string, string[]>;
  currentRole: string | null;
}

function statusTone(status: OAuthPlatformRow["status"]): "success" | "warning" | "danger" | "neutral" {
  if (status === "CONNECTED") return "success";
  if (status === "ERROR" || status === "EXPIRED") return "danger";
  return "warning";
}

function statusTextLabel(status: OAuthPlatformRow["status"], lang: "vi" | "en"): string {
  if (lang === "en") return status;
  switch (status) {
    case "CONNECTED": return "Đã kết nối";
    case "EXPIRED": return "Hết hạn";
    case "RECONNECT_REQUIRED": return "Cần kết nối lại";
    case "PERMISSION_REQUIRED": return "Cần cấp quyền";
    case "NOT_CONFIGURED": return "Chưa cấu hình";
    case "ERROR": return "Lỗi";
  }
}

export const V2BrandsHubView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, persona, fanpages, posts, workspaceNamespace, onUpdatePersona, onAddFanpage, onNavigateV2, onNotify } = ctx;
  const wsHeader = { "x-workspace-id": workspaceNamespace || "roar-coffee-pilot" };

  const [tab, setTab] = useState<"dna" | "campaigns" | "factory">("dna");
  const [workspaces, setWorkspaces] = useState<string[]>([workspaceNamespace || "roar-coffee-pilot"]);
  const [dnaName, setDnaName] = useState(persona.name);
  const [dnaRole, setDnaRole] = useState(persona.roleTitle);
  const [dnaTone, setDnaTone] = useState(persona.tone);
  const [dnaPrinciples, setDnaPrinciples] = useState(persona.writingPrinciples);
  const [savingDna, setSavingDna] = useState(false);

  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [wizPageName, setWizPageName] = useState("");
  const [wizPlatform, setWizPlatform] = useState<SocialPlatform>("facebook");

  useEffect(() => {
    fetch("/api/platform/diagnostics", { headers: wsHeader })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { workspaces?: string[] } | null) => {
        if (json?.workspaces?.length) setWorkspaces(json.workspaces);
      })
      .catch(() => {});
  }, [workspaceNamespace]);

  const campaignGroups = useMemo(() => {
    const map = new Map<string, { channel: string; total: number; scheduled: number; published: number; drafts: number }>();
    for (const p of posts) {
      const key = p.targetPage || (lang === "vi" ? "Chưa gán kênh" : "Unassigned");
      const row = map.get(key) ?? { channel: key, total: 0, scheduled: 0, published: 0, drafts: 0 };
      row.total += 1;
      if (p.status === "scheduled" || p.status === "pending_approval") row.scheduled += 1;
      else if (p.status === "published") row.published += 1;
      else row.drafts += 1;
      map.set(key, row);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [posts, lang]);

  const saveBrandDna = async () => {
    setSavingDna(true);
    try {
      const updated = {
        ...persona,
        name: dnaName.trim(),
        roleTitle: dnaRole.trim(),
        tone: dnaTone.trim(),
        writingPrinciples: dnaPrinciples.trim(),
      };
      onUpdatePersona(updated);
      const res = await fetch("/api/socivi/v29/brand-dna", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...wsHeader },
        body: JSON.stringify({
          brandId: workspaceNamespace || "default",
          brandName: updated.name,
          voiceTone: updated.tone,
          corePrinciples: updated.writingPrinciples,
        }),
      });
      onNotify(
        res.ok
          ? lang === "vi"
            ? "Đã lưu hồ sơ thương hiệu."
            : "Brand DNA saved to workspace."
          : lang === "vi"
            ? "Đã lưu cục bộ (đồng bộ máy chủ có cảnh báo)."
            : "Updated local Brand DNA (server sync returned a warning).",
      );
    } finally {
      setSavingDna(false);
    }
  };

  return (
    <div className="space-y-4">
      <V2PageHeader
        meta={`${lang === "vi" ? "Không gian làm việc:" : "Active workspace:"} ${workspaceNamespace || "default"} · ${workspaces.length}`}
        title={lang === "vi" ? "Thương hiệu và chiến dịch" : "Brand Center & Campaigns"}
        subtitle={
          lang === "vi"
            ? "Quản lý hồ sơ giọng văn thương hiệu, nhóm chiến dịch theo kênh và trình khởi tạo."
            : "Manage Brand DNA, AI writing voice, channel campaigns, and workspace onboarding."
        }
        actions={
          <button
            type="button"
            onClick={() => {
              setWizardStep(1);
              setWizardOpen(true);
            }}
            className={v2BtnPrimary}
          >
            <Plus className="h-3.5 w-3.5" />
            {lang === "vi" ? "Hướng dẫn khởi tạo" : "Onboarding Wizard"}
          </button>
        }
      />

      <V2SegmentedTabs<"dna" | "campaigns" | "factory">
        ariaLabel={lang === "vi" ? "Mục thương hiệu" : "Brand tabs"}
        value={tab}
        onChange={setTab}
        options={[
          { id: "dna", label: lang === "vi" ? "Hồ sơ thương hiệu" : "Brand DNA" },
          { id: "campaigns", label: lang === "vi" ? "Chiến dịch" : "Campaigns", count: campaignGroups.length },
          { id: "factory", label: lang === "vi" ? "Hệ sinh thái thương hiệu" : "Ecosystem Brands" },
        ]}
      />

      {tab === "dna" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <V2Card className="lg:col-span-2 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--v2-ink)]">
              {lang === "vi" ? "Hồ sơ thương hiệu và giọng văn" : "Brand DNA & Voice Profile"}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <V2Field label={lang === "vi" ? "Tên thương hiệu" : "Brand name"}>
                <input type="text" value={dnaName} onChange={(e) => setDnaName(e.target.value)} className="v2-input w-full rounded-lg px-3 py-2 text-sm" />
              </V2Field>
              <V2Field label={lang === "vi" ? "Vai trò định vị" : "Positioning role"}>
                <input type="text" value={dnaRole} onChange={(e) => setDnaRole(e.target.value)} className="v2-input w-full rounded-lg px-3 py-2 text-sm" />
              </V2Field>
            </div>
            <V2Field label={lang === "vi" ? "Giọng điệu giao tiếp" : "Voice & tone"}>
              <input type="text" value={dnaTone} onChange={(e) => setDnaTone(e.target.value)} className="v2-input w-full rounded-lg px-3 py-2 text-sm" />
            </V2Field>
            <V2Field label={lang === "vi" ? "Nguyên tắc nội dung" : "Writing principles"}>
              <textarea rows={4} value={dnaPrinciples} onChange={(e) => setDnaPrinciples(e.target.value)} className="v2-input w-full rounded-lg px-3 py-2 text-sm leading-relaxed" />
            </V2Field>
            <button type="button" onClick={() => void saveBrandDna()} disabled={savingDna} className={v2BtnPrimary}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              {savingDna ? (lang === "vi" ? "Đang lưu..." : "Saving...") : lang === "vi" ? "Lưu hồ sơ" : "Save Brand DNA"}
            </button>
          </V2Card>

          <V2Card className="space-y-3 h-fit">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--v2-ink)]">
              <Building2 className="h-4 w-4 text-[#6366F1]" />
              <span>{lang === "vi" ? "Không gian đã ghi nhận" : "Registered Workspaces"}</span>
            </div>
            <ul className="divide-y v2-hairline text-xs">
              {workspaces.map((ws) => (
                <li key={ws} className="flex items-center justify-between py-2">
                  <span className="font-mono text-[var(--v2-ink)]">{ws}</span>
                  {ws === workspaceNamespace && (
                    <V2StatusText label={lang === "vi" ? "Đang mở" : "Active"} tone="success" />
                  )}
                </li>
              ))}
            </ul>
          </V2Card>
        </div>
      )}

      {tab === "campaigns" && (
        <V2Card padding="none" className="overflow-hidden">
          {campaignGroups.length === 0 ? (
            <V2EmptyState
              icon={<Building2 className="h-6 w-6" />}
              title={lang === "vi" ? "Chưa có chiến dịch nào" : "No campaign activity yet"}
              description={lang === "vi" ? "Tạo bài viết đầu tiên để thống kê theo kênh và chiến dịch." : "Create posts to group campaigns by channel."}
              action={
                <button type="button" onClick={() => onNavigateV2("composer")} className={v2BtnPrimary}>
                  {lang === "vi" ? "Soạn bài mới" : "Compose post"}
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b v2-hairline text-[11px] font-medium text-[var(--v2-ink-subtle)]">
                    <th className="px-5 py-2.5">{lang === "vi" ? "Kênh hoặc chiến dịch" : "Channel / Campaign"}</th>
                    <th className="px-3 py-2.5 text-right">{lang === "vi" ? "Tổng bài" : "Total"}</th>
                    <th className="px-3 py-2.5 text-right">{lang === "vi" ? "Nháp" : "Drafts"}</th>
                    <th className="px-3 py-2.5 text-right">{lang === "vi" ? "Đã lên lịch" : "Scheduled"}</th>
                    <th className="px-5 py-2.5 text-right">{lang === "vi" ? "Đã đăng" : "Published"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y v2-hairline">
                  {campaignGroups.map((g) => (
                    <tr key={g.channel} className="hover:bg-[var(--v2-surface-subtle)]">
                      <td className="px-5 py-3 font-semibold text-[var(--v2-ink)]">{g.channel}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">{g.total}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[var(--v2-ink-subtle)]">{g.drafts}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#6366F1]">{g.scheduled}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-[var(--v2-teal)]">{g.published}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </V2Card>
      )}

      {tab === "factory" && (
        <Suspense fallback={<V2LoadingSkeleton rows={4} />}>
          <BrandCenterFactory workspaceId={workspaceNamespace || "roar-coffee-pilot"} lang={lang} />
        </Suspense>
      )}

      <V2Modal
        open={wizardOpen}
        title={`${lang === "vi" ? "Khởi tạo không gian" : "Workspace Onboarding"} · ${wizardStep}/4`}
        onClose={() => setWizardOpen(false)}
        footer={
          <>
            {wizardStep > 1 && (
              <button type="button" onClick={() => setWizardStep((s) => s - 1)} className={v2BtnSecondary}>
                {lang === "vi" ? "Quay lại" : "Back"}
              </button>
            )}
            {wizardStep < 4 ? (
              <button type="button" onClick={() => setWizardStep((s) => s + 1)} className={v2BtnPrimary}>
                {lang === "vi" ? "Tiếp theo" : "Next"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setWizardOpen(false);
                  onNavigateV2("settings");
                }}
                className={v2BtnPrimary}
              >
                {lang === "vi" ? "Mở trung tâm vận hành" : "Open Go-Live Center"}
              </button>
            )}
          </>
        }
      >
        <div className="space-y-4 text-xs">
          {wizardStep === 1 && (
            <div className="space-y-3">
              <div className="font-semibold text-[var(--v2-ink)]">
                {lang === "vi" ? "Bước 1: Xác nhận tên thương hiệu" : "Step 1: Confirm Brand DNA"}
              </div>
              <V2Field label={lang === "vi" ? "Tên thương hiệu" : "Brand name"}>
                <input type="text" value={dnaName} onChange={(e) => setDnaName(e.target.value)} className="v2-input w-full rounded-lg px-3 py-2 text-xs" />
              </V2Field>
              <button type="button" onClick={() => void saveBrandDna()} className={v2BtnSecondary}>
                {lang === "vi" ? "Lưu ngay" : "Save Brand DNA"}
              </button>
            </div>
          )}
          {wizardStep === 2 && (
            <div className="space-y-3">
              <div className="font-semibold text-[var(--v2-ink)]">
                {lang === "vi" ? "Bước 2: Thêm kênh đầu tiên" : "Step 2: Register first channel"}
              </div>
              <V2Field label={lang === "vi" ? "Tên kênh" : "Channel name"}>
                <input type="text" value={wizPageName} onChange={(e) => setWizPageName(e.target.value)} placeholder="ROAR Coffee Official" className="v2-input w-full rounded-lg px-3 py-2 text-xs" />
              </V2Field>
              <V2Field label={lang === "vi" ? "Nền tảng" : "Platform"}>
                <select value={wizPlatform} onChange={(e) => setWizPlatform(e.target.value as SocialPlatform)} className="v2-input w-full rounded-lg px-3 py-2 text-xs">
                  {PLATFORM_OPTIONS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </V2Field>
              <button
                type="button"
                disabled={!wizPageName.trim()}
                onClick={() => {
                  onAddFanpage({
                    name: wizPageName.trim(),
                    platform: wizPlatform,
                    handle: `@${wizPageName.trim().toLowerCase().replace(/\s+/g, "")}`,
                    followers: 0,
                    dailyViews: 0,
                    engagementRate: 0,
                    safetyScore: 100,
                    crossShareEnabled: false,
                    autoInteractEnabled: false,
                    status: "warmup",
                  });
                  onNotify(lang === "vi" ? "Đã thêm kênh vào danh sách." : "Channel added.");
                  setWizPageName("");
                }}
                className={v2BtnSecondary}
              >
                <Plus className="h-3.5 w-3.5" />
                {lang === "vi" ? "Thêm kênh" : "Add channel"}
              </button>
            </div>
          )}
          {wizardStep === 3 && (
            <div className="space-y-3">
              <div className="font-semibold text-[var(--v2-ink)]">
                {lang === "vi" ? "Bước 3: Tạo bài viết đầu tiên" : "Step 3: Compose your first post"}
              </div>
              <p className="text-[var(--v2-ink-muted)]">
                {lang === "vi"
                  ? `Hiện không gian có ${fanpages.length} kênh và ${posts.length} bài viết.`
                  : `Workspace currently has ${fanpages.length} channel(s) and ${posts.length} post(s).`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setWizardOpen(false);
                  onNavigateV2("composer");
                }}
                className={v2BtnSecondary}
              >
                {lang === "vi" ? "Mở trình soạn thảo" : "Open Unified Composer"}
              </button>
            </div>
          )}
          {wizardStep === 4 && (
            <div className="space-y-2">
              <div className="font-semibold text-[var(--v2-ink)]">
                {lang === "vi" ? "Bước 4: Kiểm tra sẵn sàng vận hành" : "Step 4: Verify Go-Live Readiness"}
              </div>
              <p className="text-[var(--v2-ink-muted)]">
                {lang === "vi"
                  ? "Mở phần cài đặt để xác minh biến môi trường OAuth, lưu trữ đám mây và tiến trình lịch đăng trước khi bật đăng thật."
                  : "Review OAuth, Cloud Storage, and scheduler status in Settings before enabling live publishing."}
              </p>
            </div>
          )}
        </div>
      </V2Modal>
    </div>
  );
};

export const V2ConnectionsHubView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, fanpages, workspaceNamespace, onAddFanpage, onToggleFanpageFlag, onNavigateV2, onNotify } = ctx;
  const wsId = workspaceNamespace || "roar-coffee-pilot";
  const [tab, setTab] = useState<"hub" | "classic">("hub");
  const [oauthMatrix, setOauthMatrix] = useState<OAuthPlatformRow[]>([]);
  const [metaCfg, setMetaCfg] = useState<MetaConfigInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [platform, setPlatform] = useState<SocialPlatform>("facebook");

  const loadProviders = async () => {
    setLoading(true);
    try {
      const [oRes, mRes] = await Promise.allSettled([
        fetch("/api/socivi/v212/oauth/matrix", { headers: { "x-workspace-id": wsId } }),
        fetch("/api/socivi/v211/meta/config"),
      ]);
      if (oRes.status === "fulfilled" && oRes.value.ok) {
        const oj = (await oRes.value.json()) as { platforms?: OAuthPlatformRow[] };
        setOauthMatrix(oj.platforms ?? []);
      }
      if (mRes.status === "fulfilled" && mRes.value.ok) {
        setMetaCfg((await mRes.value.json()) as MetaConfigInfo);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProviders();
  }, [wsId]);

  const testPkceInit = async (platformId: string) => {
    const res = await fetch("/api/socivi/v212/oauth/pkce/init", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": wsId },
      body: JSON.stringify({ platformId }),
    });
    const json = (await res.json()) as { ok?: boolean; codeChallengeMethod?: string; expiresInSeconds?: number };
    onNotify(
      res.ok && json.ok
        ? lang === "vi"
          ? `Đã tạo mã bảo vệ kết nối (${json.codeChallengeMethod}) hiệu lực ${json.expiresInSeconds} giây.`
          : `Initialized OAuth PKCE (${json.codeChallengeMethod}) state valid for ${json.expiresInSeconds}s.`
        : lang === "vi"
          ? "Không thể khởi tạo phiên kết nối."
          : "Failed to initialize OAuth state.",
    );
  };

  return (
    <div className="space-y-4">
      <V2PageHeader
        title={lang === "vi" ? "Trung tâm kết nối nền tảng" : "Social Connection Center"}
        subtitle={
          lang === "vi"
            ? "Ma trận 8 nền tảng với 6 trạng thái trung thực. Không lưu token nhạy cảm trên trình duyệt."
            : "8-platform OAuth matrix with 6 explicit states. Zero access tokens stored on the frontend."
        }
        actions={
          <>
            <V2SegmentedTabs<"hub" | "classic">
              ariaLabel={lang === "vi" ? "Chế độ kết nối" : "Connection tabs"}
              value={tab}
              onChange={setTab}
              options={[
                { id: "hub", label: lang === "vi" ? "Tổng quan 8 nền tảng" : "8-Platform Matrix" },
                { id: "classic", label: lang === "vi" ? "Trình kết nối đầy đủ" : "Full Manager" },
              ]}
            />
            <button type="button" onClick={() => setAddOpen(true)} className={v2BtnPrimary}>
              <Plus className="h-3.5 w-3.5" />
              {lang === "vi" ? "Thêm kênh" : "Add channel"}
            </button>
          </>
        }
      />

      {tab === "classic" ? (
        <Suspense fallback={<V2LoadingSkeleton rows={5} />}>
          <LegacyConnectionsView
            lang={ctx.lang}
            fanpages={ctx.fanpages}
            onAddFanpage={ctx.onAddFanpage}
            onJumpScheduler={() => onNavigateV2("calendar")}
          />
        </Suspense>
      ) : (
        <div className="space-y-4">
          {metaCfg && (
            <V2Banner
              tone={metaCfg.configured ? "success" : "warning"}
              title={
                metaCfg.configured
                  ? `Meta Graph API ${metaCfg.graphApiVersion} · ${lang === "vi" ? "Đã cấu hình" : "CONFIGURED"}`
                  : `Meta Graph API ${metaCfg.graphApiVersion} · ${lang === "vi" ? "Chưa cấu hình" : "NOT_CONFIGURED"}`
              }
              message={
                metaCfg.missingEnvVars.length > 0
                  ? `${lang === "vi" ? "Biến môi trường còn thiếu:" : "Missing env vars:"} ${metaCfg.missingEnvVars.join(", ")}`
                  : `${lang === "vi" ? "Quyền yêu cầu:" : "Required scopes:"} ${metaCfg.requiredScopes.join(", ")}`
              }
            />
          )}

          {/* 8-Platform OAuth Matrix */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {oauthMatrix.map((row) => (
              <V2Card key={row.id} padding="sm" className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[var(--v2-ink)]">{row.displayName}</div>
                    <div className="text-[11px] text-[var(--v2-ink-subtle)]">{row.officialApi}</div>
                  </div>
                  <V2StatusText label={statusTextLabel(row.status, lang)} tone={statusTone(row.status)} />
                </div>
                <div className="text-[11px] text-[var(--v2-ink-muted)] truncate">
                  {lang === "vi" ? "Quyền tối thiểu:" : "Scopes:"} {row.minimalScopes.slice(0, 2).join(", ")}
                </div>
                <div className="flex items-center justify-between pt-1 border-t v2-hairline text-[11px]">
                  <span className="text-[var(--v2-ink-subtle)]">
                    {row.pkceSupported ? "PKCE S256" : "OAuth 2.0"}
                  </span>
                  <button
                    type="button"
                    onClick={() => void testPkceInit(row.id)}
                    className="font-medium text-[#6366F1] hover:underline"
                  >
                    {lang === "vi" ? "Tạo mã trạng thái" : "Init state"}
                  </button>
                </div>
              </V2Card>
            ))}
          </div>

          <V2Card padding="none" className="overflow-hidden">
            <div className="flex items-center justify-between border-b v2-hairline px-5 py-3">
              <h2 className="text-sm font-semibold text-[var(--v2-ink)]">
                {lang === "vi" ? `Kênh trong không gian (${fanpages.length})` : `Workspace Channels (${fanpages.length})`}
              </h2>
              <button type="button" onClick={() => void loadProviders()} className={v2BtnSecondary} disabled={loading}>
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                {lang === "vi" ? "Kiểm tra lại" : "Recheck"}
              </button>
            </div>
            {fanpages.length === 0 ? (
              <V2EmptyState
                icon={<Plug className="h-6 w-6" />}
                title={lang === "vi" ? "Chưa có kênh nào" : "No channels registered yet"}
                description={lang === "vi" ? "Thêm kênh mạng xã hội để bắt đầu lên lịch." : "Add a channel to start scheduling."}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b v2-hairline text-[11px] font-medium text-[var(--v2-ink-subtle)]">
                      <th className="px-5 py-2.5">{lang === "vi" ? "Tên kênh" : "Channel"}</th>
                      <th className="px-3 py-2.5">{lang === "vi" ? "Nền tảng" : "Platform"}</th>
                      <th className="px-3 py-2.5">{lang === "vi" ? "Trạng thái" : "Status"}</th>
                      <th className="px-5 py-2.5 text-right">{lang === "vi" ? "Tùy chọn" : "Flags"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y v2-hairline">
                    {fanpages.map((fp) => (
                      <tr key={fp.id} className="hover:bg-[var(--v2-surface-subtle)]">
                        <td className="px-5 py-3">
                          <div className="font-semibold text-[var(--v2-ink)]">{fp.name}</div>
                          <div className="font-mono text-[11px] text-[var(--v2-ink-subtle)]">{fp.handle}</div>
                        </td>
                        <td className="px-3 py-3 text-[var(--v2-ink-muted)]">{fp.platform}</td>
                        <td className="px-3 py-3">
                          <V2StatusText
                            label={
                              lang === "vi"
                                ? fp.status === "active"
                                  ? "Hoạt động"
                                  : fp.status === "warmup"
                                    ? "Khởi động"
                                    : "Tạm dừng"
                                : fp.status
                            }
                            tone={fp.status === "active" ? "success" : fp.status === "warmup" ? "warning" : "neutral"}
                          />
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onToggleFanpageFlag(fp.id, "crossShareEnabled")}
                            className={v2BtnSecondary}
                          >
                            {lang === "vi"
                              ? fp.crossShareEnabled
                                ? "Chia sẻ chéo: Bật"
                                : "Chia sẻ chéo: Tắt"
                              : fp.crossShareEnabled
                                ? "Cross-share ON"
                                : "Cross-share OFF"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </V2Card>
        </div>
      )}

      <V2Modal
        open={addOpen}
        title={lang === "vi" ? "Thêm kênh mạng xã hội" : "Add social channel"}
        onClose={() => setAddOpen(false)}
        footer={
          <>
            <button type="button" onClick={() => setAddOpen(false)} className={v2BtnSecondary}>
              {lang === "vi" ? "Hủy" : "Cancel"}
            </button>
            <button
              type="button"
              disabled={!name.trim()}
              onClick={() => {
                onAddFanpage({
                  name: name.trim(),
                  handle: handle.trim() || `@${name.trim().toLowerCase().replace(/\s+/g, "")}`,
                  platform,
                  followers: 0,
                  dailyViews: 0,
                  engagementRate: 0,
                  safetyScore: 100,
                  crossShareEnabled: false,
                  autoInteractEnabled: false,
                  status: "warmup",
                });
                setName("");
                setHandle("");
                setAddOpen(false);
                onNotify(lang === "vi" ? "Đã thêm kênh mới." : "Channel added.");
              }}
              className={v2BtnPrimary}
            >
              {lang === "vi" ? "Lưu kênh" : "Save channel"}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <V2Field label={lang === "vi" ? "Tên kênh" : "Channel name"}>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="v2-input w-full rounded-lg px-3 py-2 text-xs" />
          </V2Field>
          <V2Field label={lang === "vi" ? "Định danh tài khoản" : "Handle"}>
            <input type="text" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@handle" className="v2-input w-full rounded-lg px-3 py-2 text-xs" />
          </V2Field>
          <V2Field label={lang === "vi" ? "Nền tảng" : "Platform"}>
            <select value={platform} onChange={(e) => setPlatform(e.target.value as SocialPlatform)} className="v2-input w-full rounded-lg px-3 py-2 text-xs">
              {PLATFORM_OPTIONS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </V2Field>
        </div>
      </V2Modal>
    </div>
  );
};

export const V2TeamHubView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, team, auditLogs, currentRole, workspaceNamespace, onChangeMemberRole, onNotify } = ctx;
  const [tab, setTab] = useState<"members" | "roles" | "audit" | "cms">("members");
  const [rbac, setRbac] = useState<RbacMatrixInfo | null>(null);
  const roleOptions: UserRole[] = ["admin", "manager", "editor", "roaster", "viewer"];

  useEffect(() => {
    fetch("/api/socivi/v212/rbac/matrix")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: RbacMatrixInfo | null) => {
        if (j) setRbac(j);
      })
      .catch(() => {});
  }, []);

  const logoutAllDevices = async () => {
    try {
      const res = await fetch("/api/auth/logout-all", { method: "POST" });
      if (res.status === 401) {
        onNotify(
          lang === "vi"
            ? "Cần đăng nhập phiên máy chủ để thu hồi toàn bộ thiết bị."
            : "Sign in with an active server session to revoke all devices.",
        );
        return;
      }
      const json = (await res.json()) as { revokedCount?: number };
      onNotify(
        lang === "vi"
          ? `Đã đăng xuất ${json.revokedCount ?? 0} phiên hoạt động.`
          : `Revoked ${json.revokedCount ?? 0} active session(s).`,
      );
    } catch {
      onNotify(lang === "vi" ? "Không thể gọi thu hồi phiên." : "Could not revoke sessions.");
    }
  };

  return (
    <div className="space-y-4">
      <V2PageHeader
        meta={`${lang === "vi" ? "Vai trò hiện tại:" : "Your role:"} ${currentRole} · ${workspaceNamespace}`}
        title={lang === "vi" ? "Nhóm, phân quyền và bảo mật" : "Team, Permissions & Security"}
        subtitle={
          lang === "vi"
            ? "Quản lý thành viên, ma trận 8 vai trò và nhật ký kiểm toán dùng chung toàn hệ thống."
            : "Manage workspace members, 8-role RBAC matrix, and shared audit logs."
        }
        actions={
          <button type="button" onClick={() => void logoutAllDevices()} className={v2BtnSecondary}>
            <LogOut className="h-3.5 w-3.5" />
            {lang === "vi" ? "Thu hồi mọi phiên" : "Logout all devices"}
          </button>
        }
      />

      <V2SegmentedTabs<"members" | "roles" | "audit" | "cms">
        ariaLabel={lang === "vi" ? "Mục nhóm" : "Team tabs"}
        value={tab}
        onChange={setTab}
        options={[
          { id: "members", label: lang === "vi" ? "Thành viên" : "Members", count: team.length },
          { id: "roles", label: lang === "vi" ? "Ma trận 8 vai trò" : "8-Role Matrix" },
          { id: "audit", label: lang === "vi" ? "Nhật ký kiểm toán" : "Audit Log", count: auditLogs.length },
          { id: "cms", label: lang === "vi" ? "Quản trị đầy đủ" : "Full CMS" },
        ]}
      />

      {tab === "members" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <V2StatCard label={lang === "vi" ? "Tổng thành viên" : "Total members"} value={team.length} tone="accent" />
            <V2StatCard label={lang === "vi" ? "Quản trị viên" : "Admins"} value={team.filter((m) => m.role === "admin").length} />
            <V2StatCard label={lang === "vi" ? "Đang bật bảo vệ 2 lớp" : "2FA enabled"} value={team.filter((m) => m.twoFactorEnabled).length} tone="teal" />
          </div>

          <V2Card padding="none" className="overflow-hidden">
            {team.length === 0 ? (
              <V2EmptyState
                icon={<Users className="h-6 w-6" />}
                title={lang === "vi" ? "Chưa có thành viên" : "No team members listed"}
                description={lang === "vi" ? "Mở mục quản trị đầy đủ để mời hoặc đồng bộ tài khoản." : "Open Full CMS to invite or sync workspace members."}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b v2-hairline text-[11px] font-medium text-[var(--v2-ink-subtle)]">
                      <th className="px-5 py-2.5">{lang === "vi" ? "Thành viên" : "Member"}</th>
                      <th className="px-3 py-2.5">Email</th>
                      <th className="px-3 py-2.5">2FA</th>
                      <th className="px-5 py-2.5 text-right">{lang === "vi" ? "Vai trò" : "Role"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y v2-hairline">
                    {team.map((m) => (
                      <tr key={m.id} className="hover:bg-[var(--v2-surface-subtle)]">
                        <td className="px-5 py-3 font-semibold text-[var(--v2-ink)]">{m.displayName}</td>
                        <td className="px-3 py-3 text-[var(--v2-ink-muted)]">{m.email || m.username || "—"}</td>
                        <td className="px-3 py-3">
                          <V2StatusText
                            label={
                              lang === "vi"
                                ? m.twoFactorEnabled ? "Đã bật" : "Tắt"
                                : m.twoFactorEnabled ? "Enabled" : "Off"
                            }
                            tone={m.twoFactorEnabled ? "success" : "neutral"}
                          />
                        </td>
                        <td className="px-5 py-3 text-right">
                          <select
                            aria-label={`${lang === "vi" ? "Vai trò của" : "Role for"} ${m.displayName}`}
                            value={m.role}
                            disabled={currentRole !== "admin"}
                            onChange={(e) => {
                              onChangeMemberRole(m.id, e.target.value as UserRole);
                              onNotify(lang === "vi" ? "Đã cập nhật quyền thành viên." : "Member role updated.");
                            }}
                            className="v2-input rounded-lg px-2 py-1 text-xs"
                          >
                            {roleOptions.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </V2Card>
        </div>
      )}

      {tab === "roles" && (
        <V2Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b v2-hairline text-[11px] font-medium text-[var(--v2-ink-subtle)]">
                  <th className="px-5 py-2.5">{lang === "vi" ? "Vai trò" : "Role"}</th>
                  <th className="px-3 py-2.5">{lang === "vi" ? "Số quyền" : "Count"}</th>
                  <th className="px-5 py-2.5">{lang === "vi" ? "Quyền được cấp" : "Granted Capabilities"}</th>
                </tr>
              </thead>
              <tbody className="divide-y v2-hairline">
                {(rbac?.roles ?? ["owner", "admin", "manager", "editor", "creator", "analyst", "approver", "viewer"]).map((r) => {
                  const caps = rbac?.capabilities?.[r] ?? [];
                  return (
                    <tr key={r}>
                      <td className="px-5 py-2.5 font-mono font-semibold text-[var(--v2-ink)]">{r}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-[#6366F1]">{caps.length}</td>
                      <td className="px-5 py-2.5 text-[11px] text-[var(--v2-ink-muted)]">{caps.join(", ")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </V2Card>
      )}

      {tab === "audit" && (
        <V2Card padding="none" className="overflow-hidden">
          {auditLogs.length === 0 ? (
            <V2EmptyState
              icon={<ShieldCheck className="h-6 w-6" />}
              title={lang === "vi" ? "Chưa có nhật ký kiểm toán" : "No audit events recorded"}
              description={lang === "vi" ? "Các thay đổi phân quyền, bảo mật và cấu hình sẽ hiển thị tại đây." : "Security, role, and automation events appear here."}
            />
          ) : (
            <div className="divide-y v2-hairline">
              {auditLogs.slice(0, 50).map((log) => (
                <div key={log.id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3 text-xs">
                  <div>
                    <div className="font-semibold text-[var(--v2-ink)]">
                      {log.actorName} · {log.action}
                    </div>
                    <div className="text-[var(--v2-ink-muted)]">{log.details}</div>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--v2-ink-subtle)] tabular-nums">
                    {log.timestamp}
                  </span>
                </div>
              ))}
            </div>
          )}
        </V2Card>
      )}

      {tab === "cms" && (
        <Suspense fallback={<V2LoadingSkeleton rows={5} />}>
          <LegacyAdminCmsView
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
      )}
    </div>
  );
};
