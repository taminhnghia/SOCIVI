/**
 * SOCIVI V2.5.0-rc.1 — Unified Reusable Design System Primitives (MP43).
 * Flat design, zero gradients, 8px spacing scale, WCAG-AA semantic tokens, keyboard focus rings.
 */
import React from "react";
import { AlertTriangle, CheckCircle2, Info, RefreshCw, X } from "lucide-react";

export type SociviButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "danger";

export interface SociviButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: SociviButtonVariant;
  size?: "sm" | "md";
}

export function SociviButton({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: SociviButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-md font-medium transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed";
  const sizing = size === "sm" ? "px-3 py-1.5 text-xs min-h-[34px]" : "px-4 py-2 text-xs sm:text-sm min-h-[40px]";
  const styles: Record<SociviButtonVariant, string> = {
    primary: "bg-[#101C35] text-white hover:bg-[#1E293B] dark:bg-[#2DD4BF] dark:text-[#101C35] dark:hover:bg-[#14B8A6]",
    accent: "bg-[#2DD4BF] text-[#101C35] hover:bg-[#14B8A6]",
    secondary:
      "border border-[var(--socivi-border-strong)] bg-[var(--socivi-surface)] text-[var(--socivi-text)] hover:bg-[var(--socivi-surface-muted)]",
    ghost: "text-[var(--socivi-text-muted)] hover:bg-[var(--socivi-surface-muted)] hover:text-[var(--socivi-text)]",
    danger: "bg-[#DC2626] text-white hover:bg-[#B91C1C]",
  };
  return <button type={type} className={`${base} ${sizing} ${styles[variant]} ${className}`} {...props} />;
}

export function SociviCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`socivi-panel rounded-lg p-4 sm:p-6 ${className}`}>{children}</div>;
}

export function SociviSectionHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--socivi-border)] pb-4">
      <div className="min-w-0 space-y-1">
        {kicker && <p className="text-[11px] font-semibold tracking-wide text-[#6366F1]">{kicker}</p>}
        <h2 className="text-base font-semibold tracking-tight text-[var(--socivi-text)] sm:text-lg">{title}</h2>
        {description && <p className="max-w-2xl text-xs leading-relaxed text-[var(--socivi-text-muted)]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function SociviEmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-lg border border-dashed border-[var(--socivi-border-strong)] bg-[var(--socivi-surface)] px-6 py-10 text-center">
      <h3 className="text-sm font-semibold text-[var(--socivi-text)]">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--socivi-text-muted)]">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-4">
          <SociviButton variant="primary" size="sm" onClick={onAction}>
            {actionLabel}
          </SociviButton>
        </div>
      )}
    </div>
  );
}

export function SociviErrorState({
  message,
  retryLabel = "Retry",
  onRetry,
}: {
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DC2626]/30 bg-[var(--socivi-danger-bg)] px-4 py-3 text-xs text-[var(--socivi-danger)]"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <SociviButton variant="secondary" size="sm" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{retryLabel}</span>
        </SociviButton>
      )}
    </div>
  );
}

export function SociviSkeleton({ rows = 3, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={`space-y-2.5 ${className}`} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-10 w-full animate-pulse rounded-md bg-[var(--socivi-surface-muted)]"
        />
      ))}
    </div>
  );
}

export function SociviToast({
  kind = "info",
  message,
  onDismiss,
}: {
  kind?: "success" | "warning" | "error" | "info";
  message: string;
  onDismiss?: () => void;
}) {
  const map = {
    success: { icon: CheckCircle2, cls: "border-[#16A34A]/35 bg-[var(--socivi-success-bg)] text-[var(--socivi-success)]" },
    warning: { icon: AlertTriangle, cls: "border-[#D97706]/35 bg-[var(--socivi-warning-bg)] text-[var(--socivi-warning)]" },
    error: { icon: AlertTriangle, cls: "border-[#DC2626]/35 bg-[var(--socivi-danger-bg)] text-[var(--socivi-danger)]" },
    info: { icon: Info, cls: "border-[#6366F1]/35 bg-[var(--socivi-info-bg)] text-[var(--socivi-info)]" },
  }[kind];
  const Icon = map.icon;
  return (
    <div role="status" className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 text-xs ${map.cls}`}>
      <div className="flex items-center gap-2 min-w-0">
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{message}</span>
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="shrink-0 opacity-75 hover:opacity-100">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
