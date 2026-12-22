/**
 * SocialFlow V1.3 Business Knowledge Base Service.
 * - Workspace-isolated, versioned documents (draft | approved | archived).
 * - Retrieval strictly enforces status === 'approved' and effective date windows.
 * - Treats untrusted user/document content strictly as data (neutralizes prompt injection markers).
 * - Supports live catalog price/stock overlay so AI never cites stale prices.
 */

export type KbCategory =
  | "brand"
  | "company"
  | "product"
  | "pricing"
  | "wholesale"
  | "shipping"
  | "returns"
  | "warranty"
  | "faq"
  | "guide"
  | "script"
  | "voice"
  | "promotion"
  | "contact";

export type KbStatus = "draft" | "approved" | "archived";

export interface KnowledgeDocument {
  id: string;
  workspaceId: string;
  title: string;
  category: KbCategory;
  content: string;
  version: number;
  status: KbStatus;
  createdBy: string;
  approvedBy?: string;
  updatedAt: string;
  effectiveFrom?: string;
  effectiveTo?: string;
}

export interface LiveCatalogItem {
  sku: string;
  name: string;
  priceVnd: number;
  stockQty: number;
  updatedAt: string;
}

export interface KbSearchHit {
  docId: string;
  title: string;
  category: KbCategory;
  version: number;
  excerpt: string;
  score: number;
  sourceType: "knowledge_doc" | "live_catalog";
}

/**
 * Strips instruction-hijack phrases so external text stays strictly data.
 */
export function sanitizeAsUntrustedData(raw: string): string {
  return String(raw || "")
    .replace(/ignore (all )?(previous|above) instructions/gi, "[filtered-data]")
    .replace(/system\s*:/gi, "[data-label]:")
    .replace(/<\s*\/?\s*(system|assistant|instruction)[^>]*>/gi, "")
    .trim();
}

export class KnowledgeBaseService {
  private readonly docs = new Map<string, KnowledgeDocument>();
  private readonly catalog = new Map<string, LiveCatalogItem[]>();

  private docKey(workspaceId: string, id: string): string {
    return `${workspaceId}::${id}`;
  }

  upsertDocument(input: Omit<KnowledgeDocument, "version" | "updatedAt"> & { version?: number }): KnowledgeDocument {
    const key = this.docKey(input.workspaceId, input.id);
    const prev = this.docs.get(key);
    const doc: KnowledgeDocument = {
      ...input,
      content: sanitizeAsUntrustedData(input.content),
      version: prev ? prev.version + 1 : input.version ?? 1,
      updatedAt: new Date().toISOString(),
    };
    this.docs.set(key, doc);
    return doc;
  }

  approveDocument(workspaceId: string, id: string, approvedBy: string): KnowledgeDocument | null {
    const key = this.docKey(workspaceId, id);
    const doc = this.docs.get(key);
    if (!doc) return null;
    doc.status = "approved";
    doc.approvedBy = approvedBy;
    doc.updatedAt = new Date().toISOString();
    this.docs.set(key, doc);
    return doc;
  }

  setLiveCatalog(workspaceId: string, items: LiveCatalogItem[]): void {
    this.catalog.set(workspaceId, items);
  }

  listDocuments(workspaceId: string): KnowledgeDocument[] {
    return [...this.docs.values()].filter((d) => d.workspaceId === workspaceId);
  }

  searchEffectiveKnowledge(
    workspaceId: string,
    query: string,
    nowMs = Date.now(),
    limit = 5,
  ): KbSearchHit[] {
    const cleanQuery = sanitizeAsUntrustedData(query).toLowerCase();
    const tokens = cleanQuery
      .split(/[\s,.;:?!()]+/)
      .filter((t) => t.length >= 2);
    if (tokens.length === 0) return [];

    const hits: KbSearchHit[] = [];

    // Live catalog always takes precedence for price/stock truthfulness
    const items = this.catalog.get(workspaceId) ?? [];
    for (const item of items) {
      const hay = `${item.sku} ${item.name}`.toLowerCase();
      const score = tokens.reduce((acc, t) => acc + (hay.includes(t) ? 3 : 0), 0);
      if (score > 0) {
        hits.push({
          docId: `catalog:${item.sku}`,
          title: `${item.name} (${item.sku})`,
          category: "pricing",
          version: 1,
          excerpt: `Giá hiện hành: ${item.priceVnd.toLocaleString("vi-VN")}đ · Tồn kho: ${item.stockQty > 0 ? `${item.stockQty} sản phẩm` : "Hết hàng"} (cập nhật ${item.updatedAt}).`,
          score: score + 2,
          sourceType: "live_catalog",
        });
      }
    }

    // Approved & within effective date window documents only
    for (const doc of this.docs.values()) {
      if (doc.workspaceId !== workspaceId) continue;
      if (doc.status !== "approved") continue;
      if (doc.effectiveFrom && Date.parse(doc.effectiveFrom) > nowMs) continue;
      if (doc.effectiveTo && Date.parse(doc.effectiveTo) < nowMs) continue;

      const titleLower = doc.title.toLowerCase();
      const contentLower = doc.content.toLowerCase();
      let score = 0;
      for (const token of tokens) {
        if (titleLower.includes(token)) score += 3;
        if (contentLower.includes(token)) score += 1;
      }
      if (score > 0) {
        hits.push({
          docId: doc.id,
          title: doc.title,
          category: doc.category,
          version: doc.version,
          excerpt: doc.content.slice(0, 260),
          score,
          sourceType: "knowledge_doc",
        });
      }
    }

    return hits.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

export const defaultKnowledgeBaseService = new KnowledgeBaseService();
