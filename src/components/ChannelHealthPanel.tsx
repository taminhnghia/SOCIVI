import React, { useMemo, useState } from "react";
import { Activity, AlertTriangle, Calendar, Check, CheckCircle2, Copy } from "lucide-react";
import type { ContactLead, FanpageAccount, Language, ScheduledPost } from "../types/app";

interface ChannelHealthPanelProps {
  lang: Language;
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  contacts: ContactLead[];
}

export function ChannelHealthPanel({
  lang,
  fanpages,
  posts,
  contacts,
}: ChannelHealthPanelProps) {
  const [copiedPlan, setCopiedPlan] = useState(false);

  const metrics = useMemo(() => {
    const scheduledCount = posts.filter((p) => p.status === "scheduled" || p.status === "published").length;
    const videoCount = posts.filter((p) => p.contentType === "short_video").length;
    const videoRatioPct = posts.length > 0 ? Math.round((videoCount / posts.length) * 100) : 0;

    // Platform post distribution to detect neglected channels
    const platformCounts: Record<string, number> = {};
    fanpages.forEach((f) => {
      platformCounts[f.platform] = 0;
    });
    posts.forEach((p) => {
      platformCounts[p.platform] = (platformCounts[p.platform] || 0) + 1;
    });

    const gapPlatforms = Object.entries(platformCounts)
      .filter(([, count]) => count === 0)
      .map(([plat]) => plat);

    // Extract peak scheduled hour from existing posts (or fallback to proven VN golden hours)
    const hourCounts: Record<string, number> = {};
    posts.forEach((p) => {
      const m = p.scheduledAt.match(/(\d{2}:\d{2})/);
      if (m) hourCounts[m[1]] = (hourCounts[m[1]] || 0) + 1;
    });
    const sortedHours = Object.entries(hourCounts).sort((a, b) => b[1] - a[1]);
    const topGoldenHour = sortedHours[0]?.[0] || "19:30";

    const topPage = [...fanpages].sort((a, b) => b.dailyViews - a.dailyViews)[0];
    const leadConversionRate =
      fanpages.reduce((s, f) => s + f.dailyViews, 0) > 0
        ? ((contacts.length / Math.max(1, fanpages.reduce((s, f) => s + f.dailyViews, 0))) * 1000).toFixed(1)
        : "0.0";

    // Calculate real diagnostic cadence score based on scheduled posts, video mix & channel coverage
    const cadencePts = Math.min(40, scheduledCount * 8);
    const videoPts = Math.min(30, Math.round(videoRatioPct * 0.5));
    const coveragePts = fanpages.length > 0
      ? Math.round(((fanpages.length - gapPlatforms.length) / fanpages.length) * 30)
      : 15;
    const healthScore = Math.min(100, Math.max(25, cadencePts + videoPts + coveragePts));

    return {
      scheduledCount,
      videoRatioPct,
      gapPlatforms,
      topGoldenHour,
      topPage,
      leadConversionRate,
      healthScore,
    };
  }, [fanpages, posts, contacts]);

  const weeklyPlan = useMemo(() => {
    const primaryPlatform = metrics.topPage?.platform === "tiktok" ? "TikTok / Reels" : "Facebook + TikTok";
    return [
      { day: "Thứ 2", time: "11:45", format: "Video ngắn 30s", topic: "Hook đánh vào nỗi đau khách hàng + dẫn chứng thật", channel: primaryPlatform },
      { day: "Thứ 3", time: metrics.topGoldenHour, format: "Ảnh Carousel 6 trang", topic: "So sánh Trước / Sau & 3 mẹo sử dụng hiệu quả", channel: "Facebook + IG" },
      { day: "Thứ 4", time: "19:30", format: "Video POV cận cảnh", topic: "Hậu trường đóng gói / quy trình làm sản phẩm", channel: "TikTok / Reels" },
      { day: "Thứ 5", time: "12:00", format: "Bài chốt đơn + VietQR", topic: "Ưu đãi giữa tuần giới hạn 20 suất Freeship", channel: "Facebook Fanpage" },
      { day: "Thứ 6", time: "20:00", format: "Mini-Game Vòng Quay", topic: "Kêu gọi khách quay thưởng nhận Voucher cuối tuần", channel: "Đa kênh + Zalo" },
      { day: "Thứ 7", time: "09:30", format: "Video Feedback Khách", topic: "Tổng hợp đánh giá 5 sao + kêu gọi đặt hàng", channel: primaryPlatform },
      { day: "Chủ Nhật", time: "19:30", format: "Livestream / Clip Remix", topic: "Flash Sale 60 phút xả kho & tri ân khách cũ", channel: "Đa kênh" },
    ];
  }, [metrics.topPage, metrics.topGoldenHour]);

  const handleCopyWeeklyPlan = () => {
    const text = weeklyPlan
      .map((w) => `${w.day} (${w.time}) · [${w.channel}] ${w.format}: ${w.topic}`)
      .join("\n");
    void navigator.clipboard?.writeText(text);
    setCopiedPlan(true);
    window.setTimeout(() => setCopiedPlan(false), 2200);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi"
                ? "Chẩn Đoán Sức Khỏe Kênh & Lịch Đăng Gợi Ý (Nội Bộ)"
                : "Channel Health & Smart Cadence Advisor"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Phân tích trực tiếp từ dữ liệu Fanpage, bài lên lịch và khách CRM hiện có — không tốn phí API.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyWeeklyPlan}
          className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
        >
          {copiedPlan ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedPlan ? "Đã copy lịch 7 ngày" : "Copy lịch gợi ý 7 ngày"}</span>
        </button>
      </div>

      {/* 4 Diagnostic KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
          <div className="text-[11px] text-slate-500">Điểm nhịp độ đăng bài</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {metrics.healthScore}/100
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {metrics.scheduledCount} bài đang/đã lên lịch
          </div>
        </div>
        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
          <div className="text-[11px] text-slate-500">Khung giờ vàng của shop</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
            {metrics.topGoldenHour}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Ưu tiên đẩy Video & Sale</div>
        </div>
        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
          <div className="text-[11px] text-slate-500">Tỉ trọng Video ngắn</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {metrics.videoRatioPct}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Khuyến nghị giữ ≥ 50%</div>
        </div>
        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
          <div className="text-[11px] text-slate-500">Kênh kéo View mạnh nhất</div>
          <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white truncate">
            {metrics.topPage?.name || "Fanpage Chính"}
          </div>
          <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-0.5">
            {metrics.leadConversionRate} lead / 1k view
          </div>
        </div>
      </div>

      {/* Gap Warning / Healthy Status */}
      {metrics.gapPlatforms.length > 0 ? (
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Phát hiện kênh đang trống lịch đăng: <strong>{metrics.gapPlatforms.join(", ")}</strong>. Hãy lên lịch ít nhất 1 video ngắn hoặc bài Carousel cho các kênh này để tránh thuật toán giảm đề xuất tự nhiên.
          </span>
        </div>
      ) : (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>
            Tất cả các kênh đã kết nối đều có lịch đăng ổn định. Bạn có thể áp dụng khung lịch 7 ngày dưới đây để giữ đà tăng trưởng đều.
          </span>
        </div>
      )}

      {/* 7-Day Smart Posting Cadence Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <th className="py-2 pr-3 font-semibold">Ngày</th>
              <th className="py-2 pr-3 font-semibold">Giờ vàng</th>
              <th className="py-2 pr-3 font-semibold">Định dạng</th>
              <th className="py-2 pr-3 font-semibold">Chủ đề gợi ý</th>
              <th className="py-2 font-semibold text-right">Kênh phân phối</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {weeklyPlan.map((row) => (
              <tr key={row.day} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-blue-600" />
                    {row.day}
                  </span>
                </td>
                <td className="py-2.5 pr-3 font-mono tabular-nums text-blue-700 dark:text-blue-400 whitespace-nowrap">
                  {row.time}
                </td>
                <td className="py-2.5 pr-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                  {row.format}
                </td>
                <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{row.topic}</td>
                <td className="py-2.5 text-right text-slate-500 whitespace-nowrap">{row.channel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
