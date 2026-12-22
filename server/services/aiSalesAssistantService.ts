/**
 * SocialFlow V1.3 AI Sales Assistant Service ("SocialFlow AI Sales Assistant").
 * - 11 canonical buyer intents with staff override support.
 * - Modes: OFF | ASSIST (default) | AUTO_FAQ.
 * - Mandatory human handoff on complaints, refunds, disputes, off-policy discounts,
 *   human requests, order modifications, or missing reliable KB evidence.
 * - Hard guardrails: never changes price, confirms payment, invents promos, or executes refunds.
 */
import {
  defaultKnowledgeBaseService,
  KnowledgeBaseService,
  sanitizeAsUntrustedData,
  type KbSearchHit,
} from "./knowledgeBaseService";

export type AiResponseMode = "OFF" | "ASSIST" | "AUTO_FAQ";

export type SalesIntent =
  | "ask_price"
  | "ask_product_info"
  | "ask_stock"
  | "ask_shipping"
  | "ask_payment"
  | "want_to_order"
  | "request_quote"
  | "b2b_inquiry"
  | "complaint"
  | "return_refund"
  | "need_human";

export interface AiSalesSuggestion {
  modeUsed: AiResponseMode;
  intent: SalesIntent;
  intentLabelVi: string;
  confidence: number;
  requiresHumanHandoff: boolean;
  handoffReason?: string;
  autoReplyAllowed: boolean;
  suggestedReply: string | null;
  followUpQuestion?: string;
  sources: KbSearchHit[];
  blockedActions: string[];
  draftOrderCandidate?: { detected: boolean; noteVi: string };
}

const INTENT_LABELS_VI: Record<SalesIntent, string> = {
  ask_price: "Hỏi giá",
  ask_product_info: "Hỏi thông tin sản phẩm",
  ask_stock: "Hỏi tồn kho",
  ask_shipping: "Hỏi vận chuyển",
  ask_payment: "Hỏi thanh toán",
  want_to_order: "Muốn đặt hàng",
  request_quote: "Yêu cầu báo giá",
  b2b_inquiry: "Khách hàng B2B",
  complaint: "Khiếu nại",
  return_refund: "Yêu cầu đổi trả / hoàn tiền",
  need_human: "Cần nhân viên hỗ trợ",
};

export function classifySalesIntent(rawText: string): { intent: SalesIntent; confidence: number } {
  const t = sanitizeAsUntrustedData(rawText).toLowerCase();
  if (/gặp người|nhân viên|tư vấn viên|admin|chủ shop|human|agent/.test(t)) return { intent: "need_human", confidence: 0.95 };
  if (/hoàn tiền|đổi trả|refund|return|tranh chấp|sai tiền|chuyển nhầm/.test(t)) return { intent: "return_refund", confidence: 0.93 };
  if (/khiếu nại|tệ quá|lừa đảo|bức xúc|không hài lòng|hàng hỏng|vỡ/.test(t)) return { intent: "complaint", confidence: 0.92 };
  if (/b2b|đại lý|mở quán|giá sỉ|chiết khấu số lượng|hợp đồng/.test(t)) return { intent: "b2b_inquiry", confidence: 0.9 };
  if (/báo giá|quotation|xuất hóa đơn|vat/.test(t)) return { intent: "request_quote", confidence: 0.88 };
  if (/đặt hàng|chốt đơn|lấy \d+|mua ngay|order/.test(t)) return { intent: "want_to_order", confidence: 0.87 };
  if (/thanh toán|chuyển khoản|cod|vietqr|qr|đã chuyển/.test(t)) return { intent: "ask_payment", confidence: 0.85 };
  if (/ship|giao hàng|vận chuyển|phí giao|bao lâu nhận/.test(t)) return { intent: "ask_shipping", confidence: 0.85 };
  if (/còn hàng|tồn kho|hết hàng|in stock/.test(t)) return { intent: "ask_stock", confidence: 0.84 };
  if (/bao nhiêu|giá sao|giá tiền|mấy tiền|price|giảm giá/.test(t)) return { intent: "ask_price", confidence: 0.84 };
  return { intent: "ask_product_info", confidence: 0.65 };
}

export class AiSalesAssistantService {
  private readonly kb: KnowledgeBaseService;
  private readonly workspaceModes = new Map<string, AiResponseMode>();

  constructor(kb: KnowledgeBaseService = defaultKnowledgeBaseService) {
    this.kb = kb;
  }

  getMode(workspaceId: string): AiResponseMode {
    return this.workspaceModes.get(workspaceId) ?? "ASSIST";
  }

  setMode(workspaceId: string, mode: AiResponseMode): AiResponseMode {
    this.workspaceModes.set(workspaceId, mode);
    return mode;
  }

  analyzeAndSuggest(input: {
    workspaceId: string;
    messageText: string;
    overrideIntent?: SalesIntent;
    hasOrderModificationRequest?: boolean;
  }): AiSalesSuggestion {
    const modeUsed = this.getMode(input.workspaceId);
    const cleaned = sanitizeAsUntrustedData(input.messageText);
    const classified = input.overrideIntent
      ? { intent: input.overrideIntent, confidence: 1 }
      : classifySalesIntent(cleaned);

    const blockedActions = [
      "auto_change_price",
      "auto_confirm_payment",
      "auto_guarantee_unverified_stock",
      "auto_refund",
      "auto_create_financial_transaction",
      "auto_share_customer_data",
    ];

    if (modeUsed === "OFF") {
      return {
        modeUsed,
        intent: classified.intent,
        intentLabelVi: INTENT_LABELS_VI[classified.intent],
        confidence: classified.confidence,
        requiresHumanHandoff: false,
        autoReplyAllowed: false,
        suggestedReply: null,
        sources: [],
        blockedActions,
      };
    }

    const offPolicyDiscount = /giảm thêm|bớt giá|chiết khấu riêng|ngoài chính sách/i.test(cleaned);
    const paymentClaim = /đã chuyển khoản|xác nhận đã thanh toán|received payment/i.test(cleaned);
    const sensitiveHandoff =
      classified.intent === "complaint" ||
      classified.intent === "return_refund" ||
      classified.intent === "need_human" ||
      offPolicyDiscount ||
      paymentClaim ||
      Boolean(input.hasOrderModificationRequest);

    const sources = this.kb.searchEffectiveKnowledge(input.workspaceId, cleaned, Date.now(), 4);

    if (sensitiveHandoff) {
      return {
        modeUsed,
        intent: classified.intent,
        intentLabelVi: INTENT_LABELS_VI[classified.intent],
        confidence: classified.confidence,
        requiresHumanHandoff: true,
        handoffReason: paymentClaim
          ? "AI không được tự xác nhận thanh toán — cần nhân viên đối soát sao kê."
          : offPolicyDiscount
            ? "Yêu cầu giảm giá ngoài chính sách — cần quản lý duyệt."
            : input.hasOrderModificationRequest
              ? "Thay đổi đơn hàng đã xác nhận cần nhân viên xử lý."
              : `Ý định "${INTENT_LABELS_VI[classified.intent]}" bắt buộc chuyển nhân viên phụ trách.`,
        autoReplyAllowed: false,
        suggestedReply:
          "Dạ em đã ghi nhận yêu cầu và chuyển ngay đến nhân viên phụ trách kiểm tra trực tiếp cho mình ạ.",
        sources,
        blockedActions,
      };
    }

    if (sources.length === 0) {
      return {
        modeUsed,
        intent: classified.intent,
        intentLabelVi: INTENT_LABELS_VI[classified.intent],
        confidence: classified.confidence,
        requiresHumanHandoff: true,
        handoffReason: "Chưa đủ thông tin đáng tin cậy trong Kho kiến thức đã phê duyệt / Catalog hiện hành.",
        autoReplyAllowed: false,
        suggestedReply:
          "Dạ hiện em chưa đủ thông tin đã xác minh để báo chính xác nội dung này, xin phép chuyển nhân viên kiểm tra và phản hồi mình ngay ạ.",
        sources: [],
        blockedActions,
      };
    }

    const topSource = sources[0];
    const autoFaqEligible =
      modeUsed === "AUTO_FAQ" &&
      (classified.intent === "ask_shipping" || classified.intent === "ask_product_info") &&
      topSource.sourceType === "knowledge_doc";

    return {
      modeUsed,
      intent: classified.intent,
      intentLabelVi: INTENT_LABELS_VI[classified.intent],
      confidence: classified.confidence,
      requiresHumanHandoff: false,
      autoReplyAllowed: autoFaqEligible,
      suggestedReply: `Dạ theo thông tin hiện hành (${topSource.title}): ${topSource.excerpt}`,
      followUpQuestion:
        classified.intent === "want_to_order"
          ? "Mình muốn đặt số lượng bao nhiêu và giao đến khu vực nào ạ?"
          : "Anh/chị cần em tư vấn thêm về số lượng hoặc phí vận chuyển không ạ?",
      sources,
      blockedActions,
      draftOrderCandidate:
        classified.intent === "want_to_order" || classified.intent === "request_quote"
          ? { detected: true, noteVi: "Phát hiện nhu cầu đặt hàng/báo giá — tạo bản nháp để nhân viên xác nhận." }
          : undefined,
    };
  }
}

export const defaultAiSalesAssistant = new AiSalesAssistantService();
