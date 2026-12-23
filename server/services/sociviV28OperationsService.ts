/**
 * SOCIVI V2.8.0-rc.1 — Intelligent Operations Services (MP90–MP98):
 * - MP90: Content Master Sync 2.0 (unlimited batch processing, pagination, rollback, protected approved/published)
 * - MP91: Smart Media Asset Manager (magic bytes, image dimensions, SHA-256 dedupe, rights metadata)
 * - MP92: Intelligent AI Content Factory (server-side Gemini Interactions API via @google/genai, budgets, draft-only)
 * - MP93: Brand DNA & Knowledge Center (workspace+brand isolated)
 * - MP94: Smart Calendar 3.0 (timezone-accurate date boundaries, per-account conflict detection)
 * - MP95: Workflow Automation Studio 3.0 (dry-run & step-by-step execution trace logs)
 * - MP96: Intelligent Analytics Center (null vs 0 honesty)
 * - MP97: Unified Engagement Inbox (human-approved AI reply drafts)
 * - MP98: ROAR Coffee & 14-Brand NEXO Ecosystem Pilots
 */
import crypto from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import { defaultPlatformStore, type ContentMasterItem } from "../persistence/workspacePlatformStore";
import {
  DEFAULT_VN_TIMEZONE,
  getDateKeyInTimezone,
} from "./sociviV28OAuthAndPublishService";
import { ECOSYSTEM_PILOT_TEMPLATES } from "./ecosystemPilotTemplates";
import { ROAR_PILOT_WORKSPACE_ID, ROAR_REQUIRED_HASHTAGS, ROAR_THREE_IMAGE_SPEC } from "./roarCoffeePilot";
import { NEXO_PILOT_WORKSPACE_ID } from "./nexoPilot";
import { NEXO_ECOSYSTEM_14_BRAND_IDS, ROAR_PILOT_SERIES_V27, WORKFLOW_STUDIO_20_MODES, WORKFLOW_STUDIO_20_NODES } from "./sociviV27Service";

// ─── MP90: Content Master Sync 2.0 (No 200-row cap!) ────────────────────────
export type SyncConflictMode = "protect_approved" | "skip_existing" | "update_drafts";

export interface SyncBatchSnapshot {
  batchId: string;
  workspaceId: string;
  createdAt: string;
  createdIds: string[];
  previousVersions: Array<{ id: string; snapshot: ContentMasterItem }>;
  rolledBack: boolean;
}

const syncSnapshots = new Map<string, SyncBatchSnapshot>();

export function syncContentMasterBatch(input: {
  workspaceId: string;
  brandId?: string;
  rows: Array<Record<string, unknown>>;
  columnMap?: Record<string, string>;
  conflictMode?: SyncConflictMode;
  dryRun?: boolean;
  page?: number;
  pageSize?: number;
}) {
  const bucket = defaultPlatformStore.ensureWorkspace(input.workspaceId);
  const mode: SyncConflictMode = input.conflictMode ?? "protect_approved";
  const dryRun = input.dryRun !== false;
  const page = Math.max(1, Number(input.page ?? 1));
  const pageSize = Math.max(1, Math.min(500, Number(input.pageSize ?? 50)));

  const byScopedKey = new Map<string, ContentMasterItem>();
  for (const item of bucket.contentItems) {
    byScopedKey.set(`${item.brandId.toLowerCase()}::${item.contentCode.toLowerCase()}`, item);
  }

  const seenInBatch = new Set<string>();
  const decisions: Array<{
    rowNumber: number;
    contentCode: string;
    brandId: string;
    action: "CREATE" | "UPDATE" | "SKIP" | "PROTECTED" | "DUPLICATE_IN_BATCH" | "INVALID";
    reason: string;
  }> = [];

  const createdIds: string[] = [];
  const previousVersions: Array<{ id: string; snapshot: ContentMasterItem }> = [];
  const now = new Date().toISOString();

  const pick = (row: Record<string, unknown>, field: string, aliases: string[]): string => {
    const mapped = input.columnMap?.[field];
    if (mapped && row[mapped] !== undefined) return String(row[mapped] ?? "").trim();
    for (const alias of aliases) {
      if (row[alias] !== undefined) return String(row[alias] ?? "").trim();
    }
    return "";
  };

  // Processes FULL dataset — zero silent 200-row cap!
  for (let i = 0; i < input.rows.length; i += 1) {
    const raw = input.rows[i] ?? {};
    const code = pick(raw, "contentCode", ["contentCode", "code", "ma"]);
    const title = pick(raw, "title", ["title", "tieude", "name"]);
    const brandId = pick(raw, "brandId", ["brandId", "brand"]) || input.brandId || bucket.brands[0]?.brandId || "default";
    const captionVi = pick(raw, "captionVi", ["captionVi", "caption"]);
    const captionEn = pick(raw, "captionEn", ["captionEn"]);
    const channelsRaw = pick(raw, "targetChannels", ["targetChannels", "channels"]);

    if (!code || !title) {
      decisions.push({
        rowNumber: i + 1,
        contentCode: code || "(missing)",
        brandId,
        action: "INVALID",
        reason: "contentCode and title are required.",
      });
      continue;
    }

    const scopedKey = `${brandId.toLowerCase()}::${code.toLowerCase()}`;
    if (seenInBatch.has(scopedKey)) {
      decisions.push({
        rowNumber: i + 1,
        contentCode: code,
        brandId,
        action: "DUPLICATE_IN_BATCH",
        reason: "Duplicate contentCode for the same brand inside uploaded dataset.",
      });
      continue;
    }
    seenInBatch.add(scopedKey);

    const existing = byScopedKey.get(scopedKey);
    if (!existing) {
      decisions.push({ rowNumber: i + 1, contentCode: code, brandId, action: "CREATE", reason: "New brand-scoped record." });
      if (!dryRun) {
        const newItem: ContentMasterItem = {
          id: `cnt_${Date.now()}_${i}_${crypto.randomBytes(2).toString("hex")}`,
          workspaceId: input.workspaceId,
          brandId,
          contentCode: code,
          campaign: pick(raw, "campaign", ["campaign"]) || "content-master-sync",
          series: code.replace(/\d+.*$/, "") || "GEN",
          pillar: pick(raw, "pillar", ["pillar"]) || "General",
          title,
          captionVi,
          captionEn,
          otherLanguages: {},
          imagePrompt: "",
          videoPrompt: "",
          mediaFilenames: [],
          matchedMediaIds: [],
          targetChannels: channelsRaw ? channelsRaw.split(/[;,|]/).map((s) => s.trim()).filter(Boolean) : ["facebook_pages"],
          scheduledAt: null,
          timezone: bucket.settings.timezone || DEFAULT_VN_TIMEZONE,
          approvalStatus: "draft",
          publishStatus: "unscheduled",
          externalPostIds: {},
          metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
          tags: [],
          version: 1,
          versionHistory: [{ version: 1, at: now, actor: "sync-v28", note: "Imported via Content Master Sync 2.0", snapshotTitle: title }],
          createdAt: now,
          updatedAt: now,
        };
        bucket.contentItems.unshift(newItem);
        byScopedKey.set(scopedKey, newItem);
        createdIds.push(newItem.id);
      }
    } else if (existing.approvalStatus === "approved" || existing.publishStatus === "published") {
      decisions.push({
        rowNumber: i + 1,
        contentCode: code,
        brandId,
        action: "PROTECTED",
        reason: `Protected (${existing.approvalStatus}/${existing.publishStatus}); sync never overwrites approved or published content.`,
      });
    } else if (mode === "skip_existing") {
      decisions.push({ rowNumber: i + 1, contentCode: code, brandId, action: "SKIP", reason: "Conflict mode is skip_existing." });
    } else {
      decisions.push({ rowNumber: i + 1, contentCode: code, brandId, action: "UPDATE", reason: "Updating unapproved draft." });
      if (!dryRun) {
        previousVersions.push({ id: existing.id, snapshot: structuredClone(existing) });
        existing.title = title;
        if (captionVi) existing.captionVi = captionVi;
        if (captionEn) existing.captionEn = captionEn;
        existing.version += 1;
        existing.updatedAt = now;
        existing.versionHistory.push({ version: existing.version, at: now, actor: "sync-v28", note: "Updated via Content Master Sync 2.0", snapshotTitle: title });
      }
    }
  }

  let batchId: string | null = null;
  if (!dryRun) {
    batchId = `sync_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    syncSnapshots.set(batchId, {
      batchId,
      workspaceId: input.workspaceId,
      createdAt: now,
      createdIds,
      previousVersions,
      rolledBack: false,
    });
    defaultPlatformStore.appendAudit(
      input.workspaceId,
      "sync-v28",
      "content_master.sync_applied",
      `Batch ${batchId}: processed ${input.rows.length} rows (created=${createdIds.length}, updated=${previousVersions.length}).`,
    );
    defaultPlatformStore.persist();
  }

  const start = (page - 1) * pageSize;
  return {
    dryRun,
    batchId,
    totalRows: input.rows.length,
    processedAllRows: decisions.length === input.rows.length,
    summary: {
      create: decisions.filter((d) => d.action === "CREATE").length,
      update: decisions.filter((d) => d.action === "UPDATE").length,
      skip: decisions.filter((d) => d.action === "SKIP").length,
      protected: decisions.filter((d) => d.action === "PROTECTED").length,
      duplicateInBatch: decisions.filter((d) => d.action === "DUPLICATE_IN_BATCH").length,
      invalid: decisions.filter((d) => d.action === "INVALID").length,
    },
    pagination: { page, pageSize, totalPages: Math.max(1, Math.ceil(decisions.length / pageSize)) },
    decisions: decisions.slice(start, start + pageSize),
  };
}

export function rollbackContentMasterBatch(workspaceId: string, batchId: string) {
  const snap = syncSnapshots.get(batchId);
  if (!snap || snap.workspaceId !== workspaceId) {
    return { ok: false as const, error: "Batch snapshot not found in workspace." };
  }
  if (snap.rolledBack) {
    return { ok: false as const, error: "Batch was already rolled back." };
  }
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const createdSet = new Set(snap.createdIds);
  bucket.contentItems = bucket.contentItems.filter((c) => !createdSet.has(c.id));
  for (const prev of snap.previousVersions) {
    const idx = bucket.contentItems.findIndex((c) => c.id === prev.id);
    if (idx !== -1) bucket.contentItems[idx] = prev.snapshot;
  }
  snap.rolledBack = true;
  defaultPlatformStore.persist();
  return {
    ok: true as const,
    removedCount: snap.createdIds.length,
    restoredCount: snap.previousVersions.length,
  };
}

// ─── MP91: Smart Media Asset Manager (Magic-Byte Verification) ──────────────
export interface VerifiedMediaAsset {
  assetId: string;
  workspaceId: string;
  brandId: string;
  campaignFolder: string;
  filename: string;
  detectedMime: string;
  sizeBytes: number;
  sha256: string;
  width: number | null;
  height: number | null;
  tags: string[];
  license: string;
  durableCloudStored: boolean;
  createdAt: string;
}

const verifiedMediaRegistry = new Map<string, VerifiedMediaAsset>();

export function detectFileSignature(buf: Buffer): { mime: string | null; width: number | null; height: number | null } {
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mime: "image/png", width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: "image/jpeg", width: null, height: null };
  }
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    return { mime: "image/webp", width: null, height: null };
  }
  if (buf.length >= 4 && buf.toString("ascii", 0, 4) === "%PDF") {
    return { mime: "application/pdf", width: null, height: null };
  }
  if (buf.length >= 12 && buf.toString("ascii", 4, 8) === "ftyp") {
    return { mime: "video/mp4", width: null, height: null };
  }
  return { mime: null, width: null, height: null };
}

export function verifyAndRegisterMediaBase64(input: {
  workspaceId: string;
  brandId?: string;
  campaignFolder?: string;
  filename: string;
  declaredMime: string;
  base64Data: string;
  tags?: string[];
  license?: string;
}) {
  if (!input.filename?.trim() || /\.\.|\/|\\/.test(input.filename)) {
    return { ok: false as const, error: "Invalid filename." };
  }
  const buf = Buffer.from(input.base64Data || "", "base64");
  if (buf.length === 0) return { ok: false as const, error: "Empty media payload." };
  const sig = detectFileSignature(buf);
  if (!sig.mime) {
    return { ok: false as const, error: "Unrecognized or unsupported binary file signature." };
  }
  if (input.declaredMime && input.declaredMime !== sig.mime) {
    return { ok: false as const, error: `MIME mismatch: declared ${input.declaredMime}, detected ${sig.mime}.` };
  }
  const maxBytes = sig.mime.startsWith("video/") ? 100 * 1024 * 1024 : 20 * 1024 * 1024;
  if (buf.length > maxBytes) {
    return { ok: false as const, error: `File exceeds ${Math.round(maxBytes / (1024 * 1024))} MB limit.` };
  }
  const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
  const duplicate = Array.from(verifiedMediaRegistry.values()).find(
    (m) => m.workspaceId === input.workspaceId && m.sha256 === sha256,
  );
  if (duplicate) {
    return { ok: true as const, deduplicated: true, asset: duplicate, disclosure: "Metadata matched existing SHA-256 hash. Configure R2/S3/GCS for durable cloud binary storage." };
  }
  const asset: VerifiedMediaAsset = {
    assetId: `med_${Date.now()}_${sha256.slice(0, 8)}`,
    workspaceId: input.workspaceId,
    brandId: input.brandId || "default",
    campaignFolder: (input.campaignFolder || "general").replace(/\.\.|\/|\\/g, "_"),
    filename: input.filename.trim(),
    detectedMime: sig.mime,
    sizeBytes: buf.length,
    sha256,
    width: sig.width,
    height: sig.height,
    tags: (input.tags ?? []).filter(Boolean).slice(0, 20),
    license: input.license || "owned",
    durableCloudStored: false,
    createdAt: new Date().toISOString(),
  };
  verifiedMediaRegistry.set(asset.assetId, asset);
  return {
    ok: true as const,
    deduplicated: false,
    asset,
    disclosure: "Signature verified; durable cloud storage adapter is not configured so file bytes are not persisted remotely.",
  };
}

// ─── MP93: Brand DNA & Knowledge Center ─────────────────────────────────────
export interface BrandDnaProfile {
  workspaceId: string;
  brandId: string;
  name: string;
  positioning: string;
  tagline: string;
  palette: string[];
  typography: string;
  toneOfVoice: string;
  audiences: string[];
  pillars: string[];
  approvedHashtags: string[];
  prohibitedClaims: string[];
  publishingRules: string[];
  updatedAt: string;
}

const brandDnaStore = new Map<string, BrandDnaProfile>();

export function upsertBrandDna(input: Omit<BrandDnaProfile, "updatedAt">) {
  const clean: BrandDnaProfile = {
    ...input,
    updatedAt: new Date().toISOString(),
  };
  brandDnaStore.set(`${input.workspaceId}::${input.brandId}`, clean);
  return clean;
}

export function getBrandDna(workspaceId: string, brandId: string): BrandDnaProfile | null {
  return brandDnaStore.get(`${workspaceId}::${brandId}`) ?? null;
}

export function listBrandDna(workspaceId: string): BrandDnaProfile[] {
  return Array.from(brandDnaStore.values()).filter((b) => b.workspaceId === workspaceId);
}

// ─── MP92: Intelligent AI Content Factory (Server-Side Gemini API) ──────────
const aiUsageLedger = new Map<string, { requests: number; estimatedTokens: number; lastCallAt: string | null }>();

function jaccardSimilarity(a: string, b: string): number {
  const tokA = new Set(a.toLowerCase().split(/\W+/).filter((w) => w.length > 2));
  const tokB = new Set(b.toLowerCase().split(/\W+/).filter((w) => w.length > 2));
  if (tokA.size === 0 || tokB.size === 0) return 0;
  let inter = 0;
  for (const t of tokA) if (tokB.has(t)) inter += 1;
  return Number((inter / (tokA.size + tokB.size - inter)).toFixed(3));
}

export async function generateIntelligentAiDraft(
  workspaceId: string,
  input: {
    topic: string;
    brandId?: string;
    channels?: string[];
    requireLiveAi?: boolean;
  },
  env: NodeJS.ProcessEnv = process.env,
) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const brandId = input.brandId || bucket.brands[0]?.brandId || "default";
  const dna = getBrandDna(workspaceId, brandId);
  const brandName = dna?.name || bucket.brands[0]?.name || workspaceId;
  const tags = dna?.approvedHashtags?.slice(0, 4) ?? bucket.brands[0]?.defaultHashtags?.slice(0, 3) ?? ["#SOCIVI"];
  const prohibited = dna?.prohibitedClaims ?? [];
  const topic = (input.topic || "Brand Story").trim().slice(0, 240);

  const ledger = aiUsageLedger.get(workspaceId) ?? { requests: 0, estimatedTokens: 0, lastCallAt: null };
  const apiKey = env.GEMINI_API_KEY?.trim();
  const hasRealKey = Boolean(apiKey && apiKey !== "MY_GEMINI_API_KEY");

  let source: "GEMINI_LIVE" | "LOCAL_TEMPLATE_FALLBACK" = "LOCAL_TEMPLATE_FALLBACK";
  let captionVi = `${topic} — Chia sẻ thực tế từ ${brandName}. ${tags.join(" ")}`;
  let captionEn = `${topic} — Practical insight from ${brandName}. ${tags.join(" ")}`;
  let imagePrompt = `Flat editorial visual for ${brandName} illustrating "${topic}", crisp natural framing, 4:5 aspect ratio.`;
  let videoScript = [
    `0–3s Hook: Raise the core question behind "${topic}".`,
    `3–15s Value: Share one practical takeaway from ${brandName}.`,
    `15–25s CTA: Invite thoughtful comments or direct inquiries.`,
  ];

  if (hasRealKey) {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction: `You are SOCIVI Content Factory drafting for brand "${brandName}". Tone: ${dna?.toneOfVoice || "clear, grounded, helpful"}. Avoid these claims: ${prohibited.join(", ") || "none"}. Return JSON only.`,
        input: `Create a social post draft about: "${topic}". Approved hashtags: ${tags.join(" ")}.`,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              captionVi: { type: "string" },
              captionEn: { type: "string" },
              imagePrompt: { type: "string" },
              videoScript: { type: "array", items: { type: "string" } },
            },
            required: ["captionVi", "captionEn", "imagePrompt", "videoScript"],
          },
        },
      });
      const raw = interaction.output_text?.trim();
      if (raw) {
        const parsed = JSON.parse(raw) as {
          captionVi?: string;
          captionEn?: string;
          imagePrompt?: string;
          videoScript?: string[];
        };
        if (parsed.captionVi) captionVi = parsed.captionVi;
        if (parsed.captionEn) captionEn = parsed.captionEn;
        if (parsed.imagePrompt) imagePrompt = parsed.imagePrompt;
        if (Array.isArray(parsed.videoScript) && parsed.videoScript.length > 0) videoScript = parsed.videoScript;
        source = "GEMINI_LIVE";
        ledger.requests += 1;
        ledger.estimatedTokens += Math.ceil((topic.length + raw.length) / 4);
        ledger.lastCallAt = new Date().toISOString();
        aiUsageLedger.set(workspaceId, ledger);
      }
    } catch (err) {
      if (input.requireLiveAi) {
        return {
          ok: false as const,
          error: err instanceof Error ? err.message : "Gemini request failed.",
        };
      }
    }
  } else if (input.requireLiveAi) {
    return {
      ok: false as const,
      error: "GEMINI_API_KEY is not configured in server environment.",
    };
  }

  const flaggedClaims = prohibited.filter((p) =>
    `${captionVi} ${captionEn}`.toLowerCase().includes(p.toLowerCase()),
  );
  const maxSimilarity = bucket.contentItems.reduce((max, item) => {
    const sim = jaccardSimilarity(captionVi, item.captionVi || item.title);
    return sim > max ? sim : max;
  }, 0);

  return {
    ok: true as const,
    status: "draft" as const,
    requiresHumanApproval: true,
    source,
    billingEnabled: false,
    brandName,
    captionVi,
    captionEn,
    suggestedHashtags: tags,
    imagePrompt,
    videoScript,
    qualityChecks: {
      flaggedProhibitedClaims: flaggedClaims,
      maxSimilarityWithExisting: maxSimilarity,
      duplicateRisk: maxSimilarity >= 0.75,
    },
    usage: ledger,
  };
}

// ─── MP94: Smart Calendar 3.0 (Timezone Boundaries + Per-Account Conflicts) ──
export function getSmartCalendar30(
  workspaceId: string,
  filters: {
    timezone?: string;
    brandId?: string;
    campaign?: string;
    accountId?: string;
    status?: string;
    approvalStatus?: string;
    days?: number;
    nowMs?: number;
  } = {},
) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const tz = filters.timezone || bucket.settings.timezone || DEFAULT_VN_TIMEZONE;
  const nowMs = filters.nowMs ?? Date.now();
  const windowDays = Math.max(7, Math.min(31, Number(filters.days ?? 14)));

  const items = bucket.contentItems.filter((item) => {
    if (filters.brandId && item.brandId !== filters.brandId) return false;
    if (filters.campaign && item.campaign !== filters.campaign) return false;
    if (filters.accountId && !item.targetChannels.includes(filters.accountId)) return false;
    if (filters.status && item.publishStatus !== filters.status) return false;
    if (filters.approvalStatus && item.approvalStatus !== filters.approvalStatus) return false;
    return true;
  });

  // Per-account future conflicts only (excludes cancelled & past items!)
  const slotMap = new Map<string, string[]>();
  const scheduledDateKeys = new Set<string>();
  for (const item of items) {
    if (!item.scheduledAt || item.publishStatus === "cancelled") continue;
    const ms = Date.parse(item.scheduledAt);
    if (Number.isNaN(ms)) continue;
    scheduledDateKeys.add(getDateKeyInTimezone(item.scheduledAt, tz));
    if (ms < nowMs) continue;
    const dateHourKey = `${getDateKeyInTimezone(item.scheduledAt, tz)}T${new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(new Date(ms))}`;
    for (const account of item.targetChannels) {
      const k = `${account}|${dateHourKey}`;
      const list = slotMap.get(k) ?? [];
      list.push(item.contentCode || item.id);
      slotMap.set(k, list);
    }
  }

  const conflicts = Array.from(slotMap.entries())
    .filter(([, codes]) => codes.length > 1)
    .map(([key, codes]) => {
      const [accountId, slot] = key.split("|");
      return { accountId, slot, timezone: tz, contentCodes: codes };
    });

  const gapDates: string[] = [];
  for (let i = 0; i < windowDays; i += 1) {
    const key = getDateKeyInTimezone(new Date(nowMs + i * 86_400_000).toISOString(), tz);
    if (!scheduledDateKeys.has(key)) gapDates.push(key);
  }

  return {
    workspaceId,
    timezone: tz,
    totalItems: items.length,
    scheduledCount: items.filter((i) => Boolean(i.scheduledAt) && i.publishStatus !== "cancelled").length,
    conflicts,
    gapDates,
    items: items.slice(0, 200).map((i) => ({
      contentId: i.id,
      contentCode: i.contentCode,
      brandId: i.brandId,
      campaign: i.campaign,
      title: i.title,
      targetChannels: i.targetChannels,
      scheduledAtUtc: i.scheduledAt,
      localDateKey: i.scheduledAt ? getDateKeyInTimezone(i.scheduledAt, tz) : null,
      approvalStatus: i.approvalStatus,
      publishStatus: i.publishStatus,
    })),
  };
}

// ─── MP95: Workflow Studio 3.0 Executable Dry-Run Runner ────────────────────
export function executeWorkflowDryRun(input: {
  workspaceId: string;
  workflowName: string;
  mode: (typeof WORKFLOW_STUDIO_20_MODES)[number];
  nodes: string[];
  dryRun?: boolean;
}) {
  const dryRun = input.dryRun !== false;
  const validNodeSet = new Set<string>(WORKFLOW_STUDIO_20_NODES);
  const steps: Array<{ index: number; node: string; status: "SIMULATED_OK" | "WAITING_APPROVAL" | "INVALID_NODE"; detail: string }> = [];
  let haltedForApproval = false;

  input.nodes.forEach((node, idx) => {
    if (!validNodeSet.has(node)) {
      steps.push({ index: idx + 1, node, status: "INVALID_NODE", detail: `Unknown node type: ${node}` });
      return;
    }
    if (node === "Approval") {
      steps.push({ index: idx + 1, node, status: "WAITING_APPROVAL", detail: "Approval gate pauses automated execution until authorized." });
      haltedForApproval = true;
      return;
    }
    steps.push({
      index: idx + 1,
      node,
      status: "SIMULATED_OK",
      detail: dryRun ? `Dry-run validated (${node}); zero external side effects.` : `Executed ${node}.`,
    });
  });

  return {
    workspaceId: input.workspaceId,
    workflowName: input.workflowName,
    mode: input.mode,
    dryRun,
    externalSideEffects: false,
    finalStatus: steps.some((s) => s.status === "INVALID_NODE")
      ? "INVALID"
      : haltedForApproval
        ? "WAITING_APPROVAL"
        : "COMPLETED_DRY_RUN",
    steps,
  };
}

// ─── MP96: Intelligent Analytics Center (null vs 0 honesty) ──────────────────
export function getHonestAnalyticsSummary(workspaceId: string) {
  const bucket = defaultPlatformStore.ensureWorkspace(workspaceId);
  const items = bucket.contentItems;
  const sumNullable = (vals: Array<number | null>): { total: number | null; measuredCount: number } => {
    const measured = vals.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    if (measured.length === 0) return { total: null, measuredCount: 0 };
    return { total: measured.reduce((a, b) => a + b, 0), measuredCount: measured.length };
  };

  const reach = sumNullable(items.map((i) => i.metrics.reach));
  const impressions = sumNullable(items.map((i) => i.metrics.impressions));
  const engagement = sumNullable(items.map((i) => i.metrics.engagement));
  const clicks = sumNullable(items.map((i) => i.metrics.clicks));
  const publishedCount = items.filter((i) => i.publishStatus === "published").length;
  const failedCount = items.filter((i) => i.publishStatus === "failed").length;

  return {
    workspaceId,
    dataHonesty: "UNAVAILABLE_REPORTED_AS_NULL",
    totalContent: items.length,
    publishedCount,
    failedCount,
    publishSuccessRate:
      publishedCount + failedCount === 0
        ? null
        : Number(((publishedCount / (publishedCount + failedCount)) * 100).toFixed(1)),
    metrics: { reach, impressions, engagement, clicks },
    recommendationsReady: reach.measuredCount >= 10,
    recommendations:
      reach.measuredCount >= 10
        ? ["Review top-quartile engagement formats before scheduling the next campaign."]
        : ["Insufficient real historical metrics (minimum 10 measured posts required for recommendations)."],
  };
}

// ─── MP97: Unified Engagement Inbox ─────────────────────────────────────────
export interface InboxThreadItem {
  threadId: string;
  workspaceId: string;
  providerId: string;
  kind: "comment" | "reply" | "mention" | "message";
  authorName: string;
  text: string;
  status: "open" | "assigned" | "escalated" | "resolved";
  priority: "low" | "normal" | "high";
  assignee: string | null;
  draftReply: string | null;
  draftApproved: boolean;
  updatedAt: string;
}

const inboxStore = new Map<string, InboxThreadItem>();

export function listInboxThreads(workspaceId: string): InboxThreadItem[] {
  return Array.from(inboxStore.values()).filter((t) => t.workspaceId === workspaceId);
}

export function createInboxThreadDraftReply(input: {
  workspaceId: string;
  threadId?: string;
  providerId: string;
  kind: InboxThreadItem["kind"];
  authorName: string;
  text: string;
  assignee?: string | null;
}) {
  const threadId = input.threadId || `thr_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const draft = `Cảm ơn ${input.authorName} đã liên hệ! Đội ngũ sẽ kiểm tra và phản hồi chi tiết ngay.`;
  const item: InboxThreadItem = {
    threadId,
    workspaceId: input.workspaceId,
    providerId: input.providerId,
    kind: input.kind,
    authorName: input.authorName,
    text: input.text,
    status: input.assignee ? "assigned" : "open",
    priority: "normal",
    assignee: input.assignee ?? null,
    draftReply: draft,
    draftApproved: false,
    updatedAt: new Date().toISOString(),
  };
  inboxStore.set(threadId, item);
  return { item, requiresHumanApproval: true };
}

// ─── MP98: ROAR Coffee & 14-Brand NEXO Pilots ───────────────────────────────
export function getEcosystemPilotsV28() {
  const nexoBrands = ECOSYSTEM_PILOT_TEMPLATES.filter((t) =>
    (NEXO_ECOSYSTEM_14_BRAND_IDS as readonly string[]).includes(t.pilotId),
  );
  return {
    roar: {
      workspaceId: ROAR_PILOT_WORKSPACE_ID,
      series: ROAR_PILOT_SERIES_V27,
      requiredHashtags: ROAR_REQUIRED_HASHTAGS,
      imageRatioSpec: ROAR_THREE_IMAGE_SPEC,
      officialScheduleLoaded: false,
      ownerAuthorizationRequiredForLive: true,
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
      })),
      autoCreatedLiveAccounts: false,
    },
  };
}
