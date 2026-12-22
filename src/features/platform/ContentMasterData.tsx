/**
 * SocialFlow SF-MP02 — Content Master Data.
 * 5 views: Table, Calendar, Kanban, Gallery, Timeline.
 * Supports search, series/status filters, bulk approve, quick create, CSV/JSON export, version count.
 */
import React, { useMemo, useState } from "react";
import { CalendarDays, Download, Grid, Kanban, List, Plus, Search, Clock } from "lucide-react";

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
  version: number;
  updatedAt: string;
}

type MasterViewMode = "table" | "calendar" | "kanban" | "gallery" | "timeline";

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
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newSeries, setNewSeries] = useState("CJ");
  const [newCaptionVi, setNewCaptionVi] = useState("");

  const seriesList = useMemo(
    () => Array.from(new Set(items.map((i) => i.series).filter(Boolean))),
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (seriesFilter && item.series !== seriesFilter) return false;
      if (statusFilter && item.approvalStatus !== statusFilter) return false;
      if (
        q &&
        !`${item.contentCode} ${item.title} ${item.captionVi} ${item.campaign} ${item.series}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, query, seriesFilter, statusFilter]);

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

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `socialflow-content-${workspaceId}.json`;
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
    a.download = `socialflow-content-${workspaceId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusTone: Record<string, string> = {
    approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
    pending_approval: "bg-amber-50 text-amber-700 border-amber-200",
    changes_requested: "bg-rose-50 text-rose-700 border-rose-200",
    draft: "bg-slate-100 text-slate-600 border-slate-200",
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {[
              { id: "table" as const, label: "Table", icon: List },
              { id: "calendar" as const, label: "Calendar", icon: CalendarDays },
              { id: "kanban" as const, label: "Kanban", icon: Kanban },
              { id: "gallery" as const, label: "Gallery", icon: Grid },
              { id: "timeline" as const, label: "Timeline", icon: Clock },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap ${
                    view === tab.id ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => void bulkApprove()}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white"
              >
                {lang === "vi" ? `Duyệt ${selectedIds.length} mục` : `Approve ${selectedIds.length}`}
              </button>
            )}
            <button
              type="button"
              onClick={exportCsv}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={exportJson}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> JSON
            </button>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              {lang === "vi" ? "Tạo nội dung" : "New Content"}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === "vi" ? "Tìm theo mã (CJ001), tiêu đề, chiến dịch..." : "Search code, title, campaign..."}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50"
            />
          </div>
          <select
            value={seriesFilter}
            onChange={(e) => setSeriesFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
          >
            <option value="">{lang === "vi" ? "Tất cả series" : "All series"}</option>
            {seriesList.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
          >
            <option value="">{lang === "vi" ? "Tất cả trạng thái" : "All statuses"}</option>
            <option value="draft">Draft</option>
            <option value="pending_approval">Pending Approval</option>
            <option value="approved">Approved</option>
            <option value="changes_requested">Changes Requested</option>
          </select>
        </div>

        {showCreate && (
          <form onSubmit={createItem} className="grid grid-cols-1 md:grid-cols-4 gap-2 pt-3 border-t border-slate-100">
            <input
              type="text"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="Code (e.g. CJ002)"
              className="px-2.5 py-2 text-xs rounded-lg border border-slate-200"
            />
            <input
              type="text"
              value={newSeries}
              onChange={(e) => setNewSeries(e.target.value)}
              placeholder="Series (CJ, RWM...)"
              className="px-2.5 py-2 text-xs rounded-lg border border-slate-200"
            />
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={lang === "vi" ? "Tiêu đề bài viết *" : "Post title *"}
              className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 md:col-span-2"
            />
            <input
              type="text"
              value={newCaptionVi}
              onChange={(e) => setNewCaptionVi(e.target.value)}
              placeholder="Caption VI"
              className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 md:col-span-3"
            />
            <button type="submit" className="px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white">
              {lang === "vi" ? "Lưu bài" : "Save Item"}
            </button>
          </form>
        )}
      </div>

      {/* Views */}
      {view === "table" && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-500">
                <th className="p-3 w-8" />
                <th className="p-3 font-semibold">Code</th>
                <th className="p-3 font-semibold">{lang === "vi" ? "Tiêu đề" : "Title"}</th>
                <th className="p-3 font-semibold">Series</th>
                <th className="p-3 font-semibold">Channels</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold">Media</th>
                <th className="p-3 font-semibold text-right">Ver</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => toggleSelect(item.id)}
                    />
                  </td>
                  <td className="p-3 font-mono font-bold text-slate-900">{item.contentCode}</td>
                  <td className="p-3">
                    <div className="font-semibold text-slate-900">{item.title}</div>
                    <div className="text-[11px] text-slate-500 line-clamp-1">{item.captionVi}</div>
                  </td>
                  <td className="p-3 font-mono text-slate-600">{item.series || "—"}</td>
                  <td className="p-3 text-slate-600">{item.targetChannels.join(", ")}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${statusTone[item.approvalStatus] || statusTone.draft}`}>
                      {item.approvalStatus}
                    </span>
                  </td>
                  <td className="p-3 text-slate-600">{item.matchedMediaIds.length}/{item.mediaFilenames.length}</td>
                  <td className="p-3 text-right font-mono text-slate-500">v{item.version}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    {lang === "vi" ? "Không tìm thấy nội dung phù hợp." : "No matching content items."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {view === "kanban" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {(["draft", "pending_approval", "approved", "changes_requested"] as const).map((col) => {
            const colItems = filtered.filter((i) => i.approvalStatus === col);
            return (
              <div key={col} className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span className="uppercase">{col.replace("_", " ")}</span>
                  <span className="font-mono text-slate-500">{colItems.length}</span>
                </div>
                {colItems.map((i) => (
                  <div key={i.id} className="bg-white border border-slate-200 rounded-xl p-3 space-y-1 text-xs">
                    <div className="font-mono font-bold text-blue-700">{i.contentCode}</div>
                    <div className="font-semibold text-slate-900">{i.title}</div>
                    <div className="text-[11px] text-slate-500">{i.targetChannels.join(" · ")}</div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {view === "gallery" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <div key={item.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
              <div className="h-24 rounded-xl bg-gradient-to-br from-slate-800 to-slate-600 text-white p-3 flex flex-col justify-between">
                <span className="font-mono text-[11px] opacity-80">{item.contentCode} · {item.series || "GENERAL"}</span>
                <span className="font-semibold line-clamp-2">{item.title}</span>
              </div>
              <p className="text-slate-600 line-clamp-2">{item.captionVi || item.captionEn}</p>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{item.targetChannels.join(", ")}</span>
                <span className="font-mono">v{item.version}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {(view === "calendar" || view === "timeline") && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
          {filtered.map((item) => (
            <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-slate-100 hover:bg-slate-50 text-xs">
              <div className="flex items-center gap-3 min-w-0">
                <div className="px-2 py-1 rounded bg-blue-50 text-blue-700 font-mono font-bold shrink-0">
                  {item.scheduledAt ? item.scheduledAt.slice(0, 10) : "TBD"}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">
                    {item.contentCode} — {item.title}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {item.campaign} · {item.targetChannels.join(", ")}
                  </div>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold self-start sm:self-center ${statusTone[item.approvalStatus] || statusTone.draft}`}>
                {item.approvalStatus}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
