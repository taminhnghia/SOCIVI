/**
 * SocialFlow SF-MP02 — Ecosystem Integration Contracts & Scoped API Keys.
 * Covers: NEXO ERP, NEXO One, VinaOffice, ROAR Coffee, NTrip / NTrip Pro,
 * NESTRA / NESTRA Pro, BizBox, and Vista24.
 * Never assumes unverified external endpoints; exposes configurable contracts & sandbox simulation.
 */
import crypto from "crypto";
import type { EcosystemIntegrationRecord } from "../../persistence/workspacePlatformStore";

export interface EcosystemCatalogItem {
  systemKey: string;
  displayName: string;
  domain: string;
  eventSchemas: string[];
  recommendedScopes: string[];
  notesVi: string;
}

export const ECOSYSTEM_CATALOG: EcosystemCatalogItem[] = [
  { systemKey: "nexo_erp", displayName: "NEXO ERP", domain: "ERP & Finance", eventSchemas: ["order.created", "inventory.low", "invoice.paid"], recommendedScopes: ["content:read", "orders:write", "webhooks:receive"], notesVi: "Contract tích hợp ERP/kho vận. Chưa giả định endpoint live." },
  { systemKey: "nexo_one", displayName: "NEXO One", domain: "Unified Suite", eventSchemas: ["lead.qualified", "campaign.synced"], recommendedScopes: ["crm:read", "crm:write", "analytics:read"], notesVi: "Adapter đồng bộ CRM & chiến dịch tổng thể." },
  { systemKey: "vinaoffice", displayName: "VinaOffice", domain: "Office & Approvals", eventSchemas: ["approval.requested", "approval.decided"], recommendedScopes: ["approvals:read", "approvals:write"], notesVi: "Kết nối quy trình phê duyệt nội dung nội bộ." },
  { systemKey: "roar_coffee", displayName: "ROAR Coffee", domain: "F&B / Specialty Coffee", eventSchemas: ["batch.roasted", "sku.updated", "reorder.due"], recommendedScopes: ["content:write", "media:read", "catalog:read"], notesVi: "Đồng bộ lô rang mới, catalog và 8 series nội dung ROAR." },
  { systemKey: "ntrip", displayName: "NTrip & NTrip Pro", domain: "Travel & Hospitality", eventSchemas: ["tour.published", "booking.confirmed"], recommendedScopes: ["content:write", "leads:read"], notesVi: "Chuyển lịch trình tour/ưu đãi thành bài đăng đa kênh." },
  { systemKey: "nestra", displayName: "NESTRA & NESTRA Pro", domain: "Hospitality / Real Estate", eventSchemas: ["listing.created", "inquiry.received"], recommendedScopes: ["content:write", "crm:write"], notesVi: "Đồng bộ listing mới và lead tư vấn." },
  { systemKey: "bizbox", displayName: "BizBox", domain: "SME Operations", eventSchemas: ["task.created", "report.weekly"], recommendedScopes: ["analytics:read", "tasks:write"], notesVi: "Kết nối báo cáo điều hành và nhiệm vụ vận hành." },
  { systemKey: "vista24", displayName: "Vista24", domain: "Media & Monitoring", eventSchemas: ["alert.raised", "news.published"], recommendedScopes: ["content:read", "webhooks:send"], notesVi: "Nhận tin tức/cảnh báo thị trường qua webhook ký HMAC." },
];

export function generateScopedApiKey(mode: "DEMO" | "SANDBOX" | "LIVE"): {
  rawKey: string;
  prefix: string;
  hash: string;
} {
  const tag = mode === "LIVE" ? "sf_live" : "sf_sbx";
  const secret = crypto.randomBytes(20).toString("hex");
  const rawKey = `${tag}_${secret}`;
  const prefix = `${rawKey.slice(0, 12)}...`;
  const hash = crypto.createHash("sha256").update(rawKey).digest("hex");
  return { rawKey, prefix, hash };
}

export function signWebhookPayload(payloadJson: string, secret: string): string {
  return `sha256=${crypto.createHmac("sha256", secret).update(payloadJson).digest("hex")}`;
}

export function createDefaultEcosystemRecords(workspaceId: string): EcosystemIntegrationRecord[] {
  const now = new Date().toISOString();
  return ECOSYSTEM_CATALOG.map((item) => ({
    integrationId: `eco_${workspaceId}_${item.systemKey}`,
    workspaceId,
    systemKey: item.systemKey,
    displayName: item.displayName,
    status: "not_configured",
    endpointUrl: "",
    webhookUrl: "",
    scopes: [...item.recommendedScopes],
    lastDeliveryAt: null,
    deliveryLogs: [],
    updatedAt: now,
  }));
}
