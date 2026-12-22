// 100% Internal (Zero Paid API) Utilities & Local Storage Engines — Pack 3
// Powers:
// - Item 5: Lucky Wheel & Scratch Card Mini-Game (prizes, voucher codes, spin log)
// - Item 6: Quick-Reply Sales & Objection Handling Playbook (/gia, /ship, /che-dat...)
// - Item 7: Competitor Swipe File & Ad Library
// - Item 9: Full Internal JSON Vault Backup & Restore (all socialflow_* keys)

export const LUCKY_WHEEL_STORAGE_KEY = "socialflow_lucky_wheel_v1";
export const SALES_PLAYBOOK_STORAGE_KEY = "socialflow_sales_playbook_v1";
export const COMPETITOR_SWIPE_STORAGE_KEY = "socialflow_competitor_swipe_v1";

/* ──────────────────────────────────────────────────────────────────────────
 * ITEM 5: LUCKY WHEEL & SCRATCH CARD MINI-GAME
 * ────────────────────────────────────────────────────────────────────────── */
export interface LuckyWheelPrize {
  id: string;
  label: string;
  voucherPrefix: string;
  discountNote: string;
  weight: number; // relative probability weight
  color: string;
}

export interface LuckyWheelSpinRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  prizeLabel: string;
  voucherCode: string;
  mode: "wheel" | "scratch";
  createdAt: string;
}

export interface LuckyWheelConfig {
  campaignTitle: string;
  subtitle: string;
  prizes: LuckyWheelPrize[];
  records: LuckyWheelSpinRecord[];
}

export const DEFAULT_LUCKY_WHEEL_CONFIG: LuckyWheelConfig = {
  campaignTitle: "Vòng Quay Tri Ân · 100% Có Quà",
  subtitle: "Nhập tên & SĐT để quay thưởng nhận mã giảm giá dùng ngay hôm nay.",
  prizes: [
    { id: "p-1", label: "Giảm 50.000đ", voucherPrefix: "SF50K", discountNote: "Đơn từ 299k", weight: 22, color: "#2563EB" },
    { id: "p-2", label: "Freeship Toàn Quốc", voucherPrefix: "SFFREE", discountNote: "Mọi đơn hàng", weight: 28, color: "#0F766E" },
    { id: "p-3", label: "Giảm 10% Tổng Đơn", voucherPrefix: "SF10P", discountNote: "Tối đa 120k", weight: 20, color: "#D97706" },
    { id: "p-4", label: "Tặng Quà Dùng Thử", voucherPrefix: "SFGIFT", discountNote: "Kèm đơn từ 199k", weight: 16, color: "#7C3AED" },
    { id: "p-5", label: "Giảm 100.000đ VIP", voucherPrefix: "SF100K", discountNote: "Đơn từ 599k", weight: 8, color: "#DC2626" },
    { id: "p-6", label: "Voucher 30.000đ", voucherPrefix: "SF30K", discountNote: "Không giới hạn", weight: 24, color: "#0284C7" },
  ],
  records: [],
};

export function loadLuckyWheelConfig(): LuckyWheelConfig {
  try {
    const raw = localStorage.getItem(LUCKY_WHEEL_STORAGE_KEY);
    if (!raw) return DEFAULT_LUCKY_WHEEL_CONFIG;
    const parsed = JSON.parse(raw) as Partial<LuckyWheelConfig>;
    if (!parsed || !Array.isArray(parsed.prizes) || parsed.prizes.length < 2) {
      return DEFAULT_LUCKY_WHEEL_CONFIG;
    }
    return {
      campaignTitle: parsed.campaignTitle || DEFAULT_LUCKY_WHEEL_CONFIG.campaignTitle,
      subtitle: parsed.subtitle || DEFAULT_LUCKY_WHEEL_CONFIG.subtitle,
      prizes: parsed.prizes,
      records: Array.isArray(parsed.records) ? parsed.records : [],
    };
  } catch {
    return DEFAULT_LUCKY_WHEEL_CONFIG;
  }
}

export function saveLuckyWheelConfig(cfg: LuckyWheelConfig): void {
  try {
    localStorage.setItem(LUCKY_WHEEL_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore quota errors
  }
}

export function pickWeightedPrizeIndex(prizes: LuckyWheelPrize[]): number {
  const total = prizes.reduce((s, p) => s + Math.max(1, p.weight), 0);
  let r = Math.random() * total;
  for (let i = 0; i < prizes.length; i += 1) {
    r -= Math.max(1, prizes[i].weight);
    if (r <= 0) return i;
  }
  return 0;
}

export function generateVoucherCode(prefix: string): string {
  const clean = (prefix || "SF").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "SF";
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${clean}-${suffix}`;
}

/* ──────────────────────────────────────────────────────────────────────────
 * ITEM 6: QUICK-REPLY SALES & OBJECTION HANDLING PLAYBOOK
 * ────────────────────────────────────────────────────────────────────────── */
export type PlaybookStage = "pricing" | "objection" | "closing" | "aftercare";

export interface SalesPlaybookSnippet {
  id: string;
  shortcut: string;
  title: string;
  stage: PlaybookStage;
  body: string;
  isCustom?: boolean;
}

export const DEFAULT_SALES_PLAYBOOK: SalesPlaybookSnippet[] = [
  {
    id: "pb-1",
    shortcut: "/gia",
    title: "Báo giá nhanh + Kèm ưu đãi hôm nay",
    stage: "pricing",
    body: "Chào anh/chị {{ten_khach}} ạ! Dạ dòng {{san_pham}} bên em đang có giá ưu đãi {{gia}} (giá gốc cao hơn 20%). Đặc biệt chốt trong hôm nay bên em tặng kèm Freeship toàn quốc và kiểm tra hàng trước khi thanh toán. Em lên đơn giao về địa chỉ nào cho {{ten_khach}} tiện nhất ạ?",
  },
  {
    id: "pb-2",
    shortcut: "/ship",
    title: "Chính sách giao hàng & kiểm hàng",
    stage: "pricing",
    body: "Dạ {{ten_khach}} yên tâm nha! Nội thành bên em giao hỏa tốc 2–4 giờ, các tỉnh khác từ 1–3 ngày nhận được ạ. {{ten_khach}} được mở kiểm tra đúng mẫu {{san_pham}} mới cần thanh toán, lỗi 1 đổi 1 miễn phí trong 7 ngày.",
  },
  {
    id: "pb-3",
    shortcut: "/si",
    title: "Báo giá sỉ / Đại lý chiết khấu cao",
    stage: "pricing",
    body: "Chào {{ten_khach}}! Với đơn sỉ {{san_pham}}, bên em có bảng chiết khấu theo mốc từ 10 – 50 – 100 đơn vị, hỗ trợ xuất hóa đơn VAT & tặng bộ ảnh/video bán hàng dựng sẵn. {{ten_khach}} dự kiến nhập khoảng bao nhiêu để em gửi đúng bảng giá tốt nhất ạ?",
  },
  {
    id: "pb-4",
    shortcut: "/che-dat",
    title: "Xử lý từ chối: Khách chê giá cao / đắt",
    stage: "objection",
    body: "Em hiểu băn khoăn của {{ten_khach}} ạ! Thực ra bên ngoài có nhiều mẫu nhìn giống nhưng chất liệu & độ bền khác hẳn. Với {{san_pham}} giá {{gia}}, tính ra mỗi ngày dùng chưa tới vài nghìn đồng mà được bảo hành đổi trả rõ ràng. Riêng {{ten_khach}} em xin phép tặng thêm mã giảm 30.000đ trải nghiệm lần đầu nha!",
  },
  {
    id: "pb-5",
    shortcut: "/de-suy-nghi",
    title: "Xử lý từ chối: Khách nói để suy nghĩ thêm",
    stage: "objection",
    body: "Dạ vâng, mua hàng mình cứ cân nhắc kỹ cho yên tâm ạ! Không biết {{ten_khach}} đang lăn tăn nhất ở phần chất lượng, kích thước hay thời gian giao hàng của {{san_pham}} để em chụp ảnh/quay cận cảnh gửi ngay giúp mình dễ quyết định hơn ạ?",
  },
  {
    id: "pb-6",
    shortcut: "/hen-mai",
    title: "Nhắc khéo khách hẹn mai chốt / chuyển khoản",
    stage: "closing",
    body: "Chào ngày mới {{ten_khach}} ạ! Hôm qua em có giữ sẵn suất ưu đãi {{gia}} cho mẫu {{san_pham}} của mình, trưa nay kho đóng hàng chuyến sớm nên em nhắn xác nhận lại xem {{ten_khach}} nhận giờ hành chính hay buổi tối để em gửi đi kịp nha!",
  },
  {
    id: "pb-7",
    shortcut: "/ck",
    title: "Gửi thông tin chuyển khoản chốt đơn",
    stage: "closing",
    body: "Dạ em đã lên đơn {{san_pham}} ({{gia}}) cho {{ten_khach}} rồi ạ! Anh/chị có thể thanh toán COD khi nhận hàng hoặc quét mã VietQR em gửi bên dưới để được ưu tiên đóng gói đi hỏa tốc trước ạ. Em cảm ơn {{ten_khach}} nhiều!",
  },
  {
    id: "pb-8",
    shortcut: "/cam-on",
    title: "Chăm sóc sau bán 3 ngày & xin đánh giá",
    stage: "aftercare",
    body: "Chào {{ten_khach}}, bên em thấy đơn {{san_pham}} đã giao thành công rồi ạ! Không biết {{ten_khach}} trải nghiệm có ưng ý không ạ? Nếu cần hướng dẫn sử dụng chi tiết hay có điểm nào chưa hài lòng cứ nhắn em hỗ trợ ngay nhé. Em gửi tặng mã tri ân cho lần đặt tới ạ!",
  },
];

export function loadSalesPlaybook(): SalesPlaybookSnippet[] {
  try {
    const raw = localStorage.getItem(SALES_PLAYBOOK_STORAGE_KEY);
    if (!raw) return DEFAULT_SALES_PLAYBOOK;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SALES_PLAYBOOK;
  } catch {
    return DEFAULT_SALES_PLAYBOOK;
  }
}

export function saveSalesPlaybook(items: SalesPlaybookSnippet[]): void {
  try {
    localStorage.setItem(SALES_PLAYBOOK_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function interpolatePlaybookText(
  template: string,
  vars: { customerName: string; productName: string; priceText: string },
): string {
  return template
    .replace(/\{\{ten_khach\}\}/g, vars.customerName.trim() || "Anh/Chị")
    .replace(/\{\{san_pham\}\}/g, vars.productName.trim() || "sản phẩm")
    .replace(/\{\{gia\}\}/g, vars.priceText.trim() || "ưu đãi hôm nay");
}

/* ──────────────────────────────────────────────────────────────────────────
 * ITEM 7: COMPETITOR SWIPE FILE & AD LIBRARY
 * ────────────────────────────────────────────────────────────────────────── */
export type SwipeTag = "Hook mạnh" | "Ưu đãi tốt" | "Góc quay đẹp" | "Caption chốt sale" | "Định giá";

export interface CompetitorSwipeItem {
  id: string;
  competitorName: string;
  platform: "TikTok" | "Facebook" | "Instagram" | "Shopee / Web";
  title: string;
  hookObserved: string;
  pricingNote: string;
  takeaway: string;
  referenceUrl?: string;
  tags: SwipeTag[];
  savedAt: string;
}

export const DEFAULT_COMPETITOR_SWIPES: CompetitorSwipeItem[] = [
  {
    id: "sw-1",
    competitorName: "Shop Đối Thủ A · F&B",
    platform: "TikTok",
    title: "Video POV pha chế cận cảnh 25s đạt 420k view",
    hookObserved: "“Tại sao khách ghé quán mình 5 ngày/tuần dù giá không hề rẻ?”",
    pricingNote: "Combo sáng 59.000đ (giá lẻ 39k/ly)",
    takeaway: "3 giây đầu quay cận cảnh rót đồ uống + âm thanh giòn tai, chữ to giữa màn hình. Áp dụng ngay cho dòng sản phẩm chủ lực của shop.",
    tags: ["Hook mạnh", "Góc quay đẹp"],
    savedAt: "Hôm nay",
  },
  {
    id: "sw-2",
    competitorName: "Brand B · Mỹ Phẩm Nội Địa",
    platform: "Facebook",
    title: "Bài Carousel 6 ảnh so sánh Trước / Sau dùng 14 ngày",
    hookObserved: "“Đừng mua nếu bạn chưa xem 3 sự thật này ở ảnh số 4!”",
    pricingNote: "249.000đ · Mua 2 tặng 1 mini size",
    takeaway: "Dùng dạng bài vuốt nhiều ảnh giúp giữ người đọc ở lại bài lâu gấp 2.4x. Rất hợp nhân bản qua Trình tạo Carousel của mình.",
    tags: ["Caption chốt sale", "Ưu đãi tốt"],
    savedAt: "Hôm qua",
  },
  {
    id: "sw-3",
    competitorName: "Xưởng Thời Trang C",
    platform: "TikTok",
    title: "Livestream flash-sale 15 phút cuối khung giờ 20h",
    hookObserved: "“Còn đúng 12 suất giá xưởng, qua 20h30 về giá cũ ngay!”",
    pricingNote: "189.000đ Freeship · Ưu đãi theo khung giờ",
    takeaway: "Tạo cảm giác khan hiếm thật bằng số lượng tồn kho và đồng hồ đếm ngược. Có thể kết hợp Vòng Quay Voucher của shop.",
    tags: ["Ưu đãi tốt", "Định giá"],
    savedAt: "3 ngày trước",
  },
];

export function loadCompetitorSwipes(): CompetitorSwipeItem[] {
  try {
    const raw = localStorage.getItem(COMPETITOR_SWIPE_STORAGE_KEY);
    if (!raw) return DEFAULT_COMPETITOR_SWIPES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_COMPETITOR_SWIPES;
  } catch {
    return DEFAULT_COMPETITOR_SWIPES;
  }
}

export function saveCompetitorSwipes(items: CompetitorSwipeItem[]): void {
  try {
    localStorage.setItem(COMPETITOR_SWIPE_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 * ITEM 9: FULL INTERNAL VAULT BACKUP & RESTORE (100% LOCAL, ZERO CLOUD COST)
 * ────────────────────────────────────────────────────────────────────────── */
export interface VaultModuleSummary {
  moduleLabel: string;
  keyCount: number;
  sizeBytes: number;
}

export interface FullVaultSnapshot {
  app: "SocialFlow";
  formatVersion: 1;
  exportedAt: string;
  totalKeys: number;
  totalBytes: number;
  data: Record<string, string>;
}

const MODULE_GROUPS: Array<{ label: string; match: (k: string) => boolean }> = [
  {
    label: "CRM, Đơn hàng & Doanh thu",
    match: (k) => /orders|kanban|crm|pnl|catalog|vietqr|vouchers|loyalty|affiliates|subscriptions/i.test(k),
  },
  {
    label: "Video, Media Vault, Hook & Duyệt nhóm",
    match: (k) => /media_vault|custom_hooks|approval_queue|credits|competitor_swipe|utm/i.test(k),
  },
  {
    label: "Mini-Shop, Vòng quay & Kịch bản Sales",
    match: (k) => /bio_shop|lucky_wheel|sales_playbook|quick_reply|inbox_macros/i.test(k),
  },
  {
    label: "Tài khoản, Thương hiệu & Cấu hình",
    match: () => true,
  },
];

export function scanLocalVaultSummary(): {
  modules: VaultModuleSummary[];
  totalKeys: number;
  totalBytes: number;
} {
  const buckets = MODULE_GROUPS.map((g) => ({
    moduleLabel: g.label,
    keyCount: 0,
    sizeBytes: 0,
  }));
  let totalKeys = 0;
  let totalBytes = 0;

  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith("socialflow_")) continue;
      const val = localStorage.getItem(k) || "";
      const bytes = new Blob([val]).size;
      totalKeys += 1;
      totalBytes += bytes;
      const idx = MODULE_GROUPS.findIndex((g) => g.match(k));
      const target = buckets[idx >= 0 ? idx : buckets.length - 1];
      target.keyCount += 1;
      target.sizeBytes += bytes;
    }
  } catch {
    // ignore storage errors
  }

  return { modules: buckets, totalKeys, totalBytes };
}

export function buildFullInternalVaultBackup(): FullVaultSnapshot {
  const data: Record<string, string> = {};
  let totalBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith("socialflow_")) continue;
      const val = localStorage.getItem(k);
      if (val !== null) {
        data[k] = val;
        totalBytes += new Blob([val]).size;
      }
    }
  } catch {
    // ignore
  }
  return {
    app: "SocialFlow",
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    totalKeys: Object.keys(data).length,
    totalBytes,
    data,
  };
}

export function parseAndValidateVaultBackup(rawText: string): {
  valid: boolean;
  error?: string;
  snapshot?: FullVaultSnapshot;
} {
  try {
    const parsed = JSON.parse(rawText) as Partial<FullVaultSnapshot>;
    if (!parsed || parsed.app !== "SocialFlow" || !parsed.data || typeof parsed.data !== "object") {
      return { valid: false, error: "File JSON không đúng định dạng sao lưu SocialFlow." };
    }
    const entries = Object.entries(parsed.data).filter(
      ([k, v]) => k.startsWith("socialflow_") && typeof v === "string",
    );
    if (entries.length === 0) {
      return { valid: false, error: "File sao lưu không chứa dữ liệu hợp lệ." };
    }
    const cleanData: Record<string, string> = {};
    let bytes = 0;
    for (const [k, v] of entries) {
      cleanData[k] = v;
      bytes += new Blob([v]).size;
    }
    return {
      valid: true,
      snapshot: {
        app: "SocialFlow",
        formatVersion: 1,
        exportedAt: parsed.exportedAt || new Date().toISOString(),
        totalKeys: entries.length,
        totalBytes: bytes,
        data: cleanData,
      },
    };
  } catch {
    return { valid: false, error: "Không thể đọc file JSON. Vui lòng kiểm tra lại file sao lưu." };
  }
}

export function applyVaultBackup(
  snapshot: FullVaultSnapshot,
  mode: "merge" | "overwrite",
): { restoredCount: number; skippedCount: number } {
  let restoredCount = 0;
  let skippedCount = 0;
  for (const [k, v] of Object.entries(snapshot.data)) {
    if (!k.startsWith("socialflow_")) continue;
    if (mode === "merge" && localStorage.getItem(k) !== null) {
      skippedCount += 1;
      continue;
    }
    try {
      localStorage.setItem(k, v);
      restoredCount += 1;
    } catch {
      skippedCount += 1;
    }
  }
  return { restoredCount, skippedCount };
}
