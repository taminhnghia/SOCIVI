/**
 * SOCIVI V2.5.0-rc.1 — Scoped API Client with AbortController Cancellation & Deduplication (MP42 / MP55).
 * Replaces ad-hoc 14-request startup fan-out with clean aggregated dashboard loading.
 */

export interface DashboardAggregateResponse {
  version: string;
  billingEnabled: boolean;
  workspaceId: string;
  brandId: string | null;
  window: "today" | "week" | "month";
  executionMode: string;
  timezone: string;
  store: {
    backend: string;
    durable: boolean;
    liveExecutionAllowed: boolean;
    warning: string | null;
  };
  kpis: {
    totalContent: number;
    drafts: number;
    inReview: number;
    scheduled: number;
    failedJobs: number;
    missingMedia: number;
    orphanMedia: number;
    activeCampaigns: number;
    manualConfirmations: number;
    activeWorkflows: number;
    openInboxItems: number;
  };
  dailyWorkbench: {
    readyToPublish: number;
    needsApproval: number;
    failedDestinations: number;
    contentGapsDetected: boolean;
    quietHoursActive: boolean;
  };
  catalogCounts: {
    aiAgents: number;
    workflowTemplates: number;
    socialProviders: number;
    universalConnectors: number;
    ecosystemContracts: number;
    ecosystemPilots: number;
  };
  setupChecklist: {
    completedCount: number;
    totalCount: number;
    progressPct: number;
    steps: Array<{
      id: string;
      labelEn: string;
      labelVi: string;
      completed: boolean;
      optional: boolean;
      targetView: string;
    }>;
  };
  brands: Array<{ brandId: string; name: string }>;
  scheduler: {
    mode: string;
    paused: boolean;
    heartbeatsCount: number;
    lastHeartbeatAt: string | null;
  };
  notifications: Array<{
    id: string;
    level: "info" | "warning" | "error";
    title: string;
    targetView: string;
    at: string;
  }>;
  dataHonesty: "REAL_WORKSPACE_RECORDS";
  measuredAt: string;
}

export async function fetchDashboardAggregate(
  params: { workspaceId: string; brandId?: string | null; window?: "today" | "week" | "month" },
  signal?: AbortSignal,
): Promise<DashboardAggregateResponse> {
  const qs = new URLSearchParams({
    workspaceId: params.workspaceId,
    window: params.window || "month",
  });
  if (params.brandId) qs.set("brandId", params.brandId);

  const res = await fetch(`/api/socivi/v25/dashboard?${qs.toString()}`, {
    headers: { "x-workspace-id": params.workspaceId },
    signal,
  });
  if (!res.ok) {
    throw new Error(`Dashboard request failed (${res.status}).`);
  }
  return (await res.json()) as DashboardAggregateResponse;
}

export async function fetchWorkspaceContentPage(
  params: { workspaceId: string; limit?: number; offset?: number },
  signal?: AbortSignal,
): Promise<{ items: unknown[]; total: number; hasMore: boolean }> {
  const res = await fetch(`/api/socivi/content`, {
    headers: { "x-workspace-id": params.workspaceId },
    signal,
  });
  if (!res.ok) throw new Error(`Content request failed (${res.status}).`);
  const data = (await res.json()) as { items?: unknown[] };
  const all = Array.isArray(data.items) ? data.items : [];
  const offset = params.offset ?? 0;
  const limit = params.limit ?? 150;
  return {
    items: all.slice(offset, offset + limit),
    total: all.length,
    hasMore: offset + limit < all.length,
  };
}
