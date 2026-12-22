import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  Image as ImageIcon,
  Link2,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Repeat,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";
import type { FanpageAccount, Language, ScheduledPost, SocialPlatform } from "../types/app";
import {
  loadMediaLibrary,
  MEDIA_PUBLISH_HANDOFF_KEY,
  type MediaAssetItem,
} from "./MediaAssetLibraryTab";

interface PostizChannelOption {
  id: SocialPlatform | "threads" | "linkedin" | "zalo";
  mappedPlatform: SocialPlatform;
  label: string;
  maxChars: number;
  hookTip: string;
}

interface ApprovalPackRecord {
  token: string;
  brandName: string;
  campaignTitle: string;
  agencyName: string;
  items: {
    channel: string;
    platform: string;
    title: string;
    content: string;
    autoPlug?: string;
    scheduledAt: string;
  }[];
  status: "pending" | "approved" | "changes_requested";
  clientName?: string;
  clientFeedback?: string;
  createdAt: string;
  decidedAt?: string;
}

const POSTIZ_CHANNELS: PostizChannelOption[] = [
  {
    id: "facebook",
    mappedPlatform: "facebook",
    label: "Facebook Page",
    maxChars: 2200,
    hookTip: "Mở đầu bằng câu hỏi/con số · Thả link ở Auto-Plug bình luận 1",
  },
  {
    id: "tiktok",
    mappedPlatform: "tiktok",
    label: "TikTok",
    maxChars: 300,
    hookTip: "Ngắn gọn dưới 220 ký tự · 3-5 hashtag ngách",
  },
  {
    id: "instagram",
    mappedPlatform: "instagram",
    label: "Instagram",
    maxChars: 2200,
    hookTip: "Ngắt đoạn thoáng · CTA lưu bài hoặc nhắn DM",
  },
  {
    id: "youtube",
    mappedPlatform: "youtube",
    label: "YouTube Shorts",
    maxChars: 500,
    hookTip: "Từ khóa chính ở 70 ký tự đầu tiên",
  },
  {
    id: "threads",
    mappedPlatform: "facebook",
    label: "Threads / X",
    maxChars: 500,
    hookTip: "Giọng trực diện, quan điểm rõ ràng dưới 350 ký tự",
  },
  {
    id: "zalo",
    mappedPlatform: "group",
    label: "Zalo OA / Nhóm",
    maxChars: 1000,
    hookTip: "Ưu tiên ưu đãi & nút đặt hàng / VietQR rõ ràng",
  },
];

const QUEUE_SLOTS_KEY = "socialflow_postiz_queue_slots_v1";
const APPROVAL_PACKS_KEY = "socialflow_approval_packs_v1";
const DEFAULT_GOLDEN_SLOTS = ["08:30", "11:45", "19:30", "21:00"];

const HEATMAP_DAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const HEATMAP_SLOTS = ["07:30", "08:30", "11:45", "15:00", "19:30", "21:00"];

interface PostizPublisherTabProps {
  lang: Language;
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  onAddPost: (post: Omit<ScheduledPost, "id" | "ownerId">) => void;
}

export function PostizPublisherTab({
  lang,
  fanpages,
  posts,
  onAddPost,
}: PostizPublisherTabProps) {
  const [subTab, setSubTab] = useState<"compose" | "approvals" | "analytics">("compose");

  const [selectedChannels, setSelectedChannels] = useState<string[]>(["facebook", "tiktok", "zalo"]);
  const [previewChannelId, setPreviewChannelId] = useState<string>("facebook");
  const [masterTitle, setMasterTitle] = useState(
    "3 lý do khách mua thử 1 lần rồi đặt định kỳ cả năm",
  );
  const [masterBody, setMasterBody] = useState(
    "Nhiều chủ shop tốn tiền chạy quảng cáo để kéo khách mới, nhưng lại bỏ quên 68% doanh thu đến từ khách quay lại.\n\nChỉ cần giữ đúng chất lượng nguyên bản, gửi lời nhắc chăm sóc ngày thứ +3 và tặng mã ưu đãi tái đặt ngày thứ +14 — tỷ lệ quay lại tăng gấp đôi mà chi phí Ads = 0đ.",
  );
  const [perChannelOverride, setPerChannelOverride] = useState<Record<string, string>>({});

  // Postiz signature controls: Auto-Plug + Auto-Repost + Golden Queue
  const [enableAutoPlug, setEnableAutoPlug] = useState(true);
  const [autoPlugDelayMin, setAutoPlugDelayMin] = useState(3);
  const [autoPlugText, setAutoPlugText] = useState(
    "Đặt hàng nhanh & nhận ưu đãi Freeship tại đây: https://socialflow.vn · Hoặc nhắn 'BAO GIA' để nhận mã VietQR trong 30 giây!",
  );
  const [enableAutoRepost, setEnableAutoRepost] = useState(true);
  const [repostAfterDays, setRepostAfterDays] = useState(14);
  const [goldenSlots, setGoldenSlots] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(QUEUE_SLOTS_KEY);
      if (saved) return JSON.parse(saved) as string[];
    } catch {
      // ignore
    }
    return DEFAULT_GOLDEN_SLOTS;
  });
  const [newSlotTime, setNewSlotTime] = useState("15:00");
  const [targetPageName, setTargetPageName] = useState(fanpages[0]?.name || "Fanpage Chính");
  const [notice, setNotice] = useState<string | null>(null);
  const [mediaAssets, setMediaAssets] = useState<MediaAssetItem[]>(() => loadMediaLibrary());
  const [attachedMedia, setAttachedMedia] = useState<{ name: string; dataUrl: string } | null>(() => {
    try {
      const raw = window.localStorage.getItem(MEDIA_PUBLISH_HANDOFF_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { name?: string; dataUrl?: string };
        if (parsed.dataUrl) return { name: parsed.name || "Ảnh từ Kho Media", dataUrl: parsed.dataUrl };
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);

  // Agency Client Approval Portal state
  const [approvalBrandName, setApprovalBrandName] = useState(fanpages[0]?.name || "ROAR COFFEE®");
  const [creatingApproval, setCreatingApproval] = useState(false);
  const [approvalPacks, setApprovalPacks] = useState<ApprovalPackRecord[]>(() => {
    try {
      const saved = window.localStorage.getItem(APPROVAL_PACKS_KEY);
      if (saved) return JSON.parse(saved) as ApprovalPackRecord[];
    } catch {
      // ignore
    }
    return [];
  });
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(QUEUE_SLOTS_KEY, JSON.stringify(goldenSlots));
    } catch {
      // ignore
    }
  }, [goldenSlots]);

  useEffect(() => {
    try {
      window.localStorage.setItem(APPROVAL_PACKS_KEY, JSON.stringify(approvalPacks.slice(0, 40)));
    } catch {
      // ignore
    }
  }, [approvalPacks]);

  const refreshApprovalPacks = async () => {
    try {
      const res = await fetch("/api/approvals");
      if (!res.ok) return;
      const data = (await res.json()) as { packs?: ApprovalPackRecord[] };
      if (Array.isArray(data.packs)) {
        setApprovalPacks((prev) => {
          const map = new Map<string, ApprovalPackRecord>();
          [...data.packs!, ...prev].forEach((p) => map.set(p.token, p));
          return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        });
      }
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    void refreshApprovalPacks();
  }, [subTab]);

  const toggleChannel = (id: string) => {
    setSelectedChannels((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((c) => c !== id);
      }
      return [...prev, id];
    });
    setPreviewChannelId(id);
  };

  const activePreviewChannel = useMemo(
    () => POSTIZ_CHANNELS.find((c) => c.id === previewChannelId) || POSTIZ_CHANNELS[0],
    [previewChannelId],
  );

  const buildAdaptedText = (channelId: string): string => {
    if (perChannelOverride[channelId]) return perChannelOverride[channelId];
    const base = masterBody.trim();
    if (channelId === "tiktok") {
      return `${masterTitle}\n${base.slice(0, 170)}...\n#SocialFlow #XuHuong #KinhDoanh`;
    }
    if (channelId === "threads") {
      return `${masterTitle}.\n\n${base.split("\n")[0] || base.slice(0, 220)}`;
    }
    if (channelId === "zalo") {
      return `[CẬP NHẬT] ${masterTitle}\n\n${base}\n\n👉 Nhắn 'TU VAN' ngay để nhận ưu đãi & mã VietQR!`;
    }
    if (channelId === "youtube") {
      return `${masterTitle} | Shorts\n${base.slice(0, 260)}`;
    }
    return `${masterTitle}\n\n${base}`;
  };

  const handleAutoAdaptAll = () => {
    const next: Record<string, string> = {};
    selectedChannels.forEach((id) => {
      next[id] = buildAdaptedText(id);
    });
    setPerChannelOverride(next);
    setNotice(
      lang === "vi"
        ? `Đã biến thể nội dung tối ưu chuẩn thuật toán cho ${selectedChannels.length} kênh.`
        : `Adapted copy for ${selectedChannels.length} channels.`,
    );
  };

  const computeNextSlotTimestamp = (slotIndex: number, extraDays = 0): string => {
    const slots = goldenSlots.length > 0 ? goldenSlots : DEFAULT_GOLDEN_SLOTS;
    const chosenSlot = slots[slotIndex % slots.length];
    const [hh, mm] = chosenSlot.split(":").map((v) => Number(v) || 0);
    const d = new Date();
    d.setDate(d.getDate() + extraDays + Math.floor(slotIndex / slots.length));
    d.setHours(hh, mm, 0, 0);
    if (d.getTime() < Date.now() + 15 * 60_000) {
      d.setDate(d.getDate() + 1);
    }
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const handleQueueMultiChannel = () => {
    if (!masterBody.trim()) return;
    let queuedCount = 0;

    selectedChannels.forEach((chId, idx) => {
      const ch = POSTIZ_CHANNELS.find((c) => c.id === chId) || POSTIZ_CHANNELS[0];
      const body = buildAdaptedText(chId);
      const plugSuffix =
        enableAutoPlug && autoPlugText.trim()
          ? `\n\n[Auto-Plug +${autoPlugDelayMin}m]: ${autoPlugText.trim()}`
          : "";

      const mappedContentType =
        ch.mappedPlatform === "tiktok" || ch.mappedPlatform === "youtube"
          ? "short_video"
          : ch.mappedPlatform === "instagram"
            ? "image_series"
            : "post";

      onAddPost({
        title: `[${ch.label}] ${masterTitle.trim() || "Bài đăng đa kênh"}`,
        content: `${body}${plugSuffix}`,
        contentType: mappedContentType,
        platform: ch.mappedPlatform,
        targetPage: targetPageName,
        scheduledAt: computeNextSlotTimestamp(idx),
        crossSharePages: [],
        status: "scheduled",
        estimatedReach: enableAutoPlug ? 6400 : 4200,
      });
      queuedCount += 1;

      if (enableAutoRepost) {
        onAddPost({
          title: `[Auto-Repost +${repostAfterDays}d · ${ch.label}] ${masterTitle.trim()}`,
          content: `[Tái đăng Evergreen góc nhìn mới]\n${body}${plugSuffix}`,
          contentType: mappedContentType,
          platform: ch.mappedPlatform,
          targetPage: targetPageName,
          scheduledAt: computeNextSlotTimestamp(idx, repostAfterDays),
          crossSharePages: [],
          status: "scheduled",
          estimatedReach: 3900,
        });
        queuedCount += 1;
      }
    });

    setNotice(
      lang === "vi"
        ? `Đã đẩy ${queuedCount} lịch đăng vào Hàng đợi Giờ Vàng (${selectedChannels.length} kênh${enableAutoPlug ? " + Auto-Plug" : ""}${enableAutoRepost ? ` + Tái đăng sau ${repostAfterDays} ngày` : ""}).`
        : `Queued ${queuedCount} scheduled slots across ${selectedChannels.length} channels.`,
    );
  };

  const handleCreateClientApprovalLink = async () => {
    if (!masterBody.trim() || creatingApproval) return;
    setCreatingApproval(true);
    setNotice(null);
    try {
      const items = selectedChannels.map((chId, idx) => {
        const ch = POSTIZ_CHANNELS.find((c) => c.id === chId) || POSTIZ_CHANNELS[0];
        return {
          channel: ch.label,
          platform: ch.mappedPlatform,
          title: masterTitle.trim() || "Bài đăng đa kênh",
          content: buildAdaptedText(chId),
          autoPlug: enableAutoPlug ? autoPlugText.trim() : undefined,
          scheduledAt: computeNextSlotTimestamp(idx),
        };
      });

      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName: approvalBrandName.trim() || targetPageName,
          campaignTitle: masterTitle.trim() || "Gói nội dung đa kênh",
          agencyName: "SocialFlow Agency Suite",
          items,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; pack?: ApprovalPackRecord; error?: string };
      if (!res.ok || !data.pack) {
        setNotice(data.error || "Không thể tạo liên kết trình duyệt khách hàng.");
        return;
      }
      setApprovalPacks((prev) => [data.pack!, ...prev].slice(0, 40));
      const shareUrl = `${window.location.origin}${window.location.pathname}?approval=${data.pack.token}`;
      void navigator.clipboard?.writeText(shareUrl);
      setCopiedToken(data.pack.token);
      setSubTab("approvals");
      setNotice(
        `Đã tạo & sao chép Link Duyệt Khách Hàng (không cần đăng nhập): ${shareUrl}`,
      );
    } catch {
      setNotice("Lỗi kết nối máy chủ tạo link duyệt.");
    } finally {
      setCreatingApproval(false);
    }
  };

  const handlePublishApprovedPack = (pack: ApprovalPackRecord) => {
    pack.items.forEach((item, idx) => {
      const platform = (["facebook", "tiktok", "instagram", "youtube", "group"].includes(item.platform)
        ? item.platform
        : "facebook") as SocialPlatform;
      onAddPost({
        title: `[Approved · ${item.channel}] ${item.title}`,
        content: item.autoPlug ? `${item.content}\n\n[Auto-Plug]: ${item.autoPlug}` : item.content,
        contentType: platform === "tiktok" || platform === "youtube" ? "short_video" : "post",
        platform,
        targetPage: pack.brandName,
        scheduledAt: item.scheduledAt || computeNextSlotTimestamp(idx),
        crossSharePages: [],
        status: "scheduled",
        estimatedReach: 6800,
      });
    });
    setNotice(`Đã đẩy toàn bộ ${pack.items.length} bài đã duyệt của ${pack.brandName} vào Lịch đăng!`);
  };

  // Best-Time Analytics Heatmap + Top Viral Recycler
  const heatmapMatrix = useMemo(() => {
    // Combine baseline VN GMT+7 benchmarks with live posts reach signals
    const baseScores: Record<string, number[]> = {
      "07:30": [68, 72, 70, 74, 76, 82, 85],
      "08:30": [86, 88, 91, 89, 87, 84, 80],
      "11:45": [92, 94, 95, 93, 96, 88, 86],
      "15:00": [64, 66, 68, 70, 72, 78, 75],
      "19:30": [94, 96, 97, 98, 95, 92, 94],
      "21:00": [88, 90, 92, 91, 93, 96, 95],
    };
    const boost = Math.min(4, Math.floor(posts.length / 4));
    return HEATMAP_SLOTS.map((slot) => ({
      slot,
      scores: baseScores[slot].map((s) => Math.min(99, s + (slot === "19:30" || slot === "11:45" ? boost : 0))),
      avg: Math.round(
        baseScores[slot].reduce((a, b) => a + b, 0) / baseScores[slot].length,
      ),
    }));
  }, [posts.length]);

  const topViralPosts = useMemo(() => {
    return [...posts]
      .sort((a, b) => (b.estimatedReach || 0) - (a.estimatedReach || 0))
      .slice(0, 6);
  }, [posts]);

  const handleApplyOptimalSlots = () => {
    const top4 = [...heatmapMatrix]
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 4)
      .map((r) => r.slot)
      .sort();
    setGoldenSlots(top4);
    setNotice(`Đã áp dụng 4 khung Giờ Vàng hiệu suất cao nhất vào Hàng đợi: ${top4.join(" · ")}`);
  };

  const handleRemixViralPost = (post: ScheduledPost) => {
    setMasterTitle(`[Remix góc nhìn mới] ${post.title.replace(/^\[.*?\]\s*/, "")}`);
    setMasterBody(
      `Góc nhìn thực tế cập nhật mới nhất từ bài viết được quan tâm nhiều nhất tuần qua:\n\n${post.content.slice(0, 320)}\n\n👉 Bạn áp dụng cách này thấy hiệu quả ở điểm nào nhất? Bình luận bên dưới nhé!`,
    );
    setPerChannelOverride({});
    setSubTab("compose");
    setNotice("Đã nạp bài Top Viral vào trình soạn Publish Hub với góc nhìn Remix mới!");
  };

  return (
    <div className="space-y-4">
      {/* Header + Sub-Tab Navigation */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Share2 className="w-4 h-4 text-blue-600" />
            <span>SocialFlow Multi-Channel Publish Hub</span>
            <span aria-hidden="true">·</span>
            <span>Auto-Plug · Cổng Duyệt Agency · Giờ Vàng & Tái Chế Viral</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white">
            Xuất bản 6 kênh, duyệt bài không cần đăng nhập & tối ưu Giờ Vàng
          </h2>
        </div>

        <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setSubTab("compose")}
            className={`min-h-[34px] px-3 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 whitespace-nowrap ${
              subTab === "compose"
                ? "bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Soạn & Auto-Plug</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("approvals")}
            className={`min-h-[34px] px-3 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 whitespace-nowrap ${
              subTab === "approvals"
                ? "bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Cổng Duyệt Agency ({approvalPacks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("analytics")}
            className={`min-h-[34px] px-3 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 whitespace-nowrap ${
              subTab === "analytics"
                ? "bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Giờ Vàng & Viral</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
          <span className="break-all">{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-semibold hover:underline shrink-0">
            Đóng
          </button>
        </div>
      )}

      {/* SUBTAB 1: MULTI-CHANNEL COMPOSER + AUTO-PLUG + SHARE APPROVAL LINK */}
      {subTab === "compose" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left 7 cols: Composer */}
          <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
            {/* Channel Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 dark:text-white">
                  1. Chọn kênh xuất bản đồng loạt ({selectedChannels.length}/6)
                </span>
                <button
                  type="button"
                  onClick={handleAutoAdaptAll}
                  className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Biến thể theo từng nền tảng</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {POSTIZ_CHANNELS.map((ch) => {
                  const selected = selectedChannels.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleChannel(ch.id)}
                      className={`min-h-[34px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                        selected
                          ? "bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      {ch.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Master Copy */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tiêu đề / Hook chính
                </label>
                <input
                  type="text"
                  value={masterTitle}
                  onChange={(e) => setMasterTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Fanpage / Thương hiệu đích
                </label>
                <input
                  type="text"
                  value={approvalBrandName}
                  onChange={(e) => {
                    setApprovalBrandName(e.target.value);
                    setTargetPageName(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nội dung gốc (Master Copy)
              </label>
              <textarea
                rows={4}
                value={masterBody}
                onChange={(e) => setMasterBody(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 leading-relaxed"
              />
            </div>

            {/* Attached Media from Central Media Library */}
            <div className="text-xs space-y-2 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Ảnh đính kèm từ Kho Media tập trung
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMediaAssets(loadMediaLibrary());
                      setMediaPickerOpen((v) => !v);
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md inline-flex items-center gap-1"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{mediaPickerOpen ? "Đóng Kho Media" : "Chọn từ Kho Media"}</span>
                  </button>
                  {attachedMedia && (
                    <button
                      type="button"
                      onClick={() => setAttachedMedia(null)}
                      className="text-[11px] text-slate-500 hover:text-red-600"
                    >
                      Gỡ ảnh
                    </button>
                  )}
                </div>
              </div>
              {attachedMedia && (
                <div className="flex items-center gap-2.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <img
                    src={attachedMedia.dataUrl}
                    alt={attachedMedia.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-md object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">
                      {attachedMedia.name}
                    </div>
                    <div className="text-[11px] text-emerald-700">Đã gắn sẵn cho cả {selectedChannels.length} kênh xuất bản</div>
                  </div>
                </div>
              )}
              {mediaPickerOpen && (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  {mediaAssets.slice(0, 12).map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => {
                        setAttachedMedia({ name: asset.name, dataUrl: asset.dataUrl });
                        setMediaPickerOpen(false);
                      }}
                      className="text-left group"
                    >
                      <img
                        src={asset.dataUrl}
                        alt={asset.name}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-square object-cover rounded-md border border-slate-200 group-hover:border-blue-500"
                      />
                      <div className="text-[10px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                        {asset.name}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Auto-Plug & Evergreen Auto-Repost */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <MessageSquarePlus className="w-3.5 h-3.5 text-blue-600" />
                    <span>Auto-Plug bình luận 1</span>
                  </label>
                  <input
                    type="checkbox"
                    checked={enableAutoPlug}
                    onChange={(e) => setEnableAutoPlug(e.target.checked)}
                  />
                </div>
                {enableAutoPlug && (
                  <>
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span className="text-slate-500">Trễ sau đăng:</span>
                      {[1, 3, 10].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setAutoPlugDelayMin(m)}
                          className={`px-2 py-0.5 rounded font-mono ${
                            autoPlugDelayMin === m
                              ? "bg-blue-600 text-white"
                              : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          +{m}m
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      value={autoPlugText}
                      onChange={(e) => setAutoPlugText(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                    />
                  </>
                )}
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <Repeat className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Evergreen Auto-Repost</span>
                  </label>
                  <input
                    type="checkbox"
                    checked={enableAutoRepost}
                    onChange={(e) => setEnableAutoRepost(e.target.checked)}
                  />
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Tự nhân bản & tái đăng lại bài viết evergreen vào khung giờ vàng để kéo thêm lượt tiếp cận tự nhiên.
                </p>
                {enableAutoRepost && (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="text-slate-500">Chu kỳ:</span>
                    {[7, 14, 30].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setRepostAfterDays(d)}
                        className={`px-2 py-0.5 rounded font-mono ${
                          repostAfterDays === d
                            ? "bg-emerald-600 text-white"
                            : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        +{d} ngày
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleQueueMultiChannel}
                className="min-h-[40px] px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center gap-1.5"
              >
                <CalendarClock className="w-4 h-4" />
                <span>Đẩy {selectedChannels.length} kênh vào Hàng đợi Giờ Vàng</span>
              </button>
              <button
                type="button"
                disabled={creatingApproval}
                onClick={() => void handleCreateClientApprovalLink()}
                className="min-h-[40px] px-4 text-xs font-semibold text-slate-900 dark:text-white bg-amber-100 dark:bg-amber-900/40 hover:bg-amber-200 border border-amber-300 dark:border-amber-700 rounded-lg inline-flex items-center gap-1.5"
              >
                {creatingApproval ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Link2 className="w-4 h-4" />
                )}
                <span>Tạo Link Duyệt Khách Hàng (Không cần Login)</span>
              </button>
            </div>
          </div>

          {/* Right 5 cols: Live Preview + Golden Slots */}
          <div className="xl:col-span-5 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-900 dark:text-white">
                  Xem trước thực tế: {activePreviewChannel.label}
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  {buildAdaptedText(activePreviewChannel.id).length}/{activePreviewChannel.maxChars}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {selectedChannels.map((chId) => {
                  const ch = POSTIZ_CHANNELS.find((c) => c.id === chId);
                  if (!ch) return null;
                  return (
                    <button
                      key={chId}
                      type="button"
                      onClick={() => setPreviewChannelId(chId)}
                      className={`px-2 py-1 text-[11px] font-semibold rounded-md ${
                        previewChannelId === chId
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {ch.label}
                    </button>
                  );
                })}
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-2">
                <div className="text-[11px] text-slate-500">{activePreviewChannel.hookTip}</div>
                <textarea
                  rows={5}
                  value={buildAdaptedText(activePreviewChannel.id)}
                  onChange={(e) =>
                    setPerChannelOverride((prev) => ({
                      ...prev,
                      [activePreviewChannel.id]: e.target.value,
                    }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs leading-relaxed"
                />
                {enableAutoPlug && (
                  <div className="p-2 rounded bg-blue-50 dark:bg-blue-950/30 text-[11px] text-blue-800 dark:text-blue-200">
                    <strong>Auto-Plug (+{autoPlugDelayMin}m):</strong> {autoPlugText}
                  </div>
                )}
              </div>
            </div>

            {/* Golden-Hour Queue Slots */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  <span>Hàng đợi Giờ Vàng (GMT+7)</span>
                </span>
                <span className="font-mono text-[11px] text-slate-500">{goldenSlots.length} khung giờ</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {goldenSlots.map((slot) => (
                  <span
                    key={slot}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-xs font-semibold"
                  >
                    {slot}
                    <button
                      type="button"
                      onClick={() =>
                        setGoldenSlots((prev) =>
                          prev.length > 1 ? prev.filter((s) => s !== slot) : prev,
                        )
                      }
                      className="text-slate-400 hover:text-red-500"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={newSlotTime}
                  onChange={(e) => setNewSlotTime(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newSlotTime && !goldenSlots.includes(newSlotTime)) {
                      setGoldenSlots((prev) => [...prev, newSlotTime].sort());
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-blue-600 text-white rounded-lg"
                >
                  Thêm khung giờ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: AGENCY MULTI-BRAND CLIENT APPROVAL PORTAL */}
      {subTab === "approvals" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                Cổng Duyệt Bài Agency Đa Thương Hiệu (Shareable Client Portal)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Gửi link công khai không cần đăng nhập cho khách hàng/sếp xem trước từng nền tảng, bấm Duyệt hoặc Góp ý trực tiếp.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshApprovalPacks()}
              className="min-h-[34px] px-3 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Cập nhật trạng thái</span>
            </button>
          </div>

          {approvalPacks.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
              <p>Chưa có gói duyệt khách hàng nào.</p>
              <button
                type="button"
                onClick={() => setSubTab("compose")}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg"
              >
                Quay lại tạo Link Duyệt đầu tiên
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {approvalPacks.map((pack) => {
                const shareUrl = `${window.location.origin}${window.location.pathname}?approval=${pack.token}`;
                return (
                  <div key={pack.token} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-slate-950 dark:text-white">
                          {pack.brandName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
                          {pack.campaignTitle}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-bold ${
                            pack.status === "approved"
                              ? "text-emerald-600"
                              : pack.status === "changes_requested"
                                ? "text-amber-600"
                                : "text-blue-600"
                          }`}
                        >
                          {pack.status === "approved"
                            ? "Khách đã duyệt"
                            : pack.status === "changes_requested"
                              ? "Yêu cầu sửa"
                              : "Chờ khách duyệt"}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {pack.items.length} kênh · Tạo {new Date(pack.createdAt).toLocaleString("vi-VN")}
                        {pack.clientName ? ` · Duyệt bởi: ${pack.clientName}` : ""}
                      </div>
                      {pack.clientFeedback && (
                        <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 px-2.5 py-1.5 rounded-lg">
                          Góp ý khách hàng: “{pack.clientFeedback}”
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(shareUrl);
                          setCopiedToken(pack.token);
                          window.setTimeout(() => setCopiedToken(null), 1800);
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg inline-flex items-center gap-1"
                      >
                        {copiedToken === pack.token ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedToken === pack.token ? "Đã chép link" : "Chép Link"}</span>
                      </button>
                      <a
                        href={`?approval=${encodeURIComponent(pack.token)}`}
                        className="px-2.5 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 rounded-lg inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Mở Cổng Duyệt</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handlePublishApprovedPack(pack)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Đẩy lịch đăng</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: BEST-TIME ANALYTICS HEATMAP & TOP VIRAL RECYCLER */}
      {subTab === "analytics" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Best-Time Heatmap */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-blue-600" />
                  <span>Bản đồ nhiệt Giờ Vàng tương tác (GMT+7)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Điểm hiệu suất 0–100 đo theo khung giờ & ngày trong tuần để tự tối ưu Hàng đợi Giờ Vàng.
                </p>
              </div>
              <button
                type="button"
                onClick={handleApplyOptimalSlots}
                className="min-h-[34px] px-3 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Áp dụng 4 giờ tối ưu</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-center border-collapse text-xs">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 text-left font-semibold">Khung giờ</th>
                    {HEATMAP_DAYS.map((d) => (
                      <th key={d} className="py-2 font-semibold">
                        {d}
                      </th>
                    ))}
                    <th className="py-2 font-semibold text-right">TB</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {heatmapMatrix.map((row) => (
                    <tr key={row.slot}>
                      <td className="py-2 text-left font-mono font-semibold text-slate-900 dark:text-white">
                        {row.slot}
                      </td>
                      {row.scores.map((score, i) => (
                        <td key={i} className="p-1">
                          <div
                            className={`py-1.5 rounded font-mono tabular-nums text-[11px] font-semibold ${
                              score >= 92
                                ? "bg-emerald-600 text-white"
                                : score >= 84
                                  ? "bg-blue-600 text-white"
                                  : score >= 74
                                    ? "bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200"
                                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                            }`}
                          >
                            {score}
                          </div>
                        </td>
                      ))}
                      <td className="py-2 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                        {row.avg}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Viral Post Recycler */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-600" />
                <span>Tái chế bài Top Viral (Evergreen Recycler)</span>
              </h3>
              <p className="text-xs text-slate-500">
                Chọn bài viết có lượt tiếp cận dự kiến cao nhất để Remix góc nhìn mới & tái xuất bản 1 chạm.
              </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {topViralPosts.map((post) => (
                <div key={post.id} className="py-2.5 flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                      {post.title}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {post.platform.toUpperCase()} · ~{(post.estimatedReach || 0).toLocaleString("vi-VN")} reach · {post.scheduledAt}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemixViralPost(post)}
                    className="px-2.5 py-1.5 text-[11px] font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Repeat className="w-3 h-3" />
                    <span>Remix</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
