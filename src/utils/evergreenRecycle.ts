// Evergreen Auto-Recycle Engine (0đ Local Rewrite & Reschedule for High-Performing Posts)

import type { ScheduledPost } from "../types/app";

export type RecycleAngle = "owner_insight" | "behind_scenes" | "community_debate";

export interface EvergreenCandidate {
  post: ScheduledPost;
  winScore: number;
  recommendedAngle: RecycleAngle;
  reasonVi: string;
  reasonEn: string;
}

const ANGLE_META: Record<
  RecycleAngle,
  {
    prefixVi: string;
    prefixEn: string;
    hookVi: string;
    hookEn: string;
    ctaVi: string;
    ctaEn: string;
  }
> = {
  owner_insight: {
    prefixVi: "[Góc nhìn thực chiến]",
    prefixEn: "[Practical Take]",
    hookVi:
      "Nhiều anh em chủ quán hỏi lại bài này sau 30 ngày áp dụng, mình tóm gọn lại 3 điểm ăn tiền nhất để mọi người lưu dùng ngay:",
    hookEn:
      "So many cafe owners asked about this 30 days later — here are the 3 highest-leverage takeaways to bookmark:",
    ctaVi:
      "👉 Anh em muốn nhận bảng tính định lượng & báo giá sỉ mới nhất để lại dấu chấm (.) hoặc nhắn trực tiếp nhé!",
    ctaEn: "👉 Drop a comment below if you want the updated wholesale checklist & sheet!",
  },
  behind_scenes: {
    prefixVi: "[Hậu trường xưởng rang]",
    prefixEn: "[Roastery Behind-the-Scenes]",
    hookVi:
      "Ít ai để ý khâu nhỏ này lại quyết định tới 70% hương vị ly cà phê khách cầm trên tay mỗi sáng:",
    hookEn:
      "Most people overlook this one quiet step, yet it decides 70% of what customers taste every morning:",
    ctaVi:
      "👉 Nếu bạn thích gu rang mộc chuẩn vị, ghé roarcoffee.vn/?utm_source=facebook&utm_medium=evergreen_r2&utm_campaign=recycle_behind_scenes nhé!",
    ctaEn:
      "👉 Explore our freshly roasted craft batches at roarcoffee.vn/?utm_source=facebook&utm_medium=evergreen_r2",
  },
  community_debate: {
    prefixVi: "[Hỏi thật cộng đồng]",
    prefixEn: "[Community Poll]",
    hookVi:
      "Bài chia sẻ trước nhận được quá nhiều ý kiến trái chiều thú vị — tuần này mình muốn hỏi thật anh em một câu:",
    hookEn:
      "Our last post sparked a lively debate — curious where everyone stands this week:",
    ctaVi:
      "👉 Bạn chọn gu nào? Bình luận bên dưới để mọi người cùng trao đổi kinh nghiệm thực tế nha!",
    ctaEn: "👉 Which side are you on? Share your real-world experience in the comments!",
  },
};

export function findEvergreenWinners(posts: ScheduledPost[]): EvergreenCandidate[] {
  const angles: RecycleAngle[] = ["owner_insight", "behind_scenes", "community_debate"];
  return [...posts]
    .map((post, idx) => {
      const crossBonus = post.crossSharePages.length * 4500;
      const publishedBonus = post.status === "published" ? 12000 : 0;
      const winScore = post.estimatedReach + crossBonus + publishedBonus;
      const recommendedAngle = angles[idx % angles.length];
      return {
        post,
        winScore,
        recommendedAngle,
        reasonVi:
          post.crossSharePages.length > 0
            ? `Đạt ~${post.estimatedReach.toLocaleString("vi-VN")} reach + kéo chéo ${post.crossSharePages.length} page`
            : `Đạt ~${post.estimatedReach.toLocaleString("vi-VN")} reach tự nhiên ổn định`,
        reasonEn:
          post.crossSharePages.length > 0
            ? `~${post.estimatedReach.toLocaleString("en-US")} reach + ${post.crossSharePages.length} cross-pages`
            : `Strong ~${post.estimatedReach.toLocaleString("en-US")} organic reach`,
      };
    })
    .sort((a, b) => b.winScore - a.winScore)
    .slice(0, 6);
}

function addDaysToSlot(slot: string, offsetDays: number): string {
  const parts = slot.trim().split(" ");
  const datePart = parts[0];
  const timePart = parts[1] || "19:45";
  const parsed = new Date(`${datePart}T00:00:00`);
  const base = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  base.setDate(base.getDate() + offsetDays);
  const yyyy = base.getFullYear();
  const mm = String(base.getMonth() + 1).padStart(2, "0");
  const dd = String(base.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${timePart}`;
}

export function buildRecycledPost(params: {
  source: ScheduledPost;
  angle: RecycleAngle;
  offsetDays: number;
  lang: "vi" | "en";
}): Omit<ScheduledPost, "id" | "ownerId"> {
  const meta = ANGLE_META[params.angle];
  const cleanTitle = params.source.title.replace(/^\[[^\]]+\]\s*/, "").trim();
  const prefix = params.lang === "vi" ? meta.prefixVi : meta.prefixEn;
  const hook = params.lang === "vi" ? meta.hookVi : meta.hookEn;
  const cta = params.lang === "vi" ? meta.ctaVi : meta.ctaEn;

  // Keep core body paragraphs fresh without duplicating old UTM suffix
  const coreBody = params.source.content
    .replace(/utm_campaign=[a-zA-Z0-9_-]+/g, `utm_campaign=evergreen_${params.angle}`)
    .trim();

  return {
    title: `${prefix} ${cleanTitle}`,
    content: `${hook}\n\n${coreBody}\n\n${cta}`,
    contentType: params.source.contentType,
    platform: params.source.platform,
    targetPage: params.source.targetPage,
    scheduledAt: addDaysToSlot(params.source.scheduledAt, params.offsetDays),
    crossSharePages: [...params.source.crossSharePages],
    status: "scheduled",
    estimatedReach: Math.round(params.source.estimatedReach * 1.15),
  };
}
