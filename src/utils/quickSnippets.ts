// Quick Copy Snippets Library (App-wide drawer for Zalo / Messenger / Sales closing)
// Dynamically hydrates Brand Kit & VietQR placeholders automatically.

import { loadWhiteLabelBrandConfig } from "./brandConfig";
import { loadBankVietQrConfig } from "./vietQrGenerator";

export const QUICK_SNIPPETS_KEY = "socialflow_quick_snippets_v1";

export interface QuickSnippetItem {
  id: string;
  category: "Thanh toán" | "Chốt đơn" | "CSKH" | "Khác";
  title: string;
  body: string;
  isSystem?: boolean;
}

export const DEFAULT_QUICK_SNIPPETS: QuickSnippetItem[] = [
  {
    id: "sys-vietqr",
    category: "Thanh toán",
    title: "Thông tin chuyển khoản VietQR (tự lấy từ Brand Kit)",
    body: "Dạ em gửi anh/chị thông tin chuyển khoản chính thức của {{brandName}} ạ:\n• Ngân hàng: {{bankName}}\n• Số tài khoản: {{accountNo}}\n• Chủ tài khoản: {{accountName}}\n• Nội dung CK: [SĐT + Tên anh/chị]\nChuyển xong anh/chị chụp màn hình giúp em để kho đóng hàng đi ngay nhé!",
    isSystem: true,
  },
  {
    id: "sys-address",
    category: "Chốt đơn",
    title: "Địa chỉ cửa hàng, Hotline & Website",
    body: "📍 {{brandName}}\n• Địa chỉ: {{address}}\n• Hotline / Zalo: {{hotline}}\n• Website / Xem mẫu: {{website}}\n• Giờ mở cửa: 08:00 – 21:00 tất cả các ngày trong tuần ạ!",
    isSystem: true,
  },
  {
    id: "sys-shipping",
    category: "Chốt đơn",
    title: "Chính sách giao hàng & đồng kiểm",
    body: "🚚 Chính sách giao hàng {{brandName}}:\n• Nội thành: Giao hỏa tốc 2H – 4H.\n• Toàn quốc: Nhận hàng sau 2–3 ngày.\n• Anh/chị được kiểm tra hàng thoải mái trước khi thanh toán. Có bất kỳ vấn đề gì bên em đổi mới 1–1 miễn phí ạ!",
    isSystem: true,
  },
  {
    id: "sys-review5star",
    category: "CSKH",
    title: "Cảm ơn sau nhận hàng & xin đánh giá 5 sao",
    body: "Dạ {{brandName}} cảm ơn anh/chị đã nhận hàng thành công ạ ❤️\nNếu hài lòng với chất lượng sản phẩm & dịch vụ, anh/chị cho shop xin 1 đánh giá 5 sao để đội ngũ có thêm động lực phục vụ tốt hơn nhé! Đơn sau nhắn lại Zalo {{hotline}} bên em tặng mã tri ân riêng ạ.",
    isSystem: true,
  },
  {
    id: "sys-wholesale",
    category: "Chốt đơn",
    title: "Chào khách sỉ & hẹn gửi bảng giá chiết khấu",
    body: "Chào anh/chị, cảm ơn đã quan tâm chính sách sỉ của {{brandName}}!\nBên em hỗ trợ lấy sỉ linh hoạt, chiết khấu sâu theo sản lượng, xuất hóa đơn/biên bản đầy đủ & hỗ trợ hình ảnh bán hàng.\nAnh/chị cho em xin dự kiến số lượng nhập tháng để em gửi bảng giá tốt nhất ngay nhé!",
    isSystem: true,
  },
];

export function loadQuickSnippets(): QuickSnippetItem[] {
  if (typeof window === "undefined") return DEFAULT_QUICK_SNIPPETS;
  try {
    const raw = window.localStorage.getItem(QUICK_SNIPPETS_KEY);
    if (!raw) return DEFAULT_QUICK_SNIPPETS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_QUICK_SNIPPETS;
    return parsed as QuickSnippetItem[];
  } catch {
    return DEFAULT_QUICK_SNIPPETS;
  }
}

export function saveQuickSnippets(items: QuickSnippetItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(QUICK_SNIPPETS_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function hydrateSnippetText(template: string): string {
  const brand = loadWhiteLabelBrandConfig();
  const bank = loadBankVietQrConfig();
  return template
    .replace(/\{\{brandName\}\}/g, brand.brandName || "SocialFlow")
    .replace(/\{\{hotline\}\}/g, brand.hotline || "0908 445 123")
    .replace(/\{\{address\}\}/g, brand.address || "TP. Hồ Chí Minh")
    .replace(/\{\{website\}\}/g, brand.websiteUrl || "https://www.roarcoffee.vn")
    .replace(/\{\{bankName\}\}/g, bank.bankShortName || "TCB")
    .replace(/\{\{accountNo\}\}/g, bank.accountNo || "")
    .replace(/\{\{accountName\}\}/g, bank.accountName || "");
}
