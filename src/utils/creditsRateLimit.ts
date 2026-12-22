// Credits & Daily Rate Limiting Engine (Reset 00:00 GMT+7)
// Transparent usage quota per SaaS tier (Trial / Starter / Pro / Agency) + Trial Watermark flag
// Additive localStorage key registered in productionDataGuard.ts for zero-data-loss Cloud Vault sync.

export type CreditPlanTier = "trial" | "starter" | "pro" | "agency";

export type CreditActionType =
  | "script"
  | "voice"
  | "image_ai"
  | "video_standard"
  | "video_image_ai";

export interface PlanQuotaSpec {
  tier: CreditPlanTier;
  nameVi: string;
  nameEn: string;
  priceYearlyVnd: number;
  initialCredits: number;
  dailyVideoTotalLimit: number;
  dailyVideoAiImageLimit: number;
  dailyVoiceLimit: number;
  dailyScriptLimit: number;
  watermark: boolean;
  commercialRights: boolean;
  resetsDailyGmt7: boolean;
  noteVi: string;
}

export interface CreditUsageDayBucket {
  dateKeyGmt7: string; // YYYY-MM-DD in GMT+7
  videoTotal: number;
  videoAiImage: number;
  voiceCount: number;
  scriptCount: number;
  imageAiCount: number;
}

export interface CreditLedgerEntry {
  id: string;
  atIso: string;
  action: CreditActionType | "admin_topup" | "plan_upgrade";
  deltaCredits: number;
  note: string;
}

export interface AccountCreditWallet {
  accountKey: string; // normalized email or "workspace_default"
  displayName: string;
  tier: CreditPlanTier;
  creditsBalance: number;
  lifetimeTrialVideosUsed: number;
  todayBucket: CreditUsageDayBucket;
  history: CreditLedgerEntry[];
  updatedAt: string;
}

export const CREDITS_LEDGER_STORAGE_KEY = "socialflow_credits_ledger_v1";
export const CREDITS_UPDATED_EVENT = "socialflow_credits_updated";

export const CREDIT_COSTS: Record<
  CreditActionType,
  { credits: number; labelVi: string; labelEn: string }
> = {
  script: { credits: 1, labelVi: "Kịch bản / Trộn biến thể AI", labelEn: "AI Script / Remix" },
  voice: { credits: 1, labelVi: "Giọng đọc Voice AI (Audio)", labelEn: "Voice AI Audio" },
  image_ai: { credits: 2, labelVi: "Ảnh AI / Card đồ họa", labelEn: "AI Image / Graphic" },
  video_standard: {
    credits: 5,
    labelVi: "Video AI (Ảnh / Upload / Cắt / Việt hoá / Trộn)",
    labelEn: "Standard AI Video Export",
  },
  video_image_ai: {
    credits: 10,
    labelVi: "Clip AI từ ảnh chuyển động",
    labelEn: "AI Image-to-Motion Clip",
  },
};

export const PLAN_QUOTA_SPECS: Record<CreditPlanTier, PlanQuotaSpec> = {
  trial: {
    tier: "trial",
    nameVi: "Dùng thử (Miễn phí)",
    nameEn: "Free Trial",
    priceYearlyVnd: 0,
    initialCredits: 40,
    dailyVideoTotalLimit: 2,
    dailyVideoAiImageLimit: 1,
    dailyVoiceLimit: 3,
    dailyScriptLimit: 10,
    watermark: true,
    commercialRights: false,
    resetsDailyGmt7: false,
    noteVi: "Tối đa 2 video trọn gói dùng thử (có Watermark SocialFlow) & 3 Voice AI/ngày.",
  },
  starter: {
    tier: "starter",
    nameVi: "Starter (Trải nghiệm)",
    nameEn: "Starter",
    priceYearlyVnd: 999_000,
    initialCredits: 30_000,
    dailyVideoTotalLimit: 60,
    dailyVideoAiImageLimit: 10,
    dailyVoiceLimit: 60,
    dailyScriptLimit: 200,
    watermark: false,
    commercialRights: false,
    resetsDailyGmt7: true,
    noteVi: "30.000 credits/năm · 60 video/ngày (10 clip ảnh AI + 50 video thường) · Không Watermark · Reset 0h GMT+7.",
  },
  pro: {
    tier: "pro",
    nameVi: "Pro Growth",
    nameEn: "Pro Growth",
    priceYearlyVnd: 2_990_000,
    initialCredits: 100_000,
    dailyVideoTotalLimit: 90,
    dailyVideoAiImageLimit: 20,
    dailyVoiceLimit: 80,
    dailyScriptLimit: 400,
    watermark: false,
    commercialRights: true,
    resetsDailyGmt7: true,
    noteVi: "100.000 credits/năm · 90 video/ngày · Không Watermark · Quyền thương mại & White-Label.",
  },
  agency: {
    tier: "agency",
    nameVi: "Agency (Nâng cao)",
    nameEn: "Agency White-Label",
    priceYearlyVnd: 4_999_000,
    initialCredits: 200_000,
    dailyVideoTotalLimit: 120,
    dailyVideoAiImageLimit: 30,
    dailyVoiceLimit: 100,
    dailyScriptLimit: 999,
    watermark: false,
    commercialRights: true,
    resetsDailyGmt7: true,
    noteVi: "200.000 credits/năm · 120 video/ngày · 100 Voice AI/ngày · Quyền thương mại bán video & White-Label.",
  },
};

/** Returns current date key YYYY-MM-DD in Vietnam time (UTC+7 / GMT+7). */
export function getGmt7DateKey(now = new Date()): string {
  const gmt7Ms = now.getTime() + 7 * 60 * 60 * 1000;
  const d = new Date(gmt7Ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Returns HH:MM:SS countdown until next 00:00 GMT+7 reset. */
export function getCountdownToGmt7Midnight(now = new Date()): string {
  const gmt7Ms = now.getTime() + 7 * 60 * 60 * 1000;
  const msInDay = 24 * 60 * 60 * 1000;
  const elapsedToday = ((gmt7Ms % msInDay) + msInDay) % msInDay;
  const remaining = Math.max(0, msInDay - elapsedToday);
  const totalSec = Math.floor(remaining / 1000);
  const hh = String(Math.floor(totalSec / 3600)).padStart(2, "0");
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const ss = String(totalSec % 60).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export function mapSaaSPlanIdToCreditTier(planId?: string | null, status?: string | null): CreditPlanTier {
  const normPlan = (planId || "").toLowerCase();
  const normStatus = (status || "").toLowerCase();
  if (normStatus === "trial" || normStatus === "pending") return "trial";
  if (normPlan.includes("agency")) return "agency";
  if (normPlan.includes("pro")) return "pro";
  if (normPlan.includes("starter") || normPlan.includes("basic")) return "starter";
  // Owner / active demo defaults to Pro so admin/owner can test everything smoothly without lockouts
  return "pro";
}

function normalizeAccountKey(key?: string | null): string {
  const clean = (key || "").trim().toLowerCase();
  return clean || "workspace_default";
}

function createFreshBucket(dateKey = getGmt7DateKey()): CreditUsageDayBucket {
  return {
    dateKeyGmt7: dateKey,
    videoTotal: 0,
    videoAiImage: 0,
    voiceCount: 0,
    scriptCount: 0,
    imageAiCount: 0,
  };
}

export function loadAllCreditWallets(): Record<string, AccountCreditWallet> {
  try {
    const raw = window.localStorage.getItem(CREDITS_LEDGER_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, AccountCreditWallet>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveAllCreditWallets(map: Record<string, AccountCreditWallet>): void {
  try {
    window.localStorage.setItem(CREDITS_LEDGER_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CREDITS_UPDATED_EVENT));
  }
}

export function getOrCreateCreditWallet(
  accountKey?: string | null,
  defaultTier: CreditPlanTier = "pro",
  displayName = "Không gian làm việc",
): AccountCreditWallet {
  const key = normalizeAccountKey(accountKey);
  const all = loadAllCreditWallets();
  const todayKey = getGmt7DateKey();
  const existing = all[key];

  if (!existing) {
    const spec = PLAN_QUOTA_SPECS[defaultTier];
    const wallet: AccountCreditWallet = {
      accountKey: key,
      displayName,
      tier: defaultTier,
      creditsBalance: spec.initialCredits,
      lifetimeTrialVideosUsed: 0,
      todayBucket: createFreshBucket(todayKey),
      history: [
        {
          id: `init-${Date.now()}`,
          atIso: new Date().toISOString(),
          action: "plan_upgrade",
          deltaCredits: spec.initialCredits,
          note: `Khởi tạo ví gói ${spec.nameVi}`,
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    all[key] = wallet;
    saveAllCreditWallets(all);
    return wallet;
  }

  // Daily 00:00 GMT+7 automatic reset for paid tiers & voice/script buckets
  if (existing.todayBucket?.dateKeyGmt7 !== todayKey) {
    existing.todayBucket = createFreshBucket(todayKey);
    existing.updatedAt = new Date().toISOString();
    all[key] = existing;
    saveAllCreditWallets(all);
  }
  return existing;
}

export interface CreditCheckResult {
  ok: boolean;
  wallet: AccountCreditWallet;
  spec: PlanQuotaSpec;
  applyWatermark: boolean;
  costCredits: number;
  reasonVi?: string;
  needUpgrade?: boolean;
  waitUntilMidnight?: boolean;
}

export function consumeCreditAction(
  accountKey: string | null | undefined,
  action: CreditActionType,
  note?: string,
  defaultTier: CreditPlanTier = "pro",
): CreditCheckResult {
  const key = normalizeAccountKey(accountKey);
  const wallet = getOrCreateCreditWallet(key, defaultTier);
  const spec = PLAN_QUOTA_SPECS[wallet.tier];
  const cost = CREDIT_COSTS[action].credits;

  // 1. Check balance
  if (wallet.creditsBalance < cost) {
    return {
      ok: false,
      wallet,
      spec,
      applyWatermark: spec.watermark,
      costCredits: cost,
      needUpgrade: true,
      reasonVi: `Bạn cần ${cost} credits để thực hiện tác vụ này (hiện còn ${wallet.creditsBalance.toLocaleString("vi-VN")} credits). Vui lòng nạp thêm Credit hoặc nâng cấp gói.`,
    };
  }

  // 2. Check rate limits
  if (action === "video_standard" || action === "video_image_ai") {
    if (wallet.tier === "trial" && wallet.lifetimeTrialVideosUsed >= spec.dailyVideoTotalLimit) {
      return {
        ok: false,
        wallet,
        spec,
        applyWatermark: true,
        costCredits: cost,
        needUpgrade: true,
        reasonVi: `Gói Dùng thử đã chạm giới hạn tối đa ${spec.dailyVideoTotalLimit} video. Nâng cấp Starter / Pro / Agency để xuất tới 60–120 video/ngày và gỡ Watermark!`,
      };
    }
    if (wallet.todayBucket.videoTotal >= spec.dailyVideoTotalLimit) {
      return {
        ok: false,
        wallet,
        spec,
        applyWatermark: spec.watermark,
        costCredits: cost,
        waitUntilMidnight: true,
        reasonVi: `Bạn đã tạo đủ ${spec.dailyVideoTotalLimit} video/ngày của gói ${spec.nameVi}. Hệ thống tự reset lúc 00:00 (GMT+7) — còn ${getCountdownToGmt7Midnight()}.`,
      };
    }
    if (
      action === "video_image_ai" &&
      wallet.todayBucket.videoAiImage >= spec.dailyVideoAiImageLimit
    ) {
      return {
        ok: false,
        wallet,
        spec,
        applyWatermark: spec.watermark,
        costCredits: cost,
        waitUntilMidnight: true,
        reasonVi: `Bạn đã dùng hết ${spec.dailyVideoAiImageLimit} lượt Clip AI từ ảnh hôm nay. Vui lòng đợi reset lúc 00:00 (GMT+7) hoặc nâng gói cao hơn.`,
      };
    }
  } else if (action === "voice" && wallet.todayBucket.voiceCount >= spec.dailyVoiceLimit) {
    return {
      ok: false,
      wallet,
      spec,
      applyWatermark: spec.watermark,
      costCredits: cost,
      waitUntilMidnight: wallet.tier !== "trial",
      needUpgrade: wallet.tier === "trial",
      reasonVi: `Đã đạt giới hạn ${spec.dailyVoiceLimit} audio Voice AI/ngày của gói ${spec.nameVi}. Reset vào 00:00 (GMT+7).`,
    };
  } else if (action === "script" && wallet.todayBucket.scriptCount >= spec.dailyScriptLimit) {
    return {
      ok: false,
      wallet,
      spec,
      applyWatermark: spec.watermark,
      costCredits: cost,
      waitUntilMidnight: true,
      reasonVi: `Đã đạt giới hạn ${spec.dailyScriptLimit} kịch bản/ngày của gói ${spec.nameVi}. Reset vào 00:00 (GMT+7).`,
    };
  }

  // 3. Deduct credits & increment counters
  wallet.creditsBalance = Math.max(0, wallet.creditsBalance - cost);
  if (action === "video_standard") {
    wallet.todayBucket.videoTotal += 1;
    if (wallet.tier === "trial") wallet.lifetimeTrialVideosUsed += 1;
  } else if (action === "video_image_ai") {
    wallet.todayBucket.videoTotal += 1;
    wallet.todayBucket.videoAiImage += 1;
    if (wallet.tier === "trial") wallet.lifetimeTrialVideosUsed += 1;
  } else if (action === "voice") {
    wallet.todayBucket.voiceCount += 1;
  } else if (action === "script") {
    wallet.todayBucket.scriptCount += 1;
  } else if (action === "image_ai") {
    wallet.todayBucket.imageAiCount += 1;
  }

  wallet.history = [
    {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      atIso: new Date().toISOString(),
      action,
      deltaCredits: -cost,
      note: note || CREDIT_COSTS[action].labelVi,
    },
    ...wallet.history.slice(0, 49),
  ];
  wallet.updatedAt = new Date().toISOString();

  const all = loadAllCreditWallets();
  all[key] = wallet;
  saveAllCreditWallets(all);

  return {
    ok: true,
    wallet,
    spec,
    applyWatermark: spec.watermark,
    costCredits: cost,
  };
}

export function adminAdjustUserCredits(params: {
  accountKey: string;
  displayName?: string;
  deltaCredits: number;
  note: string;
  newTier?: CreditPlanTier;
  resetDailyQuota?: boolean;
}): AccountCreditWallet {
  const key = normalizeAccountKey(params.accountKey);
  const wallet = getOrCreateCreditWallet(key, params.newTier || "starter", params.displayName || key);
  if (params.displayName) wallet.displayName = params.displayName;
  if (params.newTier) wallet.tier = params.newTier;
  if (params.resetDailyQuota) {
    wallet.todayBucket = createFreshBucket(getGmt7DateKey());
    wallet.lifetimeTrialVideosUsed = 0;
  }
  wallet.creditsBalance = Math.max(0, wallet.creditsBalance + params.deltaCredits);
  wallet.history = [
    {
      id: `adm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      atIso: new Date().toISOString(),
      action: params.newTier ? "plan_upgrade" : "admin_topup",
      deltaCredits: params.deltaCredits,
      note: params.note || "Admin điều chỉnh Credit",
    },
    ...wallet.history.slice(0, 49),
  ];
  wallet.updatedAt = new Date().toISOString();

  const all = loadAllCreditWallets();
  all[key] = wallet;
  saveAllCreditWallets(all);
  return wallet;
}
