// Core Client-Side Engine for 5 Power Utilities ($0 Server Cost, Tenant-Safe Persistence):
// 1. Brand Media Vault (logos, product images, brand frames, & custom/royalty-free BGM tracks)
// 2. Social Policy Guard (TikTok / Facebook Vietnamese & English violation & shadowban scanner + 1-click Auto-Fix)
// 3. UTM Campaign Link Tracker (short UTM builder, click/lead/order/revenue attribution & ROI)
// 4. Mobile Link Bio Mini-Shop Config (Bio profile, Zalo/Messenger/Hotline links, featured products, VietQR)

import { STUDIO_ASSETS } from "../data/seedData";

export const MEDIA_VAULT_KEY = "socialflow_media_vault_v1";
export const UTM_LINKS_KEY = "socialflow_utm_links_v1";
export const BIO_SHOP_KEY = "socialflow_bio_shop_v1";

export const MEDIA_VAULT_UPDATED_EVENT = "socialflow:media-vault-updated";
export const UTM_LINKS_UPDATED_EVENT = "socialflow:utm-links-updated";
export const BIO_SHOP_UPDATED_EVENT = "socialflow:bio-shop-updated";

export type VaultMediaKind = "photo" | "logo" | "bgm";
export type BgmMoodPreset = "lofi-chill" | "upbeat-sale" | "acoustic-warm" | "cinematic-epic";

export interface VaultMediaItem {
  id: string;
  name: string;
  kind: VaultMediaKind;
  dataUrl: string; // Downscaled data URL for persistent photos/logos, or object URL for session MP3/WAV
  mimeType: string;
  tag: string;
  createdAt: string;
  sizeKb?: number;
}

export interface BuiltinBgmTrack {
  id: BgmMoodPreset;
  nameVi: string;
  nameEn: string;
  bpm: number;
  moodLabel: string;
  chords: number[][];
  oscType: OscillatorType;
}

export const BUILTIN_BGM_TRACKS: BuiltinBgmTrack[] = [
  {
    id: "lofi-chill",
    nameVi: "Lo-Fi Cà Phê Sáng",
    nameEn: "Morning Coffee Lo-Fi",
    bpm: 82,
    moodLabel: "Êm dịu · Review · Vlog",
    chords: [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 329.63],
    ],
    oscType: "sine",
  },
  {
    id: "upbeat-sale",
    nameVi: "Năng Động Chốt Đơn",
    nameEn: "Upbeat Flash Sale",
    bpm: 118,
    moodLabel: "Sôi động · TikTok Shop",
    chords: [
      [293.66, 369.99, 440.0, 554.37],
      [246.94, 329.63, 392.0, 493.88],
      [220.0, 277.18, 329.63, 440.0],
      [261.63, 329.63, 392.0, 523.25],
    ],
    oscType: "triangle",
  },
  {
    id: "acoustic-warm",
    nameVi: "Acoustic Kể Chuyện",
    nameEn: "Warm Storytelling",
    bpm: 92,
    moodLabel: "Ấm áp · Thương hiệu cá nhân",
    chords: [
      [196.0, 246.94, 293.66, 392.0],
      [164.81, 196.0, 246.94, 329.63],
      [130.81, 196.0, 246.94, 329.63],
      [146.83, 220.0, 293.66, 369.99],
    ],
    oscType: "sine",
  },
  {
    id: "cinematic-epic",
    nameVi: "Cinematic Ra Mắt Sản Phẩm",
    nameEn: "Cinematic Product Launch",
    bpm: 96,
    moodLabel: "Sang trọng · B2B · Trailer",
    chords: [
      [146.83, 220.0, 261.63, 329.63],
      [130.81, 196.0, 246.94, 293.66],
      [116.54, 174.61, 220.0, 261.63],
      [130.81, 196.0, 261.63, 329.63],
    ],
    oscType: "triangle",
  },
];

const DEFAULT_VAULT_ITEMS: VaultMediaItem[] = [
  {
    id: "vault-seed-logo",
    name: "Logo thương hiệu mẫu",
    kind: "logo",
    dataUrl: STUDIO_ASSETS.logo,
    mimeType: "image/png",
    tag: "Logo",
    createdAt: "2026-12-01",
  },
  {
    id: "vault-seed-coffee",
    name: "Cà phê sáng Sài Gòn",
    kind: "photo",
    dataUrl: STUDIO_ASSETS.saigonCoffee,
    mimeType: "image/jpeg",
    tag: "Sản phẩm",
    createdAt: "2026-12-01",
  },
  {
    id: "vault-seed-hanoi",
    name: "Góc phố & lifestyle",
    kind: "photo",
    dataUrl: STUDIO_ASSETS.hanoiAlley,
    mimeType: "image/jpeg",
    tag: "Bối cảnh",
    createdAt: "2026-12-01",
  },
  {
    id: "vault-seed-desk",
    name: "Góc làm việc Creator",
    kind: "photo",
    dataUrl: STUDIO_ASSETS.creatorDesk,
    mimeType: "image/jpeg",
    tag: "Lifestyle",
    createdAt: "2026-12-01",
  },
];

export function loadMediaVault(): VaultMediaItem[] {
  if (typeof window === "undefined") return DEFAULT_VAULT_ITEMS;
  try {
    const raw = window.localStorage.getItem(MEDIA_VAULT_KEY);
    if (!raw) return DEFAULT_VAULT_ITEMS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_VAULT_ITEMS;
    return parsed as VaultMediaItem[];
  } catch {
    return DEFAULT_VAULT_ITEMS;
  }
}

export function saveMediaVault(items: VaultMediaItem[]): void {
  if (typeof window === "undefined") return;
  try {
    // Only persist non-blob data URLs to localStorage; keep max 24 compact items
    const persistable = items
      .filter((it) => !it.dataUrl.startsWith("blob:"))
      .slice(0, 24);
    window.localStorage.setItem(MEDIA_VAULT_KEY, JSON.stringify(persistable));
    window.dispatchEvent(new CustomEvent(MEDIA_VAULT_UPDATED_EVENT));
  } catch {
    // Storage quota guard
  }
}

/** Compresses an uploaded image file to a crisp, lightweight JPEG/PNG dataUrl for localStorage vault. */
export function compressImageFileToDataUrl(file: File, maxDim = 960): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được file ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const outType = file.type === "image/png" ? "image/png" : "image/jpeg";
        resolve(canvas.toDataURL(outType, 0.82));
      };
      img.onerror = () => resolve(String(reader.result || ""));
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

/** Plays a 3-second Web Audio preview of one of the built-in royalty-free BGM presets. */
export function previewBuiltinBgmTrack(mood: BgmMoodPreset): () => void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const track = BUILTIN_BGM_TRACKS.find((t) => t.id === mood) || BUILTIN_BGM_TRACKS[0];
    const master = ctx.createGain();
    master.gain.value = 0.12;
    master.connect(ctx.destination);
    const oscs: OscillatorNode[] = [];
    const now = ctx.currentTime;
    const barDur = 1.6;

    track.chords.slice(0, 2).forEach((chord, idx) => {
      const t0 = now + idx * barDur;
      const t1 = t0 + barDur;
      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = track.oscType;
        osc.frequency.value = freq;
        env.gain.setValueAtTime(0.001, t0);
        env.gain.linearRampToValueAtTime(0.25, t0 + 0.15);
        env.gain.linearRampToValueAtTime(0.001, t1);
        osc.connect(env);
        env.connect(master);
        osc.start(t0);
        osc.stop(t1 + 0.05);
        oscs.push(osc);
      });
    });

    const timer = window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 3400);

    return () => {
      window.clearTimeout(timer);
      oscs.forEach((o) => {
        try {
          o.stop();
        } catch {
          // ignore
        }
      });
      ctx.close().catch(() => {});
    };
  } catch {
    return () => {};
  }
}

// ============================================================================
// 2. SOCIAL POLICY GUARD (TikTok & Facebook Compliance + Shadowban Scanner)
// ============================================================================

export type PolicySeverity = "high" | "medium";

export interface PolicyViolationMatch {
  id: string;
  matchedText: string;
  category: string;
  platforms: ("TikTok" | "Facebook")[];
  severity: PolicySeverity;
  reasonVi: string;
  safeReplacement: string;
}

export interface PolicyScanReport {
  score: number; // 0..100
  grade: "safe" | "caution" | "risk";
  matches: PolicyViolationMatch[];
  autoFixedText: string;
}

interface PolicyRuleDef {
  id: string;
  regex: RegExp;
  category: string;
  platforms: ("TikTok" | "Facebook")[];
  severity: PolicySeverity;
  reasonVi: string;
  safeReplacement: string;
}

const SOCIAL_POLICY_RULES: PolicyRuleDef[] = [
  {
    id: "guarantee-100",
    regex: /cam\s*kết\s*100%|hiệu\s*quả\s*100%|chắc\s*chắn\s*100%|đảm\s*bảo\s*100%/gi,
    category: "Cam kết tuyệt đối",
    platforms: ["TikTok", "Facebook"],
    severity: "high",
    reasonVi: "Từ ngữ khẳng định tuyệt đối 100% rất dễ bị khóa bài hoặc bóp đề xuất quảng cáo.",
    safeReplacement: "được nhiều khách hàng kiểm chứng thực tế",
  },
  {
    id: "medical-cure",
    regex: /chữa\s*khỏi|trị\s*dứt\s*điểm|đặc\s*trị|trị\s*tận\s*gốc/gi,
    category: "Y tế / Trị liệu",
    platforms: ["TikTok", "Facebook"],
    severity: "high",
    reasonVi: "Thuật ngữ điều trị y khoa bị kiểm duyệt gắt trên cả TikTok và Facebook Ads.",
    safeReplacement: "hỗ trợ cải thiện rõ rệt",
  },
  {
    id: "off-platform-zalo",
    regex: /nhắn\s*zalo|kết\s*bạn\s*zalo|liên\s*hệ\s*zalo|qua\s*zalo|zalo\s*nhé/gi,
    category: "Điều hướng rời nền tảng",
    platforms: ["TikTok"],
    severity: "high",
    reasonVi: "TikTok giảm phân phối mạnh với video kêu gọi rời ứng dụng sang Zalo trực tiếp.",
    safeReplacement: "bấm liên kết ở trang cá nhân",
  },
  {
    id: "off-platform-shopee",
    regex: /mua\s*trên\s*shopee|link\s*shopee|lên\s*lazada|sang\s*facebook|inbox\s*fb/gi,
    category: "Nhắc tên sàn đối thủ",
    platforms: ["TikTok", "Facebook"],
    severity: "high",
    reasonVi: "Nhắc trực tiếp nền tảng đối thủ khiến thuật toán hạn chế tiếp cận tự nhiên.",
    safeReplacement: "bấm giỏ hàng hoặc liên kết tại Bio",
  },
  {
    id: "raw-phone-number",
    regex: /\b0[35789]\d{8}\b/g,
    category: "Số điện thoại công khai",
    platforms: ["TikTok"],
    severity: "medium",
    reasonVi: "Hiển thị số điện thoại trực tiếp trong phụ đề TikTok dễ bị đánh dấu kéo traffic ngoài.",
    safeReplacement: "[xem thông tin tại Bio]",
  },
  {
    id: "superlative-claim",
    regex: /rẻ\s*nhất\s*vũ\s*trụ|tốt\s*nhất\s*thị\s*trường|số\s*1\s*việt\s*nam|duy\s*nhất\s*trên\s*đời/gi,
    category: "So sánh nhất không kiểm chứng",
    platforms: ["TikTok", "Facebook"],
    severity: "medium",
    reasonVi: "Từ so sánh tuyệt đối dễ bị từ chối khi chạy quảng cáo hoặc gắn giỏ hàng.",
    safeReplacement: "được cộng đồng đánh giá cao hàng đầu",
  },
  {
    id: "counterfeit-terms",
    regex: /hàng\s*rep\s*1:1|super\s*fake|hàng\s*fake|siêu\s*cấp\s*auth|auth\s*tuồn/gi,
    category: "Bản quyền / Nhãn hiệu",
    platforms: ["TikTok", "Facebook"],
    severity: "high",
    reasonVi: "Vi phạm chính sách sở hữu trí tuệ — nguy cơ khóa kênh hoặc tắt giỏ hàng ngay lập tức.",
    safeReplacement: "hàng thiết kế chính hãng",
  },
  {
    id: "get-rich-quick",
    regex: /làm\s*giàu\s*nhanh|kiếm\s*tiền\s*dễ\s*dàng|ngồi\s*không\s*có\s*tiền|lãi\s*suất\s*khủng/gi,
    category: "Tài chính nhạy cảm",
    platforms: ["TikTok", "Facebook"],
    severity: "high",
    reasonVi: "Nội dung hứa hẹn thu nhập phi thực tế bị gắn cờ spam tài chính.",
    safeReplacement: "tối ưu doanh thu bền vững",
  },
  {
    id: "engagement-bait",
    regex: /bấm\s*like\s*share\s*ngay|comment\s*chấm\s*nhận\s*quà|share\s*để\s*nhận\s*tiền/gi,
    category: "Câu kéo tương tác (Bait)",
    platforms: ["Facebook"],
    severity: "medium",
    reasonVi: "Facebook hạn chế hiển thị các bài viết kêu gọi like/share/comment máy móc.",
    safeReplacement: "để lại câu hỏi bên dưới để mình hỗ trợ chi tiết",
  },
  {
    id: "free-100",
    regex: /miễn\s*phí\s*100%|free\s*100%|cho\s*không\s*biếu\s*không/gi,
    category: "Khuyến mãi dễ gây hiểu nhầm",
    platforms: ["TikTok", "Facebook"],
    severity: "medium",
    reasonVi: "Cụm 'miễn phí 100%' dễ bị hệ thống lọc spam tự động giảm reach.",
    safeReplacement: "ưu đãi trải nghiệm đặc biệt",
  },
];

export function scanSocialPolicyCompliance(text: string): PolicyScanReport {
  const input = text || "";
  if (!input.trim()) {
    return { score: 100, grade: "safe", matches: [], autoFixedText: "" };
  }

  const matches: PolicyViolationMatch[] = [];
  let fixed = input;
  let penalty = 0;

  for (const rule of SOCIAL_POLICY_RULES) {
    const found = input.match(rule.regex);
    if (found && found.length > 0) {
      const uniqueHits = Array.from(new Set(found.map((m) => m.trim())));
      uniqueHits.forEach((hit, idx) => {
        matches.push({
          id: `${rule.id}-${idx}`,
          matchedText: hit,
          category: rule.category,
          platforms: rule.platforms,
          severity: rule.severity,
          reasonVi: rule.reasonVi,
          safeReplacement: rule.safeReplacement,
        });
        penalty += rule.severity === "high" ? 18 : 10;
      });
      fixed = fixed.replace(rule.regex, rule.safeReplacement);
    }
  }

  const score = Math.max(15, 100 - penalty);
  const grade: PolicyScanReport["grade"] =
    score >= 85 ? "safe" : score >= 60 ? "caution" : "risk";

  return { score, grade, matches, autoFixedText: fixed };
}

// ============================================================================
// 3. UTM CAMPAIGN LINK TRACKER
// ============================================================================

export type UtmPlatform = "tiktok" | "facebook" | "youtube" | "zalo" | "instagram";

export interface UtmCampaignLink {
  id: string;
  title: string;
  baseUrl: string;
  platform: UtmPlatform;
  medium: string;
  campaign: string;
  contentTag: string;
  fullUrl: string;
  clicks: number;
  leads: number;
  orders: number;
  revenueVnd: number;
  createdAt: string;
}

export function sanitizeExternalUrl(raw: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "https://socialflow-v1-1.vercel.app/";
  if (/^(https?:\/\/|tel:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed.replace(/^\/+/, "")}`;
}

export function buildUtmUrl(
  baseUrl: string,
  platform: UtmPlatform,
  medium: string,
  campaign: string,
  contentTag: string,
): string {
  const safeBase = sanitizeExternalUrl(baseUrl);
  try {
    const u = new URL(safeBase);
    u.searchParams.set("utm_source", platform);
    if (medium.trim()) u.searchParams.set("utm_medium", slugifyUtm(medium));
    if (campaign.trim()) u.searchParams.set("utm_campaign", slugifyUtm(campaign));
    if (contentTag.trim()) u.searchParams.set("utm_content", slugifyUtm(contentTag));
    return u.toString();
  } catch {
    return safeBase;
  }
}

function slugifyUtm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

const SEED_UTM_LINKS: UtmCampaignLink[] = [
  {
    id: "utm-seed-1",
    title: "Video TikTok 9:16 — Review Cà Phê Rang Mộc",
    baseUrl: "https://socialflow-v1-1.vercel.app/?bio=1",
    platform: "tiktok",
    medium: "short_video",
    campaign: "ra_mat_rang_moc_t12",
    contentTag: "hook_3s_gia_149k",
    fullUrl:
      "https://socialflow-v1-1.vercel.app/?bio=1&utm_source=tiktok&utm_medium=short_video&utm_campaign=ra_mat_rang_moc_t12&utm_content=hook_3s_gia_149k",
    clicks: 428,
    leads: 64,
    orders: 29,
    revenueVnd: 11_450_000,
    createdAt: "2026-12-07",
  },
  {
    id: "utm-seed-2",
    title: "Facebook Reels — Kéo View Chéo 3 Fanpage",
    baseUrl: "https://socialflow-v1-1.vercel.app/?bio=1",
    platform: "facebook",
    medium: "reels",
    campaign: "flash_sale_cuoi_tuan",
    contentTag: "voucher_freeship",
    fullUrl:
      "https://socialflow-v1-1.vercel.app/?bio=1&utm_source=facebook&utm_medium=reels&utm_campaign=flash_sale_cuoi_tuan&utm_content=voucher_freeship",
    clicks: 312,
    leads: 49,
    orders: 21,
    revenueVnd: 8_920_000,
    createdAt: "2026-12-08",
  },
  {
    id: "utm-seed-3",
    title: "Zalo OA — Chăm Sóc Khách Sỉ Horeca",
    baseUrl: "https://socialflow-v1-1.vercel.app/?bio=1",
    platform: "zalo",
    medium: "broadcast",
    campaign: "si_horeca_q4",
    contentTag: "bang_gia_si",
    fullUrl:
      "https://socialflow-v1-1.vercel.app/?bio=1&utm_source=zalo&utm_medium=broadcast&utm_campaign=si_horeca_q4&utm_content=bang_gia_si",
    clicks: 145,
    leads: 38,
    orders: 14,
    revenueVnd: 18_600_000,
    createdAt: "2026-12-09",
  },
];

export function loadUtmLinks(): UtmCampaignLink[] {
  if (typeof window === "undefined") return SEED_UTM_LINKS;
  try {
    const raw = window.localStorage.getItem(UTM_LINKS_KEY);
    if (!raw) return SEED_UTM_LINKS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as UtmCampaignLink[]) : SEED_UTM_LINKS;
  } catch {
    return SEED_UTM_LINKS;
  }
}

export function saveUtmLinks(links: UtmCampaignLink[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(UTM_LINKS_KEY, JSON.stringify(links.slice(0, 60)));
    window.dispatchEvent(new CustomEvent(UTM_LINKS_UPDATED_EVENT));
  } catch {
    // ignore quota errors
  }
}

// ============================================================================
// 4. LINK BIO MINI-SHOP CONFIG
// ============================================================================

export interface BioMiniShopConfig {
  shopName: string;
  tagline: string;
  avatarUrl: string;
  themeStyle: "midnight" | "espresso" | "clean-blue" | "emerald";
  zaloUrl: string;
  messengerUrl: string;
  hotline: string;
  highlightVoucherCode: string;
  highlightVoucherNote: string;
  featuredSkus: string[]; // empty = show first 6 products from catalog
  showVietQrCheckout: boolean;
}

export const DEFAULT_BIO_MINI_SHOP: BioMiniShopConfig = {
  shopName: "SocialFlow Official Store",
  tagline: "Đặt hàng nhanh 1 chạm · Giao toàn quốc · Ưu đãi độc quyền từ Link Bio",
  avatarUrl: STUDIO_ASSETS.logo,
  themeStyle: "clean-blue",
  zaloUrl: "https://zalo.me/0909123456",
  messengerUrl: "https://m.me/socialflow.vn",
  hotline: "0909 123 456",
  highlightVoucherCode: "FREESHIP50",
  highlightVoucherNote: "Giảm ngay 50.000đ cho đơn từ 299.000đ hôm nay",
  featuredSkus: [],
  showVietQrCheckout: true,
};

export function loadBioMiniShopConfig(): BioMiniShopConfig {
  if (typeof window === "undefined") return DEFAULT_BIO_MINI_SHOP;
  try {
    const raw = window.localStorage.getItem(BIO_SHOP_KEY);
    if (!raw) return DEFAULT_BIO_MINI_SHOP;
    const parsed = JSON.parse(raw) as Partial<BioMiniShopConfig>;
    return { ...DEFAULT_BIO_MINI_SHOP, ...parsed };
  } catch {
    return DEFAULT_BIO_MINI_SHOP;
  }
}

export function saveBioMiniShopConfig(cfg: BioMiniShopConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BIO_SHOP_KEY, JSON.stringify(cfg));
    window.dispatchEvent(new CustomEvent(BIO_SHOP_UPDATED_EVENT));
  } catch {
    // ignore
  }
}
