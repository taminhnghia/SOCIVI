import React, { useState } from "react";
import { CalendarPlus, Check, FlaskConical, Sparkles, Trophy } from "lucide-react";
import type { FanpageAccount, Language, PersonaProfile, ScheduledPost } from "../types/app";
import { buildUtmUrl } from "../utils/publishBridge";

interface AbHeadlineLabTabProps {
  lang: Language;
  fanpages: FanpageAccount[];
  persona: PersonaProfile;
  websiteUrl: string;
  onAddPost: (post: Omit<ScheduledPost, "id" | "ownerId">) => void;
}

interface AbVariant {
  id: "A" | "B" | "C";
  styleLabel: string;
  headline: string;
  body: string;
  targetPage: string;
  goldenSlot: string;
  estCtrPct: number;
  estLeads: number;
}

export function AbHeadlineLabTab({
  lang,
  fanpages,
  persona,
  websiteUrl,
  onAddPost,
}: AbHeadlineLabTabProps) {
  const [baseTopic, setBaseTopic] = useState(
    lang === "vi"
      ? "ROAR Espresso Gold rang mộc cho quán pha máy & chính sách gửi mẫu thử 500g"
      : "ROAR Espresso Gold specialty roast for cafes & 500g sample program",
  );
  const [variants, setVariants] = useState<AbVariant[]>(() => buildVariants(
    "ROAR Espresso Gold rang mộc cho quán pha máy & chính sách gửi mẫu thử 500g",
    fanpages,
    persona.name,
    websiteUrl,
  ));
  const [scheduledAll, setScheduledAll] = useState(false);

  function buildVariants(
    topic: string,
    pages: FanpageAccount[],
    repName: string,
    site: string,
  ): AbVariant[] {
    const p0 = pages[0]?.name || "ROAR COFFEE® Vietnam";
    const p1 = pages[1]?.name || p0;
    const p2 = pages[2]?.name || p0;
    const base = site || "https://www.roarcoffee.vn";

    const utmA = buildUtmUrl({ baseUrl: base, source: "facebook", medium: p0, campaign: "ab_test_a_expert" });
    const utmB = buildUtmUrl({ baseUrl: base, source: "facebook", medium: p1, campaign: "ab_test_b_story" });
    const utmC = buildUtmUrl({ baseUrl: base, source: "facebook", medium: p2, campaign: "ab_test_c_b2b" });

    return [
      {
        id: "A",
        styleLabel: "Biến thể A · Giọng Chuyên Gia & Số Liệu",
        headline: `Vì sao 80% quán giữ chân được khách quen nhờ đổi sang ${topic.slice(0, 58)}?`,
        body: `Không phải mặt bằng đắt tiền, mà chính độ đồng nhất của từng shot chiết xuất quyết định khách có quay lại sáng mai hay không.\n\n${repName} chia sẻ bộ tiêu chuẩn rang mộc 48h & công thức giữ crema dày ổn định quanh năm.\n\n👉 Xem thông số chi tiết & đăng ký test mẫu: ${utmA}\n#ROARCoffee #CaPheRangMoc #EspressoGold`,
        targetPage: p0,
        goldenSlot: "2026-12-05 07:30",
        estCtrPct: 4.8,
        estLeads: 18,
      },
      {
        id: "B",
        styleLabel: "Biến thể B · Câu Hỏi Tranh Luận Cộng Đồng",
        headline: `Hỏi thật anh em mê cà phê: gu đậm hậu ngọt hay rang tẩm bơ? (${topic.slice(0, 42)})`,
        body: `Sáng nay ở xưởng rang có hai luồng ý kiến cực vui khi test mẻ mới cho chủ đề "${topic}".\n\nNếu được chọn 1 ly cà phê uống mỗi sáng suốt cả năm mà không ngán, anh em nghiêng về gu nào hơn? Bình luận bên dưới để mình gửi tặng công thức pha chuẩn nhé!\n\n👉 Khám phá mẻ rang mới tuần này: ${utmB}\n#NghienCaPheRangMoc #GuCaPheViet`,
        targetPage: p1,
        goldenSlot: "2026-12-05 11:45",
        estCtrPct: 6.2,
        estLeads: 24,
      },
      {
        id: "C",
        styleLabel: "Biến thể C · Bài Toán Giá Cốt & Chốt Mẫu Thử B2B",
        headline: `Tính nhanh giá cốt 6.300đ/ly cho chủ quán: ${topic.slice(0, 55)}`,
        body: `Anh em mở quán đang đau đầu bài toán vừa muốn cà phê đậm ngon giữ khách, vừa phải tối ưu biên lợi nhuận?\n\nROAR COFFEE® gửi trực tiếp mẫu thử 500g rang mới trong 48h để anh em tự test trên máy pha của quán — hoàn 100% phí mẫu khi lên đơn sỉ!\n\n👉 Nhận bảng giá sỉ & đặt mẫu thử: ${utmC}\n#ChuQuanCaPhe #NguonCaPheSi #HORECA`,
        targetPage: p2,
        goldenSlot: "2026-12-05 20:15",
        estCtrPct: 7.4,
        estLeads: 31,
      },
    ];
  }

  const handleGenerateAb = (e: React.FormEvent) => {
    e.preventDefault();
    if (!baseTopic.trim()) return;
    setVariants(buildVariants(baseTopic.trim(), fanpages, persona.name, websiteUrl));
    setScheduledAll(false);
  };

  const handleUpdateVariantField = (
    id: "A" | "B" | "C",
    field: "targetPage" | "goldenSlot" | "headline",
    value: string,
  ) => {
    setVariants((prev) => prev.map((v) => (v.id === id ? { ...v, [field]: value } : v)));
  };

  const handleQueueAllVariants = () => {
    variants.forEach((v) => {
      const pageObj = fanpages.find((f) => f.name === v.targetPage) ?? fanpages[0];
      onAddPost({
        title: `[A/B-${v.id}] ${v.headline}`,
        content: v.body,
        contentType: "post",
        platform: pageObj?.platform || "facebook",
        targetPage: v.targetPage,
        scheduledAt: v.goldenSlot,
        crossSharePages: [],
        status: "scheduled",
        estimatedReach: Math.round(19000 + v.estCtrPct * 2400),
      });
    });
    setScheduledAll(true);
  };

  const winner = [...variants].sort((a, b) => b.estLeads - a.estLeads)[0];

  return (
    <div className="space-y-5">
      {/* Input Bar */}
      <form
        onSubmit={handleGenerateAb}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
      >
        <div>
          <h2 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi"
                ? "Phòng Thử Nghiệm Tiêu Đề A/B & Khung Giờ Vàng Đa Fanpage"
                : "A/B Headline Testing Lab & Golden-Hour Conversion Tracker"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {lang === "vi"
              ? "Tự tạo 3 góc tiếp cận khác nhau (A: Chuyên gia · B: Hỏi đáp cộng đồng · C: Chốt giá cốt B2B), gắn 3 link UTM riêng biệt để đo chính xác tiêu đề & khung giờ nào kéo nhiều khách Nóng nhất."
              : "Generates 3 distinct headline angles with separate UTM tags across sister Fanpages to pinpoint your highest-converting hook and time slot."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={baseTopic}
            onChange={(e) => setBaseTopic(e.target.value)}
            placeholder={lang === "vi" ? "Nhập sản phẩm hoặc chủ đề muốn thử nghiệm A/B..." : "Topic to A/B test..."}
            className="flex-1 min-h-[42px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="submit"
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>{lang === "vi" ? "Tạo 3 biến thể A / B / C" : "Generate A/B/C Variants"}</span>
          </button>
          <button
            type="button"
            disabled={scheduledAll}
            onClick={handleQueueAllVariants}
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-emerald-600 rounded-lg whitespace-nowrap"
          >
            {scheduledAll ? <Check className="w-4 h-4" /> : <CalendarPlus className="w-4 h-4" />}
            <span>
              {scheduledAll
                ? lang === "vi"
                  ? "Đã đẩy 3 biến thể vào lịch"
                  : "All 3 Scheduled"
                : lang === "vi"
                  ? "Đẩy cả 3 biến thể vào lịch"
                  : "Schedule All 3"}
            </span>
          </button>
        </div>
      </form>

      {/* Winner Insight Banner */}
      {winner && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="inline-flex items-center gap-2 text-emerald-950 font-semibold">
            <Trophy className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {lang === "vi"
                ? `Dự báo dẫn đầu: ${winner.styleLabel} ở khung ${winner.goldenSlot.split(" ")[1]} (CTR ước tính ${winner.estCtrPct}% · ~${winner.estLeads} khách hỏi mua)`
                : `Projected Winner: Variant ${winner.id} (${winner.estCtrPct}% CTR · ~${winner.estLeads} leads)`}
            </span>
          </div>
          <span className="font-mono text-emerald-700">UTM riêng cho từng biến thể</span>
        </div>
      )}

      {/* 3 A/B/C Variant Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {variants.map((v) => {
          const isBest = winner?.id === v.id;
          return (
            <div
              key={v.id}
              className={`bg-white rounded-xl p-4 border flex flex-col justify-between space-y-3.5 ${
                isBest ? "border-emerald-300 ring-1 ring-emerald-200" : "border-slate-200"
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-blue-700">{v.styleLabel}</span>
                  <span className="font-mono font-semibold text-emerald-700">
                    CTR ~{v.estCtrPct}%
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    {lang === "vi" ? "Tiêu đề thử nghiệm" : "Test Headline"}
                  </label>
                  <input
                    type="text"
                    value={v.headline}
                    onChange={(e) => handleUpdateVariantField(v.id, "headline", e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
                  />
                </div>

                <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                  {v.body}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-[10px] font-medium text-slate-500 mb-1">
                    {lang === "vi" ? "Fanpage đăng test" : "Target Page"}
                  </label>
                  <select
                    value={v.targetPage}
                    onChange={(e) => handleUpdateVariantField(v.id, "targetPage", e.target.value)}
                    className="w-full min-h-[34px] px-2 py-1 text-[11px] border border-slate-200 rounded-md bg-white"
                  >
                    {fanpages.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-slate-500 mb-1">
                    {lang === "vi" ? "Khung giờ vàng" : "Golden Slot"}
                  </label>
                  <input
                    type="text"
                    value={v.goldenSlot}
                    onChange={(e) => handleUpdateVariantField(v.id, "goldenSlot", e.target.value)}
                    className="w-full min-h-[34px] px-2 py-1 text-[11px] font-mono border border-slate-200 rounded-md bg-white"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
