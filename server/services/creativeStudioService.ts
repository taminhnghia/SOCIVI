/**
 * SOCIVI V2.2.0-rc.1 — MP15 Creative Studio Service
 * Pure local/deterministic studio tools: 5 aspect presets, brand kit presets,
 * 3-scene storyboard builder, SRT subtitle exporter, and AI prompt builders.
 * Zero paid rendering APIs auto-invoked; external video/image renderers are optional adapters.
 */

export interface AspectRatioPreset {
  id: string;
  ratio: "4:5" | "1:1" | "9:16" | "16:9" | "2:3";
  label: string;
  width: number;
  height: number;
  channels: string[];
  recommendedFor: string;
}

export const CREATIVE_ASPECT_PRESETS: readonly AspectRatioPreset[] = [
  { id: "portrait_4_5", ratio: "4:5", label: "Portrait 4:5 (Feed)", width: 1080, height: 1350, channels: ["facebook_pages", "instagram_professional"], recommendedFor: "Cover Image 01, Carousel Hero" },
  { id: "square_1_1", ratio: "1:1", label: "Square 1:1 (Gallery)", width: 1080, height: 1080, channels: ["facebook_pages", "instagram_professional", "zalo_oa", "linkedin_org"], recommendedFor: "Detail Slides 02 & 03" },
  { id: "vertical_9_16", ratio: "9:16", label: "Vertical 9:16 (Reels/TikTok)", width: 1080, height: 1920, channels: ["tiktok", "instagram_professional", "youtube"], recommendedFor: "Short Video 30s, Stories" },
  { id: "landscape_16_9", ratio: "16:9", label: "Landscape 16:9 (YouTube/Web)", width: 1920, height: 1080, channels: ["youtube", "linkedin_org", "wordpress"], recommendedFor: "YouTube Thumbnail, Blog Cover" },
  { id: "pin_2_3", ratio: "2:3", label: "Pin 2:3 (Pinterest)", width: 1000, height: 1500, channels: ["pinterest"], recommendedFor: "Infographic, Vertical Pin" },
] as const;

export interface BrandKitPreset {
  id: string;
  name: string;
  primaryColor: string;
  accentColor: string;
  secondaryColor: string;
  bgColor: string;
  watermarkText: string;
  fontFamily: string;
}

export const CREATIVE_BRAND_KITS: readonly BrandKitPreset[] = [
  {
    id: "socivi_default",
    name: "SOCIVI Editorial Flat",
    primaryColor: "#101C35",
    accentColor: "#2DD4BF",
    secondaryColor: "#6366F1",
    bgColor: "#F8FAFC",
    watermarkText: "SOCIVI",
    fontFamily: "Inter, sans-serif",
  },
  {
    id: "roar_coffee",
    name: "ROAR Coffee Pilot",
    primaryColor: "#1C1917",
    accentColor: "#D97706",
    secondaryColor: "#F59E0B",
    bgColor: "#FEF3C7",
    watermarkText: "ROAR Coffee",
    fontFamily: "Inter, sans-serif",
  },
  {
    id: "nexo_erp",
    name: "NEXO ERP Pilot",
    primaryColor: "#0F172A",
    accentColor: "#0EA5E9",
    secondaryColor: "#6366F1",
    bgColor: "#F1F5F9",
    watermarkText: "NEXO ERP",
    fontFamily: "Inter, sans-serif",
  },
] as const;

export interface StoryboardScene {
  sceneNumber: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  role: "hook" | "value" | "cta" | "b_roll";
  visualDirection: string;
  voiceover: string;
  onScreenText: string;
  cameraNote: string;
}

export interface VideoStoryboardPackage {
  storyboardId: string;
  title: string;
  aspectRatio: "9:16" | "16:9" | "1:1";
  totalDurationSec: number;
  language: "vi" | "en";
  scenes: StoryboardScene[];
  srt: string;
  externalRendererStatus: "OPTIONAL_CONFIGURATION_REQUIRED";
}

function formatSrtTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds * 1000));
  const hours = Math.floor(safe / 3_600_000);
  const minutes = Math.floor((safe % 3_600_000) / 60_000);
  const seconds = Math.floor((safe % 60_000) / 1000);
  const ms = safe % 1000;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

export function exportStoryboardToSrt(scenes: Array<Pick<StoryboardScene, "startSec" | "endSec" | "voiceover" | "onScreenText">>): string {
  return scenes
    .map((scene, idx) => {
      const start = formatSrtTimestamp(scene.startSec);
      const end = formatSrtTimestamp(scene.endSec);
      const text = (scene.voiceover || scene.onScreenText || "").trim();
      return `${idx + 1}\n${start} --> ${end}\n${text}`;
    })
    .join("\n\n")
    .concat(scenes.length > 0 ? "\n" : "");
}

export function buildVideoStoryboard(input: {
  title: string;
  brandName: string;
  keyMessage: string;
  ctaText: string;
  language?: "vi" | "en";
  aspectRatio?: "9:16" | "16:9" | "1:1";
  sceneCount?: number;
  sceneDurationSec?: number;
}): VideoStoryboardPackage {
  const lang = input.language ?? "vi";
  const count = Math.max(2, Math.min(6, Math.round(input.sceneCount ?? 3)));
  const dur = Math.max(4, Math.min(20, Math.round(input.sceneDurationSec ?? 10)));
  const scenes: StoryboardScene[] = Array.from({ length: count }, (_, idx) => {
    const startSec = idx * dur;
    const endSec = startSec + dur;
    const isFirst = idx === 0;
    const isLast = idx === count - 1;
    const role: StoryboardScene["role"] = isFirst ? "hook" : isLast ? "cta" : "value";
    return {
      sceneNumber: idx + 1,
      startSec,
      endSec,
      durationSec: dur,
      role,
      visualDirection: isFirst
        ? `Tight editorial opener introducing ${input.title} with ${input.brandName} palette.`
        : isLast
          ? `Clean end card displaying ${input.brandName} logo mark and CTA button.`
          : `Step-by-step detail shot #${idx} illustrating ${input.keyMessage}.`,
      voiceover: isFirst
        ? lang === "vi"
          ? `${input.title} — điều gì khiến ${input.brandName} khác biệt?`
          : `${input.title} — what sets ${input.brandName} apart?`
        : isLast
          ? lang === "vi"
            ? `${input.ctaText}`
            : `${input.ctaText}`
          : lang === "vi"
            ? `Điểm nổi bật #${idx}: ${input.keyMessage}`
            : `Key highlight #${idx}: ${input.keyMessage}`,
      onScreenText: isFirst ? input.title : isLast ? input.ctaText : `${input.brandName} • ${idx}/${count}`,
      cameraNote: isFirst ? "Quick push-in" : isLast ? "Locked frame" : "Smooth lateral pan",
    };
  });

  return {
    storyboardId: `sb_${Date.now().toString(36)}`,
    title: input.title,
    aspectRatio: input.aspectRatio ?? "9:16",
    totalDurationSec: count * dur,
    language: lang,
    scenes,
    srt: exportStoryboardToSrt(scenes),
    externalRendererStatus: "OPTIONAL_CONFIGURATION_REQUIRED",
  };
}

export function buildCreativePrompts(input: {
  brandName: string;
  productOrTopic: string;
  pillar: string;
  aspectRatio?: string;
  palette?: string[];
}): { imagePrompt: string; videoPrompt: string; altText: string } {
  const ratio = input.aspectRatio ?? "4:5";
  const paletteStr = input.palette?.length ? `Color palette: ${input.palette.join(", ")}.` : "Flat editorial palette, clean lighting.";
  return {
    imagePrompt: `Editorial flat-design product photograph for ${input.brandName} featuring ${input.productOrTopic} (${input.pillar}). Crisp composition, zero clutter, natural shadow, no embedded watermark text. ${paletteStr} Aspect ratio ${ratio}.`,
    videoPrompt: `30s vertical video (3x10s scenes: Hook / Product Proof / CTA) for ${input.brandName} — ${input.productOrTopic}. Steady editorial framing, crisp lighting, clean subtitle safe zones. Aspect ratio 9:16.`,
    altText: `${input.brandName} visual for ${input.productOrTopic} (${input.pillar}, ${ratio})`,
  };
}
