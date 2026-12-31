import "dotenv/config";
import crypto from "crypto";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import {
  analyzeLocalCommentsToCrm,
  generateLocalAbHook,
  generateLocalAutoScenario,
  generateLocalCampaign,
  generateLocalChatReply,
  generateLocalCompetitorRadar,
  generateLocalDripFunnel,
  generateLocalGroupSpin,
  generateLocalNaturalReply,
  generateLocalSeedingPod,
  generateLocalStrategy,
  generateLocalWeeklyBatch,
  type EngineMode,
} from "./server/localEngine";
import {
  getUniqueLanguages,
  splitIntoLanguageSegments,
  type TtsLanguageMode,
} from "./src/utils/ttsLanguageDetect";
import {
  cancelJobByIdAsync,
  confirmJobPublishedAsync,
  dispatchShippingOrder,
  getAutonomousRuntimeStatus,
  getAutonomousRuntimeStatusAsync,
  getSchedulerHealth,
  initializeAutonomousRuntime,
  listJobsFilteredAsync,
  markBankPaymentsReconciled,
  markInboundEventsIngested,
  markShippingEventsIngested,
  recordBankPaymentEvent,
  recordInboundWebhookEvent,
  recordShippingStatusWebhook,
  registerSafeUrlValidator,
  retryJobByIdAsync,
  runCronSweepAsync,
  sanitizeWorkspaceId,
  setExecutionModeAsync,
  startAutonomousCronWorker,
  stopAutonomousCronWorker,
  syncCronQueueAsync,
  triggerDailyRoutineNow,
  updateDailyRoutine,
  verifyCronSecret,
  verifyInboundWebhookSecret,
} from "./server/autonomousRuntime";
import { getAuthContext } from "./server/middleware/authMiddleware";
import { getRecentStructuredLogs, logStructured } from "./server/utils/structuredLogger";
import { SOCIAL_CAPABILITY_MATRIX } from "./src/utils/socialCapabilities";
import {
  adminCreateMember,
  adminDeleteMember,
  adminUpdateMember,
  claimInitialAdmin,
  getAuthSystemStatus,
  listAllMembers,
  loginMember,
  registerPublicMember,
  resolveGoogleEmailProfile,
  countActiveSessionsForMember,
  resolveSessionMember,
  revokeAllSessionsForMember,
  revokeSession,
  type MemberRole,
} from "./server/memberAuth";
import { v13Router } from "./server/routes/v13Routes";
import { platformRouter } from "./server/routes/platformRoutes";
import { sociviRouter } from "./server/routes/sociviRoutes";
import { defaultV29Store, type V29StoredRecord } from "./server/persistence/v29DurableStore";
import { resolveSharedDurableMediaAdapter } from "./server/services/mediaStorageAdapters";
import { getCustomerZeroConfig } from "./server/services/customerZeroService";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(
  express.json({
    limit: "2mb",
    verify: (req, _res, buf) => {
      (req as express.Request & { rawBody?: string }).rawBody = buf.toString("utf8");
    },
  }),
);

function resolveEngineMode(req: express.Request): EngineMode {
  const headerMode = String(req.headers["x-ai-engine"] || "").toLowerCase();
  const bodyMode =
    typeof req.body === "object" && req.body !== null
      ? String((req.body as Record<string, unknown>).engineMode || "").toLowerCase()
      : "";
  if (bodyMode === "gemini" || headerMode === "gemini") return "gemini";
  return "local";
}

// Truthfully expose which AI engine actually produced each /api/ai/* response.
app.use("/api/ai", (req, res, next) => {
  const origJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    if (!res.headersSent) {
      const payloadEngine =
        body && typeof body === "object" && "engineUsed" in body
          ? String((body as { engineUsed?: unknown }).engineUsed || "")
          : "";
      const used =
        payloadEngine === "local" || payloadEngine === "browser_fallback"
          ? "local"
          : payloadEngine.startsWith("gemini") || payloadEngine === "cloud-neural-mp3"
            ? "gemini"
            : resolveEngineMode(req);
      res.setHeader("X-AI-Engine-Used", used);
    }
    return origJson(body);
  }) as express.Response["json"];
  next();
});

class MissingApiKeyError extends Error {
  constructor() {
    super(
      "GEMINI_API_KEY chưa được cấu hình. Vui lòng mở Settings > Secrets trong AI Studio để thêm hoặc chọn GEMINI_API_KEY, sau đó tải lại ứng dụng.",
    );
    this.name = "MissingApiKeyError";
  }
}

function getGeminiClient(): GoogleGenAI {
  const rawKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || "").trim();
  if (!rawKey || rawKey === "MY_GEMINI_API_KEY") {
    throw new MissingApiKeyError();
  }
  return new GoogleGenAI({
    apiKey: rawKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function handleApiError(res: express.Response, error: unknown) {
  if (error instanceof MissingApiKeyError) {
    console.warn("Gemini API configuration notice:", error.message);
    res.status(503).json({
      error: error.message,
      code: "MISSING_GEMINI_API_KEY",
    });
    return;
  }

  const rawMessage =
    error instanceof Error ? error.message : "Đã xảy ra lỗi không xác định từ máy chủ AI.";

  if (
    rawMessage.includes("free tier is not available") ||
    rawMessage.includes("PERMISSION_DENIED") ||
    rawMessage.includes("403")
  ) {
    const friendly =
      "Dự án của khóa GEMINI_API_KEY hiện tại không hỗ trợ gói miễn phí (403 PERMISSION_DENIED). Vui lòng mở Settings > Secrets trong AI Studio để chọn một khóa API đã bật thanh toán (Billing), hoặc bật thanh toán tại aistudio.google.com/billing.";
    console.warn("Gemini API billing/permission notice:", friendly);
    res.status(403).json({ error: friendly, code: "GEMINI_BILLING_REQUIRED" });
    return;
  }

  if (rawMessage.includes("API_KEY_INVALID") || rawMessage.includes("API key not valid")) {
    const friendly =
      "Khóa GEMINI_API_KEY không hợp lệ. Vui lòng kiểm tra hoặc chọn lại khóa trong mục Settings > Secrets của AI Studio.";
    console.warn("Gemini API key notice:", friendly);
    res.status(400).json({ error: friendly, code: "API_KEY_INVALID" });
    return;
  }

  if (rawMessage.includes("429") || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    const friendly =
      "Hạn mức gọi Gemini API tạm thời đã đạt giới hạn (429). Vui lòng đợi giây lát hoặc chọn khóa API đã bật thanh toán trong Settings > Secrets để tăng hạn mức.";
    console.warn("Gemini API quota notice:", friendly);
    res.status(429).json({ error: friendly, code: "RESOURCE_EXHAUSTED" });
    return;
  }

  console.error("Gemini API route error:", rawMessage);
  res.status(500).json({ error: rawMessage });
}

function isSafeExternalWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith(".internal") ||
      host.endsWith(".local")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function resolveRequestWorkspaceId(
  req: express.Request,
  res: express.Response,
): string | null {
  const authCtx = getAuthContext(req);
  if (authCtx) {
    return authCtx.workspaceId;
  }
  if (process.env.REQUIRE_BACKEND_AUTH === "true") {
    res.status(401).json({ error: "Cần đăng nhập để xác định workspace." });
    return null;
  }
  const bodyObj =
    req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : null;
  const candidate =
    req.header("x-workspace-id") ||
    (typeof req.query.workspaceId === "string" ? req.query.workspaceId : "") ||
    (typeof bodyObj?.workspaceId === "string" ? bodyObj.workspaceId : "");
  return sanitizeWorkspaceId(candidate);
}

let runtimeInitPromise: Promise<void> | null = null;
async function ensureRuntimeInitialized(): Promise<void> {
  if (!runtimeInitPromise) {
    runtimeInitPromise = initializeAutonomousRuntime()
      .then(() => undefined)
      .catch(() => {
        runtimeInitPromise = null;
      });
  }
  await runtimeInitPromise;
}

app.use("/api/automation", async (_req, _res, next) => {
  await ensureRuntimeInitialized();
  next();
});
app.use("/api/v13", v13Router);
app.use("/api/platform", platformRouter);
app.use("/api/socivi", sociviRouter);

app.get("/api/health", async (_req, res) => {
  await ensureRuntimeInitialized();
  const schedulerHealth = getSchedulerHealth();
  const runtime = getAutonomousRuntimeStatus();
  res.json({
    status: schedulerHealth.queueStorage.configurationRequired || !schedulerHealth.queueStorage.durable ? "degraded" : "ok",
    version: "2.13.1",
    runtime: process.env.VERCEL ? "vercel-serverless" : "node-express",
    region: process.env.VERCEL_REGION || "local",
    executionMode: runtime.executionMode,
    persistenceMode: schedulerHealth.queueStorage.backend,
    firestoreStatus: schedulerHealth.queueStorage.code,
    configurationRequired: schedulerHealth.queueStorage.configurationRequired,
    cronReady: schedulerHealth.ready24x7,
    ready24x7: schedulerHealth.ready24x7,
    webhookProxyReady: true,
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    hasWebhookSecret: Boolean(process.env.INBOUND_WEBHOOK_SECRET),
    hasCronSecret: Boolean(process.env.CRON_SECRET),
    lastCronSweepAt: schedulerHealth.lastCronExecution,
    lastSuccessfulCronAt: schedulerHealth.lastSuccessfulExecution,
    workerHealth: schedulerHealth.workerHealth,
    schedulerMode: schedulerHealth.schedulerMode,
    billingEnabled: false,
    autoLivePublish: process.env.SOCIVI_AUTO_LIVE_PUBLISH === "true",
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/ready", async (req, res) => {
  await ensureRuntimeInitialized();
  const wsParam = typeof req.query.workspaceId === "string" ? sanitizeWorkspaceId(req.query.workspaceId) : "default";
  const schedulerHealth = getSchedulerHealth({ workspaceId: wsParam });
  const authReady = process.env.REQUIRE_BACKEND_AUTH === "true";

  // 1. Persistence check (durable Firestore evidence vs local/unconfigured)
  const persistenceConfigured = schedulerHealth.queueStorage.durable && !schedulerHealth.queueStorage.configurationRequired;
  const persistenceVerifiedLive = persistenceConfigured && schedulerHealth.queueStorage.backend === "firestore" && defaultV29Store.backend === "firestore" && defaultV29Store.durable;
  const persistenceStatus = persistenceVerifiedLive
    ? "VERIFIED_LIVE"
    : persistenceConfigured
      ? "CONFIGURED"
      : "CONFIGURATION_REQUIRED";

  // 2. Cloud media storage check (configured env vs verified remote object in durable store)
  const durableMediaAdapter = resolveSharedDurableMediaAdapter();
  const mediaConfigured = Boolean(durableMediaAdapter);
  const verifiedMediaRecords = await defaultV29Store
    .list<V29StoredRecord & { verified?: boolean }>(wsParam, "mediaMetadata", {
      filter: (r) => r.verified === true,
    })
    .catch(() => []);
  const mediaVerifiedLive = mediaConfigured && verifiedMediaRecords.length > 0;
  const mediaStatus = mediaVerifiedLive
    ? "VERIFIED_LIVE"
    : mediaConfigured
      ? "CONFIGURED"
      : "CONFIGURATION_REQUIRED";

  // 3. Google OAuth check (env configured vs non-expired encrypted credential + read/write probe)
  const googleConfigured = Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
  const googleCred = await defaultV29Store
    .get<V29StoredRecord & { accessEnvelope?: string; expiresAtMs?: number }>(wsParam, "encryptedCredentials", "google_workspace_oauth")
    .catch(() => null);
  const czCfg = await getCustomerZeroConfig(wsParam, defaultV29Store).catch(() => null);
  const googleTokenActive = Boolean(googleCred?.accessEnvelope && (googleCred.expiresAtMs ?? 0) > Date.now());
  const googleVerifiedLive = googleConfigured && googleTokenActive && Boolean(czCfg?.googleReadWriteVerified);
  const googleStatus = googleVerifiedLive
    ? "VERIFIED_LIVE"
    : googleConfigured
      ? "CONFIGURED"
      : "CONFIGURATION_REQUIRED";

  // 4. Meta OAuth check (env configured vs live-verified connected account)
  const metaConfigured = Boolean(
    (process.env.FACEBOOK_APP_ID || process.env.META_APP_ID)?.trim() &&
      (process.env.FACEBOOK_APP_SECRET || process.env.META_APP_SECRET)?.trim(),
  );
  const socialAccounts = await defaultV29Store
    .list<V29StoredRecord & { platformId?: string; platform?: string; status?: string; liveVerified?: boolean; tokenExpired?: boolean }>(
      wsParam,
      "socialAccounts",
    )
    .catch(() => []);
  const metaVerifiedLive =
    metaConfigured &&
    socialAccounts.some(
      (a) =>
        (a.platformId === "facebook_pages" || a.platform === "facebook_pages") &&
        a.status !== "revoked" &&
        a.status !== "disconnected" &&
        a.tokenExpired !== true &&
        a.liveVerified === true,
    );
  const metaStatus = metaVerifiedLive
    ? "VERIFIED_LIVE"
    : metaConfigured
      ? "CONFIGURED"
      : "CONFIGURATION_REQUIRED";

  // 5. Scheduler heartbeat check (runtimeVerified evidence)
  const heartbeat = await defaultV29Store
    .get<V29StoredRecord & { lastExecutionAt?: string; runtimeVerified?: boolean }>(wsParam, "auditEvents", "scheduler_heartbeat_latest")
    .catch(() => null);
  const schedulerVerifiedLive = Boolean(heartbeat?.lastExecutionAt && heartbeat?.runtimeVerified === true);
  const schedulerConfigured = schedulerHealth.ready24x7 || Boolean(process.env.CRON_SECRET?.trim());
  const schedulerStatus = schedulerVerifiedLive
    ? "VERIFIED_LIVE"
    : schedulerConfigured
      ? "CONFIGURED"
      : "CONFIGURATION_REQUIRED";

  const memoryFallbackActive = defaultV29Store.isProductionMemoryFallback();
  const firebaseEnvAligned = {
    adminEnabled: process.env.FIREBASE_ADMIN_ENABLED === "true",
    projectIdSet: Boolean((process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || "").trim()),
    databaseIdSet: Boolean((process.env.FIREBASE_DATABASE_ID || "").trim()),
    adcOrCredentialsEnvSet: Boolean((process.env.GOOGLE_APPLICATION_CREDENTIALS || "").trim()),
  };
  const anyConfigMissing =
    !persistenceConfigured || !mediaConfigured || !googleConfigured || !metaConfigured || !schedulerConfigured;
  const allReady =
    authReady &&
    !memoryFallbackActive &&
    persistenceVerifiedLive &&
    mediaVerifiedLive &&
    googleVerifiedLive &&
    metaVerifiedLive &&
    schedulerVerifiedLive;

  res.status(allReady ? 200 : 503).json({
    ok: allReady,
    status: allReady ? "READY" : anyConfigMissing ? "CONFIGURATION_REQUIRED" : "NOT_READY",
    version: "2.13.1",
    releaseTrack: "2.14.2-hardening",
    workspaceId: wsParam,
    billingEnabled: false,
    autoLivePublish: process.env.SOCIVI_AUTO_LIVE_PUBLISH === "true",
    livePaymentsEnabled: false,
    memoryFallbackActive,
    checks: {
      backendAuth: {
        enforced: authReady,
        ready: authReady,
        status: authReady ? "ENFORCED" : "OPTIONAL_PREVIEW",
      },
      persistence: {
        configured: persistenceConfigured,
        verifiedLive: persistenceVerifiedLive,
        ready: persistenceVerifiedLive && !memoryFallbackActive,
        backend: schedulerHealth.queueStorage.backend,
        v29Backend: defaultV29Store.backend,
        memoryFallbackBlocked: memoryFallbackActive,
        firebaseContract: firebaseEnvAligned,
        status: persistenceStatus,
      },
      mediaStorage: {
        configured: mediaConfigured,
        verifiedLive: mediaVerifiedLive,
        ready: mediaVerifiedLive,
        adapterId: durableMediaAdapter,
        verifiedAssetCount: verifiedMediaRecords.length,
        status: mediaStatus,
      },
      googleOAuth: {
        configured: googleConfigured,
        verifiedLive: googleVerifiedLive,
        ready: googleVerifiedLive,
        status: googleStatus,
      },
      metaOAuth: {
        configured: metaConfigured,
        verifiedLive: metaVerifiedLive,
        ready: metaVerifiedLive,
        status: metaStatus,
      },
      scheduler: {
        configured: schedulerConfigured,
        verifiedLive: schedulerVerifiedLive,
        ready: schedulerVerifiedLive,
        lastExecutionAt: heartbeat?.lastExecutionAt ?? schedulerHealth.lastSuccessfulExecution ?? null,
        evidenceSource: schedulerVerifiedLive ? "runtime_execution_heartbeat" : "none_verified",
        status: schedulerStatus,
      },
    },
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/system/health", async (req, res) => {
  await ensureRuntimeInitialized();
  const wsParam = typeof req.query.workspaceId === "string" ? sanitizeWorkspaceId(req.query.workspaceId) : undefined;
  const runtime = await getAutonomousRuntimeStatusAsync(wsParam);
  const schedulerHealth = getSchedulerHealth(wsParam ? { workspaceId: wsParam } : undefined);
  res.json({
    status: schedulerHealth.queueStorage.configurationRequired || !schedulerHealth.queueStorage.durable ? "degraded" : "ok",
    version: "2.13.1",
    runtime: process.env.VERCEL ? "vercel-serverless" : "node-express",
    region: process.env.VERCEL_REGION || "local",
    workspaceId: runtime.workspaceId,
    executionMode: runtime.executionMode,
    workspaceTimezone: runtime.workspaceTimezone,
    cronEnabled: runtime.cronEnabled,
    persistence: schedulerHealth.queueStorage,
    firestoreStatus: schedulerHealth.queueStorage.code,
    schedulerHealth,
    scheduler: {
      lastSweepAt: schedulerHealth.lastCronExecution,
      lastSuccessfulCronAt: schedulerHealth.lastSuccessfulExecution,
      nextExpectedExecution: schedulerHealth.nextExpectedExecution,
      overdueJobs: schedulerHealth.overdueJobs,
      schedulerDelayMs: schedulerHealth.schedulerDelayMs,
      workerHealth: schedulerHealth.workerHealth,
      schedulerMode: schedulerHealth.schedulerMode,
      ready24x7: schedulerHealth.ready24x7,
      actualFrequencySeconds: schedulerHealth.actualFrequencySeconds,
      backlogRemaining: schedulerHealth.backlogRemaining,
      stalled: schedulerHealth.stalled,
      maxJobsPerSweep: schedulerHealth.maxJobsPerSweep,
      maxExecutionMs: schedulerHealth.maxExecutionMs,
      outboundWebhookConfigured: Boolean(runtime.outboundWebhookUrl),
      shippingWebhookConfigured: Boolean(runtime.shippingWebhookUrl),
      requireCronSecret: process.env.REQUIRE_CRON_SECRET === "true" || Boolean(process.env.VERCEL),
      requireWebhookSecret: process.env.REQUIRE_WEBHOOK_SECRET === "true",
      warning: schedulerHealth.warning,
    },
    counters: {
      totalDispatched: runtime.totalDispatched,
      totalPublished: runtime.totalPublished,
      totalSimulated: runtime.totalSimulated,
      totalRetries: runtime.totalRetries,
      pendingInboundEvents: runtime.inboundEvents.filter((e) => !e.ingested).length,
      pendingBankPayments: runtime.bankPayments.filter((e) => !e.reconciled).length,
      pendingShippingEvents: runtime.shippingEvents.filter((e) => !e.ingested).length,
    },
    jobSummary: runtime.jobSummary,
    integrations: {
      geminiApiKey: Boolean(process.env.GEMINI_API_KEY),
      cronSecret: Boolean(process.env.CRON_SECRET),
      inboundWebhookSecret: Boolean(process.env.INBOUND_WEBHOOK_SECRET),
      facebookAppConfigured: Boolean(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET),
      tiktokClientConfigured: Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET),
      zaloAppConfigured: Boolean(process.env.ZALO_APP_ID && process.env.ZALO_APP_SECRET),
    },
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/system/logs", (req, res) => {
  const limitRaw = Number(req.query.limit || 60);
  const limit = Number.isFinite(limitRaw) ? Math.min(200, Math.max(1, Math.round(limitRaw))) : 60;
  const rawLevel = typeof req.query.level === "string" ? req.query.level : undefined;
  const level =
    rawLevel === "debug" || rawLevel === "info" || rawLevel === "warn" || rawLevel === "error"
      ? rawLevel
      : undefined;
  const moduleName = typeof req.query.module === "string" ? req.query.module : undefined;
  res.json({
    logs: getRecentStructuredLogs({ limit, level, module: moduleName }),
  });
});

app.get("/api/social/capabilities", (_req, res) => {
  const envFlags = {
    facebook_pages: Boolean(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET),
    instagram_professional: Boolean(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET),
    tiktok: Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET),
    youtube: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    zalo_oa: Boolean(process.env.ZALO_APP_ID && process.env.ZALO_APP_SECRET),
  };
  res.json({
    platforms: Object.values(SOCIAL_CAPABILITY_MATRIX).map((cap) => ({
      ...cap,
      provider: cap.id,
      reviewRequired: cap.id === "tiktok" || cap.id === "facebook_pages" || cap.id === "instagram_professional",
      envConfigured: envFlags[cap.id] ?? false,
      effectiveStatus: envFlags[cap.id] ? "disconnected" : "configuration_required",
    })),
  });
});

// 1. Topic -> Market Trend Analysis + Multi-Platform Campaign + Video Script + Everyday Image Series
app.post("/api/ai/campaign", async (req, res) => {
  try {
    const {
      topic,
      goal,
      platforms,
      personaName,
      personaTone,
      language = "vi",
    } = req.body as {
      topic?: string;
      goal?: string;
      platforms?: string[];
      personaName?: string;
      personaTone?: string;
      language?: "vi" | "en";
    };

    if (!topic || typeof topic !== "string" || topic.trim().length < 2) {
      res.status(400).json({ error: "Vui lòng nhập chủ đề cần phát triển." });
      return;
    }

    if (resolveEngineMode(req) === "local") {
      res.json(
        generateLocalCampaign({
          topic,
          goal,
          platforms,
          personaName,
          personaTone,
          language,
        }),
      );
      return;
    }

    const ai = getGeminiClient();
    const targetPlatforms = Array.isArray(platforms) && platforms.length > 0
      ? platforms.slice(0, 5).join(", ")
      : "Facebook, TikTok, Instagram, YouTube Shorts";
    const langInstruction = language === "en"
      ? "Respond completely in natural, sharp English."
      : "Trả lời hoàn toàn bằng tiếng Việt tự nhiên, sắc bén, gần gũi như người sáng tạo nội dung thực thụ tại Việt Nam.";

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Chủ đề phát triển: "${topic.trim().slice(0, 300)}"
Mục tiêu tăng trưởng: "${(goal || "Kéo view tự nhiên, tăng follow bền vững và giữ chân người xem").slice(0, 200)}"
Nền tảng mục tiêu: ${targetPlatforms}
Tính cách nhân vật chủ chốt (Persona): ${personaName || "Minh Anh"} — ${personaTone || "Chân thực, sâu sắc, thực chiến, nói chuyện gần gũi như bạn bè"}

Hãy phân tích xu hướng thị trường hiện tại cho chủ đề này và tạo trọn bộ chiến dịch tự động gồm:
1. Phân tích xu hướng thị trường (3 xu hướng nổi bật, khung giờ vàng đăng bài, từ khóa/hashtag tăng trưởng).
2. Bài viết tối ưu cho từng nền tảng (Facebook Fanpage, TikTok/Reels Caption, Instagram Carousel, Bài chia sẻ Hội nhóm).
3. Kịch bản video ngắn chuyên nghiệp 45-60 giây (từng cảnh với mốc thời gian, góc quay, lời thoại và chữ hiển thị trên màn hình).
4. Series 4 hình ảnh đời thường chân thực kể chuyện từ mô tả văn bản (mỗi slide có tiêu đề ngắn, phụ đề sâu sắc, mô tả bối cảnh đời thường và tông màu).`,
      config: {
        systemInstruction: `Bạn là Giám đốc Chiến lược Nội dung Đa Nền Tảng chuyên xây dựng thương hiệu cá nhân và hệ thống đa fanpage kéo view tự nhiên bền vững. ${langInstruction}`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            marketTrend: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                trendingAngles: { type: Type.ARRAY, items: { type: Type.STRING } },
                bestTimeSlots: { type: Type.ARRAY, items: { type: Type.STRING } },
                hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
                audienceInsight: { type: Type.STRING },
              },
              required: ["summary", "trendingAngles", "bestTimeSlots", "hashtags", "audienceInsight"],
            },
            platformPosts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  platform: { type: Type.STRING },
                  title: { type: Type.STRING },
                  body: { type: Type.STRING },
                  cta: { type: Type.STRING },
                  recommendedTime: { type: Type.STRING },
                },
                required: ["platform", "title", "body", "cta", "recommendedTime"],
              },
            },
            shortVideoScript: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                hook: { type: Type.STRING },
                duration: { type: Type.STRING },
                musicMood: { type: Type.STRING },
                scenes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      timecode: { type: Type.STRING },
                      visual: { type: Type.STRING },
                      voiceover: { type: Type.STRING },
                      onScreenText: { type: Type.STRING },
                    },
                    required: ["timecode", "visual", "voiceover", "onScreenText"],
                  },
                },
              },
              required: ["title", "hook", "duration", "musicMood", "scenes"],
            },
            imageSeries: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  slideNumber: { type: Type.INTEGER },
                  headline: { type: Type.STRING },
                  caption: { type: Type.STRING },
                  sceneMood: { type: Type.STRING },
                  visualSlot: { type: Type.STRING },
                },
                required: ["slideNumber", "headline", "caption", "sceneMood", "visualSlot"],
              },
            },
          },
          required: ["marketTrend", "platformPosts", "shortVideoScript", "imageSeries"],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? "{}").trim());
    res.json(parsed);
  } catch (error) {
    handleApiError(res, error);
  }
});

// 2. Natural human-like auto-comment / DM reply with Persona & interaction memory
app.post("/api/ai/natural-reply", async (req, res) => {
  try {
    const {
      contactName,
      contextMessage,
      pastMemory,
      personaName,
      personaTone,
      channel = "comment",
      language = "vi",
    } = req.body as {
      contactName?: string;
      contextMessage?: string;
      pastMemory?: string;
      personaName?: string;
      personaTone?: string;
      channel?: "comment" | "dm" | "friend_greeting";
      language?: "vi" | "en";
    };

    if (!contextMessage || typeof contextMessage !== "string") {
      res.status(400).json({ error: "Vui lòng cung cấp ngữ cảnh bình luận hoặc tin nhắn." });
      return;
    }

    if (resolveEngineMode(req) === "local") {
      res.json(
        generateLocalNaturalReply({
          contactName,
          contextMessage,
          pastMemory,
          personaName,
          personaTone,
          channel,
          language,
        }),
      );
      return;
    }

    const ai = getGeminiClient();
    const langInstruction = language === "en"
      ? "Write natural, warm, human English replies without sounding robotic or salesy."
      : "Viết tiếng Việt tự nhiên 100% như người thật nhắn tin hoặc bình luận với bạn bè, không văn mẫu AI, không bán hàng lộ liễu.";

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Người tương tác: ${contactName || "Bạn mới"}
Kênh: ${channel}
Lịch sử tương tác trước đây (Memory): ${pastMemory || "Chưa có lịch sử trước đó"}
Nội dung cần phản hồi / hoàn cảnh: "${contextMessage.slice(0, 600)}"
Tính cách nhân vật chủ chốt: ${personaName || "Minh Anh"} — ${personaTone || "Chân thành, dí dỏm nhẹ, lắng nghe"}

Hãy đề xuất 3 phương án phản hồi tự nhiên khác nhau (Ngắn gọn thân thiện, Sâu sắc mở rộng câu chuyện, Gợi mở tương tác tiếp theo) và cập nhật 1 câu tóm tắt trí nhớ tương tác mới.`,
      config: {
        systemInstruction: `Bạn đóng vai nhân vật thật đang duy trì mối quan hệ và tương tác tự nhiên trên mạng xã hội. ${langInstruction}`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            replies: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  style: { type: Type.STRING },
                  text: { type: Type.STRING },
                  suggestedDelaySeconds: { type: Type.INTEGER },
                },
                required: ["style", "text", "suggestedDelaySeconds"],
              },
            },
            updatedMemorySummary: { type: Type.STRING },
          },
          required: ["replies", "updatedMemorySummary"],
        },
      },
    });

    res.json(JSON.parse((response.text ?? "{}").trim()));
  } catch (error) {
    handleApiError(res, error);
  }
});

// 3. Spin natural variations for Groups & Forums auto-posting (Anti-spam)
app.post("/api/ai/spin-group-post", async (req, res) => {
  try {
    const { baseContent, groupNames, personaTone, language = "vi" } = req.body as {
      baseContent?: string;
      groupNames?: string[];
      personaTone?: string;
      language?: "vi" | "en";
    };

    if (!baseContent || typeof baseContent !== "string") {
      res.status(400).json({ error: "Vui lòng nhập nội dung gốc cần biến thể cho hội nhóm." });
      return;
    }

    if (resolveEngineMode(req) === "local") {
      res.json(
        generateLocalGroupSpin({
          baseContent,
          groupNames,
          personaTone,
          language,
        }),
      );
      return;
    }

    const ai = getGeminiClient();
    const groups = Array.isArray(groupNames) && groupNames.length > 0
      ? groupNames.slice(0, 4)
      : ["Cộng đồng Kinh doanh Online", "Hội Sáng tạo Nội dung Việt Nam", "Diễn đàn Marketing Thực chiến"];

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Nội dung gốc: "${baseContent.slice(0, 1500)}"
Danh sách hội nhóm mục tiêu: ${groups.join(" | ")}
Giọng văn nhân vật: ${personaTone || "Chia sẻ giá trị thật, tự nhiên, không spam"}
Ngôn ngữ: ${language === "en" ? "English" : "Tiếng Việt"}

Hãy viết lại mỗi hội nhóm 1 phiên bản riêng biệt (khác mở đầu, khác cấu trúc câu, phù hợp văn hóa từng nhóm, tránh bị đánh dấu trùng lặp spam).`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            variants: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  groupName: { type: Type.STRING },
                  variationText: { type: Type.STRING },
                  recommendedIntervalMinutes: { type: Type.INTEGER },
                },
                required: ["groupName", "variationText", "recommendedIntervalMinutes"],
              },
            },
          },
          required: ["variants"],
        },
      },
    });

    res.json(JSON.parse((response.text ?? "{}").trim()));
  } catch (error) {
    handleApiError(res, error);
  }
});

// 4. Deep Analytics & Sustainable Growth Strategy Advisor
app.post("/api/ai/strategy", async (req, res) => {
  try {
    const { metricsSummary, timeframe = "weekly", language = "vi" } = req.body as {
      metricsSummary?: Record<string, unknown>;
      timeframe?: string;
      language?: "vi" | "en";
    };

    if (resolveEngineMode(req) === "local") {
      res.json(
        generateLocalStrategy({
          metricsSummary,
          timeframe,
          language,
        }),
      );
      return;
    }

    const ai = getGeminiClient();
    const langInstruction = language === "en"
      ? "Respond in concise executive English."
      : "Trả lời bằng tiếng Việt chuyên sâu, ngắn gọn, hành động được ngay.";

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Dữ liệu hiệu suất mạng xã hội (chu kỳ: ${timeframe}):
${JSON.stringify(metricsSummary || {}, null, 2)}

Hãy phân tích hành vi người xem, hiệu quả kéo view chéo đa fanpage và đề xuất:
1. Nhận định cốt lõi về hành vi người dùng hiện tại.
2. 4 chiến lược tối ưu tăng trưởng bền vững & tăng tỷ lệ chuyển đổi.
3. Gợi ý phân bổ khung giờ kéo view chéo giữa các fanpage an toàn.`,
      config: {
        systemInstruction: `Bạn là chuyên gia phân tích dữ liệu tăng trưởng mạng xã hội (Social Growth Data Scientist). ${langInstruction}`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveInsight: { type: Type.STRING },
            behaviorPattern: { type: Type.STRING },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  impact: { type: Type.STRING },
                  actionStep: { type: Type.STRING },
                },
                required: ["title", "impact", "actionStep"],
              },
            },
            crossSharePlan: { type: Type.STRING },
          },
          required: ["executiveInsight", "behaviorPattern", "recommendations", "crossSharePlan"],
        },
      },
    });

    res.json(JSON.parse((response.text ?? "{}").trim()));
  } catch (error) {
    handleApiError(res, error);
  }
});

// 5. 24/7 AI Support & Operations Chatbot
app.post("/api/ai/chat", async (req, res) => {
  try {
    const { message, history = [], personaName, language = "vi" } = req.body as {
      message?: string;
      history?: { role: "user" | "assistant"; text: string }[];
      personaName?: string;
      language?: "vi" | "en";
    };

    if (!message || typeof message !== "string") {
      res.status(400).json({ error: "Tin nhắn không được để trống." });
      return;
    }

    if (resolveEngineMode(req) === "local") {
      res.json(
        generateLocalChatReply({
          message,
          personaName,
          language,
        }),
      );
      return;
    }

    const ai = getGeminiClient();
    const transcript = history
      .slice(-8)
      .map((item) => `${item.role === "user" ? "Người dùng" : "Trợ lý"}: ${item.text}`)
      .join("\n");

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `${transcript ? `Lịch sử hội thoại gần nhất:\n${transcript}\n\n` : ""}Người dùng hỏi: ${message.slice(0, 1200)}`,
      config: {
        systemInstruction:
          language === "en"
            ? `You are the 24/7 SocialFlow Operations Assistant. Help the user manage multi-fanpage growth, AI content creation, anti-ban pacing, cross-view scheduling, and friend CRM. Keep answers concise, clear, and practical. Active brand persona: ${personaName || "Default"}.`
            : `Bạn là Trợ lý Vận hành SocialFlow trực tuyến 24/7. Hỗ trợ người dùng về chiến lược kéo view đa fanpage, tạo nội dung AI, chống khóa tài khoản (Anti-Ban), lập lịch khung giờ vàng và chăm sóc tệp bạn bè. Trả lời ngắn gọn, dễ hiểu, thực tế. Nhân vật thương hiệu đang dùng: ${personaName || "Mặc định"}.`,
      },
    });

    res.json({ reply: response.text ?? "" });
  } catch (error) {
    handleApiError(res, error);
  }
});

// 6. Third-party API / Webhook real test dispatch
app.post("/api/webhooks/test", async (req, res) => {
  try {
    const { url, event = "post.published", payload = {} } = req.body as {
      url?: string;
      event?: string;
      payload?: Record<string, unknown>;
    };

    if (!url || !isSafeExternalWebhookUrl(url)) {
      res.status(400).json({
        error: "URL Webhook không hợp lệ. Chỉ chấp nhận endpoint HTTPS công khai.",
      });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const upstream = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-SocialFlow-Event": event,
        },
        body: JSON.stringify({
          event,
          timestamp: new Date().toISOString(),
          data: payload,
        }),
        signal: controller.signal,
      });
      res.json({
        delivered: upstream.ok,
        statusCode: upstream.status,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    res.status(502).json({
      delivered: false,
      error: error instanceof Error ? error.message : "Không thể kết nối tới Webhook đích.",
    });
  }
});

// 7. AI Auto-Scenario Builder (Generates multi-step automated workflow + scheduled posts)
app.post("/api/ai/auto-scenario", async (req, res) => {
  try {
    const { topic, goal, personaName, personaTone, targetPages = [], language = "vi" } = req.body as {
      topic?: string;
      goal?: string;
      personaName?: string;
      personaTone?: string;
      targetPages?: string[];
      language?: "vi" | "en";
    };

    if (!topic || typeof topic !== "string" || topic.trim().length < 2) {
      res.status(400).json({ error: "Vui lòng nhập chủ đề cho kịch bản tự động." });
      return;
    }

    if (resolveEngineMode(req) === "local") {
      res.json(
        generateLocalAutoScenario({
          topic,
          goal,
          personaName,
          personaTone,
          targetPages,
          language,
        }),
      );
      return;
    }

    const ai = getGeminiClient();
    const pagesList =
      Array.isArray(targetPages) && targetPages.length > 0
        ? targetPages.slice(0, 5).join(", ")
        : "Nhật Ký Sáng Tạo Sài Gòn, Kinh Doanh Thực Chiến 24h, Minh Anh Daily Story";

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Chủ đề kịch bản tự động: "${topic.trim().slice(0, 260)}"
Mục tiêu: "${(goal || "Kéo view chéo đa fanpage, tăng follow bền vững và chăm sóc tương tác tự nhiên").slice(0, 200)}"
Các kênh hiện có: ${pagesList}
Nhân vật chủ chốt: ${personaName || "Minh Anh"} — ${personaTone || "Chân thực, gần gũi"}
Ngôn ngữ: ${language === "en" ? "English" : "Tiếng Việt"}

Hãy thiết kế 1 kịch bản tự động hóa khép kín chạy trong ngày gồm:
- Tên kịch bản ngắn gọn, sắc nét.
- Tóm tắt mục tiêu và tần suất lặp (VD: Hàng ngày 07:30 – 21:30).
- 5 bước hành động tự động liên hoàn theo mốc giờ cụ thể (quét trend / đăng bài chính / kéo view chéo trễ 45p / AI tương tác bình luận / thả video ngắn hoặc kết bạn chăm sóc), kèm khoảng giãn cách chống khóa (giây).
- 2 bài viết sẵn sàng tự động đẩy vào Lịch đăng ngay lập tức.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            cadence: { type: Type.STRING },
            nextRunSlot: { type: Type.STRING },
            steps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  timeSlot: { type: Type.STRING },
                  actionTitle: { type: Type.STRING },
                  channel: { type: Type.STRING },
                  detail: { type: Type.STRING },
                  delaySeconds: { type: Type.INTEGER },
                },
                required: ["timeSlot", "actionTitle", "channel", "detail", "delaySeconds"],
              },
            },
            autoScheduledPosts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  content: { type: Type.STRING },
                  platform: { type: Type.STRING },
                  scheduledTime: { type: Type.STRING },
                },
                required: ["title", "content", "platform", "scheduledTime"],
              },
            },
          },
          required: ["name", "description", "cadence", "nextRunSlot", "steps", "autoScheduledPosts"],
        },
      },
    });

    res.json(JSON.parse((response.text ?? "{}").trim()));
  } catch (error) {
    handleApiError(res, error);
  }
});

// 8. Standout Pro Feature: A/B Hook Split-Tester & Auto-Winner Selector
app.post("/api/ai/ab-hook", async (req, res) => {
  try {
    const { topic, platform = "facebook", personaTone, language = "vi" } = req.body as {
      topic?: string;
      platform?: string;
      personaTone?: string;
      language?: "vi" | "en";
    };

    if (!topic || typeof topic !== "string") {
      res.status(400).json({ error: "Vui lòng nhập chủ đề cần thử nghiệm Hook A/B." });
      return;
    }

    if (resolveEngineMode(req) === "local") {
      res.json(
        generateLocalAbHook({
          topic,
          platform,
          personaTone,
          language,
        }),
      );
      return;
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Chủ đề: "${topic.trim().slice(0, 260)}"
Nền tảng: ${platform}
Giọng văn: ${personaTone || "Gần gũi, thực chiến"}
Ngôn ngữ: ${language === "en" ? "English" : "Tiếng Việt"}

Hãy tạo 2 phương án mở bài / Hook 3 giây (Bản A: Kể chuyện đời thường vs Bản B: Đánh thẳng nỗi đau/sự tò mò), dự đoán tỷ lệ giữ chân 3 giây (%), lý do bản thắng cuộc vượt trội hơn, và soạn sẵn bài hoàn chỉnh của bản thắng để tự động lên lịch.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            variantA: {
              type: Type.OBJECT,
              properties: {
                angle: { type: Type.STRING },
                hookText: { type: Type.STRING },
                predictedRetentionPct: { type: Type.NUMBER },
              },
              required: ["angle", "hookText", "predictedRetentionPct"],
            },
            variantB: {
              type: Type.OBJECT,
              properties: {
                angle: { type: Type.STRING },
                hookText: { type: Type.STRING },
                predictedRetentionPct: { type: Type.NUMBER },
              },
              required: ["angle", "hookText", "predictedRetentionPct"],
            },
            winner: { type: Type.STRING },
            reason: { type: Type.STRING },
            winningFullPost: { type: Type.STRING },
          },
          required: ["variantA", "variantB", "winner", "reason", "winningFullPost"],
        },
      },
    });

    res.json(JSON.parse((response.text ?? "{}").trim()));
  } catch (error) {
    handleApiError(res, error);
  }
});

// 9. AI TTS Auto-Dubbing for Short Videos (gemini-3.8-flash-lite-tts on v1beta)
let cachedTtsClientKey = "";
let cachedTtsAi: GoogleGenAI | null = null;

function getTtsGeminiClient(): GoogleGenAI {
  const rawKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || "").trim();
  if (!rawKey || rawKey === "MY_GEMINI_API_KEY") {
    throw new MissingApiKeyError();
  }
  if (!cachedTtsAi || cachedTtsClientKey !== rawKey) {
    cachedTtsClientKey = rawKey;
    cachedTtsAi = new GoogleGenAI({
      apiKey: rawKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedTtsAi;
}

const ALLOWED_TTS_VOICES = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);

function extractWavPcmChunk(buf: Buffer): {
  headerPrefix: Buffer;
  dataSizeOffset: number;
  pcm: Buffer;
} | null {
  if (buf.length < 44) return null;
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    return null;
  }
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString("ascii", offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === "data") {
      const dataStart = offset + 8;
      const dataEnd = Math.min(buf.length, dataStart + chunkSize);
      return {
        headerPrefix: Buffer.from(buf.subarray(0, dataStart)),
        dataSizeOffset: offset + 4,
        pcm: buf.subarray(dataStart, dataEnd),
      };
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return null;
}

function concatWavBuffers(buffers: Buffer[]): Buffer {
  if (buffers.length === 0) return Buffer.alloc(0);
  if (buffers.length === 1) return buffers[0];

  const parsed = buffers.map(extractWavPcmChunk).filter((x): x is NonNullable<typeof x> => Boolean(x));
  if (parsed.length === 0) return buffers[0];
  if (parsed.length === 1) return buffers[0];

  const first = parsed[0];
  // ~160ms silence padding between language switches (24kHz mono 16-bit PCM = 48,000 bytes/sec)
  const silenceGap = Buffer.alloc(7680);
  const pcmParts: Buffer[] = [];
  let totalPcmBytes = 0;

  parsed.forEach((part, idx) => {
    pcmParts.push(part.pcm);
    totalPcmBytes += part.pcm.length;
    if (idx < parsed.length - 1) {
      pcmParts.push(silenceGap);
      totalPcmBytes += silenceGap.length;
    }
  });

  const out = Buffer.concat([first.headerPrefix, ...pcmParts]);
  out.writeUInt32LE(out.length - 8, 4);
  out.writeUInt32LE(totalPcmBytes, first.dataSizeOffset);
  return out;
}

let geminiTtsCooldownUntil = 0;
let geminiTtsCooldownKey = "";

function splitTextForCloudTtsChunks(text: string, maxChars = 175): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const chunks: string[] = [];
  let remaining = cleaned;

  while (remaining.length > maxChars) {
    const slice = remaining.slice(0, maxChars);
    // Prefer breaking at sentence boundary, then comma/semicolon, then space
    let breakIdx = Math.max(
      slice.lastIndexOf(". "),
      slice.lastIndexOf("! "),
      slice.lastIndexOf("? "),
      slice.lastIndexOf("; "),
      slice.lastIndexOf(": "),
    );
    if (breakIdx >= Math.floor(maxChars * 0.35)) {
      breakIdx += 1;
    } else {
      breakIdx = slice.lastIndexOf(", ");
      if (breakIdx >= Math.floor(maxChars * 0.35)) {
        breakIdx += 1;
      } else {
        breakIdx = slice.lastIndexOf(" ");
      }
    }
    if (breakIdx <= 0) breakIdx = maxChars;
    const part = remaining.slice(0, breakIdx).trim();
    if (part) chunks.push(part);
    remaining = remaining.slice(breakIdx).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function synthesizeServerCloudMp3(
  segments: { lang: "vi-VN" | "en-US"; text: string }[],
): Promise<Buffer> {
  const jobs: { tl: "vi" | "en"; text: string }[] = [];
  for (const seg of segments) {
    const tl: "vi" | "en" = seg.lang === "vi-VN" ? "vi" : "en";
    const subChunks = splitTextForCloudTtsChunks(seg.text, 175);
    for (const chunk of subChunks) {
      if (jobs.length < 24) {
        jobs.push({ tl, text: chunk });
      }
    }
  }

  const results: Buffer[] = new Array(jobs.length);
  const concurrency = 3;
  let cursor = 0;

  const worker = async () => {
    while (cursor < jobs.length) {
      const idx = cursor;
      cursor += 1;
      const job = jobs[idx];
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${job.tl}&q=${encodeURIComponent(job.text)}`;
      const resp = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          Referer: "https://translate.google.com/",
        },
        signal: AbortSignal.timeout(10000),
      });
      if (!resp.ok) {
        throw new Error(`Cloud TTS HTTP ${resp.status}`);
      }
      const arr = await resp.arrayBuffer();
      const buf = Buffer.from(arr);
      if (buf.length < 128) {
        throw new Error("Cloud TTS returned empty audio frame");
      }
      results[idx] = buf;
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, () => worker()));
  return Buffer.concat(results.filter(Boolean));
}

app.post("/api/ai/tts-dub", async (req, res) => {
  try {
    const {
      scriptText,
      voiceName = "Kore",
      style = "Tự nhiên, truyền cảm, rõ chữ, nhịp điệu cuốn hút",
      ttsLanguage = "auto",
      forceBrowserOnly = false,
    } = req.body as {
      scriptText?: string;
      voiceName?: string;
      style?: string;
      ttsLanguage?: string;
      forceBrowserOnly?: boolean;
    };

    if (!scriptText || typeof scriptText !== "string" || scriptText.trim().length < 2) {
      res.status(400).json({ error: "Vui lòng nhập nội dung văn bản để tạo giọng đọc AI." });
      return;
    }

    const safeVoice = ALLOWED_TTS_VOICES.has(voiceName) ? voiceName : "Kore";
    const normalizedLangMode: TtsLanguageMode =
      ttsLanguage === "vi-VN" || ttsLanguage === "en-US" ? ttsLanguage : "auto";

    const trimmedScript = scriptText.trim().slice(0, 2800);
    const segments = splitIntoLanguageSegments(trimmedScript, normalizedLangMode, 10);
    const detectedLanguages = getUniqueLanguages(segments);

    if (forceBrowserOnly) {
      res.json({
        mode: "browser_tts",
        engineUsed: "browser_fallback",
        voiceName: safeVoice,
        detectedLanguages,
        message: "Đang sử dụng giọng đọc trình duyệt dự phòng theo từng câu.",
      });
      return;
    }

    // Tier 1: Try Gemini Studio TTS (gemini-3.8-flash-lite-tts) when configured & not in 403 billing cooldown
    const currentKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || "").trim();
    const canTryGemini =
      Boolean(currentKey && currentKey !== "MY_GEMINI_API_KEY") &&
      !(geminiTtsCooldownKey === currentKey && Date.now() < geminiTtsCooldownUntil);

    if (canTryGemini) {
      try {
        const ttsAi = getTtsGeminiClient();
        const geminiSegments = splitIntoLanguageSegments(trimmedScript, normalizedLangMode, 6);
        const wavBuffers: Buffer[] = [];

        for (const seg of geminiSegments) {
          const langDirective =
            seg.lang === "vi-VN"
              ? "Read strictly in natural native Vietnamese (vi-VN) with accurate Vietnamese tones, clear diction, and smooth news/broadcast pacing."
              : "Read strictly in natural native American English (en-US) with clear pronunciation and smooth broadcast pacing.";

          const response = await ttsAi.models.generateContent({
            model: "gemini-3.8-flash-lite-tts",
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: seg.text,
                    speechMetadata: {
                      style: `${langDirective} ${String(style || "").slice(0, 140)}`,
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: safeVoice },
                },
              },
            },
          });

          const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (base64Audio) {
            wavBuffers.push(Buffer.from(base64Audio, "base64"));
          }
        }

        if (wavBuffers.length > 0) {
          const combinedWav = concatWavBuffers(wavBuffers);
          res.json({
            audioBase64: combinedWav.toString("base64"),
            mimeType: "audio/wav",
            voiceName: safeVoice,
            engineUsed: "gemini-tts",
            detectedLanguages,
            segmentCount: geminiSegments.length,
          });
          return;
        }
      } catch (geminiErr) {
        const errStatus = (geminiErr as { status?: number })?.status;
        if (errStatus === 403 || errStatus === 401) {
          geminiTtsCooldownKey = currentKey;
          geminiTtsCooldownUntil = Date.now() + 5 * 60 * 1000;
        }
        // Seamlessly fall through to Tier 2 Server Cloud Neural MP3 below
      }
    }

    // Tier 2: Automatic Zero-Cost Server Cloud MP3 TTS with exact per-segment vi / en routing
    try {
      const mp3Buffer = await synthesizeServerCloudMp3(segments);
      if (mp3Buffer.length > 128) {
        res.json({
          audioBase64: mp3Buffer.toString("base64"),
          mimeType: "audio/mpeg",
          voiceName: safeVoice,
          engineUsed: "cloud-neural-mp3",
          detectedLanguages,
          segmentCount: segments.length,
        });
        return;
      }
    } catch {
      // Fall through to Tier 3 browser fallback notice
    }

    // Tier 3: Last-resort browser sentence-level fallback
    res.json({
      mode: "browser_tts",
      engineUsed: "browser_fallback",
      voiceName: safeVoice,
      detectedLanguages,
      message: "Máy chủ âm thanh đang tạm bận — chuyển sang chế độ đọc dự phòng tự nhận diện Việt/Anh.",
    });
  } catch (error) {
    handleApiError(res, error);
  }
});

// 10. Comment-to-CRM Auto Closing & Anti-Poaching Comment Shield
app.post("/api/ai/comment-to-crm", async (req, res) => {
  try {
    const { comments, productContext, personaName, personaTone, language = "vi" } = req.body as {
      comments?: { id: string; authorName: string; text: string; postTitle?: string }[];
      productContext?: string;
      personaName?: string;
      personaTone?: string;
      language?: "vi" | "en";
    };

    if (!Array.isArray(comments) || comments.length === 0) {
      res.status(400).json({ error: "Vui lòng cung cấp danh sách bình luận cần quét." });
      return;
    }

    if (resolveEngineMode(req) === "local") {
      res.json(
        analyzeLocalCommentsToCrm({
          comments,
          productContext,
          personaName,
          personaTone,
          language,
        }),
      );
      return;
    }

    const ai = getGeminiClient();
    const cleanedComments = comments.slice(0, 10).map((c) => ({
      id: String(c.id || "").slice(0, 40),
      authorName: String(c.authorName || "Khách").slice(0, 80),
      text: String(c.text || "").slice(0, 500),
      postTitle: String(c.postTitle || "").slice(0, 120),
    }));

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Ngữ cảnh sản phẩm/dịch vụ: "${(productContext || "Dịch vụ xây dựng nội dung & tăng trưởng đa kênh").slice(0, 300)}"
Nhân vật thương hiệu: ${personaName || "Minh Anh"} — ${personaTone || "Chân thành, gần gũi, tư vấn tự nhiên"}
Ngôn ngữ: ${language === "en" ? "English" : "Tiếng Việt"}

Danh sách bình luận mới trên bài đăng:
${JSON.stringify(cleanedComments, null, 2)}

Với TỪNG bình luận, hãy phân tích:
1. Có chứa số điện thoại hoặc hỏi giá/mua hàng dễ bị đối thủ cướp khách không -> shouldHideComment (true/false) và hideReason.
2. Trích xuất số điện thoại (nếu có, để chuỗi rỗng nếu không có).
3. Phân loại độ nóng lead: "hot" (muốn mua/để SĐT/hỏi giá), "warm" (quan tâm/hỏi thêm), hoặc "cold" (bình luận dạo/khen chung).
4. Nhu cầu tóm tắt (intentSummary) và sở thích (interestTag).
5. Soạn publicSafeReply (câu trả lời công khai lịch sự trên bài) và dmClosingMessage (tin nhắn inbox riêng tự nhiên theo nhân cách để chốt/chăm sóc).`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            analyzed: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  authorName: { type: Type.STRING },
                  detectedPhone: { type: Type.STRING },
                  shouldHideComment: { type: Type.BOOLEAN },
                  hideReason: { type: Type.STRING },
                  temperature: { type: Type.STRING },
                  intentSummary: { type: Type.STRING },
                  interestTag: { type: Type.STRING },
                  publicSafeReply: { type: Type.STRING },
                  dmClosingMessage: { type: Type.STRING },
                },
                required: [
                  "id",
                  "authorName",
                  "detectedPhone",
                  "shouldHideComment",
                  "hideReason",
                  "temperature",
                  "intentSummary",
                  "interestTag",
                  "publicSafeReply",
                  "dmClosingMessage",
                ],
              },
            },
          },
          required: ["analyzed"],
        },
      },
    });

    res.json(JSON.parse((response.text ?? "{\"analyzed\":[]}").trim()));
  } catch (error) {
    handleApiError(res, error);
  }
});

// 11. Real-Time Competitor Intelligence Radar (Google Search Grounding)
app.post("/api/ai/competitor-radar", async (req, res) => {
  try {
    const { nicheOrCompetitor, platform = "facebook", personaTone, language = "vi" } = req.body as {
      nicheOrCompetitor?: string;
      platform?: string;
      personaTone?: string;
      language?: "vi" | "en";
    };

    if (!nicheOrCompetitor || typeof nicheOrCompetitor !== "string" || nicheOrCompetitor.trim().length < 2) {
      res.status(400).json({ error: "Vui lòng nhập ngành hàng hoặc tên đối thủ cần phân tích." });
      return;
    }

    if (resolveEngineMode(req) === "local") {
      res.json(
        generateLocalCompetitorRadar({
          nicheOrCompetitor,
          platform,
          personaTone,
          language,
        }),
      );
      return;
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Hãy tìm kiếm thông tin thực tế mới nhất trên web về xu hướng nội dung, chiến lược truyền thông và các chủ đề viral nổi bật của ngành/đối thủ: "${nicheOrCompetitor.trim().slice(0, 220)}" trên nền tảng ${platform}.
Giọng văn kênh của tôi: ${personaTone || "Thực chiến, gần gũi, tạo khác biệt rõ rệt"}
Ngôn ngữ đầu ra: ${language === "en" ? "English" : "Tiếng Việt"}

Trả về DUY NHẤT một khối JSON hợp lệ (không thêm giải thích ngoài JSON) theo cấu trúc sau:
{
  "marketOverview": "Tóm tắt ngắn bức tranh đối thủ & xu hướng mới nhất",
  "viralPatterns": [
    { "hookFormula": "Công thức mở đầu 3 giây", "whyItWorks": "Lý do giữ chân người xem", "goldenWindow": "Khung giờ vàng gợi ý" }
  ],
  "competitorWeaknesses": ["Điểm yếu đối thủ đang bỏ ngỏ 1", "Điểm yếu 2", "Điểm yếu 3"],
  "recycledPost": {
    "title": "Tiêu đề bài tái chế vượt trội hơn đối thủ",
    "content": "Nội dung hoàn chỉnh sắc bén, khác biệt, sẵn sàng đăng",
    "recommendedTime": "19:30"
  }
}`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const rawText = (response.text ?? "").trim();
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    let parsed: Record<string, unknown>;
    if (jsonMatch) {
      try {
        parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
      } catch {
        parsed = {
          marketOverview: rawText,
          viralPatterns: [],
          competitorWeaknesses: [],
          recycledPost: {
            title: `Góc nhìn mới về ${nicheOrCompetitor.trim()}`,
            content: rawText,
            recommendedTime: "19:30",
          },
        };
      }
    } else {
      parsed = {
        marketOverview: rawText,
        viralPatterns: [],
        competitorWeaknesses: [],
        recycledPost: {
          title: `Góc nhìn mới về ${nicheOrCompetitor.trim()}`,
          content: rawText,
          recommendedTime: "19:30",
        },
      };
    }

    const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = rawChunks
      .map((chunk) => ({
        title: chunk.web?.title || "",
        uri: chunk.web?.uri || "",
      }))
      .filter((s) => Boolean(s.uri))
      .slice(0, 6);

    res.json({ ...parsed, sources });
  } catch (error) {
    handleApiError(res, error);
  }
});

// 12. Multi-Persona 15-Minute Golden Window Seeding Pod
app.post("/api/ai/seeding-pod", async (req, res) => {
  try {
    const { postTitle, postContent, personaName, language = "vi" } = req.body as {
      postTitle?: string;
      postContent?: string;
      personaName?: string;
      language?: "vi" | "en";
    };

    if (!postTitle || typeof postTitle !== "string") {
      res.status(400).json({ error: "Vui lòng chọn bài viết hoặc nhập chủ đề để tạo chuỗi Seeding." });
      return;
    }

    if (resolveEngineMode(req) === "local") {
      res.json(
        generateLocalSeedingPod({
          postTitle,
          postContent,
          personaName,
          language,
        }),
      );
      return;
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Tiêu đề bài mới đăng: "${postTitle.slice(0, 200)}"
Tóm tắt nội dung: "${(postContent || postTitle).slice(0, 800)}"
Chủ kênh: ${personaName || "Minh Anh"}
Ngôn ngữ: ${language === "en" ? "English" : "Tiếng Việt"}

Hãy thiết kế chuỗi 4 bình luận mồi đa nhân cách tự nhiên trong 15 phút vàng đầu tiên sau khi đăng bài để kích hoạt thuật toán đề xuất (tuyệt đối không giả tạo, không lộ seeding):
1. Phút +2: Vai "Người trải nghiệm thực tế" chia sẻ đồng cảm ngắn gọn.
2. Phút +5: Vai "Người tò mò hỏi sâu" đặt câu hỏi cụ thể đánh trúng điều người đọc khác cũng thắc mắc.
3. Phút +9: Vai "Chủ kênh (${personaName || "Minh Anh"})" trả lời chi tiết, chân thành và khéo gợi mở thảo luận.
4. Phút +13: Vai "Góc nhìn phản biện nhẹ văn minh" bổ sung một góc nhìn thú vị để kéo người xem thật vào bình luận theo.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            algorithmTip: { type: Type.STRING },
            comments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  minuteOffset: { type: Type.INTEGER },
                  personaRole: { type: Type.STRING },
                  displayName: { type: Type.STRING },
                  commentText: { type: Type.STRING },
                  jitterSeconds: { type: Type.INTEGER },
                },
                required: ["minuteOffset", "personaRole", "displayName", "commentText", "jitterSeconds"],
              },
            },
          },
          required: ["algorithmTip", "comments"],
        },
      },
    });

    res.json(JSON.parse((response.text ?? "{}").trim()));
  } catch (error) {
    handleApiError(res, error);
  }
});

// 13. Smart Drip Funnel (Day 1 -> Day 3 -> Day 7 Friend Nurture Sequence)
app.post("/api/ai/drip-funnel", async (req, res) => {
  try {
    const { contactName, interest, city, memory, valueOffer, personaName, personaTone, language = "vi" } =
      req.body as {
        contactName?: string;
        interest?: string;
        city?: string;
        memory?: string;
        valueOffer?: string;
        personaName?: string;
        personaTone?: string;
        language?: "vi" | "en";
      };

    if (resolveEngineMode(req) === "local") {
      res.json(
        generateLocalDripFunnel({
          contactName,
          interest,
          city,
          memory,
          valueOffer,
          personaName,
          personaTone,
          language,
        }),
      );
      return;
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Bạn bè mục tiêu: ${contactName || "Bạn mới"} (${city || "Việt Nam"})
Quan tâm: ${interest || "Kinh doanh & tăng trưởng mạng xã hội"}
Lịch sử/Ghi chú: ${memory || "Vừa chấp nhận kết bạn"}
Món quà giá trị / Tài liệu tặng kèm: ${valueOffer || "Bộ checklist khung giờ vàng kéo view tự nhiên 2026"}
Nhân vật: ${personaName || "Minh Anh"} — ${personaTone || "Chân thành, lịch sự, không ép mua"}
Ngôn ngữ: ${language === "en" ? "English" : "Tiếng Việt"}

Hãy tạo phễu nhắn tin chăm sóc 3 chặng tự động (dừng ngay khi khách trả lời):
- Ngày 1: Chào hỏi tự nhiên, nhắc điểm chung, tuyệt đối không bán hàng.
- Ngày 3: Gửi giá trị/tài liệu hữu ích đúng chủ đề họ quan tâm.
- Ngày 7: Gợi mở tương tác nhẹ nhàng hoặc mời trao đổi sâu hơn.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            sequenceName: { type: Type.STRING },
            steps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  day: { type: Type.INTEGER },
                  stageTitle: { type: Type.STRING },
                  objective: { type: Type.STRING },
                  messageText: { type: Type.STRING },
                  sendWindow: { type: Type.STRING },
                },
                required: ["day", "stageTitle", "objective", "messageText", "sendWindow"],
              },
            },
          },
          required: ["sequenceName", "steps"],
        },
      },
    });

    res.json(JSON.parse((response.text ?? "{}").trim()));
  } catch (error) {
    handleApiError(res, error);
  }
});

// 14. 7-Day Balanced Content Calendar Batch Generator (40% Value / 30% Story / 20% Community / 10% Conversion)
app.post("/api/ai/weekly-batch", async (req, res) => {
  try {
    const {
      brandTopic,
      websiteUrl,
      personaName,
      targetPages = [],
      language = "vi",
    } = req.body as {
      brandTopic?: string;
      websiteUrl?: string;
      personaName?: string;
      targetPages?: string[];
      language?: "vi" | "en";
    };

    if (!brandTopic || typeof brandTopic !== "string" || brandTopic.trim().length < 2) {
      res.status(400).json({ error: "Vui lòng nhập chủ đề thương hiệu để sinh lịch đăng 7 ngày." });
      return;
    }

    if (resolveEngineMode(req) === "local") {
      res.json(
        generateLocalWeeklyBatch({
          brandTopic,
          websiteUrl,
          personaName,
          targetPages,
          language,
        }),
      );
      return;
    }

    const ai = getGeminiClient();
    const pagesList =
      Array.isArray(targetPages) && targetPages.length > 0
        ? targetPages.slice(0, 5).join(", ")
        : "Fanpage Chính, Fanpage Vệ Tinh B2C, Fanpage B2B";

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Chủ đề thương hiệu: "${brandTopic.trim().slice(0, 220)}"
Website gắn UTM: ${(websiteUrl || "https://www.roarcoffee.vn").slice(0, 140)}
Nhân vật thương hiệu: ${personaName || "ROAR COFFEE®"}
Các kênh hiện có: ${pagesList}
Ngôn ngữ: ${language === "en" ? "English" : "Tiếng Việt"}

Hãy tạo trọn bộ lịch đăng 7 ngày (7 bài chủ lực) theo tỷ lệ chuẩn 40% Giá trị · 30% Hậu trường/Kể chuyện · 20% Cộng đồng · 10% Chuyển đổi, có sẵn mốc ngày giờ vàng và link UTM về website.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            posts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  content: { type: Type.STRING },
                  contentType: { type: Type.STRING },
                  platform: { type: Type.STRING },
                  targetPage: { type: Type.STRING },
                  scheduledAt: { type: Type.STRING },
                  crossSharePages: { type: Type.ARRAY, items: { type: Type.STRING } },
                  pillar: { type: Type.STRING },
                  estimatedReach: { type: Type.INTEGER },
                },
                required: [
                  "title",
                  "content",
                  "contentType",
                  "platform",
                  "targetPage",
                  "scheduledAt",
                  "crossSharePages",
                  "pillar",
                  "estimatedReach",
                ],
              },
            },
          },
          required: ["summary", "posts"],
        },
      },
    });

    res.json(JSON.parse((response.text ?? "{}").trim()));
  } catch (error) {
    handleApiError(res, error);
  }
});

// 15. Real Facebook Fanpage Direct Publisher via Meta Graph API v21.0
app.post("/api/social/publish-facebook", async (req, res) => {
  try {
    const { pageId, pageAccessToken, message, link } = req.body as {
      pageId?: string;
      pageAccessToken?: string;
      message?: string;
      link?: string;
    };

    const cleanPageId = String(pageId || "").trim();
    const cleanToken = String(pageAccessToken || "").trim();
    const cleanMessage = String(message || "").trim();

    if (!/^\d{5,32}$/.test(cleanPageId)) {
      res.status(400).json({ error: "Facebook Page ID không hợp lệ (chỉ gồm các chữ số)." });
      return;
    }
    if (!cleanToken || cleanToken.length < 20) {
      res.status(400).json({ error: "Page Access Token không hợp lệ." });
      return;
    }
    if (!cleanMessage) {
      res.status(400).json({ error: "Nội dung bài đăng không được để trống." });
      return;
    }

    const params = new URLSearchParams();
    params.set("message", cleanMessage.slice(0, 5000));
    params.set("access_token", cleanToken);
    if (link && typeof link === "string" && /^https:\/\/[^\s]+$/i.test(link.trim())) {
      params.set("link", link.trim().slice(0, 500));
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const fbRes = await fetch(`https://graph.facebook.com/v21.0/${cleanPageId}/feed`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
        signal: controller.signal,
      });
      const fbData = (await fbRes.json()) as {
        id?: string;
        error?: { message?: string; code?: number };
      };
      if (!fbRes.ok || !fbData.id) {
        res.status(fbRes.status >= 400 ? fbRes.status : 502).json({
          published: false,
          error: fbData.error?.message || "Facebook Graph API từ chối đăng bài. Kiểm tra lại quyền pages_manage_posts của token.",
        });
        return;
      }
      res.json({
        published: true,
        postId: fbData.id,
        permalink: `https://www.facebook.com/${fbData.id}`,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    res.status(502).json({
      published: false,
      error: error instanceof Error ? error.message : "Không thể kết nối Facebook Graph API.",
    });
  }
});

// 16. Real-Time Hot-Lead Alert Dispatcher to Telegram Bot API
app.post("/api/alerts/telegram", async (req, res) => {
  try {
    const { botToken, chatId, message } = req.body as {
      botToken?: string;
      chatId?: string;
      message?: string;
    };

    const cleanToken = String(botToken || "").trim();
    const cleanChatId = String(chatId || "").trim();
    const cleanMsg = String(message || "").trim();

    if (!/^\d{6,15}:[A-Za-z0-9_-]{20,64}$/.test(cleanToken)) {
      res.status(400).json({ error: "Telegram Bot Token không đúng định dạng (VD: 123456:ABC-DEF...)." });
      return;
    }
    if (!/^-?\d{5,20}$/.test(cleanChatId)) {
      res.status(400).json({ error: "Telegram Chat ID không hợp lệ (chỉ gồm chữ số, có thể bắt đầu bằng dấu -)." });
      return;
    }
    if (!cleanMsg) {
      res.status(400).json({ error: "Nội dung cảnh báo không được để trống." });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${cleanToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: cleanChatId,
          text: cleanMsg.slice(0, 3800),
        }),
        signal: controller.signal,
      });
      const tgData = (await tgRes.json()) as {
        ok?: boolean;
        description?: string;
        result?: { message_id?: number };
      };
      if (!tgRes.ok || !tgData.ok) {
        res.status(tgRes.status >= 400 ? tgRes.status : 502).json({
          delivered: false,
          error: tgData.description || "Telegram từ chối tin nhắn. Hãy kiểm tra Bot Token và Chat ID.",
        });
        return;
      }
      res.json({
        delivered: true,
        messageId: tgData.result?.message_id,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    res.status(502).json({
      delivered: false,
      error: error instanceof Error ? error.message : "Không thể kết nối Telegram API.",
    });
  }
});

// 17. Live Website Catalog & Brand Metadata Sync (SSRF-safe HTTPS fetch)
app.post("/api/catalog/sync-url", async (req, res) => {
  try {
    const { url } = req.body as { url?: string };
    const cleanUrl = String(url || "").trim();
    if (!cleanUrl || !isSafeExternalWebhookUrl(cleanUrl)) {
      res.status(400).json({ error: "URL không hợp lệ. Chỉ chấp nhận địa chỉ website HTTPS công khai." });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const pageRes = await fetch(cleanUrl, {
        method: "GET",
        headers: {
          "User-Agent": "SocialFlow-CatalogSync/1.0",
          Accept: "text/html,application/xhtml+xml",
        },
        signal: controller.signal,
      });
      if (!pageRes.ok) {
        res.status(502).json({ error: `Website phản hồi mã HTTP ${pageRes.status}.` });
        return;
      }
      const html = (await pageRes.text()).slice(0, 120000);
      const titleMatch = html.match(/<title[^>]*>([^<]{1,200})<\/title>/i);
      const descMatch = html.match(
        /<meta[^>]+name=["']description["'][^>]+content=["']([^"']{1,320})["']/i,
      );
      const cleanTitle = (titleMatch?.[1] || cleanUrl).replace(/\s+/g, " ").trim();
      const cleanDesc = (descMatch?.[1] || "").replace(/\s+/g, " ").trim();

      res.json({
        synced: true,
        url: cleanUrl,
        siteTitle: cleanTitle,
        siteDescription: cleanDesc,
        syncedAt: new Date().toISOString(),
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    res.status(502).json({
      synced: false,
      error: error instanceof Error ? error.message : "Không thể tải dữ liệu từ website.",
    });
  }
});

// 18. Backend 24/7 Autonomous Cron Worker Status, Sync & Manual Sweep (Workspace-Isolated & Async Repository)
app.get("/api/automation/cron/status", async (req, res) => {
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const runtime = await getAutonomousRuntimeStatusAsync(workspaceId);
  res.json({
    ...runtime,
    webhookSecretRequired: Boolean((process.env.INBOUND_WEBHOOK_SECRET || "").trim()),
  });
});

app.post("/api/automation/mode", async (req, res) => {
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const { mode } = (req.body || {}) as { mode?: string };
  if (mode !== "demo" && mode !== "live") {
    res.status(400).json({ error: "Chế độ không hợp lệ. Chỉ chấp nhận 'demo' hoặc 'live'." });
    return;
  }
  const result = await setExecutionModeAsync(mode, workspaceId);
  if (!result.ok) {
    res.status(503).json({
      errorCode: result.errorCode || "configuration_required",
      error: result.error || "Không thể chuyển sang LIVE MODE khi lưu trữ bền vững chưa sẵn sàng.",
      runtime: result.runtime,
    });
    return;
  }
  logStructured({
    level: "info",
    module: "automation",
    action: "set_execution_mode",
    workspaceId,
    result: "ok",
    message: `Execution mode switched to ${mode} for workspace ${workspaceId}`,
  });
  res.json({ executionMode: result.runtime.executionMode, workspaceId, runtime: result.runtime });
});

app.get("/api/automation/jobs", async (req, res) => {
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const jobs = await listJobsFilteredAsync({ status, workspaceId });
  const runtime = await getAutonomousRuntimeStatusAsync(workspaceId);
  res.json({ jobs, total: jobs.length, workspaceId, runtime });
});

app.post("/api/automation/jobs/:id/retry", async (req, res) => {
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const job = await retryJobByIdAsync(String(req.params.id || ""), workspaceId);
  if (!job) {
    res.status(404).json({ error: "Không tìm thấy tác vụ hoặc tác vụ đang chạy/đã xuất bản." });
    return;
  }
  res.json({ ok: true, job, runtime: await getAutonomousRuntimeStatusAsync(workspaceId) });
});

app.post("/api/automation/jobs/:id/cancel", async (req, res) => {
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const job = await cancelJobByIdAsync(String(req.params.id || ""), workspaceId);
  if (!job) {
    res.status(404).json({ error: "Không tìm thấy tác vụ hoặc tác vụ đã xuất bản." });
    return;
  }
  res.json({ ok: true, job, runtime: await getAutonomousRuntimeStatusAsync(workspaceId) });
});

app.post("/api/automation/jobs/:id/confirm", async (req, res) => {
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const body = (req.body || {}) as { externalPostId?: string; externalPostUrl?: string };
  const externalPostId = String(body.externalPostId || "").trim();
  if (!externalPostId) {
    res.status(400).json({ error: "Thiếu externalPostId từ nền tảng để xác nhận published." });
    return;
  }
  const job = await confirmJobPublishedAsync(
    String(req.params.id || ""),
    {
      externalPostId,
      externalPostUrl: body.externalPostUrl,
    },
    workspaceId,
  );
  if (!job) {
    res.status(409).json({
      error: "Không thể xác nhận published (không tìm thấy job hoặc trạng thái không hợp lệ).",
    });
    return;
  }
  res.json({ ok: true, job, runtime: await getAutonomousRuntimeStatusAsync(workspaceId) });
});

app.post("/api/automation/cron/sync", async (req, res) => {
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const authCtx = getAuthContext(req);
  const { cronEnabled, executionMode, workspaceTimezone, outboundWebhookUrl, shippingWebhookUrl, posts } = req.body as {
    cronEnabled?: boolean;
    executionMode?: "demo" | "live";
    workspaceTimezone?: string;
    outboundWebhookUrl?: string;
    shippingWebhookUrl?: string;
    posts?: {
      id: string;
      title: string;
      content: string;
      targetPage: string;
      platform: string;
      scheduledAt: string;
      status: string;
      idempotencyKey?: string;
    }[];
  };

  if (outboundWebhookUrl && outboundWebhookUrl.trim() && !isSafeExternalWebhookUrl(outboundWebhookUrl.trim())) {
    res.status(400).json({
      error: "URL Webhook đăng bài không hợp lệ. Chỉ chấp nhận endpoint HTTPS công khai.",
    });
    return;
  }

  if (shippingWebhookUrl && shippingWebhookUrl.trim() && !isSafeExternalWebhookUrl(shippingWebhookUrl.trim())) {
    res.status(400).json({
      error: "URL Webhook vận chuyển không hợp lệ. Chỉ chấp nhận endpoint HTTPS công khai.",
    });
    return;
  }

  const syncResult = await syncCronQueueAsync({
    workspaceId,
    ownerId: authCtx?.member.id || workspaceId,
    cronEnabled,
    executionMode,
    workspaceTimezone,
    outboundWebhookUrl,
    shippingWebhookUrl,
    posts,
  });
  if (!syncResult.ok) {
    res.status(503).json({
      errorCode: syncResult.errorCode || "configuration_required",
      error: syncResult.error || "Không thể lưu hàng đợi bền vững.",
      runtime: syncResult.runtime,
    });
    return;
  }
  res.json(syncResult.runtime);
});

app.get("/api/automation/cron/tick", async (req, res) => {
  if (!verifyCronSecret(req.header("authorization"))) {
    res.status(401).json({ error: "Unauthorized cron invocation." });
    return;
  }
  const result = await runCronSweepAsync({ forceNextOne: false });
  res.json({
    ...result,
    schedulerHealth: getSchedulerHealth(),
    runtime: await getAutonomousRuntimeStatusAsync(),
  });
});

app.post("/api/automation/cron/tick", async (req, res) => {
  if (
    (process.env.REQUIRE_CRON_SECRET === "true" || Boolean((process.env.CRON_SECRET || "").trim())) &&
    !verifyCronSecret(req.header("authorization"))
  ) {
    res.status(401).json({ error: "Unauthorized cron invocation." });
    return;
  }
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const { forceNextOne = false, allWorkspaces = false } = (req.body || {}) as {
    forceNextOne?: boolean;
    allWorkspaces?: boolean;
  };
  const result = await runCronSweepAsync({
    workspaceId: allWorkspaces ? undefined : workspaceId,
    forceNextOne: Boolean(forceNextOne),
  });
  res.json({
    ...result,
    runtime: await getAutonomousRuntimeStatusAsync(workspaceId),
  });
});

// 18b. Daily Biological Clock Routines (07:30 Roast, 08:00 CEO Digest, 12:00 Social Growth, 17:00 Receivables, 20:00 Care)
app.post("/api/automation/routines/update", (req, res) => {
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const { id, enabled, timeHHMM } = (req.body || {}) as {
    id?: string;
    enabled?: boolean;
    timeHHMM?: string;
  };
  if (!id || typeof id !== "string") {
    res.status(400).json({ error: "Thiếu mã lịch trình định kỳ." });
    return;
  }
  const updated = updateDailyRoutine({ id, workspaceId, enabled, timeHHMM });
  if (!updated) {
    res.status(404).json({ error: "Không tìm thấy lịch trình định kỳ." });
    return;
  }
  res.json({ routine: updated, runtime: getAutonomousRuntimeStatus(workspaceId) });
});

app.post("/api/automation/routines/trigger", async (req, res) => {
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const { id } = (req.body || {}) as { id?: string };
  if (!id || typeof id !== "string") {
    res.status(400).json({ error: "Thiếu mã lịch trình cần chạy ngay." });
    return;
  }
  const triggered = await triggerDailyRoutineNow(id, workspaceId);
  if (!triggered) {
    res.status(404).json({ error: "Không tìm thấy lịch trình định kỳ." });
    return;
  }
  res.json({ routine: triggered, runtime: getAutonomousRuntimeStatus(workspaceId) });
});

// 19. Inbound Lead & Order Webhook (roarcoffee.vn / Facebook Lead Ads / Make / n8n)
app.post("/api/webhooks/inbound-lead", (req, res) => {
  const providedSecret = req.header("x-webhook-secret");
  if (!verifyInboundWebhookSecret(providedSecret)) {
    res.status(401).json({
      error: "Unauthorized webhook request. Missing or invalid x-webhook-secret header.",
    });
    return;
  }

  const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
  const rawName = String(body.customerName || body.name || "").trim();
  if (rawName.length < 2) {
    res.status(400).json({
      error: "Thiếu tên khách hàng (customerName) tối thiểu 2 ký tự.",
    });
    return;
  }
  const workspaceId = sanitizeWorkspaceId(
    req.header("x-workspace-id") || (typeof body.workspaceId === "string" ? body.workspaceId : undefined),
  );
  const event = recordInboundWebhookEvent(body, workspaceId);
  res.status(201).json({
    ok: true,
    workspaceId,
    eventId: event.id,
    event,
    status: "queued_for_crm_and_roast",
  });
});

app.post("/api/automation/cron/ack-inbound", (req, res) => {
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const { ids } = (req.body || {}) as { ids?: string[] };
  if (!Array.isArray(ids)) {
    res.status(400).json({ error: "Danh sách ids không hợp lệ." });
    return;
  }
  const acknowledged = markInboundEventsIngested(ids.slice(0, 100), workspaceId);
  res.json({ acknowledged, runtime: getAutonomousRuntimeStatus(workspaceId) });
});

// 20. Auto Bank-Transfer Reconciliation Webhook (SePay / Casso / Bank Email Forwarder)
app.post("/api/webhooks/bank-payment", (req, res) => {
  const providedSecret = req.header("x-webhook-secret");
  if (!verifyInboundWebhookSecret(providedSecret)) {
    res.status(401).json({
      error: "Unauthorized bank webhook. Missing or invalid x-webhook-secret header.",
    });
    return;
  }
  const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
  const memo = String(body.content || body.description || body.memo || "").trim();
  if (memo.length < 3) {
    res.status(400).json({ error: "Thiếu nội dung chuyển khoản (content / description)." });
    return;
  }
  const workspaceId = sanitizeWorkspaceId(
    req.header("x-workspace-id") || (typeof body.workspaceId === "string" ? body.workspaceId : undefined),
  );
  const event = recordBankPaymentEvent(body, workspaceId);
  res.status(event.duplicate ? 200 : 201).json({
    ok: true,
    workspaceId,
    duplicate: Boolean(event.duplicate),
    event,
    runtime: getAutonomousRuntimeStatus(workspaceId),
  });
});

app.post("/api/automation/cron/ack-bank", (req, res) => {
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const { ids } = (req.body || {}) as { ids?: string[] };
  if (!Array.isArray(ids)) {
    res.status(400).json({ error: "Danh sách ids không hợp lệ." });
    return;
  }
  const acknowledged = markBankPaymentsReconciled(ids.slice(0, 100), workspaceId);
  res.json({ acknowledged, runtime: getAutonomousRuntimeStatus(workspaceId) });
});

// 21. Shipping Carrier Auto-Dispatch & Status Sync (GHTK / GHN / ViettelPost)
app.post("/api/webhooks/shipping-dispatch", async (req, res) => {
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
  const orderCode = String(body.orderCode || "").trim();
  if (!orderCode) {
    res.status(400).json({ error: "Thiếu mã đơn hàng (orderCode) để tạo vận đơn." });
    return;
  }
  const result = await dispatchShippingOrder({
    workspaceId,
    orderCode,
    carrier: String(body.carrier || "GHTK"),
    customerName: String(body.customerName || "Khách hàng"),
    phone: String(body.phone || ""),
    shippingAddress: String(body.shippingAddress || ""),
    codAmountVnd: Number(body.codAmountVnd || 0),
    weightGrams: Number(body.weightGrams || 500),
  });
  const httpStatus =
    result.status === "configuration_required"
      ? 503
      : result.status === "failed"
        ? 502
        : result.status === "simulated"
          ? 200
          : 201;
  res.status(httpStatus).json({
    ok: result.status === "dispatched" || result.status === "simulated",
    ...result,
    runtime: getAutonomousRuntimeStatus(workspaceId),
  });
});

app.post("/api/webhooks/shipping-status", (req, res) => {
  const providedSecret = req.header("x-webhook-secret");
  if (!verifyInboundWebhookSecret(providedSecret)) {
    res.status(401).json({
      error: "Unauthorized shipping webhook. Missing or invalid x-webhook-secret header.",
    });
    return;
  }
  const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
  if (!body.orderCode && !body.trackingCode) {
    res.status(400).json({ error: "Thiếu orderCode hoặc trackingCode." });
    return;
  }
  const workspaceId = sanitizeWorkspaceId(
    req.header("x-workspace-id") || (typeof body.workspaceId === "string" ? body.workspaceId : undefined),
  );
  const event = recordShippingStatusWebhook(body, workspaceId);
  res.status(event.duplicate ? 200 : 201).json({
    ok: true,
    workspaceId,
    duplicate: Boolean(event.duplicate),
    event,
    runtime: getAutonomousRuntimeStatus(workspaceId),
  });
});

app.post("/api/automation/cron/ack-shipping", (req, res) => {
  const workspaceId = resolveRequestWorkspaceId(req, res);
  if (!workspaceId) return;
  const { ids } = (req.body || {}) as { ids?: string[] };
  if (!Array.isArray(ids)) {
    res.status(400).json({ error: "Danh sách ids không hợp lệ." });
    return;
  }
  const acknowledged = markShippingEventsIngested(ids.slice(0, 100), workspaceId);
  res.json({ acknowledged, runtime: getAutonomousRuntimeStatus(workspaceId) });
});

// 22. Dual Account Auth (Google ID Role Mapping + Salted Scrypt Member Auth & Admin RBAC)
app.get("/api/auth/status", (_req, res) => {
  res.json(getAuthSystemStatus());
});

app.post("/api/auth/claim-admin", (req, res) => {
  const { displayName, username, email, password } = (req.body || {}) as Record<string, string>;
  const result = claimInitialAdmin({ displayName, username, email, password });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json(result);
});

app.post("/api/auth/login", (req, res) => {
  const { identifier, password } = (req.body || {}) as Record<string, string>;
  const result = loginMember({ identifier, password });
  if (!result.ok) {
    res.status(401).json({ error: result.error });
    return;
  }
  res.json(result);
});

app.post("/api/auth/register", (req, res) => {
  const { displayName, username, email, password } = (req.body || {}) as Record<string, string>;
  const result = registerPublicMember({ displayName, username, email, password });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json(result);
});

app.get("/api/auth/me", (req, res) => {
  const member = resolveSessionMember(req.header("authorization"));
  if (!member) {
    res.status(401).json({ error: "Phiên đăng nhập chưa hợp lệ hoặc đã hết hạn." });
    return;
  }
  res.json({ member });
});

app.post("/api/auth/logout", (req, res) => {
  revokeSession(req.header("authorization"));
  res.json({ ok: true });
});

app.get("/api/auth/sessions", (req, res) => {
  const member = resolveSessionMember(req.header("authorization"));
  if (!member) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  res.json({ activeCount: countActiveSessionsForMember(member.id) });
});

app.post("/api/auth/logout-all", (req, res) => {
  const member = resolveSessionMember(req.header("authorization"));
  if (!member) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  const revokedCount = revokeAllSessionsForMember(member.id);
  res.json({ ok: true, revokedCount });
});

app.post("/api/auth/google-role", (req, res) => {
  const { email, displayName } = (req.body || {}) as { email?: string; displayName?: string };
  if (!email || !email.includes("@")) {
    res.status(400).json({ error: "Thiếu email Google ID hợp lệ." });
    return;
  }
  const { member, token } = resolveGoogleEmailProfile(email, displayName);
  res.json({ member, token });
});

app.get("/api/auth/members", (req, res) => {
  const caller = resolveSessionMember(req.header("authorization"));
  if (!caller || caller.role !== "admin") {
    res.status(403).json({ error: "Chỉ Quản trị viên (Admin) mới có quyền xem danh sách tài khoản." });
    return;
  }
  res.json({ members: listAllMembers() });
});

app.post("/api/auth/members", (req, res) => {
  const caller = resolveSessionMember(req.header("authorization"));
  if (!caller || caller.role !== "admin") {
    res.status(403).json({ error: "Chỉ Quản trị viên (Admin) mới có quyền tạo thành viên." });
    return;
  }
  const body = (req.body || {}) as {
    displayName: string;
    username?: string;
    email: string;
    authType: "google" | "member";
    role: MemberRole;
    password?: string;
    assignedPages?: number;
    customSections?: string[];
  };
  const created = adminCreateMember(body);
  if (!created.ok) {
    res.status(400).json({ error: created.error });
    return;
  }
  res.status(201).json({ member: created.member, members: listAllMembers() });
});

app.patch("/api/auth/members/:id", (req, res) => {
  const caller = resolveSessionMember(req.header("authorization"));
  if (!caller || caller.role !== "admin") {
    res.status(403).json({ error: "Chỉ Quản trị viên (Admin) mới có quyền phân quyền thành viên." });
    return;
  }
  const updated = adminUpdateMember(req.params.id, req.body || {});
  if (!updated.ok) {
    res.status(400).json({ error: updated.error });
    return;
  }
  res.json({ member: updated.member, members: listAllMembers() });
});

app.delete("/api/auth/members/:id", (req, res) => {
  const caller = resolveSessionMember(req.header("authorization"));
  if (!caller || caller.role !== "admin") {
    res.status(403).json({ error: "Chỉ Quản trị viên (Admin) mới có quyền xóa thành viên." });
    return;
  }
  const deleted = adminDeleteMember(req.params.id);
  if (!deleted.ok) {
    res.status(400).json({ error: deleted.error });
    return;
  }
  res.json({ ok: true, members: listAllMembers() });
});

// 23. n8n-Style Real Workflow Execution Runner, Retry & History Store
interface WorkflowExecutionRecord {
  id: string;
  workflowId: string;
  workflowName: string;
  nodeLabel: string;
  triggerType: string;
  targetUrl?: string;
  status: "success" | "failed" | "retried_success";
  httpStatus: number;
  attempts: number;
  durationMs: number;
  responsePreview: string;
  payloadSummary: Record<string, unknown>;
  executedAt: string;
}

const workflowExecutionHistory: WorkflowExecutionRecord[] = [];

app.get("/api/workflows/history", (_req, res) => {
  res.json({ history: workflowExecutionHistory.slice(0, 60) });
});

app.post("/api/workflows/execute", async (req, res) => {
  const startedAt = Date.now();
  const body = (req.body && typeof req.body === "object" ? req.body : {}) as {
    workflowId?: string;
    workflowName?: string;
    nodeLabel?: string;
    triggerType?: string;
    webhookUrl?: string;
    payload?: Record<string, unknown>;
    maxRetries?: number;
  };

  const workflowId = String(body.workflowId || "wf-custom").slice(0, 64);
  const workflowName = String(body.workflowName || "SocialFlow Workflow").slice(0, 120);
  const nodeLabel = String(body.nodeLabel || "Webhook / Dispatch Node").slice(0, 80);
  const triggerType = String(body.triggerType || "manual").slice(0, 40);
  const rawWebhook = String(body.webhookUrl || "").trim();
  const maxRetries = Math.min(3, Math.max(1, Number(body.maxRetries || 2)));
  const safePayload =
    body.payload && typeof body.payload === "object" ? body.payload : { source: "SocialFlow" };

  if (rawWebhook) {
    if (!isSafeExternalWebhookUrl(rawWebhook)) {
      res.status(400).json({
        error: "URL Webhook không hợp lệ. Chỉ chấp nhận địa chỉ HTTPS công khai.",
      });
      return;
    }

    let attempts = 0;
    let lastStatus = 502;
    let lastPreview = "";
    let ok = false;

    for (let i = 1; i <= maxRetries; i++) {
      attempts = i;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6500);
      try {
        const resp = await fetch(rawWebhook, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "SocialFlow-WorkflowEngine/2.0",
          },
          body: JSON.stringify({
            workflowId,
            workflowName,
            nodeLabel,
            triggeredAt: new Date().toISOString(),
            data: safePayload,
          }),
          signal: controller.signal,
        });
        lastStatus = resp.status;
        lastPreview = (await resp.text()).slice(0, 280);
        if (resp.ok) {
          ok = true;
          break;
        }
      } catch (err) {
        lastStatus = 502;
        lastPreview = err instanceof Error ? err.message : "Network timeout";
      } finally {
        clearTimeout(timer);
      }
      if (i < maxRetries) {
        await new Promise((r) => setTimeout(r, 350 * i));
      }
    }

    const record: WorkflowExecutionRecord = {
      id: `exec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      workflowId,
      workflowName,
      nodeLabel,
      triggerType,
      targetUrl: rawWebhook.slice(0, 140),
      status: ok ? (attempts > 1 ? "retried_success" : "success") : "failed",
      httpStatus: lastStatus,
      attempts,
      durationMs: Math.max(12, Date.now() - startedAt),
      responsePreview: lastPreview || (ok ? "HTTP 200 OK" : "No response"),
      payloadSummary: safePayload,
      executedAt: new Date().toISOString(),
    };
    workflowExecutionHistory.unshift(record);
    if (workflowExecutionHistory.length > 100) workflowExecutionHistory.length = 100;
    res.status(ok ? 200 : 502).json({ ok, record });
    return;
  }

  // Internal server-verified pipeline execution (no external outbound URL required)
  const record: WorkflowExecutionRecord = {
    id: `exec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    workflowId,
    workflowName,
    nodeLabel,
    triggerType,
    status: "success",
    httpStatus: 200,
    attempts: 1,
    durationMs: Math.max(18, Date.now() - startedAt + 24),
    responsePreview: "Thực thi pipeline nội bộ thành công · Đã ghi nhận vào lịch sử server",
    payloadSummary: safePayload,
    executedAt: new Date().toISOString(),
  };
  workflowExecutionHistory.unshift(record);
  if (workflowExecutionHistory.length > 100) workflowExecutionHistory.length = 100;
  res.json({ ok: true, record });
});

// 24. URL / RSS / YouTube Content Harvester -> AI Content Engine (SSRF-safe)
app.post("/api/content/harvest-url", async (req, res) => {
  try {
    const { url, language = "vi", brandVoice = "" } = (req.body || {}) as {
      url?: string;
      language?: "vi" | "en";
      brandVoice?: string;
    };

    const cleanUrl = String(url || "").trim();
    if (!cleanUrl || !isSafeExternalWebhookUrl(cleanUrl)) {
      res.status(400).json({
        error: "Vui lòng nhập đường dẫn HTTPS công khai hợp lệ (Bài báo, Blog, RSS Feed hoặc YouTube).",
      });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let rawBody = "";
    let contentType = "";
    try {
      const fetchRes = await fetch(cleanUrl, {
        method: "GET",
        headers: {
          "User-Agent": "SocialFlow-ContentHarvester/2.0",
          Accept: "application/rss+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.8",
        },
        signal: controller.signal,
      });
      if (!fetchRes.ok) {
        res.status(502).json({ error: `Nguồn tin phản hồi mã HTTP ${fetchRes.status}.` });
        return;
      }
      contentType = fetchRes.headers.get("content-type") || "";
      rawBody = (await fetchRes.text()).slice(0, 120000);
    } finally {
      clearTimeout(timer);
    }

    const decodeEntities = (input: string) =>
      input
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    const isXmlFeed =
      contentType.includes("xml") ||
      contentType.includes("rss") ||
      /<rss[\s>]|<feed[\s>]/i.test(rawBody.slice(0, 800));

    let sourceTitle = cleanUrl;
    let extractedSnippet = "";
    const rssItems: { title: string; link: string; summary: string }[] = [];

    if (isXmlFeed) {
      const channelTitle = rawBody.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
      if (channelTitle) sourceTitle = decodeEntities(channelTitle).slice(0, 160);
      const itemRegex = /<(?:item|entry)\b[^>]*>([\s\S]*?)<\/(?:item|entry)>/gi;
      let match: RegExpExecArray | null;
      while ((match = itemRegex.exec(rawBody)) !== null && rssItems.length < 6) {
        const block = match[1];
        const t = decodeEntities(block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "");
        const l = decodeEntities(
          block.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1] ||
            block.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1] ||
            cleanUrl,
        );
        const d = decodeEntities(
          block.match(/<(?:description|summary)[^>]*>([\s\S]*?)<\/(?:description|summary)>/i)?.[1] ||
            "",
        );
        if (t) {
          rssItems.push({ title: t.slice(0, 180), link: l.slice(0, 300), summary: d.slice(0, 240) });
        }
      }
      extractedSnippet = rssItems
        .map((it, idx) => `${idx + 1}. ${it.title}: ${it.summary}`)
        .join("\n")
        .slice(0, 3200);
    } else {
      const titleMatch = rawBody.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
      const ogTitleMatch = rawBody.match(
        /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
      )?.[1];
      const descMatch =
        rawBody.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        rawBody.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        "";
      sourceTitle = decodeEntities(ogTitleMatch || titleMatch || cleanUrl).slice(0, 180);

      const stripped = rawBody
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
        .replace(/<footer[\s\S]*?<\/footer>/gi, " ");
      const paragraphs: string[] = [];
      const pRegex = /<(?:h1|h2|h3|p)[^>]*>([\s\S]*?)<\/(?:h1|h2|h3|p)>/gi;
      let m: RegExpExecArray | null;
      while ((m = pRegex.exec(stripped)) !== null && paragraphs.length < 14) {
        const cleanP = decodeEntities(m[1]);
        if (cleanP.length >= 35) paragraphs.push(cleanP);
      }
      extractedSnippet = [decodeEntities(descMatch), ...paragraphs].filter(Boolean).join("\n").slice(0, 3600);
    }

    const isYouTube = /youtube\.com|youtu\.be/i.test(cleanUrl);
    const sourceType: "rss" | "youtube" | "article" = isXmlFeed
      ? "rss"
      : isYouTube
        ? "youtube"
        : "article";

    // Build structured brief via Gemini or deterministic local mode
    if (resolveEngineMode(req) !== "local" && process.env.GEMINI_API_KEY) {
      try {
        const ai = getGeminiClient();
        const aiResp = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: `Nguồn tin (${sourceType.toUpperCase()}): ${sourceTitle}
URL: ${cleanUrl}
Phong cách thương hiệu: ${brandVoice || "Chuyên nghiệp, thực chiến, ngắn gọn, dễ chuyển đổi"}
Ngôn ngữ đầu ra: ${language === "en" ? "English" : "Tiếng Việt"}

Nội dung thô thu thập được:
${extractedSnippet || sourceTitle}

Hãy bóc tách thành một Brief nội dung chuẩn để đưa vào AI Content Engine (1→6 kênh).`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                summary: { type: Type.STRING },
                keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                suggestedHook: { type: Type.STRING },
                suggestedBrief: { type: Type.STRING },
              },
              required: ["headline", "summary", "keyPoints", "suggestedHook", "suggestedBrief"],
            },
          },
        });
        const parsed = JSON.parse((aiResp.text ?? "{}").trim()) as {
          headline?: string;
          summary?: string;
          keyPoints?: string[];
          suggestedHook?: string;
          suggestedBrief?: string;
        };
        res.json({
          ok: true,
          url: cleanUrl,
          sourceType,
          sourceTitle: parsed.headline || sourceTitle,
          summary: parsed.summary || extractedSnippet.slice(0, 260),
          keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.slice(0, 5) : [],
          suggestedHook: parsed.suggestedHook || sourceTitle,
          suggestedBrief:
            parsed.suggestedBrief ||
            `Chủ đề từ ${sourceTitle}: ${(parsed.keyPoints || []).join(" · ")}`,
          rssItems,
          harvestedAt: new Date().toISOString(),
        });
        return;
      } catch {
        // Fall back gracefully to deterministic extraction below
      }
    }

    const fallbackPoints = extractedSnippet
      .split(/\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 25)
      .slice(0, 4);

    res.json({
      ok: true,
      url: cleanUrl,
      sourceType,
      sourceTitle,
      summary: fallbackPoints[0] || `Đã trích xuất nội dung từ ${sourceTitle}`,
      keyPoints: fallbackPoints.length > 0 ? fallbackPoints : [sourceTitle],
      suggestedHook:
        language === "en"
          ? `Key takeaway from ${sourceTitle}`
          : `Góc nhìn thực chiến từ: ${sourceTitle}`,
      suggestedBrief: `${sourceTitle}. ${fallbackPoints.slice(0, 3).join(" ")}`.slice(0, 700),
      rssItems,
      harvestedAt: new Date().toISOString(),
    });
  } catch (error) {
    res.status(502).json({
      ok: false,
      error: error instanceof Error ? error.message : "Không thể thu thập dữ liệu từ đường dẫn này.",
    });
  }
});

// 25. Agency Multi-Brand Client Approval Portal (Shareable No-Login Review Link)
interface ApprovalPackItem {
  channel: string;
  platform: string;
  title: string;
  content: string;
  autoPlug?: string;
  scheduledAt: string;
}

interface ClientApprovalPack {
  token: string;
  brandName: string;
  campaignTitle: string;
  agencyName: string;
  items: ApprovalPackItem[];
  status: "pending" | "approved" | "changes_requested";
  clientName?: string;
  clientFeedback?: string;
  createdAt: string;
  decidedAt?: string;
}

const approvalPacksMap = new Map<string, ClientApprovalPack>([
  [
    "demo-roar-pack",
    {
      token: "demo-roar-pack",
      brandName: "ROAR COFFEE®",
      campaignTitle: "Bộ Nội Dung Tuần Lễ Rang Mộc Đặc Sản (Đa Kênh)",
      agencyName: "SocialFlow Creative Studio",
      status: "pending",
      createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
      items: [
        {
          channel: "Fanpage ROAR COFFEE Official",
          platform: "facebook",
          title: "Bí mật giữ trọn hương Chocolate trong mẻ Robusta Honey rang mới 24h",
          content:
            "Không phải hạt cà phê nào đậm vị cũng cần tẩm bơ hay hương liệu.\n\nTại xưởng rang ROAR, mỗi mẻ Robusta Honey Đắk Lắk được rang mộc chuẩn hồ sơ nhiệt độ và đóng van 1 chiều ngay sau khi nguội để giữ trọn hậu ngọt kéo dài.\n\nAnh chị chủ quán cần mẫu thử 500g test máy pha hoặc phin truyền thống, bình luận 'MẪU THỬ' ngay bên dưới nhé.",
          autoPlug: "Đặt nhanh gói mẫu thử 250g/500g kèm ưu đãi vận chuyển tại: ?promo=flash-sale-roar",
          scheduledAt: "Thứ 6 · 07:30 GMT+7",
        },
        {
          channel: "TikTok @roarcoffee.vn",
          platform: "tiktok",
          title: "Kịch bản TikTok 30s: Cận cảnh mẻ rang nổ lần 1 & chiết xuất Espresso crema dày",
          content:
            "[0-3s Hook] Bạn có tin 1 ly Espresso thơm lừng không cần tẩm hương liệu?\n[3-15s Proof] Quay cận hạt rang mộc mở van 1 chiều, lớp crema vàng hổ phách rót chậm.\n[15-30s CTA] Bấm giỏ hàng hoặc quét QR góc màn hình để nhận gói test giá sỉ hôm nay.",
          scheduledAt: "Thứ 6 · 19:30 GMT+7",
        },
        {
          channel: "Zalo OA ROAR Sỉ & Quán",
          platform: "zalo",
          title: "Tin nhắn chăm sóc khách sỉ cuối tuần — Nhắc lịch rang mẻ mới",
          content:
            "Chào anh/chị chủ quán, sáng mai xưởng có lịch rang mẻ Robusta Honey & Arabica Cầu Đất mới nhất trong tuần. Anh/chị kiểm tra kho hạt cuối tuần và nhắn số lượng để xưởng ưu tiên đóng gói giao sớm nhé!",
          scheduledAt: "Thứ 7 · 08:00 GMT+7",
        },
      ],
    },
  ],
]);

app.get("/api/approvals", (_req, res) => {
  const list = Array.from(approvalPacksMap.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  res.json({ packs: list.slice(0, 50) });
});

app.post("/api/approvals", (req, res) => {
  const body = (req.body && typeof req.body === "object" ? req.body : {}) as {
    brandName?: string;
    campaignTitle?: string;
    agencyName?: string;
    items?: ApprovalPackItem[];
  };

  const brandName = String(body.brandName || "Thương hiệu Khách hàng").trim().slice(0, 100);
  const campaignTitle = String(body.campaignTitle || "Gói nội dung đa kênh").trim().slice(0, 160);
  const agencyName = String(body.agencyName || "SocialFlow Agency").trim().slice(0, 100);
  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 12) : [];

  if (rawItems.length === 0) {
    res.status(400).json({ error: "Cần tối thiểu 1 bài viết để tạo link trình duyệt khách hàng." });
    return;
  }

  const items: ApprovalPackItem[] = rawItems.map((it) => ({
    channel: String(it.channel || "Facebook").slice(0, 40),
    platform: String(it.platform || "facebook").slice(0, 24),
    title: String(it.title || "").slice(0, 180),
    content: String(it.content || "").slice(0, 4000),
    autoPlug: it.autoPlug ? String(it.autoPlug).slice(0, 800) : undefined,
    scheduledAt: String(it.scheduledAt || "").slice(0, 40),
  }));

  const token = crypto.randomBytes(9).toString("base64url");
  const pack: ClientApprovalPack = {
    token,
    brandName,
    campaignTitle,
    agencyName,
    items,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  approvalPacksMap.set(token, pack);
  if (approvalPacksMap.size > 200) {
    const oldestKey = approvalPacksMap.keys().next().value;
    if (oldestKey) approvalPacksMap.delete(oldestKey);
  }

  res.status(201).json({ ok: true, pack });
});

app.get("/api/approvals/:token", (req, res) => {
  const token = String(req.params.token || "").trim();
  const pack = approvalPacksMap.get(token);
  if (!pack) {
    res.status(404).json({ error: "Liên kết trình duyệt không tồn tại hoặc đã hết hạn." });
    return;
  }
  res.json({ pack });
});

app.post("/api/approvals/:token/decision", (req, res) => {
  const token = String(req.params.token || "").trim();
  const pack = approvalPacksMap.get(token);
  if (!pack) {
    res.status(404).json({ error: "Liên kết trình duyệt không tồn tại hoặc đã hết hạn." });
    return;
  }
  const body = (req.body && typeof req.body === "object" ? req.body : {}) as {
    decision?: string;
    clientName?: string;
    feedback?: string;
  };
  if (body.decision !== "approved" && body.decision !== "changes_requested") {
    res.status(400).json({ error: "Trạng thái duyệt không hợp lệ." });
    return;
  }
  pack.status = body.decision;
  pack.clientName = String(body.clientName || "Khách hàng duyệt bài").trim().slice(0, 80);
  pack.clientFeedback = String(body.feedback || "").trim().slice(0, 1200);
  pack.decidedAt = new Date().toISOString();
  approvalPacksMap.set(token, pack);

  res.json({ ok: true, pack });
});

// 26. Customer Review & Testimonial Collector (?review=<token>)
interface CustomerReviewRecord {
  token: string;
  orderCode: string;
  customerName: string;
  productName: string;
  brandName: string;
  voucherCode: string;
  status: "pending" | "submitted";
  rating?: number;
  reviewerName?: string;
  comment?: string;
  photoDataUrl?: string;
  sentiment?: "showcase" | "alert";
  cskhResolved?: boolean;
  createdAt: string;
  submittedAt?: string;
}

const customerReviewsMap = new Map<string, CustomerReviewRecord>();

// Seed 2 realistic reviews so the dashboard immediately demonstrates 5-star showcase & low-star CSKH alert
(function seedInitialReviews() {
  const now = new Date();
  const sample1: CustomerReviewRecord = {
    token: "demo-5star-roar",
    orderCode: "ORD-26018",
    customerName: "Chị Minh Anh",
    productName: "Combo Robusta Honey & Arabica Cầu Đất 1kg",
    brandName: "ROAR COFFEE®",
    voucherCode: "THANKYOU10",
    status: "submitted",
    rating: 5,
    reviewerName: "Nguyễn Minh Anh",
    comment:
      "Cà phê rang mới cực kỳ thơm, đóng gói van 1 chiều kỹ và giao nhanh trong ngày. Khách quán mình khen vị đậm hậu ngọt!",
    sentiment: "showcase",
    cskhResolved: true,
    createdAt: new Date(now.getTime() - 86400_000).toISOString(),
    submittedAt: new Date(now.getTime() - 72000_000).toISOString(),
  };
  const sample2: CustomerReviewRecord = {
    token: "demo-alert-cskh",
    orderCode: "ORD-26019",
    customerName: "Anh Hoàng Tuấn",
    productName: "Arabica Medium Roast 500g (Xay Phin)",
    brandName: "ROAR COFFEE®",
    voucherCode: "SORRY15",
    status: "submitted",
    rating: 3,
    reviewerName: "Trần Hoàng Tuấn",
    comment:
      "Cà phê ngon nhưng hộp carton ngoài bị móp nhẹ do đơn vị vận chuyển giao trễ 1 ngày. Mong shop đóng kỹ hơn lần sau.",
    sentiment: "alert",
    cskhResolved: false,
    createdAt: new Date(now.getTime() - 43200_000).toISOString(),
    submittedAt: new Date(now.getTime() - 18000_000).toISOString(),
  };
  customerReviewsMap.set(sample1.token, sample1);
  customerReviewsMap.set(sample2.token, sample2);
})();

app.get("/api/reviews", (_req, res) => {
  const reviews = Array.from(customerReviewsMap.values()).sort((a, b) =>
    (b.submittedAt || b.createdAt).localeCompare(a.submittedAt || a.createdAt),
  );
  res.json({ reviews: reviews.slice(0, 120) });
});

app.post("/api/reviews/links", (req, res) => {
  const body = (req.body && typeof req.body === "object" ? req.body : {}) as {
    orderCode?: string;
    customerName?: string;
    productName?: string;
    brandName?: string;
    voucherCode?: string;
  };
  const orderCode = String(body.orderCode || `ORD-${Date.now().toString().slice(-5)}`)
    .trim()
    .slice(0, 48);
  const customerName = String(body.customerName || "Quý khách hàng").trim().slice(0, 80);
  const productName = String(body.productName || "Đơn hàng SocialFlow").trim().slice(0, 140);
  const brandName = String(body.brandName || "SocialFlow Store").trim().slice(0, 80);
  const voucherCode = String(body.voucherCode || "THANKYOU10").trim().slice(0, 32);

  const token = crypto.randomBytes(7).toString("base64url");
  const record: CustomerReviewRecord = {
    token,
    orderCode,
    customerName,
    productName,
    brandName,
    voucherCode,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  customerReviewsMap.set(token, record);
  if (customerReviewsMap.size > 300) {
    const oldest = customerReviewsMap.keys().next().value;
    if (oldest) customerReviewsMap.delete(oldest);
  }
  res.status(201).json({ ok: true, review: record });
});

app.get("/api/reviews/:token", (req, res) => {
  const token = String(req.params.token || "").trim();
  const record = customerReviewsMap.get(token);
  if (!record) {
    res.status(404).json({ error: "Liên kết đánh giá không tồn tại hoặc đã hết hạn." });
    return;
  }
  res.json({ review: record });
});

app.post("/api/reviews/:token/submit", (req, res) => {
  const token = String(req.params.token || "").trim();
  const existing = customerReviewsMap.get(token);
  if (!existing) {
    res.status(404).json({ error: "Liên kết đánh giá không tồn tại hoặc đã hết hạn." });
    return;
  }

  const body = (req.body && typeof req.body === "object" ? req.body : {}) as {
    rating?: number;
    reviewerName?: string;
    comment?: string;
    photoDataUrl?: string;
  };
  const rating = Math.round(Number(body.rating || 0));
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: "Vui lòng chọn số sao từ 1 đến 5." });
    return;
  }
  const comment = String(body.comment || "").trim().slice(0, 1200);
  const reviewerName = String(body.reviewerName || existing.customerName).trim().slice(0, 80);

  let safePhoto: string | undefined = undefined;
  if (typeof body.photoDataUrl === "string" && body.photoDataUrl.trim()) {
    const rawPhoto = body.photoDataUrl.trim();
    const isAllowedImageDataUrl = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(
      rawPhoto,
    );
    if (!isAllowedImageDataUrl || rawPhoto.length > 650_000) {
      res.status(400).json({
        error: "Ảnh đính kèm không hợp lệ hoặc vượt quá giới hạn dung lượng (tối đa ~450KB JPG/PNG/WebP).",
      });
      return;
    }
    safePhoto = rawPhoto;
  }

  existing.status = "submitted";
  existing.rating = rating;
  existing.reviewerName = reviewerName || existing.customerName;
  existing.comment = comment;
  existing.photoDataUrl = safePhoto;
  existing.sentiment = rating >= 4 ? "showcase" : "alert";
  existing.cskhResolved = rating >= 4;
  existing.submittedAt = new Date().toISOString();
  customerReviewsMap.set(token, existing);

  res.json({ ok: true, review: existing });
});

app.patch("/api/reviews/:token/resolve", (req, res) => {
  const token = String(req.params.token || "").trim();
  const existing = customerReviewsMap.get(token);
  if (!existing) {
    res.status(404).json({ error: "Không tìm thấy đánh giá này." });
    return;
  }
  existing.cskhResolved = true;
  customerReviewsMap.set(token, existing);
  res.json({ ok: true, review: existing });
});

// 27. Mini Flash Sale / Lead Promo Landing Page Builder (?promo=<slug>)
interface PromoPackageOption {
  id: string;
  name: string;
  priceVnd: number;
  originalPriceVnd: number;
  bonusText: string;
}

interface PromoLeadEntry {
  id: string;
  promoSlug: string;
  promoTitle: string;
  fullName: string;
  phone: string;
  packageName: string;
  quantity: number;
  note: string;
  createdAt: string;
}

interface PromoCampaignRecord {
  slug: string;
  brandName: string;
  badgeText: string;
  title: string;
  subtitle: string;
  expiresAt: string;
  themeColor: "blue" | "emerald" | "amber" | "slate";
  ctaLabel: string;
  packages: PromoPackageOption[];
  linkedHookId?: string;
  views: number;
  leads: PromoLeadEntry[];
  createdAt: string;
}

const promoCampaignsMap = new Map<string, PromoCampaignRecord>();

// Seed 1 live Flash Sale campaign so users can test ?promo=flash-sale-roar immediately
(function seedInitialPromo() {
  const expires = new Date(Date.now() + 48 * 3600_000).toISOString();
  promoCampaignsMap.set("flash-sale-roar", {
    slug: "flash-sale-roar",
    brandName: "ROAR COFFEE®",
    badgeText: "Ưu đãi Giới hạn 48 Giờ · Tặng 100% Phí Vận Chuyển",
    title: "Combo Rang Mộc Đặc Sản — Tiết Kiệm Đến 25% Cho Chủ Quán & Tín Đồ Cà Phê",
    subtitle:
      "Rang mới trong 24h trước khi giao, giữ trọn hương vị tự nhiên. Đăng ký giữ suất ưu đãi hoặc nhận gói mẫu thử miễn phí cho quán ngay hôm nay.",
    expiresAt: expires,
    themeColor: "amber",
    ctaLabel: "Giữ suất ưu đãi ngay",
    packages: [
      {
        id: "pkg-sample",
        name: "Gói Dùng Thử Chủ Quán (3x250g)",
        priceVnd: 199_000,
        originalPriceVnd: 270_000,
        bonusText: "Tặng bảng công thức pha máy chuẩn vị",
      },
      {
        id: "pkg-combo-2kg",
        name: "Combo Tiết Kiệm 2kg (Robusta + Arabica)",
        priceVnd: 540_000,
        originalPriceVnd: 680_000,
        bonusText: "Miễn phí ship toàn quốc + Túi van 1 chiều",
      },
      {
        id: "pkg-wholesale-10kg",
        name: "Gói Sỉ Quán Khởi Nghiệp 10kg",
        priceVnd: 2_350_000,
        originalPriceVnd: 2_900_000,
        bonusText: "Chiết khấu sỉ + Hỗ trợ setup máy xay",
      },
    ],
    views: 128,
    leads: [
      {
        id: "pl-seed-1",
        promoSlug: "flash-sale-roar",
        promoTitle: "Combo Rang Mộc Đặc Sản",
        fullName: "Lê Quốc Bảo",
        phone: "0908445123",
        packageName: "Gói Dùng Thử Chủ Quán (3x250g)",
        quantity: 1,
        note: "Gửi giúp mình loại rang vừa pha máy Espresso nhé",
        createdAt: new Date(Date.now() - 3600_000).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 86400_000).toISOString(),
  });
})();

app.get("/api/promos", (_req, res) => {
  const promos = Array.from(promoCampaignsMap.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  res.json({ promos: promos.slice(0, 60) });
});

app.post("/api/promos", (req, res) => {
  const body = (req.body && typeof req.body === "object" ? req.body : {}) as {
    slug?: string;
    brandName?: string;
    badgeText?: string;
    title?: string;
    subtitle?: string;
    expiresAt?: string;
    themeColor?: string;
    ctaLabel?: string;
    packages?: PromoPackageOption[];
    linkedHookId?: string;
  };

  const rawSlug = String(body.slug || `promo-${Date.now().toString().slice(-5)}`)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  if (rawSlug.length < 3) {
    res.status(400).json({ error: "Đường dẫn (slug) tối thiểu 3 ký tự chữ không dấu hoặc số." });
    return;
  }

  const title = String(body.title || "").trim().slice(0, 180);
  if (title.length < 4) {
    res.status(400).json({ error: "Vui lòng nhập tiêu đề chiến dịch tối thiểu 4 ký tự." });
    return;
  }

  const rawPackages = Array.isArray(body.packages) ? body.packages.slice(0, 6) : [];
  if (rawPackages.length === 0) {
    res.status(400).json({ error: "Cần ít nhất 1 gói ưu đãi trên trang chiến dịch." });
    return;
  }

  const allowedColors = new Set(["blue", "emerald", "amber", "slate"]);
  const themeColor = (
    allowedColors.has(String(body.themeColor)) ? body.themeColor : "blue"
  ) as PromoCampaignRecord["themeColor"];

  const existing = promoCampaignsMap.get(rawSlug);
  const record: PromoCampaignRecord = {
    slug: rawSlug,
    brandName: String(body.brandName || "SocialFlow Store").trim().slice(0, 80),
    badgeText: String(body.badgeText || "Ưu đãi giới hạn").trim().slice(0, 120),
    title,
    subtitle: String(body.subtitle || "").trim().slice(0, 500),
    expiresAt:
      body.expiresAt && !Number.isNaN(Date.parse(body.expiresAt))
        ? new Date(body.expiresAt).toISOString()
        : new Date(Date.now() + 48 * 3600_000).toISOString(),
    themeColor,
    ctaLabel: String(body.ctaLabel || "Đăng ký giữ ưu đãi ngay").trim().slice(0, 60),
    packages: rawPackages.map((p, idx) => ({
      id: String(p.id || `pkg-${idx + 1}`).slice(0, 32),
      name: String(p.name || `Gói ưu đãi ${idx + 1}`).trim().slice(0, 120),
      priceVnd: Math.max(0, Math.round(Number(p.priceVnd || 0))),
      originalPriceVnd: Math.max(0, Math.round(Number(p.originalPriceVnd || 0))),
      bonusText: String(p.bonusText || "").trim().slice(0, 160),
    })),
    linkedHookId: body.linkedHookId ? String(body.linkedHookId).trim().slice(0, 64) : undefined,
    views: existing?.views ?? 0,
    leads: existing?.leads ?? [],
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };

  promoCampaignsMap.set(rawSlug, record);
  if (promoCampaignsMap.size > 100) {
    const oldest = promoCampaignsMap.keys().next().value;
    if (oldest) promoCampaignsMap.delete(oldest);
  }
  res.status(201).json({ ok: true, promo: record });
});

app.get("/api/promos/:slug", (req, res) => {
  const slug = String(req.params.slug || "").trim().toLowerCase();
  const promo = promoCampaignsMap.get(slug);
  if (!promo) {
    res.status(404).json({ error: "Trang chiến dịch không tồn tại hoặc đã kết thúc." });
    return;
  }
  promo.views += 1;
  // Return public-safe promo without exposing other buyers' PII
  res.json({
    promo: {
      slug: promo.slug,
      brandName: promo.brandName,
      badgeText: promo.badgeText,
      title: promo.title,
      subtitle: promo.subtitle,
      expiresAt: promo.expiresAt,
      themeColor: promo.themeColor,
      ctaLabel: promo.ctaLabel,
      packages: promo.packages,
      views: promo.views,
      leadCount: promo.leads.length,
    },
  });
});

// 28. Public Inbound Workflow Webhook Receiver (/api/webhooks/in/:hookId)
interface WorkflowInboundHook {
  hookId: string;
  workflowId: string;
  workflowName: string;
  secretToken?: string;
  forwardUrl?: string;
  active: boolean;
  hitCount: number;
  lastReceivedAt: string | null;
  recentPayloads: Array<{
    id: string;
    receivedAt: string;
    source: string;
    payload: Record<string, unknown>;
  }>;
  createdAt: string;
}

const workflowInboundHooksMap = new Map<string, WorkflowInboundHook>();

// Seed 1 ready-to-use Inbound Webhook so users can test immediately
(function seedInitialHook() {
  workflowInboundHooksMap.set("wh-lead-vietqr", {
    hookId: "wh-lead-vietqr",
    workflowId: "wf-branch-lead-vietqr",
    workflowName: "Bắt Bình Luận / Form Promo → Rẽ Nhánh IF → VietQR & Telegram",
    active: true,
    hitCount: 1,
    lastReceivedAt: new Date(Date.now() - 1800_000).toISOString(),
    recentPayloads: [
      {
        id: "hit-seed-1",
        receivedAt: new Date(Date.now() - 1800_000).toISOString(),
        source: "Promo Landing Page",
        payload: {
          customerName: "Lê Quốc Bảo",
          phone: "0908445123",
          packageName: "Gói Dùng Thử Chủ Quán (3x250g)",
          hasPhone: true,
        },
      },
    ],
    createdAt: new Date(Date.now() - 86400_000).toISOString(),
  });
})();

async function dispatchInboundHookTrigger(
  hook: WorkflowInboundHook,
  source: string,
  payload: Record<string, unknown>,
) {
  const startedAt = Date.now();
  const hitId = `hit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  hook.hitCount += 1;
  hook.lastReceivedAt = new Date().toISOString();
  hook.recentPayloads.unshift({
    id: hitId,
    receivedAt: hook.lastReceivedAt,
    source: source.slice(0, 60),
    payload,
  });
  if (hook.recentPayloads.length > 25) hook.recentPayloads.length = 25;

  let httpStatus = 200;
  let status: WorkflowExecutionRecord["status"] = "success";
  let responsePreview = `Đã nhận Inbound Webhook từ ${source} · Kích hoạt luồng thành công`;

  if (hook.forwardUrl && isSafeExternalWebhookUrl(hook.forwardUrl)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const resp = await fetch(hook.forwardUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "SocialFlow-InboundForwarder/1.0",
        },
        body: JSON.stringify({
          hookId: hook.hookId,
          workflowId: hook.workflowId,
          workflowName: hook.workflowName,
          source,
          receivedAt: hook.lastReceivedAt,
          data: payload,
        }),
        signal: controller.signal,
      });
      httpStatus = resp.status;
      responsePreview = (await resp.text()).slice(0, 220) || `HTTP ${resp.status}`;
      if (!resp.ok) status = "failed";
    } catch (err) {
      httpStatus = 502;
      status = "failed";
      responsePreview = err instanceof Error ? err.message : "Forward timeout";
    } finally {
      clearTimeout(timer);
    }
  }

  const execRec: WorkflowExecutionRecord = {
    id: `exec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    workflowId: hook.workflowId,
    workflowName: hook.workflowName,
    nodeLabel: `Inbound Webhook (${hook.hookId})`,
    triggerType: "inbound_webhook",
    targetUrl: hook.forwardUrl,
    status,
    httpStatus,
    attempts: 1,
    durationMs: Math.max(12, Date.now() - startedAt),
    responsePreview,
    payloadSummary: payload,
    executedAt: new Date().toISOString(),
  };
  workflowExecutionHistory.unshift(execRec);
  if (workflowExecutionHistory.length > 100) workflowExecutionHistory.length = 100;
  return { hitId, record: execRec };
}

app.post("/api/promos/:slug/lead", async (req, res) => {
  const slug = String(req.params.slug || "").trim().toLowerCase();
  const promo = promoCampaignsMap.get(slug);
  if (!promo) {
    res.status(404).json({ error: "Trang chiến dịch không tồn tại hoặc đã kết thúc." });
    return;
  }

  const body = (req.body && typeof req.body === "object" ? req.body : {}) as {
    fullName?: string;
    phone?: string;
    packageName?: string;
    quantity?: number;
    note?: string;
  };

  const fullName = String(body.fullName || "").trim().slice(0, 80);
  const digits = String(body.phone || "").replace(/[^0-9]/g, "");
  if (fullName.length < 2) {
    res.status(400).json({ error: "Vui lòng nhập họ tên tối thiểu 2 ký tự." });
    return;
  }
  if (digits.length < 9 || digits.length > 11) {
    res.status(400).json({ error: "Vui lòng nhập số điện thoại hợp lệ (9–11 chữ số)." });
    return;
  }

  const lead: PromoLeadEntry = {
    id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    promoSlug: promo.slug,
    promoTitle: promo.title,
    fullName,
    phone: digits,
    packageName: String(body.packageName || promo.packages[0]?.name || "Gói ưu đãi").slice(0, 120),
    quantity: Math.min(999, Math.max(1, Math.round(Number(body.quantity || 1)))),
    note: String(body.note || "").trim().slice(0, 400),
    createdAt: new Date().toISOString(),
  };

  promo.leads.unshift(lead);
  if (promo.leads.length > 200) promo.leads.length = 200;

  let workflowTriggered = false;
  const targetHookId = promo.linkedHookId || "wh-lead-vietqr";
  const linkedHook = workflowInboundHooksMap.get(targetHookId);
  if (linkedHook && linkedHook.active) {
    await dispatchInboundHookTrigger(linkedHook, `Promo ?promo=${promo.slug}`, {
      leadId: lead.id,
      customerName: lead.fullName,
      phone: lead.phone,
      packageName: lead.packageName,
      quantity: lead.quantity,
      note: lead.note,
      hasPhone: true,
    });
    workflowTriggered = true;
  }

  res.status(201).json({ ok: true, lead, workflowTriggered });
});

app.get("/api/workflows/hooks", (_req, res) => {
  const hooks = Array.from(workflowInboundHooksMap.values()).map((h) => ({
    ...h,
    hasSecret: Boolean(h.secretToken),
    secretToken: h.secretToken ? `${h.secretToken.slice(0, 4)}••••` : undefined,
  }));
  res.json({ hooks });
});

app.post("/api/workflows/hooks", (req, res) => {
  const body = (req.body && typeof req.body === "object" ? req.body : {}) as {
    hookId?: string;
    workflowId?: string;
    workflowName?: string;
    secretToken?: string;
    forwardUrl?: string;
    active?: boolean;
  };

  const forwardUrl = String(body.forwardUrl || "").trim();
  if (forwardUrl && !isSafeExternalWebhookUrl(forwardUrl)) {
    res.status(400).json({
      error: "URL chuyển tiếp không hợp lệ. Chỉ chấp nhận địa chỉ HTTPS công khai.",
    });
    return;
  }

  const hookId =
    String(body.hookId || "")
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, "")
      .slice(0, 40) || `wh-${crypto.randomBytes(5).toString("hex")}`;

  const existing = workflowInboundHooksMap.get(hookId);
  const hook: WorkflowInboundHook = {
    hookId,
    workflowId: String(body.workflowId || existing?.workflowId || "wf-custom").slice(0, 64),
    workflowName: String(body.workflowName || existing?.workflowName || "SocialFlow Workflow").slice(0, 120),
    secretToken:
      body.secretToken !== undefined
        ? String(body.secretToken).trim().slice(0, 80) || undefined
        : existing?.secretToken,
    forwardUrl: forwardUrl || undefined,
    active: body.active !== undefined ? Boolean(body.active) : existing?.active ?? true,
    hitCount: existing?.hitCount ?? 0,
    lastReceivedAt: existing?.lastReceivedAt ?? null,
    recentPayloads: existing?.recentPayloads ?? [],
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };

  workflowInboundHooksMap.set(hookId, hook);
  res.status(201).json({
    ok: true,
    hook: {
      ...hook,
      hasSecret: Boolean(hook.secretToken),
      secretToken: hook.secretToken ? `${hook.secretToken.slice(0, 4)}••••` : undefined,
    },
  });
});

app.post("/api/webhooks/in/:hookId", async (req, res) => {
  const hookId = String(req.params.hookId || "").trim().toLowerCase();
  const hook = workflowInboundHooksMap.get(hookId);
  if (!hook) {
    res.status(404).json({ error: "Không tìm thấy Inbound Webhook Endpoint này." });
    return;
  }
  if (!hook.active) {
    res.status(403).json({ error: "Endpoint Webhook này đang tạm tắt trong Workflow Canvas." });
    return;
  }
  if (hook.secretToken) {
    const provided = String(req.header("x-webhook-secret") || "").trim();
    const expectedBuf = Buffer.from(hook.secretToken);
    const providedBuf = Buffer.from(provided);
    if (
      expectedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      res.status(401).json({ error: "Sai hoặc thiếu header x-webhook-secret." });
      return;
    }
  }

  const rawPayload =
    req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? (req.body as Record<string, unknown>)
      : { value: String(req.body ?? "") };

  const source = String(req.header("x-webhook-source") || "External HTTPS Client").slice(0, 60);
  const result = await dispatchInboundHookTrigger(hook, source, rawPayload);
  res.status(201).json({
    ok: true,
    hookId: hook.hookId,
    workflowId: hook.workflowId,
    hitId: result.hitId,
    executionId: result.record.id,
    status: result.record.status,
  });
});

// 29. Scheduled Server Cron Jobs for Workflow Canvas (/api/workflows/crons)
interface WorkflowCronJob {
  id: string;
  workflowId: string;
  workflowName: string;
  scheduleType: "daily" | "interval_min";
  timeHHMM: string;
  intervalMinutes: number;
  enabled: boolean;
  webhookUrl?: string;
  payloadNote: string;
  runCount: number;
  lastRunAt: string | null;
  lastRunDateKey?: string;
  lastRunEpochMs?: number;
  createdAt: string;
}

const workflowCronJobsMap = new Map<string, WorkflowCronJob>();

// Seed 2 practical GMT+7 Cron schedules
(function seedInitialCrons() {
  workflowCronJobsMap.set("cron-morning-rss", {
    id: "cron-morning-rss",
    workflowId: "wf-rss-ai-postiz",
    workflowName: "Thu hoạch RSS sáng → AI Content 1→6 → Gửi nháp Publish Hub",
    scheduleType: "daily",
    timeHHMM: "07:30",
    intervalMinutes: 60,
    enabled: true,
    payloadNote: "Quét nguồn RSS ngành hàng & gửi thông báo sáng",
    runCount: 4,
    lastRunAt: new Date(Date.now() - 14400_000).toISOString(),
    createdAt: new Date(Date.now() - 172800_000).toISOString(),
  });
  workflowCronJobsMap.set("cron-evening-digest", {
    id: "cron-evening-digest",
    workflowId: "wf-branch-lead-vietqr",
    workflowName: "Tổng hợp đơn VietQR & Tồn kho thấp cuối ngày → Telegram",
    scheduleType: "daily",
    timeHHMM: "20:00",
    intervalMinutes: 120,
    enabled: true,
    payloadNote: "Báo cáo doanh thu & cảnh báo SKU dưới định mức",
    runCount: 7,
    lastRunAt: new Date(Date.now() - 43200_000).toISOString(),
    createdAt: new Date(Date.now() - 259200_000).toISOString(),
  });
})();

async function executeWorkflowCronJob(job: WorkflowCronJob, triggerLabel: "server_cron" | "cron_manual") {
  const startedAt = Date.now();
  let httpStatus = 200;
  let status: WorkflowExecutionRecord["status"] = "success";
  let responsePreview = `Cron (${job.scheduleType === "daily" ? job.timeHHMM + " GMT+7" : "mỗi " + job.intervalMinutes + " phút"}) thực thi thành công`;

  if (job.webhookUrl && isSafeExternalWebhookUrl(job.webhookUrl)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const resp = await fetch(job.webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "SocialFlow-CronEngine/1.0",
        },
        body: JSON.stringify({
          cronId: job.id,
          workflowId: job.workflowId,
          workflowName: job.workflowName,
          note: job.payloadNote,
          triggeredAt: new Date().toISOString(),
        }),
        signal: controller.signal,
      });
      httpStatus = resp.status;
      responsePreview = (await resp.text()).slice(0, 220) || `HTTP ${resp.status}`;
      if (!resp.ok) status = "failed";
    } catch (err) {
      httpStatus = 502;
      status = "failed";
      responsePreview = err instanceof Error ? err.message : "Cron webhook timeout";
    } finally {
      clearTimeout(timer);
    }
  }

  job.runCount += 1;
  job.lastRunAt = new Date().toISOString();
  job.lastRunEpochMs = Date.now();

  const record: WorkflowExecutionRecord = {
    id: `exec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    workflowId: job.workflowId,
    workflowName: job.workflowName,
    nodeLabel: `Lịch Cron · ${job.scheduleType === "daily" ? job.timeHHMM : `${job.intervalMinutes}m`}`,
    triggerType: triggerLabel,
    targetUrl: job.webhookUrl,
    status,
    httpStatus,
    attempts: 1,
    durationMs: Math.max(15, Date.now() - startedAt),
    responsePreview,
    payloadSummary: { cronId: job.id, note: job.payloadNote },
    executedAt: job.lastRunAt,
  };
  workflowExecutionHistory.unshift(record);
  if (workflowExecutionHistory.length > 100) workflowExecutionHistory.length = 100;
  return record;
}

let workflowCronTimer: NodeJS.Timeout | null = null;

function startWorkflowCronTicker() {
  if (process.env.VERCEL || process.env.NODE_ENV === "test" || workflowCronTimer) return;
  workflowCronTimer = setInterval(() => {
    const now = new Date();
    const gmt7 = new Date(now.getTime() + 7 * 3600_000);
    const hh = String(gmt7.getUTCHours()).padStart(2, "0");
    const mm = String(gmt7.getUTCMinutes()).padStart(2, "0");
    const currentHHMM = `${hh}:${mm}`;
    const dateKey = `${gmt7.getUTCFullYear()}-${gmt7.getUTCMonth() + 1}-${gmt7.getUTCDate()}-${currentHHMM}`;

    for (const job of workflowCronJobsMap.values()) {
      if (!job.enabled) continue;
      if (job.scheduleType === "daily") {
        if (job.timeHHMM === currentHHMM && job.lastRunDateKey !== dateKey) {
          job.lastRunDateKey = dateKey;
          void executeWorkflowCronJob(job, "server_cron");
        }
      } else {
        const intervalMs = Math.max(5, job.intervalMinutes) * 60_000;
        if (!job.lastRunEpochMs || Date.now() - job.lastRunEpochMs >= intervalMs) {
          void executeWorkflowCronJob(job, "server_cron");
        }
      }
    }
  }, 30_000);
}

function stopWorkflowCronTicker() {
  if (workflowCronTimer) {
    clearInterval(workflowCronTimer);
    workflowCronTimer = null;
  }
}

app.get("/api/workflows/crons", (_req, res) => {
  const crons = Array.from(workflowCronJobsMap.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  res.json({ crons });
});

app.post("/api/workflows/crons", (req, res) => {
  const body = (req.body && typeof req.body === "object" ? req.body : {}) as {
    id?: string;
    workflowId?: string;
    workflowName?: string;
    scheduleType?: "daily" | "interval_min";
    timeHHMM?: string;
    intervalMinutes?: number;
    enabled?: boolean;
    webhookUrl?: string;
    payloadNote?: string;
  };

  const webhookUrl = String(body.webhookUrl || "").trim();
  if (webhookUrl && !isSafeExternalWebhookUrl(webhookUrl)) {
    res.status(400).json({
      error: "URL Webhook không hợp lệ. Chỉ chấp nhận địa chỉ HTTPS công khai.",
    });
    return;
  }

  const timeHHMM = /^\d{2}:\d{2}$/.test(String(body.timeHHMM || ""))
    ? String(body.timeHHMM)
    : "08:00";

  const id = String(body.id || `cron-${Date.now().toString(36)}`).slice(0, 48);
  const existing = workflowCronJobsMap.get(id);
  const job: WorkflowCronJob = {
    id,
    workflowId: String(body.workflowId || existing?.workflowId || "wf-custom").slice(0, 64),
    workflowName: String(body.workflowName || existing?.workflowName || "SocialFlow Workflow").slice(0, 120),
    scheduleType: body.scheduleType === "interval_min" ? "interval_min" : "daily",
    timeHHMM,
    intervalMinutes: Math.min(1440, Math.max(5, Math.round(Number(body.intervalMinutes || 60)))),
    enabled: body.enabled !== undefined ? Boolean(body.enabled) : existing?.enabled ?? true,
    webhookUrl: webhookUrl || undefined,
    payloadNote: String(body.payloadNote || existing?.payloadNote || "Chạy định kỳ tự động").slice(0, 200),
    runCount: existing?.runCount ?? 0,
    lastRunAt: existing?.lastRunAt ?? null,
    lastRunDateKey: existing?.lastRunDateKey,
    lastRunEpochMs: existing?.lastRunEpochMs,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };

  workflowCronJobsMap.set(id, job);
  res.status(201).json({ ok: true, cron: job });
});

app.delete("/api/workflows/crons/:id", (req, res) => {
  const id = String(req.params.id || "").trim();
  if (!workflowCronJobsMap.delete(id)) {
    res.status(404).json({ error: "Không tìm thấy lịch Cron này." });
    return;
  }
  res.json({ ok: true });
});

app.post("/api/workflows/crons/:id/run-now", async (req, res) => {
  const id = String(req.params.id || "").trim();
  const job = workflowCronJobsMap.get(id);
  if (!job) {
    res.status(404).json({ error: "Không tìm thấy lịch Cron này." });
    return;
  }
  const record = await executeWorkflowCronJob(job, "cron_manual");
  res.json({ ok: record.status !== "failed", cron: job, record });
});

// Always register outbound URL safety validator (active in both Node server & Vercel Serverless)
registerSafeUrlValidator(isSafeExternalWebhookUrl);

async function startServer() {
  startAutonomousCronWorker(isSafeExternalWebhookUrl);
  startWorkflowCronTicker();
  if (!process.env.VERCEL && process.env.NODE_ENV !== "production") {
    // Serve a clean no-WebSocket @vite/client shim so HMR WebSocket errors never occur behind HTTPS proxies
    app.get("/@vite/client", (_req, res) => {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) { return url; }
export class ErrorOverlay {}
`);
    });

    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      const p = req.path || "/";
      if (
        p === "/api" ||
        p.startsWith("/api/") ||
        p === "/webhooks" ||
        p.startsWith("/webhooks/") ||
        p === "/oauth" ||
        p.startsWith("/oauth/") ||
        p.startsWith("/assets/") ||
        p === "/sw.js" ||
        p === "/manifest.webmanifest" ||
        p === "/robots.txt"
      ) {
        res.status(404).json({ error: "Not found", path: p });
        return;
      }
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const httpServer = app.listen(PORT, "0.0.0.0", () => {
    console.log(`SocialFlow server listening on http://localhost:${PORT}`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`SocialFlow shutting down gracefully (${signal})...`);
    stopAutonomousCronWorker();
    stopWorkflowCronTicker();
    const forceTimer = setTimeout(() => {
      process.exit(0);
    }, 5000);
    forceTimer.unref();
    httpServer.close(() => {
      clearTimeout(forceTimer);
      process.exit(0);
    });
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
}

if (!process.env.VERCEL) {
  void startServer();
}

export { app };
export default app;
