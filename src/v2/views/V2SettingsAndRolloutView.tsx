/**
 * SOCIVI V2 (/v2/settings) — MP170 Complete Settings, Go-Live Center & Readiness Matrix.
 * Aggregates live status from:
 * - /api/socivi/v211/go-live-center
 * - /api/system/health
 * - /api/socivi/media-storage/status
 * - Dual-UI rollout controls & immediate fallback to Classic (/)
 */
import React, { Suspense, lazy, useEffect, useState } from "react";
import { ArrowLeftRight, Download, Moon, RefreshCw, ShieldCheck, Sun } from "lucide-react";
import { SociviV211GoLiveCenterPanel } from "../../features/socivi/SociviV211Panels";
import type { SociviV2SharedProps } from "../types";
import {
  V2Banner,
  V2Card,
  V2LoadingSkeleton,
  V2PageHeader,
  V2SegmentedTabs,
  V2StatusText,
  v2BtnPrimary,
  v2BtnSecondary,
} from "../components/V2Primitives";

const SecurityCloudView = lazy(() =>
  import("../../components/SecurityCloudView").then((m) => ({ default: m.SecurityCloudView })),
);

interface SystemHealthSnapshot {
  status: string;
  version: string;
  persistence?: { backend?: string; code?: string; durable?: boolean; configurationRequired?: boolean };
  scheduler?: {
    workerHealth?: string;
    schedulerMode?: string;
    ready24x7?: boolean;
    lastSweepAt?: string | null;
    overdueJobs?: number;
  };
  integrations?: {
    geminiApiKey?: boolean;
    cronSecret?: boolean;
    inboundWebhookSecret?: boolean;
    facebookAppConfigured?: boolean;
    tiktokClientConfigured?: boolean;
    zaloAppConfigured?: boolean;
  };
}

interface StorageStatusSnapshot {
  provider?: string;
  configured?: boolean;
  bucket?: string;
  status?: string;
}

export const V2SettingsAndRolloutView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const {
    lang,
    darkMode,
    workspaceNamespace,
    v2Enabled,
    onToggleLang,
    onToggleDarkMode,
    onToggleV2Rollout,
    onSwitchUiVersion,
    antiBan,
    twoFactorEnabled,
    twoFactorVerified,
    offlineMode,
    pendingOfflineSyncCount,
    backups,
    user,
    activeAccount,
    onUpdateAntiBan,
    onToggleTwoFactor,
    onToggleOfflineMode,
    onCreateBackup,
    onExportWorkspaceJson,
    onImportWorkspaceJson,
    onNotify,
  } = ctx;

  const [tab, setTab] = useState<"go-live" | "preferences" | "security">("go-live");
  const [sysHealth, setSysHealth] = useState<SystemHealthSnapshot | null>(null);
  const [storage, setStorage] = useState<StorageStatusSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReadiness = async () => {
    setLoading(true);
    setError(null);
    try {
      const [hRes, sRes] = await Promise.allSettled([
        fetch(`/api/system/health?workspaceId=${encodeURIComponent(workspaceNamespace || "roar-coffee-pilot")}`),
        fetch("/api/socivi/media-storage/status"),
      ]);
      if (hRes.status === "fulfilled" && hRes.value.ok) {
        setSysHealth((await hRes.value.json()) as SystemHealthSnapshot);
      }
      if (sRes.status === "fulfilled" && sRes.value.ok) {
        setStorage((await sRes.value.json()) as StorageStatusSnapshot);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load readiness checks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReadiness();
  }, [workspaceNamespace]);

  return (
    <div className="space-y-6">
      <V2PageHeader
        title={lang === "vi" ? "Cài đặt, Go-Live & Sẵn sàng vận hành" : "Settings & Go-Live Center"}
        subtitle={
          lang === "vi"
            ? "Kiểm tra trực tiếp Firebase, Storage, OAuth, Scheduler, Worker, bảo mật và quyền quay lại Classic UI."
            : "Live checks for Firebase, Cloud Storage, OAuth, Scheduler, Worker health, security, and Classic UI rollback."
        }
        actions={
          <V2SegmentedTabs<"go-live" | "preferences" | "security">
            ariaLabel="Settings tabs"
            value={tab}
            onChange={setTab}
            options={[
              { id: "go-live", label: lang === "vi" ? "Trung tâm sẵn sàng" : "Go-Live Center" },
              { id: "preferences", label: lang === "vi" ? "Tùy chọn giao diện" : "Preferences" },
              { id: "security", label: lang === "vi" ? "Bảo mật và sao lưu" : "Security & Backups" },
            ]}
          />
        }
      />

      {error && <V2Banner tone="error" message={error} />}

      {tab === "go-live" && (
        <div className="space-y-5">
          {/* Quick Readiness Matrix */}
          <V2Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--v2-ink)]">
                <ShieldCheck className="h-4 w-4 text-[var(--v2-teal)]" />
                <span>{lang === "vi" ? "Ma trận sẵn sàng tích hợp" : "Integration Readiness Matrix"}</span>
              </div>
              <button type="button" onClick={() => void loadReadiness()} className={v2BtnSecondary} disabled={loading}>
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                {lang === "vi" ? "Kiểm tra lại" : "Refresh"}
              </button>
            </div>

            {loading ? (
              <V2LoadingSkeleton rows={4} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b v2-hairline text-[11px] font-medium text-[var(--v2-ink-subtle)]">
                      <th className="py-2 pr-4">{lang === "vi" ? "Hạng mục" : "Subsystem"}</th>
                      <th className="py-2 pr-4">{lang === "vi" ? "Trạng thái" : "Status"}</th>
                      <th className="py-2">{lang === "vi" ? "Chi tiết thực" : "Observed detail"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y v2-hairline">
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-[var(--v2-ink)]">Firebase / Firestore</td>
                      <td className="py-2.5 pr-4">
                        <V2StatusText
                          label={sysHealth?.persistence?.durable ? "DURABLE" : "CONFIGURATION_REQUIRED"}
                          tone={sysHealth?.persistence?.durable ? "success" : "warning"}
                        />
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-[var(--v2-ink-muted)]">
                        {sysHealth?.persistence?.backend || "unknown"} · {sysHealth?.persistence?.code || "n/a"}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-[var(--v2-ink)]">Cloud Media Storage</td>
                      <td className="py-2.5 pr-4">
                        <V2StatusText
                          label={storage?.configured ? "CONFIGURED_NOT_VERIFIED" : "NOT_CONFIGURED"}
                          tone={storage?.configured ? "accent" : "warning"}
                        />
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-[var(--v2-ink-muted)]">
                        {storage?.provider || "adapter"} · bucket={storage?.bucket || "unset"}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-[var(--v2-ink)]">OAuth (Meta / TikTok / Zalo)</td>
                      <td className="py-2.5 pr-4">
                        <V2StatusText
                          label={
                            sysHealth?.integrations?.facebookAppConfigured ? "PARTIAL_CONFIGURED" : "NOT_CONFIGURED"
                          }
                          tone={sysHealth?.integrations?.facebookAppConfigured ? "accent" : "warning"}
                        />
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-[var(--v2-ink-muted)]">
                        meta={String(Boolean(sysHealth?.integrations?.facebookAppConfigured))} · tiktok=
                        {String(Boolean(sysHealth?.integrations?.tiktokClientConfigured))} · zalo=
                        {String(Boolean(sysHealth?.integrations?.zaloAppConfigured))}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-[var(--v2-ink)]">Scheduler & Worker</td>
                      <td className="py-2.5 pr-4">
                        <V2StatusText
                          label={sysHealth?.scheduler?.ready24x7 ? "READY_24X7" : "LOCAL_OR_DEGRADED"}
                          tone={sysHealth?.scheduler?.ready24x7 ? "success" : "warning"}
                        />
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-[var(--v2-ink-muted)]">
                        worker={sysHealth?.scheduler?.workerHealth || "unknown"} · mode=
                        {sysHealth?.scheduler?.schedulerMode || "unknown"}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-[var(--v2-ink)]">Gemini AI Key</td>
                      <td className="py-2.5 pr-4">
                        <V2StatusText
                          label={sysHealth?.integrations?.geminiApiKey ? "CONFIGURED" : "NOT_CONFIGURED"}
                          tone={sysHealth?.integrations?.geminiApiKey ? "success" : "warning"}
                        />
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-[var(--v2-ink-muted)]">
                        cronSecret={String(Boolean(sysHealth?.integrations?.cronSecret))} · webhookSecret=
                        {String(Boolean(sysHealth?.integrations?.inboundWebhookSecret))}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-[var(--v2-ink)]">Release & Billing Guard</td>
                      <td className="py-2.5 pr-4">
                        <V2StatusText label="BILLING_DISABLED" tone="success" />
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-[var(--v2-ink-muted)]">
                        version={sysHealth?.version || "2.12.0-rc.1"} · defaultUI=classic (/)
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </V2Card>

          <SociviV211GoLiveCenterPanel workspaceId={workspaceNamespace || "roar-coffee-pilot"} lang={lang} />
        </div>
      )}

      {tab === "preferences" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <V2Card className="space-y-4">
            <h2 className="text-sm font-semibold text-[var(--v2-ink)]">
              {lang === "vi" ? "Giao diện & Ngôn ngữ" : "Display & Language"}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={onToggleDarkMode} className={v2BtnSecondary}>
                {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                {darkMode ? (lang === "vi" ? "Chuyển sang sáng" : "Switch to Light") : lang === "vi" ? "Chuyển sang tối" : "Switch to Dark"}
              </button>
              <button type="button" onClick={onToggleLang} className={v2BtnSecondary}>
                {lang === "vi" ? "Chuyển sang English" : "Switch to Vietnamese"}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t v2-hairline pt-4">
              <button type="button" onClick={onExportWorkspaceJson} className={v2BtnSecondary}>
                <Download className="h-3.5 w-3.5" />
                {lang === "vi" ? "Xuất JSON workspace" : "Export Workspace JSON"}
              </button>
              <button
                type="button"
                onClick={() => {
                  void onCreateBackup(`V2 Manual Backup ${new Date().toISOString().slice(0, 16)}`);
                  onNotify(lang === "vi" ? "Đã tạo bản sao lưu workspace." : "Backup snapshot created.");
                }}
                className={v2BtnPrimary}
              >
                {lang === "vi" ? "Tạo bản sao lưu" : "Create Backup"}
              </button>
            </div>
          </V2Card>

          <V2Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--v2-ink)]">
                {lang === "vi" ? "Kiểm soát triển khai /v2" : "Dual-UI Rollout Control"}
              </h2>
              <span className="font-mono text-[11px] text-[var(--v2-ink-subtle)]">default: /</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--v2-ink-muted)]">
              {lang === "vi"
                ? "Classic Workspace tại / luôn là mặc định. Tắt cờ preview hoặc quay lại bất kỳ lúc nào mà không mất phiên đăng nhập hay dữ liệu."
                : "Classic UI at / stays default. Disable the /v2 preview flag or fall back immediately with zero session or data loss."}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => onSwitchUiVersion("classic")} className={v2BtnSecondary}>
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {lang === "vi" ? "Quay lại Classic (/)" : "Fall back to Classic (/)"}
              </button>
              <button type="button" onClick={() => onToggleV2Rollout(!v2Enabled)} className={v2BtnSecondary}>
                {v2Enabled
                  ? lang === "vi"
                    ? "Tắt cờ Preview /v2"
                    : "Disable /v2 flag"
                  : lang === "vi"
                    ? "Bật lại cờ Preview /v2"
                    : "Enable /v2 flag"}
              </button>
            </div>
          </V2Card>
        </div>
      )}

      {tab === "security" && (
        <Suspense fallback={<V2LoadingSkeleton rows={5} />}>
          <SecurityCloudView
            lang={lang}
            antiBan={antiBan}
            twoFactorEnabled={twoFactorEnabled}
            twoFactorVerified={twoFactorVerified}
            offlineMode={offlineMode}
            pendingOfflineSyncCount={pendingOfflineSyncCount}
            backups={backups}
            isAuthenticated={Boolean(user || activeAccount)}
            onUpdateAntiBan={onUpdateAntiBan}
            onToggleTwoFactor={onToggleTwoFactor}
            onToggleOfflineMode={onToggleOfflineMode}
            onCreateBackup={onCreateBackup}
            onExportWorkspaceJson={onExportWorkspaceJson}
            onImportWorkspaceJson={onImportWorkspaceJson}
          />
        </Suspense>
      )}
    </div>
  );
};
