/**
 * SOCIVI V2.7.0-rc.1 — Live Operations & Product Experience Services (MP71–MP83).
 *
 * Strictly preserves all MP01–MP70 stores, APIs, and honesty guarantees:
 * - Zero fake social connections, uploads, analytics, or external AI calls.
 * - Never exposes secret environment variable values or service account keys.
 * - Never silently overwrites approved content during Content Master sync.
 * - billingEnabled strictly remains false.
 */
import fs from "node:fs";
import path from "node:path";
import { defaultPlatformStore, type ContentMasterItem } from "../persistence/workspacePlatformStore";
import { defaultV24OperationalStore } from "../persistence/v24OperationalStore";
import { ECOSYSTEM_PILOT_TEMPLATES } from "./ecosystemPilotTemplates";
import { ROAR_PILOT_WORKSPACE_ID, ROAR_REQUIRED_HASHTAGS, ROAR_THREE_IMAGE_SPEC } from "./roarCoffeePilot";
import { NEXO_PILOT_WORKSPACE_ID } from "./nexoPilot";

export const V27_TARGET_VERSION = "2.7.0-rc.1" as const;

export const ALLOWED_ASPECT_RATIOS = ["1:1", "4:5", "9:16", "16:9"] as const;
export const ALLOWED_MEDIA_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "application/pdf",
] as const;

export const CANONICAL_CONTENT_MASTER_FIELDS = [
  "contentCode",
  "brandId",
  "campaignId",
  "seriesCode",
  "title",
  "captionVi",
  "captionEn",
  "hashtags",
  "mediaAssets",
  "channels",
  "scheduledAt",
  "timezone",
  "status",
  "approvalStatus",
  "sourceReference",
] as const;

export type V27ProviderStatus =
  | "CONNECTED"
  | "CONFIGURATION_REQUIRED"
  | "TOKEN_EXPIRED"
  | "PERMISSION_REQUIRED"
  | "MANUAL_ONLY"
  | "UNSUPPORTED";

export const WORKFLOW_STUDIO_20_MODES = ["simple", "template", "advanced"] as const;
export const WORKFLOW_STUDIO_20_NODES = [
  "Trigger",
  "Import",
  "AI Generate",
  "Transform",
  "Media",
  "Condition",
  "Delay",
  "Approval",
  "Schedule",
  "Publish",
  "Notify",
  "Analytics",
  "Error Handler",
] as const;

export const ROAR_PILOT_SERIES_V27 = [
  { code: "CJ", name: "Coffee Journey", cadence: "configurable", format: "3-image package (4:5, 1:1, 1:1)" },
  { code: "RWM", name: "ROAR World Menu", cadence: "configurable", format: "Image / Short video (9:16)" },
  { code: "RCF", name: "ROAR Coffee Fast", cadence: "configurable", format: "Short video / Reel / 1:1" },
  { code: "J", name: "ROAR Journal", cadence: "configurable", format: "Editorial + 4:5 cover" },
  { code: "NP", name: "Nutrition 360", cadence: "configurable", format: "Infographic 4:5 / Carousel" },
] as const;

export const NEXO_ECOSYSTEM_14_BRAND_IDS = [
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
  "hoc-hanh",
  "viecai",
  "imix",
  "roar-erp-suite",
] as const;

// ─── MP71: CI/CD & Lockfile Alignment Diagnostics ───────────────────────────
export function getCiCdAlignmentStatus(rootDir: string = process.cwd()) {
  const readText = (rel: string): string => {
    const target = path.join(rootDir, rel);
    return fs.existsSync(target) ? fs.readFileSync(target, "utf8").trim() : "";
  };

  const bunVersionFile = readText(".bun-version");
  const nodeVersionFile = readText(".node-version");
  const ciYaml = readText(".github/workflows/ci.yml");
  const schedulerYaml = readText(".github/workflows/socivi-scheduler.yml");

  let lockfileVersion: number | null = null;
  try {
    const rawLock = readText("bun.lock");
    const match = rawLock.match(/"lockfileVersion"\s*:\s*(\d+)/);
    if (match) lockfileVersion = Number(match[1]);
  } catch {
    lockfileVersion = null;
  }

  const ciBunMatches = Array.from(ciYaml.matchAll(/bun-version:\s*"([^"]+)"/g)).map((m) => m[1]);
  const allCiBunAligned = ciBunMatches.length > 0 && ciBunMatches.every((v) => v === bunVersionFile);
  const frozenLockfileEnforced = ciYaml.includes("bun install --frozen-lockfile");
  const firebaseToolsPinned = /firebase-tools@\d+\.\d+\.\d+/.test(ciYaml);
  const deployGateEnforced =
    ciYaml.includes("needs: [verify, security, firebase-emulator]") &&
    ciYaml.includes("if: github.event_name == 'push' && github.ref == 'refs/heads/main'");

  return {
    bunVersionFile,
    nodeVersionFile,
    lockfileVersion,
    ciBunVersions: ciBunMatches,
    allCiBunAligned,
    frozenLockfileEnforced,
    firebaseToolsPinned,
    deployGateEnforced,
    schedulerConcurrencySafe: schedulerYaml.includes("concurrency:"),
    unknownLockfileVersionResolved: lockfileVersion === 2 && allCiBunAligned && bunVersionFile !== "1.2.5",
  };
}

// ─── MP72: Vercel Deployment Readiness ──────────────────────────────────────
export function getVercelDeploymentReadiness(env: NodeJS.ProcessEnv = process.env, rootDir: string = process.cwd()) {
  const vercelPath = path.join(rootDir, "vercel.json");
  let config: Record<string, unknown> = {};
  if (fs.existsSync(vercelPath)) {
    try {
      config = JSON.parse(fs.readFileSync(vercelPath, "utf8")) as Record<string, unknown>;
    } catch {
      config = {};
    }
  }
  const rewrites = Array.isArray(config.rewrites) ? (config.rewrites as Array<{ source?: string; destination?: string }>) : [];
  const crons = Array.isArray(config.crons) ? (config.crons as Array<{ path?: string; schedule?: string }>) : [];
  const vercelEnv = env.VERCEL_ENV || (env.NODE_ENV === "production" ? "production" : "development");

  return {
    environment: vercelEnv === "production" || vercelEnv === "preview" ? vercelEnv : "development",
    apiRewritePresent: rewrites.some((r) => r.source === "/api/(.*)" && r.destination === "/api/index"),
    spaFallbackPresent: rewrites.some(
      (r) => r.destination === "/index.html" && (r.source === "/(.*)" || Boolean(r.source?.startsWith("/((?!"))),
    ),
    cronConfigured: crons.length > 0,
    crons,
    ephemeralDiskRisk: Boolean(env.VERCEL) && env.FIREBASE_ADMIN_ENABLED !== "true",
    deployHookConfigured: Boolean(env.VERCEL_DEPLOY_HOOK_URL?.trim()),
    rollbackProcedure: "Promote previous immutable deployment in Vercel Deployments UI or run vercel rollback <deployment-url>.",
  };
}

// ─── MP73: Firebase Production Readiness ────────────────────────────────────
export function getFirebaseReadiness(workspaceId: string, env: NodeJS.ProcessEnv = process.env, rootDir: string = process.cwd()) {
  const hasRules = fs.existsSync(path.join(rootDir, "firestore.rules"));
  const hasIndexes = fs.existsSync(path.join(rootDir, "firestore.indexes.json"));
  const hasFirebaseJson = fs.existsSync(path.join(rootDir, "firebase.json"));
  const hasClientConfig = fs.existsSync(path.join(rootDir, "firebase-applet-config.json"));
  const adminEnabled = env.FIREBASE_ADMIN_ENABLED === "true";

  return {
    workspaceId,
    filesPresent: {
      firebaseJson: hasFirebaseJson,
      firestoreRules: hasRules,
      firestoreIndexes: hasIndexes,
      clientConfig: hasClientConfig,
    },
    adminSdkEnabled: adminEnabled,
    requireBackendAuth: env.REQUIRE_BACKEND_AUTH === "true",
    requireDurableQueue: env.REQUIRE_DURABLE_QUEUE === "true",
    emulatorHostConfigured: Boolean(env.FIRESTORE_EMULATOR_HOST?.trim()),
    liveModeAllowed: adminEnabled && env.REQUIRE_DURABLE_QUEUE === "true" && env.REQUIRE_BACKEND_AUTH === "true",
    note: adminEnabled
      ? "Verify project IAM grants (roles/datastore.user) before promoting LIVE writes."
      : "Server-side Firestore Admin persistence requires a user-owned GCP/Firebase project with IAM enabled. Local atomic JSON stays non-LIVE.",
  };
}

// ─── MP74: Official Social Provider Status Matrix (6 Honest States) ─────────
export function getSocialProviderStatusMatrix(env: NodeJS.ProcessEnv = process.env) {
  const specs: Array<{
    id: string;
    displayName: string;
    officialApi: string;
    envKeys: string[];
    pendingReview?: boolean;
    firstCommentSupported: boolean;
    supportedFormats: string[];
    maxChars: number;
  }> = [
    { id: "facebook_pages", displayName: "Facebook Pages", officialApi: "Meta Graph API", envKeys: ["FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET"], firstCommentSupported: true, supportedFormats: ["text", "image", "carousel", "video", "reel"], maxChars: 63206 },
    { id: "instagram_professional", displayName: "Instagram Professional", officialApi: "Instagram Graph API", envKeys: ["FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET"], firstCommentSupported: true, supportedFormats: ["image", "carousel", "reel", "story"], maxChars: 2200 },
    { id: "threads", displayName: "Threads", officialApi: "Meta Threads API", envKeys: ["THREADS_APP_ID", "THREADS_APP_SECRET"], pendingReview: true, firstCommentSupported: false, supportedFormats: ["text", "image", "video"], maxChars: 500 },
    { id: "tiktok", displayName: "TikTok", officialApi: "TikTok Content Posting API", envKeys: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"], firstCommentSupported: false, supportedFormats: ["video", "photo_carousel"], maxChars: 2200 },
    { id: "youtube", displayName: "YouTube", officialApi: "YouTube Data API v3", envKeys: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"], firstCommentSupported: true, supportedFormats: ["video", "short"], maxChars: 5000 },
    { id: "linkedin_org", displayName: "LinkedIn", officialApi: "LinkedIn Community Management API", envKeys: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"], pendingReview: true, firstCommentSupported: true, supportedFormats: ["text", "image", "carousel", "video"], maxChars: 3000 },
    { id: "x_twitter", displayName: "X (Twitter)", officialApi: "X API v2", envKeys: ["X_CLIENT_ID", "X_CLIENT_SECRET"], firstCommentSupported: false, supportedFormats: ["text", "image", "video"], maxChars: 280 },
  ];

  const providers = specs.map((spec) => {
    const missingEnvVars = spec.envKeys.filter((k) => !env[k]?.trim());
    const configured = missingEnvVars.length === 0;
    const status: V27ProviderStatus = !configured
      ? "CONFIGURATION_REQUIRED"
      : spec.pendingReview
        ? "PERMISSION_REQUIRED"
        : "MANUAL_ONLY";

    return {
      providerId: spec.id,
      displayName: spec.displayName,
      officialApi: spec.officialApi,
      status: status as V27ProviderStatus,
      configured,
      missingEnvVars,
      encryptedTokenStorageRequired: true,
      firstCommentSupported: spec.firstCommentSupported,
      supportedFormats: spec.supportedFormats,
      maxChars: spec.maxChars,
      simulatedConnection: false,
    };
  });

  return {
    allowedStates: ["CONNECTED", "CONFIGURATION_REQUIRED", "TOKEN_EXPIRED", "PERMISSION_REQUIRED", "MANUAL_ONLY", "UNSUPPORTED"],
    connectedCount: providers.filter((p) => p.status === "CONNECTED").length,
    providers,
  };
}

// ─── MP75: Calendar / Queue Reschedule & Cancel ─────────────────────────────
export function rescheduleContentItem(input: {
  workspaceId: string;
  contentId: string;
  scheduledAt: string;
  timezone?: string;
  actor?: string;
}) {
  const parsed = Date.parse(input.scheduledAt);
  if (Number.isNaN(parsed)) {
    return { ok: false as const, error: "Invalid scheduledAt timestamp." };
  }
  const bucket = defaultPlatformStore.ensureWorkspace(input.workspaceId);
  const item = bucket.contentItems.find((c) => c.id === input.contentId);
  if (!item) return { ok: false as const, notFound: true, error: "Content item not found in workspace." };

  const previous = item.scheduledAt;
  item.scheduledAt = new Date(parsed).toISOString();
  if (item.approvalStatus === "approved") {
    item.publishStatus = "scheduled";
  }
  item.updatedAt = new Date().toISOString();

  defaultPlatformStore.appendAudit(
    input.workspaceId,
    input.actor || "operator",
    "calendar.rescheduled",
    `Rescheduled ${item.contentCode || item.id} from ${previous || "unscheduled"} to ${item.scheduledAt} (${input.timezone || "Asia/Ho_Chi_Minh"}).`,
  );
  defaultPlatformStore.persist();
  return { ok: true as const, item };
}

export function cancelScheduledContentItem(input: {
  workspaceId: string;
  contentId: string;
  actor?: string;
}) {
  const bucket = defaultPlatformStore.ensureWorkspace(input.workspaceId);
  const item = bucket.contentItems.find((c) => c.id === input.contentId);
  if (!item) return { ok: false as const, notFound: true, error: "Content item not found in workspace." };

  item.scheduledAt = null;
  item.publishStatus = "unscheduled";
  item.updatedAt = new Date().toISOString();
  defaultPlatformStore.appendAudit(
    input.workspaceId,
    input.actor || "operator",
    "calendar.schedule_cancelled",
    `Cancelled schedule for ${item.contentCode || item.id}.`,
  );
  defaultPlatformStore.persist();
  return { ok: true as const, item };
}

// ─── MP76: Media Upload Spec Validator ──────────────────────────────────────
export function validateMediaUploadSpec(input: {
  workspaceId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  aspectRatio?: string;
}) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const maxBytes = input.mimeType.startsWith("video/") ? 100 * 1024 * 1024 : 20 * 1024 * 1024;

  if (!input.filename?.trim() || /\.\.|\/|\\/.test(input.filename)) {
    errors.push("Invalid filename.");
  }
  if (!(ALLOWED_MEDIA_MIMES as readonly string[]).includes(input.mimeType)) {
    errors.push(`Unsupported MIME type: ${input.mimeType}.`);
  }
  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0 || input.sizeBytes > maxBytes) {
    errors.push(`File size must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))} MB.`);
  }
  if (input.aspectRatio && !(ALLOWED_ASPECT_RATIOS as readonly string[]).includes(input.aspectRatio)) {
    warnings.push(`Aspect ratio ${input.aspectRatio} is outside standard formats (1:1, 4:5, 9:16, 16:9).`);
  }

  const bucket = defaultPlatformStore.ensureWorkspace(input.workspaceId);
  const isDuplicate = bucket.mediaAssets.some(
    (m) => m.filename.toLowerCase() === (input.filename || "").trim().toLowerCase(),
  );
  if (isDuplicate) warnings.push(`Filename ${input.filename} already exists in workspace library.`);

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    duplicateDetected: isDuplicate,
    supportedRatios: ALLOWED_ASPECT_RATIOS,
  };
}

// ─── MP77: Content Master Sync Dry-Run Preview (Protects Approved Content) ──
export function previewContentMasterSync(
  workspaceId: string,
  rows: Array<Record<string, unknown>>,
) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const byCode = new Map<string, ContentMasterItem>();
  for (const item of bucket.contentItems) {
    if (item.contentCode) byCode.set(item.contentCode.toLowerCase(), item);
  }

  let newCount = 0;
  let updateCandidateCount = 0;
  let protectedApprovedCount = 0;
  let invalidCount = 0;
  const actions: Array<{ contentCode: string; action: "CREATE" | "UPDATE" | "PROTECTED_APPROVED" | "INVALID"; reason: string }> = [];

  for (const row of rows.slice(0, 200)) {
    const code = String(row.contentCode || "").trim();
    const title = String(row.title || "").trim();
    if (!code || !title) {
      invalidCount += 1;
      actions.push({ contentCode: code || "(missing)", action: "INVALID", reason: "contentCode and title are required." });
      continue;
    }
    const existing = byCode.get(code.toLowerCase());
    if (!existing) {
      newCount += 1;
      actions.push({ contentCode: code, action: "CREATE", reason: "New canonical record." });
    } else if (existing.approvalStatus === "approved") {
      protectedApprovedCount += 1;
      actions.push({
        contentCode: code,
        action: "PROTECTED_APPROVED",
        reason: "Existing content is approved; sync will never overwrite approved content silently.",
      });
    } else {
      updateCandidateCount += 1;
      actions.push({ contentCode: code, action: "UPDATE", reason: "Matches existing unapproved draft." });
    }
  }

  return {
    dryRun: true,
    canonicalFields: CANONICAL_CONTENT_MASTER_FIELDS,
    totalReceived: rows.length,
    newCount,
    updateCandidateCount,
    protectedApprovedCount,
    invalidCount,
    actions,
  };
}

// ─── MP78: Universal Publishing Studio Draft Save & Duplicate ───────────────
export function saveStudioDraft(input: {
  workspaceId: string;
  brandId?: string;
  contentCode?: string;
  title: string;
  captionVi: string;
  captionEn?: string;
  hashtags?: string[];
  mediaFilenames?: string[];
  targetChannels: string[];
  scheduledAt?: string;
  firstComment?: string;
}) {
  const bucket = defaultPlatformStore.ensureWorkspace(input.workspaceId);
  const now = new Date().toISOString();
  const code = (input.contentCode || `DRAFT-${Date.now().toString(36).toUpperCase()}`).trim();
  const item: ContentMasterItem = {
    id: `cnt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    workspaceId: input.workspaceId,
    brandId: input.brandId || bucket.brands[0]?.brandId || "default-brand",
    contentCode: code,
    campaign: "studio-drafts",
    series: code.replace(/\d+.*$/, "") || "GEN",
    pillar: "General",
    title: input.title.trim().slice(0, 200),
    captionVi: input.captionVi.trim().slice(0, 5000),
    captionEn: (input.captionEn || "").trim().slice(0, 5000),
    otherLanguages: {},
    imagePrompt: "",
    videoPrompt: "",
    mediaFilenames: (input.mediaFilenames ?? []).filter(Boolean).slice(0, 10),
    matchedMediaIds: [],
    targetChannels: input.targetChannels.slice(0, 10),
    scheduledAt: input.scheduledAt && !Number.isNaN(Date.parse(input.scheduledAt)) ? new Date(input.scheduledAt).toISOString() : null,
    timezone: bucket.settings.timezone || "Asia/Ho_Chi_Minh",
    approvalStatus: "draft",
    publishStatus: "unscheduled",
    externalPostIds: {},
    metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
    tags: [
      ...(input.firstComment ? ["has-first-comment"] : []),
      ...(input.hashtags ?? []).filter(Boolean).slice(0, 10),
    ],
    version: 1,
    versionHistory: [{ version: 1, at: now, actor: "operator", note: "Created via Studio Draft", snapshotTitle: input.title.trim().slice(0, 200) }],
    createdAt: now,
    updatedAt: now,
  };
  bucket.contentItems.unshift(item);
  defaultPlatformStore.appendAudit(input.workspaceId, "operator", "studio.draft_saved", `Saved draft ${item.contentCode}.`);
  defaultPlatformStore.persist();
  return item;
}

export function duplicateStudioPost(workspaceId: string, contentId: string) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const orig = bucket.contentItems.find((c) => c.id === contentId);
  if (!orig) return null;
  const now = new Date().toISOString();
  const copy: ContentMasterItem = {
    ...orig,
    id: `cnt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    contentCode: `${orig.contentCode || "POST"}-COPY`,
    title: `${orig.title} (Copy)`,
    approvalStatus: "draft",
    publishStatus: "unscheduled",
    scheduledAt: null,
    externalPostIds: {},
    version: 1,
    versionHistory: [{ version: 1, at: now, actor: "operator", note: `Duplicated from ${orig.contentCode || orig.id}`, snapshotTitle: `${orig.title} (Copy)` }],
    createdAt: now,
    updatedAt: now,
  };
  bucket.contentItems.unshift(copy);
  defaultPlatformStore.appendAudit(workspaceId, "operator", "studio.duplicated", `Duplicated ${orig.contentCode || orig.id}.`);
  defaultPlatformStore.persist();
  return copy;
}

// ─── MP79: Smart Content Calendar Snapshot ──────────────────────────────────
export function getSmartCalendarSnapshot(
  workspaceId: string,
  filters: { brandId?: string; channel?: string; status?: string; timezone?: string; days?: number } = {},
) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const tz = filters.timezone || bucket.settings.timezone || "Asia/Ho_Chi_Minh";
  const windowDays = Math.min(31, Math.max(7, Number(filters.days ?? 14)));

  const items = bucket.contentItems.filter((item) => {
    if (filters.brandId && item.brandId !== filters.brandId) return false;
    if (filters.channel && !item.targetChannels.includes(filters.channel)) return false;
    if (filters.status && item.publishStatus !== filters.status && item.approvalStatus !== filters.status) return false;
    return true;
  });

  // Detect channel + hour conflicts
  const slotMap = new Map<string, string[]>();
  for (const item of items) {
    if (!item.scheduledAt) continue;
    const hourKey = item.scheduledAt.slice(0, 13);
    for (const ch of item.targetChannels) {
      const k = `${ch}|${hourKey}`;
      const list = slotMap.get(k) ?? [];
      list.push(item.contentCode || item.id);
      slotMap.set(k, list);
    }
  }
  const conflicts = Array.from(slotMap.entries())
    .filter(([, codes]) => codes.length > 1)
    .map(([key, codes]) => {
      const [channel, hourBucket] = key.split("|");
      return { channel, hourBucket, contentCodes: codes };
    });

  const scheduledDates = new Set(items.filter((i) => i.scheduledAt).map((i) => i.scheduledAt!.slice(0, 10)));
  const gapDates: string[] = [];
  const nowMs = Date.now();
  for (let i = 0; i < windowDays; i += 1) {
    const d = new Date(nowMs + i * 86_400_000).toISOString().slice(0, 10);
    if (!scheduledDates.has(d)) gapDates.push(d);
  }

  return {
    workspaceId,
    timezone: tz,
    totalItems: items.length,
    scheduledCount: items.filter((i) => Boolean(i.scheduledAt)).length,
    conflicts,
    gapDates,
    items: items.slice(0, 150).map((i) => ({
      contentId: i.id,
      contentCode: i.contentCode,
      brandId: i.brandId,
      title: i.title,
      targetChannels: i.targetChannels,
      scheduledAt: i.scheduledAt ?? null,
      approvalStatus: i.approvalStatus,
      publishStatus: i.publishStatus,
    })),
  };
}

// ─── MP80: Workflow Studio 2.0 Metadata ─────────────────────────────────────
export function getWorkflowStudio20Meta() {
  return {
    modes: WORKFLOW_STUDIO_20_MODES,
    nodes: WORKFLOW_STUDIO_20_NODES,
    requiresApprovalBeforeAiPublish: true,
    duplicateEngineCreated: false,
  };
}

// ─── MP81: AI Content Factory (Draft-Only + Honest Provider Check) ──────────
export function buildAiContentFactoryDraft(
  workspaceId: string,
  input: { topic: string; brandId?: string; channels?: string[] },
  env: NodeJS.ProcessEnv = process.env,
) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const brand = bucket.brands.find((b) => b.brandId === input.brandId) ?? bucket.brands[0];
  const brandName = brand?.name || workspaceId;
  const tags = brand?.defaultHashtags?.slice(0, 3) ?? ["#SOCIVI"];
  const topic = (input.topic || "Weekly Brand Story").trim().slice(0, 180);
  const geminiConfigured = Boolean(env.GEMINI_API_KEY?.trim() && env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY");

  return {
    status: "draft" as const,
    requiresHumanApproval: true,
    externalAiCalled: false,
    providerConfigured: geminiConfigured,
    providerMode: geminiConfigured ? "GEMINI_CONFIGURED_READY" : "CONFIGURATION_REQUIRED_LOCAL_DRAFT",
    budgetControl: {
      billingEnabled: false,
      estimatedExternalCostUsd: 0,
    },
    brandName,
    topic,
    captionVi: `${topic} — Góc nhìn thực tế từ ${brandName}. ${tags.join(" ")}`,
    captionEn: `${topic} — Practical perspective from ${brandName}. ${tags.join(" ")}`,
    suggestedHashtags: tags,
    imagePrompt: `Flat editorial visual for ${brandName} illustrating "${topic}", clean framing, 4:5 aspect ratio.`,
    videoScriptOutline: [
      `0–3s Hook: Highlight the key question behind "${topic}".`,
      `3–15s Value: Share one concrete takeaway aligned with ${brandName}.`,
      `15–25s CTA: Invite comments or direct messages.`,
    ],
    repurposingChannels: input.channels?.length ? input.channels : ["facebook_pages", "instagram_professional", "linkedin_org"],
    disclosure: geminiConfigured
      ? "Prepared as an editable draft using Brand DNA context. Explicit approval is required before publishing."
      : "Prepared locally from Brand DNA context (GEMINI_API_KEY not configured; no external AI call executed). Explicit approval is required before publishing.",
  };
}

// ─── MP82 & MP83: ROAR Coffee & 14-Brand NEXO Ecosystem Live Pilot Readiness ─
export function getEcosystemPilotsV27() {
  const roarBucket = defaultPlatformStore.ensureWorkspace(ROAR_PILOT_WORKSPACE_ID);
  const nexoBucket = defaultPlatformStore.ensureWorkspace(NEXO_PILOT_WORKSPACE_ID);
  const nexoBrands = ECOSYSTEM_PILOT_TEMPLATES.filter((t) =>
    (NEXO_ECOSYSTEM_14_BRAND_IDS as readonly string[]).includes(t.pilotId),
  );

  return {
    roar: {
      workspaceId: ROAR_PILOT_WORKSPACE_ID,
      isolatedUntilVerified: true,
      officialScheduleLoaded: false,
      requiredHashtags: ROAR_REQUIRED_HASHTAGS,
      imageRatioSpec: ROAR_THREE_IMAGE_SPEC,
      series: ROAR_PILOT_SERIES_V27,
      contentCount: roarBucket.contentItems.length,
    },
    nexoEcosystem: {
      workspaceId: NEXO_PILOT_WORKSPACE_ID,
      totalBrands: nexoBrands.length,
      brands: nexoBrands.map((b) => ({
        pilotId: b.pilotId,
        name: b.name,
        contentCodePrefix: b.contentCodePrefix,
        domain: b.domain,
        mode: b.mode,
        connectionState: b.connectionState,
      })),
      centralizedCampaigns: defaultV24OperationalStore.listCampaignPlans(NEXO_PILOT_WORKSPACE_ID).length,
      autoCreatedLiveAccounts: false,
    },
  };
}
