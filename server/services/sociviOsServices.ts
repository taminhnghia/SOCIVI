/**
 * SOCIVI V2.0 — AI Agent Team, Brand Brain Compliance, Campaign Autopilot,
 * Universal Connect (19 adapters), Business Ecosystem (10 contracts),
 * and Commercial SaaS Plan/Quota Blueprints (feature-gated, never auto-billed).
 */
import type { BrandDnaRecord } from "../persistence/workspacePlatformStore";

// ─── 1. SOCIVI AI Agent Team (10 Governed Configurable Agents) ──────────────
export interface SociviAiAgentDefinition {
  agentId: string;
  name: string;
  roleVi: string;
  roleEn: string;
  assignedWorkspace: string;
  assignedBrand: string;
  allowedTools: string[];
  permissionScopes: string[];
  knowledgeScope: string;
  generationType: "rule_based" | "ai_model_optional";
  costLimitUsd: number;
  monthlyBudgetUsd: number;
  executionLimitPerDay: number;
  humanApprovalPolicy: "mandatory_before_external_action" | "draft_only";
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
    assignedWorkspace: "workspace_scoped",
    assignedBrand: "brand_scoped",
    allowedTools: ["brand_brain.read", "campaign.plan", "analytics.read"],
    permissionScopes: ["strategy:draft"],
    knowledgeScope: "brand_brain + campaign_history",
    generationType: "rule_based",
    costLimitUsd: 0.25,
    monthlyBudgetUsd: 5,
    executionLimitPerDay: 20,
    humanApprovalPolicy: "mandatory_before_external_action",
    requiresHumanApprovalFor: ["campaign.activate"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_copywriter",
    name: "AI Copywriter",
    roleVi: "Sáng tác caption song ngữ VI/EN, hook & CTA chuẩn Brand Brain",
    roleEn: "Writes bilingual VI/EN captions, hooks, and CTAs",
    assignedWorkspace: "workspace_scoped",
    assignedBrand: "brand_scoped",
    allowedTools: ["brand_brain.read", "content.draft", "duplicate.check"],
    permissionScopes: ["content:draft"],
    knowledgeScope: "brand_brain + approved_templates",
    generationType: "ai_model_optional",
    costLimitUsd: 0.5,
    monthlyBudgetUsd: 8,
    executionLimitPerDay: 40,
    humanApprovalPolicy: "mandatory_before_external_action",
    requiresHumanApprovalFor: ["content.approve", "content.publish"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_designer",
    name: "AI Designer",
    roleVi: "Đề xuất bố cục hình ảnh, tỉ lệ 4:5/1:1 & image prompt",
    roleEn: "Creates visual briefs, aspect ratios (4:5, 1:1), and image prompts",
    assignedWorkspace: "workspace_scoped",
    assignedBrand: "brand_scoped",
    allowedTools: ["brand_brain.read", "media.read", "prompt.image"],
    permissionScopes: ["media:brief"],
    knowledgeScope: "brand_cip + media_ratios",
    generationType: "ai_model_optional",
    costLimitUsd: 0.5,
    monthlyBudgetUsd: 6,
    executionLimitPerDay: 30,
    humanApprovalPolicy: "mandatory_before_external_action",
    requiresHumanApprovalFor: ["media.paid_generate"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_video_director",
    name: "AI Video Director",
    roleVi: "Xây kịch bản video 30s (3 cảnh x 10s), voiceover & phụ đề SRT",
    roleEn: "Scripts 30s (3x10s scene) videos, voiceovers, and SRT subtitles",
    assignedWorkspace: "workspace_scoped",
    assignedBrand: "brand_scoped",
    allowedTools: ["brand_brain.read", "prompt.video", "storyboard.draft"],
    permissionScopes: ["video:storyboard"],
    knowledgeScope: "brand_brain + storyboard_templates",
    generationType: "ai_model_optional",
    costLimitUsd: 0.75,
    monthlyBudgetUsd: 6,
    executionLimitPerDay: 15,
    humanApprovalPolicy: "mandatory_before_external_action",
    requiresHumanApprovalFor: ["video.paid_render"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_publisher",
    name: "AI Publisher",
    roleVi: "Gợi ý khung giờ vàng, kiểm tra định dạng & chuẩn bị hàng đợi OnePost",
    roleEn: "Validates platform rules, suggests slots, queues OnePost drafts",
    assignedWorkspace: "workspace_scoped",
    assignedBrand: "brand_scoped",
    allowedTools: ["channels.validate", "schedule.propose"],
    permissionScopes: ["publish:prepare"],
    knowledgeScope: "provider_specs + workspace_timezone",
    generationType: "rule_based",
    costLimitUsd: 0.1,
    monthlyBudgetUsd: 2,
    executionLimitPerDay: 50,
    humanApprovalPolicy: "mandatory_before_external_action",
    requiresHumanApprovalFor: ["publish.execute", "publish.live"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_editor",
    name: "AI Editor",
    roleVi: "Kiểm duyệt từ cấm, tuyên bố hạn chế & tính nhất quán thương hiệu",
    roleEn: "Audits forbidden words, restricted claims, and brand consistency",
    assignedWorkspace: "workspace_scoped",
    assignedBrand: "brand_scoped",
    allowedTools: ["brand_brain.read", "compliance.check", "duplicate.check"],
    permissionScopes: ["content:review"],
    knowledgeScope: "brand_forbidden_words + policy_rules",
    generationType: "rule_based",
    costLimitUsd: 0.15,
    monthlyBudgetUsd: 3,
    executionLimitPerDay: 60,
    humanApprovalPolicy: "draft_only",
    requiresHumanApprovalFor: ["content.reject_override"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_community",
    name: "AI Community Manager",
    roleVi: "Phân loại bình luận, phát hiện phản hồi tiêu cực & gợi ý phản hồi",
    roleEn: "Triages comments, flags escalations, and drafts replies",
    assignedWorkspace: "workspace_scoped",
    assignedBrand: "brand_scoped",
    allowedTools: ["inbox.read", "sentiment.classify", "kb.read_approved"],
    permissionScopes: ["inbox:triage"],
    knowledgeScope: "approved_kb_only",
    generationType: "rule_based",
    costLimitUsd: 0.15,
    monthlyBudgetUsd: 3,
    executionLimitPerDay: 80,
    humanApprovalPolicy: "mandatory_before_external_action",
    requiresHumanApprovalFor: ["comment.reply_send", "user.block"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_sales",
    name: "AI Sales Agent",
    roleVi: "Phân loại ý định, trích dẫn KB đã duyệt & gợi ý phản hồi cho nhân viên",
    roleEn: "Classifies buyer intent, cites approved KB, drafts replies",
    assignedWorkspace: "workspace_scoped",
    assignedBrand: "brand_scoped",
    allowedTools: ["kb.read_approved", "crm.read_masked"],
    permissionScopes: ["inbox:suggest"],
    knowledgeScope: "approved_kb_only",
    generationType: "ai_model_optional",
    costLimitUsd: 0.25,
    monthlyBudgetUsd: 5,
    executionLimitPerDay: 50,
    humanApprovalPolicy: "mandatory_before_external_action",
    requiresHumanApprovalFor: ["message.send", "order.confirm", "refund.issue"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_crm_retention",
    name: "AI CRM & Retention Specialist",
    roleVi: "Theo dõi SLA khách hàng, gợi ý lịch chăm sóc sau mua & tôn trọng opt-out",
    roleEn: "Monitors lead SLA, suggests follow-up sequences, enforces opt-out",
    assignedWorkspace: "workspace_scoped",
    assignedBrand: "brand_scoped",
    allowedTools: ["crm.read_masked", "sla.check", "optout.verify"],
    permissionScopes: ["crm:suggest"],
    knowledgeScope: "workspace_crm_policy",
    generationType: "rule_based",
    costLimitUsd: 0.15,
    monthlyBudgetUsd: 3,
    executionLimitPerDay: 40,
    humanApprovalPolicy: "mandatory_before_external_action",
    requiresHumanApprovalFor: ["campaign.send_message"],
    autonomousPublishAllowed: false,
    enabled: true,
  },
  {
    agentId: "agent_analyst",
    name: "AI Analyst",
    roleVi: "Tổng hợp hiệu suất thật/chưa khả dụng & đề xuất 3 việc ưu tiên mỗi ngày",
    roleEn: "Summarizes real/unavailable metrics and top 3 daily priorities",
    assignedWorkspace: "workspace_scoped",
    assignedBrand: "brand_scoped",
    allowedTools: ["analytics.read", "queue.health"],
    permissionScopes: ["analytics:summarize"],
    knowledgeScope: "workspace_metrics_only",
    generationType: "rule_based",
    costLimitUsd: 0.15,
    monthlyBudgetUsd: 3,
    executionLimitPerDay: 20,
    humanApprovalPolicy: "draft_only",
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
  const days = Math.max(1, Math.min(365, Number(input.durationDays || 7)));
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
    horizonPreset: days <= 7 ? "7d" : days <= 30 ? "30d" : days <= 90 ? "90d" : "365d",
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

// ─── 3b. AI Daily Briefing (Honest Workspace Snapshot) ──────────────────────
export function buildAiDailyBriefing(input: {
  workspaceId: string;
  contentCount: number;
  pendingApprovalCount: number;
  scheduledCount: number;
  failedCount: number;
  deadLetterCount: number;
  orphanMediaCount: number;
  executionMode: string;
}) {
  const priorities: string[] = [];
  if (input.deadLetterCount > 0 || input.failedCount > 0) {
    priorities.push(`Review ${input.failedCount} failed job(s) and ${input.deadLetterCount} dead-letter item(s) before retry.`);
  }
  if (input.pendingApprovalCount > 0) {
    priorities.push(`Approve or revise ${input.pendingApprovalCount} pending content item(s) awaiting human sign-off.`);
  }
  if (input.orphanMediaCount > 0) {
    priorities.push(`Assign or clean up ${input.orphanMediaCount} unreferenced media asset(s).`);
  }
  if (priorities.length === 0) {
    priorities.push("Queue and approval backlog are clear — prepare the next 7-day content batch.");
  }

  return {
    generatedAt: new Date().toISOString(),
    workspaceId: input.workspaceId,
    executionMode: input.executionMode,
    dataProvenance: "live_workspace_records",
    summary: `${input.contentCount} content item(s), ${input.scheduledCount} scheduled, ${input.pendingApprovalCount} pending approval.`,
    topPriorities: priorities.slice(0, 3),
    alerts: {
      failedJobs: input.failedCount,
      deadLetterJobs: input.deadLetterCount,
      orphanMedia: input.orphanMediaCount,
    },
    autoPublished: false,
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

// ─── 5. Business Ecosystem (15 TIM Ecosystem Contracts) ─────────────────────
export const SOCIVI_ECOSYSTEM_CONTRACTS = [
  { systemKey: "nexo_erp", displayName: "NEXO ERP", domain: "ERP & Finance", status: "contract_ready" },
  { systemKey: "nexo_one", displayName: "NEXO One", domain: "Unified Suite", status: "contract_ready" },
  { systemKey: "vinaoffice", displayName: "VinaOffice", domain: "Office & Approvals", status: "contract_ready" },
  { systemKey: "roar_coffee", displayName: "ROAR Coffee", domain: "Specialty Coffee", status: "demo_pilot" },
  { systemKey: "roar_erp_suite", displayName: "ROAR ERP Suite", domain: "Roastery ERP", status: "contract_ready" },
  { systemKey: "ntrip", displayName: "NTrip", domain: "Travel", status: "contract_ready" },
  { systemKey: "ntrip_pro", displayName: "NTrip Pro", domain: "Travel Enterprise", status: "contract_ready" },
  { systemKey: "nestra", displayName: "NESTRA", domain: "Hospitality / Real Estate", status: "contract_ready" },
  { systemKey: "nestra_pro", displayName: "NESTRA Pro", domain: "Property Enterprise", status: "contract_ready" },
  { systemKey: "bizbox", displayName: "BizBox", domain: "SME Operations", status: "contract_ready" },
  { systemKey: "vietsource", displayName: "VietSource", domain: "Sourcing & Supply Chain", status: "contract_ready" },
  { systemKey: "vista24", displayName: "Vista24", domain: "Media & Monitoring", status: "contract_ready" },
  { systemKey: "hoc_hanh", displayName: "Học Hành", domain: "EdTech & Learning", status: "contract_ready" },
  { systemKey: "viec_ai", displayName: "ViecAI", domain: "AI Talent & Jobs", status: "contract_ready" },
  { systemKey: "imix", displayName: "iMix", domain: "Creative & Community", status: "contract_ready" },
] as const;

// ─── 5b. Standardized Business Ecosystem Events (9 Events) ──────────────────
export const SOCIVI_BUSINESS_EVENTS = [
  { eventType: "new_product", labelEn: "New Product", labelVi: "Sản phẩm mới", suggestedAction: "Draft multi-channel launch post" },
  { eventType: "new_promotion", labelEn: "New Promotion", labelVi: "Khuyến mãi mới", suggestedAction: "Create promo carousel & schedule" },
  { eventType: "new_article", labelEn: "New Article", labelVi: "Bài viết mới", suggestedAction: "Repurpose article into VI/EN social captions" },
  { eventType: "new_property_listing", labelEn: "New Property Listing", labelVi: "Tin bất động sản mới", suggestedAction: "Generate 4:5 cover + 1:1 gallery pack" },
  { eventType: "new_service", labelEn: "New Service", labelVi: "Dịch vụ mới", suggestedAction: "Prepare educational thread & CTA" },
  { eventType: "new_campaign", labelEn: "New Campaign", labelVi: "Chiến dịch mới", suggestedAction: "Run Campaign Autopilot planner" },
  { eventType: "new_lead", labelEn: "New Lead", labelVi: "Khách hàng tiềm năng mới", suggestedAction: "Route to CRM Inbox & AI Sales Assist" },
  { eventType: "order_completed", labelEn: "Order Completed", labelVi: "Đơn hàng hoàn tất", suggestedAction: "Record revenue & schedule follow-up care" },
  { eventType: "customer_feedback", labelEn: "Customer Feedback", labelVi: "Phản hồi khách hàng", suggestedAction: "Extract testimonial draft for approval" },
] as const;

export type SociviBusinessEventType = (typeof SOCIVI_BUSINESS_EVENTS)[number]["eventType"];

// ─── 6. Commercial SaaS Plan Structures (6 Tiers, billingEnabled: false) ────
export interface SociviCommercialPlan {
  planId: "free" | "creator" | "professional" | "business" | "agency" | "enterprise";
  name: string;
  priceMonthlyUsd: number | null;
  active: boolean;
  billingEnabled: false;
  quotas: {
    workspaces: number;
    brands: number;
    socialAccounts: number;
    monthlyPosts: number;
    aiCredits: number;
    storageMb: number;
    workflowRuns: number;
  };
  featureFlags: {
    magicUpload: boolean;
    flowStudio: boolean;
    aiAgents: boolean;
    ecosystemHub: boolean;
    whiteLabel: boolean;
  };
}

export const SOCIVI_COMMERCIAL_PLANS: readonly SociviCommercialPlan[] = [
  {
    planId: "free",
    name: "Free",
    priceMonthlyUsd: 0,
    active: true,
    billingEnabled: false,
    quotas: { workspaces: 1, brands: 1, socialAccounts: 3, monthlyPosts: 30, aiCredits: 100, storageMb: 250, workflowRuns: 100 },
    featureFlags: { magicUpload: true, flowStudio: true, aiAgents: false, ecosystemHub: false, whiteLabel: false },
  },
  {
    planId: "creator",
    name: "Creator",
    priceMonthlyUsd: null,
    active: false,
    billingEnabled: false,
    quotas: { workspaces: 1, brands: 2, socialAccounts: 6, monthlyPosts: 150, aiCredits: 500, storageMb: 1024, workflowRuns: 500 },
    featureFlags: { magicUpload: true, flowStudio: true, aiAgents: true, ecosystemHub: false, whiteLabel: false },
  },
  {
    planId: "professional",
    name: "Professional",
    priceMonthlyUsd: null,
    active: false,
    billingEnabled: false,
    quotas: { workspaces: 3, brands: 5, socialAccounts: 20, monthlyPosts: 1000, aiCredits: 2500, storageMb: 5120, workflowRuns: 3000 },
    featureFlags: { magicUpload: true, flowStudio: true, aiAgents: true, ecosystemHub: true, whiteLabel: false },
  },
  {
    planId: "business",
    name: "Business",
    priceMonthlyUsd: null,
    active: false,
    billingEnabled: false,
    quotas: { workspaces: 10, brands: 15, socialAccounts: 50, monthlyPosts: 3500, aiCredits: 7500, storageMb: 15360, workflowRuns: 10000 },
    featureFlags: { magicUpload: true, flowStudio: true, aiAgents: true, ecosystemHub: true, whiteLabel: false },
  },
  {
    planId: "agency",
    name: "Agency",
    priceMonthlyUsd: null,
    active: false,
    billingEnabled: false,
    quotas: { workspaces: 25, brands: 50, socialAccounts: 150, monthlyPosts: 10000, aiCredits: 20000, storageMb: 51200, workflowRuns: 30000 },
    featureFlags: { magicUpload: true, flowStudio: true, aiAgents: true, ecosystemHub: true, whiteLabel: true },
  },
  {
    planId: "enterprise",
    name: "Enterprise",
    priceMonthlyUsd: null,
    active: false,
    billingEnabled: false,
    quotas: { workspaces: -1, brands: -1, socialAccounts: -1, monthlyPosts: -1, aiCredits: -1, storageMb: -1, workflowRuns: -1 },
    featureFlags: { magicUpload: true, flowStudio: true, aiAgents: true, ecosystemHub: true, whiteLabel: true },
  },
] as const;

export function getCommercialPlan(planId?: string): SociviCommercialPlan {
  return SOCIVI_COMMERCIAL_PLANS.find((p) => p.planId === planId) ?? SOCIVI_COMMERCIAL_PLANS[0];
}

export function checkWorkspaceQuota(input: {
  planId?: string;
  usage: {
    brands: number;
    monthlyPosts: number;
    storageMb: number;
    workflowRuns: number;
    aiCredits: number;
  };
}) {
  const plan = getCommercialPlan(input.planId);
  const evaluate = (used: number, limit: number) => ({
    used,
    limit,
    unlimited: limit < 0,
    exceeded: limit >= 0 && used > limit,
    utilizationPct: limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0,
  });

  const checks = {
    brands: evaluate(input.usage.brands, plan.quotas.brands),
    monthlyPosts: evaluate(input.usage.monthlyPosts, plan.quotas.monthlyPosts),
    storageMb: evaluate(input.usage.storageMb, plan.quotas.storageMb),
    workflowRuns: evaluate(input.usage.workflowRuns, plan.quotas.workflowRuns),
    aiCredits: evaluate(input.usage.aiCredits, plan.quotas.aiCredits),
  };

  return {
    planId: plan.planId,
    planName: plan.name,
    billingEnabled: false as const,
    anyExceeded: Object.values(checks).some((c) => c.exceeded),
    checks,
    featureFlags: plan.featureFlags,
  };
}
