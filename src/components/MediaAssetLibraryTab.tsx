import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  Upload,
} from "lucide-react";
import { STUDIO_ASSETS } from "../data/seedData";
import type { Language } from "../types/app";

export type MediaAssetTag = "all" | "product" | "feedback" | "logo" | "ads" | "packaging";

export interface MediaAssetItem {
  id: string;
  name: string;
  tag: Exclude<MediaAssetTag, "all">;
  dataUrl: string;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
  mimeType: string;
  createdAt: string;
}

export const MEDIA_LIBRARY_STORAGE_KEY = "socialflow_media_library_v1";
export const MEDIA_PUBLISH_HANDOFF_KEY = "socialflow_media_handoff_v1";

const TAG_LABELS: Record<MediaAssetTag, { vi: string; en: string }> = {
  all: { vi: "Tất cả", en: "All" },
  product: { vi: "Sản phẩm", en: "Product" },
  feedback: { vi: "Feedback", en: "Feedback" },
  logo: { vi: "Logo / Brand", en: "Logo" },
  ads: { vi: "Nền Quảng Cáo", en: "Ads Banner" },
  packaging: { vi: "Bao bì / Tem", en: "Packaging" },
};

const SEED_ASSETS: MediaAssetItem[] = [
  {
    id: "seed-saigon-coffee",
    name: "Cà phê sáng Sài Gòn (Mẫu Studio)",
    tag: "product",
    dataUrl: STUDIO_ASSETS.saigonCoffee,
    width: 1200,
    height: 900,
    originalBytes: 420_000,
    compressedBytes: 148_000,
    mimeType: "image/jpeg",
    createdAt: "Mẫu có sẵn",
  },
  {
    id: "seed-hanoi-alley",
    name: "Góc phố chiều muộn (Nền kể chuyện)",
    tag: "ads",
    dataUrl: STUDIO_ASSETS.hanoiAlley,
    width: 1200,
    height: 900,
    originalBytes: 390_000,
    compressedBytes: 132_000,
    mimeType: "image/jpeg",
    createdAt: "Mẫu có sẵn",
  },
  {
    id: "seed-creator-desk",
    name: "Bàn làm việc & Đóng gói đơn hàng",
    tag: "packaging",
    dataUrl: STUDIO_ASSETS.creatorDesk,
    width: 1200,
    height: 900,
    originalBytes: 360_000,
    compressedBytes: 121_000,
    mimeType: "image/jpeg",
    createdAt: "Mẫu có sẵn",
  },
];

export function loadMediaLibrary(): MediaAssetItem[] {
  try {
    const raw = window.localStorage.getItem(MEDIA_LIBRARY_STORAGE_KEY);
    if (!raw) return SEED_ASSETS;
    const parsed = JSON.parse(raw) as MediaAssetItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_ASSETS;
  } catch {
    return SEED_ASSETS;
  }
}

function saveMediaLibrary(items: MediaAssetItem[]) {
  try {
    window.localStorage.setItem(MEDIA_LIBRARY_STORAGE_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // storage quota fallback
  }
}

function formatKb(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function compressImageFile(
  file: File,
  maxWidth: number,
  quality: number,
  outputFormat: "image/webp" | "image/jpeg",
): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  compressedBytes: number;
  mimeType: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được tệp ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Tệp ảnh không hợp lệ."));
      img.onload = () => {
        const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
        const width = Math.max(1, Math.round(img.naturalWidth * scale));
        const height = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Trình duyệt không hỗ trợ Canvas 2D."));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL(outputFormat, quality);
        let mimeType: string = outputFormat;
        if (!dataUrl.startsWith(`data:${outputFormat}`)) {
          dataUrl = canvas.toDataURL("image/jpeg", quality);
          mimeType = "image/jpeg";
        }
        const base64Len = dataUrl.split(",")[1]?.length || 0;
        const compressedBytes = Math.round((base64Len * 3) / 4);
        resolve({ dataUrl, width, height, compressedBytes, mimeType });
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

interface MediaAssetLibraryTabProps {
  lang: Language;
  onSendToSchedule?: (asset: MediaAssetItem) => void;
}

export function MediaAssetLibraryTab({ lang, onSendToSchedule }: MediaAssetLibraryTabProps) {
  const [assets, setAssets] = useState<MediaAssetItem[]>(() => loadMediaLibrary());
  const [activeTag, setActiveTag] = useState<MediaAssetTag>("all");
  const [uploadTag, setUploadTag] = useState<Exclude<MediaAssetTag, "all">>("product");
  const [search, setSearch] = useState("");
  const [maxWidth, setMaxWidth] = useState<number>(1280);
  const [quality, setQuality] = useState<number>(0.8);
  const [format, setFormat] = useState<"image/webp" | "image/jpeg">("image/webp");
  const [isCompressing, setIsCompressing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    saveMediaLibrary(assets);
  }, [assets]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((item) => {
      if (activeTag !== "all" && item.tag !== activeTag) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.tag.toLowerCase().includes(q);
    });
  }, [assets, activeTag, search]);

  const stats = useMemo(() => {
    const totalOrig = assets.reduce((acc, a) => acc + a.originalBytes, 0);
    const totalComp = assets.reduce((acc, a) => acc + a.compressedBytes, 0);
    const savedPct = totalOrig > 0 ? Math.max(0, Math.round(((totalOrig - totalComp) / totalOrig) * 100)) : 0;
    return { count: assets.length, totalOrig, totalComp, savedPct };
  }, [assets]);

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setIsCompressing(true);
    setNotice(null);
    const added: MediaAssetItem[] = [];
    const files = Array.from(fileList).slice(0, 8);

    try {
      for (const file of files) {
        if (!file.type.startsWith("image/")) continue;
        const result = await compressImageFile(file, maxWidth, quality, format);
        added.push({
          id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name.replace(/\.[^.]+$/, "").slice(0, 80),
          tag: uploadTag,
          dataUrl: result.dataUrl,
          width: result.width,
          height: result.height,
          originalBytes: file.size,
          compressedBytes: result.compressedBytes,
          mimeType: result.mimeType,
          createdAt: new Date().toLocaleString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            day: "2-digit",
            month: "2-digit",
          }),
        });
      }
      if (added.length > 0) {
        setAssets((prev) => [...added, ...prev].slice(0, 40));
        const savedBytes = added.reduce(
          (sum, a) => sum + Math.max(0, a.originalBytes - a.compressedBytes),
          0,
        );
        setNotice(
          lang === "vi"
            ? `Đã nén & lưu ${added.length} ảnh vào Kho Media (giảm nhẹ thêm ${formatKb(savedBytes)}).`
            : `Compressed and saved ${added.length} assets (saved ${formatKb(savedBytes)}).`,
        );
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Không thể xử lý tệp ảnh.");
    } finally {
      setIsCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleCopyUrl = (item: MediaAssetItem) => {
    void navigator.clipboard?.writeText(item.dataUrl);
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDownload = (item: MediaAssetItem) => {
    const ext = item.mimeType.includes("webp") ? "webp" : "jpg";
    const link = document.createElement("a");
    link.href = item.dataUrl;
    link.download = `${item.name.replace(/\s+/g, "-").toLowerCase()}.${ext}`;
    link.click();
  };

  const handleSendToPublishHub = (item: MediaAssetItem) => {
    try {
      window.localStorage.setItem(
        MEDIA_PUBLISH_HANDOFF_KEY,
        JSON.stringify({
          id: item.id,
          name: item.name,
          dataUrl: item.dataUrl,
          pickedAt: Date.now(),
        }),
      );
    } catch {
      // ignore
    }
    if (onSendToSchedule) {
      onSendToSchedule(item);
    }
    setNotice(
      lang === "vi"
        ? `Đã gắn "${item.name}" sẵn vào bộ nhớ chuyển tiếp — mở Publish Hub hoặc lên lịch để dùng ngay.`
        : `Attached "${item.name}" for Publish Hub.`,
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Metrics Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-950">
              {lang === "vi"
                ? "Kho Ảnh & Media Tập Trung · Tự Nén Tối Ưu"
                : "Central Media Asset Library & Smart Compressor"}
            </h2>
            <p className="text-xs text-slate-500">
              {lang === "vi"
                ? "Lưu chung ảnh sản phẩm, feedback, logo và tự nén WebP/JPG siêu nhẹ để chèn nhanh sang Publish Hub và các Studio."
                : "Store reusable product, feedback & brand imagery with automatic WebP/JPEG compression."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => void handleUploadFiles(e.target.files)}
            />
            <button
              type="button"
              disabled={isCompressing}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              <span>
                {isCompressing
                  ? "Đang nén & lưu..."
                  : lang === "vi"
                    ? "Tải ảnh lên & Nén tự động"
                    : "Upload & Compress"}
              </span>
            </button>
          </div>
        </div>

        {/* Quantitative Metrics Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
          <div>
            <div className="text-slate-500">Tổng số tài sản</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-950">
              {stats.count} ảnh
            </div>
          </div>
          <div>
            <div className="text-slate-500">Dung lượng gốc</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-700">
              {formatKb(stats.totalOrig)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Sau khi nén thông minh</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-700">
              {formatKb(stats.totalComp)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Tỷ lệ tiết kiệm băng thông</div>
            <div className="text-lg font-bold font-mono tabular-nums text-blue-700">
              -{stats.savedPct}%
            </div>
          </div>
        </div>

        {/* Compression Settings Toolbar */}
        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100 text-xs">
          <div className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
            <span>Cấu hình nén khi tải lên:</span>
          </div>
          <label className="inline-flex items-center gap-1.5 text-slate-600">
            <span>Nhóm thẻ</span>
            <select
              value={uploadTag}
              onChange={(e) => setUploadTag(e.target.value as Exclude<MediaAssetTag, "all">)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900"
            >
              {(["product", "feedback", "logo", "ads", "packaging"] as const).map((t) => (
                <option key={t} value={t}>
                  {TAG_LABELS[t][lang]}
                </option>
              ))}
            </select>
          </label>
          <label className="inline-flex items-center gap-1.5 text-slate-600">
            <span>Chiều ngang tối đa</span>
            <select
              value={maxWidth}
              onChange={(e) => setMaxWidth(Number(e.target.value))}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-mono text-slate-900"
            >
              <option value={1080}>1080px (Social)</option>
              <option value={1280}>1280px (Cân bằng)</option>
              <option value={1600}>1600px (HD In ấn)</option>
            </select>
          </label>
          <label className="inline-flex items-center gap-1.5 text-slate-600">
            <span>Chất lượng</span>
            <select
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-mono text-slate-900"
            >
              <option value={0.68}>68% (Siêu nhẹ)</option>
              <option value={0.8}>80% (Khuyên dùng)</option>
              <option value={0.9}>90% (Sắc nét)</option>
            </select>
          </label>
          <label className="inline-flex items-center gap-1.5 text-slate-600">
            <span>Định dạng</span>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as "image/webp" | "image/jpeg")}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-mono text-slate-900"
            >
              <option value="image/webp">WebP (Nhẹ nhất)</option>
              <option value="image/jpeg">JPEG (Tương thích cao)</option>
            </select>
          </label>
        </div>

        {notice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
            {notice}
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(Object.keys(TAG_LABELS) as MediaAssetTag[]).map((tag) => {
            const active = activeTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setActiveTag(tag)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  active ? "bg-white text-slate-950 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {TAG_LABELS[tag][lang]}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === "vi" ? "Tìm theo tên ảnh, thẻ..." : "Search media..."}
            className="w-full min-h-[38px] pl-9 pr-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* Asset Grid */}
      {filteredAssets.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <ImageIcon className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="text-sm font-semibold text-slate-900">
            Chưa có ảnh nào phù hợp bộ lọc hiện tại
          </div>
          <p className="text-xs text-slate-500">
            Tải ảnh sản phẩm, ảnh khách hàng hoặc logo lên để lưu dùng chung trên toàn hệ thống.
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            Tải ảnh đầu tiên
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredAssets.map((item) => {
            const savedPct =
              item.originalBytes > 0
                ? Math.max(
                    0,
                    Math.round(((item.originalBytes - item.compressedBytes) / item.originalBytes) * 100),
                  )
                : 0;
            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                  <img
                    src={item.dataUrl}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-3.5 space-y-2.5">
                  <div>
                    <div className="text-xs font-bold text-slate-950 truncate" title={item.name}>
                      {item.name}
                    </div>
                    <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5 font-mono tabular-nums">
                      <span>{TAG_LABELS[item.tag][lang]}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {item.width}×{item.height}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 font-semibold">
                        {formatKb(item.compressedBytes)} (-{savedPct}%)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleSendToPublishHub(item)}
                      className="flex-1 min-h-[34px] px-2.5 text-[11px] font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                    >
                      <Send className="w-3 h-3" />
                      <span>Gửi Publish</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(item)}
                      title="Sao chép Data URL"
                      className="min-h-[34px] px-2.5 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center justify-center"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(item)}
                      title="Tải ảnh đã nén"
                      className="min-h-[34px] px-2.5 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center justify-center"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssets((prev) => prev.filter((a) => a.id !== item.id))}
                      title="Xóa ảnh"
                      className="min-h-[34px] px-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg inline-flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
        <Layers className="w-3.5 h-3.5" />
        <span>
          Mẹo: Ảnh sau khi bấm "Gửi Publish" sẽ sẵn sàng để chọn 1 chạm trong Publish Hub hoặc sao chép dán vào bất kỳ Studio nào.
        </span>
      </div>
    </div>
  );
}
