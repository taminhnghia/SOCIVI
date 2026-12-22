// Voice AI Punctuation Optimizer, Voice Profiles, 27-Variant Script Remix & Series Drama Builder
// 100% client-side, zero-cost, Vietnamese-first cadence formatting.

export interface VoiceStyleProfile {
  id: string;
  nameVi: string;
  nameEn: string;
  bestForVi: string;
  bestForEn: string;
  rate: number;
  pitch: number;
  genderHint: "female" | "male";
  sampleLineVi: string;
}

export const VOICE_STYLE_PROFILES: VoiceStyleProfile[] = [
  {
    id: "review_upbeat",
    nameVi: "Review bán hàng sôi nổi (Nữ)",
    nameEn: "Upbeat Sales Review (Female)",
    bestForVi: "Video TikTok/Reels chốt đơn, review sản phẩm, Flash Sale",
    bestForEn: "Product reviews, TikTok Shop & Flash Sale hooks",
    rate: 1.08,
    pitch: 1.08,
    genderHint: "female",
    sampleLineVi:
      "Đừng lướt qua nha, chỉ một phút thôi nhưng có thể giúp bạn tiết kiệm cả triệu đồng tiền thử sai đó!",
  },
  {
    id: "story_warm",
    nameVi: "Kể chuyện & Đạo lý trầm ấm (Nam)",
    nameEn: "Warm Storytelling (Male)",
    bestForVi: "Series Drama, triết lý cuộc sống, tâm sự, kể chuyện thương hiệu",
    bestForEn: "Drama series, philosophy, brand storytelling",
    rate: 0.92,
    pitch: 0.88,
    genderHint: "male",
    sampleLineVi:
      "Có những ngày mệt mỏi, điều bạn cần không phải là lời khuyên dài dòng... mà chỉ là một khoảng lặng thật sự.",
  },
  {
    id: "expert_news",
    nameVi: "Tin tức & Chuyên gia rõ chữ (Nữ)",
    nameEn: "Clear News & Expert (Female)",
    bestForVi: "Video sơ đồ giải thích, bất động sản, kiến thức tài chính & giáo dục",
    bestForEn: "Explainer diagrams, real estate, education & news",
    rate: 1.0,
    pitch: 1.0,
    genderHint: "female",
    sampleLineVi:
      "Thống kê mới nhất cho thấy 78% khách hàng quyết định mua ngay trong 3 giây đầu tiên khi thấy bằng chứng thực tế.",
  },
  {
    id: "flash_cta",
    nameVi: "Chốt đơn gấp / Livestream (Nam)",
    nameEn: "High-Energy CTA (Male)",
    bestForVi: "Video ưu đãi cuối tuần, mở bán Tết, mã giảm giá giới hạn",
    bestForEn: "Weekend deals, Tet campaigns, limited vouchers",
    rate: 1.14,
    pitch: 1.02,
    genderHint: "male",
    sampleLineVi:
      "Chỉ còn đúng 15 suất ưu đãi hôm nay! Bấm ngay giỏ hàng góc trái hoặc quét mã trên màn hình để giữ giá gốc!",
  },
  {
    id: "daily_chill",
    nameVi: "Tâm sự đời thường nhẹ nhàng (Nữ)",
    nameEn: "Soft Everyday Vlog (Female)",
    bestForVi: "Vlog buổi sáng, cà phê, mỹ phẩm/spa, thực phẩm sạch",
    bestForEn: "Morning vlogs, coffee, skincare & organic food",
    rate: 0.96,
    pitch: 1.04,
    genderHint: "female",
    sampleLineVi:
      "Bảy giờ sáng mở cửa quán, mùi cà phê rang mới tỏa ra nhẹ tênh... cảm giác bình yên bắt đầu từ những điều nhỏ xíu vậy đó.",
  },
];

export interface PunctuationOptimizationResult {
  formattedText: string;
  speakableText: string;
  pauseCount: number;
  sentenceCount: number;
  estimatedSeconds: number;
  tipsVi: string[];
}

/**
 * Formats Vietnamese scripts with natural breathing commas, pause cues,
 * and normalized numbers/currency so AI TTS reads smoothly without rushing.
 */
export function optimizeVietnamesePunctuation(raw: string): PunctuationOptimizationResult {
  let text = raw.replace(/\r\n/g, "\n").replace(/\s+/g, " ").trim();
  if (!text) {
    return {
      formattedText: "",
      speakableText: "",
      pauseCount: 0,
      sentenceCount: 0,
      estimatedSeconds: 0,
      tipsVi: [],
    };
  }

  // Expand shorthand currency/abbreviations for clear pronunciation
  text = text
    .replace(/(\d+)\s*[kK]\b/g, "$1 nghìn")
    .replace(/(\d+)\s*tr\b/gi, "$1 triệu")
    .replace(/\bVNĐ\b|\bVND\b/gi, "đồng")
    .replace(/\bSĐT\b/gi, "số điện thoại")
    .replace(/\bCTV\b/gi, "cộng tác viên")
    .replace(/\bFREE\s*SHIP\b/gi, "miễn phí giao hàng");

  // Insert breathing commas before common Vietnamese conjunctions when clause is long
  const connectors = [
    "nhưng mà",
    "nhưng",
    "tuy nhiên",
    "vì vậy",
    "cho nên",
    "bởi vì",
    "đặc biệt là",
    "quan trọng hơn",
    "chỉ cần",
    "ngoài ra",
    "thay vì",
  ];
  for (const conn of connectors) {
    const regex = new RegExp(`([^,.;:!?\\n]{18,})\\s+(${conn})\\b`, "gi");
    text = text.replace(regex, "$1, $2");
  }

  // Ensure space after punctuation and break overly long sentences (~24+ words)
  const rawSentences = text
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const normalizedSentences: string[] = [];
  for (const s of rawSentences) {
    const words = s.split(/\s+/);
    if (words.length > 24 && !s.includes(",")) {
      const mid = Math.floor(words.length / 2);
      const firstHalf = words.slice(0, mid).join(" ");
      const secondHalf = words.slice(mid).join(" ");
      normalizedSentences.push(`${firstHalf}, ${secondHalf}`);
    } else {
      normalizedSentences.push(s);
    }
  }

  const formattedLines = normalizedSentences.map((s) => {
    const endsWithPunct = /[.!?…]$/.test(s);
    return endsWithPunct ? s : `${s}.`;
  });

  const formattedText = formattedLines.join("\n");
  const speakableText = formattedLines.join(" ... ");
  const wordCount = formattedText.split(/\s+/).filter(Boolean).length;
  const pauseCount = (formattedText.match(/[,.;:!?…]/g) || []).length;
  const estimatedSeconds = Math.max(3, Math.round(wordCount / 2.6));

  const tipsVi: string[] = [];
  if (wordCount > 130) {
    tipsVi.push("Kịch bản đang dài hơn 50 giây — nên chia thành 2 clip ngắn để giữ tỷ lệ xem hết.");
  }
  if (pauseCount < formattedLines.length) {
    tipsVi.push("Đã tự thêm dấu chấm & dấu phẩy ngắt hơi để giọng AI đọc có nhịp cảm xúc hơn.");
  } else {
    tipsVi.push("Nhịp dấu câu đã cân bằng (~150 từ/phút chuẩn TikTok/Reels).");
  }
  tipsVi.push("Mẹo: Thêm dấu ba chấm (...) trước câu chốt giá để giọng đọc nhấn sâu hơn.");

  return {
    formattedText,
    speakableText,
    pauseCount,
    sentenceCount: formattedLines.length,
    estimatedSeconds,
    tipsVi,
  };
}

export interface BatchScriptVariant {
  id: string;
  index: number;
  title: string;
  hook: string;
  body: string;
  cta: string;
  fullScript: string;
  caption: string;
  hashtags: string;
}

export function generateScriptBatchVariants(
  hooks: string[],
  bodies: string[],
  ctas: string[],
  brandOrProduct: string,
): BatchScriptVariant[] {
  const cleanHooks = hooks.map((s) => s.trim()).filter(Boolean);
  const cleanBodies = bodies.map((s) => s.trim()).filter(Boolean);
  const cleanCtas = ctas.map((s) => s.trim()).filter(Boolean);
  const tagBase = brandOrProduct
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 18);

  const variants: BatchScriptVariant[] = [];
  let idx = 0;
  for (const h of cleanHooks) {
    for (const b of cleanBodies) {
      for (const c of cleanCtas) {
        idx += 1;
        variants.push({
          id: `var-${idx}`,
          index: idx,
          title: `Biến thể #${idx} · ${h.slice(0, 42)}${h.length > 42 ? "…" : ""}`,
          hook: h,
          body: b,
          cta: c,
          fullScript: `${h}\n\n${b}\n\n${c}`,
          caption: `${h} 👉 ${c}`,
          hashtags: `#${tagBase || "SocialFlow"} #BanHangTuDong #ReelsVietnam #TikTokShop #VideoAI`,
        });
      }
    }
  }
  return variants;
}

export interface SeriesDramaEpisode {
  episode: number;
  title: string;
  hookLine: string;
  sceneBeat: string;
  cliffhanger: string;
  dialogue: string;
}

export interface SeriesDramaBible {
  genre: string;
  characterLock: string;
  voiceCast: string;
  episodes: SeriesDramaEpisode[];
}

export function generateSeriesDramaBible(
  genre: "gia-dinh" | "khoi-nghiep" | "triet-ly" | "hai-tinh-huong",
  protagonistName: string,
  topic: string,
  episodeCount: number,
): SeriesDramaBible {
  const name = protagonistName.trim() || "Minh Anh";
  const count = Math.min(6, Math.max(2, episodeCount));
  const genreLabels: Record<typeof genre, string> = {
    "gia-dinh": "Drama Gia đình & Cảm xúc",
    "khoi-nghiep": "Hành trình Khởi nghiệp & Kinh doanh",
    "triet-ly": "Triết lý Cổ nhân & Đạo lý đời thường",
    "hai-tinh-huong": "Tình huống Hài bán hàng thực chiến",
  };

  const characterLock = `${name} (28 tuổi, áo sơ mi màu kem sáng, tóc gọn gàng, ánh sáng ấm tự nhiên 3200K, giữ đồng nhất khuôn mặt & trang phục suốt ${count} tập).`;
  const voiceCast = `Người dẫn chuyện: Giọng Nam trầm ấm (0.92x) · ${name}: Giọng Nữ rõ chữ truyền cảm (1.02x) · Nhân vật đối thoại: Giọng nhanh sắc nét (1.08x).`;

  const templates = [
    {
      t: "Biến cố mở màn",
      h: `Không ai tin lời ${name} nói hôm đó, cho đến khi chuyện này xảy ra...`,
      s: `Cảnh cận mặt ${name} đặt sản phẩm/đạo cụ liên quan "${topic}" lên bàn trong không gian tĩnh lặng, ánh sáng hắt ngang.`,
      c: "Nhưng tin nhắn lúc 11 giờ đêm mới là thứ khiến tất cả đảo ngược. Hẹn bạn ở Tập 2!",
    },
    {
      t: "Sự thật bất ngờ",
      h: `Tiếp nối Tập 1 — hóa ra người âm thầm đứng sau "${topic}" lại là người quen nhất.`,
      s: `Cảnh quay nối mạch từ trang phục Tập 1, ${name} mở sổ ghi chép đối chiếu bằng chứng rõ ràng từng chi tiết.`,
      c: "Quyết định sáng mai sẽ thay đổi toàn bộ cuộc chơi. Bấm theo dõi để không lỡ Tập 3!",
    },
    {
      t: "Bước ngoặt quyết định",
      h: `Khi ai cũng khuyên bỏ cuộc với "${topic}", ${name} chọn làm ngược lại hoàn toàn.`,
      s: `Cảnh nhịp nhanh 3 góc máy liên tiếp cho thấy quá trình thay đổi thật sự và phản ứng bất ngờ của khách/người xung quanh.`,
      c: "Kết quả sau 7 ngày khiến chính người phản đối phải quay lại hỏi bí quyết...",
    },
    {
      t: "Cú lội ngược dòng",
      h: `Từ con số 0 đến bước ngoặt không ngờ chỉ nhờ đổi đúng 1 thói quen nhỏ trong "${topic}".`,
      s: `Cảnh so sánh trước – sau rõ ràng, gương mặt ${name} nhẹ nhõm nở nụ cười hài lòng.`,
      c: "Bài học đắt giá nhất lại nằm ở tập cuối — xem ngay để áp dụng cho chính bạn!",
    },
    {
      t: "Cái kết trọn vẹn & Lời nhắn",
      h: `Tập cuối: Điều quý giá nhất mà ${name} nhận ra sau hành trình "${topic}".`,
      s: `Góc máy rộng ấm áp, tổng kết thông điệp nhân văn và lồng ghép lời mời trải nghiệm sản phẩm/dịch vụ tự nhiên.`,
      c: "Bạn thấy mình ở đoạn nào trong câu chuyện này? Bình luận bên dưới để nhận phần quà nhỏ nhé!",
    },
    {
      t: "Ngoại truyện hậu trường",
      h: `Hậu trường chưa kể phía sau series "${topic}" mà ít ai để ý...`,
      s: `Góc quay đời thường thân mật của ${name} giải đáp câu hỏi bình luận nhiều nhất từ khán giả.`,
      c: "Muốn làm tiếp phần 2 về chủ đề nào? Comment ngay để mình lên kịch bản nhé!",
    },
  ];

  const episodes: SeriesDramaEpisode[] = Array.from({ length: count }, (_, i) => {
    const tpl = templates[i % templates.length];
    return {
      episode: i + 1,
      title: `Tập ${i + 1}: ${tpl.t}`,
      hookLine: tpl.h,
      sceneBeat: tpl.s,
      cliffhanger: tpl.c,
      dialogue: `${tpl.h}\n${tpl.s}\n${tpl.c}`,
    };
  });

  return {
    genre: genreLabels[genre],
    characterLock,
    voiceCast,
    episodes,
  };
}
