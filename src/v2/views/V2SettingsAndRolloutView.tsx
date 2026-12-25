/**
 * SOCIVI V2 (/v2/settings) — Go-Live Center, Dual-UI Rollout Controls & Shared Security/Backups.
 */
import React, { Suspense, lazy } from "react";
import { ArrowLeftRight, ShieldCheck } from "lucide-react";
import { SociviV211GoLiveCenterPanel } from "../../features/socivi/SociviV211Panels";
import type { SociviV2SharedProps } from "../types";

const SecurityCloudView = lazy(() =>
  import("../../components/SecurityCloudView").then((m) => ({ default: m.SecurityCloudView })),
);

export const V2SettingsAndRolloutView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const {
    lang,
    workspaceNamespace,
    v2Enabled,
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
  } = ctx;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--v2-ink)]">
          {lang === "vi" ? "Cài đặt, Go-Live & Kiểm soát giao diện" : "Settings, Go-Live & Rollout Controls"}
        </h1>
        <p className="mt-1 text-sm text-[var(--v2-ink-muted)]">
          {lang === "vi"
            ? "Quản lý trạng thái sẵn sàng live, sao lưu dữ liệu chung và chuyển đổi tức thì giữa hai giao diện."
            : "Manage live readiness, shared workspace backups, and controlled dual-UI rollout."}
        </p>
      </div>

      {/* MP161 Release Control & Immediate Fallback */}
      <section className="v2-surface rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--v2-ink)]">
            <ShieldCheck className="h-4 w-4 text-[#6366F1]" />
            <span>{lang === "vi" ? "Kiểm soát triển khai New Social Workspace (/v2)" : "New Social Workspace (/v2) rollout"}</span>
          </div>
          <span className="font-mono text-[11px] text-[var(--v2-ink-subtle)]">
            {lang === "vi" ? "Mặc định: Classic (/)" : "Default: Classic (/)"}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-[var(--v2-ink-muted)]">
          {lang === "vi"
            ? "Giao diện Classic tại / luôn được giữ làm mặc định cho đến khi có phê duyệt thay thế. Bạn có thể tắt cờ /v2 hoặc quay lại Classic bất kỳ lúc nào mà không mất phiên đăng nhập hay dữ liệu."
            : "Classic UI at / remains the default until explicitly authorized for replacement. Toggle the /v2 feature flag or return to Classic at any moment with zero session or data loss."}
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onSwitchUiVersion("classic")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--v2-border-strong)] px-3.5 py-2 text-xs font-medium text-[var(--v2-ink)] hover:bg-[var(--v2-surface-subtle)]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            {lang === "vi" ? "Quay lại Classic Workspace (/)" : "Fall back to Classic Workspace (/)"}
          </button>
          <button
            type="button"
            onClick={() => onToggleV2Rollout(!v2Enabled)}
            className="rounded-lg border border-[var(--v2-border)] px-3.5 py-2 text-xs font-medium text-[var(--v2-ink-muted)] hover:bg-[var(--v2-surface-subtle)] hover:text-[var(--v2-ink)]"
          >
            {v2Enabled
              ? lang === "vi"
                ? "Tắt cờ Preview /v2 (về Classic)"
                : "Disable /v2 preview flag"
              : lang === "vi"
                ? "Bật lại cờ Preview /v2"
                : "Enable /v2 preview flag"}
          </button>
        </div>
      </section>

      {/* Shared V2.11 Go-Live Center */}
      <SociviV211GoLiveCenterPanel workspaceId={workspaceNamespace || "roar-coffee-pilot"} lang={lang} />

      {/* Shared Security, Backups & Export */}
      <Suspense
        fallback={
          <div className="v2-surface rounded-lg p-6 text-xs text-[var(--v2-ink-subtle)]">
            {lang === "vi" ? "Đang tải cài đặt bảo mật..." : "Loading security & backups..."}
          </div>
        }
      >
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
    </div>
  );
};
