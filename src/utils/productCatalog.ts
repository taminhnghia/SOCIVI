// Product Catalog & Smart Auto-Quote Engine (preloaded with ROAR COFFEE® roarcoffee.vn catalog)

export interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  category: "B2C Rang Mộc" | "B2B HORECA / Sỉ" | "Quà Tặng" | "Tiện Lợi";
  retailPriceVnd: number;
  wholesalePriceVnd: number;
  unitCostVnd?: number; // Giá vốn hạt nhân + rang + bao bì
  unit: string;
  inStock: boolean;
  stockQty: number;
  keywords: string[];
  productUrl: string;
  shortNote: string;
}

const CATALOG_STORAGE_KEY = "socialflow_product_catalog_v1";

export const INITIAL_ROAR_CATALOG: CatalogProduct[] = [
  {
    id: "prod-roar-espresso-gold",
    sku: "ROAR-ESP-G500",
    name: "ROAR Espresso Gold (Blend Robusta Honey + Arabica Cầu Đất)",
    category: "B2B HORECA / Sỉ",
    retailPriceVnd: 245000,
    wholesalePriceVnd: 175000,
    unitCostVnd: 112000,
    unit: "Gói 500g",
    inStock: true,
    stockQty: 180,
    keywords: ["espresso", "gold", "máy", "quán", "sỉ", "horeca", "pha máy", "crema"],
    productUrl: "https://www.roarcoffee.vn/?utm_source=crm&utm_medium=auto_quote&utm_campaign=espresso_gold",
    shortNote: "Crema dày, đậm gu Việt, ổn định cho quán pha máy 9-bar (hỗ trợ mẫu thử 500g).",
  },
  {
    id: "prod-roar-house-phin",
    sku: "ROAR-PHIN-500",
    name: "ROAR Robusta House Blend (Rang Mộc Pha Phin Đậm Gu)",
    category: "B2C Rang Mộc",
    retailPriceVnd: 185000,
    wholesalePriceVnd: 135000,
    unitCostVnd: 86000,
    unit: "Gói 500g",
    inStock: true,
    stockQty: 260,
    keywords: ["phin", "rang mộc", "đậm", "robusta", "sáng", "uống", "cà phê sữa đá"],
    productUrl: "https://www.roarcoffee.vn/?utm_source=crm&utm_medium=auto_quote&utm_campaign=house_phin",
    shortNote: "100% rang mộc không tẩm bơ, hậu ngọt dịu, chuẩn vị cà phê sữa đá Sài Gòn.",
  },
  {
    id: "prod-roar-arabica-caudat",
    sku: "ROAR-ARA-CD250",
    name: "ROAR Arabica Cầu Đất Specialty (Pour-Over V60 / Cold Brew)",
    category: "B2C Rang Mộc",
    retailPriceVnd: 215000,
    wholesalePriceVnd: 160000,
    unitCostVnd: 98000,
    unit: "Gói 250g",
    inStock: true,
    stockQty: 95,
    keywords: ["arabica", "cầu đất", "v60", "pour", "cold brew", "chua thanh", "specialty"],
    productUrl: "https://www.roarcoffee.vn/?utm_source=crm&utm_medium=auto_quote&utm_campaign=arabica_caudat",
    shortNote: "Hương hoa quả chín, vị chua thanh mượt, lý tưởng cho V60 & Cold Brew.",
  },
  {
    id: "prod-roar-gift-reserve",
    sku: "ROAR-GIFT-RES",
    name: "Hộp Quà Doanh Nghiệp ROAR Signature Reserve (In Logo Riêng)",
    category: "Quà Tặng",
    retailPriceVnd: 690000,
    wholesalePriceVnd: 520000,
    unitCostVnd: 315000,
    unit: "Hộp cao cấp",
    inStock: true,
    stockQty: 140,
    keywords: ["quà", "tết", "doanh nghiệp", "hộp", "tặng", "đối tác", "logo", "reserve"],
    productUrl: "https://www.roarcoffee.vn/?utm_source=crm&utm_medium=auto_quote&utm_campaign=gift_reserve",
    shortNote: "Chiết khấu bậc thang từ 30 hộp, hỗ trợ ép kim logo công ty & xuất hóa đơn VAT.",
  },
  {
    id: "prod-roar-drip-office",
    sku: "ROAR-DRIP-10",
    name: "Cà Phê Phin Giấy ROAR Drip Bag (Hộp 10 Gói Tiện Lợi)",
    category: "Tiện Lợi",
    retailPriceVnd: 145000,
    wholesalePriceVnd: 105000,
    unitCostVnd: 62000,
    unit: "Hộp 10 gói",
    inStock: true,
    stockQty: 310,
    keywords: ["drip", "văn phòng", "tiện lợi", "du lịch", "phin giấy", "nhanh"],
    productUrl: "https://www.roarcoffee.vn/?utm_source=crm&utm_medium=auto_quote&utm_campaign=drip_bag",
    shortNote: "Pha nguyên chất trong 90 giây tại văn phòng hoặc công tác, giữ trọn hương rang mộc.",
  },
  {
    id: "prod-roar-oem-27sku",
    sku: "ROAR-OEM-27SKU",
    name: "Gói Gia Công OEM & Ma Trận 27-SKU Nhân Xanh S14–S18",
    category: "B2B HORECA / Sỉ",
    retailPriceVnd: 195000,
    wholesalePriceVnd: 142000,
    unitCostVnd: 96000,
    unit: "Kg (từ 20kg)",
    inStock: true,
    stockQty: 500,
    keywords: ["oem", "gia công", "nhân xanh", "s16", "s18", "honey", "washed", "natural", "xuất khẩu"],
    productUrl: "https://www.roarcoffee.vn/?utm_source=crm&utm_medium=auto_quote&utm_campaign=b2b_oem",
    shortNote: "Rang theo hồ sơ nhiệt riêng, đóng gói nhãn hiệu riêng (Private Label) từ 20kg/mẻ.",
  },
];

export function loadProductCatalog(): CatalogProduct[] {
  if (typeof window === "undefined") return INITIAL_ROAR_CATALOG;
  try {
    const raw = window.localStorage.getItem(CATALOG_STORAGE_KEY);
    if (!raw) return INITIAL_ROAR_CATALOG;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as CatalogProduct[])
      : INITIAL_ROAR_CATALOG;
  } catch {
    return INITIAL_ROAR_CATALOG;
  }
}

export function saveProductCatalog(items: CatalogProduct[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")}đ`;
}

export function estimateUnitCostVnd(product?: Partial<CatalogProduct>): number {
  if (!product) return 100000;
  if (typeof product.unitCostVnd === "number" && product.unitCostVnd > 0) {
    return product.unitCostVnd;
  }
  const wholesale = product.wholesalePriceVnd || product.retailPriceVnd || 150000;
  return Math.round(wholesale * 0.62);
}

export function matchCatalogProducts(queryText: string, catalog: CatalogProduct[]): CatalogProduct[] {
  const lower = queryText.toLowerCase();
  const scored = catalog
    .map((item) => {
      let score = 0;
      if (lower.includes(item.sku.toLowerCase())) score += 5;
      if (lower.includes(item.name.toLowerCase())) score += 4;
      item.keywords.forEach((kw) => {
        if (lower.includes(kw.toLowerCase())) score += 2;
      });
      if (/(sỉ|quán|b2b|horeca|oem|đại lý)/i.test(lower) && item.category === "B2B HORECA / Sỉ") {
        score += 2;
      }
      if (/(quà|tết|doanh nghiệp|tặng)/i.test(lower) && item.category === "Quà Tặng") {
        score += 3;
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length > 0) {
    return scored.slice(0, 2).map((s) => s.item);
  }
  return catalog.filter((p) => p.inStock).slice(0, 2);
}

export function buildAutoQuoteSnippet(
  customerName: string,
  queryText: string,
  catalog: CatalogProduct[],
  personaName: string,
): string {
  const matches = matchCatalogProducts(queryText, catalog);
  const firstName = customerName.trim().split(/\s+/).slice(-1)[0] || "bạn";
  const isWholesale = /(sỉ|quán|b2b|horeca|oem|đại lý|kg|hộp quà|công ty)/i.test(queryText);

  const lines = matches.map((p) => {
    const statusLabel = p.inStock ? `Sẵn kho (${p.stockQty})` : "Tạm hết hàng (đặt trước 2 ngày)";
    const priceLabel = isWholesale
      ? `Giá sỉ B2B: ${formatVnd(p.wholesalePriceVnd)}/${p.unit} (lẻ ${formatVnd(p.retailPriceVnd)})`
      : `Giá: ${formatVnd(p.retailPriceVnd)}/${p.unit}`;
    return `• ${p.name}\n  ${priceLabel} · ${statusLabel}\n  ${p.shortNote}`;
  });

  const mainLink = matches[0]?.productUrl || "https://www.roarcoffee.vn";
  return `Chào ${firstName}, ${personaName} gửi bạn báo giá cập nhật trực tiếp từ kho hôm nay ạ:\n\n${lines.join("\n\n")}\n\n👉 Xem chi tiết & đặt mẫu thử tại: ${mainLink}\n${firstName} cần mình giữ trước số lượng bao nhiêu hoặc gửi mẫu thử về địa chỉ nào nhắn mình hỗ trợ liền nha!`;
}
