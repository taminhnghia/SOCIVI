/**
 * SOCIVI V2.0 — Primary Platform API Router (`/api/socivi/*`).
 * Keeps `/api/platform/*` and `/api/v13/*` operational for backward compatibility.
 */
import express from "express";
import { resolveVerifiedWorkspace } from "../middleware/workspaceGuard";
import { defaultPlatformStore } from "../persistence/workspacePlatformStore";
import { generateWorkflowFromPrompt } from "../workflows/aiFlowGenerator";
import {
  MAGIC_UPLOAD_STAGES,
  autoLinkMultiImagePackages,
  classifyUploadedFile,
  detectLanguage,
  exportSociviContentPackage,
  extractDocxPlainText,
  findSemanticDuplicates,
  importSociviContentPackage,
  parseMediaFilenameVariant,
  validateSafeExternalImportUrl,
} from "../services/magicUploadService";
import {
  SOCIVI_AI_AGENTS,
  SOCIVI_BUSINESS_EVENTS,
  SOCIVI_COMMERCIAL_PLANS,
  SOCIVI_ECOSYSTEM_CONTRACTS,
  UNIVERSAL_CONNECT_ADAPTERS,
  buildCampaignAutopilotPlan,
  checkBrandCompliance,
  checkWorkspaceQuota,
} from "../services/sociviOsServices";
import {
  ROAR_CONTENT_CODES,
  ROAR_CONTENT_SERIES,
  ROAR_PILOT_WORKSPACE_ID,
  ROAR_THREE_IMAGE_SPEC,
  seedRoarCoffeePilot,
} from "../services/roarCoffeePilot";
import { platformRouter } from "./platformRoutes";

export const sociviRouter = express.Router();

function resolveWs(req: express.Request, res: express.Response): string | null {
  return resolveVerifiedWorkspace(req, res);
}

// Identity & Diagnostics
sociviRouter.get("/info", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  res.json({
    brand: "SOCIVI",
    product: "SOCIVI AI Social Automation OS",
    version: "2.1.0-rc.1",
    taglineEn: "Create. Automate. Publish. Convert.",
    taglineVi: "Sáng tạo. Tự động hóa. Lan tỏa. Chuyển đổi.",
    statement: "One Platform. Infinite Possibilities.",
    workspaceId: ws,
    executionMode: bucket.settings.executionMode,
    timezone: bucket.settings.timezone || "Asia/Ho_Chi_Minh",
    store: defaultPlatformStore.getStatus(),
    hierarchy: ["Organization", "Workspace", "Brand", "Campaign", "Series", "Content", "PublishingJob"],
    aliases: ["/api/socivi", "/api/platform", "/api/v13"],
    timestamp: new Date().toISOString(),
  });
});

// ─── Magic Upload Helpers ───────────────────────────────────────────────────
sociviRouter.post("/magic-upload/classify", (req, res) => {
  const body = req.body as { fileNames?: string[]; sampleText?: string; importUrl?: string };
  const files = (body.fileNames ?? []).map((fn) => ({ fileName: fn, ...classifyUploadedFile(fn) }));
  const urlCheck = body.importUrl ? validateSafeExternalImportUrl(body.importUrl) : null;
  const language = body.sampleText ? detectLanguage(body.sampleText) : null;
  const ws = resolveWs(req, res);
  if (!ws) return;
  const existing = defaultPlatformStore.ensureWorkspace(ws).contentItems;
  const semanticDuplicates = body.sampleText ? findSemanticDuplicates(body.sampleText, existing) : [];
  res.json({ files, urlCheck, language, semanticDuplicates });
});

sociviRouter.post("/magic-upload/docx-preview", (req, res) => {
  try {
    const base64Data = String((req.body as { base64Data?: string }).base64Data || "");
    if (!base64Data) {
      res.status(400).json({ error: "base64Data is required." });
      return;
    }
    const text = extractDocxPlainText(base64Data);
    res.json({ text, language: detectLanguage(text), untrustedData: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "DOCX extraction failed." });
  }
});

sociviRouter.post("/magic-upload/auto-link-media", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  res.json(autoLinkMultiImagePackages(ws));
});

// ─── Portable Content Package (`campaign.socivi.zip`) ──────────────────────
sociviRouter.post("/packages/export", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const campaign = typeof (req.body as { campaign?: string }).campaign === "string"
    ? (req.body as { campaign?: string }).campaign
    : undefined;
  const pkg = exportSociviContentPackage(ws, campaign);
  res.json(pkg);
});

sociviRouter.post("/packages/import", (req, res) => {
  try {
    const ws = resolveWs(req, res);
  if (!ws) return;
    const base64Zip = String((req.body as { base64Zip?: string }).base64Zip || "");
    if (!base64Zip) {
      res.status(400).json({ error: "base64Zip is required." });
      return;
    }
    const result = importSociviContentPackage(ws, base64Zip);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Package import failed." });
  }
});

// ─── Flow Studio AI Mode ────────────────────────────────────────────────────
sociviRouter.post("/workflows/ai-generate", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const body = req.body as { prompt?: string; brandId?: string; saveAsDraft?: boolean };
  const generated = generateWorkflowFromPrompt({
    prompt: body.prompt || "",
    workspaceId: ws,
    brandId: body.brandId,
  });
  if (body.saveAsDraft) {
    const bucket = defaultPlatformStore.ensureWorkspace(ws);
    bucket.workflows.unshift(generated.workflow);
    defaultPlatformStore.persist();
  }
  res.status(201).json(generated);
});

// ─── Brand Brain Compliance ─────────────────────────────────────────────────
sociviRouter.post("/brand-brain/check", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const body = req.body as { text?: string; brandId?: string };
  const brand = bucket.brands.find((b) => b.brandId === body.brandId) || bucket.brands[0] || {
    name: "SOCIVI",
    forbiddenWords: [],
    toneOfVoice: "",
    defaultHashtags: [],
  };
  res.json(checkBrandCompliance(body.text || "", brand));
});

// ─── Campaign Autopilot ─────────────────────────────────────────────────────
sociviRouter.post("/campaigns/autopilot", (req, res) => {
  const body = req.body as Partial<Parameters<typeof buildCampaignAutopilotPlan>[0]>;
  const plan = buildCampaignAutopilotPlan({
    brandName: body.brandName || "ROAR Coffee",
    product: body.product || "Specialty Coffee Line",
    objective: body.objective || "Tăng nhận diện & lead B2B",
    audience: body.audience || "Chủ quán & người yêu cà phê",
    durationDays: body.durationDays ?? 7,
    channels: body.channels ?? ["facebook_pages", "instagram_professional"],
    postsPerDay: body.postsPerDay ?? 2,
    languages: body.languages ?? ["vi", "en"],
  });
  res.json(plan);
});

// ─── Magic Upload 2.0 Stages & Filename Variant Parser ──────────────────────
sociviRouter.get("/magic-upload/stages", (_req, res) => {
  res.json({
    stages: MAGIC_UPLOAD_STAGES,
    threeImageSpec: ROAR_THREE_IMAGE_SPEC,
  });
});

sociviRouter.post("/magic-upload/parse-filenames", (req, res) => {
  const fileNames = Array.isArray((req.body as { fileNames?: unknown }).fileNames)
    ? ((req.body as { fileNames: unknown[] }).fileNames.map(String))
    : [];
  res.json({
    parsed: fileNames.map((fn) => ({ fileName: fn, ...parseMediaFilenameVariant(fn) })),
  });
});

// ─── AI Agent Team (8 Agents) ───────────────────────────────────────────────
sociviRouter.get("/agents", (_req, res) => {
  res.json({ total: SOCIVI_AI_AGENTS.length, agents: SOCIVI_AI_AGENTS });
});

// ─── Universal Connect (19 Adapters) & Ecosystem (10 Contracts + 9 Events) ───
sociviRouter.get("/universal-connect", (_req, res) => {
  res.json({ total: UNIVERSAL_CONNECT_ADAPTERS.length, adapters: UNIVERSAL_CONNECT_ADAPTERS });
});

sociviRouter.get("/ecosystem-contracts", (_req, res) => {
  res.json({ total: SOCIVI_ECOSYSTEM_CONTRACTS.length, contracts: SOCIVI_ECOSYSTEM_CONTRACTS });
});

sociviRouter.get("/ecosystem/events", (_req, res) => {
  res.json({ total: SOCIVI_BUSINESS_EVENTS.length, events: SOCIVI_BUSINESS_EVENTS });
});

// ─── Commercial SaaS Plans (6 Tiers) & Quota Metering (billingEnabled: false) ─
sociviRouter.get("/plans", (_req, res) => {
  res.json({ billingEnabled: false, total: SOCIVI_COMMERCIAL_PLANS.length, plans: SOCIVI_COMMERCIAL_PLANS });
});

sociviRouter.get("/quotas", (req, res) => {
  const ws = resolveWs(req, res);
  if (!ws) return;
  const bucket = defaultPlatformStore.ensureWorkspace(ws);
  const planId = typeof req.query.planId === "string" ? req.query.planId : "free";
  const storageMb = Math.round((defaultPlatformStore.getUsageBytes(ws) / (1024 * 1024)) * 100) / 100;
  res.json(
    checkWorkspaceQuota({
      planId,
      usage: {
        brands: bucket.brands.length,
        monthlyPosts: bucket.contentItems.length,
        storageMb,
        workflowRuns: bucket.workflowRuns.length,
        aiCredits: bucket.settings.aiCallsCount,
      },
    }),
  );
});

// ─── ROAR Coffee & NEXO Pilot V2.1 ──────────────────────────────────────────
sociviRouter.post("/pilot/roar/seed", (_req, res) => {
  const bucket = seedRoarCoffeePilot(defaultPlatformStore);
  res.json({
    workspaceId: ROAR_PILOT_WORKSPACE_ID,
    executionMode: bucket.settings.executionMode,
    series: ROAR_CONTENT_SERIES,
    codes: ROAR_CONTENT_CODES,
    threeImageSpec: ROAR_THREE_IMAGE_SPEC,
    contentCount: bucket.contentItems.length,
    mediaCount: bucket.mediaAssets.length,
  });
});

// Mount legacy /api/platform routes transparently under /api/socivi as well
sociviRouter.use("/", platformRouter);
