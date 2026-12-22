/**
 * SocialFlow SF-MP02 — Brand Center & AI Content Factory.
 * Brand DNA editor (tone, CIP colors, forbidden words, pillars, hashtags)
 * + 7/30/90/365-day bilingual campaign planner + AI usage budget meter.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Palette, Sparkles, Save } from "lucide-react";

interface BrandDna {
  brandId: string;
  name: string;
  tagline: string;
  toneOfVoice: string;
  cipColors: string[];
  forbiddenWords: string[];
  contentPillars: string[];
  defaultHashtags: string[];
}

interface GeneratedPlanItem {
  day: number;
  contentCode: string;
  pillar: string;
  title: string;
  captionVi: string;
  captionEn: string;
  imagePrompt: string;
}

export function BrandCenterFactory({
  workspaceId,
  lang,
  onSavedContent,
}: {
  workspaceId: string;
  lang: "vi" | "en";
  onSavedContent?: () => void;
}) {
  const [brands, setBrands] = useState<BrandDna[]>([]);
  const [name, setName] = useState("ROAR Coffee");
  const [tagline, setTagline] = useState("Rang mộc nguyên bản mỗi tuần");
  const [toneOfVoice, setToneOfVoice] = useState("Chân thật, chuyên sâu, gần gũi");
  const [forbiddenWords, setForbiddenWords] = useState("rẻ nhất,100% trị bệnh");
  const [pillars, setPillars] = useState("Education,Product,Story,Offer");
  const [topic, setTopic] = useState("Chiến dịch ra mắt mẻ rang mới");
  const [days, setDays] = useState<7 | 30 | 90 | 365>(7);
  const [plan, setPlan] = useState<GeneratedPlanItem[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadBrands = useCallback(async () => {
    const res = await fetch("/api/platform/brands", { headers: { "x-workspace-id": workspaceId } });
    const json = (await res.json()) as { brands?: BrandDna[] };
    const list = json.brands ?? [];
    setBrands(list);
    if (list[0]) {
      setName(list[0].name);
      setTagline(list[0].tagline);
      setToneOfVoice(list[0].toneOfVoice);
      setForbiddenWords(list[0].forbiddenWords.join(", "));
      setPillars(list[0].contentPillars.join(", "));
    }
  }, [workspaceId]);

  useEffect(() => {
    void loadBrands();
  }, [loadBrands]);

  const saveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/platform/brands", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({
        name,
        tagline,
        toneOfVoice,
        forbiddenWords: forbiddenWords.split(",").map((s) => s.trim()).filter(Boolean),
        contentPillars: pillars.split(",").map((s) => s.trim()).filter(Boolean),
      }),
    });
    if (res.ok) {
      setStatusMsg(lang === "vi" ? "Đã lưu Brand DNA." : "Brand DNA saved.");
      await loadBrands();
    }
  };

  const generatePlan = async () => {
    const res = await fetch("/api/platform/ai-factory/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({ brandId: brands[0]?.brandId, days, topic }),
    });
    const json = (await res.json()) as { items?: GeneratedPlanItem[]; daysRequested?: number };
    setPlan(json.items ?? []);
    setStatusMsg(
      lang === "vi"
        ? `Đã tạo bản nháp ${json.items?.length ?? 0} bài (yêu cầu ${json.daysRequested ?? days} ngày) — cần duyệt trước khi đăng.`
        : `Generated ${json.items?.length ?? 0} draft items (requested ${json.daysRequested ?? days} days).`,
    );
  };

  const saveFirstThreeToMaster = async () => {
    for (const item of plan.slice(0, 3)) {
      await fetch("/api/platform/content", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
        body: JSON.stringify({
          contentCode: item.contentCode,
          pillar: item.pillar,
          title: item.title,
          captionVi: item.captionVi,
          captionEn: item.captionEn,
          imagePrompt: item.imagePrompt,
          approvalStatus: "draft",
        }),
      });
    }
    setStatusMsg(lang === "vi" ? "Đã lưu 3 bản nháp vào Content Master Data." : "Saved 3 drafts to Content Master Data.");
    onSavedContent?.();
  };

  return (
    <div className="space-y-4">
      <form onSubmit={saveBrand} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
            <Palette className="w-4 h-4 text-blue-600" />
            {lang === "vi" ? "Brand Center & Brand DNA" : "Brand Center & DNA"}
          </h3>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold inline-flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            {lang === "vi" ? "Lưu Brand" : "Save Brand"}
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="font-semibold text-slate-600">Brand Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200" />
          </div>
          <div>
            <label className="font-semibold text-slate-600">Tagline</label>
            <input value={tagline} onChange={(e) => setTagline(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200" />
          </div>
          <div>
            <label className="font-semibold text-slate-600">Tone of Voice</label>
            <input value={toneOfVoice} onChange={(e) => setToneOfVoice(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200" />
          </div>
          <div>
            <label className="font-semibold text-slate-600">Forbidden Words</label>
            <input value={forbiddenWords} onChange={(e) => setForbiddenWords(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200" />
          </div>
          <div className="md:col-span-2">
            <label className="font-semibold text-slate-600">Content Pillars</label>
            <input value={pillars} onChange={(e) => setPillars(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200" />
          </div>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 text-xs">
        <h3 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-500" />
          {lang === "vi" ? "AI Content Factory (7 / 30 / 90 / 365 ngày)" : "AI Content Factory Planner"}
        </h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Campaign topic"
            className="flex-1 px-3 py-2 rounded-lg border border-slate-200"
          />
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value) as 7 | 30 | 90 | 365)}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
          >
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
            <option value={90}>90 days</option>
            <option value={365}>365 days</option>
          </select>
          <button
            type="button"
            onClick={() => void generatePlan()}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
          >
            {lang === "vi" ? "Sinh kế hoạch" : "Generate Plan"}
          </button>
        </div>

        {statusMsg && <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">{statusMsg}</div>}

        {plan.length > 0 && (
          <div className="space-y-2 pt-2">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void saveFirstThreeToMaster()}
                className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold text-slate-800 hover:bg-slate-50"
              >
                {lang === "vi" ? "Lưu 3 bài mẫu vào Master Data" : "Save 3 Drafts to Master Data"}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-80 overflow-y-auto pr-1">
              {plan.map((item) => (
                <div key={item.day} className="p-3 rounded-xl border border-slate-200 space-y-1">
                  <div className="font-mono font-bold text-blue-700">
                    {item.contentCode} · {item.pillar}
                  </div>
                  <div className="font-semibold text-slate-900">{item.title}</div>
                  <div className="text-[11px] text-slate-600">{item.captionVi}</div>
                  <div className="text-[10px] text-slate-400 italic">Prompt: {item.imagePrompt}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
