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
  { systemKey: "roar_coffee", displayName: "ROAR Coffee", domain: "F&B / Specialty Coffee", eventSchemas: ["batch.roasted", "sku.updated", "reorder.due"], recommendedScopes: ["content:write", "media:read", "catalog:read"], notesVi: "Đồng bộ lô rang mới, catalog và các series nội dung ROAR." },
  { systemKey: "roar_erp_suite", displayName: "ROAR ERP Suite", domain: "Roastery ERP", eventSchemas: ["roast.completed", "lot.updated"], recommendedScopes: ["catalog:read", "inventory:read"], notesVi: "Contract đồng bộ vận hành rang xay nội bộ." },
  { systemKey: "ntrip", displayName: "NTrip", domain: "Travel", eventSchemas: ["tour.published", "booking.confirmed"], recommendedScopes: ["content:write", "leads:read"], notesVi: "Chuyển lịch trình tour/ưu đãi thành bài đăng đa kênh." },
  { systemKey: "ntrip_pro", displayName: "NTrip Pro", domain: "Travel Enterprise", eventSchemas: ["partner.deal", "booking.group"], recommendedScopes: ["content:write", "crm:write"], notesVi: "Contract cho đại lý & doanh nghiệp du lịch." },
  { systemKey: "nestra", displayName: "NESTRA", domain: "Hospitality / Real Estate", eventSchemas: ["listing.created", "inquiry.received"], recommendedScopes: ["content:write", "crm:write"], notesVi: "Đồng bộ listing mới và lead tư vấn." },
  { systemKey: "nestra_pro", displayName: "NESTRA Pro", domain: "Property Enterprise", eventSchemas: ["project.launched", "unit.reserved"], recommendedScopes: ["content:write", "analytics:read"], notesVi: "Contract cho sàn/chủ đầu tư bất động sản." },
  { systemKey: "bizbox", displayName: "BizBox", domain: "SME Operations", eventSchemas: ["task.created", "report.weekly"], recommendedScopes: ["analytics:read", "tasks:write"], notesVi: "Kết nối báo cáo điều hành và nhiệm vụ vận hành." },
  { systemKey: "vietsource", displayName: "VietSource", domain: "Sourcing & Supply Chain", eventSchemas: ["supplier.verified", "catalog.updated"], recommendedScopes: ["catalog:read", "content:write"], notesVi: "Contract kết nối nguồn hàng và nội dung sản phẩm." },
  { systemKey: "vista24", displayName: "Vista24", domain: "Media & Monitoring", eventSchemas: ["alert.raised", "news.published"], recommendedScopes: ["content:read", "webhooks:send"], notesVi: "Nhận tin tức/cảnh báo thị trường qua webhook ký HMAC." },
  { systemKey: "hoc_hanh", displayName: "Học Hành", domain: "EdTech & Learning", eventSchemas: ["course.published", "webinar.scheduled"], recommendedScopes: ["content:write", "leads:read"], notesVi: "Contract chuyển khóa học & lịch webinar lên MXH." },
  { systemKey: "viec_ai", displayName: "ViecAI", domain: "AI Talent & Jobs", eventSchemas: ["job.posted", "candidate.applied"], recommendedScopes: ["content:write", "webhooks:receive"], notesVi: "Contract đăng tin tuyển dụng đa kênh." },
  { systemKey: "imix", displayName: "iMix", domain: "Creative & Community", eventSchemas: ["template.shared", "campaign.remixed"], recommendedScopes: ["media:read", "content:read"], notesVi: "Contract kết nối kho sáng tạo & cộng đồng." },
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

export function signWebhookWithTimestamp(
  payloadJson: string,
  secret: string,
  timestampUnixSeconds = Math.floor(Date.now() / 1000),
): { timestamp: string; signature: string } {
  const timestamp = String(timestampUnixSeconds);
  const signedPayload = `${timestamp}.${payloadJson}`;
  const signature = `sha256=${crypto.createHmac("sha256", secret).update(signedPayload).digest("hex")}`;
  return { timestamp, signature };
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
