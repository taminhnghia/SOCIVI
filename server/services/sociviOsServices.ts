/**
 * SOCIVI V2.0 — AI Agent Team, Brand Brain Compliance, Campaign Autopilot,
 * Universal Connect (19 adapters), Business Ecosystem (10 contracts),
 * and Commercial SaaS Plan/Quota Blueprints (feature-gated, never auto-billed).
 */
import type { BrandDnaRecord } from "../persistence/workspacePlatformStore";

// ─── 1. SOCIVI AI Agent Team (8 Configurable Agents) ────────────────────────
export interface SociviAiAgentDefinition {
  agentId: string;
  name: string;
  roleVi: string;
  roleEn: string;
  allowedTools: string[];
  permissionScopes: string[];
  monthlyBudgetUsd: number;
  requiresHumanApprovalFor: string[];
  autonomousPublishAllowed: false;
  enabled: boolean;
}

export const SOCIVI_AI_AGENTS: SociviAiAgentDefinition[] = [
  {
    agentId: "agent_strategist",
    name: "AI Strategist",
    roleVi: "Hoạch định chiến lược, content pillar & lịch chiến dịch",
    roleEn: "Plans campaign strategy, pillars, and content calendar",
    allowedTools: ["brand_brain.read", "campaign.plan", "analytics.read"],
    permissionScopes: ["strategy:draft"],
    monthlyBudgetUsd: 5,
    requiresHumanApprovalFor: ["campaign.activate"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_copywriter",
    name: "AI Copywriter",
    roleVi: "Sáng tác caption song ngữ VI/EN, hook & CTA chuẩn Brand Brain",
    roleEn: "Writes bilingual VI/EN captions, hooks, and CTAs",
    allowedTools: ["brand_brain.read", "content.draft", "duplicate.check"],
    permissionScopes: ["content:draft"],
    monthlyBudgetUsd: 8,
    requiresHumanApprovalFor: ["content.approve", "content.publish"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_designer",
    name: "AI Designer",
    roleVi: "Đề xuất bố cục hình ảnh, tỉ lệ 1:1/4:5 & image prompt",
    roleEn: "Creates visual briefs, aspect ratios, and image prompts",
    allowedTools: ["brand_brain.read", "media.read", "prompt.image"],
    permissionScopes: ["media:brief"],
    monthlyBudgetUsd: 6,
    requiresHumanApprovalFor: ["media.paid_generate"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_video_director",
    name: "AI Video Director",
    roleVi: "Xây kịch bản video 30s (3 cảnh x 10s), voiceover & phụ đề",
    roleEn: "Scripts 30s (3x10s scene) videos, voiceovers, and subtitles",
    allowedTools: ["brand_brain.read", "prompt.video", "storyboard.draft"],
    permissionScopes: ["video:storyboard"],
    monthlyBudgetUsd: 6,
    requiresHumanApprovalFor: ["video.paid_render"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_publisher",
    name: "AI Publisher",
    roleVi: "Gợi ý khung giờ vàng, kiểm tra định dạng & chuẩn bị hàng đợi OnePost",
    roleEn: "Validates platform rules, suggests slots, queues OnePost drafts",
    allowedTools: ["channels.validate", "schedule.propose"],
    permissionScopes: ["publish:prepare"],
    monthlyBudgetUsd: 2,
    requiresHumanApprovalFor: ["publish.execute", "publish.live"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_editor",
    name: "AI Editor",
    roleVi: "Kiểm duyệt từ cấm, tuyên bố hạn chế & tính nhất quán thương hiệu",
    roleEn: "Audits forbidden words, restricted claims, and brand consistency",
    allowedTools: ["brand_brain.read", "compliance.check", "duplicate.check"],
    permissionScopes: ["content:review"],
    monthlyBudgetUsd: 3,
    requiresHumanApprovalFor: ["content.reject_override"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_sales",
    name: "AI Sales Agent",
    roleVi: "Phân loại ý định, trích dẫn KB đã duyệt & gợi ý phản hồi cho nhân viên",
    roleEn: "Classifies buyer intent, cites approved KB, drafts replies",
    allowedTools: ["kb.read_approved", "crm.read_masked"],
    permissionScopes: ["inbox:suggest"],
    monthlyBudgetUsd: 5,
    requiresHumanApprovalFor: ["message.send", "order.confirm", "refund.issue"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_analyst",
    name: "AI Analyst",
    roleVi: "Tổng hợp hiệu suất thật/ước tính/demo & đề xuất 3 việc ưu tiên",
    roleEn: "Summarizes real/estimated/demo metrics and top 3 priorities",
    allowedTools: ["analytics.read", "queue.health"],
    permissionScopes: ["analytics:summarize"],
    monthlyBudgetUsd: 3,
    requiresHumanApprovalFor: ["budget.adjust"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
];

// ─── 2. Brand Brain Compliance Checker ──────────────────────────────────────
export function checkBrandCompliance(
  text: string,
  brand: Pick<BrandDnaRecord, "name" | "forbiddenWords" | "toneOfVoice" | "defaultHashtags">,
): {
  compliant: boolean;
  score: number;
  flaggedWords: string[];
  recommendations: string[];
} {
  const lower = String(text || "").toLowerCase();
  const flaggedWords = (brand.forbiddenWords ?? []).filter(
    (word) => word.trim().length > 0 && lower.includes(word.trim().toLowerCase()),
  );
  const recommendations: string[] = [];
  if (flaggedWords.length > 0) {
    recommendations.push(`Remove or rewrite restricted claim(s): ${flaggedWords.join(", ")}.`);
  }
  if (text.trim().length < 20) {
    recommendations.push("Expand caption with clear value proposition aligned to brand tone.");
  }
  const hasHashtag = /#\w+/.test(text);
  if (!hasHashtag && (brand.defaultHashtags?.length ?? 0) > 0) {
    recommendations.push(`Consider adding brand hashtag(s): ${brand.defaultHashtags.slice(0, 3).join(" ")}.`);
  }
  const score = Math.max(0, 100 - flaggedWords.length * 35 - (text.trim().length < 20 ? 15 : 0));
  return {
    compliant: flaggedWords.length === 0,
    score,
    flaggedWords,
    recommendations,
  };
}

// ─── 3. Campaign Autopilot Planner ──────────────────────────────────────────
export interface CampaignAutopilotInput {
  brandName: string;
  product: string;
  objective: string;
  audience: string;
  durationDays: number;
  channels: string[];
  postsPerDay: number;
  languages: Array<"vi" | "en">;
  budgetLabel?: string;
}

export function buildCampaignAutopilotPlan(input: CampaignAutopilotInput) {
  const days = Math.max(1, Math.min(90, Number(input.durationDays || 7)));
  const perDay = Math.max(1, Math.min(4, Number(input.postsPerDay || 2)));
  const totalSlots = Math.min(days * perDay, 30); // bounded preview batch
  const pillars = ["Awareness", "Education", "Product Proof", "Community", "Conversion"];
  const channels = input.channels?.length ? input.channels : ["facebook_pages", "instagram_professional"];

  const items = Array.from({ length: totalSlots }, (_, idx) => {
    const day = Math.floor(idx / perDay) + 1;
    const slot = (idx % perDay) + 1;
    const pillar = pillars[idx % pillars.length];
    const hour = slot === 1 ? "08:30" : slot === 2 ? "19:30" : "12:00";
    return {
      contentCode: `CMP${String(idx + 1).padStart(3, "0")}`,
      day,
      slotTime: `${hour} (Asia/Ho_Chi_Minh)`,
      pillar,
      channels,
      title: `[${input.product}] ${pillar} — Ngày ${day} #${slot}`,
      captionVi: `${input.brandName} chia sẻ góc nhìn ${pillar} cho ${input.audience}: ${input.product} (${input.objective}).`,
      captionEn: `${input.brandName} ${pillar} post for ${input.audience}: ${input.product} (${input.objective}).`,
      imagePrompt: `Clean flat editorial product visual for ${input.product} (${pillar}), aspect 4:5`,
      videoPrompt: `30s 3-scene storyboard (10s hook + 10s demo + 10s CTA) for ${input.product}`,
      approvalStatus: "draft" as const,
      requiresHumanApproval: true,
    };
  });

  return {
    strategySummary: `Kế hoạch ${days} ngày (${perDay} bài/ngày) cho ${input.brandName} — mục tiêu: ${input.objective}. Tách biệt rõ Planning → Generation → Approval → Publish.`,
    durationDays: days,
    postsPerDay: perDay,
    plannedTotalPosts: days * perDay,
    previewReturned: items.length,
    recommendedWorkflowTemplate: "tpl-campaign-autopilot-launch",
    targets: {
      note: "Targets are planning benchmarks only — no fabricated actual analytics.",
      approvalRequired: true,
    },
    items,
  };
}

// ─── 4. Universal Connect Hub (19 Adapters) ─────────────────────────────────
export interface UniversalConnectAdapter {
  id: string;
  name: string;
  category: "automation" | "publishing" | "storage" | "productivity" | "messaging" | "cms" | "commerce" | "api";
  status: "configuration_required" | "contract_ready" | "sandbox_ready";
  authType: "oauth2" | "api_key" | "webhook_hmac" | "s3_keys";
  ssrfGuarded: true;
}

export const UNIVERSAL_CONNECT_ADAPTERS: UniversalConnectAdapter[] = [
  { id: "n8n", name: "n8n (Webhook/API)", category: "automation", status: "contract_ready", authType: "webhook_hmac", ssrfGuarded: true },
  { id: "make", name: "Make (Integromat)", category: "automation", status: "contract_ready", authType: "webhook_hmac", ssrfGuarded: true },
  { id: "zapier", name: "Zapier", category: "automation", status: "contract_ready", authType: "webhook_hmac", ssrfGuarded: true },
  { id: "postiz", name: "Postiz API (Optional)", category: "publishing", status: "configuration_required", authType: "api_key", ssrfGuarded: true },
  { id: "buffer", name: "Buffer API (Optional)", category: "publishing", status: "configuration_required", authType: "oauth2", ssrfGuarded: true },
  { id: "google_drive", name: "Google Drive", category: "storage", status: "configuration_required", authType: "oauth2", ssrfGuarded: true },
  { id: "google_sheets", name: "Google Sheets", category: "productivity", status: "configuration_required", authType: "oauth2", ssrfGuarded: true },
  { id: "onedrive", name: "OneDrive", category: "storage", status: "configuration_required", authType: "oauth2", ssrfGuarded: true },
  { id: "s3_storage", name: "S3-Compatible Storage", category: "storage", status: "configuration_required", authType: "s3_keys", ssrfGuarded: true },
  { id: "cloudflare_r2", name: "Cloudflare R2", category: "storage", status: "configuration_required", authType: "s3_keys", ssrfGuarded: true },
  { id: "airtable", name: "Airtable", category: "productivity", status: "configuration_required", authType: "api_key", ssrfGuarded: true },
  { id: "gmail", name: "Gmail", category: "messaging", status: "configuration_required", authType: "oauth2", ssrfGuarded: true },
  { id: "telegram", name: "Telegram Bot", category: "messaging", status: "configuration_required", authType: "api_key", ssrfGuarded: true },
  { id: "slack", name: "Slack", category: "messaging", status: "configuration_required", authType: "oauth2", ssrfGuarded: true },
  { id: "wordpress", name: "WordPress REST", category: "cms", status: "configuration_required", authType: "api_key", ssrfGuarded: true },
  { id: "rss", name: "RSS / Atom Feeds", category: "cms", status: "sandbox_ready", authType: "webhook_hmac", ssrfGuarded: true },
  { id: "shopify", name: "Shopify Store", category: "commerce", status: "configuration_required", authType: "api_key", ssrfGuarded: true },
  { id: "rest_api", name: "Custom REST API", category: "api", status: "contract_ready", authType: "api_key", ssrfGuarded: true },
  { id: "webhooks", name: "Signed HMAC Webhooks", category: "api", status: "sandbox_ready", authType: "webhook_hmac", ssrfGuarded: true },
];

// ─── 5. Business Ecosystem (10 Named Contracts) ─────────────────────────────
export const SOCIVI_ECOSYSTEM_CONTRACTS = [
  { systemKey: "roar_coffee", displayName: "ROAR Coffee", domain: "Specialty Coffee", status: "mock_sandbox" },
  { systemKey: "nexo_erp", displayName: "NEXO ERP", domain: "ERP & Finance", status: "contract_ready" },
  { systemKey: "nexo_one", displayName: "NEXO One", domain: "Unified Suite", status: "contract_ready" },
  { systemKey: "vinaoffice", displayName: "VinaOffice", domain: "Office & Approvals", status: "contract_ready" },
  { systemKey: "ntrip", displayName: "NTrip", domain: "Travel", status: "contract_ready" },
  { systemKey: "ntrip_pro", displayName: "NTrip Pro", domain: "Travel Enterprise", status: "contract_ready" },
  { systemKey: "nestra", displayName: "NESTRA", domain: "Hospitality / Real Estate", status: "contract_ready" },
  { systemKey: "nestra_pro", displayName: "NESTRA Pro", domain: "Property Enterprise", status: "contract_ready" },
  { systemKey: "bizbox", displayName: "BIZBOX", domain: "SME Operations", status: "contract_ready" },
  { systemKey: "vista24", displayName: "Vista24", domain: "Media & Monitoring", status: "contract_ready" },
] as const;

// ─── 6. Commercial SaaS Plan Blueprints (Feature-Gated, Not Auto-Activated) ──
export const SOCIVI_COMMERCIAL_PLANS = [
  {
    planId: "pilot_internal",
    name: "Internal Pilot",
    priceMonthlyUsd: 0,
    active: true,
    quotas: { brands: 2, socialAccounts: 6, monthlyPosts: 150, aiCredits: 500, storageMb: 500, workflowRuns: 500 },
  },
  {
    planId: "growth",
    name: "Growth (Prepared)",
    priceMonthlyUsd: null,
    active: false,
    quotas: { brands: 5, socialAccounts: 20, monthlyPosts: 1000, aiCredits: 3000, storageMb: 5000, workflowRuns: 5000 },
  },
  {
    planId: "agency",
    name: "Agency / Multi-Brand (Prepared)",
    priceMonthlyUsd: null,
    active: false,
    quotas: { brands: 25, socialAccounts: 100, monthlyPosts: 10000, aiCredits: 15000, storageMb: 25000, workflowRuns: 25000 },
  },
  {
    planId: "enterprise",
    name: "Enterprise & White-Label (Prepared)",
    priceMonthlyUsd: null,
    active: false,
    quotas: { brands: -1, socialAccounts: -1, monthlyPosts: -1, aiCredits: -1, storageMb: -1, workflowRuns: -1 },
  },
] as const;
