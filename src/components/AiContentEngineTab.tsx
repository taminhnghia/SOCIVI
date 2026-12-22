import React, { useEffect, useState } from "react";
import {
  CalendarPlus,
  Check,
  Copy,
  Cpu,
  Globe,
  Layers,
  Link2,
  Loader2,
  Plus,
  Rss,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  Wand2,
} from "lucide-react";
import type { FanpageAccount, Language, PersonaProfile, ScheduledPost, SocialPlatform } from "../types/app";
import { stopSmartTts, synthesizeAndPlaySmartTts } from "../utils/smartTtsClient";

type ContentPillarId = "education" | "case-study" | "offer" | "storytelling";
type EngineToneId = "expert" | "viral-short" | "story-warm" | "bilingual";

interface AtomizedAsset {
  id: string;
  formatLabel: string;
  platform: SocialPlatform;
  title: string;
  body: string;
  autoPlug?: string;
}

interface SavedRssFeed {
  id: string;
  name: string;
  url: string;
}

interface HarvestResult {
  url: string;
  sourceType: "rss" | "youtube" | "article";
  sourceTitle: string;
  summary: string;
  keyPoints: string[];
  suggestedHook: string;
  suggestedBrief: string;
  rssItems: { title: string; link: string; summary: string }[];
  harvestedAt: string;
}

interface AiContentEngineTabProps {
  lang: Language;
  persona: PersonaProfile;
  fanpages: FanpageAccount[];
  onSchedulePost: (post: Omit<ScheduledPost, "id" | "ownerId">) => void;
}

const ENGINE_PREFS_KEY = "socialflow_content_engine_v1";
const RSS_FEEDS_KEY = "socialflow_rss_feeds_v1";

const DEFAULT_RSS_FEEDS: SavedRssFeed[] = [
  {
    id: "rss-vnexpress-kd",
    name: "VnExpress Kinh Doanh",
    url: "https://vnexpress.net/rss/kinh-doanh.rss",
  },
  {
    id: "rss-cafef-tt",
    name: "CafeF Thị Trường",
    url: "https://cafef.vn/thi-truong.rss",
  },
  {
    id: "rss-tc",
    name: "TechCrunch Startups",
    url: "https://techcrunch.com/feed/",
  },
];

const PILLARS: Array<{ id: ContentPillarId; labelVi: string; labelEn: string; ratio: string }> = [
  { id: "education", labelVi: "Giáo dục & Insight", labelEn: "Education & Insight", ratio: "40%" },
  { id: "case-study", labelVi: "Bằng chứng & Case Study", labelEn: "Proof & Case Study", ratio: "25%" },
  { id: "storytelling", labelVi: "Hậu trường & Kể chuyện", labelEn: "Founder Story", ratio: "20%" },
  { id: "offer", labelVi: "Bán hàng & Ưu đãi", labelEn: "Direct Offer / CTA", ratio: "15%" },
];

const TONES: Array<{ id: EngineToneId; labelVi: string; labelEn: string }> = [
  { id: "expert", labelVi: "Chuyên gia thực chiến", labelEn: "Practical Expert" },
  { id: "viral-short", labelVi: "Bắt trend ngắn gọn", labelEn: "Punchy Viral" },
  { id: "story-warm", labelVi: "Kể chuyện gần gũi", labelEn: "Warm Storytelling" },
  { id: "bilingual", labelVi: "Song ngữ Việt – Anh", labelEn: "Bilingual VN – EN" },
];

function buildAtomizedPack(params: {
  sourceBrief: string;
  pillar: ContentPillarId;
  tone: EngineToneId;
  brandName: string;
  ctaOffer: string;
}): AtomizedAsset[] {
  const brief = params.sourceBrief.trim();
  const shortHook = brief.split(/[.!?\n]+/)[0]?.trim() || brief.slice(0, 90);
  const brand = params.brandName || "Thương hiệu của bạn";
  const cta = params.ctaOffer || "Nhắn 'TU VAN' hoặc bấm link Bio để nhận ưu đãi hôm nay";

  const pillarAngleMap: Record<ContentPillarId, string> = {
    education: "3 điểm mấu chốt ít ai để ý nhưng quyết định 80% hiệu quả",
    "case-study": "Kết quả thực tế sau 14 ngày áp dụng tại hệ thống khách hàng",
    storytelling: "Câu chuyện thật phía sau cách tụi mình làm sản phẩm mỗi sáng",
    offer: "Ưu đãi giới hạn hôm nay — giải quyết thẳng vấn đề của bạn",
  };
  const angle = pillarAngleMap[params.pillar];
  const isBilingual = params.tone === "bilingual";

  return [
    {
      id: "fb-long",
      formatLabel: "01. Facebook Storytelling + Auto-Plug",
      platform: "facebook",
      title: `${shortHook} — ${angle}`,
      body: isBilingual
        ? `${shortHook}.\n\nNhiều khách hàng của ${brand} từng gặp đúng tình trạng này trước khi đổi cách làm:\n• Bước 1: Chuẩn hóa chất lượng cốt lõi thay vì chạy theo số lượng.\n• Bước 2: Đo lường phản hồi thật và tối ưu đúng điểm chạm.\n• Bước 3: Biến khách mua 1 lần thành khách trung thành định kỳ.\n\nIn English: Today at ${brand}, we focus on consistent quality, measurable customer feedback, and effortless repeat ordering.\n\n👉 ${cta}`
        : `${shortHook}.\n\n${angle} tại ${brand}:\n\n1. Đừng chỉ tập trung kéo khách mới mà quên mất trải nghiệm lần đầu.\n2. Tối ưu đúng chi tiết khiến khách nhớ ngay: ${brief.slice(0, 140)}.\n3. Giữ quy trình gọn gàng để khách muốn quay lại đặt thêm ngay trong tháng.\n\nBạn đang vướng ở bước nào nhất? Bình luận bên dưới để ${brand} hỗ trợ trực tiếp nhé!`,
      autoPlug: `Link xem chi tiết & nhận mã ưu đãi VietQR từ ${brand}: ${cta}`,
    },
    {
      id: "tiktok-30s",
      formatLabel: "02. Kịch bản Video Ngắn 30s (TikTok / Reels)",
      platform: "tiktok",
      title: `Hook 3s: Đừng bỏ qua nếu bạn quan tâm đến ${shortHook.slice(0, 48)}`,
      body: isBilingual
        ? `[00-03s Hook]: Đừng lướt qua nha! ${shortHook}.\n[04-18s Thân bài]: Đây là cách ${brand} xử lý gọn chỉ trong 3 bước thực tế. Today we share our real behind-the-scenes process so you get better results faster.\n[19-30s CTA]: ${cta}!`
        : `[00-03s Hook]: Khoan đã! Bạn có biết vì sao ${shortHook.toLowerCase()} lại tạo ra khác biệt lớn vậy không?\n[04-18s Thân bài]: Thay vì làm theo cảm tính, đội ngũ ${brand} tập trung đúng 1 việc: ${brief.slice(0, 150)}. Kết quả là khách dùng 1 lần là giới thiệu thêm bạn bè.\n[19-30s CTA]: Lưu video này lại và ${cta}!`,
    },
    {
      id: "carousel-5",
      formatLabel: "03. Dàn ý Carousel 5 Slide (Instagram / Facebook)",
      platform: "instagram",
      title: `Carousel 5 Slide: ${shortHook.slice(0, 60)}`,
      body: `Slide 1 (Bìa Hook): ${shortHook} — ${angle}\nSlide 2 (Vấn đề): Sai lầm phổ biến khiến 70% người làm tốn thời gian & chi phí.\nSlide 3 (Giải pháp): Cách ${brand} triển khai từ ${brief.slice(0, 95)}.\nSlide 4 (Bằng chứng): Tiết kiệm thời gian xử lý & tăng tỷ lệ quay lại rõ rệt.\nSlide 5 (CTA): Lưu bài viết này · ${cta}.`,
    },
    {
      id: "thread-3",
      formatLabel: "04. Chuỗi 3 Bài Ngắn (Threads / LinkedIn)",
      platform: "facebook",
      title: `Thread: Góc nhìn thực chiến về ${shortHook.slice(0, 52)}`,
      body: `1/ ${shortHook}. Đây là bài học thực tế nhất từ ${brand} trong tuần này.\n\n2/ Khi đi sâu vào dữ liệu thật: ${brief.slice(0, 140)} — yếu tố thắng không nằm ở việc nói hay, mà ở tính đều đặn và minh bạch.\n\n3/ Nếu bạn muốn nhận checklist triển khai chi tiết: ${cta}.`,
    },
    {
      id: "zalo-broadcast",
      formatLabel: "05. Tin nhắn Zalo OA / Nhóm Khách Hàng",
      platform: "group",
      title: `[${brand}] ${shortHook.slice(0, 55)}`,
      body: `Chào anh/chị,\n${brand} gửi nhanh cập nhật mới nhất: ${brief.slice(0, 160)}.\n\n🎁 Đặc quyền riêng cho khách trong nhóm: ${cta}.\nAnh/chị chỉ cần nhắn 'OK' để bên em giữ suất và gửi mã VietQR ạ!`,
    },
    {
      id: "newsletter-summary",
      formatLabel: "06. Bản tin Email / Tóm tắt Blog SEO",
      platform: "youtube",
      title: `Bản tin chuyên sâu: ${shortHook}`,
      body: `Tóm tắt nhanh cho người bận rộn:\n• Chủ đề: ${shortHook}\n• Trọng tâm: ${brief.slice(0, 190)}\n• Hành động gợi ý tuần này: Áp dụng theo checklist của ${brand} để đo lường kết quả sau 7 ngày.\n• Liên hệ / Đặt lịch: ${cta}.`,
    },
  ];
}

export function AiContentEngineTab({
  lang,
  persona,
  fanpages,
  onSchedulePost,
}: AiContentEngineTabProps) {
  const [sourceBrief, setSourceBrief] = useState(
    "Cách chuẩn hóa quy trình rang mộc nguyên bản và chăm sóc khách sỉ định kỳ giúp giữ chân 82% quán đối tác mà không cần giảm giá phá thị trường.",
  );
  const [pillar, setPillar] = useState<ContentPillarId>("education");
  const [tone, setTone] = useState<EngineToneId>("expert");
  const [ctaOffer, setCtaOffer] = useState(
    "Nhắn 'BAO GIA' hoặc quét VietQR nhận mẫu thử & bảng giá sỉ mới nhất",
  );
  const [generating, setGenerating] = useState(false);

  // URL / RSS / YouTube Harvester State
  const [harvestUrl, setHarvestUrl] = useState("");
  const [harvesting, setHarvesting] = useState(false);
  const [harvestError, setHarvestError] = useState<string | null>(null);
  const [harvestResult, setHarvestResult] = useState<HarvestResult | null>(null);
  const [rssFeeds, setRssFeeds] = useState<SavedRssFeed[]>(() => {
    try {
      const saved = window.localStorage.getItem(RSS_FEEDS_KEY);
      if (saved) return JSON.parse(saved) as SavedRssFeed[];
    } catch {
      // ignore
    }
    return DEFAULT_RSS_FEEDS;
  });
  const [newFeedName, setNewFeedName] = useState("");

  const [assets, setAssets] = useState<AtomizedAsset[]>(() =>
    buildAtomizedPack({
      sourceBrief:
        "Cách chuẩn hóa quy trình rang mộc nguyên bản và chăm sóc khách sỉ định kỳ giúp giữ chân 82% quán đối tác mà không cần giảm giá phá thị trường.",
      pillar: "education",
      tone: "expert",
      brandName: persona.name,
      ctaOffer: "Nhắn 'BAO GIA' hoặc quét VietQR nhận mẫu thử & bảng giá sỉ mới nhất",
    }),
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [scheduledIds, setScheduledIds] = useState<Record<string, boolean>>({});
  const [speakingAssetId, setSpeakingAssetId] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ENGINE_PREFS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          pillar?: ContentPillarId;
          tone?: EngineToneId;
          ctaOffer?: string;
        };
        if (parsed.pillar) setPillar(parsed.pillar);
        if (parsed.tone) setTone(parsed.tone);
        if (parsed.ctaOffer) setCtaOffer(parsed.ctaOffer);
      }
    } catch {
      // ignore
    }
    return () => stopSmartTts();
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        ENGINE_PREFS_KEY,
        JSON.stringify({ pillar, tone, ctaOffer }),
      );
    } catch {
      // ignore
    }
  }, [pillar, tone, ctaOffer]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RSS_FEEDS_KEY, JSON.stringify(rssFeeds));
    } catch {
      // ignore
    }
  }, [rssFeeds]);

  const handleHarvestUrl = async (targetUrl?: string) => {
    const cleanUrl = (targetUrl ?? harvestUrl).trim();
    if (!cleanUrl) return;
    setHarvestUrl(cleanUrl);
    setHarvesting(true);
    setHarvestError(null);
    try {
      const res = await fetch("/api/content/harvest-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: cleanUrl,
          language: lang,
          brandVoice: `${persona.name} · ${tone}`,
        }),
      });
      const data = (await res.json()) as Partial<HarvestResult> & { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setHarvestError(data.error || "Không thể thu thập nội dung từ liên kết này.");
        return;
      }
      const result: HarvestResult = {
        url: data.url || cleanUrl,
        sourceType: data.sourceType || "article",
        sourceTitle: data.sourceTitle || cleanUrl,
        summary: data.summary || "",
        keyPoints: data.keyPoints || [],
        suggestedHook: data.suggestedHook || "",
        suggestedBrief: data.suggestedBrief || data.summary || data.sourceTitle || "",
        rssItems: data.rssItems || [],
        harvestedAt: data.harvestedAt || new Date().toISOString(),
      };
      setHarvestResult(result);
      setSourceBrief(result.suggestedBrief);
      setAssets(
        buildAtomizedPack({
          sourceBrief: result.suggestedBrief,
          pillar,
          tone,
          brandName: persona.name,
          ctaOffer,
        }),
      );
      setScheduledIds({});
    } catch {
      setHarvestError("Lỗi kết nối máy chủ thu thập nguồn tin.");
    } finally {
      setHarvesting(false);
    }
  };

  const handleSaveRssFeed = () => {
    const cleanUrl = harvestUrl.trim();
    if (!cleanUrl.startsWith("https://")) return;
    const label =
      newFeedName.trim() ||
      cleanUrl.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0] ||
      "Nguồn tin mới";
    setRssFeeds((prev) => [{ id: `rss-${Date.now()}`, name: label, url: cleanUrl }, ...prev]);
    setNewFeedName("");
  };

  const handleAtomize = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceBrief.trim()) return;
    setGenerating(true);
    window.setTimeout(() => {
      setAssets(
        buildAtomizedPack({
          sourceBrief,
          pillar,
          tone,
          brandName: persona.name,
          ctaOffer,
        }),
      );
      setScheduledIds({});
      setGenerating(false);
    }, 240);
  };

  const handleScheduleSingle = (asset: AtomizedAsset) => {
    const dt = new Date(Date.now() + 2 * 3600_000)
      .toISOString()
      .slice(0, 16)
      .replace("T", " ");
    onSchedulePost({
      title: asset.title,
      content: asset.autoPlug ? `${asset.body}\n\n[Auto-Plug]: ${asset.autoPlug}` : asset.body,
      contentType:
        asset.platform === "tiktok" || asset.platform === "youtube"
          ? "short_video"
          : asset.platform === "instagram"
            ? "image_series"
            : "post",
      platform: asset.platform,
      targetPage: fanpages[0]?.name || "Fanpage Chính",
      scheduledAt: dt,
      crossSharePages: [],
      status: "scheduled",
      estimatedReach: 4800,
    });
    setScheduledIds((prev) => ({ ...prev, [asset.id]: true }));
  };

  const handleScheduleAllAssets = () => {
    assets.forEach((asset, idx) => {
      const dt = new Date(Date.now() + (idx + 1) * 4 * 3600_000)
        .toISOString()
        .slice(0, 16)
        .replace("T", " ");
      onSchedulePost({
        title: asset.title,
        content: asset.autoPlug ? `${asset.body}\n\n[Auto-Plug]: ${asset.autoPlug}` : asset.body,
        contentType:
          asset.platform === "tiktok" || asset.platform === "youtube"
            ? "short_video"
            : asset.platform === "instagram"
              ? "image_series"
              : "post",
        platform: asset.platform,
        targetPage: fanpages[0]?.name || "Fanpage Chính",
        scheduledAt: dt,
        crossSharePages: [],
        status: "scheduled",
        estimatedReach: 4800,
      });
    });
    const map: Record<string, boolean> = {};
    assets.forEach((a) => {
      map[a.id] = true;
    });
    setScheduledIds(map);
  };

  const handleListenAsset = async (asset: AtomizedAsset) => {
    if (speakingAssetId === asset.id) {
      stopSmartTts();
      setSpeakingAssetId(null);
      return;
    }
    setTtsNotice(null);
    setSpeakingAssetId(asset.id);
    const res = await synthesizeAndPlaySmartTts({
      scriptText: asset.body,
      voiceName: "Kore",
      ttsLanguage: "auto",
      uiLang: lang,
      autoPlay: true,
      onEnd: () => setSpeakingAssetId(null),
      onError: (err) => {
        setTtsNotice(err);
        setSpeakingAssetId(null);
      },
    });
    if (res.notice) setTtsNotice(res.notice);
  };

  return (
    <div className="space-y-4">
      {/* NEW: TRẠM THU THẬP NGUỒN TIN (URL / RSS / YOUTUBE -> AI CONTENT ENGINE) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
              <Rss className="w-4 h-4 text-amber-600" />
              <span>Trạm Thu Thập Nguồn Tin (URL Bài Báo / RSS Feed / YouTube → AI Content Engine)</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dán đường dẫn HTTPS hoặc chọn 1 nguồn RSS đã lưu để AI tự bóc ý chính và nhân bản ngay thành 6 định dạng đa kênh.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {rssFeeds.map((feed) => (
              <div
                key={feed.id}
                className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden"
              >
                <button
                  type="button"
                  disabled={harvesting}
                  onClick={() => void handleHarvestUrl(feed.url)}
                  className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 whitespace-nowrap"
                >
                  {feed.name}
                </button>
                <button
                  type="button"
                  onClick={() => setRssFeeds((prev) => prev.filter((f) => f.id !== feed.id))}
                  title="Gỡ nguồn RSS"
                  className="px-1.5 py-1 text-slate-400 hover:text-red-500 border-l border-slate-200 dark:border-slate-700"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex-1 relative">
            <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="url"
              value={harvestUrl}
              onChange={(e) => setHarvestUrl(e.target.value)}
              placeholder="https://vnexpress.net/rss/kinh-doanh.rss hoặc link bài báo / YouTube..."
              className="w-full min-h-[38px] pl-8 pr-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
          <input
            type="text"
            value={newFeedName}
            onChange={(e) => setNewFeedName(e.target.value)}
            placeholder="Tên gợi nhớ RSS (tùy chọn)"
            className="sm:w-44 min-h-[38px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={handleSaveRssFeed}
            className="min-h-[38px] px-3 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Lưu RSS</span>
          </button>
          <button
            type="button"
            disabled={harvesting || !harvestUrl.trim()}
            onClick={() => void handleHarvestUrl()}
            className="min-h-[38px] px-4 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 disabled:opacity-60 rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            {harvesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
            <span>{harvesting ? "Đang bóc tách..." : "Thu thập & Bóc tách AI"}</span>
          </button>
        </div>

        {harvestError && (
          <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {harvestError}
          </div>
        )}

        {harvestResult && (
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-slate-900 dark:text-white">
                [{harvestResult.sourceType.toUpperCase()}] {harvestResult.sourceTitle}
              </div>
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                Đã tự động nạp Brief & cập nhật 6 bài bên dưới
              </span>
            </div>
            {harvestResult.rssItems.length > 0 && (
              <div className="space-y-1 pt-1 border-t border-slate-200 dark:border-slate-700">
                <div className="text-[11px] font-semibold text-slate-500">
                  Chọn 1 bài cụ thể trong RSS Feed để nhân bản sâu:
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                  {harvestResult.rssItems.map((it, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        const brief = `${it.title}. ${it.summary}`;
                        setSourceBrief(brief);
                        setAssets(
                          buildAtomizedPack({
                            sourceBrief: brief,
                            pillar,
                            tone,
                            brandName: persona.name,
                            ctaOffer,
                          }),
                        );
                        setScheduledIds({});
                      }}
                      className="text-left p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-500 transition-colors"
                    >
                      <div className="font-semibold text-slate-900 dark:text-white line-clamp-1">
                        {it.title}
                      </div>
                      <div className="text-[11px] text-slate-500 line-clamp-1">{it.summary}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Engine Control Bar */}
      <form
        onSubmit={handleAtomize}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-blue-600" />
              <span>
                {lang === "vi"
                  ? "AI Content Engine — 1 Đầu vào → 6 Tài sản Nội dung Đa kênh"
                  : "AI Content Engine — 1 Brief to 6 Multi-Channel Assets"}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Dán ý tưởng, bài báo hoặc bóc tách từ trạm URL/RSS phía trên · Chọn Trụ cột & Giọng thương hiệu → Xuất đồng loạt 6 định dạng + Đẩy lịch 1 chạm.
            </p>
          </div>
          <button
            type="button"
            onClick={handleScheduleAllAssets}
            className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>Lên lịch cả 6 bài vào Publish Hub</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-7 space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Nguồn nội dung đầu vào (Chủ đề / Bài báo / Ghi chú bán hàng)
            </label>
            <textarea
              rows={3}
              required
              value={sourceBrief}
              onChange={(e) => setSourceBrief(e.target.value)}
              placeholder="Dán đoạn tin tức, mô tả sản phẩm hoặc ghi chú cuộc họp..."
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="lg:col-span-5 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Trụ cột nội dung
                </label>
                <select
                  value={pillar}
                  onChange={(e) => setPillar(e.target.value as ContentPillarId)}
                  className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  {PILLARS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.labelVi} ({p.ratio})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Giọng điệu (Brand Voice)
                </label>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value as EngineToneId)}
                  className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  {TONES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.labelVi}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Lời kêu gọi CTA / Ưu đãi
                </label>
                <input
                  type="text"
                  value={ctaOffer}
                  onChange={(e) => setCtaOffer(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                disabled={generating}
                className="min-h-[36px] px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                <span>Nhân bản 6 định dạng</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {ttsNotice && (
        <div className="px-3.5 py-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between gap-2">
          <span>{ttsNotice}</span>
          <button type="button" onClick={() => setTtsNotice(null)} className="font-semibold hover:underline">
            Đóng
          </button>
        </div>
      )}

      {/* 6 Atomized Content Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {assets.map((asset) => {
          const isSpeaking = speakingAssetId === asset.id;
          const isScheduled = Boolean(scheduledIds[asset.id]);
          return (
            <article
              key={asset.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1">
                    <Layers className="w-3 h-3" />
                    <span>{asset.formatLabel}</span>
                  </span>
                  <span className="font-mono text-slate-400">{asset.body.length} ch</span>
                </div>

                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {asset.title}
                </h3>

                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 max-h-48 overflow-y-auto">
                  {asset.body}
                </pre>

                {asset.autoPlug && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 pt-1">
                    <strong className="text-slate-800 dark:text-slate-200">Auto-Plug:</strong>{" "}
                    {asset.autoPlug}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => void handleListenAsset(asset)}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg inline-flex items-center gap-1 whitespace-nowrap ${
                    isSpeaking
                      ? "bg-red-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200"
                  }`}
                >
                  {isSpeaking ? <Square className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                  <span>{isSpeaking ? "Dừng" : "Nghe AI"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(`${asset.title}\n\n${asset.body}`);
                    setCopiedId(asset.id);
                    window.setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                >
                  {copiedId === asset.id ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedId === asset.id ? "Đã chép" : "Chép"}</span>
                </button>
                <button
                  type="button"
                  disabled={isScheduled}
                  onClick={() => handleScheduleSingle(asset)}
                  className={`ml-auto px-2.5 py-1.5 text-[11px] font-semibold rounded-lg inline-flex items-center gap-1 whitespace-nowrap ${
                    isScheduled
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                      : "bg-blue-600 hover:bg-blue-700 text-white"
                  }`}
                >
                  {isScheduled ? <Sparkles className="w-3 h-3" /> : <CalendarPlus className="w-3 h-3" />}
                  <span>{isScheduled ? "Đã lên lịch" : "Lên lịch"}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
