/**
 * SOCIVI V2.0 — ROAR Coffee Pilot Workspace Seeder.
 * Strictly isolated inside workspaceId: "roar-coffee-pilot" in DEMO mode.
 * Supports all 9 ROAR content series, content codes (CJ, CWA, RWM, RCF, RB, RP, RL, J),
 * 3-image content packages, bilingual captions, 2 posts/day + video scheduling.
 * Never publishes to real social accounts.
 */
import {
  defaultPlatformStore,
  WorkspacePlatformStore,
  type ContentMasterItem,
  type MediaAssetRecord,
} from "../persistence/workspacePlatformStore";
import { instantiateTemplate } from "../workflows/workflowTemplates";
import { createDefaultEcosystemRecords } from "../integrations/ecosystem/ecosystemAdapters";

export const ROAR_PILOT_WORKSPACE_ID = "roar-coffee-pilot";

export const ROAR_CONTENT_SERIES = [
  { prefix: "RVN", name: "ROAR Coffee Vietnam" },
  { prefix: "CJ", name: "ROAR Coffee Journey" },
  { prefix: "CWA", name: "ROAR Coffee World Atlas" },
  { prefix: "CCV", name: "Chuyện Cà Phê Việt" },
  { prefix: "RL", name: "ROAR Coffee Lab" },
  { prefix: "RWM", name: "ROAR World Menu" },
  { prefix: "RCF", name: "ROAR Coffee Fun" },
  { prefix: "NX", name: "NEXO Social" },
  { prefix: "J", name: "ROAR Journal" },
] as const;

export const ROAR_CONTENT_CODES = ["CJ", "CWA", "RWM", "RCF", "RB", "RP", "RL", "J", "NX"] as const;

export const ROAR_THREE_IMAGE_SPEC = {
  image01: "4:5",
  image02: "1:1",
  image03: "1:1",
} as const;

export const ROAR_NUTRITION_SERIES_CODE = "NP" as const;

export const ROAR_REQUIRED_HASHTAGS = ["#ROARCoffee", "#CaPheRangMoc"] as const;

export function validateCoffeeJourneySpec(input: {
  contentCode: string;
  captionVi: string;
  mediaRatios: string[];
  websiteUrl?: string;
  hasNextPostTeaser?: boolean;
}): { valid: boolean; issues: string[] } {
  const issues: string[] = [];
  if (input.mediaRatios.length !== 3) {
    issues.push(`Expected 3 images (4:5, 1:1, 1:1), got ${input.mediaRatios.length}.`);
  } else {
    if (input.mediaRatios[0] !== "4:5") issues.push(`Image 01 must be 4:5 (got ${input.mediaRatios[0]}).`);
    if (input.mediaRatios[1] !== "1:1") issues.push(`Image 02 must be 1:1 (got ${input.mediaRatios[1]}).`);
    if (input.mediaRatios[2] !== "1:1") issues.push(`Image 03 must be 1:1 (got ${input.mediaRatios[2]}).`);
  }
  const caption = input.captionVi || "";
  if (/\*\*/.test(caption)) {
    issues.push("Raw markdown bold (**) is not allowed in Facebook/social caption.");
  }
  for (const tag of ROAR_REQUIRED_HASHTAGS) {
    if (!caption.toLowerCase().includes(tag.toLowerCase())) {
      issues.push(`Missing required hashtag: ${tag}.`);
    }
  }
  if (!input.websiteUrl && !/https?:\/\//i.test(caption)) {
    issues.push("Missing website link in caption or websiteUrl field.");
  }
  if (input.hasNextPostTeaser === false) {
    issues.push("Missing next-post teaser.");
  }
  return { valid: issues.length === 0, issues };
}

export function seedRoarCoffeePilot(store: WorkspacePlatformStore = defaultPlatformStore) {
  const bucket = store.ensureWorkspace(ROAR_PILOT_WORKSPACE_ID);
  const now = new Date().toISOString();

  bucket.settings.executionMode = "DEMO";
  bucket.settings.timezone = "Asia/Ho_Chi_Minh";

  if (bucket.brands.length === 0) {
    bucket.brands.push({
      brandId: "roar-coffee",
      workspaceId: ROAR_PILOT_WORKSPACE_ID,
      name: "ROAR Coffee",
      tagline: "Khơi bản lĩnh. Đậm chất riêng. / Igniting Courage. Defining Character.",
      toneOfVoice: "Am hiểu chuyên sâu, gần gũi, truyền cảm hứng, trung thực về nguồn gốc.",
      cipColors: ["#1C1917", "#D97706", "#F59E0B", "#FEF3C7"],
      forbiddenWords: ["chữa bệnh", "cam kết 100% không bao giờ", "rẻ nhất Việt Nam"],
      contentPillars: ["Origin", "World Atlas", "Brewing Lab", "World Menu", "Nutrition", "Culture"],
      defaultHashtags: ["#ROARCoffee", "#CaPheRangMoc", "#SpecialtyCoffeeVN"],
      productKnowledge: "Chuyên cà phê đặc sản Việt Nam rang mộc mỗi tuần (Arabica Cầu Đất, Robusta Buôn Ma Thuột).",
      defaultPromptPrefix: "Viết theo giọng văn chuyên gia cà phê bản lĩnh, súc tích, không phóng đại.",
      updatedAt: now,
    });
  }

  if (bucket.mediaAssets.length === 0) {
    const imageCodes = ["CJ001", "CWA001", "RWM001", "RB001", "RP001", "RL001", "J001", "NX001"];
    const assets: MediaAssetRecord[] = [];
    let counter = 1;
    for (const code of imageCodes) {
      // 3-image content package per content code: Image 01 (4:5), Image 02 (1:1), Image 03 (1:1)
      for (const idx of [1, 2, 3]) {
        const fn = `${code}_${idx}.jpg`;
        const aspectRatio = idx === 1 ? "4:5" : "1:1";
        assets.push({
          assetId: `roar_media_${counter++}`,
          workspaceId: ROAR_PILOT_WORKSPACE_ID,
          brandId: "roar-coffee",
          folder: code.startsWith("NX") ? "NEXO-Social" : "ROAR-Pilot",
          filename: fn,
          mediaType: "image",
          mimeType: "image/jpeg",
          sizeBytes: 1_150_000,
          aspectRatio,
          tags: ["roar-pilot", code, `slide-${idx}`, `ratio-${aspectRatio}`],
          url: `https://assets.example.invalid/roar/${fn}`,
          watermarkPreset: "ROAR_CORNER_LIGHT",
          version: 1,
          usedByContentIds: [],
          storageBackend: "local_meta",
          createdAt: now,
        });
      }
    }
    // Short 30s (3x10s scene) video sample
    assets.push({
      assetId: `roar_media_${counter++}`,
      workspaceId: ROAR_PILOT_WORKSPACE_ID,
      brandId: "roar-coffee",
      folder: "ROAR-Pilot-Video",
      filename: "RCF001.mp4",
      mediaType: "video",
      mimeType: "video/mp4",
      sizeBytes: 8_400_000,
      aspectRatio: "9:16",
      tags: ["roar-pilot", "RCF001", "30s-video"],
      url: "https://assets.example.invalid/roar/RCF001.mp4",
      watermarkPreset: "ROAR_CORNER_LIGHT",
      version: 1,
      usedByContentIds: [],
      storageBackend: "local_meta",
      createdAt: now,
    });
    bucket.mediaAssets.push(...assets);
  }

  if (bucket.contentItems.length === 0) {
    const seedItems: Array<Partial<ContentMasterItem> & { contentCode: string; series: string; pillar: string; title: string; captionVi: string; captionEn: string; media: string[]; channels: string[]; dayOffset: number; slotHour: string }> = [
      { contentCode: "CJ001", series: "ROAR Coffee Journey", pillar: "Origin", title: "Hành trình hạt Arabica Cầu Đất", captionVi: "Từ độ cao 1.500m đến tách cà phê buổi sáng đầy hương hoa.", captionEn: "From 1,500m highlands to your crisp morning pour-over.", media: ["CJ001_1.jpg", "CJ001_2.jpg", "CJ001_3.jpg"], channels: ["facebook_pages", "instagram_professional"], dayOffset: 1, slotHour: "08:30" },
      { contentCode: "CWA001", series: "ROAR Coffee World Atlas", pillar: "World Atlas", title: "Bản đồ hương vị Ethiopia Yirgacheffe", captionVi: "Nốt cam chanh thanh thoát và hậu vị trà hoa nhài.", captionEn: "Bright citrus notes with a floral jasmine finish.", media: ["CWA001_1.jpg", "CWA001_2.jpg", "CWA001_3.jpg"], channels: ["facebook_pages", "instagram_professional"], dayOffset: 1, slotHour: "19:30" },
      { contentCode: "RWM001", series: "ROAR World Menu", pillar: "World Menu", title: "Công thức Spanish Latte chuẩn quán", captionVi: "Cân bằng espresso đậm vị cùng sữa đặc béo dịu tại nhà.", captionEn: "Balance bold espresso with silky sweetened milk at home.", media: ["RWM001_1.jpg", "RWM001_2.jpg", "RWM001_3.jpg"], channels: ["instagram_professional", "facebook_pages"], dayOffset: 2, slotHour: "08:30" },
      { contentCode: "RCF001", series: "ROAR Coffee Fun", pillar: "Brewing Lab", title: "Video 30s (3x10s): Cold Brew không đắng", captionVi: "Cảnh 1 hook, cảnh 2 tỷ lệ 1:10, cảnh 3 rót ly mát lạnh.", captionEn: "Scene 1 hook, Scene 2 1:10 ratio, Scene 3 pour over ice.", media: ["RCF001.mp4"], channels: ["tiktok", "youtube"], dayOffset: 2, slotHour: "19:30" },
      { contentCode: "RB001", series: "Chuyện Cà Phê Việt", pillar: "Culture", title: "Văn hóa Phin nhôm buổi sáng Sài Gòn", captionVi: "Chậm lại 4 phút để cảm nhận trọn vẹn từng giọt đậm đà.", captionEn: "Slow down for 4 minutes and savor every bold drip.", media: ["RB001_1.jpg", "RB001_2.jpg", "RB001_3.jpg"], channels: ["facebook_pages", "zalo_oa"], dayOffset: 3, slotHour: "08:30" },
      { contentCode: "RP001", series: "ROAR Nutrition 360", pillar: "Nutrition", title: "Thời điểm uống cà phê hợp lý trong ngày", captionVi: "Tham khảo cách thưởng thức cà phê để giữ tinh thần tỉnh táo.", captionEn: "Practical timing tips for enjoying coffee comfortably.", media: ["RP001_1.jpg", "RP001_2.jpg", "RP001_3.jpg"], channels: ["facebook_pages", "zalo_oa"], dayOffset: 3, slotHour: "19:30" },
      { contentCode: "RL001", series: "ROAR Coffee Lab", pillar: "Brewing Lab", title: "So sánh cỡ xay Espresso & Phin truyền thống", captionVi: "Điều chỉnh độ mịn đúng giúp chiết xuất tròn vị và ổn định.", captionEn: "Dial in grind size for balanced extraction in Espresso vs Phin.", media: ["RL001_1.jpg", "RL001_2.jpg", "RL001_3.jpg"], channels: ["facebook_pages", "youtube"], dayOffset: 4, slotHour: "08:30" },
      { contentCode: "J001", series: "ROAR Journal", pillar: "Culture", title: "Vì sao rang mộc giữ được hậu vị tự nhiên?", captionVi: "Không tẩm bơ phụ gia, để từng vùng trồng tự lên tiếng.", captionEn: "Pure roasting lets each origin speak for itself.", media: ["J001_1.jpg", "J001_2.jpg", "J001_3.jpg"], channels: ["linkedin_org", "facebook_pages"], dayOffset: 4, slotHour: "19:30" },
      { contentCode: "NX001", series: "NEXO Social", pillar: "Ecosystem", title: "NEXO Social x ROAR Coffee — Quy trình số hóa quán", captionVi: "Kết nối dữ liệu tồn kho, đơn hàng và lịch nội dung trên một luồng thống nhất.", captionEn: "Unify inventory, orders, and social publishing inside one workflow.", media: ["NX001_1.jpg", "NX001_2.jpg", "NX001_3.jpg"], channels: ["linkedin_org", "facebook_pages"], dayOffset: 5, slotHour: "08:30" },
    ];

    const mediaMap = new Map(bucket.mediaAssets.map((a) => [a.filename, a]));
    for (const s of seedItems) {
      const matchedAssets = s.media.map((fn) => mediaMap.get(fn)).filter((m): m is MediaAssetRecord => Boolean(m));
      const id = `roar_${s.contentCode}`;
      const datePart = new Date(Date.now() + s.dayOffset * 86_400_000).toISOString().slice(0, 10);
      const sched = `${datePart}T${s.slotHour}:00+07:00`;
      bucket.contentItems.push({
        id,
        contentCode: s.contentCode,
        workspaceId: ROAR_PILOT_WORKSPACE_ID,
        brandId: "roar-coffee",
        campaign: "ROAR Pilot V2.0",
        series: s.series,
        pillar: s.pillar,
        title: s.title,
        captionVi: s.captionVi,
        captionEn: s.captionEn,
        otherLanguages: {},
        imagePrompt: `Specialty coffee photography for ${s.title}, flat warm lighting, 4:5`,
        videoPrompt: `30s vertical video (3x10s scenes) for ${s.title}, 9:16`,
        mediaFilenames: s.media,
        matchedMediaIds: matchedAssets.map((m) => m.assetId),
        targetChannels: s.channels,
        scheduledAt: sched,
        timezone: "Asia/Ho_Chi_Minh",
        approvalStatus: s.dayOffset <= 2 ? "approved" : "pending_approval",
        publishStatus: "scheduled",
        externalPostIds: {},
        metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
        tags: ["roar-pilot", s.series],
        version: 1,
        versionHistory: [{ version: 1, at: now, actor: "pilot_seed", note: "Seeded ROAR Pilot V2.0 (3-image pack)", snapshotTitle: s.title }],
        createdAt: now,
        updatedAt: now,
      });
      for (const m of matchedAssets) {
        if (!m.usedByContentIds.includes(id)) m.usedByContentIds.push(id);
      }
    }
  }

  if (bucket.workflows.length === 0) {
    const wf1 = instantiateTemplate("tpl-socivi-zip-package", ROAR_PILOT_WORKSPACE_ID, "roar-coffee");
    const wf2 = instantiateTemplate("tpl-30s-video-storyboard", ROAR_PILOT_WORKSPACE_ID, "roar-coffee");
    if (wf1) bucket.workflows.push(wf1);
    if (wf2) bucket.workflows.push(wf2);
  }

  if (bucket.ecosystemIntegrations.length === 0) {
    bucket.ecosystemIntegrations.push(...createDefaultEcosystemRecords(ROAR_PILOT_WORKSPACE_ID));
  }

  store.appendAudit(ROAR_PILOT_WORKSPACE_ID, "system", "pilot.seeded", "ROAR Coffee & NEXO Pilot V2.1 initialized (9 series, 9 codes, 4:5/1:1/1:1 packs, DEMO mode).");
  store.persist();
  return bucket;
}
