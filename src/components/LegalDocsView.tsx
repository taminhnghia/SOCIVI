import React from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { STUDIO_ASSETS } from "../data/seedData";
import type { Language } from "../types/app";

interface LegalDocsViewProps {
  mode: "privacy" | "terms";
  lang: Language;
  onSwitchMode: (mode: "privacy" | "terms") => void;
  onBack: () => void;
}

export function LegalDocsView({ mode, lang, onSwitchMode, onBack }: LegalDocsViewProps) {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto h-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src={STUDIO_ASSETS.logo}
              alt="SocialFlow"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover ring-1 ring-blue-600/15"
            />
            <span className="text-base font-bold tracking-tight text-slate-900">SocialFlow</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSwitchMode(mode === "privacy" ? "terms" : "privacy")}
              className="min-h-[38px] px-3 text-xs font-medium text-slate-600 hover:text-slate-950 border border-slate-200 rounded-lg whitespace-nowrap"
            >
              {mode === "privacy"
                ? lang === "vi"
                  ? "Điều khoản dịch vụ"
                  : "Terms of Service"
                : lang === "vi"
                  ? "Chính sách bảo mật"
                  : "Privacy Policy"}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="min-h-[38px] px-3.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Quay lại" : "Back"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="space-y-2 border-b border-slate-200 pb-6">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600">
            <ShieldCheck className="w-4 h-4" />
            <span>SocialFlow SaaS Platform</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            {mode === "privacy"
              ? "Chính sách Bảo mật (Privacy Policy)"
              : "Điều khoản Dịch vụ (Terms of Service)"}
          </h1>
          <p className="text-xs text-slate-500">
            Cập nhật lần cuối: {new Date().toISOString().slice(0, 10)} · Liên hệ hỗ trợ: taminhnghia.vn@gmail.com
          </p>
        </div>

        {mode === "privacy" ? (
          <div className="space-y-6 text-sm text-slate-700 leading-relaxed">
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-950">1. Thông tin chúng tôi thu thập</h2>
              <p>
                Khi bạn đăng nhập SocialFlow bằng Google ID, chúng tôi chỉ yêu cầu thông tin hồ sơ cơ bản
                gồm <strong>tên hiển thị, địa chỉ email và ảnh đại diện</strong> để tạo không gian làm việc
                riêng biệt và đồng bộ dữ liệu an toàn theo đúng tài khoản của bạn.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-950">2. Cô lập &amp; bảo vệ dữ liệu tài khoản</h2>
              <p>
                Mọi dữ liệu Fanpage, lịch đăng bài, khách hàng CRM và báo cáo của từng tài khoản Google được
                tách biệt hoàn toàn theo mã định danh tài khoản (UID) trên Firebase Cloud Firestore. Không có
                tài khoản nào khác có thể truy cập dữ liệu riêng của bạn.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-950">3. Không chia sẻ dữ liệu cho bên thứ ba</h2>
              <p>
                SocialFlow cam kết không bán, cho thuê hoặc chia sẻ thông tin cá nhân, mã truy cập hay dữ liệu
                kinh doanh của người dùng cho bất kỳ bên thứ ba nào. Các khóa tích hợp nhạy cảm không lưu dưới
                dạng công khai trên trình duyệt.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-950">4. Quyền xóa dữ liệu &amp; liên hệ</h2>
              <p>
                Bạn có quyền yêu cầu xuất toàn bộ dữ liệu (JSON, Word, Excel, PDF) hoặc xóa vĩnh viễn tài khoản
                bất cứ lúc nào bằng cách gửi email tới <strong>taminhnghia.vn@gmail.com</strong>.
              </p>
            </section>
          </div>
        ) : (
          <div className="space-y-6 text-sm text-slate-700 leading-relaxed">
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-950">1. Phạm vi cung cấp dịch vụ</h2>
              <p>
                SocialFlow cung cấp nền tảng quản trị đa kênh mạng xã hội, lên lịch nội dung, quản lý CRM,
                tạo mã thanh toán VietQR và xuất báo cáo Word/Excel/PDF cho cá nhân, doanh nghiệp và Agency.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-950">2. Gói dịch vụ &amp; bản quyền</h2>
              <p>
                Người dùng có thể trải nghiệm chế độ Dùng thử miễn phí trước khi đăng ký các gói Starter,
                Pro Growth hoặc Agency White-Label theo chu kỳ tháng hoặc năm. Bản quyền được kích hoạt ngay
                sau khi xác nhận thanh toán.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-950">3. Trách nhiệm sử dụng hợp lệ</h2>
              <p>
                Người dùng cam kết tuân thủ quy định pháp luật hiện hành và chính sách cộng đồng của các nền
                tảng mạng xã hội khi vận hành nội dung và chăm sóc khách hàng trên SocialFlow.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-950">4. Hỗ trợ kỹ thuật</h2>
              <p>
                Mọi yêu cầu hỗ trợ kỹ thuật, gia hạn bản quyền hoặc triển khai White-Label vui lòng liên hệ{" "}
                <strong>taminhnghia.vn@gmail.com</strong>.
              </p>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
