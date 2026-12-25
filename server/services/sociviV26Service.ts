/**
 * SOCIVI V2.6.0-rc.1 — Operational Readiness & Ecosystem Pilot Services (MP57–MP69).
 *
 * Principles:
 * - Real diagnostics only; never fabricates connections, metrics, tokens, or uploads.
 * - Never returns secret environment variable VALUES (only boolean configured state & var names).
 * - Never silently falls back to ephemeral storage in LIVE mode.
 * - Every AI Operations Assistant action requires explicit human approval.
 * - billingEnabled strictly remains false.
 */
import { defaultPlatformStore } from "../persistence/workspacePlatformStore";
import { defaultRepositoryBundle, assertDurablePersistenceForLive } from "../persistence/repositories";
import { defaultV24OperationalStore } from "../persistence/v24OperationalStore";
import { defaultSocialHubService } from "../integrations/social/socialService";
import { listAllSocialProvidersWithExtended, EXTENDED_SOCIAL_PROVIDERS } from "../integrations/social/extendedProviders";
import { findOrphanMediaAssets } from "./mediaStorageAdapters";
import { ECOSYSTEM_PILOT_TEMPLATES } from "./ecosystemPilotTemplates";
import { ROAR_PILOT_WORKSPACE_ID, ROAR_REQUIRED_HASHTAGS, ROAR_THREE_IMAGE_SPEC } from "./roarCoffeePilot";
import { NEXO_PILOT_WORKSPACE_ID } from "./nexoPilot";
import { getSchedulerPauseState, isWithinQuietHours } from "../scheduler/schedulerAdapter";
import { generateWorkflowFromPrompt } from "../workflows/aiFlowGenerator";
import { checkBrandCompliance } from "./sociviOsServices";

export const V26_VERSION = "2.11.0-rc.1" as const;

export const SUPPORTED_TIMEZONES = [
  "Asia/Ho_Chi_Minh",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Tokyo",
  "UTC",
  "Europe/London",
  "America/New_York",
] as const;

export const CORE_7_PLATFORM_IDS = [
  "facebook_pages",
  "instagram_professional",
  "threads",
  "tiktok",
  "youtube",
  "linkedin_org",
  "x_twitter",
] as const;

export const ROAR_CORE_SERIES_V26 = [
  { code: "CJ", name: "Coffee Journey", cadence: "3x / week", format: "Carousel 3 images (4:5, 1:1, 1:1)" },
  { code: "RWM", name: "ROAR World Menu", cadence: "2x / week", format: "Image / Short Video (9:16)" },
  { code: "RCF", name: "ROAR Coffee Fun", cadence: "2x / week", format: "Square 1:1 / Reel" },
  { code: "J", name: "ROAR Journal", cadence: "1x / week", format: "Editorial Long-form + 4:5 cover" },
  { code: "NP", name: "Nutrition 360", cadence: "2x / week", format: "Infographic 4:5 / Carousel" },
] as const;

export const NEXO_ECOSYSTEM_BRAND_IDS = [
  "nexo-erp",
  "nexo-one",
  "vinaoffice",
  "ntrip",
  "ntrip-pro",
  "nestra",
  "nestra-pro",
  "bizbox",
  "vietsource",
  "vista24",
] as const;

const CHANNEL_LIMITS: Record<string, { label: string; maxChars: number; formats: string[] }> = {
  facebook_pages: { label: "Facebook Pages", maxChars: 63206, formats: ["text", "image", "carousel", "video", "reel"] },
  instagram_professional: { label: "Instagram", maxChars: 2200, formats: ["image", "carousel", "reel", "story"] },
  threads: { label: "Threads", maxChars: 500, formats: ["text", "image", "video"] },
  tiktok: { label: "TikTok", maxChars: 2200, formats: ["video", "photo_carousel"] },
  youtube: { label: "YouTube", maxChars: 5000, formats: ["video", "short"] },
  linkedin_org: { label: "LinkedIn", maxChars: 3000, formats: ["text", "image", "carousel", "video"] },
  x_twitter: { label: "X (Twitter)", maxChars: 280, formats: ["text", "image", "video"] },
  zalo_oa: { label: "Zalo OA", maxChars: 2000, formats: ["text", "image", "article"] },
};

function hasAllEnv(keys: string[], env: NodeJS.ProcessEnv = process.env): { configured: boolean; missing: string[] } {
  const missing = keys.filter((k) => !env[k]?.trim());
  return { configured: missing.length === 0, missing };
}

// ─── MP57: Persistence Audit & LIVE Durability Gate ─────────────────────────
export function buildPersistenceAudit(workspaceId: string, env: NodeJS.ProcessEnv = process.env) {
  const onVercel = Boolean(env.VERCEL);
  const opsHealth = defaultV24OperationalStore.getHealthSummary(workspaceId);
  const liveGate = assertDurablePersistenceForLive(defaultRepositoryBundle);
  const platformStatus = defaultPlatformStore.getStatus();
  const firestoreReady = defaultRepositoryBundle.backend === "firestore" && defaultRepositoryBundle.durable;

  const entities = [
    {
      entity: "contentItems",
      storage: firestoreReady ? "firestore" : platformStatus.backend,
      durableOnNode: platformStatus.durable || firestoreReady,
      durableOnVercel: firestoreReady,
      migrationTarget: "firestore:contentItems",
    },
    {
      entity: "brands",
      storage: firestoreReady ? "firestore" : platformStatus.backend,
      durableOnNode: platformStatus.durable || firestoreReady,
      durableOnVercel: firestoreReady,
      migrationTarget: "firestore:brands",
    },
    {
      entity: "mediaAssets (metadata)",
      storage: firestoreReady ? "firestore" : "local_meta_index",
      durableOnNode: platformStatus.durable || firestoreReady,
      durableOnVercel: firestoreReady,
      migrationTarget: "firestore:mediaAssets + signed_object_storage",
    },
    {
      entity: "manualConfirmations",
      storage: opsHealth.backend,
      durableOnNode: opsHealth.durable,
      durableOnVercel: firestoreReady,
      migrationTarget: "firestore:publishingConfirmations",
    },
    {
      entity: "approvalRequests",
      storage: opsHealth.backend,
      durableOnNode: opsHealth.durable,
      durableOnVercel: firestoreReady,
      migrationTarget: "firestore:approvalRequests",
    },
    {
      entity: "campaignPlans",
      storage: opsHealth.backend,
      durableOnNode: opsHealth.durable,
      durableOnVercel: firestoreReady,
      migrationTarget: "firestore:campaigns",
    },
    {
      entity: "manualAnalyticsReports",
      storage: opsHealth.backend,
      durableOnNode: opsHealth.durable,
      durableOnVercel: firestoreReady,
      migrationTarget: "firestore:manualAnalyticsReports",
    },
    {
      entity: "workerHeartbeats",
      storage: opsHealth.backend,
      durableOnNode: opsHealth.durable,
      durableOnVercel: firestoreReady,
      migrationTarget: "firestore:workerHeartbeats",
    },
    {
      entity: "uiPreferences & draftBackups",
      storage: "browser_localStorage (sanitized)",
      durableOnNode: false,
      durableOnVercel: false,
      migrationTarget: "client_only_no_secrets",
    },
  ];

  return {
    version: V26_VERSION,
    workspaceId,
    runtime: onVercel ? "vercel-serverless" : "node-express",
    primaryBackend: defaultRepositoryBundle.backend,
    operationalBackend: opsHealth.backend,
    firestoreConnected: firestoreReady,
    durableCloudReady: firestoreReady,
    requireDurableQueueFlag: env.REQUIRE_DURABLE_QUEUE === "true",
    liveExecutionAllowed: liveGate.allowed && (!onVercel || firestoreReady),
    liveGateReason:
      liveGate.allowed && (!onVercel || firestoreReady)
        ? "Durable persistence active."
        : "LIVE execution is blocked until durable Firestore persistence is active (never silently falling back to ephemeral memory).",
    entities,
  };
}

// ─── MP58: Multi-Brand Hierarchy & Cross-Workspace Guard ────────────────────
export function getMultiBrandHierarchy(workspaceId: string) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const allowlistedWorkspaces = ["roar-coffee-pilot", "nexo-pilot", "demo", "default"];

  return {
    version: V26_VERSION,
    organizationId: "tim-ecosystem",
    organizationName: "TIM Ecosystem",
    activeWorkspaceId: workspaceId,
    tenantIsolationEnforced: true,
    workspaces: allowlistedWorkspaces.map((wsId) => {
      const b = defaultPlatformStore.ensureWorkspace(wsId);
      return {
        workspaceId: wsId,
        mode: b.settings.executionMode,
        timezone: b.settings.timezone || "Asia/Ho_Chi_Minh",
        brandCount: b.brands.length,
        contentCount: b.contentItems.length,
        active: wsId === workspaceId,
      };
    }),
    brands: bucket.brands.map((br) => ({
      brandId: br.brandId,
      workspaceId: br.workspaceId,
      name: br.name,
      tagline: br.tagline,
      pillars: br.contentPillars,
      defaultHashtags: br.defaultHashtags,
    })),
    channels: Object.entries(CHANNEL_LIMITS).map(([id, meta]) => ({
      channelId: id,
      label: meta.label,
      maxChars: meta.maxChars,
      formats: meta.formats,
    })),
  };
}

export function verifyBrandBelongsToWorkspace(workspaceId: string, brandId: string): boolean {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  return bucket.brands.some((b) => b.brandId === brandId && b.workspaceId === workspaceId);
}

// ─── MP59: Unified Social Connection Diagnostics (No Fake Connected State) ──
export function getSocialConnectionDiagnostics(env: NodeJS.ProcessEnv = process.env) {
  const bundle = listAllSocialProvidersWithExtended(defaultSocialHubService.getProviderCatalog(), env);
  const allById = new Map<string, Record<string, unknown>>();
  for (const c of bundle.core) allById.set(c.id, c as unknown as Record<string, unknown>);
  for (const e of bundle.extended) allById.set(e.id, e as unknown as Record<string, unknown>);

  const providers = [...CORE_7_PLATFORM_IDS, "zalo_oa", "telegram", "pinterest", "wordpress"].map((id) => {
    const raw = allById.get(id);
    const meta = CHANNEL_LIMITS[id];
    const ext = EXTENDED_SOCIAL_PROVIDERS.find((p) => p.id === id);
    const requiredEnvVars = Array.isArray(raw?.requiredEnvVars)
      ? (raw.requiredEnvVars as string[])
      : ext?.requiredEnvVars ?? [];
    const envCheck = hasAllEnv(requiredEnvVars, env);
    const status = envCheck.configured
      ? raw?.status === "pending_review"
        ? "PENDING_REVIEW"
        : "DISCONNECTED"
      : raw?.status === "pending_review"
        ? "PENDING_REVIEW"
        : "CONFIGURATION_REQUIRED";

    return {
      providerId: id,
      displayName: String(raw?.displayName || meta?.label || id),
      officialApi: String(raw?.officialApi || "Official Platform API"),
      docsUrl: String(raw?.docsUrl || ext?.docsUrl || ""),
      configured: envCheck.configured,
      missingEnvVars: envCheck.missing,
      requiredScopes: Array.isArray(raw?.requiredScopes) ? raw.requiredScopes : ext?.requiredScopes ?? [],
      supportedFormats: meta?.formats ?? ["text", "image"],
      maxTextLength: meta?.maxChars ?? 2200,
      oauthFlowReady: envCheck.configured,
      reconnectSupported: true,
      tokenExpirationStatus: envCheck.configured ? "REQUIRES_USER_OAUTH" : "NO_ACTIVE_TOKEN",
      status,
      simulatedConnection: false,
    };
  });

  const configuredCount = providers.filter((p) => p.configured).length;
  return {
    version: V26_VERSION,
    totalProviders: providers.length,
    configuredCount,
    connectedCount: 0,
    unconfiguredCount: providers.length - configuredCount,
    providers,
    disclosure: "Only real server environment configuration is checked. Zero simulated or fabricated social connections are reported.",
  };
}

// ─── MP60: Scheduler Reliability Diagnostics ────────────────────────────────
export function getSchedulerDiagnostics(
  workspaceId: string,
  requestedTimeZone?: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const pauseState = getSchedulerPauseState();
  const heartbeats = defaultV24OperationalStore.listHeartbeats();
  const latestBeat = heartbeats[0] ?? null;
  const tz =
    requestedTimeZone && (SUPPORTED_TIMEZONES as readonly string[]).includes(requestedTimeZone)
      ? requestedTimeZone
      : bucket.settings.timezone || "Asia/Ho_Chi_Minh";

  const nowMs = Date.now();
  const quietHoursActive = isWithinQuietHours({
    nowMs,
    timeZone: tz,
    quietStartHour: Number(env.SCHEDULER_QUIET_START_HOUR ?? 22),
    quietEndHour: Number(env.SCHEDULER_QUIET_END_HOUR ?? 7),
  });

  const failedRuns = bucket.workflowRuns.filter((r) => r.status === "failed").length;
  const deadLetterRuns = bucket.workflowRuns.filter((r) => r.status === "dead_letter").length;
  const queuedRuns = bucket.workflowRuns.filter((r) => r.status === "queued" || r.status === "running" || r.status === "retrying").length;
  const scheduledItems = bucket.contentItems.filter((c) => c.publishStatus === "scheduled").length;
  const onVercel = Boolean(env.VERCEL);

  return {
    version: V26_VERSION,
    workspaceId,
    mode: env.SCHEDULER_MODE || (onVercel ? "vercel-cron-daily" : "node-interval"),
    runtime: onVercel ? "vercel-serverless" : "node-express",
    inMemoryTimersReliableHere: !onVercel,
    vercelCronPath: "/api/automation/cron/tick",
    vercelCronSchedule: "0 1 * * *",
    cronSecretConfigured: Boolean(env.CRON_SECRET?.trim()),
    paused: pauseState.paused,
    pauseReason: pauseState.reason ?? null,
    timezone: tz,
    supportedTimezones: SUPPORTED_TIMEZONES,
    quietHoursActive,
    idempotencyGuard: "ENABLED_PER_WORKSPACE_CONTENT_CHANNEL",
    duplicatePublishPrevention: true,
    retryPolicy: "exponential_backoff_with_dlq",
    queue: {
      scheduledItems,
      queuedRuns,
      failedRuns,
      deadLetterRuns,
    },
    heartbeat: {
      count: heartbeats.length,
      lastBeatAt: latestBeat?.lastBeatAt ?? null,
      workerId: latestBeat?.workerId ?? null,
      ageSeconds: latestBeat ? Math.max(0, Math.round((nowMs - Date.parse(latestBeat.lastBeatAt)) / 1000)) : null,
    },
    disclosure: onVercel
      ? "Serverless runtime detected: do not rely on in-memory timers. Use Vercel Cron or authenticated external scheduler calls with CRON_SECRET."
      : "Node.js server supports scheduled ticks locally; configure CRON_SECRET and durable Firestore before LIVE production scheduling.",
  };
}

// ─── MP61: Brand-Specific Content Master Import Templates ───────────────────
export function getBrandImportTemplates() {
  return [
    {
      templateId: "roar-coffee-master",
      brand: "ROAR Coffee",
      seriesCodes: ["CJ", "RWM", "RCF", "J", "NP"],
      headers: ["contentCode", "series", "pillar", "title", "captionVi", "captionEn", "hashtags", "mediaFilenames", "targetChannels", "scheduledAt"],
      sampleCsv: [
        "contentCode,series,pillar,title,captionVi,captionEn,hashtags,mediaFilenames,targetChannels,scheduledAt",
        'CJ001,CJ,Origin,"Hành trình Arabica Cầu Đất","Rang mộc chuẩn vị cao nguyên.","Small-batch highland Arabica roast.","#ROARCoffee #CaPheRangMoc","CJ001_1.jpg;CJ001_2.jpg;CJ001_3.jpg","facebook_pages;instagram_professional",2026-12-28T09:00:00+07:00',
        'NP001,NP,Nutrition,"Cà phê đen và năng lượng buổi sáng","Kiến thức dinh dưỡng minh bạch.","Transparent coffee nutrition facts.","#ROARCoffee #CaPheRangMoc","NP001_1.jpg;NP001_2.jpg;NP001_3.jpg","facebook_pages;tiktok",2026-12-29T09:00:00+07:00',
      ].join("\n"),
    },
    {
      templateId: "nexo-erp-master",
      brand: "NEXO ERP",
      seriesCodes: ["NX", "NXO", "NXF", "NXC"],
      headers: ["contentCode", "series", "pillar", "title", "captionVi", "captionEn", "hashtags", "mediaFilenames", "targetChannels", "scheduledAt"],
      sampleCsv: [
        "contentCode,series,pillar,title,captionVi,captionEn,hashtags,mediaFilenames,targetChannels,scheduledAt",
        'NX001,NX,Automation,"Đồng bộ đơn hàng và kho","Kết nối bán hàng, kho và kế toán.","Connect sales, inventory, and accounting.","#NEXOERP #SOCIVI","NX001_1.jpg;NX001_2.jpg","linkedin_org;facebook_pages",2026-12-28T09:30:00+07:00',
      ].join("\n"),
    },
    {
      templateId: "generic-bilingual",
      brand: "Generic Multi-Brand",
      seriesCodes: ["GEN"],
      headers: ["contentCode", "series", "title", "captionVi", "captionEn", "hashtags", "mediaFilenames", "targetChannels", "scheduledAt"],
      sampleCsv: [
        "contentCode,series,title,captionVi,captionEn,hashtags,mediaFilenames,targetChannels,scheduledAt",
        'GEN001,GEN,"Tiêu đề mẫu","Nội dung tiếng Việt","English caption","#SOCIVI","GEN001_1.jpg","facebook_pages",2026-12-30T10:00:00+07:00',
      ].join("\n"),
    },
  ];
}

// ─── MP62: Universal Content Composer Validator ─────────────────────────────
export interface ComposerValidationInput {
  workspaceId: string;
  brandId?: string;
  contentCode?: string;
  title: string;
  captionVi: string;
  captionEn?: string;
  hashtags?: string[];
  mediaFilenames?: string[];
  channels: string[];
  scheduledAt?: string;
  timezone?: string;
  channelVariants?: Record<string, string>;
}

export function validateUniversalComposerPayload(input: ComposerValidationInput) {
  const bucket = defaultPlatformStore.ensureWorkspace(input.workspaceId);
  const errors: string[] = [];
  const warnings: string[] = [];
  const hashtags = (input.hashtags ?? []).filter(Boolean);
  const media = (input.mediaFilenames ?? []).filter(Boolean);
  const combinedVi = [input.captionVi, hashtags.join(" ")].filter(Boolean).join("\n").trim();

  if (!input.title?.trim()) errors.push("Title is required.");
  if (!input.captionVi?.trim() && !input.captionEn?.trim()) {
    errors.push("At least one caption (VI or EN) is required.");
  }
  if (!Array.isArray(input.channels) || input.channels.length === 0) {
    errors.push("Select at least one target channel.");
  }
  if (/\*\*/.test(combinedVi)) {
    warnings.push("Raw markdown bold (**) detected; social platforms render literal asterisks.");
  }

  // Duplicate contentCode detection
  if (input.contentCode?.trim()) {
    const code = input.contentCode.trim().toLowerCase();
    const dup = bucket.contentItems.find((i) => (i.contentCode || "").toLowerCase() === code);
    if (dup) {
      warnings.push(`Content code ${input.contentCode.trim()} already exists in workspace (${dup.title}).`);
    }
  }

  // Brand compliance check
  const brand = bucket.brands.find((b) => b.brandId === input.brandId) ?? bucket.brands[0];
  if (brand) {
    const compliance = checkBrandCompliance(`${combinedVi} ${input.captionEn ?? ""}`, {
      name: brand.name,
      forbiddenWords: brand.forbiddenWords,
      toneOfVoice: brand.toneOfVoice,
      defaultHashtags: brand.defaultHashtags,
    });
    if (!compliance.compliant) {
      errors.push(`Forbidden word(s) detected for ${brand.name}: ${compliance.flaggedWords.join(", ")}`);
    }
  }

  // Per-channel validation
  const channelResults = (input.channels ?? []).map((ch) => {
    const rule = CHANNEL_LIMITS[ch] ?? { label: ch, maxChars: 2200, formats: ["text", "image"] };
    const text = (input.channelVariants?.[ch] || combinedVi).trim();
    const charCount = text.length;
    const withinLimit = charCount <= rule.maxChars;
    const channelIssues: string[] = [];
    if (!withinLimit) {
      channelIssues.push(`Exceeds ${rule.label} limit (${charCount}/${rule.maxChars} chars).`);
      errors.push(`${rule.label}: caption exceeds ${rule.maxChars} characters.`);
    }
    if ((ch === "instagram_professional" || ch === "tiktok") && media.length === 0) {
      channelIssues.push(`${rule.label} recommends attaching at least 1 visual asset.`);
      warnings.push(`${rule.label}: no media asset attached.`);
    }
    return {
      channel: ch,
      label: rule.label,
      charCount,
      maxChars: rule.maxChars,
      withinLimit,
      supportedFormats: rule.formats,
      issues: channelIssues,
    };
  });

  if (input.scheduledAt && Number.isNaN(Date.parse(input.scheduledAt))) {
    errors.push("Invalid scheduledAt timestamp.");
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    timezone: input.timezone || bucket.settings.timezone || "Asia/Ho_Chi_Minh",
    mediaCount: media.length,
    channelResults,
    requiresApprovalBeforeLive: true,
  };
}

// ─── MP63: Media Storage Infrastructure Diagnostics ─────────────────────────
export function getMediaStorageDiagnostics(workspaceId: string, env: NodeJS.ProcessEnv = process.env) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const firebaseBucket = Boolean(env.FIREBASE_STORAGE_BUCKET?.trim());
  const r2Check = hasAllEnv(["CLOUDFLARE_R2_ACCOUNT_ID", "CLOUDFLARE_R2_ACCESS_KEY_ID", "CLOUDFLARE_R2_SECRET_ACCESS_KEY", "CLOUDFLARE_R2_BUCKET"], env);
  const s3Check = hasAllEnv(["S3_ENDPOINT", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_BUCKET"], env);

  const orphans = findOrphanMediaAssets(bucket.mediaAssets).length;
  const seenNames = new Map<string, number>();
  for (const m of bucket.mediaAssets) {
    const key = (m.filename || "").toLowerCase();
    seenNames.set(key, (seenNames.get(key) ?? 0) + 1);
  }
  const duplicateFilenames = Array.from(seenNames.entries())
    .filter(([, count]) => count > 1)
    .map(([name, count]) => ({ filename: name, count }));

  const activeCloudAdapter = r2Check.configured
    ? "cloudflare_r2"
    : s3Check.configured
      ? "s3_compatible"
      : firebaseBucket
        ? "firebase_storage"
        : "local_meta_only";

  return {
    version: V26_VERSION,
    workspaceId,
    activeAdapter: activeCloudAdapter,
    cloudStorageConfigured: activeCloudAdapter !== "local_meta_only",
    adapters: [
      { id: "cloudflare_r2", configured: r2Check.configured, missingEnvVars: r2Check.missing, status: r2Check.configured ? "IMPLEMENTED" : "CONFIGURATION_REQUIRED" },
      { id: "s3_compatible", configured: s3Check.configured, missingEnvVars: s3Check.missing, status: s3Check.configured ? "IMPLEMENTED" : "CONFIGURATION_REQUIRED" },
      { id: "firebase_storage", configured: firebaseBucket, missingEnvVars: firebaseBucket ? [] : ["FIREBASE_STORAGE_BUCKET"], status: firebaseBucket ? "IMPLEMENTED" : "CONFIGURATION_REQUIRED" },
    ],
    assets: {
      totalMetadataRecords: bucket.mediaAssets.length,
      orphanCount: orphans,
      duplicateFilenamesCount: duplicateFilenames.length,
      duplicateFilenames,
    },
    disclosure:
      activeCloudAdapter === "local_meta_only"
        ? "No cloud object storage bucket is configured. SOCIVI tracks metadata only and never claims binary cloud uploads succeeded."
        : `Cloud storage adapter ${activeCloudAdapter} has required environment variables configured.`,
  };
}

// ─── MP65: Contextual AI Operations Assistant (Deterministic + Honest) ───────
export function buildAiOperationsPlan(
  workspaceId: string,
  prompt: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const approvals = defaultV24OperationalStore.listApprovals(workspaceId).filter((a) => a.status === "PENDING");
  const campaigns = defaultV24OperationalStore.listCampaignPlans(workspaceId);
  const scheduler = getSchedulerDiagnostics(workspaceId, undefined, env);
  const media = getMediaStorageDiagnostics(workspaceId, env);
  const connections = getSocialConnectionDiagnostics(env);

  const scheduledDates = new Set<string>();
  for (const item of bucket.contentItems) {
    if (item.scheduledAt) scheduledDates.add(item.scheduledAt.slice(0, 10));
  }
  const missingDays: string[] = [];
  const todayMs = Date.now();
  for (let i = 0; i < 14; i += 1) {
    const d = new Date(todayMs + i * 86_400_000).toISOString().slice(0, 10);
    if (!scheduledDates.has(d)) missingDays.push(d);
  }

  const issues: string[] = [];
  if (scheduler.queue.failedRuns > 0 || scheduler.queue.deadLetterRuns > 0) {
    issues.push(`${scheduler.queue.failedRuns} failed and ${scheduler.queue.deadLetterRuns} dead-letter workflow run(s) need review.`);
  }
  if (approvals.length > 0) {
    issues.push(`${approvals.length} approval request(s) awaiting maker-checker review.`);
  }
  if (media.assets.orphanCount > 0) {
    issues.push(`${media.assets.orphanCount} unlinked media asset(s) can be matched to posts.`);
  }
  if (missingDays.length > 0) {
    issues.push(`${missingDays.length} of the next 14 days have no scheduled posts.`);
  }
  if (connections.configuredCount === 0) {
    issues.push("No live social API credentials configured; operate in DEMO or Manual Workbench mode.");
  }

  const primaryBrand = bucket.brands[0]?.name || workspaceId;
  const workflowDraft = generateWorkflowFromPrompt({
    prompt: prompt?.trim() || `Prepare weekly bilingual campaign for ${primaryBrand} with mandatory human approval`,
    workspaceId,
  });

  const geminiConfigured = Boolean(env.GEMINI_API_KEY?.trim() && env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY");

  return {
    version: V26_VERSION,
    workspaceId,
    synthesisMode: geminiConfigured ? "workspace_grounded_ready_for_gemini" : "deterministic_workspace_grounded",
    geminiApiKeyConfigured: geminiConfigured,
    requiresHumanApproval: true,
    autoPublished: false,
    promptReceived: (prompt || "").trim().slice(0, 400),
    operationalSummary: {
      brandName: primaryBrand,
      totalContent: bucket.contentItems.length,
      activeCampaigns: campaigns.filter((c) => c.status === "ACTIVE").length,
      pendingApprovals: approvals.length,
      missingDaysNext14: missingDays.length,
      issues,
    },
    suggestedCampaignPlan: {
      name: `${primaryBrand} 14-Day Gap Fill Plan`,
      durationDays: 14,
      recommendedDates: missingDays.slice(0, 6),
      pillars: bucket.brands[0]?.contentPillars ?? ["Education", "Product Story", "Community"],
      defaultHashtags: bucket.brands[0]?.defaultHashtags ?? ["#SOCIVI"],
      requiresApproval: true,
    },
    draftWorkflow: {
      name: workflowDraft.workflow.name,
      status: workflowDraft.workflow.status,
      nodeCount: workflowDraft.workflow.nodes.length,
      hasApprovalGate: workflowDraft.workflow.nodes.some((n) => n.type === "approval"),
      validationErrors: workflowDraft.validationErrors,
    },
    disclosure: geminiConfigured
      ? "Action plan grounded in real workspace records. All external actions require explicit operator approval."
      : "Generated deterministically from real workspace records (GEMINI_API_KEY not configured for cloud LLM calls). All external actions require explicit operator approval.",
  };
}

// ─── MP66 & MP67: ROAR Coffee & NEXO Ecosystem Pilot Summaries ──────────────
export function getRoarOperationalPilotSummary() {
  const bucket = defaultPlatformStore.ensureWorkspace(ROAR_PILOT_WORKSPACE_ID);
  const template = ECOSYSTEM_PILOT_TEMPLATES.find((t) => t.pilotId === "roar-coffee") ?? null;
  return {
    version: V26_VERSION,
    workspaceId: ROAR_PILOT_WORKSPACE_ID,
    isDemoSample: bucket.settings.executionMode === "DEMO",
    executionMode: bucket.settings.executionMode,
    timezone: bucket.settings.timezone || "Asia/Ho_Chi_Minh",
    requiredHashtags: ROAR_REQUIRED_HASHTAGS,
    imageRatioSpec: ROAR_THREE_IMAGE_SPEC,
    series: ROAR_CORE_SERIES_V26,
    bilingualRequired: true,
    multiFanpageReady: true,
    recommendedChannels: template?.recommendedChannels ?? ["facebook_pages", "instagram_professional", "tiktok", "youtube"],
    contentCount: bucket.contentItems.length,
    mediaCount: bucket.mediaAssets.length,
    separationNotice: "Sample pilot data stays strictly inside roar-coffee-pilot (DEMO) and is separated from LIVE operational records.",
  };
}

export function getNexoEcosystemPilotSummary() {
  const bucket = defaultPlatformStore.ensureWorkspace(NEXO_PILOT_WORKSPACE_ID);
  const coreBrands = ECOSYSTEM_PILOT_TEMPLATES.filter((t) =>
    (NEXO_ECOSYSTEM_BRAND_IDS as readonly string[]).includes(t.pilotId),
  );
  const otherBrands = ECOSYSTEM_PILOT_TEMPLATES.filter(
    (t) => !(NEXO_ECOSYSTEM_BRAND_IDS as readonly string[]).includes(t.pilotId) && t.pilotId !== "roar-coffee",
  );
  return {
    version: V26_VERSION,
    workspaceId: NEXO_PILOT_WORKSPACE_ID,
    totalEcosystemTemplates: ECOSYSTEM_PILOT_TEMPLATES.length,
    nexoEcosystemCount: coreBrands.length,
    nexoBrands: coreBrands,
    additionalEcosystemBrands: otherBrands,
    centralizedCampaignPlans: defaultV24OperationalStore.listCampaignPlans(NEXO_PILOT_WORKSPACE_ID).length,
    allDemoOrConfigRequired: ECOSYSTEM_PILOT_TEMPLATES.every(
      (t) => t.mode === "DEMO_ONLY" && t.connectionState === "CONFIGURATION_REQUIRED",
    ),
  };
}

// ─── MP69: Operations Control Center (10 Real Diagnostics) ──────────────────
export function buildOperationsControlHealth(
  workspaceId: string,
  requestedTimeZone?: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  const persistence = buildPersistenceAudit(workspaceId, env);
  const scheduler = getSchedulerDiagnostics(workspaceId, requestedTimeZone, env);
  const social = getSocialConnectionDiagnostics(env);
  const media = getMediaStorageDiagnostics(workspaceId, env);
  const approvals = defaultV24OperationalStore.listApprovals(workspaceId).filter((a) => a.status === "PENDING");

  const configRequirements: string[] = [];
  if (!persistence.firestoreConnected) configRequirements.push("Firestore Admin durable database credentials (FIREBASE_ADMIN_ENABLED / project IAM)");
  if (!scheduler.cronSecretConfigured) configRequirements.push("CRON_SECRET for authenticated scheduler ticks");
  if (!media.cloudStorageConfigured) configRequirements.push("Cloud object storage (CLOUDFLARE_R2_* or S3_* or FIREBASE_STORAGE_BUCKET)");
  if (social.configuredCount === 0) configRequirements.push("Official social provider OAuth credentials (Meta, TikTok, YouTube, LinkedIn, X)");
  if (!env.GEMINI_API_KEY?.trim() || env.GEMINI_API_KEY === "MY_GEMINI_API_KEY") {
    configRequirements.push("GEMINI_API_KEY (optional — for cloud AI synthesis)");
  }

  return {
    version: V26_VERSION,
    billingEnabled: false,
    workspaceId,
    measuredAt: new Date().toISOString(),
    runtime: persistence.runtime,
    dataHonesty: "REAL_DIAGNOSTICS_ONLY",
    checks: {
      database: {
        status: persistence.firestoreConnected ? "CONNECTED" : persistence.operationalBackend === "file_atomic" ? "LOCAL_ATOMIC" : "EPHEMERAL_MEMORY",
        backend: persistence.primaryBackend,
        durableCloudReady: persistence.durableCloudReady,
        liveExecutionAllowed: persistence.liveExecutionAllowed,
      },
      scheduler: {
        status: scheduler.paused ? "PAUSED" : scheduler.inMemoryTimersReliableHere ? "ACTIVE_LOCAL" : "CRON_REQUIRED",
        mode: scheduler.mode,
        timezone: scheduler.timezone,
        quietHoursActive: scheduler.quietHoursActive,
        lastHeartbeatAt: scheduler.heartbeat.lastBeatAt,
      },
      queue: {
        scheduledItems: scheduler.queue.scheduledItems,
        queuedRuns: scheduler.queue.queuedRuns,
      },
      failedJobs: {
        failedRuns: scheduler.queue.failedRuns,
        deadLetterRuns: scheduler.queue.deadLetterRuns,
      },
      socialConnections: {
        totalProviders: social.totalProviders,
        configuredCount: social.configuredCount,
        connectedCount: social.connectedCount,
        status: social.configuredCount > 0 ? "OAUTH_READY" : "CONFIGURATION_REQUIRED",
      },
      tokenExpiration: {
        status: social.configuredCount > 0 ? "REQUIRES_USER_OAUTH" : "NO_ACTIVE_TOKENS",
        expiringSoonCount: 0,
      },
      storage: {
        status: media.cloudStorageConfigured ? "CONFIGURED" : "CONFIGURATION_REQUIRED",
        activeAdapter: media.activeAdapter,
        totalMetadataRecords: media.assets.totalMetadataRecords,
        orphanCount: media.assets.orphanCount,
      },
      pendingApprovals: {
        count: approvals.length,
        makerCheckerEnforced: true,
      },
      configurationRequirements: configRequirements,
      deployment: {
        version: V26_VERSION,
        runtime: persistence.runtime,
        billingEnabled: false,
      },
    },
  };
}
