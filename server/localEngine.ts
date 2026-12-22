// SocialFlow Standalone Local Smart Engine (100% Zero-API, Zero-Cost Vietnamese/English Engine)
// Powers all 12 automation, content, NLP, CRM, strategy, and seeding modules without requiring Gemini API.

export type EngineMode = "local" | "gemini";

function cleanText(value: unknown, fallback = "", maxLen = 300): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pick<T>(arr: T[], seed: number, offset = 0): T {
  return arr[(seed + offset) % arr.length];
}

function toHashtag(phrase: string): string {
  const ascii = phrase
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join("");
  return ascii ? `#${ascii}` : "#SocialFlowGrowth";
}

function extractKeywords(text: string): string[] {
  const stopWords = new Set([
    "cách", "làm", "sao", "cho", "với", "của", "và", "các", "những", "một", "trong", "để", "không",
    "người", "khi", "được", "này", "như", "thế", "nào", "từ", "đến", "về", "là", "có", "bị", "tại",
    "the", "and", "for", "with", "that", "this", "from", "how", "your", "into",
  ]);
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));
  return Array.from(new Set(words)).slice(0, 6);
}

// 1. Campaign Generator
export function generateLocalCampaign(params: {
  topic: string;
  goal?: string;
  platforms?: string[];
  personaName?: string;
  personaTone?: string;
  language?: "vi" | "en";
}) {
  const topic = cleanText(params.topic, "Tăng trưởng mạng xã hội bền vững", 220);
  const goal = cleanText(
    params.goal,
    "Kéo view tự nhiên, tăng follow bền vững và giữ chân người xem",
    180,
  );
  const personaName = cleanText(params.personaName, "Minh Anh", 60);
  const personaTone = cleanText(
    params.personaTone,
    "Chân thực, sâu sắc, thực chiến, gần gũi như bạn bè",
    160,
  );
  const isEn = params.language === "en";
  const seed = hashSeed(topic + goal + personaName);
  const topicTag = toHashtag(topic);
  const kw = extractKeywords(topic);
  const secondTag = kw[0] ? toHashtag(kw[0]) : "#ContentThucChien";

  if (isEn) {
    return {
      engineUsed: "local" as const,
      marketTrend: {
        summary: `Audiences engaging with "${topic}" are rewarding raw, practical behind-the-scenes stories over polished ads. Short 45s story hooks paired with saveable checklists drive 2.4x higher organic reach.`,
        trendingAngles: [
          `Contrarian myth-busting around "${topic}" in the first 3 seconds`,
          `Real 7-day breakdown showing numbers, mistakes, and fixes`,
          `Everyday relatable moment that bridges directly into "${goal}"`,
        ],
        bestTimeSlots: ["07:30 - 08:30", "11:45 - 12:30", "19:30 - 21:00"],
        hashtags: [topicTag, secondTag, "#OrganicGrowth", "#CreatorPlaybook", "#DailyValue"],
        audienceInsight: `Viewers pause when the opening line names a frustration they felt this week, then save posts with concrete 3-step takeaways.`,
      },
      platformPosts: [
        {
          platform: "Facebook Fanpage",
          title: `Why most people stall on ${topic} (and the 3-step shift that works)`,
          body: `Most people think "${topic}" takes huge budgets or viral luck.\n\nIn reality, after testing across multiple channels, 80% of results come from 3 quiet habits:\n1. Open with a real moment, never a generic headline.\n2. Give one actionable checklist people can try tonight.\n3. Reply to the first 10 comments like a real friend within 15 minutes.\n\nThat alone transforms "${goal}" without burning out.\n\n— ${personaName}`,
          cta: `Comment "CHECKLIST" below and I will share the exact daily template I use.`,
          recommendedTime: "19:30",
        },
        {
          platform: "TikTok / Reels Caption",
          title: `Stop doing ${topic} the hard way`,
          body: `30 seconds that will save you weeks of trial and error on ${topic}. Save this before your next post! ${topicTag} #OrganicGrowth`,
          cta: `Save this video & follow ${personaName} for part 2 tomorrow.`,
          recommendedTime: "20:15",
        },
        {
          platform: "Instagram Carousel",
          title: `4-Slide Field Guide: ${topic}`,
          body: `Swipe through the exact 4 everyday shifts that helped us stay consistent on ${topic} while keeping a warm, human voice (${personaTone}).`,
          cta: `Which slide hits closest to home? Drop 1, 2, 3, or 4 below.`,
          recommendedTime: "12:00",
        },
        {
          platform: "Community Group Share",
          title: `Quick real-world notes after testing ${topic} this month`,
          body: `Hey everyone, sharing a candid takeaway from our recent test on ${topic}. We stopped chasing vanity spikes and focused purely on saving time & answering real questions. Engagement doubled in 10 days. Curious how others here are approaching this?`,
          cta: `Would love to hear what has worked best for your page lately.`,
          recommendedTime: "08:15",
        },
      ],
      shortVideoScript: {
        title: `The 3-Second Shift for ${topic}`,
        hook: `If you're still struggling with ${topic}, watch these next 45 seconds before posting anything else.`,
        duration: "50 seconds",
        musicMood: "Warm lo-fi beat with subtle acoustic pulse (100 BPM)",
        scenes: [
          {
            timecode: "00:00 - 00:04",
            visual: "Close-up eye contact at a sunlit desk holding a notebook, natural handheld motion.",
            voiceover: `If you're putting hours into ${topic} and still getting flat views, stop for 30 seconds.`,
            onScreenText: `WHY ${topic.toUpperCase().slice(0, 26)} STALLS`,
          },
          {
            timecode: "00:04 - 00:15",
            visual: "Quick B-roll showing phone scrolling fast past generic posts, then pausing on a handwritten note.",
            voiceover: `People don't skip your content because it's bad—they skip because the first two lines sound like everyone else.`,
            onScreenText: `THE 3-SECOND FILTER`,
          },
          {
            timecode: "00:15 - 00:32",
            visual: "Three clean finger-count cuts showing desk setup, laptop metrics, and real comment replies.",
            voiceover: `Switch to this 3-part rhythm: open with one honest mistake, share one concrete fix, and spend 15 minutes replying to real comments right after posting.`,
            onScreenText: `1. HONEST HOOK · 2. REAL FIX · 3. 15-MIN REPLIES`,
          },
          {
            timecode: "00:32 - 00:44",
            visual: "Over-the-shoulder shot of steady notification growth and saved posts.",
            voiceover: `Do this consistently for 7 days and you'll watch your reach compound naturally toward ${goal}.`,
            onScreenText: `7-DAY COMPOUND EFFECT`,
          },
          {
            timecode: "00:44 - 00:50",
            visual: "Warm smile back to camera, casual coffee sip.",
            voiceover: `Save this clip for tonight's post and drop your niche below so ${personaName} can give you a custom hook!`,
            onScreenText: `SAVE & COMMENT YOUR NICHE`,
          },
        ],
      },
      imageSeries: [
        {
          slideNumber: 1,
          headline: `The quiet mistake holding back ${topic}`,
          caption: `Morning coffee, open notebook, and the honest realization that consistency beats perfection every single time.`,
          sceneMood: "Warm morning sunlight across a wooden cafe table, candid documentary look",
          visualSlot: "morning_coffee",
        },
        {
          slideNumber: 2,
          headline: `Keep the 3-step rhythm simple`,
          caption: `One real story, one practical takeaway, one genuine question for the reader.`,
          sceneMood: "Minimal workspace flatlay with handwritten checklist and laptop",
          visualSlot: "workspace",
        },
        {
          slideNumber: 3,
          headline: `The 15-minute golden reply window`,
          caption: `Algorithms follow real human conversations—answer early comments like you're texting a close friend.`,
          sceneMood: "Candid afternoon window light, person replying warmly on phone",
          visualSlot: "community",
        },
        {
          slideNumber: 4,
          headline: `Small daily steps compound fast`,
          caption: `Save this 4-slide reminder from ${personaName} and try it on your very next post.`,
          sceneMood: "Golden hour city balcony silhouette, calm confident finish",
          visualSlot: "evening_glow",
        },
      ],
    };
  }

  const hooks = [
    `Sai lầm khiến 90% người làm "${topic}" đăng mãi không lên view`,
    `Mình đã thử đổi đúng 1 chi tiết khi làm "${topic}" và lượng tương tác tăng rõ rệt`,
    `Đừng làm "${topic}" theo cách cũ nữa — đây là công thức 3 bước gọn nhẹ hơn nhiều`,
  ];
  const chosenHook = pick(hooks, seed);

  return {
    engineUsed: "local" as const,
    marketTrend: {
      summary: `Người xem quan tâm đến "${topic}" hiện ưu tiên mạnh nội dung chia sẻ trải nghiệm thật, ngắn gọn, có số liệu hoặc checklist áp dụng ngay thay vì bài viết lý thuyết dài dòng. Định dạng kể chuyện đời thường kèm video 45–60 giây đang đạt tỷ lệ lưu bài cao gấp 2,3 lần.`,
      trendingAngles: [
        `Góc nhìn thực chiến: bóc tách sai lầm phổ biến nhất về "${topic}" ngay trong 3 giây đầu`,
        `Nhật ký thử nghiệm 7 ngày: chia sẻ kết quả thật, bài học thật hướng tới "${goal}"`,
        `Checklist 3 bước dễ làm tại nhà giúp người mới áp dụng ngay không bị ngợp`,
      ],
      bestTimeSlots: ["07:30 - 08:30 (Sáng)", "11:45 - 12:45 (Trưa)", "19:30 - 21:00 (Tối vàng)"],
      hashtags: [topicTag, secondTag, "#ChiaSeThucChien", "#TangTruongTuNhien", "#SocialFlow"],
      audienceInsight: `Khán giả dừng lướt nhanh nhất khi dòng mở đầu gọi đúng vấn đề họ vừa gặp trong tuần, và sẵn sàng bình luận khi cuối bài có câu hỏi mở dễ trả lời trong 3 giây.`,
    },
    platformPosts: [
      {
        platform: "Facebook Fanpage",
        title: chosenHook,
        body: `Thật lòng mà nói, hồi mới bắt tay vào "${topic}", mình cũng từng loay hoay làm rất nhiều nhưng kết quả chẳng đi tới đâu.\n\nCho đến khi mình rút gọn mọi thứ về đúng 3 việc cốt lõi:\n1. Mở đầu bằng một trải nghiệm thật của chính mình, bỏ hẳn kiểu viết giật tít sáo rỗng.\n2. Mỗi bài chỉ giải quyết trọn vẹn ĐÚNG 1 vấn đề để người đọc đọc xong làm được ngay.\n3. Dành trọn 15 phút đầu sau khi đăng để trả lời bình luận thật tâm như đang trò chuyện với bạn bè.\n\nLàm đều đặn theo nhịp này, mục tiêu "${goal}" tự khắc chuyển biến rất tự nhiên mà không hề bị kiệt sức.\n\n— ${personaName} (${personaTone})`,
        cta: `Bạn đang vướng ở bước nào nhất khi làm "${topic}"? Bình luận ngắn bên dưới, ${personaName} gửi tặng bộ checklist chi tiết đang dùng nhé!`,
        recommendedTime: "19:30",
      },
      {
        platform: "TikTok / Reels Caption",
        title: `30 giây đổi cách làm ${topic} hiệu quả gấp đôi`,
        body: `Lưu lại ngay video này trước khi đăng bài tiếp theo về ${topic} nhé! Ai hay làm mãi không ra kết quả nhớ xem kỹ bước số 2 nha. ${topicTag} ${secondTag}`,
        cta: `Lưu video & bấm theo dõi ${personaName} để đón phần 2 vào tối mai!`,
        recommendedTime: "20:15",
      },
      {
        platform: "Instagram Carousel",
        title: `4 mảnh ghép thực tế về ${topic} bạn có thể áp dụng tối nay`,
        body: `Lướt qua 4 tấm ảnh ghi chép nhanh từ hành trình thực tế của ${personaName} về "${topic}". Không màu mè, không lý thuyết suông — chỉ giữ lại những gì thực sự tạo ra kết quả bền vững cho mục tiêu "${goal}".`,
        cta: `Bạn tâm đắc nhất slide số mấy (1, 2, 3 hay 4)? Để lại con số bên dưới nha!`,
        recommendedTime: "12:15",
      },
      {
        platform: "Bài chia sẻ Hội nhóm",
        title: `Góc chia sẻ kinh nghiệm thực tế sau 1 tháng test "${topic}"`,
        body: `Chào cả nhà trong nhóm, hôm nay mình xin phép chia sẻ vài ghi chép ngắn sau thời gian tự test "${topic}". Thay vì đăng dày đặc dễ bị bóp tương tác, mình chuyển sang viết ít hơn nhưng tập trung kể chuyện thật + trả lời kỹ từng bình luận. Kết quả là lượt tiếp cận tự nhiên đều hơn hẳn.\n\nKhông biết anh chị em trong nhóm mình hiện đang áp dụng mẹo nào hay cho chủ đề này không?`,
        cta: `Cùng giao lưu góc nhìn bên dưới để mọi người học hỏi thêm nhé cả nhà!`,
        recommendedTime: "08:15",
      },
    ],
    shortVideoScript: {
      title: `Kịch bản 50s: Công thức 3 bước làm ${topic} tự nhiên`,
      hook: `Nếu bạn đang tốn rất nhiều công sức cho "${topic}" mà tương tác vẫn lẹt đẹt, dừng lại 45 giây xem hết clip này nha!`,
      duration: "50 giây",
      musicMood: "Nhạc nền Acoustic / Lo-fi ấm áp, nhịp vừa phải dễ nghe (98 BPM)",
      scenes: [
        {
          timecode: "00:00 - 00:04",
          visual: "Cận mặt nhìn thẳng ống kính tại bàn làm việc có ánh sáng tự nhiên, tay cầm cuốn sổ ghi chép.",
          voiceover: `Nếu bạn làm "${topic}" mãi mà vẫn thấy ít người quan tâm, rất có thể bạn đang vướng đúng lỗi này.`,
          onScreenText: `VÌ SAO LÀM MÃI KHÔNG LÊN VIEW?`,
        },
        {
          timecode: "00:04 - 00:15",
          visual: "Cảnh quay tay lướt điện thoại rất nhanh qua các bài viết đại trà, rồi dừng lại ở một đoạn ghi chú viết tay.",
          voiceover: `Không phải nội dung của bạn dở đâu, mà là 3 giây đầu nghe quá giống hàng trăm bài khác nên người xem lướt qua ngay lập tức.`,
          onScreenText: `QUY TẮC 3 GIÂY ĐẦU TIÊN`,
        },
        {
          timecode: "00:15 - 00:32",
          visual: "Chuyển 3 góc máy nhanh: giơ 3 ngón tay, cận cảnh sổ checklist, cảnh nhắn tin phản hồi khán giả.",
          voiceover: `Hãy đổi sang công thức 3 bước: mở đầu bằng một câu chuyện thật, trao đúng một mẹo làm được ngay, và dành 15 phút đầu trò chuyện với người bình luận.`,
          onScreenText: `1. CHUYỆN THẬT · 2. MẸO NGAY · 3. 15 PHÚT VÀNG`,
        },
        {
          timecode: "00:32 - 00:44",
          visual: "Góc quay qua vai màn hình biểu đồ tăng trưởng đều và danh sách lượt lưu bài tăng lên.",
          voiceover: `Chỉ cần giữ đều nhịp này 7 ngày, bạn sẽ thấy lượng người theo dõi thật và mục tiêu "${goal}" tăng lên cực kỳ bền.`,
          onScreenText: `GIỮ ĐỀU 7 NGÀY THẤY KHÁC BIỆT`,
        },
        {
          timecode: "00:44 - 00:50",
          visual: "Cười tươi thân thiện, nhấp ngụm trà/cà phê nhìn về camera.",
          voiceover: `Nhớ lưu clip lại để tối nay áp dụng thử, và bình luận lĩnh vực của bạn để ${personaName} gợi ý câu mở đầu miễn phí nhé!`,
          onScreenText: `LƯU CLIP & BÌNH LUẬN NGÀNH CỦA BẠN`,
        },
      ],
    },
    imageSeries: [
      {
        slideNumber: 1,
        headline: `Đừng chạy theo số lượng khi làm ${topic}`,
        caption: `Một buổi sáng ngồi lại với ly cà phê và nhận ra: 1 bài viết chạm đúng lòng người đáng giá hơn 10 bài đăng vội.`,
        sceneMood: "Ánh nắng sớm ấm áp chiếu qua bàn gỗ quán cà phê quen, tông màu film đời thường",
        visualSlot: "morning_coffee",
      },
      {
        slideNumber: 2,
        headline: `Gói gọn mọi thứ trong 3 bước dễ làm`,
        caption: `Kể thật — Chia sẻ gọn — Trò chuyện sâu. Càng đơn giản, bạn càng đi được đường dài.`,
        sceneMood: "Góc bàn làm việc gọn gàng với sổ tay viết tay, bút mực và laptop",
        visualSlot: "workspace",
      },
      {
        slideNumber: 3,
        headline: `15 phút vàng sau khi bấm đăng`,
        caption: `Thuật toán luôn ưu tiên nơi có cuộc hội thoại thật. Hãy trả lời từng bình luận bằng sự chân thành.`,
        sceneMood: "Ánh chiều bên khung cửa sổ, khoảnh khắc đang mỉm cười trả lời tin nhắn",
        visualSlot: "community",
      },
      {
        slideNumber: 4,
        headline: `Bền bỉ mỗi ngày tạo nên khác biệt`,
        caption: `Lưu lại bộ 4 ghi chú này từ ${personaName} để nhắc mình mỗi khi chuẩn bị lên bài mới nhé!`,
        sceneMood: "Hoàng hôn dịu mắt nhìn từ ban công thành phố, cảm giác thư thái và tự tin",
        visualSlot: "evening_glow",
      },
    ],
  };
}

// 2. Natural Human-Like Reply
export function generateLocalNaturalReply(params: {
  contactName?: string;
  contextMessage: string;
  pastMemory?: string;
  personaName?: string;
  personaTone?: string;
  channel?: "comment" | "dm" | "friend_greeting";
  language?: "vi" | "en";
}) {
  const contact = cleanText(params.contactName, "bạn", 60);
  const firstName = contact.split(/\s+/).slice(-1)[0] || contact;
  const msg = cleanText(params.contextMessage, "", 400);
  const memory = cleanText(params.pastMemory, "", 200);
  const personaName = cleanText(params.personaName, "Minh Anh", 60);
  const lower = msg.toLowerCase();
  const isEn = params.language === "en";

  const asksPrice = /(giá|bao nhiêu|báo giá|ib|inbox|tư vấn|mua|đặt|price|cost|quote)/i.test(lower);
  const isGreeting = params.channel === "friend_greeting";

  if (isEn) {
    return {
      engineUsed: "local" as const,
      replies: [
        {
          style: "Warm & Concise",
          text: isGreeting
            ? `Hey ${firstName}, so glad we connected here! Saw your note and loved the vibe—hope your week is off to a great start.`
            : asksPrice
              ? `Thanks for reaching out, ${firstName}! I just sent you a quick private message with the clear details so it doesn't get buried here.`
              : `Love this point, ${firstName}! Appreciate you taking a moment to share that with ${personaName}.`,
          suggestedDelaySeconds: 35,
        },
        {
          style: "Thoughtful Story Builder",
          text: memory
            ? `Hey ${firstName}, remembering our earlier chat (${memory.slice(0, 60)}), what you just shared really clicks! How has it been going on your end lately?`
            : `Really appreciate you mentioning that, ${firstName}. A lot of people run into the exact same thing—what's been the trickiest part for you so far?`,
          suggestedDelaySeconds: 75,
        },
        {
          style: "Gentle Next-Step Opener",
          text: `If it's helpful, ${firstName}, I put together a quick 1-page checklist on this—happy to send it over anytime, no strings attached!`,
          suggestedDelaySeconds: 110,
        },
      ],
      updatedMemorySummary: `${contact} interacted via ${params.channel || "comment"} mentioning: "${msg.slice(0, 90)}". Responded warmly as ${personaName}.`,
    };
  }

  const memoryHook = memory
    ? `Nhớ lần trước trao đổi (${memory.slice(0, 55)}), `
    : "";

  return {
    engineUsed: "local" as const,
    replies: [
      {
        style: "Ngắn gọn thân thiện",
        text: isGreeting
          ? `Chào ${firstName} nha! Rất vui được kết nối với bạn trên này, chúc ${firstName} một ngày thật nhiều năng lượng nhé!`
          : asksPrice
            ? `Cảm ơn ${firstName} đã quan tâm nha! Mình vừa nhắn tin riêng gửi bảng thông tin chi tiết cho ${firstName} để tiện xem hơn rồi ạ.`
            : `Cảm ơn ${firstName} đã ghé tương tác cùng ${personaName} nhé! Đọc bình luận của bạn thấy vui và có thêm động lực hẳn luôn.`,
        suggestedDelaySeconds: 38,
      },
      {
        style: "Sâu sắc mở rộng câu chuyện",
        text: asksPrice
          ? `Chào ${firstName}, ${memoryHook}với nhu cầu bạn vừa nhắn, mình có vài phương án rất gọn và tiết kiệm thời gian. ${firstName} đang ưu tiên triển khai trong tuần này hay tham khảo trước để mình gửi đúng bản phù hợp nhất nha?`
          : `${memoryHook}thật ra điều ${firstName} vừa chia sẻ cũng đúng là chỗ nhiều anh chị em hay băn khoăn nhất luôn á. Hiện tại bên ${firstName} đang làm theo hướng nào rồi?`,
        suggestedDelaySeconds: 82,
      },
      {
        style: "Gợi mở tương tác tiếp theo",
        text: `${firstName} ơi, mình có ghi chú lại một bộ checklist ngắn gọn đúng chủ đề bạn đang quan tâm đó. Nếu ${firstName} cần tham khảo thêm cứ nhắn lại một câu, ${personaName} gửi liền cho nha!`,
        suggestedDelaySeconds: 125,
      },
    ],
    updatedMemorySummary: `${contact} tương tác qua ${params.channel === "dm" ? "tin nhắn riêng" : params.channel === "friend_greeting" ? "kết bạn mới" : "bình luận"}: "${msg.slice(0, 85)}". Đã giữ nhịp thân thiện theo phong cách ${personaName}.`,
  };
}

// 3. Anti-Spam Group Post Spinner
export function generateLocalGroupSpin(params: {
  baseContent: string;
  groupNames?: string[];
  personaTone?: string;
  language?: "vi" | "en";
}) {
  const base = cleanText(params.baseContent, "", 1200);
  const groups =
    Array.isArray(params.groupNames) && params.groupNames.length > 0
      ? params.groupNames.slice(0, 4)
      : ["Cộng đồng Kinh doanh Online", "Hội Sáng tạo Nội dung Việt Nam", "Diễn đàn Marketing Thực chiến"];
  const isEn = params.language === "en";

  const viOpeners = [
    "Xin phép admin và cả nhà chia sẻ một góc nhìn thực tế mình mới đúc kết được:",
    "Chào anh chị em trong nhóm, hôm nay ngồi tổng hợp lại vài ghi chép nhỏ mong hữu ích cho mọi người:",
    "Góc thảo luận nhanh cùng cả nhà — gần đây mình thử áp dụng cách này thấy khá bất ngờ:",
    "Chia sẻ thật lòng với anh em đang làm cùng lĩnh vực, hy vọng giúp mọi người đỡ tốn thời gian thử sai:",
  ];
  const viClosers = [
    "Cả nhà trong nhóm mình thường xử lý phần này như thế nào? Cùng góp ý thêm bên dưới nhé!",
    "Ai có kinh nghiệm hay hơn cứ chia sẻ thêm để anh em cùng học hỏi nha.",
    "Nếu thấy hữu ích mọi người lưu lại dùng dần, cần mình chia sẻ thêm phần nào cứ bình luận nhé!",
    "Rất mong được nghe thêm góc nhìn thực tế từ anh chị em đi trước trong nhóm ạ.",
  ];
  const enOpeners = [
    "Sharing a quick field note with the group after testing this all week:",
    "Hey everyone, wanted to drop a practical takeaway that saved us hours recently:",
    "Quick discussion starter for folks here—curious if you're seeing the same shift:",
    "Candid lessons learned this month (sharing in case it helps someone avoid trial and error):",
  ];
  const enClosers = [
    "How is everyone else here approaching this lately?",
    "Would love to hear what's been working best in your workflow!",
    "Feel free to save this for later—happy to break down any step in the comments.",
    "Curious to compare notes with others in the community!",
  ];

  const paragraphs = base
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const variants = groups.map((groupName, idx) => {
    const bodyVariant =
      paragraphs.length >= 2 && idx % 2 === 1
        ? `${paragraphs[0]}\n\n• ${paragraphs.slice(1).join("\n• ")}`
        : paragraphs.join("\n\n");

    const opener = isEn ? enOpeners[idx % enOpeners.length] : viOpeners[idx % viOpeners.length];
    const closer = isEn ? enClosers[idx % enClosers.length] : viClosers[idx % viClosers.length];

    return {
      groupName,
      variationText: `${opener}\n\n${bodyVariant}\n\n${closer}`,
      recommendedIntervalMinutes: 18 + idx * 14,
    };
  });

  return {
    engineUsed: "local" as const,
    variants,
  };
}

// 4. Deep Analytics & Sustainable Growth Strategy Advisor
export function generateLocalStrategy(params: {
  metricsSummary?: Record<string, unknown>;
  timeframe?: string;
  language?: "vi" | "en";
}) {
  const m = params.metricsSummary || {};
  const totalFollowers = Number(m.totalFollowers ?? m.followers ?? 48200);
  const dailyViews = Number(m.dailyViews ?? m.views ?? 18500);
  const pageCount = Number(m.pageCount ?? m.fanpages ?? 3);
  const crmCount = Number(m.crmContacts ?? m.contacts ?? 12);
  const timeframe = cleanText(params.timeframe, "weekly", 30);
  const isEn = params.language === "en";

  if (isEn) {
    return {
      engineUsed: "local" as const,
      executiveInsight: `Across ${pageCount} active pages (${totalFollowers.toLocaleString()} followers, ~${dailyViews.toLocaleString()} daily views in ${timeframe} cycle), your highest leverage is staggered cross-sharing + converting warm commenters into your ${crmCount}-contact CRM.`,
      behaviorPattern: `Audience engagement peaks sharply between 11:45-12:30 and 19:30-21:00. Posts receiving 4+ natural replies within the first 15 minutes retain 2.1x longer organic distribution.`,
      recommendations: [
        {
          title: "45-Minute Staggered Cross-View Wave",
          impact: "+32% organic cross-page reach",
          actionStep: "Publish hero content on your flagship page first, then cross-share with rewritten captions to satellite pages 45–60 minutes later.",
        },
        {
          title: "15-Minute Golden Window Seeding",
          impact: "+45% early velocity & saves",
          actionStep: "Trigger 3–4 conversational comments with randomized 35–120s jitter immediately after posting.",
        },
        {
          title: "Comment-to-CRM Auto-Shield",
          impact: "Zero poached leads",
          actionStep: "Automatically hide phone-number comments and open warm DMs within 2 minutes of purchase intent.",
        },
        {
          title: "Short Video + Carousel Repurposing",
          impact: "2x output with half the effort",
          actionStep: "Turn every top-performing Facebook post into a 50s vertical Reel/TikTok script and 4-slide IG carousel.",
        },
      ],
      crossSharePlan: `Slot 1 (08:00): Hero Story on Primary Page → Slot 2 (08:45): Rewritten Angle on Satellite Page 1 → Slot 3 (12:15): Short Video Clip on TikTok/Reels → Slot 4 (20:00): Community Group Spin with 20-min intervals.`,
    };
  }

  return {
    engineUsed: "local" as const,
    executiveInsight: `Trên hệ thống ${pageCount} kênh đang hoạt động (${totalFollowers.toLocaleString("vi-VN")} người theo dõi, ~${dailyViews.toLocaleString("vi-VN")} lượt xem/ngày ở chu kỳ ${timeframe}), đòn bẩy tăng trưởng mạnh nhất hiện tại là kéo view chéo giãn cách 45 phút kết hợp gom khách nóng từ bình luận vào tệp ${crmCount} liên hệ CRM.`,
    behaviorPattern: `Người xem tương tác mạnh nhất vào hai đỉnh 11:45–12:45 và 19:30–21:00. Các bài viết có từ 4 bình luận trao đổi tự nhiên trong 15 phút đầu thường giữ lực phân phối tự nhiên cao gấp 2,1 lần so với bài đăng rồi bỏ trống.`,
    recommendations: [
      {
        title: "Sóng kéo view chéo trễ 45 phút giữa các Fanpage",
        impact: "+30% – 40% lượt tiếp cận tự nhiên",
        actionStep: "Đăng bài gốc tại Fanpage chính lúc 19:30, sau 45 phút cho Fanpage vệ tinh dẫn lại bằng góc nhìn mới (không copy nguyên văn) để giữ độ an toàn Anti-Ban.",
      },
      {
        title: "Kích hoạt 15 phút vàng ngay sau khi đăng",
        impact: "+45% tốc độ đề xuất ban đầu",
        actionStep: "Triển khai 4 bình luận mồi đa nhân cách với độ trễ ngẫu nhiên 35–120 giây để thu hút người xem thật vào tranh luận văn minh.",
      },
      {
        title: "Lá chắn ẩn SĐT & Chốt đơn từ bình luận",
        impact: "Giữ trọn 100% khách nóng",
        actionStep: "Bật quét Comment-to-CRM để tự động ẩn bình luận chứa số điện thoại/hỏi giá và mở tin nhắn riêng theo giọng nhân vật trong 2 phút.",
      },
      {
        title: "Nhân bản 1 chủ đề thành 4 định dạng đa kênh",
        impact: "Gấp đôi sản lượng nội dung",
        actionStep: "Chuyển mỗi bài Facebook có tỷ lệ lưu cao thành kịch bản video 50s (đọc giọng tự động + phụ đề .SRT) và bộ 4 ảnh đời thường cho Instagram.",
      },
    ],
    crossSharePlan: `Nhịp 1 (08:00): Đăng bài gốc kể chuyện trên Fanpage chính → Nhịp 2 (08:45): Fanpage vệ tinh chia sẻ lại kèm góc nhìn bổ sung → Nhịp 3 (12:15): Thả video ngắn TikTok/Reels cắt từ cùng chủ đề → Nhịp 4 (20:00): Rải biến thể chống trùng lặp vào 3 hội nhóm cách nhau tối thiểu 20 phút.`,
  };
}

// 5. 24/7 Operations Support Assistant (Intent-Aware Local Advisor)
export function generateLocalChatReply(params: {
  message: string;
  personaName?: string;
  language?: "vi" | "en";
}) {
  const msg = cleanText(params.message, "", 1000);
  const lower = msg.toLowerCase();
  const persona = cleanText(params.personaName, "Minh Anh", 60);
  const isEn = params.language === "en";

  if (isEn) {
    if (/(ban|lock|checkpoint|safe|spam|limit)/i.test(lower)) {
      return {
        engineUsed: "local" as const,
        reply: `To keep accounts 100% safe (Anti-Ban): keep randomized jitter between 35–120s, cap friend requests at 18–25/day per account, rewrite captions before sharing across groups (20+ min apart), and avoid repetitive links in comments.`,
      };
    }
    if (/(time|slot|schedule|hour|when)/i.test(lower)) {
      return {
        engineUsed: "local" as const,
        reply: `Your top 3 golden posting windows are 07:30–08:30 (morning commute), 11:45–12:30 (lunch scroll), and 19:30–21:00 (prime evening). Stagger cross-page shares 45 minutes after the hero post.`,
      };
    }
    return {
      engineUsed: "local" as const,
      reply: `Got it! Running in Standalone Mode (0-cost, no Gemini needed) for persona ${persona}. For "${msg.slice(0, 70)}", I recommend: (1) Draft the multi-platform campaign in AI Studio, (2) Queue staggered cross-shares in the Scheduler, and (3) Turn on 15-min Seeding + Comment-to-CRM Shield so every warm lead is captured safely.`,
    };
  }

  if (/(khóa|ban|checkpoint|spam|an toàn|giới hạn|chống)/i.test(lower)) {
    return {
      engineUsed: "local" as const,
      reply: `Để giữ tài khoản an toàn tuyệt đối (Anti-Ban), bạn nên áp dụng 4 nguyên tắc vàng:\n1. Giãn cách hành động ngẫu nhiên 35–120 giây (không chạy đều tăm tắp).\n2. Kết bạn tối đa 18–25 người/ngày/tài khoản, ưu tiên tệp có bạn chung hoặc đúng khu vực.\n3. Đăng hội nhóm luôn dùng bộ biến thể khác mở đầu và cách nhau tối thiểu 18–25 phút.\n4. Không chèn link trực tiếp lặp lại trong 15 phút đầu sau khi đăng bài.`,
    };
  }
  if (/(giờ vàng|khung giờ|đăng lúc|lịch đăng|kéo view)/i.test(lower)) {
    return {
      engineUsed: "local" as const,
      reply: `3 khung giờ vàng kéo view tự nhiên tốt nhất hiện tại:\n• Sáng: 07:30 – 08:30 (bài ngắn/truyền cảm hứng)\n• Trưa: 11:45 – 12:45 (video ngắn 45–60s hoặc ảnh đời thường)\n• Tối: 19:30 – 21:00 (bài chuyên sâu/kéo tương tác chính)\n\nMẹo kéo view chéo: Đăng bài gốc ở Fanpage chính trước, sau đúng 45 phút mới cho Fanpage vệ tinh chia sẻ lại bằng caption mới nhé!`,
    };
  }
  if (/(bình luận|comment|cướp khách|sđt|crm|chốt đơn|kết bạn|drip|phễu)/i.test(lower)) {
    return {
      engineUsed: "local" as const,
      reply: `Bạn vào mục **Mạng lưới & CRM** nhé:\n• Dùng **Lá chắn Comment-to-CRM** để tự động lọc bình luận có SĐT/hỏi giá, ẩn chống đối thủ cướp khách và soạn sẵn tin nhắn chốt đơn.\n• Dùng **Phễu Chăm sóc 7 Ngày (Drip Funnel)** để gửi kịch bản Ngày 1 (chào tự nhiên) → Ngày 3 (tặng giá trị) → Ngày 7 (mở lời nhẹ nhàng) và tự dừng ngay khi khách phản hồi.`,
    };
  }
  if (/(sheet|excel|xuất|báo cáo|pwa|cài app|điện thoại)/i.test(lower)) {
    return {
      engineUsed: "local" as const,
      reply: `Bạn có thể đồng bộ trực tiếp toàn bộ báo cáo và danh sách khách hàng CRM sang **Google Sheets** chỉ bằng 1 chạm ở mục Phân tích hoặc CRM. Ngoài ra, ứng dụng đã hỗ trợ cài đặt dạng **PWA** lên màn hình chính điện thoại để duyệt bài vuốt trái/phải cực nhanh!`,
    };
  }
  if (/(gemini|không cần|miễn phí|động cơ|nội bộ|billing)/i.test(lower)) {
    return {
      engineUsed: "local" as const,
      reply: `Hiện hệ thống đang hỗ trợ **Động cơ Nội bộ (0đ · Không cần Gemini)** chạy ngay lập tức cho toàn bộ 12 tính năng (tạo chiến dịch, kịch bản video + đọc giọng trình duyệt + xuất .SRT, lọc SĐT Comment-to-CRM, Seeding 15 phút, Phễu 7 ngày, Radar đối thủ...). Khi nào bạn có khóa Gemini trả phí thì chỉ cần bật chuyển sang Gemini Cloud ở góc thanh điều hướng là xong!`,
    };
  }

  return {
    engineUsed: "local" as const,
    reply: `Đã rõ yêu cầu của bạn cho nhân vật **${persona}**! Với câu hỏi *"${msg.slice(0, 75)}"*, quy trình hiệu quả nhất trên SocialFlow là:\n1. Vào **Studio Nội dung** tạo trọn bộ bài đa nền tảng + kịch bản video 50s (đọc giọng & xuất phụ đề .SRT ngay).\n2. Đẩy vào **Lịch & Kéo View** theo khung giờ vàng 19:30 và bật kéo chéo trễ 45 phút.\n3. Kích hoạt **Tổ đội Seeding 15 phút** + **Lá chắn Comment-to-CRM** để giữ khách nóng an toàn.\n\nBạn muốn mình hướng dẫn sâu hơn bước nào?`,
  };
}

// 6. Auto-Scenario Builder
export function generateLocalAutoScenario(params: {
  topic: string;
  goal?: string;
  personaName?: string;
  personaTone?: string;
  targetPages?: string[];
  language?: "vi" | "en";
}) {
  const topic = cleanText(params.topic, "Tăng trưởng thương hiệu đa kênh", 200);
  const goal = cleanText(params.goal, "Kéo view chéo đa fanpage và gom tệp khách tự nhiên", 180);
  const persona = cleanText(params.personaName, "Minh Anh", 60);
  const pages =
    Array.isArray(params.targetPages) && params.targetPages.length > 0
      ? params.targetPages
      : ["Nhật Ký Sáng Tạo Sài Gòn", "Kinh Doanh Thực Chiến 24h", "Minh Anh Daily Story"];
  const mainPage = pages[0];
  const subPage = pages[1] || pages[0];
  const isEn = params.language === "en";

  if (isEn) {
    return {
      engineUsed: "local" as const,
      name: `Auto-Pilot: ${topic.slice(0, 42)}`,
      description: `Closed-loop daily workflow tailored for "${goal}" across ${pages.length} channels with Anti-Ban pacing.`,
      cadence: "Daily · 08:00 – 21:00",
      nextRunSlot: "Today 19:30",
      steps: [
        {
          timeSlot: "08:00",
          actionTitle: "Publish Hero Story Post",
          channel: mainPage,
          detail: `Auto-publish practical morning story about "${topic}" in ${persona}'s voice.`,
          delaySeconds: 45,
        },
        {
          timeSlot: "08:05",
          actionTitle: "15-Min Seeding Pod Ignition",
          channel: mainPage,
          detail: "Post 4 natural multi-persona comments with randomized jitter to boost early velocity.",
          delaySeconds: 90,
        },
        {
          timeSlot: "08:45",
          actionTitle: "Staggered Cross-View Share",
          channel: subPage,
          detail: "Share hero post with a fresh caption angle to transfer organic reach safely.",
          delaySeconds: 65,
        },
        {
          timeSlot: "12:15",
          actionTitle: "Short Video & Comment Shield Sync",
          channel: "TikTok / Reels",
          detail: "Drop 50s short clip + auto-hide phone comments & open warm DM replies.",
          delaySeconds: 55,
        },
        {
          timeSlot: "20:00",
          actionTitle: "Warm Friend Drip & Group Spin",
          channel: "CRM & Groups",
          detail: "Send Day-1/Day-3 nurture DMs to 12 new contacts + post spun discussion in 2 groups.",
          delaySeconds: 110,
        },
      ],
      autoScheduledPosts: [
        {
          title: `Real Lessons on ${topic}`,
          content: `Most people overcomplicate "${topic}". Here is the 3-step everyday habit that helped ${persona} hit "${goal}" sustainably without burnout. Save this post for tonight!`,
          platform: "facebook",
          scheduledTime: "19:30",
        },
        {
          title: `Quick 45s Checklist: ${topic}`,
          content: `3 quick checks before you start "${topic}" today: 1) Real opening hook, 2) One concrete example, 3) Reply to early comments in 15 mins.`,
          platform: "tiktok",
          scheduledTime: "12:15",
        },
      ],
    };
  }

  return {
    engineUsed: "local" as const,
    name: `Tự Động Hóa: ${topic.slice(0, 40)}`,
    description: `Quy trình chạy khép kín trong ngày hướng tới "${goal}" trên ${pages.length} kênh với cơ chế giãn cách Anti-Ban tự nhiên.`,
    cadence: "Hàng ngày · 08:00 – 21:00",
    nextRunSlot: "Hôm nay 19:30",
    steps: [
      {
        timeSlot: "08:00",
        actionTitle: "Đăng bài chủ lực kể chuyện thật",
        channel: mainPage,
        detail: `Lên bài gốc chủ đề "${topic}" theo giọng văn chân thành của ${persona}.`,
        delaySeconds: 45,
      },
      {
        timeSlot: "08:05",
        actionTitle: "Kích hoạt Tổ đội Seeding 15 phút vàng",
        channel: mainPage,
        detail: "Thả 4 bình luận mồi đa góc nhìn theo nhịp giãn cách ngẫu nhiên để kéo đề xuất sớm.",
        delaySeconds: 85,
      },
      {
        timeSlot: "08:45",
        actionTitle: "Kéo view chéo trễ 45 phút sang Fanpage vệ tinh",
        channel: subPage,
        detail: "Chia sẻ lại bài gốc kèm góc nhìn mới hoàn toàn khác mở đầu để tránh trùng lặp.",
        delaySeconds: 65,
      },
      {
        timeSlot: "12:15",
        actionTitle: "Đăng Video ngắn + Quét Lá chắn Comment-to-CRM",
        channel: "TikTok / Reels",
        detail: "Thả clip 50s cắt từ chủ đề chính, đồng thời tự động ẩn SĐT khách và mở inbox chăm sóc.",
        delaySeconds: 55,
      },
      {
        timeSlot: "20:00",
        actionTitle: "Chăm sóc phễu bạn bè & Rải biến thể Hội nhóm",
        channel: "CRM & Hội nhóm",
        detail: "Gửi tin nhắn chăm sóc tự nhiên cho 12 bạn bè mới + chia sẻ biến thể thảo luận vào 2 hội nhóm.",
        delaySeconds: 110,
      },
    ],
    autoScheduledPosts: [
      {
        title: `3 bước gọn nhẹ để làm tốt "${topic}"`,
        content: `Nhiều bạn nghĩ "${topic}" cần đầu tư thật lớn mới có kết quả, nhưng thực tế chỉ cần giữ đều 3 thói quen nhỏ mỗi ngày là mục tiêu "${goal}" đã cải thiện rất rõ. Lưu lại bài này từ ${persona} và thử ngay tối nay nhé!`,
        platform: "facebook",
        scheduledTime: "19:30",
      },
      {
        title: `Clip 45s: Lưu ý quan trọng khi bắt đầu ${topic}`,
        content: `Trước khi làm "${topic}", nhớ kiểm tra nhanh 3 điểm: mở đầu chạm đúng nỗi đau, nội dung gọn dễ làm ngay, và trả lời tương tác trong 15 phút đầu nhé!`,
        platform: "tiktok",
        scheduledTime: "12:15",
      },
    ],
  };
}

// 7. A/B Hook Split-Tester
export function generateLocalAbHook(params: {
  topic: string;
  platform?: string;
  personaTone?: string;
  language?: "vi" | "en";
}) {
  const topic = cleanText(params.topic, "Kéo view tự nhiên đa kênh", 200);
  const platform = cleanText(params.platform, "facebook", 30);
  const seed = hashSeed(topic + platform);
  const scoreA = 68 + (seed % 11);
  const scoreB = 76 + ((seed >> 2) % 13);
  const winner = scoreB >= scoreA ? "B" : "A";
  const isEn = params.language === "en";

  if (isEn) {
    const hookA = `I almost gave up on "${topic}" last month—until one tiny 10-minute habit changed everything.`;
    const hookB = `90% of people lose reach on "${topic}" in the first 3 seconds because of this one overlooked mistake.`;
    return {
      engineUsed: "local" as const,
      variantA: {
        angle: "Everyday Relatable Storytelling",
        hookText: hookA,
        predictedRetentionPct: scoreA,
      },
      variantB: {
        angle: "Direct Pain-Point & Curiosity Gap",
        hookText: hookB,
        predictedRetentionPct: scoreB,
      },
      winner,
      reason:
        winner === "B"
          ? `Variant B creates an immediate curiosity gap and names a specific pain point within the first 8 words, driving stronger scroll-stop on ${platform}.`
          : `Variant A feels deeply human and non-salesy, which earns longer read time and warmer comments on ${platform}.`,
      winningFullPost: `${winner === "B" ? hookB : hookA}\n\nHere is the exact 3-step adjustment anyone can try tonight:\n1. Trim generic intros—start right inside the real situation.\n2. Give one concrete example with numbers or a mini checklist.\n3. Stay active for the first 15 minutes to spark real conversation.\n\nSave this post if you're focusing on "${topic}" this week!`,
    };
  }

  const hookA = `Thật lòng mà nói, tháng trước mình suýt bỏ cuộc với "${topic}" — cho đến khi đổi đúng một thói quen nhỏ mất 10 phút mỗi tối.`;
  const hookB = `90% người làm "${topic}" bị mất tương tác ngay trong 3 giây đầu chỉ vì dính đúng lỗi nhỏ mà ít ai để ý này!`;

  return {
    engineUsed: "local" as const,
    variantA: {
      angle: "Kể chuyện đời thường chân thực",
      hookText: hookA,
      predictedRetentionPct: scoreA,
    },
    variantB: {
      angle: "Đánh thẳng nỗi đau & tạo tò mò 3 giây",
      hookText: hookB,
      predictedRetentionPct: scoreB,
    },
    winner,
    reason:
      winner === "B"
        ? `Bản B tạo khoảng trống tò mò mạnh và gọi thẳng vấn đề người xem đang gặp ngay 8 chữ đầu, giúp tỷ lệ dừng lướt trên ${platform} vượt trội hơn.`
        : `Bản A mang cảm giác gần gũi như lời tâm sự thật, giữ người đọc ở lại lâu hơn và kích thích bình luận đồng cảm cao trên ${platform}.`,
    winningFullPost: `${winner === "B" ? hookB : hookA}\n\nSau khi sửa lại đúng 3 chi tiết nhỏ dưới đây, hiệu quả khác hẳn:\n1. Bỏ đoạn mào đầu dài dòng — vào thẳng tình huống thực tế người đọc đang gặp.\n2. Tặng luôn 1 checklist ngắn làm được ngay trong 5 phút.\n3. Dành 15 phút đầu trò chuyện thật tâm với từng người bình luận.\n\nBạn đang vướng bước nào nhất khi làm "${topic}"? Bình luận bên dưới mình chia sẻ tiếp nha!`,
  };
}

// 8. Comment-to-CRM Auto-Closing & Anti-Poaching Phone Shield (Real Regex + Vietnamese NLP)
export function analyzeLocalCommentsToCrm(params: {
  comments: { id: string; authorName: string; text: string; postTitle?: string }[];
  productContext?: string;
  personaName?: string;
  personaTone?: string;
  language?: "vi" | "en";
}) {
  const persona = cleanText(params.personaName, "Minh Anh", 60);
  const product = cleanText(params.productContext, "gói giải pháp tăng trưởng đa kênh", 180);
  const isEn = params.language === "en";

  const phoneRegex = /(?:\+?84|0)[\s.\-]?[35789](?:[\s.\-]?\d){7,9}/;
  const hotRegex =
    /(giá|bao nhiêu|báo giá|mua|đặt|chốt|ship|gọi|zalo|sđt|điện thoại|tư vấn giúp|ib mình|inbox|liên hệ|price|buy|order|call me|dm me)/i;
  const warmRegex =
    /(quan tâm|hay quá|hướng dẫn|chi tiết|xin|gửi mình|cho mình|làm sao|cách nào|tham khảo|interested|details|checklist|how)/i;

  const analyzed = params.comments.slice(0, 12).map((c) => {
    const text = cleanText(c.text, "", 500);
    const authorName = cleanText(c.authorName, "Khách mới", 80);
    const firstName = authorName.split(/\s+/).slice(-1)[0] || authorName;

    const phoneMatch = text.match(phoneRegex);
    const detectedPhone = phoneMatch ? phoneMatch[0].replace(/[\s.\-]/g, "") : "";
    const isHotIntent = Boolean(detectedPhone) || hotRegex.test(text);
    const isWarmIntent = !isHotIntent && warmRegex.test(text);

    const temperature: "hot" | "warm" | "cold" = isHotIntent
      ? "hot"
      : isWarmIntent
        ? "warm"
        : "cold";

    const shouldHideComment = Boolean(detectedPhone) || /(giá|báo giá|mua|đặt|chốt|zalo|ib|inbox)/i.test(text);

    const hideReason = detectedPhone
      ? isEn
        ? `Contains customer phone (${detectedPhone}) — auto-hidden to prevent competitor poaching.`
        : `Phát hiện SĐT khách hàng (${detectedPhone}) — tự động ẩn ngay để chống đối thủ cướp khách.`
      : shouldHideComment
        ? isEn
          ? "High buying/pricing intent detected — hidden from public view & moved to private DM."
          : "Khách hỏi giá/mua hàng trực tiếp — ẩn chống cướp khách và chuyển sang inbox tư vấn riêng."
        : isEn
          ? "Safe organic engagement — keep public to boost post algorithm reach."
          : "Bình luận tương tác tự nhiên an toàn — giữ hiển thị công khai để tăng lực đề xuất bài viết.";

    const intentSummary = detectedPhone
      ? isEn
        ? `Left phone ${detectedPhone} requesting direct consultation`
        : `Để lại SĐT ${detectedPhone} yêu cầu tư vấn trực tiếp`
      : isHotIntent
        ? isEn
          ? "Asking for pricing / ready to order"
          : "Hỏi giá / có nhu cầu đăng ký tư vấn ngay"
        : isWarmIntent
          ? isEn
            ? "Interested in details & free checklist"
            : "Quan tâm tìm hiểu chi tiết / xin tài liệu"
          : isEn
            ? "General positive engagement"
            : "Tương tác khen ngợi / tạo không khí tích cực";

    const interestTag = isHotIntent
      ? isEn
        ? "Hot Buyer"
        : "Khách nóng cần chốt"
      : isWarmIntent
        ? isEn
          ? "Warm Lead"
          : "Quan tâm tìm hiểu"
        : isEn
          ? "Community Fan"
          : "Tương tác tự nhiên";

    const publicSafeReply = isEn
      ? shouldHideComment
        ? `Thank you ${firstName}! ${persona} just sent the full details privately to your inbox so it's easy to review.`
        : `Thanks so much ${firstName}! Really glad this resonated with you.`
      : shouldHideComment
        ? `Cảm ơn ${firstName} đã quan tâm nhé! ${persona} đã ẩn thông tin để bảo mật và vừa nhắn tin riêng gửi chi tiết cho ${firstName} rồi ạ.`
        : isWarmIntent
          ? `Cảm ơn ${firstName} nhé! ${persona} vừa gửi bản hướng dẫn chi tiết qua tin nhắn để bạn tiện lưu lại xem dần nha.`
          : `Cảm ơn ${firstName} nhiều nha! Chúc bạn một ngày thật vui và nhiều năng lượng nhé!`;

    const dmClosingMessage = isEn
      ? detectedPhone
        ? `Hi ${firstName}, this is ${persona}! I hid your phone comment (${detectedPhone}) to keep it private. Here is a clear breakdown for ${product}—would you prefer a quick message here or a brief call?`
        : `Hi ${firstName}, thanks for commenting! Regarding ${product}, what specific goal are you aiming for right now so I can send the most relevant option?`
      : detectedPhone
        ? `Chào ${firstName}, mình là ${persona} đây ạ! Mình vừa ẩn bình luận có SĐT (${detectedPhone}) để tránh bị làm phiền. Về ${product}, ${firstName} đang muốn tìm hiểu gói nào hoặc cần mình gọi trao đổi nhanh trong khung giờ nào tiện nhất nha?`
        : isHotIntent
          ? `Chào ${firstName} nha! Cảm ơn bạn đã quan tâm tới ${product}. Để gửi đúng phương án tối ưu và tiết kiệm nhất, ${firstName} chia sẻ nhanh giúp ${persona} nhu cầu hiện tại của bạn nhé!`
          : `Chào ${firstName}! Cảm ơn bạn đã tương tác trên bài viết của ${persona}. Mình gửi tặng bạn tài liệu tóm tắt về ${product}, có chỗ nào cần trao đổi thêm cứ nhắn tự nhiên nha!`;

    return {
      id: String(c.id || ""),
      authorName,
      detectedPhone,
      shouldHideComment,
      hideReason,
      temperature,
      intentSummary,
      interestTag,
      publicSafeReply,
      dmClosingMessage,
    };
  });

  return {
    engineUsed: "local" as const,
    analyzed,
  };
}

// 9. Competitor Intelligence Radar (Local Framework Engine)
export function generateLocalCompetitorRadar(params: {
  nicheOrCompetitor: string;
  platform?: string;
  personaTone?: string;
  language?: "vi" | "en";
}) {
  const niche = cleanText(params.nicheOrCompetitor, "Kinh doanh online", 200);
  const platform = cleanText(params.platform, "facebook", 30);
  const tone = cleanText(params.personaTone, "Thực chiến, gần gũi, khác biệt", 140);
  const isEn = params.language === "en";

  if (isEn) {
    return {
      engineUsed: "local" as const,
      marketOverview: `Standalone Radar Framework for "${niche}" on ${platform}: top accounts rely heavily on 3-second pain hooks and carousel checklists, but often neglect personal storytelling and real comment conversations. (Switch to Gemini Cloud if you also want live Google Web Search links.)`,
      viralPatterns: [
        {
          hookFormula: `"Stop making these 3 costly mistakes in ${niche}..."`,
          whyItWorks: "Triggers loss aversion in under 3 seconds and encourages saves.",
          goldenWindow: "19:30 - 20:45",
        },
        {
          hookFormula: `"Before vs. After 14 days of switching how we do ${niche}"`,
          whyItWorks: "Concrete proof and visible transformation outperform abstract tips.",
          goldenWindow: "11:45 - 12:30",
        },
        {
          hookFormula: `"Unpopular truth about ${niche} nobody tells beginners"`,
          whyItWorks: "Sparks healthy debate in the comments, extending algorithmic reach.",
          goldenWindow: "08:00 - 08:45",
        },
      ],
      competitorWeaknesses: [
        "Over-polished sales copy that feels robotic and gets scrolled past quickly.",
        "Zero follow-up replies in the first 15 minutes after publishing.",
        "Generic advice without localized, everyday examples readers can apply immediately.",
      ],
      recycledPost: {
        title: `What nobody tells you about "${niche}" (honest 3-step breakdown)`,
        content: `Everyone in "${niche}" is repeating the exact same generic playbook right now.\n\nIf you want to stand out on ${platform} with a ${tone} voice, flip the script:\n1. Share one real mistake you fixed this week.\n2. Give a 3-minute action step readers can test tonight.\n3. Reply personally to every early comment.\n\nWhich part of "${niche}" feels most confusing right now? Drop it below!`,
        recommendedTime: "19:30",
      },
      sources: [] as { title: string; uri: string }[],
    };
  }

  return {
    engineUsed: "local" as const,
    marketOverview: `Phân tích khung chiến lược nội bộ cho ngành/đối thủ "${niche}" trên ${platform}: nhóm kênh dẫn đầu thường đánh mạnh vào câu mở đầu 3 giây đánh trúng nỗi đau và bài checklist dễ lưu, nhưng phần lớn bị yếu ở tính cá nhân hóa và bỏ rơi bình luận sau đăng. (Chuyển sang chế độ Gemini Cloud nếu bạn cần trích dẫn nguồn tìm kiếm web trực tiếp.)`,
    viralPatterns: [
      {
        hookFormula: `"Đừng lặp lại 3 sai lầm tốn tiền nhất khi làm ${niche}..."`,
        whyItWorks: "Đánh vào tâm lý sợ sai ngay trong 3 giây đầu, tỷ lệ lưu bài và chia sẻ cao.",
        goldenWindow: "19:30 - 20:45",
      },
      {
        hookFormula: `"So sánh Trước & Sau 14 ngày thay đổi cách làm ${niche}"`,
        whyItWorks: "Có bối cảnh đối chiếu rõ ràng, tạo niềm tin nhanh hơn bài viết lý thuyết.",
        goldenWindow: "11:45 - 12:30",
      },
      {
        hookFormula: `"Sự thật ít ai nói thẳng về ${niche} dành cho người mới"`,
        whyItWorks: "Kích thích thảo luận đa chiều dưới bình luận, kéo thời gian ở lại bài viết.",
        goldenWindow: "08:00 - 08:45",
      },
    ],
    competitorWeaknesses: [
      "Bài viết mang nặng mùi quảng cáo và văn mẫu, thiếu câu chuyện đời thực gần gũi.",
      "Đăng xong bỏ mặc, không phản hồi khán giả trong 15 phút vàng đầu tiên.",
      "Chỉ nêu vấn đề chung chung, thiếu checklist từng bước để người xem áp dụng ngay.",
    ],
    recycledPost: {
      title: `Góc nhìn khác biệt về "${niche}": 3 điều làm thật mới thấy rõ`,
      content: `Dạo một vòng quanh "${niche}" trên ${platform}, dễ thấy hầu hết các bài đều lặp lại cùng một kiểu lý thuyết.\n\nNếu bạn muốn làm nổi bật theo phong cách ${tone}, hãy thử đổi đúng 3 điểm:\n1. Kể thật một tình huống bạn vừa xử lý thành công (kèm con số hoặc mốc thời gian cụ thể).\n2. Đóng gói lại thành 3 bước ngắn gọn ai đọc xong tối nay cũng làm theo được.\n3. Chủ động hỏi ngược một câu thật gần gũi để mở cuộc trò chuyện dưới bình luận.\n\nTrong mảng "${niche}", anh chị em đang thấy khâu nào khó nhằn nhất? Bình luận bên dưới mình cùng gỡ nhé!`,
      recommendedTime: "19:30",
    },
    sources: [] as { title: string; uri: string }[],
  };
}

// 10. Multi-Persona 15-Minute Golden Window Seeding Pod
export function generateLocalSeedingPod(params: {
  postTitle: string;
  postContent?: string;
  personaName?: string;
  language?: "vi" | "en";
}) {
  const title = cleanText(params.postTitle, "Bài viết mới", 180);
  const persona = cleanText(params.personaName, "Minh Anh", 60);
  const seed = hashSeed(title + persona);
  const isEn = params.language === "en";

  if (isEn) {
    return {
      engineUsed: "local" as const,
      algorithmTip: `Space these 4 replies naturally across minutes +2, +5, +9, and +13 with randomized jitter so early human dialogue signals high content quality.`,
      comments: [
        {
          minuteOffset: 2,
          personaRole: "Relatable Reader",
          displayName: "David Tran",
          commentText: `Honestly needed to read "${title.slice(0, 55)}" today—step 2 hit way too close to home!`,
          jitterSeconds: 22 + (seed % 25),
        },
        {
          minuteOffset: 5,
          personaRole: "Curious Questioner",
          displayName: "Hannah Le",
          commentText: `Quick question ${persona}: if someone is starting from scratch on this, which part should they test first during week 1?`,
          jitterSeconds: 35 + ((seed >> 1) % 30),
        },
        {
          minuteOffset: 9,
          personaRole: `Channel Owner (${persona})`,
          displayName: persona,
          commentText: `Great question Hannah! Start with the first habit for 5 days straight before adding anything else—it builds momentum fast without feeling overwhelming.`,
          jitterSeconds: 40 + ((seed >> 2) % 25),
        },
        {
          minuteOffset: 13,
          personaRole: "Constructive Second Perspective",
          displayName: "Kevin Pham",
          commentText: `I tried a slightly shorter version of this last week and pairing it with evening replies made the biggest jump. Curious what others noticed too!`,
          jitterSeconds: 48 + ((seed >> 3) % 30),
        },
      ],
    };
  }

  return {
    engineUsed: "local" as const,
    algorithmTip: `Thả lần lượt 4 bình luận ở các mốc +2p, +5p, +9p và +13p kèm độ trễ ngẫu nhiên (jitter) để kích hoạt luồng hội thoại tự nhiên trong 15 phút vàng, tuyệt đối không đăng dồn cùng một lúc.`,
    comments: [
      {
        minuteOffset: 2,
        personaRole: "Người trải nghiệm thực tế",
        displayName: "Hoàng Nam",
        commentText: `Đọc bài "${title.slice(0, 52)}" thấy đúng ghê luôn, hồi trước mình cũng hay vướng ngay khúc đầu mà không để ý.`,
        jitterSeconds: 24 + (seed % 26),
      },
      {
        minuteOffset: 5,
        personaRole: "Người tò mò hỏi sâu",
        displayName: "Thu Hà Nguyễn",
        commentText: `${persona} ơi cho mình hỏi nhẹ chút: nếu người mới bắt đầu làm từ con số 0 thì tuần đầu nên tập trung vào bước nào trước cho đỡ bị rối ạ?`,
        jitterSeconds: 38 + ((seed >> 1) % 28),
      },
      {
        minuteOffset: 9,
        personaRole: `Chủ kênh (${persona})`,
        displayName: persona,
        commentText: `Cảm ơn Thu Hà đã hỏi đúng chỗ hay nha! Tuần đầu bạn cứ giữ đều đúng 1 bước đơn giản nhất trong 5 ngày liền để tạo nhịp quen tay, sau đó nâng dần lên sẽ nhẹ nhàng và hiệu quả hơn nhiều đó!`,
        jitterSeconds: 44 + ((seed >> 2) % 26),
      },
      {
        minuteOffset: 13,
        personaRole: "Góc nhìn bổ sung văn minh",
        displayName: "Quốc Bảo",
        commentText: `Góp thêm chút trải nghiệm cá nhân: mình thấy kết hợp thêm khung giờ tối khoảng 19h30–20h thì lượng người tương tác thật còn đều hơn nữa. Không biết mọi người hay lên bài giờ nào?`,
        jitterSeconds: 52 + ((seed >> 3) % 28),
      },
    ],
  };
}

// 11. Smart 7-Day Friend Drip Funnel
export function generateLocalDripFunnel(params: {
  contactName?: string;
  interest?: string;
  city?: string;
  memory?: string;
  valueOffer?: string;
  personaName?: string;
  personaTone?: string;
  language?: "vi" | "en";
}) {
  const contact = cleanText(params.contactName, "Bạn mới", 60);
  const firstName = contact.split(/\s+/).slice(-1)[0] || contact;
  const interest = cleanText(params.interest, "kinh doanh & tăng trưởng mạng xã hội", 120);
  const city = cleanText(params.city, "Việt Nam", 60);
  const valueOffer = cleanText(
    params.valueOffer,
    "Bộ checklist khung giờ vàng kéo view tự nhiên 2026",
    160,
  );
  const persona = cleanText(params.personaName, "Minh Anh", 60);
  const isEn = params.language === "en";

  if (isEn) {
    return {
      engineUsed: "local" as const,
      sequenceName: `7-Day Warm Nurture for ${contact}`,
      steps: [
        {
          day: 1,
          stageTitle: "Day 1 — Zero-Pitch Warm Welcome",
          objective: "Build genuine rapport around shared interest & location.",
          messageText: `Hey ${firstName}! Great connecting with you from ${city}. Noticed you're also into ${interest}—wishing you a super productive week ahead!`,
          sendWindow: "09:15 - 10:30",
        },
        {
          day: 3,
          stageTitle: "Day 3 — Pure Value Gift",
          objective: "Earn trust by gifting a useful resource with zero sales pressure.",
          messageText: `Hi ${firstName}, I just finished updating "${valueOffer}" for folks working on ${interest}. Happy to send you a copy if it saves you some time—just say the word!`,
          sendWindow: "14:00 - 15:30",
        },
        {
          day: 7,
          stageTitle: "Day 7 — Soft Conversation Opener",
          objective: "Invite natural dialogue (auto-pauses immediately if contact replies).",
          messageText: `Hope your week is going well, ${firstName}! Quick curiosity—what's your #1 focus in ${interest} this month? Always love trading real-world notes. — ${persona}`,
          sendWindow: "19:45 - 20:30",
        },
      ],
    };
  }

  return {
    engineUsed: "local" as const,
    sequenceName: `Phễu Chăm Sóc 7 Ngày cho ${contact}`,
    steps: [
      {
        day: 1,
        stageTitle: "Ngày 1 — Chào hỏi tự nhiên (Tuyệt đối không bán hàng)",
        objective: "Tạo thiện cảm ban đầu dựa trên điểm chung về khu vực và sở thích.",
        messageText: `Chào ${firstName} nha! Rất vui được kết bạn với một người bạn ở ${city} cũng cùng quan tâm mảng ${interest}. Chúc ${firstName} tuần mới thật nhiều năng lượng và công việc thuận lợi nhé!`,
        sendWindow: "09:15 - 10:30",
      },
      {
        day: 3,
        stageTitle: "Ngày 3 — Tặng tài liệu giá trị đúng nhu cầu",
        objective: "Xây dựng uy tín và lòng tin bằng món quà hữu ích dùng được ngay.",
        messageText: `${firstName} ơi, ${persona} vừa soạn xong "${valueOffer}" rất sát với chủ đề ${interest}. Nếu bạn thấy hữu ích thì nhắn nhẹ một câu mình gửi tặng bản đầy đủ hoàn toàn miễn phí để tham khảo nha!`,
        sendWindow: "14:00 - 15:30",
      },
      {
        day: 7,
        stageTitle: "Ngày 7 — Gợi mở trao đổi nhẹ nhàng",
        objective: "Mở hội thoại sâu một cách lịch sự (hệ thống tự dừng ngay khi khách phản hồi).",
        messageText: `Chào ${firstName}, dạo này công việc bên mảng ${interest} của bạn tiến triển ổn cả chứ? Tháng này ${firstName} đang đặt ưu tiên lớn nhất vào mục tiêu nào, rảnh rỗi anh em trao đổi chia sẻ kinh nghiệm cùng nhau nhé!`,
        sendWindow: "19:45 - 20:30",
      },
    ],
  };
}

// 12. 7-Day Balanced Content Calendar Batch Generator (14 posts: 40% Value / 30% Story / 20% Community / 10% Conversion)
export function generateLocalWeeklyBatch(params: {
  brandTopic: string;
  websiteUrl?: string;
  personaName?: string;
  targetPages?: string[];
  language?: "vi" | "en";
}) {
  const topic = cleanText(params.brandTopic, "Cà phê rang mộc & pha chế chuẩn gu", 180);
  const website = cleanText(params.websiteUrl, "https://www.roarcoffee.vn", 140);
  const persona = cleanText(params.personaName, "ROAR COFFEE®", 60);
  const pages =
    Array.isArray(params.targetPages) && params.targetPages.length > 0
      ? params.targetPages
      : ["ROAR COFFEE® Vietnam", "Nghiện Cà Phê Rang Mộc", "Giải Pháp Nguồn Cà Phê Chủ Quán"];
  const mainPage = pages[0];
  const b2cPage = pages[1] || mainPage;
  const b2bPage = pages[2] || mainPage;
  const isEn = params.language === "en";

  const today = new Date();
  const formatDate = (offsetDays: number) => {
    const d = new Date(today.getTime() + offsetDays * 86400000);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const blueprints = isEn
    ? [
        {
          offset: 0,
          time: "07:30",
          pillar: "Value (40%)",
          platform: "facebook" as const,
          contentType: "image_series" as const,
          targetPage: b2cPage,
          title: `3 morning mistakes ruining "${topic}" (quick 30s fix)`,
          content: `Most people overlook one small step when enjoying ${topic}. Switch to this simple 3-step routine tomorrow morning and taste the difference immediately.\n\nFull guide: ${website}?utm_source=facebook&utm_medium=organic&utm_campaign=day1_value`,
        },
        {
          offset: 1,
          time: "12:15",
          pillar: "Story (30%)",
          platform: "tiktok" as const,
          contentType: "short_video" as const,
          targetPage: mainPage,
          title: `Behind the scenes at ${persona}: how we keep quality consistent every batch`,
          content: `[Hook 0-3s] Ever wondered what happens before your order leaves ${persona}? Here's a raw 45-second look inside our craft process around ${topic}.`,
        },
        {
          offset: 2,
          time: "19:30",
          pillar: "Community (20%)",
          platform: "group" as const,
          contentType: "group_post" as const,
          targetPage: b2cPage,
          title: `Quick poll for everyone into ${topic}: which style wins for you?`,
          content: `We're comparing two popular approaches to ${topic} this week. Drop A or B below—curious what this community prefers!`,
        },
        {
          offset: 3,
          time: "08:00",
          pillar: "Value (40%)",
          platform: "facebook" as const,
          contentType: "post" as const,
          targetPage: b2bPage,
          title: `B2B Field Guide: cutting cost without sacrificing quality in ${topic}`,
          content: `Practical breakdown for shop owners & partners scaling ${topic}. Save this checklist and reach out via ${website}?utm_source=facebook&utm_medium=b2b&utm_campaign=day4_guide`,
        },
        {
          offset: 4,
          time: "20:00",
          pillar: "Story (30%)",
          platform: "instagram" as const,
          contentType: "image_series" as const,
          targetPage: mainPage,
          title: `4 everyday moments that inspired ${persona} on "${topic}"`,
          content: `Swipe through 4 candid snapshots from our team's week building better experiences around ${topic}.`,
        },
        {
          offset: 5,
          time: "11:45",
          pillar: "Value (40%)",
          platform: "tiktok" as const,
          contentType: "short_video" as const,
          targetPage: mainPage,
          title: `45s Myth-Buster: stop believing this common myth about ${topic}`,
          content: `[Hook 0-3s] Everyone repeats this advice about ${topic}, yet testing proves the exact opposite works better! Save for later.`,
        },
        {
          offset: 6,
          time: "19:30",
          pillar: "Conversion (10%)",
          platform: "facebook" as const,
          contentType: "post" as const,
          targetPage: mainPage,
          title: `Weekend Offer from ${persona}: Try our signature ${topic} starter pack`,
          content: `Ready to experience ${topic} the right way? Explore our curated retail & B2B sample sets at ${website}?utm_source=facebook&utm_medium=offer&utm_campaign=day7_convert — or comment "SAMPLE" below!`,
        },
      ]
    : [
        {
          offset: 0,
          time: "07:30",
          pillar: "Giá trị (40%)",
          platform: "facebook" as const,
          contentType: "image_series" as const,
          targetPage: b2cPage,
          title: `3 lỗi nhỏ buổi sáng làm giảm 50% trải nghiệm khi làm "${topic}"`,
          content: `Rất nhiều anh chị em đầu tư kỹ nhưng vẫn thấy chưa đạt chuẩn vì vướng đúng 3 chi tiết nhỏ ít ai để ý.\n\nThử điều chỉnh lại theo checklist 3 bước từ ${persona} sáng mai xem khác biệt rõ rệt thế nào nha!\nXem hướng dẫn chi tiết tại: ${website}?utm_source=facebook&utm_medium=cross_page&utm_campaign=tuan_ngay1`,
        },
        {
          offset: 1,
          time: "12:15",
          pillar: "Hậu trường (30%)",
          platform: "tiktok" as const,
          contentType: "short_video" as const,
          targetPage: mainPage,
          title: `Video 45s hậu trường ${persona}: Quy trình kiểm soát chất lượng "${topic}"`,
          content: `[Hook 0-3s] Điều gì xảy ra đằng sau mỗi đơn hàng chuẩn gu từ ${persona}?\nCùng xem nhanh 45 giây thực tế khâu chọn lọc và kiểm định chất lượng cho "${topic}". Nhớ lưu clip lại nha!`,
        },
        {
          offset: 2,
          time: "19:30",
          pillar: "Cộng đồng (20%)",
          platform: "group" as const,
          contentType: "group_post" as const,
          targetPage: b2cPage,
          title: `Khảo sát nhanh anh chị em yêu thích "${topic}": Bạn chọn gu số 1 hay số 2?`,
          content: `Tuần này team ${persona} đang tổng hợp gu thực tế của anh chị em về "${topic}". Cá nhân bạn thích phong cách đậm bản lĩnh (chọn 1) hay thanh nhẹ cân bằng (chọn 2)? Bình luận con số bên dưới để cùng giao lưu nhé!`,
        },
        {
          offset: 3,
          time: "08:00",
          pillar: "Giá trị B2B (40%)",
          platform: "facebook" as const,
          contentType: "post" as const,
          targetPage: b2bPage,
          title: `Kinh nghiệm thực chiến tối ưu chi phí & giữ chất lượng ổn định cho "${topic}"`,
          content: `Dành riêng cho anh chị em chủ quán & đối tác đang tìm giải pháp bền vững cho "${topic}": 3 tiêu chí bắt buộc phải kiểm tra trước khi chốt nhà cung cấp lâu dài.\n\nNhắn "BẢNG GIÁ" hoặc xem chi tiết tại ${website}?utm_source=facebook&utm_medium=b2b&utm_campaign=tuan_ngay4`,
        },
        {
          offset: 4,
          time: "20:00",
          pillar: "Kể chuyện (30%)",
          platform: "instagram" as const,
          contentType: "image_series" as const,
          targetPage: mainPage,
          title: `Series 4 ảnh đời thường: Vì sao ${persona} chọn đi đường dài với "${topic}"`,
          content: `Không chạy theo chiêu trò ngắn hạn — mỗi chi tiết nhỏ làm tử tế mỗi ngày chính là thứ giữ chân khách hàng quay lại năm này qua năm khác.\n\nLướt qua 4 khung hình hậu trường tuần này của đội ngũ ${persona} nhé!`,
        },
        {
          offset: 5,
          time: "11:45",
          pillar: "Giá trị (40%)",
          platform: "tiktok" as const,
          contentType: "short_video" as const,
          targetPage: mainPage,
          title: `Video 45s giải oan: Đừng tin lầm tưởng phổ biến nhất về "${topic}"`,
          content: `[Hook 0-3s] Ai cũng truyền tai nhau mẹo này về "${topic}", nhưng thực tế test tại Lab lại cho kết quả hoàn toàn ngược lại!\nXem hết 45 giây để tránh tốn tiền oan và bình luận trải nghiệm của bạn bên dưới nhé.`,
        },
        {
          offset: 6,
          time: "19:30",
          pillar: "Chuyển đổi (10%)",
          platform: "facebook" as const,
          contentType: "post" as const,
          targetPage: mainPage,
          title: `Cuối tuần trải nghiệm chuẩn gu cùng ${persona} — Bộ sản phẩm & Mẫu thử "${topic}"`,
          content: `Nếu bạn muốn tự tay trải nghiệm trọn vẹn chất lượng "${topic}" từ ${persona} (có đầy đủ dòng bán lẻ, hộp quà doanh nghiệp và gói mẫu thử B2B/OEM), để lại bình luận "TƯ VẤN" hoặc xem ngay tại:\n${website}?utm_source=facebook&utm_medium=conversion&utm_campaign=tuan_ngay7`,
        },
      ];

  const posts = blueprints.map((bp, idx) => ({
    title: bp.title,
    content: bp.content,
    contentType: bp.contentType,
    platform: bp.platform,
    targetPage: bp.targetPage,
    scheduledAt: `${formatDate(bp.offset)} ${bp.time}`,
    crossSharePages: pages.filter((p) => p !== bp.targetPage).slice(0, 2),
    pillar: bp.pillar,
    estimatedReach: 26000 + (idx % 3) * 14500,
  }));

  return {
    engineUsed: "local" as const,
    summary: isEn
      ? `Generated a balanced 7-day calendar (7 hero posts across ${pages.length} channels) following the 40% Value · 30% Story · 20% Community · 10% Conversion ratio with built-in UTM tracking.`
      : `Đã sinh trọn bộ Lịch đăng 7 ngày cân bằng chuẩn thuật toán (40% Giá trị · 30% Hậu trường · 20% Cộng đồng · 10% Chuyển đổi) kèm link UTM đo đơn về ${website}.`,
    posts,
  };
}

