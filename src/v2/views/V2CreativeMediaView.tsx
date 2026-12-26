/**
 * SOCIVI V2 (/v2/create & /v2/media) — MP172 Real Binary Media Library & Creative Studio.
 * - Canvas Designer exports real PNG bytes directly to /api/socivi/v212/media/upload.
 * - Media Library performs real binary upload with magic-byte checks, SHA-256 verification,
 *   image/video/audio preview, download, rename/folder/tags editing, delete confirm, and retry.
 * - Honestly discloses LOCAL_DEMO server disk mode vs unconfigured cloud adapters (R2/S3/Firebase).
 */
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Edit3,
  Eye,
  EyeOff,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Music,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import type { SociviV2SharedProps } from "../types";
import { V2AiStudioPanel } from "../components/V2AiStudioPanel";
import {
  V2Banner,
  V2Card,
  V2ConfirmDialog,
  V2EmptyState,
  V2Field,
  V2LoadingSkeleton,
  V2Modal,
  V2PageHeader,
  V2ProgressBar,
  V2SegmentedTabs,
  V2StatusText,
  v2BtnDanger,
  v2BtnPrimary,
  v2BtnSecondary,
} from "../components/V2Primitives";
import { SOCIAL_SIZE_PRESETS, formatBytes } from "../utils/v2Helpers";

const LegacyAiStudioView = lazy(() =>
  import("../../components/AiStudioView").then((m) => ({ default: m.AiStudioView })),
);

interface CanvasLayer {
  id: string;
  type: "text" | "badge";
  text: string;
  xPct: number;
  yPct: number;
  fontSize: number;
  fontFamily: string;
  color: string;
  align: "left" | "center" | "right";
  visible: boolean;
}

interface MediaAsset {
  assetId: string;
  folder: string;
  filename: string;
  mediaType: "image" | "video" | "audio";
  mimeType?: string;
  sizeBytes: number;
  aspectRatio: string;
  tags: string[];
  url?: string;
  checksumSha256?: string;
  durableCloud?: boolean;
  usedByContentIds: string[];
  createdAt: string;
}

interface StorageOverview {
  activeMode: "LOCAL_DEMO" | "CLOUD_CONFIGURED";
  durableCloudReady: boolean;
  usedBytes: number;
  quotaBytes: number;
  assetCount: number;
  adapters: Array<{ id: string; displayName: string; configured: boolean; durable: boolean; note: string }>;
}

const BRAND_PALETTES = [
  { label: "SOCIVI Navy", bg: "#101C35", accent: "#2DD4BF", ink: "#F8FAFC" },
  { label: "Indigo", bg: "#1E1B4B", accent: "#818CF8", ink: "#FFFFFF" },
  { label: "Light", bg: "#F8FAFC", accent: "#6366F1", ink: "#101C35" },
  { label: "Teal", bg: "#0F292E", accent: "#2DD4BF", ink: "#F1F5F9" },
] as const;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read binary file."));
    reader.readAsDataURL(blob);
  });
}

export const V2CreativeStudioView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, workspaceNamespace, brandConfig, onNotify, onNavigateV2 } = ctx;
  const [studioTab, setStudioTab] = useState<"canvas" | "ai" | "classic_ai">("canvas");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);

  const [presetId, setPresetId] = useState<string>(SOCIAL_SIZE_PRESETS[0].id);
  const [bgColor, setBgColor] = useState("#101C35");
  const [accentColor, setAccentColor] = useState("#2DD4BF");
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  const [bgScrim, setBgScrim] = useState(45);
  const [designName, setDesignName] = useState("socivi-campaign-card");
  const [saveFolder, setSaveFolder] = useState("Designs");
  const [savingToLib, setSavingToLib] = useState(false);

  const [layers, setLayers] = useState<CanvasLayer[]>([
    {
      id: "layer-brand",
      type: "badge",
      text: brandConfig.enabled ? brandConfig.brandName : "SOCIVI",
      xPct: 8,
      yPct: 12,
      fontSize: 30,
      fontFamily: "JetBrains Mono, monospace",
      color: "#2DD4BF",
      align: "left",
      visible: true,
    },
    {
      id: "layer-headline",
      type: "text",
      text: lang === "vi" ? "Tạo nội dung chuẩn thương hiệu" : "Build consistent brand visuals",
      xPct: 8,
      yPct: 48,
      fontSize: 64,
      fontFamily: "Plus Jakarta Sans, sans-serif",
      color: "#FFFFFF",
      align: "left",
      visible: true,
    },
    {
      id: "layer-sub",
      type: "text",
      text: lang === "vi" ? "Thiết kế nhanh và lưu thẳng vào thư viện" : "Design fast and save directly to library",
      xPct: 8,
      yPct: 68,
      fontSize: 32,
      fontFamily: "DM Sans, sans-serif",
      color: "#CBD5E1",
      align: "left",
      visible: true,
    },
  ]);
  const [selectedLayerId, setSelectedLayerId] = useState<string>("layer-headline");

  const preset = SOCIAL_SIZE_PRESETS.find((p) => p.id === presetId) ?? SOCIAL_SIZE_PRESETS[0];
  const selectedLayer = layers.find((l) => l.id === selectedLayerId) ?? layers[0] ?? null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = preset.width;
    canvas.height = preset.height;
    const c = canvas.getContext("2d");
    if (!c) return;

    c.fillStyle = bgColor;
    c.fillRect(0, 0, preset.width, preset.height);

    if (bgImage) {
      const imgRatio = bgImage.width / bgImage.height;
      const canvasRatio = preset.width / preset.height;
      let dw = preset.width;
      let dh = preset.height;
      let dx = 0;
      let dy = 0;
      if (imgRatio > canvasRatio) {
        dw = preset.height * imgRatio;
        dx = (preset.width - dw) / 2;
      } else {
        dh = preset.width / imgRatio;
        dy = (preset.height - dh) / 2;
      }
      c.drawImage(bgImage, dx, dy, dw, dh);
      c.fillStyle = `rgba(11, 18, 32, ${bgScrim / 100})`;
      c.fillRect(0, 0, preset.width, preset.height);
    }

    c.fillStyle = accentColor;
    c.fillRect(0, preset.height - 14, preset.width, 14);

    for (const layer of layers) {
      if (!layer.visible || !layer.text.trim()) continue;
      const x = (layer.xPct / 100) * preset.width;
      const y = (layer.yPct / 100) * preset.height;
      c.fillStyle = layer.color;
      c.textAlign = layer.align;
      c.textBaseline = "middle";
      const weight = layer.type === "badge" ? "700" : layer.fontSize >= 48 ? "700" : "500";
      c.font = `${weight} ${layer.fontSize}px ${layer.fontFamily}`;

      const maxWidth = preset.width * 0.84;
      const words = layer.text.split(" ");
      const lines: string[] = [];
      let current = "";
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (c.measureText(test).width > maxWidth && current) {
          lines.push(current);
          current = word;
        } else {
          current = test;
        }
      }
      if (current) lines.push(current);

      const lineHeight = layer.fontSize * 1.2;
      lines.forEach((line, idx) => {
        c.fillText(line, x, y + idx * lineHeight);
      });
    }
  }, [preset, bgColor, accentColor, bgImage, bgScrim, layers]);

  const handleUploadBg = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => setBgImage(img);
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const updateLayer = (id: string, patch: Partial<CanvasLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const addTextLayer = () => {
    const id = `layer-${Date.now()}`;
    setLayers((prev) => [
      ...prev,
      {
        id,
        type: "text",
        text: lang === "vi" ? "Nội dung mới" : "New text layer",
        xPct: 8,
        yPct: 82,
        fontSize: 34,
        fontFamily: "DM Sans, sans-serif",
        color: "#FFFFFF",
        align: "left",
        visible: true,
      },
    ]);
    setSelectedLayerId(id);
  };

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `${designName.trim() || "socivi-design"}-${preset.ratio.replace(":", "x")}.png`;
    a.click();
    onNotify(lang === "vi" ? "Đã tải tệp ảnh PNG." : "Downloaded PNG design.");
  };

  const saveToMediaLibrary = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSavingToLib(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error(lang === "vi" ? "Không thể xuất ảnh PNG." : "Failed to encode PNG.");
      const base64Data = await blobToBase64(blob);
      const filename = `${(designName.trim() || "socivi-design").replace(/[^a-zA-Z0-9_-]/g, "_")}_${Date.now()}.png`;
      const res = await fetch("/api/socivi/v212/media/upload", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-workspace-id": workspaceNamespace || "roar-coffee-pilot",
        },
        body: JSON.stringify({
          filename,
          folder: saveFolder.trim() || "Designs",
          mimeType: "image/png",
          base64Data,
          aspectRatio: preset.ratio,
          tags: ["creative-studio", preset.id],
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      onNotify(
        lang === "vi"
          ? `Đã lưu tệp thật "${filename}" vào thư viện (có mã kiểm tra toàn vẹn).`
          : `Uploaded binary "${filename}" to library with SHA-256 checksum.`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : lang === "vi" ? "Lưu thiết kế thất bại." : "Failed to save design.");
    } finally {
      setSavingToLib(false);
    }
  };

  return (
    <div className="space-y-4">
      <V2PageHeader
        title={lang === "vi" ? "Xưởng thiết kế và AI" : "Creative Studio & AI"}
        subtitle={
          lang === "vi"
            ? "Thiết kế ảnh mạng xã hội theo nhiều lớp, xuất tệp ảnh thật và dùng công cụ AI từ máy chủ."
            : "Design layered social graphics, upload real PNG binaries, and run server-backed AI tools."
        }
        actions={
          <V2SegmentedTabs<"canvas" | "ai" | "classic_ai">
            ariaLabel={lang === "vi" ? "Chế độ thiết kế" : "Studio mode"}
            value={studioTab}
            onChange={setStudioTab}
            options={[
              { id: "canvas", label: lang === "vi" ? "Bảng vẽ thiết kế" : "Design Canvas" },
              { id: "ai", label: lang === "vi" ? "Trợ lý AI" : "AI Studio" },
              { id: "classic_ai", label: lang === "vi" ? "Bộ công cụ nâng cao" : "Full AI Suite" },
            ]}
          />
        }
      />

      {studioTab === "ai" && <V2AiStudioPanel ctx={ctx} />}

      {studioTab === "classic_ai" && (
        <Suspense fallback={<V2LoadingSkeleton rows={5} />}>
          <LegacyAiStudioView
            lang={ctx.lang}
            initialTopic=""
            initialTab="trend"
            persona={ctx.persona}
            fanpages={ctx.fanpages}
            accountKey={ctx.user?.email || ctx.activeAccount?.email || "workspace_default"}
            onRequestUpgrade={() => ctx.onSwitchUiVersion("classic")}
            onUpdatePersona={ctx.onUpdatePersona}
            onSchedulePost={ctx.onAddPost}
          />
        </Suspense>
      )}

      {studioTab === "canvas" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <V2Card className="xl:col-span-7 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                aria-label={lang === "vi" ? "Kích thước khung vẽ" : "Canvas size preset"}
                value={presetId}
                onChange={(e) => setPresetId(e.target.value)}
                className="v2-input rounded-lg px-3 py-1.5 text-xs"
              >
                {SOCIAL_SIZE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} · {p.width}×{p.height}
                  </option>
                ))}
              </select>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={bgInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadBg(e.target.files?.[0])}
                />
                <button type="button" onClick={() => bgInputRef.current?.click()} className={v2BtnSecondary}>
                  <Upload className="h-3.5 w-3.5" />
                  {lang === "vi" ? "Ảnh nền" : "Background"}
                </button>
                {bgImage && (
                  <button type="button" onClick={() => setBgImage(null)} className={v2BtnSecondary}>
                    {lang === "vi" ? "Gỡ ảnh" : "Clear image"}
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-center rounded-lg border v2-hairline bg-[var(--v2-canvas)] p-4">
              <canvas
                ref={canvasRef}
                className="max-h-[460px] max-w-full rounded border v2-hairline"
                aria-label={lang === "vi" ? "Xem trước thiết kế" : "Design canvas preview"}
              />
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3 border-t v2-hairline pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={designName}
                  onChange={(e) => setDesignName(e.target.value)}
                  placeholder={lang === "vi" ? "ten-thiet-ke" : "design-name"}
                  className="v2-input w-44 rounded-lg px-2.5 py-2 text-xs font-mono"
                />
                <input
                  type="text"
                  value={saveFolder}
                  onChange={(e) => setSaveFolder(e.target.value)}
                  placeholder={lang === "vi" ? "Thư mục" : "Folder"}
                  className="v2-input w-28 rounded-lg px-2.5 py-2 text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={downloadPng} className={v2BtnSecondary}>
                  <Download className="h-3.5 w-3.5" />
                  PNG
                </button>
                <button
                  type="button"
                  onClick={() => void saveToMediaLibrary()}
                  disabled={savingToLib}
                  className={v2BtnPrimary}
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  {savingToLib
                    ? lang === "vi"
                      ? "Đang tải lên..."
                      : "Uploading..."
                    : lang === "vi"
                      ? "Lưu vào thư viện"
                      : "Save to Library"}
                </button>
                <button type="button" onClick={() => onNavigateV2("media")} className={v2BtnSecondary}>
                  {lang === "vi" ? "Mở thư viện" : "View Library"}
                </button>
              </div>
            </div>
          </V2Card>

          <div className="xl:col-span-5 space-y-4">
            <V2Card className="space-y-3">
              <div className="text-xs font-semibold text-[var(--v2-ink)]">
                {lang === "vi" ? "Bảng màu thương hiệu" : "Brand palettes"}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {BRAND_PALETTES.map((pal) => (
                  <button
                    key={pal.label}
                    type="button"
                    onClick={() => {
                      setBgColor(pal.bg);
                      setAccentColor(pal.accent);
                      setLayers((prev) =>
                        prev.map((l) =>
                          l.type === "badge" ? { ...l, color: pal.accent } : { ...l, color: pal.ink },
                        ),
                      );
                    }}
                    className="flex items-center gap-2 rounded-lg border v2-hairline px-2.5 py-2 text-left text-xs hover:bg-[var(--v2-surface-subtle)]"
                  >
                    <span className="h-4 w-4 rounded border v2-hairline shrink-0" style={{ backgroundColor: pal.bg }} />
                    <span className="truncate font-medium text-[var(--v2-ink)]">{pal.label}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <V2Field label={lang === "vi" ? "Màu nền" : "Background"}>
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="h-9 w-full rounded border v2-hairline bg-transparent cursor-pointer"
                  />
                </V2Field>
                <V2Field label={lang === "vi" ? "Màu nhấn" : "Accent bar"}>
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-9 w-full rounded border v2-hairline bg-transparent cursor-pointer"
                  />
                </V2Field>
              </div>
              {bgImage && (
                <V2Field label={`${lang === "vi" ? "Độ tối lớp phủ" : "Image overlay scrim"} (${bgScrim}%)`}>
                  <input
                    type="range"
                    min={0}
                    max={85}
                    value={bgScrim}
                    onChange={(e) => setBgScrim(Number(e.target.value))}
                    className="w-full"
                  />
                </V2Field>
              )}
            </V2Card>

            <V2Card className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--v2-ink)]">
                  <Layers className="h-4 w-4 text-[#6366F1]" />
                  <span>{lang === "vi" ? "Các lớp thiết kế" : "Layers"}</span>
                </div>
                <button type="button" onClick={addTextLayer} className={v2BtnSecondary}>
                  <Plus className="h-3.5 w-3.5" />
                  {lang === "vi" ? "Thêm chữ" : "Add text"}
                </button>
              </div>

              <div className="divide-y v2-hairline border rounded-lg overflow-hidden">
                {layers.map((layer) => (
                  <div
                    key={layer.id}
                    onClick={() => setSelectedLayerId(layer.id)}
                    className={`flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer ${
                      layer.id === selectedLayerId ? "bg-[var(--v2-accent-soft)]" : "hover:bg-[var(--v2-surface-subtle)]"
                    }`}
                  >
                    <span className="truncate font-medium text-[var(--v2-ink)]">
                      {layer.text || (lang === "vi" ? "(trống)" : "(empty)")}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={lang === "vi" ? "Ẩn hoặc hiện lớp" : "Toggle visibility"}
                        onClick={(e) => {
                          e.stopPropagation();
                          updateLayer(layer.id, { visible: !layer.visible });
                        }}
                        className="p-1 text-[var(--v2-ink-muted)] hover:text-[var(--v2-ink)]"
                      >
                        {layer.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </button>
                      {layers.length > 1 && (
                        <button
                          type="button"
                          aria-label={lang === "vi" ? "Xóa lớp" : "Remove layer"}
                          onClick={(e) => {
                            e.stopPropagation();
                            setLayers((prev) => prev.filter((l) => l.id !== layer.id));
                          }}
                          className="p-1 text-[var(--v2-ink-muted)] hover:text-[var(--v2-danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {selectedLayer && (
                <div className="space-y-3 border-t v2-hairline pt-3">
                  <V2Field label={lang === "vi" ? "Nội dung chữ" : "Layer text"}>
                    <input
                      type="text"
                      value={selectedLayer.text}
                      onChange={(e) => updateLayer(selectedLayer.id, { text: e.target.value })}
                      className="v2-input w-full rounded-lg px-3 py-2 text-xs"
                    />
                  </V2Field>
                  <div className="grid grid-cols-2 gap-3">
                    <V2Field label={lang === "vi" ? "Phông chữ" : "Font family"}>
                      <select
                        value={selectedLayer.fontFamily}
                        onChange={(e) => updateLayer(selectedLayer.id, { fontFamily: e.target.value })}
                        className="v2-input w-full rounded-lg px-2 py-1.5 text-xs"
                      >
                        <option value="Plus Jakarta Sans, sans-serif">Plus Jakarta Sans</option>
                        <option value="DM Sans, sans-serif">DM Sans</option>
                        <option value="JetBrains Mono, monospace">JetBrains Mono</option>
                      </select>
                    </V2Field>
                    <V2Field label={lang === "vi" ? "Màu chữ" : "Text color"}>
                      <input
                        type="color"
                        value={selectedLayer.color}
                        onChange={(e) => updateLayer(selectedLayer.id, { color: e.target.value })}
                        className="h-8 w-full rounded border v2-hairline bg-transparent cursor-pointer"
                      />
                    </V2Field>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <V2Field label={`${lang === "vi" ? "Cỡ chữ" : "Size"} ${selectedLayer.fontSize}px`}>
                      <input
                        type="range"
                        min={16}
                        max={120}
                        value={selectedLayer.fontSize}
                        onChange={(e) => updateLayer(selectedLayer.id, { fontSize: Number(e.target.value) })}
                        className="w-full"
                      />
                    </V2Field>
                    <V2Field label={`X ${selectedLayer.xPct}%`}>
                      <input
                        type="range"
                        min={4}
                        max={92}
                        value={selectedLayer.xPct}
                        onChange={(e) => updateLayer(selectedLayer.id, { xPct: Number(e.target.value) })}
                        className="w-full"
                      />
                    </V2Field>
                    <V2Field label={`Y ${selectedLayer.yPct}%`}>
                      <input
                        type="range"
                        min={6}
                        max={92}
                        value={selectedLayer.yPct}
                        onChange={(e) => updateLayer(selectedLayer.id, { yPct: Number(e.target.value) })}
                        className="w-full"
                      />
                    </V2Field>
                  </div>
                </div>
              )}
            </V2Card>
          </div>
        </div>
      )}
    </div>
  );
};

export const V2MediaLibraryView: React.FC<{ ctx: SociviV2SharedProps }> = ({ ctx }) => {
  const { lang, workspaceNamespace, onNotify } = ctx;
  const wsId = workspaceNamespace || "roar-coffee-pilot";
  const wsHeader = { "x-workspace-id": wsId };
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [usedBytes, setUsedBytes] = useState(0);
  const [quotaBytes, setQuotaBytes] = useState(500_000_000);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedFile, setLastFailedFile] = useState<File | null>(null);
  const [search, setSearch] = useState("");
  const [folderFilter, setFolderFilter] = useState("all");
  const [newFolderName, setNewFolderName] = useState("");
  const [customFolders, setCustomFolders] = useState<string[]>(["Campaigns", "Designs", "Products"]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [storageInfo, setStorageInfo] = useState<StorageOverview | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [uploadTags, setUploadTags] = useState("brand,campaign");

  // Rename / edit modal
  const [editing, setEditing] = useState<MediaAsset | null>(null);
  const [editName, setEditName] = useState("");
  const [editFolder, setEditFolder] = useState("");
  const [editTags, setEditTags] = useState("");

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<MediaAsset | null>(null);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : "";
      const [mRes, sRes] = await Promise.allSettled([
        fetch(`/api/platform/media${q}`, { headers: wsHeader }),
        fetch(`/api/socivi/v212/media/storage`, { headers: wsHeader }),
      ]);
      if (mRes.status === "fulfilled" && mRes.value.ok) {
        const json = (await mRes.value.json()) as {
          assets?: MediaAsset[];
          usedBytes?: number;
          quotaBytes?: number;
        };
        setAssets(json.assets ?? []);
        setUsedBytes(json.usedBytes ?? 0);
        setQuotaBytes(Math.max(1, json.quotaBytes ?? 500_000_000));
      } else {
        throw new Error(lang === "vi" ? "Không thể tải danh sách tệp." : "Failed to load media library.");
      }
      if (sRes.status === "fulfilled" && sRes.value.ok) {
        setStorageInfo((await sRes.value.json()) as StorageOverview);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : lang === "vi" ? "Lỗi tải thư viện." : "Failed to load media.");
    } finally {
      setLoading(false);
    }
  }, [wsId, search, lang]);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setLastFailedFile(null);
    setUploadProgress(20);
    try {
      const base64Data = await blobToBase64(file);
      setUploadProgress(55);
      const res = await fetch("/api/socivi/v212/media/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...wsHeader },
        body: JSON.stringify({
          filename: file.name,
          folder: folderFilter === "all" ? "Campaigns" : folderFilter,
          mimeType: file.type || "application/octet-stream",
          base64Data,
          aspectRatio: file.type.startsWith("video/") ? "9:16" : "4:5",
          tags: uploadTags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; record?: { checksumSha256?: string } };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setUploadProgress(100);
      onNotify(
        lang === "vi"
          ? `Đã tải tệp thật "${file.name}" (SHA-256: ${json.record?.checksumSha256?.slice(0, 10) || "ok"}).`
          : `Uploaded "${file.name}" (SHA-256: ${json.record?.checksumSha256?.slice(0, 10) || "ok"}).`,
      );
      await loadMedia();
    } catch (err) {
      setLastFailedFile(file);
      setError(err instanceof Error ? err.message : lang === "vi" ? "Tải lên thất bại." : "Upload failed.");
    } finally {
      window.setTimeout(() => setUploadProgress(null), 500);
    }
  };

  const verifyAssetIntegrity = async (asset: MediaAsset) => {
    setVerifying(true);
    try {
      const res = await fetch(`/api/socivi/v212/media/${encodeURIComponent(asset.assetId)}/verify`, {
        headers: wsHeader,
      });
      const json = (await res.json()) as { ok?: boolean; status?: string; actualSha256?: string | null; message?: string };
      onNotify(
        json.ok
          ? lang === "vi"
            ? `Toàn vẹn hợp lệ (${json.actualSha256?.slice(0, 12) || ""})`
            : `Integrity verified (${json.actualSha256?.slice(0, 12) || ""})`
          : json.message || (lang === "vi" ? "Bản ghi chỉ có dữ liệu mô tả." : "Metadata-only record."),
      );
    } finally {
      setVerifying(false);
    }
  };

  const runCloudTicketCheck = async () => {
    setVerifying(true);
    try {
      const ticketRes = await fetch("/api/socivi/v210/media/upload-ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...wsHeader },
        body: JSON.stringify({
          filename: "readiness-probe.png",
          mimeType: "image/png",
          sizeBytes: 128,
        }),
      });
      if (!ticketRes.ok) {
        onNotify(lang === "vi" ? "Kho đám mây chưa sẵn sàng." : "Cloud upload ticket unavailable.");
        return;
      }
      const ticket = (await ticketRes.json()) as { ticketId?: string };
      if (!ticket.ticketId) return;
      const verifyRes = await fetch(`/api/socivi/v211/media/tickets/${encodeURIComponent(ticket.ticketId)}/verify`, {
        method: "POST",
        headers: wsHeader,
      });
      const verifyJson = (await verifyRes.json()) as { status?: string };
      onNotify(
        lang === "vi"
          ? `Kiểm tra vé tải đám mây: ${verifyJson.status || "NOT_CONFIGURED"}`
          : `Cloud ticket check: ${verifyJson.status || "NOT_CONFIGURED"}`,
      );
    } finally {
      setVerifying(false);
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    const res = await fetch(`/api/socivi/v212/media/${encodeURIComponent(editing.assetId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...wsHeader },
      body: JSON.stringify({
        filename: editName.trim() || editing.filename,
        folder: editFolder.trim() || editing.folder,
        tags: editTags.split(",").map((t) => t.trim()).filter(Boolean),
      }),
    });
    if (res.ok) {
      setEditing(null);
      onNotify(lang === "vi" ? "Đã cập nhật thông tin tệp." : "Updated asset metadata.");
      await loadMedia();
    } else {
      setError(lang === "vi" ? "Không thể đổi tên tệp." : "Failed to update asset.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/socivi/v212/media/${encodeURIComponent(deleteTarget.assetId)}`, {
      method: "DELETE",
      headers: wsHeader,
    });
    setDeleteTarget(null);
    if (res.ok) {
      onNotify(lang === "vi" ? "Đã xóa tệp khỏi thư viện." : "Deleted asset from library.");
      await loadMedia();
    } else {
      setError(lang === "vi" ? "Không thể xóa tệp." : "Failed to delete asset.");
    }
  };

  const folders = useMemo(() => {
    const s = new Set<string>(customFolders);
    for (const a of assets) if (a.folder) s.add(a.folder);
    return Array.from(s);
  }, [assets, customFolders]);

  const visibleAssets = useMemo(
    () => assets.filter((a) => folderFilter === "all" || a.folder === folderFilter),
    [assets, folderFilter],
  );

  const usedPct = Math.min(100, Math.round((usedBytes / quotaBytes) * 100));

  return (
    <div className="space-y-4">
      <V2PageHeader
        title={lang === "vi" ? "Thư viện tệp đa phương tiện" : "Media Library & Storage"}
        subtitle={
          lang === "vi"
            ? "Tải lên tệp ảnh, video, âm thanh thật kèm kiểm tra định dạng, mã băm toàn vẹn, xem trước và đổi tên."
            : "Upload real image, video, and audio binaries with signature checks, SHA-256 verification, preview, and rename."
        }
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/wav,audio/mp4"
              className="hidden"
              onChange={(e) => void handleFileUpload(e.target.files?.[0])}
            />
            <button type="button" onClick={() => void runCloudTicketCheck()} className={v2BtnSecondary} disabled={verifying}>
              <ShieldCheck className="h-3.5 w-3.5" />
              {lang === "vi" ? "Kiểm tra đám mây" : "Probe cloud"}
            </button>
            <button type="button" onClick={() => void loadMedia()} className={v2BtnSecondary} disabled={verifying}>
              <RefreshCw className="h-3.5 w-3.5" />
              {lang === "vi" ? "Làm mới" : "Refresh"}
            </button>
            <button type="button" onClick={() => fileInputRef.current?.click()} className={v2BtnPrimary}>
              <Upload className="h-3.5 w-3.5" />
              {lang === "vi" ? "Tải tệp lên" : "Upload media"}
            </button>
          </>
        }
      />

      {storageInfo && (
        <V2Banner
          tone={storageInfo.durableCloudReady ? "success" : "warning"}
          title={
            storageInfo.durableCloudReady
              ? lang === "vi"
                ? "Kho lưu trữ đám mây: Đã cấu hình"
                : "Cloud Storage: Configured"
              : lang === "vi"
                ? "Chế độ lưu trữ cục bộ (xem trước)"
                : "Storage Mode: LOCAL_DEMO"
          }
          message={
            storageInfo.durableCloudReady
              ? lang === "vi"
                ? "Tệp đã sẵn sàng cho đăng tải tự động."
                : "Cloud adapter configured for unattended publishing."
              : lang === "vi"
                ? "Tệp tải lên được lưu thật trên ổ đĩa máy chủ xem trước. Cần cấu hình Cloudflare R2, S3 hoặc Firebase Storage để đăng tải tự động ngoài môi trường xem trước."
                : "Uploaded binaries are saved to local preview disk. Configure Cloudflare R2, S3, or Firebase Storage for durable cloud publishing."
          }
        />
      )}

      {uploadProgress !== null && (
        <V2Card padding="sm">
          <V2ProgressBar
            valuePct={uploadProgress}
            label={lang === "vi" ? "Đang kiểm tra định dạng và lưu tệp..." : "Validating signature and uploading..."}
            tone="teal"
          />
        </V2Card>
      )}

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex-1 min-w-0">
            <V2Banner tone="error" message={error} />
          </div>
          {lastFailedFile && (
            <button type="button" onClick={() => void handleFileUpload(lastFailedFile)} className={v2BtnSecondary}>
              <RefreshCw className="h-3.5 w-3.5" />
              {lang === "vi" ? "Thử lại" : "Retry"}
            </button>
          )}
        </div>
      )}

      <V2Card className="space-y-4">
        <V2ProgressBar
          valuePct={usedPct}
          label={`${formatBytes(usedBytes)} / ${formatBytes(quotaBytes)}`}
          tone={usedPct > 85 ? "danger" : "accent"}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={lang === "vi" ? "Lọc theo thư mục" : "Filter folder"}
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              className="v2-input rounded-lg px-3 py-1.5 text-xs"
            >
              <option value="all">{lang === "vi" ? "Mọi thư mục" : "All folders"}</option>
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <div className="inline-flex items-center gap-1.5">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder={lang === "vi" ? "Thư mục mới..." : "New folder..."}
                className="v2-input w-36 rounded-lg px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = newFolderName.trim();
                  if (!trimmed) return;
                  if (!customFolders.includes(trimmed)) setCustomFolders((prev) => [...prev, trimmed]);
                  setFolderFilter(trimmed);
                  setNewFolderName("");
                }}
                className={v2BtnSecondary}
              >
                <FolderPlus className="h-3.5 w-3.5" />
                {lang === "vi" ? "Thêm" : "Add"}
              </button>
            </div>
            <input
              type="text"
              value={uploadTags}
              onChange={(e) => setUploadTags(e.target.value)}
              placeholder={lang === "vi" ? "Thẻ khi tải lên" : "Tags on upload"}
              className="v2-input w-36 rounded-lg px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="relative w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--v2-ink-subtle)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === "vi" ? "Tìm tên tệp, thẻ..." : "Search filename, tags..."}
              className="v2-input w-full rounded-lg py-1.5 pl-9 pr-3 text-xs"
            />
          </div>
        </div>
      </V2Card>

      {loading ? (
        <V2Card>
          <V2LoadingSkeleton rows={4} />
        </V2Card>
      ) : visibleAssets.length === 0 ? (
        <V2Card>
          <V2EmptyState
            icon={<ImageIcon className="h-6 w-6" />}
            title={lang === "vi" ? "Thư mục chưa có tệp nào" : "No media assets here yet"}
            description={
              lang === "vi"
                ? "Tải ảnh, video hoặc âm thanh lên, hoặc tạo thiết kế mới trong xưởng thiết kế."
                : "Upload image, video, or audio files, or save a graphic from Design Canvas."
            }
            action={
              <button type="button" onClick={() => fileInputRef.current?.click()} className={v2BtnPrimary}>
                <Upload className="h-3.5 w-3.5" />
                {lang === "vi" ? "Tải tệp đầu tiên" : "Upload first file"}
              </button>
            }
          />
        </V2Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleAssets.map((asset) => {
            const Icon = asset.mediaType === "video" ? Video : asset.mediaType === "audio" ? Music : ImageIcon;
            const kindLabel =
              lang === "vi"
                ? asset.mediaType === "video"
                  ? "Video"
                  : asset.mediaType === "audio"
                    ? "Âm thanh"
                    : "Hình ảnh"
                : asset.mediaType;
            const isLocalBinary = Boolean(asset.url?.startsWith("/api/socivi/v212/media/"));
            return (
              <V2Card key={asset.assetId} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--v2-surface-subtle)] text-[#6366F1]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs font-semibold text-[var(--v2-ink)]">
                        {asset.filename}
                      </div>
                      <div className="text-[11px] text-[var(--v2-ink-subtle)]">
                        {asset.folder} · {asset.aspectRatio}
                      </div>
                    </div>
                  </div>
                  <V2StatusText label={kindLabel} tone="neutral" />
                </div>

                {asset.url && asset.mediaType === "image" && (
                  <img
                    src={asset.url}
                    alt={asset.filename}
                    referrerPolicy="no-referrer"
                    className="h-36 w-full rounded-lg border v2-hairline object-cover bg-[var(--v2-canvas)]"
                  />
                )}
                {asset.url && isLocalBinary && asset.mediaType === "video" && (
                  <video src={asset.url} controls className="h-36 w-full rounded-lg border v2-hairline bg-black" />
                )}
                {asset.url && isLocalBinary && asset.mediaType === "audio" && (
                  <audio src={asset.url} controls className="w-full" />
                )}

                <div className="flex items-center justify-between text-[11px] text-[var(--v2-ink-subtle)] font-mono tabular-nums">
                  <span>{formatBytes(asset.sizeBytes)}</span>
                  <span>{asset.checksumSha256 ? `SHA256:${asset.checksumSha256.slice(0, 8)}` : lang === "vi" ? "chỉ mô tả" : "metadata"}</span>
                </div>

                {asset.tags.length > 0 && (
                  <div className="truncate text-[11px] text-[#6366F1] dark:text-[#818CF8]">
                    {asset.tags.map((t) => `#${t}`).join(" ")}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 border-t v2-hairline pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(asset);
                      setEditName(asset.filename);
                      setEditFolder(asset.folder);
                      setEditTags(asset.tags.join(", "));
                    }}
                    className={v2BtnSecondary}
                  >
                    <Edit3 className="h-3 w-3" />
                    {lang === "vi" ? "Sửa" : "Edit"}
                  </button>
                  <button type="button" onClick={() => void verifyAssetIntegrity(asset)} className={v2BtnSecondary}>
                    <ShieldCheck className="h-3 w-3" />
                    {lang === "vi" ? "Kiểm tra" : "Verify"}
                  </button>
                  {isLocalBinary && asset.url && (
                    <a
                      href={`${asset.url}&download=1`}
                      className={v2BtnSecondary}
                      download={asset.filename}
                    >
                      <Download className="h-3 w-3" />
                      {lang === "vi" ? "Tải" : "Get"}
                    </a>
                  )}
                  <button type="button" onClick={() => setDeleteTarget(asset)} className={v2BtnDanger}>
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </V2Card>
            );
          })}
        </div>
      )}

      <V2Modal
        open={Boolean(editing)}
        title={lang === "vi" ? "Chỉnh sửa thông tin tệp" : "Edit asset metadata"}
        onClose={() => setEditing(null)}
        footer={
          <>
            <button type="button" onClick={() => setEditing(null)} className={v2BtnSecondary}>
              {lang === "vi" ? "Hủy" : "Cancel"}
            </button>
            <button type="button" onClick={() => void saveEdit()} className={v2BtnPrimary}>
              {lang === "vi" ? "Lưu thay đổi" : "Save changes"}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <V2Field label={lang === "vi" ? "Tên tệp" : "Filename"}>
            <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} className="v2-input w-full rounded-lg px-3 py-2 text-xs font-mono" />
          </V2Field>
          <V2Field label={lang === "vi" ? "Thư mục" : "Folder"}>
            <input type="text" value={editFolder} onChange={(e) => setEditFolder(e.target.value)} className="v2-input w-full rounded-lg px-3 py-2 text-xs" />
          </V2Field>
          <V2Field label={lang === "vi" ? "Thẻ (phân tách bằng dấu phẩy)" : "Tags (comma-separated)"}>
            <input type="text" value={editTags} onChange={(e) => setEditTags(e.target.value)} className="v2-input w-full rounded-lg px-3 py-2 text-xs" />
          </V2Field>
        </div>
      </V2Modal>

      <V2ConfirmDialog
        open={Boolean(deleteTarget)}
        destructive
        title={lang === "vi" ? "Xóa tệp khỏi thư viện?" : "Delete asset from library?"}
        description={
          lang === "vi"
            ? `Thao tác này sẽ xóa tệp "${deleteTarget?.filename || ""}" và dữ liệu nhị phân cục bộ (nếu có).`
            : `This will permanently remove "${deleteTarget?.filename || ""}" and its local binary file.`
        }
        confirmLabel={lang === "vi" ? "Xóa tệp" : "Delete"}
        cancelLabel={lang === "vi" ? "Hủy" : "Cancel"}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
