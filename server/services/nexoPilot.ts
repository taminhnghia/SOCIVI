/**
 * SOCIVI V2.2.0-rc.1 — MP19 NEXO ERP Pilot Workspace Seeder
 * Strictly isolated inside workspaceId: "nexo-pilot" in DEMO mode.
 * Completely separate from roar-coffee-pilot. Schedules 2 approved posts/day.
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

export const NEXO_PILOT_WORKSPACE_ID = "nexo-pilot";

export const NEXO_CONTENT_SERIES = [
  { prefix: "NX", name: "NEXO ERP Core" },
  { prefix: "NXO", name: "NEXO One Operations" },
  { prefix: "NXF", name: "NEXO Finance & Inventory" },
  { prefix: "NXC", name: "NEXO Customer Stories" },
] as const;

export function seedNexoPilot(store: WorkspacePlatformStore = defaultPlatformStore) {
  const bucket = store.ensureWorkspace(NEXO_PILOT_WORKSPACE_ID);
  const now = new Date().toISOString();

  bucket.settings.executionMode = "DEMO";
  bucket.settings.timezone = "Asia/Ho_Chi_Minh";

  if (bucket.brands.length === 0) {
    bucket.brands.push({
      brandId: "nexo-erp",
      workspaceId: NEXO_PILOT_WORKSPACE_ID,
      name: "NEXO ERP",
      tagline: "Operate Smarter. Scale Without Chaos.",
      toneOfVoice: "Chuyên nghiệp, dữ liệu rõ ràng, tập trung hiệu quả vận hành cho doanh nghiệp SME.",
      cipColors: ["#0F172A", "#0EA5E9", "#6366F1", "#F1F5F9"],
      forbiddenWords: ["cam kết tăng doanh thu 10x", "không bao giờ lỗi"],
      contentPillars: ["Automation", "Finance", "Inventory", "CRM", "Case Studies"],
      defaultHashtags: ["#NEXOERP", "#QuanTriDoanhNghiep", "#SOCIVI"],
      productKnowledge: "Hệ thống quản trị doanh nghiệp hợp nhất ERP, CRM, tồn kho và báo cáo thời gian thực.",
      defaultPromptPrefix: "Viết theo phong cách chuyên gia chuyển đổi số súc tích, minh bạch, không phóng đại.",
      updatedAt: now,
    });
  }

  if (bucket.mediaAssets.length === 0) {
    const codes = ["NX001", "NX002", "NXO001", "NXF001"];
    let counter = 1;
    for (const code of codes) {
      for (const idx of [1, 2, 3]) {
        const aspectRatio = idx === 1 ? "4:5" : "1:1";
        const filename = `${code}_${idx}.jpg`;
        bucket.mediaAssets.push({
          assetId: `nexo_media_${counter++}`,
          workspaceId: NEXO_PILOT_WORKSPACE_ID,
          brandId: "nexo-erp",
          folder: "NEXO-Pilot",
          filename,
          mediaType: "image",
          mimeType: "image/jpeg",
          sizeBytes: 980_000,
          aspectRatio,
          tags: ["nexo-pilot", code, `slide-${idx}`, `ratio-${aspectRatio}`],
          url: `https://assets.example.invalid/nexo/${filename}`,
          watermarkPreset: "NEXO_CORNER_DARK",
          version: 1,
          usedByContentIds: [],
          storageBackend: "local_meta",
          createdAt: now,
        });
      }
    }
  }

  if (bucket.contentItems.length === 0) {
    const seedItems: Array<Partial<ContentMasterItem> & { contentCode: string; series: string; pillar: string; title: string; captionVi: string; captionEn: string; media: string[]; channels: string[]; dayOffset: number; slotHour: string }> = [
      { contentCode: "NX001", series: "NEXO ERP Core", pillar: "Automation", title: "Đồng bộ đơn hàng & kho theo thời gian thực", captionVi: "Giảm sai sót nhập liệu thủ công khi kết nối bán hàng, kho vận và kế toán trên NEXO ERP. #NEXOERP #QuanTriDoanhNghiep", captionEn: "Eliminate manual re-entry by connecting sales, inventory, and accounting in NEXO ERP. #NEXOERP", media: ["NX001_1.jpg", "NX001_2.jpg", "NX001_3.jpg"], channels: ["linkedin_org", "facebook_pages"], dayOffset: 1, slotHour: "09:00" },
      { contentCode: "NX002", series: "NEXO ERP Core", pillar: "Finance", title: "Báo cáo dòng tiền gọn nhẹ mỗi sáng", captionVi: "Nắm rõ công nợ, tồn kho và biên lợi nhuận chỉ trong một bảng điều khiển hợp nhất. #NEXOERP #SOCIVI", captionEn: "Track receivables, stock levels, and margin inside one unified dashboard. #NEXOERP", media: ["NX002_1.jpg", "NX002_2.jpg", "NX002_3.jpg"], channels: ["linkedin_org", "facebook_pages"], dayOffset: 1, slotHour: "16:00" },
      { contentCode: "NXO001", series: "NEXO One Operations", pillar: "CRM", title: "Quy trình phê duyệt nội bộ không đứt gãy", captionVi: "Kết nối đề xuất, phê duyệt và lưu vết audit log rõ ràng giữa các phòng ban. #NEXOERP #QuanTriDoanhNghiep", captionEn: "Keep internal approvals fast and auditable across every team. #NEXOERP", media: ["NXO001_1.jpg", "NXO001_2.jpg", "NXO001_3.jpg"], channels: ["facebook_pages", "zalo_oa"], dayOffset: 2, slotHour: "09:00" },
      { contentCode: "NXF001", series: "NEXO Finance & Inventory", pillar: "Inventory", title: "Cảnh báo tồn kho tối thiểu tự động", captionVi: "Chủ động kế hoạch nhập hàng và tránh đứt gãy chuỗi cung ứng mùa cao điểm. #NEXOERP #SOCIVI", captionEn: "Stay ahead of peak demand with automated low-stock alerts. #NEXOERP", media: ["NXF001_1.jpg", "NXF001_2.jpg", "NXF001_3.jpg"], channels: ["linkedin_org", "facebook_pages"], dayOffset: 2, slotHour: "16:00" },
    ];

    const mediaMap = new Map(bucket.mediaAssets.map((a) => [a.filename, a]));
    for (const s of seedItems) {
      const matchedAssets = s.media.map((fn) => mediaMap.get(fn)).filter((m): m is MediaAssetRecord => Boolean(m));
      const id = `nexo_${s.contentCode}`;
      const datePart = new Date(Date.now() + s.dayOffset * 86_400_000).toISOString().slice(0, 10);
      bucket.contentItems.push({
        id,
        contentCode: s.contentCode,
        workspaceId: NEXO_PILOT_WORKSPACE_ID,
        brandId: "nexo-erp",
        campaign: "NEXO Pilot V2.2",
        series: s.series,
        pillar: s.pillar,
        title: s.title,
        captionVi: s.captionVi,
        captionEn: s.captionEn,
        otherLanguages: {},
        imagePrompt: `Clean flat B2B SaaS editorial graphic for ${s.title}, Navy #0F172A & Teal #0EA5E9, 4:5`,
        videoPrompt: `30s B2B explainer storyboard (3x10s scenes) for ${s.title}, 9:16`,
        mediaFilenames: s.media,
        matchedMediaIds: matchedAssets.map((m) => m.assetId),
        targetChannels: s.channels,
        scheduledAt: `${datePart}T${s.slotHour}:00+07:00`,
        timezone: "Asia/Ho_Chi_Minh",
        approvalStatus: "approved",
        publishStatus: "scheduled",
        externalPostIds: {},
        metrics: { reach: null, impressions: null, engagement: null, clicks: null, conversions: null },
        tags: ["nexo-pilot", s.series],
        version: 1,
        versionHistory: [{ version: 1, at: now, actor: "nexo_pilot_seed", note: "Seeded NEXO Pilot V2.2 (2 approved posts/day, DEMO mode)", snapshotTitle: s.title }],
        createdAt: now,
        updatedAt: now,
      });
      for (const m of matchedAssets) {
        if (!m.usedByContentIds.includes(id)) m.usedByContentIds.push(id);
      }
    }
  }

  if (bucket.workflows.length === 0) {
    const wf1 = instantiateTemplate("tpl-weekly-business-reporting", NEXO_PILOT_WORKSPACE_ID, "nexo-erp");
    const wf2 = instantiateTemplate("tpl-crm-sync", NEXO_PILOT_WORKSPACE_ID, "nexo-erp");
    if (wf1) bucket.workflows.push(wf1);
    if (wf2) bucket.workflows.push(wf2);
  }

  if (bucket.ecosystemIntegrations.length === 0) {
    bucket.ecosystemIntegrations.push(...createDefaultEcosystemRecords(NEXO_PILOT_WORKSPACE_ID));
  }

  store.appendAudit(NEXO_PILOT_WORKSPACE_ID, "system", "pilot.seeded", "NEXO ERP Pilot V2.2 initialized (isolated workspace, 2 approved posts/day, DEMO mode).");
  store.persist();
  return bucket;
}
