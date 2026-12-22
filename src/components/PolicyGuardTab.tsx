import React, { useMemo, useState } from "react";
import { Check, Copy, ShieldAlert, ShieldCheck, Wand2 } from "lucide-react";
import type { Language } from "../types/app";
import { scanSocialPolicyCompliance } from "../utils/mediaVaultAndPolicy";

interface PolicyGuardTabProps {
  lang: Language;
}

const SAMPLE_RISKY_TEXT =
  "Cam kết 100% hiệu quả ngay sau 3 ngày! Hàng rep 1:1 rẻ nhất vũ trụ, chữa khỏi mệt mỏi buổi sáng. Nhắn Zalo số 0909123456 hoặc mua trên Shopee để nhận miễn phí 100% nhé! Bấm like share ngay kẻo lỡ!";

export function PolicyGuardTab({ lang }: PolicyGuardTabProps) {
  const [text, setText] = useState(SAMPLE_RISKY_TEXT);
  const [copied, setCopied] = useState(false);

  const report = useMemo(() => scanSocialPolicyCompliance(text), [text]);

  const handleCopySafe = () => {
    navigator.clipboard?.writeText(report.autoFixedText || text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>
              {lang === "vi"
                ? "Policy Guard — Quét từ khóa nhạy cảm TikTok & Facebook"
                : "Policy Guard — TikTok & Facebook Compliance Scanner"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Dán kịch bản video, phụ đề hoặc caption quảng cáo để phát hiện từ dễ bị bóp tương tác và thay thế tự động 1 chạm.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold tabular-nums border ${
              report.grade === "safe"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : report.grade === "caution"
                  ? "bg-amber-50 border-amber-200 text-amber-800"
                  : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            Điểm an toàn: {report.score}/100
          </div>
          {report.matches.length > 0 && (
            <button
              type="button"
              onClick={() => setText(report.autoFixedText)}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Tự sửa sạch toàn văn</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <label className="font-semibold text-slate-700 dark:text-slate-200">
              Nội dung kịch bản / bài đăng cần quét
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setText(SAMPLE_RISKY_TEXT)}
                className="text-[11px] font-medium text-blue-600 hover:underline"
              >
                Dùng mẫu thử lỗi
              </button>
              <button
                type="button"
                onClick={handleCopySafe}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 rounded-md"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? "Đã chép bản sạch" : "Chép bản đã sửa"}</span>
              </button>
            </div>
          </div>
          <textarea
            rows={7}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Dán lời thoại video, phụ đề hoặc nội dung bài đăng Facebook/TikTok vào đây..."
            className="w-full p-3.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl leading-relaxed"
          />
        </div>

        <div className="lg:col-span-5 space-y-2.5">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Chi tiết cảnh báo ({report.matches.length})
          </div>
          {report.matches.length === 0 ? (
            <div className="p-5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-center space-y-1.5">
              <ShieldCheck className="w-7 h-7 text-emerald-600 mx-auto" />
              <div className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                Nội dung an toàn — Sẵn sàng đăng đa kênh!
              </div>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
                Không phát hiện từ ngữ cấm, điều hướng rời nền tảng hay câu kéo tương tác bị bóp reach.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
              {report.matches.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl border text-xs space-y-1 ${
                    m.severity === "high"
                      ? "bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-800"
                      : "bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      <span className="line-through">{m.matchedText}</span>
                    </span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900 text-slate-700 dark:text-slate-300 shrink-0">
                      {m.platforms.join(" · ")}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    {m.reasonVi}
                  </p>
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Gợi ý thay: "{m.safeReplacement}"
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
