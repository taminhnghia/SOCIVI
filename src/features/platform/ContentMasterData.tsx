/**
 * SOCIVI V2.3.0-rc.1 — Unified Content Hub (MP23).
 * 6 views: List (Table), Kanban, Calendar, Grid (Gallery), Spreadsheet, Timeline.
 * Features:
 * - Canonical lifecycle display (IDEA -> DRAFT -> IN_REVIEW -> APPROVED -> SCHEDULED -> PUBLISHING -> PUBLISHED + exceptions)
 * - Saved filters (localStorage), search, series/campaign/status filters
 * - Bulk approve, bulk archive/restore, duplicate, CSV/JSON export
 * - Content Detail Workspace drawer with VI/EN caption variants, media attachments,
 *   measurable Brand DNA quality scoring, and lifecycle transitions
 * - Clean flat SOCIVI design (zero gradients, unboxed inline status metadata)
 */
import React, { useMemo, useState } from "react";
import {
  Archive,
  CalendarDays,
  Clock,
  Copy,
  Download,
  Grid,
  Kanban,
  List,
  Plus,
  Search,
  Sheet,
  X,
} from "lucide-react";

export interface PlatformContentItem {
  id: string;
  contentCode: string;
  campaign: string;
  series: string;
  pillar: string;
  title: string;
  captionVi: string;
  captionEn: string;
  targetChannels: string[];
  scheduledAt: string | null;
  approvalStatus: "draft" | "pending_approval" | "approved" | "changes_requested";
  publishStatus: string;
  mediaFilenames: string[];
  matchedMediaIds: string[];
  tags?: string[];
  version: number;
  updatedAt: string;
}

type MasterViewMode = "table" | "kanban" | "calendar" | "gallery" | "spreadsheet" | "timeline";

interface QualityResult {
  score: number;
  maxScore: number;
  passedCount: number;
  totalRules: number;
  checks: Array<{ ruleId: string; label: string; passed: boolean; explanation: string }>;
}

const SAVED_FILTERS_KEY = "socivi_v23_saved_filters";

function deriveLifecycleLabel(item: PlatformContentItem): string {
  if (item.tags?.includes("archived")) return "ARCHIVED";
  if (item.tags?.includes("idea") && item.approvalStatus === "draft") return "IDEA";
  if (item.publishStatus === "published") return "PUBLISHED";
  if (item.publishStatus === "failed") return "FAILED";
  if (item.publishStatus === "cancelled") return "CANCELLED";
  if (item.publishStatus === "processing" || item.publishStatus === "queued") return "PUBLISHING";
  if (item.publishStatus === "scheduled") return "SCHEDULED";
  if (item.approvalStatus === "changes_requested") return "NEEDS_REVISION";
  if (item.approvalStatus === "pending_approval") return "IN_REVIEW";
  if (item.approvalStatus === "approved") return "APPROVED";
  return "DRAFT";
}

function lifecycleTextClass(state: string): string {
  switch (state) {
    case "PUBLISHED":
    case "APPROVED":
      return "text-teal-700 font-semibold";
    case "SCHEDULED":
    case "PUBLISHING":
      return "text-[#6366F1] font-semibold";
    case "IN_REVIEW":
      return "text-amber-700 font-semibold";
    case "NEEDS_REVISION":
    case "FAILED":
      return "text-red-700 font-semibold";
    default:
      return "text-slate-600 font-medium";
  }
}

export function ContentMasterData({
  workspaceId,
  items,
  lang,
  initialView = "table",
  onRefresh,
}: {
  workspaceId: string;
  items: PlatformContentItem[];
  lang: "vi" | "en";
  initialView?: MasterViewMode;
  onRefresh: () => void;
}) {
  const [view, setView] = useState<MasterViewMode>(initialView);
  const [query, setQuery] = useState("");
  const [seriesFilter, setSeriesFilter] = useState("");
  const [campaignFilter, setCampaignFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newSeries, setNewSeries] = useState("CJ");
  const [newCaptionVi, setNewCaptionVi] = useState("");
  const [detailItem, setDetailItem] = useState<PlatformContentItem | null>(null);
  const [detailQuality, setDetailQuality] = useState<QualityResult | null>(null);
  const [detailNotice, setDetailNotice] = useState<string | null>(null);
  const [savedFilters, setSavedFilters] = useState<Array<{ name: string; series: string; status: string; query: string }>>(() => {
    try {
      const raw = localStorage.getItem(SAVED_FILTERS_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const seriesList = useMemo(
    () => Array.from(new Set(items.map((i) => i.series).filter(Boolean))),
    [items],
  );
  const campaignList = useMemo(
    () => Array.from(new Set(items.map((i) => i.campaign).filter(Boolean))),
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (seriesFilter && item.series !== seriesFilter) return false;
      if (campaignFilter && item.campaign !== campaignFilter) return false;
      const lifecycle = deriveLifecycleLabel(item);
      if (statusFilter && item.approvalStatus !== statusFilter && lifecycle !== statusFilter) return false;
      if (
        q &&
        !`${item.contentCode} ${item.title} ${item.captionVi} ${item.captionEn} ${item.campaign} ${item.series}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, query, seriesFilter, campaignFilter, statusFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const bulkApprove = async () => {
    if (selectedIds.length === 0) return;
    await fetch("/api/platform/content/bulk-update", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({ ids: selectedIds, approvalStatus: "approved" }),
    });
    setSelectedIds([]);
    onRefresh();
  };

  const bulkArchive = async () => {
    for (const id of selectedIds) {
      await fetch("/api/socivi/v23/content/lifecycle-transition", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
        body: JSON.stringify({ contentId: id, nextLifecycle: "ARCHIVED" }),
      });
    }
    setSelectedIds([]);
    onRefresh();
  };

  const duplicateItem = async (item: PlatformContentItem) => {
    await fetch("/api/platform/content", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({
        contentCode: `${item.contentCode}-COPY`,
        series: item.series,
        campaign: item.campaign,
        title: `${item.title} (Copy)`,
        captionVi: item.captionVi,
        captionEn: item.captionEn,
        targetChannels: item.targetChannels,
      }),
    });
    onRefresh();
  };

  const createItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await fetch("/api/platform/content", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({
        contentCode: newCode.trim() || undefined,
        series: newSeries,
        title: newTitle.trim(),
        captionVi: newCaptionVi,
      }),
    });
    setNewTitle("");
    setNewCode("");
    setNewCaptionVi("");
    setShowCreate(false);
    onRefresh();
  };

  const saveCurrentFilter = () => {
    const label = `${seriesFilter || "All"} · ${statusFilter || "Any"}`;
    const next = [{ name: label, series: seriesFilter, status: statusFilter, query }, ...savedFilters.filter((f) => f.name !== label)].slice(0, 5);
    setSavedFilters(next);
    try {
      localStorage.setItem(SAVED_FILTERS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const openDetail = async (item: PlatformContentItem) => {
    setDetailItem(item);
    setDetailNotice(null);
    setDetailQuality(null);
    try {
      const res = await fetch("/api/socivi/v23/content/quality-score", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
        body: JSON.stringify({
          title: item.title,
          captionVi: item.captionVi,
          captionEn: item.captionEn,
          mediaFilenames: item.mediaFilenames,
          targetChannels: item.targetChannels,
        }),
      });
      if (res.ok) setDetailQuality((await res.json()) as QualityResult);
    } catch {
      // leave null
    }
  };

  const transitionLifecycle = async (item: PlatformContentItem, nextLifecycle: string) => {
    setDetailNotice(null);
    const res = await fetch("/api/socivi/v23/content/lifecycle-transition", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({ contentId: item.id, nextLifecycle }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string; item?: PlatformContentItem };
    if (res.ok && json.ok && json.item) {
      setDetailItem(json.item);
      setDetailNotice(`${lang === "vi" ? "Đã chuyển trạng thái sang" : "Transitioned to"} ${nextLifecycle}`);
      onRefresh();
    } else {
      setDetailNotice(json.error || "Transition not allowed.");
    }
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `socivi-content-${workspaceId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    const headers = ["contentCode", "series", "campaign", "title", "approvalStatus", "publishStatus", "scheduledAt"];
    const rows = filtered.map((i) =>
      headers
        .map((h) => `"${String((i as unknown as Record<string, unknown>)[h] ?? "").replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `socivi-content-${workspaceId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="inline-flex items-center gap-0.5 overflow-x-auto rounded-md bg-slate-100 p-1">
            {[
              { id: "table" as const, label: lang === "vi" ? "Danh sách" : "List", icon: List },
              { id: "kanban" as const, label: "Kanban", icon: Kanban },
              { id: "calendar" as const, label: lang === "vi" ? "Lịch" : "Calendar", icon: CalendarDays },
              { id: "gallery" as const, label: lang === "vi" ? "Lưới" : "Grid", icon: Grid },
              { id: "spreadsheet" as const, label: lang === "vi" ? "Bảng tính" : "Sheet", icon: Sheet },
              { id: "timeline" as const, label: "Timeline", icon: Clock },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    view === tab.id ? "bg-white text-[#101C35] shadow-sm" : "text-slate-600 hover:text-[#101C35]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => void bulkApprove()}
                  className="rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white"
                >
                  {lang === "vi" ? `Duyệt ${selectedIds.length}` : `Approve ${selectedIds.length}`}
                </button>
                <button
                  type="button"
                  onClick={() => void bulkArchive()}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <Archive className="h-3.5 w-3.5" />
                  {lang === "vi" ? "Lưu trữ" : "Archive"}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={exportJson}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> JSON
            </button>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md bg-[#101C35] px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              {lang === "vi" ? "Tạo nội dung" : "New Content"}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === "vi" ? "Tìm theo mã (CJ001), tiêu đề, chiến dịch..." : "Search code, title, campaign..."}
              className="w-full rounded-md border border-slate-200 bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs"
            />
          </div>
          <select
            value={seriesFilter}
            onChange={(e) => setSeriesFilter(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="">{lang === "vi" ? "Tất cả series" : "All series"}</option>
            {seriesList.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="">{lang === "vi" ? "Tất cả chiến dịch" : "All campaigns"}</option>
            {campaignList.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="">{lang === "vi" ? "Tất cả trạng thái" : "All lifecycle states"}</option>
            {["IDEA", "DRAFT", "IN_REVIEW", "NEEDS_REVISION", "APPROVED", "SCHEDULED", "PUBLISHING", "PUBLISHED", "FAILED", "ARCHIVED"].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={saveCurrentFilter}
            className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
          >
            {lang === "vi" ? "Lưu lọc" : "Save filter"}
          </button>
        </div>

        {savedFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            <span>{lang === "vi" ? "Bộ lọc đã lưu:" : "Saved filters:"}</span>
            {savedFilters.map((f) => (
              <button
                key={f.name}
                type="button"
                onClick={() => {
                  setSeriesFilter(f.series);
                  setStatusFilter(f.status);
                  setQuery(f.query);
                }}
                className="font-medium text-[#6366F1] hover:underline"
              >
                {f.name}
              </button>
            ))}
          </div>
        )}

        {showCreate && (
          <form onSubmit={createItem} className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 md:grid-cols-4">
            <input
              type="text"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="Code (e.g. CJ002)"
              className="rounded-md border border-slate-200 px-2.5 py-2 text-xs"
            />
            <input
              type="text"
              value={newSeries}
              onChange={(e) => setNewSeries(e.target.value)}
              placeholder="Series (CJ, NX...)"
              className="rounded-md border border-slate-200 px-2.5 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={lang === "vi" ? "Tiêu đề bài viết *" : "Post title *"}
              className="rounded-md border border-slate-200 px-2.5 py-2 text-xs md:col-span-2"
            />
            <input
              type="text"
              value={newCaptionVi}
              onChange={(e) => setNewCaptionVi(e.target.value)}
              placeholder="Caption VI"
              className="rounded-md border border-slate-200 px-2.5 py-2 text-xs md:col-span-3"
            />
            <button type="submit" className="rounded-md bg-[#101C35] px-3 py-2 text-xs font-medium text-white">
              {lang === "vi" ? "Lưu bài" : "Save Item"}
            </button>
          </form>
        )}
      </div>

      {/* LIST / TABLE & SPREADSHEET VIEWS */}
      {(view === "table" || view === "spreadsheet") && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-slate-600">
                <th className="w-8 p-2.5" />
                <th className="p-2.5 font-medium">Code</th>
                <th className="p-2.5 font-medium">{lang === "vi" ? "Tiêu đề" : "Title"}</th>
                <th className="p-2.5 font-medium">Series</th>
                {view === "spreadsheet" && <th className="p-2.5 font-medium">Campaign</th>}
                {view === "spreadsheet" && <th className="p-2.5 font-medium">Scheduled</th>}
                <th className="p-2.5 font-medium">Channels</th>
                <th className="p-2.5 font-medium">Lifecycle</th>
                <th className="p-2.5 font-medium text-right">Media</th>
                <th className="p-2.5 font-medium text-right">Ver</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => {
                const lifecycle = deriveLifecycleLabel(item);
                return (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="p-2.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleSelect(item.id)}
                      />
                    </td>
                    <td className="p-2.5 font-mono font-semibold text-[#101C35]">
                      <button type="button" onClick={() => void openDetail(item)} className="hover:text-[#6366F1] hover:underline">
                        {item.contentCode}
                      </button>
                    </td>
                    <td className="p-2.5">
                      <button type="button" onClick={() => void openDetail(item)} className="text-left">
                        <div className="font-medium text-[#101C35]">{item.title}</div>
                        <div className="line-clamp-1 text-[11px] text-slate-500">{item.captionVi}</div>
                      </button>
                    </td>
                    <td className="p-2.5 font-mono text-slate-600">{item.series || "—"}</td>
                    {view === "spreadsheet" && <td className="p-2.5 text-slate-600">{item.campaign || "—"}</td>}
                    {view === "spreadsheet" && (
                      <td className="p-2.5 font-mono tabular-nums text-slate-600">
                        {item.scheduledAt ? item.scheduledAt.slice(0, 10) : "TBD"}
                      </td>
                    )}
                    <td className="p-2.5 text-slate-600">{item.targetChannels.join(", ")}</td>
                    <td className={`p-2.5 font-mono text-[11px] ${lifecycleTextClass(lifecycle)}`}>{lifecycle}</td>
                    <td className="p-2.5 text-right font-mono tabular-nums text-slate-600">
                      {item.matchedMediaIds.length}/{item.mediaFilenames.length}
                    </td>
                    <td className="p-2.5 text-right font-mono tabular-nums text-slate-500">v{item.version}</td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={view === "spreadsheet" ? 10 : 8} className="p-8 text-center text-slate-500">
                    {lang === "vi" ? "Không tìm thấy nội dung phù hợp." : "No matching content items."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* KANBAN VIEW */}
      {view === "kanban" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          {["DRAFT", "IN_REVIEW", "APPROVED", "SCHEDULED", "PUBLISHED"].map((col) => {
            const colItems = filtered.filter((i) => deriveLifecycleLabel(i) === col);
            return (
              <div key={col} className="space-y-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
                <div className="flex items-center justify-between text-xs font-semibold text-[#101C35]">
                  <span>{col}</span>
                  <span className="font-mono tabular-nums text-slate-500">{colItems.length}</span>
                </div>
                {colItems.map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => void openDetail(i)}
                    className="w-full space-y-1 rounded-md border border-slate-200 bg-white p-3 text-left text-xs hover:bg-slate-50"
                  >
                    <div className="font-mono font-semibold text-[#6366F1]">{i.contentCode}</div>
                    <div className="font-medium text-[#101C35]">{i.title}</div>
                    <div className="text-[11px] text-slate-500">{i.targetChannels.join(" · ")}</div>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* GRID / GALLERY VIEW (Flat Navy surface — zero gradients) */}
      {view === "gallery" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const lifecycle = deriveLifecycleLabel(item);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => void openDetail(item)}
                className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 text-left text-xs hover:bg-slate-50"
              >
                <div className="flex h-24 flex-col justify-between rounded-md bg-[#101C35] p-3 text-white">
                  <span className="font-mono text-[11px] text-[#2DD4BF]">
                    {item.contentCode} · {item.series || "GENERAL"}
                  </span>
                  <span className="line-clamp-2 font-semibold">{item.title}</span>
                </div>
                <p className="line-clamp-2 text-slate-600">{item.captionVi || item.captionEn}</p>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className={lifecycleTextClass(lifecycle)}>{lifecycle}</span>
                  <span className="font-mono tabular-nums">v{item.version}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* CALENDAR / TIMELINE VIEW */}
      {(view === "calendar" || view === "timeline") && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
          {filtered.map((item) => {
            const lifecycle = deriveLifecycleLabel(item);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => void openDetail(item)}
                className="flex w-full flex-col justify-between gap-2 rounded-md border border-slate-100 p-3 text-left text-xs hover:bg-slate-50 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="shrink-0 rounded bg-[#F8FAFC] px-2 py-1 font-mono font-semibold tabular-nums text-[#101C35]">
                    {item.scheduledAt ? item.scheduledAt.slice(0, 10) : "TBD"}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[#101C35]">
                      {item.contentCode} — {item.title}
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      {item.campaign} · {item.targetChannels.join(", ")}
                    </div>
                  </div>
                </div>
                <span className={`font-mono text-[11px] ${lifecycleTextClass(lifecycle)}`}>{lifecycle}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* CONTENT DETAIL WORKSPACE DRAWER */}
      {detailItem && (
        <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200 bg-white" role="dialog" aria-modal="true">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div className="min-w-0">
              <div className="font-mono text-xs font-semibold text-[#6366F1]">
                {detailItem.contentCode} · v{detailItem.version} · {deriveLifecycleLabel(detailItem)}
              </div>
              <h3 className="truncate text-sm font-semibold text-[#101C35]">{detailItem.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => setDetailItem(null)}
              className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Close detail"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
            {detailNotice && (
              <div className="rounded-md border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#101C35]">
                {detailNotice}
              </div>
            )}
            <div className="space-y-1.5">
              <div className="font-semibold text-[#101C35]">Caption (VI)</div>
              <p className="whitespace-pre-wrap rounded-md border border-slate-200 bg-[#F8FAFC] p-3 text-slate-700">
                {detailItem.captionVi || "—"}
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="font-semibold text-[#101C35]">Caption (EN)</div>
              <p className="whitespace-pre-wrap rounded-md border border-slate-200 bg-[#F8FAFC] p-3 text-slate-700">
                {detailItem.captionEn || "—"}
              </p>
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-[#101C35]">
                Media ({detailItem.matchedMediaIds.length}/{detailItem.mediaFilenames.length})
              </div>
              <div className="text-slate-600">{detailItem.mediaFilenames.join(" · ") || "—"}</div>
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-[#101C35]">Channels</div>
              <div className="text-slate-600">{detailItem.targetChannels.join(" · ") || "—"}</div>
            </div>
            <div className="space-y-2 border-t border-slate-200 pt-4">
              <div className="font-semibold text-[#101C35]">
                {lang === "vi" ? "Chuyển trạng thái vòng đời" : "Lifecycle actions"}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {["DRAFT", "IN_REVIEW", "APPROVED", "NEEDS_REVISION", "SCHEDULED", "ARCHIVED"].map((next) => (
                  <button
                    key={next}
                    type="button"
                    onClick={() => void transitionLifecycle(detailItem, next)}
                    className="rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-[#101C35] hover:bg-slate-50"
                  >
                    {next}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void duplicateItem(detailItem)}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-[#6366F1] hover:bg-slate-50"
                >
                  <Copy className="h-3 w-3" /> Duplicate
                </button>
              </div>
            </div>
            {detailQuality && (
              <div className="space-y-2 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between font-semibold text-[#101C35]">
                  <span>{lang === "vi" ? "Kiểm tra quy tắc Brand DNA" : "Measurable Brand DNA Score"}</span>
                  <span className="font-mono tabular-nums">
                    {detailQuality.score}/{detailQuality.maxScore}
                  </span>
                </div>
                <ul className="space-y-1 text-[11px] text-slate-600">
                  {detailQuality.checks.map((c) => (
                    <li key={c.ruleId}>
                      <span className={c.passed ? "font-semibold text-teal-700" : "font-semibold text-amber-700"}>
                        {c.passed ? "PASS" : "CHECK"}
                      </span>{" "}
                      {c.label}: {c.explanation}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
