// Pre-Publish Viral & Anti-Spam Audit Engine (0đ Local Real-Time Analyzer + 1-Click Fix)

import { buildUtmUrl } from "./publishBridge";

export interface AuditCriterion {
  id: "hook" | "shadowban" | "cta_utm" | "format";
  labelVi: string;
  labelEn: string;
  score: number; // 0..25
  maxScore: 25;
  status: "pass" | "warn" | "fail";
  noteVi: string;
  noteEn: string;
}

export interface PrePublishAuditReport {
  totalScore: number; // 0..100
  grade: "A" | "B" | "C" | "D";
  flaggedPhrases: string[];
  criteria: AuditCriterion[];
}

const SHADOWBAN_TRIGGERS: { pattern: RegExp; label: string; safeReplacement: string }[] = [
  { pattern: /cam kết 100%/gi, label: "cam kết 100%", safeReplacement: "đảm bảo chất lượng đồng nhất" },
  { pattern: /giảm giá sốc/gi, label: "giảm giá sốc", safeReplacement: "ưu đãi riêng tuần này" },
  { pattern: /rẻ nhất thị trường/gi, label: "rẻ nhất thị trường", safeReplacement: "tối ưu chi phí giá cốt" },
  { pattern: /miễn phí hoàn toàn/gi, label: "miễn phí hoàn toàn", safeReplacement: "hỗ trợ trải nghiệm mẫu thử" },
  { pattern: /mua ngay kẻo hết/gi, label: "mua ngay kẻo hết", safeReplacement: "đặt trước mẻ rang mới trong tuần" },
  { pattern: /inbox ngay/gi, label: "inbox ngay", safeReplacement: "nhắn tin để mình gửi thông tin chi tiết" },
  { pattern: /bán phá giá/gi, label: "bán phá giá", safeReplacement: "chính sách giá sỉ trực tiếp từ xưởng" },
  { pattern: /!!!+/g, label: "Dấu chấm than dày (!!!)", safeReplacement: "!" },
];

export function auditPostBeforePublish(title: string, content: string): PrePublishAuditReport {
  const fullText = `${title}\n${content}`.trim();
  const firstLine = (title || content.split("\n")[0] || "").trim();

  // 1. 3-Second Hook Strength (0..25)
  let hookScore = 10;
  if (firstLine.length >= 18 && firstLine.length <= 115) hookScore += 6;
  if (/[0-9?%→:]/.test(firstLine)) hookScore += 5;
  if (/(bí quyết|sự thật|sai lầm|cách|tại sao|gu|chủ quán|rang mộc|hộp quà|3 giây)/i.test(firstLine)) {
    hookScore += 4;
  }
  hookScore = Math.min(25, hookScore);

  const hookCriterion: AuditCriterion = {
    id: "hook",
    labelVi: "Câu mở đầu 3 giây",
    labelEn: "3-Second Hook",
    score: hookScore,
    maxScore: 25,
    status: hookScore >= 20 ? "pass" : hookScore >= 14 ? "warn" : "fail",
    noteVi:
      hookScore >= 20
        ? "Tiêu đề gọn, có con số hoặc câu hỏi gợi tò mò giữ chân người lướt."
        : "Nên thêm con số cụ thể (VD: 3 lý do, 48h, 500g) hoặc câu hỏi đánh trúng nỗi đau khách.",
    noteEn:
      hookScore >= 20
        ? "Strong curiosity/number hook that stops the scroll."
        : "Add a concrete number or question in the opening line.",
  };

  // 2. Shadowban / Anti-Spam Filter (0..25)
  const flaggedPhrases: string[] = [];
  SHADOWBAN_TRIGGERS.forEach((rule) => {
    if (rule.pattern.test(fullText)) {
      flaggedPhrases.push(rule.label);
    }
  });
  const uppercaseWords = (fullText.match(/\b[A-ZÀ-Ỹ]{5,}\b/g) || []).filter(
    (w) => !["ROAR", "COFFEE", "HORECA", "ARABICA", "ROBUSTA", "ESPRESSO", "REELS", "TIKTOK"].includes(w),
  );
  if (uppercaseWords.length >= 4) {
    flaggedPhrases.push("Quá nhiều chữ IN HOA toàn bộ");
  }

  const shadowScore = Math.max(4, 25 - flaggedPhrases.length * 7);
  const shadowCriterion: AuditCriterion = {
    id: "shadowban",
    labelVi: "An toàn chống bóp tương tác",
    labelEn: "Anti-Shadowban Safety",
    score: shadowScore,
    maxScore: 25,
    status: flaggedPhrases.length === 0 ? "pass" : flaggedPhrases.length === 1 ? "warn" : "fail",
    noteVi:
      flaggedPhrases.length === 0
        ? "Sạch từ khóa nhạy cảm, an toàn cho phân phối tự nhiên Facebook/TikTok."
        : `Phát hiện từ dễ bị bóp reach: ${flaggedPhrases.join(", ")}.`,
    noteEn:
      flaggedPhrases.length === 0
        ? "Clean copy with zero shadowban trigger phrases."
        : `Flagged trigger(s): ${flaggedPhrases.join(", ")}.`,
  };

  // 3. CTA & UTM Tracking (0..25)
  let ctaScore = 6;
  const hasCta = /(bình luận|comment|nhắn|mẫu thử|báo giá|đặt|ghé|xem chi tiết|chọn gu)/i.test(content);
  const hasUrl = /https?:\/\//i.test(content);
  const hasUtm = /utm_source=/i.test(content);
  if (hasCta) ctaScore += 9;
  if (hasUrl) ctaScore += 5;
  if (hasUtm) ctaScore += 5;
  ctaScore = Math.min(25, ctaScore);

  const ctaCriterion: AuditCriterion = {
    id: "cta_utm",
    labelVi: "Kêu gọi hành động & Link UTM",
    labelEn: "CTA & UTM Tracking",
    score: ctaScore,
    maxScore: 25,
    status: ctaScore >= 20 ? "pass" : ctaScore >= 14 ? "warn" : "fail",
    noteVi:
      ctaScore >= 20
        ? "Có lời kêu gọi tương tác rõ ràng kèm link UTM đo đơn về website."
        : !hasCta
          ? "Thiếu câu kêu gọi bình luận/nhắn tin chốt đơn ở cuối bài."
          : "Nên gắn link UTM (roarcoffee.vn) để đo chính xác bài nào ra đơn.",
    noteEn:
      ctaScore >= 20
        ? "Clear conversion CTA paired with trackable UTM link."
        : "Add a clear comment/DM CTA and a trackable UTM link.",
  };

  // 4. Readability & Hashtag Balance (0..25)
  const paragraphs = content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const hashtags = content.match(/#[\p{L}\p{N}_]+/gu) || [];
  let formatScore = 10;
  if (paragraphs.length >= 2) formatScore += 7;
  if (content.length >= 120 && content.length <= 1400) formatScore += 4;
  if (hashtags.length >= 2 && hashtags.length <= 6) formatScore += 4;
  else if (hashtags.length > 8) formatScore = Math.max(8, formatScore - 5);
  formatScore = Math.min(25, formatScore);

  const formatCriterion: AuditCriterion = {
    id: "format",
    labelVi: "Bố cục dễ đọc & Hashtag",
    labelEn: "Readability & Hashtags",
    score: formatScore,
    maxScore: 25,
    status: formatScore >= 20 ? "pass" : formatScore >= 14 ? "warn" : "fail",
    noteVi:
      formatScore >= 20
        ? `Chia ${paragraphs.length} đoạn thoáng mắt, mật độ ${hashtags.length} hashtag chuẩn.`
        : hashtags.length < 2
          ? "Nên chia đoạn ngắn thoáng mắt và thêm 3–4 hashtag ngành (VD: #ROARCoffee #CaPheRangMoc)."
          : "Nên giữ 3–5 hashtag tập trung thay vì nhồi quá nhiều.",
    noteEn:
      formatScore >= 20
        ? `Clean ${paragraphs.length}-paragraph layout with ${hashtags.length} focused hashtags.`
        : "Break into crisp paragraphs and include 3–5 focused hashtags.",
  };

  const totalScore = hookScore + shadowScore + ctaScore + formatScore;
  const grade: PrePublishAuditReport["grade"] =
    totalScore >= 85 ? "A" : totalScore >= 70 ? "B" : totalScore >= 55 ? "C" : "D";

  return {
    totalScore,
    grade,
    flaggedPhrases,
    criteria: [hookCriterion, shadowCriterion, ctaCriterion, formatCriterion],
  };
}

export function autoFixPostContent(params: {
  title: string;
  content: string;
  websiteUrl: string;
  targetPage: string;
  lang: "vi" | "en";
}): { title: string; content: string } {
  let nextTitle = params.title.trim();
  let nextContent = params.content.trim();

  // 1. Replace risky shadowban triggers cleanly
  SHADOWBAN_TRIGGERS.forEach((rule) => {
    nextTitle = nextTitle.replace(rule.pattern, rule.safeReplacement);
    nextContent = nextContent.replace(rule.pattern, rule.safeReplacement);
  });

  // 2. Strengthen weak opening title if needed
  if (nextTitle.length < 18 || !/[0-9?→:]/.test(nextTitle)) {
    nextTitle =
      params.lang === "vi"
        ? `3 điểm khác biệt: ${nextTitle || "Bí quyết chọn cà phê rang mộc chuẩn vị"}`
        : `3 Key Takeaways: ${nextTitle || "Fresh Specialty Craft Coffee"}`;
  }

  // 3. Ensure CTA + UTM link at the bottom
  if (!/utm_source=/i.test(nextContent)) {
    const utmUrl = buildUtmUrl({
      baseUrl: params.websiteUrl || "https://www.roarcoffee.vn",
      source: "facebook",
      medium: params.targetPage || "fanpage",
      campaign: "audit_optimized",
    });
    const ctaBlock =
      params.lang === "vi"
        ? `\n\n👉 Bạn thích gu đậm phin hay pha máy? Bình luận bên dưới để mình gửi mẫu thử 500g hoặc xem chi tiết tại: ${utmUrl}`
        : `\n\n👉 Comment your brew style below or explore fresh batches at: ${utmUrl}`;
    nextContent = `${nextContent}${ctaBlock}`;
  }

  // 4. Ensure 3 clean brand hashtags if missing
  const existingTags = nextContent.match(/#[\p{L}\p{N}_]+/gu) || [];
  if (existingTags.length < 2) {
    nextContent = `${nextContent}\n\n#ROARCoffee #CaPheRangMoc #ChuQuanCaPhe #GuCaPheDam`;
  }

  return { title: nextTitle, content: nextContent };
}
