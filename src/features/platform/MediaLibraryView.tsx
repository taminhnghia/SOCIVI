/**
 * SocialFlow SF-MP02 — Media Library.
 * Brand folders, tags, search, aspect ratio check, watermark preset, quota bar, usage count.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Image, Plus, Search, Video, Music } from "lucide-react";

interface MediaAsset {
  assetId: string;
  folder: string;
  filename: string;
  mediaType: "image" | "video" | "audio";
  sizeBytes: number;
  aspectRatio: string;
  tags: string[];
  watermarkPreset?: string;
  usedByContentIds: string[];
  createdAt: string;
}

export function MediaLibraryView({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [usedBytes, setUsedBytes] = useState(0);
  const [quotaBytes, setQuotaBytes] = useState(1);
  const [search, setSearch] = useState("");
  const [filename, setFilename] = useState("");
  const [folder, setFolder] = useState("Campaigns");
  const [aspectRatio, setAspectRatio] = useState("4:5");
  const [tags, setTags] = useState("roar,brand");
  const [watermarkPreset, setWatermarkPreset] = useState("bottom-right-light");

  const loadMedia = useCallback(async () => {
    const q = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : "";
    const res = await fetch(`/api/platform/media${q}`, { headers: { "x-workspace-id": workspaceId } });
    const json = (await res.json()) as { assets?: MediaAsset[]; usedBytes?: number; quotaBytes?: number };
    setAssets(json.assets ?? []);
    setUsedBytes(json.usedBytes ?? 0);
    setQuotaBytes(Math.max(1, json.quotaBytes ?? 500_000_000));
  }, [workspaceId, search]);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  const addAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!filename.trim()) return;
    await fetch("/api/platform/media", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({
        filename: filename.trim(),
        folder,
        aspectRatio,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        watermarkPreset,
        sizeBytes: 380_000,
      }),
    });
    setFilename("");
    await loadMedia();
  };

  const pct = Math.min(100, Math.round((usedBytes / quotaBytes) * 100));

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {lang === "vi" ? "Thư viện Media & Watermark" : "Media Library & Quota"}
            </h3>
            <p className="text-xs text-slate-500">
              {(usedBytes / 1_000_000).toFixed(2)} MB / {(quotaBytes / 1_000_000).toFixed(0)} MB ({pct}%)
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === "vi" ? "Tìm tên file, folder, tag..." : "Search filename, folder, tag..."}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50"
            />
          </div>
        </div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full bg-blue-600 rounded-full" style={{ width: `${Math.max(pct, 2)}%` }} />
        </div>

        <form onSubmit={addAsset} className="grid grid-cols-1 md:grid-cols-6 gap-2 pt-3 border-t border-slate-100">
          <input
            type="text"
            required
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            placeholder="CJ002_hero.jpg"
            className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 md:col-span-2"
          />
          <input
            type="text"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="Folder"
            className="px-2.5 py-2 text-xs rounded-lg border border-slate-200"
          />
          <select
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value)}
            className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white"
          >
            <option value="1:1">1:1</option>
            <option value="4:5">4:5</option>
            <option value="9:16">9:16</option>
            <option value="16:9">16:9</option>
          </select>
          <input
            type="text"
            value={watermarkPreset}
            onChange={(e) => setWatermarkPreset(e.target.value)}
            placeholder="Watermark"
            className="px-2.5 py-2 text-xs rounded-lg border border-slate-200"
          />
          <button
            type="submit"
            className="px-3 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            {lang === "vi" ? "Thêm" : "Add"}
          </button>
          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Tags (comma-separated)"
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 md:col-span-6"
          />
        </form>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {assets.map((asset) => {
          const Icon = asset.mediaType === "video" ? Video : asset.mediaType === "audio" ? Music : Image;
          return (
            <div key={asset.assetId} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="p-2 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono font-bold text-slate-900 truncate">{asset.filename}</div>
                    <div className="text-[11px] text-slate-500">{asset.folder}</div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[10px] text-slate-700">
                  {asset.aspectRatio}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{(asset.sizeBytes / 1024).toFixed(0)} KB</span>
                <span>Used by {asset.usedByContentIds.length} item(s)</span>
              </div>
              {asset.tags.length > 0 && (
                <div className="text-[11px] text-blue-700 truncate">#{asset.tags.join(" #")}</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
