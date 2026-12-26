/**
 * SOCIVI V2 (MP162) — Reusable Design System Primitives.
 * Enforces flat single-elevation surfaces, zero-pill static metadata,
 * WCAG AA light/dark contrast, keyboard Escape handling, and tabular numerals.
 */
import React, { useEffect, useId } from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

export const v2BtnPrimary =
  "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors";

export const v2BtnSecondary =
  "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[var(--v2-border-strong)] bg-[var(--v2-surface)] px-3.5 py-2 text-xs font-medium text-[var(--v2-ink)] hover:bg-[var(--v2-surface-subtle)] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors";

export const v2BtnGhost =
  "inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--v2-ink-muted)] hover:bg-[var(--v2-surface-subtle)] hover:text-[var(--v2-ink)] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors";

export const v2BtnDanger =
  "inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-[var(--v2-danger-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--v2-danger)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 transition-opacity";

export const V2PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  meta?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, meta, actions }) => (
  <div className="flex flex-wrap items-end justify-between gap-4">
    <div className="min-w-0 space-y-1">
      {meta && <div className="text-xs font-medium text-[var(--v2-ink-subtle)]">{meta}</div>}
      <h1 className="text-2xl font-semibold tracking-tight text-[var(--v2-ink)]">{title}</h1>
      {subtitle && <p className="max-w-3xl text-sm text-[var(--v2-ink-muted)]">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

export const V2Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  padding?: "none" | "sm" | "md" | "lg";
}> = ({ children, className = "", padding = "md" }) => {
  const padMap = { none: "", sm: "p-4", md: "p-5", lg: "p-6" };
  return <section className={`v2-surface rounded-lg ${padMap[padding]} ${className}`}>{children}</section>;
};

export const V2StatCard: React.FC<{
  label: string;
  value: string | number;
  detail?: string;
  tone?: "default" | "accent" | "teal" | "warning" | "danger";
  onClick?: () => void;
}> = ({ label, value, detail, tone = "default", onClick }) => {
  const valueTone =
    tone === "accent"
      ? "text-[#6366F1] dark:text-[#818CF8]"
      : tone === "teal"
        ? "text-[var(--v2-teal)]"
        : tone === "warning"
          ? "text-[var(--v2-warning)]"
          : tone === "danger"
            ? "text-[var(--v2-danger)]"
            : "text-[var(--v2-ink)]";

  const inner = (
    <>
      <div className="text-xs font-medium text-[var(--v2-ink-muted)]">{label}</div>
      <div className={`mt-2 font-mono text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums ${valueTone}`}>
        {value}
      </div>
      {detail && <div className="mt-1.5 text-xs text-[var(--v2-ink-subtle)]">{detail}</div>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="v2-surface w-full rounded-lg p-5 text-left transition-colors hover:border-[#6366F1]/50"
      >
        {inner}
      </button>
    );
  }
  return <div className="v2-surface rounded-lg p-5">{inner}</div>;
};

export interface V2TabOption<T extends string> {
  id: T;
  label: string;
  count?: number;
}

export function V2SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = "View switcher",
}: {
  options: readonly V2TabOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex max-w-full items-center gap-1 overflow-x-auto no-scrollbar rounded-lg border v2-hairline bg-[var(--v2-surface-subtle)] p-1"
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              active
                ? "bg-[var(--v2-surface)] text-[var(--v2-ink)] font-semibold"
                : "text-[var(--v2-ink-muted)] hover:text-[var(--v2-ink)]"
            }`}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span className="font-mono text-[11px] text-[var(--v2-ink-subtle)] tabular-nums">{opt.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export const V2StatusText: React.FC<{
  label: string;
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
}> = ({ label, tone = "neutral" }) => {
  const cls =
    tone === "accent"
      ? "text-[#6366F1] dark:text-[#818CF8]"
      : tone === "success"
        ? "text-[var(--v2-success)]"
        : tone === "warning"
          ? "text-[var(--v2-warning)]"
          : tone === "danger"
            ? "text-[var(--v2-danger)]"
            : "text-[var(--v2-ink-muted)]";
  return <span className={`font-mono text-[11px] font-semibold ${cls}`}>{label}</span>;
};

export const V2EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
    {icon && <div className="mb-3 text-[var(--v2-ink-subtle)]">{icon}</div>}
    <h3 className="text-sm font-semibold text-[var(--v2-ink)]">{title}</h3>
    <p className="mt-1 max-w-md text-xs leading-relaxed text-[var(--v2-ink-muted)]">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const V2LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-3 p-5" aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="v2-skeleton h-10 w-full rounded-md" />
    ))}
  </div>
);

export const V2Banner: React.FC<{
  tone: "error" | "warning" | "success" | "info";
  title?: string;
  message: string;
  action?: React.ReactNode;
}> = ({ tone, title, message, action }) => {
  const styleMap = {
    error: "border-rose-300 dark:border-rose-900 bg-[var(--v2-danger-soft)] text-[var(--v2-danger)]",
    warning: "border-amber-300 dark:border-amber-900 bg-[var(--v2-warning-soft)] text-[var(--v2-warning)]",
    success: "border-emerald-300 dark:border-emerald-900 bg-[var(--v2-success-soft)] text-[var(--v2-success)]",
    info: "border-indigo-300 dark:border-indigo-900 bg-[var(--v2-accent-soft)] text-[#4338CA] dark:text-[#A5B4FC]",
  };
  const Icon =
    tone === "error" || tone === "warning" ? AlertTriangle : tone === "success" ? CheckCircle2 : Info;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border px-4 py-3 text-xs ${styleMap[tone]}`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 space-y-0.5">
          {title && <div className="font-semibold">{title}</div>}
          <div className="leading-relaxed">{message}</div>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};

export const V2Field: React.FC<{
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}> = ({ label, hint, error, children }) => (
  <div className="space-y-1.5">
    <label className="block text-xs font-medium text-[var(--v2-ink-muted)]">{label}</label>
    {children}
    {error ? (
      <p className="text-[11px] text-[var(--v2-danger)]">{error}</p>
    ) : hint ? (
      <p className="text-[11px] text-[var(--v2-ink-subtle)]">{hint}</p>
    ) : null}
  </div>
);

export const V2ProgressBar: React.FC<{ valuePct: number; label?: string; tone?: "accent" | "teal" | "warning" | "danger" }> = ({
  valuePct,
  label,
  tone = "accent",
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(valuePct)));
  const fill =
    tone === "teal"
      ? "bg-[#2DD4BF]"
      : tone === "warning"
        ? "bg-amber-500"
        : tone === "danger"
          ? "bg-rose-600"
          : "bg-[#6366F1]";
  return (
    <div className="space-y-1">
      {label && (
        <div className="flex items-center justify-between text-[11px] text-[var(--v2-ink-subtle)]">
          <span>{label}</span>
          <span className="font-mono tabular-nums">{clamped}%</span>
        </div>
      )}
      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--v2-surface-subtle)]">
        <div className={`h-full rounded-full transition-transform ${fill}`} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
};

export const V2Modal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, title, onClose, children, footer, maxWidthClass = "max-w-xl" }) => {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/60" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`v2-surface relative z-10 flex max-h-[90vh] w-full flex-col rounded-lg overflow-hidden ${maxWidthClass}`}
      >
        <div className="flex items-center justify-between border-b v2-hairline px-5 py-3.5">
          <h2 id={titleId} className="text-sm font-semibold text-[var(--v2-ink)]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-[var(--v2-ink-muted)] hover:bg-[var(--v2-surface-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t v2-hairline bg-[var(--v2-surface-subtle)] px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const V2Drawer: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, title, subtitle, onClose, children, footer }) => {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-950/50" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="v2-surface relative z-10 flex h-full w-full max-w-lg flex-col border-l v2-hairline"
      >
        <div className="flex items-start justify-between gap-3 border-b v2-hairline px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-sm font-semibold text-[var(--v2-ink)]">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 truncate text-xs text-[var(--v2-ink-subtle)]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-[var(--v2-ink-muted)] hover:bg-[var(--v2-surface-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t v2-hairline bg-[var(--v2-surface-subtle)] px-5 py-3">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );
};

export const V2ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, description, confirmLabel, cancelLabel, destructive = false, onConfirm, onCancel }) => (
  <V2Modal
    open={open}
    title={title}
    onClose={onCancel}
    maxWidthClass="max-w-md"
    footer={
      <>
        <button type="button" onClick={onCancel} className={v2BtnSecondary}>
          {cancelLabel}
        </button>
        <button type="button" onClick={onConfirm} className={destructive ? v2BtnDanger : v2BtnPrimary}>
          {confirmLabel}
        </button>
      </>
    }
  >
    <p className="text-sm leading-relaxed text-[var(--v2-ink-muted)]">{description}</p>
  </V2Modal>
);
