import React, { useEffect, useRef, useState } from "react";
import { FlipHorizontal2, Pause, Play, Radio, RotateCcw } from "lucide-react";
import type { Language, PersonaProfile } from "../types/app";

interface LivestreamTeleprompterTabProps {
  lang: Language;
  persona: PersonaProfile;
}

interface LiveTemplate {
  id: string;
  labelVi: string;
  labelEn: string;
  durationLabel: string;
  segments: { time: string; goal: string; cue: string }[];
  fullScript: string;
}

const LIVE_TEMPLATES: LiveTemplate[] = [
  {
    id: "b2b-horeca",
    labelVi: "Livestream 45p — Chốt Sỉ Chủ Quán & Tặng Mẫu Thử 500g",
    labelEn: "45m B2B Cafe Owner Wholesale & 500g Sample Live",
    durationLabel: "45 phút · Mục tiêu: 15–25 SĐT chủ quán",
    segments: [
      {
        time: "00:00 – 05:00",
        goal: "Kéo mắt xem & Ghim bình luận nhận mẫu thử",
        cue: "Chào anh em chủ quán! Hôm nay xưởng rang mở bao ROAR Espresso Gold vừa ra lò 24h, test thẳng áp suất 9-bar xem lớp crema dày cỡ nào.",
      },
      {
        time: "05:00 – 20:00",
        goal: "Chiết xuất trực tiếp & So sánh giá cốt ly cà phê",
        cue: "Anh em để ý dòng chảy mượt như mật ong nha. Với giá sỉ 175k/gói 500g, 18g/shot thì giá cốt chỉ khoảng 6.300đ/ly nhưng bán 30–35k khách vẫn khen đậm thơm không gắt.",
      },
      {
        time: "20:00 – 35:00",
        goal: "Tung deal mẫu thử 500g & 27-SKU nhân xanh OEM",
        cue: "Chủ quán nào đang muốn đổi gu hoặc mở quán mới cứ comment 'MẪU THỬ' + khu vực, đội mình gửi mẫu 500g test trực tiếp tại quầy, lên đơn 10kg hoàn 100% phí mẫu.",
      },
      {
        time: "35:00 – 45:00",
        goal: "Hỏi đáp công thức pha & Chốt danh sách gửi hàng chiều nay",
        cue: "Còn 10 phút cuối, anh em nào hỏi về tỉ lệ phối Robusta Honey + Arabica Cầu Đất hoặc gia công túi OEM từ 20kg nhắn liền để mình giải đáp ngay trên live nhé!",
      },
    ],
    fullScript: `[00:00 - MỞ ĐẦU KÉO MẮT XEM]
Chào mừng anh em đang ghé phiên Live trực tiếp tại góc pha chế của ROAR COFFEE®!
Hôm nay mình không nói lý thuyết suông — mình mang thẳng mẻ ROAR Espresso Gold vừa rang mộc 24 giờ ra máy pha 9-bar để anh em chủ quán thấy tận mắt lớp crema dày và màu nâu cánh gián chuẩn gu Việt.

[05:00 - BÀI TOÁN GIÁ CỐT CHO CHỦ QUÁN]
Nhiều anh em mở quán hay gặp 2 lỗi: chọn hạt quá rẻ thì khách uống 1 lần bị khét gắt rồi không quay lại; còn chọn hạt quá đắt thì không đủ biên lợi nhuận.
Với dòng ROAR Espresso Gold (phối Robusta Honey & Arabica Cầu Đất), giá sỉ B2B chỉ từ 175.000đ/gói 500g — chiết khấu thêm 5% từ 20 gói và 10% từ 50 gói. Tính ra giá cốt mỗi ly espresso chuẩn 18g chỉ khoảng 6.300đ!

[20:00 - KÊU GỌI NHẬN MẪU THỬ 500G]
Đừng vội tin lời mình nói, anh em cứ tự test trên máy của quán mình!
Comment ngay chữ "MẪU THỬ" bên dưới — hệ thống sẽ tự gửi tin nhắn xác nhận để xưởng đóng gói 500g rang mới gửi tận quán. Khi anh em ưng vị lên đơn sỉ từ 10kg, ROAR hoàn lại 100% phí mẫu thử.

[35:00 - GIA CÔNG OEM & CHỐT PHIÊN LIVE]
Ngoài ra, anh em cần rang gia công thương hiệu riêng (OEM / Private Label) từ 20kg hoặc lấy nhân xanh S14/S16/S18 chuẩn tuyển chọn cứ ghé roarcoffee.vn hoặc để lại bình luận "OEM" nhé. Cảm ơn anh em đã đồng hành cùng ROAR COFFEE® — Khơi Bản Lĩnh. Đậm Chất Riêng!`,
  },
  {
    id: "b2c-phin",
    labelVi: "Livestream 30p — Pha Phin Sáng & Chốt Combo Rang Mộc",
    labelEn: "30m B2C Morning Phin Brew & Roast Combo Live",
    durationLabel: "30 phút · Mục tiêu: Chốt combo 500g + Drip Bag",
    segments: [
      {
        time: "00:00 – 05:00",
        goal: "Âm thanh rót nước sôi ASMR & Mùi hương cà phê rang mộc",
        cue: "Cả nhà nghe tiếng nước sôi 93°C rót vào phin bột rang mộc mới xay chưa? Bọt nở bung tự nhiên không cần một giọt bơ hay hương liệu nào!",
      },
      {
        time: "05:00 – 18:00",
        goal: "Hướng dẫn tỉ lệ vàng 25g pha sữa đá Sài Gòn",
        cue: "Bí quyết để ly cà phê sữa đá đậm nhưng êm bụng cả ngày: 25g ROAR Robusta House Blend, ủ 35ml nước trong 45 giây rồi châm thêm 55ml nước.",
      },
      {
        time: "18:00 – 30:00",
        goal: "Chốt combo 1 gói Phin 500g + 1 hộp Phin giấy Drip văn phòng",
        cue: "Cả nhà đặt combo uống ở nhà + mang lên công ty để lại bình luận 'COMBO PHIN' hoặc quét mã QR trên màn hình để vào thẳng roarcoffee.vn nha!",
      },
    ],
    fullScript: `[00:00 - MỞ ĐẦU ASMR PHA PHIN]
Chào buổi sáng cả nhà yêu cà phê rang mộc!
Ai đang lướt qua phiên Live này dừng lại 10 giây xem ly phin ROAR Robusta House Blend đang nở bọt cực mịn nha — 100% hạt rang mộc nguyên chất, không tẩm bơ, không đậu nành, uống tỉnh táo êm bụng cả ngày.

[05:00 - CÔNG THỨC PHA PHIN ĐẬM GU TẠI NHÀ]
Rất nhiều bạn nhắn hỏi sao pha ở nhà hay bị loãng. Cả nhà lưu đúng 3 con số này giúp mình:
• 25g bột cà phê xay vừa cho phin
• Ủ 35ml nước nóng 92–95°C trong đúng 45 giây
• Châm thêm 55ml nước để chiết xuất trọn vị đắng thanh và hậu ngọt socola.

[18:00 - CHỐT COMBO TẠI NHÀ & VĂN PHÒNG]
Hôm nay trên Live có sẵn Combo gọn nhẹ: 1 gói ROAR Robusta House 500g (185.000đ) + 1 hộp Phin Giấy ROAR Drip Bag 10 gói mang đi làm (145.000đ).
Cả nhà chỉ cần bình luận "PHIN" hoặc quét mã QR vào roarcoffee.vn, đội mình rang mới trong tuần và giao tận cửa nhé!`,
  },
  {
    id: "corp-gift",
    labelVi: "Livestream 40p — Giới Thiệu Hộp Quà Doanh Nghiệp Ép Kim Logo",
    labelEn: "40m Corporate Gift Reserve Showcase",
    durationLabel: "40 phút · Mục tiêu: Báo giá PDF 30–200 hộp",
    segments: [
      {
        time: "00:00 – 10:00",
        goal: "Đập hộp cận cảnh ROAR Signature Reserve",
        cue: "Mở hộp trực tiếp để anh chị nhân sự & mua hàng xem chất giấy mỹ thuật đen nhám, ép kim vàng đồng sang trọng bên trong.",
      },
      {
        time: "10:00 – 28:00",
        goal: "Chính sách in logo riêng, thiệp chúc & chiết khấu bậc thang",
        cue: "Từ 30 hộp trở lên bên em hỗ trợ ép kim logo công ty miễn phí thiết kế, giá sỉ chỉ từ 520.000đ/hộp và xuất hóa đơn VAT đầy đủ.",
      },
      {
        time: "28:00 – 40:00",
        goal: "Nhận yêu cầu xuất Báo Giá PDF ngay trong 5 phút",
        cue: "Anh chị cần file Báo Giá PDF trình sếp duyệt ngay chiều nay cứ nhắn số lượng hộp bên dưới, em gửi qua Zalo liền tay!",
      },
    ],
    fullScript: `[00:00 - ĐẬP HỘP CẬN CẢNH SIGNATURE RESERVE]
Chào anh chị đang tìm quà tặng đối tác và khách hàng VIP mùa này!
Trên tay mình là bộ Hộp Quà Doanh Nghiệp ROAR Signature Reserve — thiết kế hộp cứng phủ nhám sang trọng, bên trong là tuyển chọn cà phê rang mộc cao cấp và phin pha tinh tế.

[10:00 - CHÍNH SÁCH DOANH NGHIỆP & CHIẾT KHẤU]
• Đặt lẻ trải nghiệm: 690.000đ/hộp.
• Đặt doanh nghiệp từ 30 hộp: giá ưu đãi chỉ còn 520.000đ/hộp, chiết khấu bậc thang thêm từ 5%–15% cho đơn 50–100+ hộp.
• Miễn phí lên mẫu ép kim logo thương hiệu riêng, kèm thiệp cảm ơn và đầy đủ hóa đơn VAT.

[28:00 - NHẬN BÁO GIÁ PDF TRONG 5 PHÚT]
Anh chị phòng hành chính / marketing cần file PDF báo giá chi tiết kèm hình ảnh để trình duyệt chỉ cần bình luận số lượng dự kiến, đội ngũ ROAR COFFEE® sẽ gửi file PDF qua Zalo ngay lập tức ạ!`,
  },
];

export function LivestreamTeleprompterTab({ lang, persona }: LivestreamTeleprompterTabProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(LIVE_TEMPLATES[0].id);
  const [scriptText, setScriptText] = useState<string>(LIVE_TEMPLATES[0].fullScript);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(36); // pixels per second
  const [fontSize, setFontSize] = useState<number>(28);
  const [mirrored, setMirrored] = useState<boolean>(false);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const currentTemplate =
    LIVE_TEMPLATES.find((t) => t.id === selectedTemplateId) ?? LIVE_TEMPLATES[0];

  useEffect(() => {
    if (!playing) return;
    let frameId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      const el = scrollerRef.current;
      if (el) {
        el.scrollTop += speed * dt;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
          setPlaying(false);
          return;
        }
      }
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [playing, speed]);

  const handleSelectTemplate = (id: string) => {
    setPlaying(false);
    setSelectedTemplateId(id);
    const tpl = LIVE_TEMPLATES.find((t) => t.id === id);
    if (tpl) setScriptText(tpl.fullScript);
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
  };

  const handleResetScroll = () => {
    setPlaying(false);
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
  };

  return (
    <div className="space-y-5">
      {/* Template Picker & Timeline */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
              <Radio className="w-4 h-4 text-red-600" />
              <span>
                {lang === "vi"
                  ? "Trợ Lý Kịch Bản Livestream & Màn Hình Chạy Chữ (Teleprompter)"
                  : "Livestream Run-of-Show & Auto-Scrolling Teleprompter"}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {lang === "vi"
                ? `Chọn kịch bản mẫu cho ${persona.name}, chỉnh sửa lời dẫn nếu cần rồi bấm Phát chạy chữ ngay khi quay video hoặc lên sóng.`
                : "Pick a proven livestream blueprint, customize your script, and press Play to read hands-free on camera."}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500">{currentTemplate.durationLabel}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {LIVE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleSelectTemplate(tpl.id)}
              className={`p-3 text-left rounded-xl border transition-colors ${
                selectedTemplateId === tpl.id
                  ? "bg-blue-50 border-blue-300 text-blue-950"
                  : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <div className="text-xs font-bold leading-snug">
                {lang === "vi" ? tpl.labelVi : tpl.labelEn}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">{tpl.durationLabel}</div>
            </button>
          ))}
        </div>

        {/* Segment Run-of-Show Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
          {currentTemplate.segments.map((seg, idx) => (
            <div key={idx} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-mono text-[11px] font-bold text-blue-700">{seg.time}</div>
              <div className="text-xs font-semibold text-slate-900">{seg.goal}</div>
              <p className="text-[11px] text-slate-600 line-clamp-3">{seg.cue}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Live Teleprompter Reader + Script Editor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Teleprompter Screen (7 cols) */}
        <div className="xl:col-span-7 bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden flex flex-col">
          {/* Controls Bar */}
          <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((v) => !v)}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  playing
                    ? "bg-amber-500 hover:bg-amber-600 text-slate-950"
                    : "bg-emerald-500 hover:bg-emerald-600 text-slate-950"
                }`}
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>
                  {playing
                    ? lang === "vi"
                      ? "Tạm dừng"
                      : "Pause"
                    : lang === "vi"
                      ? "Chạy chữ Live"
                      : "Start Scroll"}
                </span>
              </button>
              <button
                type="button"
                onClick={handleResetScroll}
                className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg"
                title="Về đầu kịch bản"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === "vi" ? "Về đầu" : "Reset"}</span>
              </button>
              <button
                type="button"
                onClick={() => setMirrored((v) => !v)}
                className={`min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg ${
                  mirrored
                    ? "bg-blue-600 text-white"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
                title="Lật gương cho kính máy nhắc chữ"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                <span>{lang === "vi" ? "Lật gương" : "Mirror"}</span>
              </button>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-slate-300">
              <label className="inline-flex items-center gap-1.5">
                <span>{lang === "vi" ? "Tốc độ" : "Speed"}</span>
                <input
                  type="range"
                  min={14}
                  max={90}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-20 accent-amber-400"
                />
              </label>
              <label className="inline-flex items-center gap-1.5">
                <span>{lang === "vi" ? "Cỡ chữ" : "Size"}</span>
                <input
                  type="range"
                  min={20}
                  max={44}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-20 accent-amber-400"
                />
              </label>
            </div>
          </div>

          {/* Reading Guide Band + Scrolling Viewport */}
          <div className="relative h-[380px]">
            <div className="pointer-events-none absolute top-16 left-0 right-0 h-14 border-y border-amber-400/35 bg-amber-400/5 z-10" />
            <div
              ref={scrollerRef}
              style={{
                fontSize: `${fontSize}px`,
                transform: mirrored ? "scaleX(-1)" : undefined,
              }}
              className="h-full overflow-y-auto px-7 py-20 text-white font-semibold leading-relaxed whitespace-pre-line select-none"
            >
              {scriptText}
              {"\n\n\n— HẾT KỊCH BẢN —\n\n\n"}
            </div>
          </div>
        </div>

        {/* Script Editor (5 cols) */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === "vi" ? "Soạn / Chỉnh lời nhắc chữ trực tiếp" : "Live Teleprompter Script Editor"}
            </h3>
            <span className="font-mono text-[11px] text-slate-500">
              {scriptText.trim().split(/\s+/).length} {lang === "vi" ? "từ" : "words"}
            </span>
          </div>
          <textarea
            value={scriptText}
            onChange={(e) => setScriptText(e.target.value)}
            className="flex-1 min-h-[340px] w-full p-3.5 text-xs leading-relaxed border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>
    </div>
  );
}
