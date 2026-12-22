import type { NavSection } from "../types/app";

export interface WikiStep {
  id: string;
  titleVi: string;
  titleEn: string;
  detailVi: string;
  detailEn: string;
}

export interface WikiSubFeature {
  id: string;
  nameVi: string;
  nameEn: string;
  targetSection?: NavSection;
  targetSubTab?: string;
  summaryVi: string;
  summaryEn: string;
  howToUseVi: string;
  howToUseEn: string;
}

export interface WikiChapter {
  id: string;
  order: number;
  groupId: "onboarding" | "operations" | "content" | "sales" | "admin";
  groupVi: string;
  groupEn: string;
  titleVi: string;
  titleEn: string;
  shortTitleVi: string;
  shortTitleEn: string;
  summaryVi: string;
  summaryEn: string;
  rolesVi: string;
  rolesEn: string;
  readMinutes: number;
  targetSection?: NavSection;
  targetSubTab?: string;
  keywords: string;
  purposeVi: string;
  purposeEn: string;
  steps: WikiStep[];
  subFeatures: WikiSubFeature[];
  proTipsVi: string[];
  proTipsEn: string[];
  warningsVi?: string[];
  warningsEn?: string[];
}

export const WIKI_CHAPTERS: WikiChapter[] = [
  {
    id: "getting-started",
    order: 1,
    groupId: "onboarding",
    groupVi: "Bắt đầu nhanh",
    groupEn: "Getting Started",
    titleVi: "Khởi động nhanh: 2 Lựa chọn Demo / Dùng thử 7 ngày & Chuông Thông báo",
    titleEn: "Quick Start: Demo vs 7-Day Trial & Real-Time Notifications",
    shortTitleVi: "1. Bắt đầu & 2 Chế độ",
    shortTitleEn: "1. Start & 2 Modes",
    summaryVi:
      "Hướng dẫn từng bước từ lúc đăng nhập Google ID lần đầu, chọn trải nghiệm Bản Demo hoặc gửi yêu cầu Duyệt dùng thử 7 ngày, theo dõi Chuông thông báo và mở khóa gói chính thức.",
    summaryEn:
      "Step-by-step onboarding from first Google sign-in, choosing Demo preview vs 7-day Trial approval, tracking notifications, and unlocking paid tiers.",
    rolesVi: "Tất cả người dùng mới · Tài khoản Google ID · Thành viên",
    rolesEn: "All new users · Google ID · Team members",
    readMinutes: 3,
    targetSection: "overview",
    keywords:
      "bat dau nhanh dang nhap google demo dung thu 7 ngay duyet tai khoan chuong thong bao goi starter pro agency",
    purposeVi:
      "Giúp người mới hiểu rõ sự khác nhau giữa không gian Dữ liệu Mẫu (Demo) và không gian làm việc riêng tư (Google ID / Thành viên), biết cách gửi yêu cầu duyệt 7 ngày mà vẫn xem trước được phần mềm ngay lập tức.",
    purposeEn:
      "Explains the difference between the Demo sandbox and private workspaces, plus how to request a 7-day trial while previewing the app immediately.",
    steps: [
      {
        id: "gs-1",
        titleVi: "Đăng nhập bằng Google ID hoặc Tài khoản Thành viên",
        titleEn: "Sign in with Google ID or Member Account",
        detailVi:
          "Tại màn hình Cổng Đăng nhập, bấm 'Tiếp tục với Google' để tạo không gian riêng tự đồng bộ Cloud, hoặc chuyển sang tab 'Thành viên' nếu Admin đã cấp Tên đăng nhập & Mật khẩu cho bạn.",
        detailEn:
          "Click 'Continue with Google' for a private cloud-synced workspace, or switch to the Member tab if your Admin issued credentials.",
      },
      {
        id: "gs-2",
        titleVi: "Chọn 1 trong 2 phương án khi tài khoản mới chưa duyệt",
        titleEn: "Pick one of 2 onboarding choices for new Google accounts",
        detailVi:
          "Hệ thống hiển thị 2 thẻ song song: Lựa chọn 1 ('Gửi yêu cầu Duyệt dùng thử 7 ngày' — điền SĐT Zalo & tên thương hiệu để Admin mở khóa) hoặc Lựa chọn 2 ('Vào Bản Demo ngay' — trải nghiệm đủ 9 phân hệ với dữ liệu mẫu mà không cần đăng xuất).",
        detailEn:
          "Choose between Choice 1 (Request 7-Day Trial Approval with your Zalo phone/brand) or Choice 2 (Enter Demo Mode immediately without logging out).",
      },
      {
        id: "gs-3",
        titleVi: "Theo dõi Chuông thông báo trực tiếp ở góc trên bên phải",
        titleEn: "Track real-time updates in the top-right Bell Inbox",
        detailVi:
          "Mọi trạng thái từ lúc gửi yêu cầu, Admin duyệt 7 ngày, nhắc trước khi hết hạn, đến lúc kích hoạt gói Starter/Pro/Agency đều báo ngay tại biểu tượng Chuông. Khi Admin bấm duyệt, màn hình của bạn tự động mở khóa ngay lập tức không cần tải lại trang.",
        detailEn:
          "Every lifecycle alert appears in the Bell inbox and auto-unlocks your workspace live as soon as Admin approves.",
      },
      {
        id: "gs-4",
        titleVi: "Chuyển đổi chế độ Sáng/Tối, Ngôn ngữ VI/EN và AI 0đ / Gemini",
        titleEn: "Switch Dark/Light mode, VI/EN language, and $0 Local AI",
        detailVi:
          "Trên thanh công cụ trên cùng có nút Mặt trăng/Mặt trời (Dark Mode), góc dưới menu trái có nút đổi Tiếng Việt / English và công tắc chọn 'Nội bộ (0đ · Không cần API)' hoặc 'Gemini Cloud'.",
        detailEn:
          "Use the top-bar theme toggle, sidebar language switch, and bottom AI Engine selector to customize your workspace.",
      },
    ],
    subFeatures: [
      {
        id: "gs-sf-demo",
        nameVi: "Bản Demo (Dữ liệu mẫu ROAR COFFEE)",
        nameEn: "Demo Sandbox Mode",
        summaryVi: "Chứa sẵn Fanpage, đơn hàng, bài viết và KPI mẫu để bấm thử mọi nút mà không sợ hỏng dữ liệu thật.",
        summaryEn: "Pre-populated workspace for safe hands-on exploration.",
        howToUseVi:
          "Bấm 'Vào Bản Demo ngay' ở màn hình chờ duyệt hoặc nút 'Xem Bản Demo' ngoài trang chủ. Khi đang xem Demo, bạn có thể bấm nút 'Quay lại trạng thái duyệt' trên thanh banner phía trên bất cứ lúc nào.",
        howToUseEn:
          "Click 'Enter Demo Mode' from the approval gate or landing page and return to your real account status via the top banner.",
      },
      {
        id: "gs-sf-bell",
        nameVi: "Trung tâm Thông báo Admin & User (Chuông góc phải)",
        nameEn: "Admin & User Notification Center",
        summaryVi: "Đồng bộ 2 chiều qua Cloud theo thời gian thực giữa khách đăng ký và Admin quản trị.",
        summaryEn: "Bi-directional real-time cloud alerts between users and Admins.",
        howToUseVi:
          "Bấm biểu tượng Chuông → Xem danh sách thông báo chưa đọc → Bấm vào dòng thông báo để nhảy thẳng tới mục Duyệt 7 ngày (với Admin) hoặc mở khóa/gia hạn gói (với User). Bấm 'Bật đẩy' để nhận thông báo ngoài trình duyệt.",
        howToUseEn:
          "Click the Bell icon to read alerts, jump directly to approvals/upgrades, or enable browser push notifications.",
      },
    ],
    proTipsVi: [
      "Nếu bạn là chủ doanh nghiệp mới cài đặt, hãy thử 5 phút trong Bản Demo trước để nắm cách bố trí các phân hệ rồi mới nhập dữ liệu thật của mình.",
      "Nhấn tổ hợp phím Ctrl + K (hoặc dấu ?) bất cứ lúc nào để mở thanh tìm kiếm vạn năng, gõ tên bất kỳ tính năng hay khách hàng nào để nhảy tới ngay trong 1 giây.",
    ],
    proTipsEn: [
      "Explore Demo mode for 5 minutes first before importing real business records.",
      "Press Ctrl + K anytime to open the global Command Palette.",
    ],
  },

  {
    id: "overview-warroom",
    order: 2,
    groupId: "operations",
    groupVi: "Điều hành & Tự động",
    groupEn: "Command & Automation",
    titleVi: "Tổng quan Điều hành, Màn hình TV War Room & Phím tắt",
    titleEn: "Command Center Overview, TV War Room & Shortcuts",
    shortTitleVi: "2. Tổng quan & War Room",
    shortTitleEn: "2. Overview & War Room",
    summaryVi:
      "Nơi theo dõi toàn bộ chỉ số sống còn trong ngày: tiếp cận đa kênh, lượt xem kéo chéo, chỉ số an toàn Anti-Ban, hàng đợi bài đăng và chế độ chiếu TV xưởng/văn phòng.",
    summaryEn:
      "Monitor daily reach, cross-views, safety score, upcoming posts, quick topic launch, and fullscreen TV War Room.",
    rolesVi: "Admin · Quản lý · Nội dung · Chỉ xem (Viewer)",
    rolesEn: "Admin · Manager · Editor · Viewer",
    readMinutes: 3,
    targetSection: "overview",
    keywords: "tong quan dashboard kpi war room tv man hinh lon phim tat ctrl k khoi tao nhanh",
    purposeVi:
      "Cung cấp bức tranh 360 độ chỉ trong 10 giây mỗi sáng: biết kênh nào đang lên xu hướng, hôm nay còn bao nhiêu bài chờ đăng và đơn hàng nào cần xử lý gấp.",
    purposeEn:
      "Gives executives and operators a 10-second morning pulse across social reach, publishing queues, and live KPIs.",
    steps: [
      {
        id: "ov-1",
        titleVi: "Đọc 4 chỉ số KPI đầu ngày",
        titleEn: "Review the 4 primary KPI cards",
        detailVi:
          "Xem nhanh Tổng lượt tiếp cận 30 ngày, Lượt xem kéo chéo Fanpage, Tương tác tự nhiên/tuần và Chỉ số an toàn Anti-Ban (nên giữ từ 90/100 trở lên).",
        detailEn:
          "Check 30-day reach, cross-fanpage views, weekly natural interactions, and account safety score.",
      },
      {
        id: "ov-2",
        titleVi: "Khởi tạo chiến dịch nhanh từ 1 câu chủ đề",
        titleEn: "Launch a full campaign from one topic prompt",
        detailVi:
          "Gõ ý tưởng vào ô 'Khởi tạo nhanh từ 1 chủ đề' (VD: 'Khuyến mãi cà phê rang mộc cuối tuần') → Bấm 'Mở AI Studio & Tạo ngay' để tự động chuyển sang Studio sinh bộ bài đa kênh.",
        detailEn:
          "Type a topic in the Quick Launch bar and click Generate to jump straight into AI Studio with pre-filled assets.",
      },
      {
        id: "ov-3",
        titleVi: "Bật Màn hình TV War Room cho văn phòng hoặc xưởng rang",
        titleEn: "Launch Fullscreen War Room TV Mode",
        detailVi:
          "Nhấn Ctrl + K → Gõ 'War Room' → Enter để mở giao diện toàn màn hình nền tối, hiển thị đồng hồ lớn, tiến độ doanh thu tháng, hàng đợi mẻ rang và lịch đăng trực tiếp.",
        detailEn:
          "Press Ctrl + K, search 'War Room', and open the fullscreen dark dashboard for office or roastery TV displays.",
      },
    ],
    subFeatures: [
      {
        id: "ov-sf-chart",
        nameVi: "Biểu đồ Hiệu suất Ngày / Tuần / Tháng",
        nameEn: "Daily / Weekly / Monthly Performance Chart",
        targetSection: "overview",
        summaryVi: "So sánh trực quan tốc độ tăng trưởng lượt xem tự nhiên và tương tác qua từng mốc thời gian.",
        summaryEn: "Interactive timeline comparing reach and engagement.",
        howToUseVi: "Chuyển qua lại 3 nút 'Theo ngày · Theo tuần · Theo tháng' ở góc phải biểu đồ và rê chuột vào từng cột để xem số chi tiết.",
        howToUseEn: "Toggle Daily, Weekly, or Monthly tabs and hover over data points for exact figures.",
      },
      {
        id: "ov-sf-cmd",
        nameVi: "Thanh Tìm kiếm Vạn năng (Ctrl + K) & Phím tắt 1 chạm",
        nameEn: "Command Palette (Ctrl + K) & Hotkeys",
        summaryVi: "Nhảy tức thì tới hơn 30 công cụ, tìm tên khách hàng, SĐT hoặc mã sản phẩm SKU mà không cần bấm nhiều menu.",
        summaryEn: "Instant jump to 30+ tools, CRM leads, SKUs, and exports.",
        howToUseVi: "Nhấn Ctrl + K (Windows) hoặc Cmd + K (Mac). Ngoài ra có thể nhấn phím N để mở tạo đơn nhanh, hoặc dấu ? để bật tìm kiếm.",
        howToUseEn: "Press Ctrl/Cmd + K to search anything, or press N for quick order creation.",
      },
    ],
    proTipsVi: [
      "Treo Màn hình War Room TV trên một màn hình phụ hoặc tivi trong xưởng để cả đội Sale và Xưởng Rang cùng nhìn thấy đơn mới theo thời gian thực.",
    ],
    proTipsEn: [
      "Cast War Room TV mode on a secondary display so sales and fulfillment teams stay aligned in real time.",
    ],
  },

  {
    id: "automation-engine",
    order: 3,
    groupId: "operations",
    groupVi: "Điều hành & Tự động",
    groupEn: "Command & Automation",
    titleVi: "Kịch bản Tự động hóa 24/7, Kéo View Chéo & Lá chắn Anti-Ban",
    titleEn: "24/7 Automation Playbooks, Cross-View Routing & Anti-Ban",
    shortTitleVi: "3. Tự động hóa 24/7",
    shortTitleEn: "3. Automation 24/7",
    summaryVi:
      "Vận hành chuỗi tự tìm khách hàng, trích xuất comment, chia sẻ chéo đa Fanpage giãn cách an toàn, đối soát ngân hàng tự động và bản tin CEO mỗi tối.",
    summaryEn:
      "Run full-funnel lead hunting, cross-fanpage sharing with anti-ban spacing, bank auto-reconciliation, and daily CEO digests.",
    rolesVi: "Admin · Quản lý (Manager)",
    rolesEn: "Admin · Manager",
    readMinutes: 5,
    targetSection: "automation",
    targetSubTab: "full-funnel",
    keywords:
      "tu dong hoa automation full funnel toan trinh keo view cheo anti ban gian cach cron 24/7 sepay casso ghtk ghn",
    purposeVi:
      "Thay thế các thao tác lặp đi lặp lại mỗi ngày (đăng bài, chia sẻ chéo, lọc comment, nhắn chăm sóc sau 1-3-14-30 ngày) bằng kịch bản tự động có kiểm soát độ trễ giống người thật.",
    purposeEn:
      "Eliminates repetitive daily social posting, cross-sharing, lead extraction, and drip follow-ups using human-like pacing.",
    steps: [
      {
        id: "au-1",
        titleVi: "Mở phân hệ 'Kịch bản tự động' ở menu bên trái",
        titleEn: "Open 'Auto-Scenarios' from the left sidebar",
        detailVi:
          "Tại đây bạn thấy 4 tab chuyên sâu: Toàn trình 1-Chạm (Full-Funnel), Tăng trưởng MXH (Growth Autopilot), Cron 24/7 & Đối soát (Autonomous Ops) và Danh sách Kịch bản (Scenarios).",
        detailEn:
          "Explore 4 specialized tabs: Full-Funnel Orchestrator, Social Growth Autopilot, 24/7 Autonomous Ops, and Scenarios.",
      },
      {
        id: "au-2",
        titleVi: "Chạy Toàn trình 6 pha chỉ với 1 lần bấm",
        titleEn: "Execute the 6-phase Full-Funnel orchestrator",
        detailVi:
          "Trong tab 'Toàn trình 1-Chạm', chọn mục tiêu (Kéo khách lẻ / Săn chủ quán B2B / Kéo view Fanpage), bấm 'Chạy Toàn Bộ 6 Pha' để hệ thống lần lượt quét tệp khách, lọc bình luận, đẩy vào CRM và xếp lịch chăm sóc 1→3→14→30 ngày.",
        detailEn:
          "Pick your funnel objective and click Run All 6 Phases to hunt leads, extract comments, enrich CRM, and queue drip messages.",
      },
      {
        id: "au-3",
        titleVi: "Bật/Tắt từng kịch bản và theo dõi Nhật ký thực thi",
        titleEn: "Toggle scenarios and inspect Execution Logs",
        detailVi:
          "Gạt công tắc Bật/Tắt trên từng thẻ kịch bản hoặc bấm 'Chạy thử ngay'. Mọi kết quả (số view chuyển tiếp, số lời mời đã gửi, thời gian giãn cách) đều ghi rõ trong khung Nhật ký bên dưới.",
        detailEn:
          "Toggle individual scenario switches or click Run Now; every step logs exact timestamps and outcomes below.",
      },
      {
        id: "au-4",
        titleVi: "Cấu hình Cron 24/7, Auto-Bank & Đẩy vận đơn GHTK/GHN",
        titleEn: "Configure 24/7 Cron, Auto-Bank & Carrier Sync",
        detailVi:
          "Vào tab 'Cron 24/7 & Bank' để bật luật Nếu-Thì (VD: Khi khách chuyển khoản SePay/Casso đúng mã đơn → tự đổi trạng thái Đã thu tiền & gửi tin nhắn cảm ơn Zalo/Telegram).",
        detailEn:
          "Set up If-This-Then-That rules for bank webhook reconciliation, shipping carrier pushes, and evening CEO summaries.",
      },
    ],
    subFeatures: [
      {
        id: "au-sf-ff",
        nameVi: "Toàn trình 1-Chạm (Full-Funnel Orchestrator)",
        nameEn: "1-Click Full-Funnel Orchestrator",
        targetSection: "automation",
        targetSubTab: "full-funnel",
        summaryVi: "Gộp 6 bước Săn khách → Lọc comment → Tạo bài → Chăm sóc nhỏ giọt thành 1 quy trình khép kín.",
        summaryEn: "Unifies prospecting, comment mining, content, and drip care.",
        howToUseVi: "Chọn ngành hàng hoặc sản phẩm trọng tâm → Bấm 'Chạy Toàn Trình' → Xem kết quả đổ trực tiếp sang CRM & Lịch đăng.",
        howToUseEn: "Select your target product and run the 6-phase pipeline directly into CRM and Scheduler.",
      },
      {
        id: "au-sf-growth",
        nameVi: "Tự động Phát triển MXH & Đồng hồ 24/7",
        nameEn: "Social Growth Autopilot & 24/7 Clock",
        targetSection: "automation",
        targetSubTab: "growth",
        summaryVi: "Tự lấp đầy lịch đăng 7 ngày cho tất cả Fanpage vệ tinh và nhắc xin đánh giá 5 sao sau 3 ngày nhận hàng.",
        summaryEn: "Auto-fills 7-day schedules across satellite pages and triggers +3 day review requests.",
        howToUseVi: "Mở tab 'Tăng trưởng MXH' → Chọn Fanpage đích → Bấm 'Lấp lịch 7 ngày tự động'.",
        howToUseEn: "Open Growth tab, select target pages, and auto-fill the weekly calendar.",
      },
      {
        id: "au-sf-antiban",
        nameVi: "Lá chắn Anti-Ban giãn cách 45–165 giây",
        nameEn: "Human-Like Anti-Ban Guardrail",
        targetSection: "security-cloud",
        summaryVi: "Tự giới hạn số lượt tương tác/giờ, chèn thời gian nghỉ ngẫu nhiên và tự đổi câu chữ (Spin text) tránh bị khóa Fanpage.",
        summaryEn: "Enforces hourly caps, randomized delays, and text spinning to keep accounts safe.",
        howToUseVi: "Điều chỉnh ngưỡng an toàn chi tiết trong phân hệ 'Bảo mật & Tích hợp' → Mục Anti-Ban.",
        howToUseEn: "Tune hourly limits and random delay windows in Security & Cloud.",
      },
    ],
    proTipsVi: [
      "Luôn để chế độ giãn cách ngẫu nhiên tối thiểu 45–165 giây khi chạy kéo view chéo sang nhiều Fanpage cùng lúc.",
      "Tạo sẵn 2–3 Fanpage vệ tinh cùng tệp khách hàng để bài đăng chính luôn nhận được tương tác mồi tự nhiên trong 15 phút đầu.",
    ],
    proTipsEn: [
      "Keep random spacing at 45–165s whenever cross-sharing across multiple pages.",
      "Maintain 2–3 niche satellite fanpages to seed early engagement organically.",
    ],
    warningsVi: [
      "Không nên tắt Lá chắn Anti-Ban hoặc đặt giới hạn tương tác vượt quá 60 hành động/giờ đối với Fanpage mới tạo dưới 30 ngày.",
    ],
  },

  {
    id: "ai-studio",
    order: 4,
    groupId: "content",
    groupVi: "Sáng tạo & Đăng bài",
    groupEn: "Create & Publish",
    titleVi: "Studio Nội dung AI 0đ, Persona, Teleprompter & Thiết kế Card QR",
    titleEn: "0-Cost Local AI Studio, Brand Persona, Teleprompter & Visual Card Designer",
    shortTitleVi: "4. AI Studio & Media",
    shortTitleEn: "4. AI Studio & Media",
    summaryVi:
      "Viết bài đa nền tảng (Facebook, TikTok, Instagram, Zalo), kịch bản video ngắn, máy nhắc chữ Livestream, thiết kế ảnh Card thương hiệu kèm QR mà không tốn tiền thuê Canva hay API AI.",
    summaryEn:
      "Generate multi-platform copy, short video scripts, live teleprompter cues, and PNG brand cards with QR codes offline at $0 cost.",
    rolesVi: "Admin · Quản lý · Nội dung (Editor)",
    rolesEn: "Admin · Manager · Editor",
    readMinutes: 5,
    targetSection: "ai-studio",
    keywords:
      "ai studio 0d noi bo khong can api gemini persona tinh cach thuong hieu video ngan livestream teleprompter brand card qr png",
    purposeVi:
      "Giúp 1 nhân sự nội dung làm việc bằng cả team 3 người: từ phân tích trend, viết bài đúng giọng thương hiệu, tạo ảnh truyền thông đến chuẩn bị kịch bản livestream.",
    purposeEn:
      "Multiplies content team output with brand-consistent copywriting, trend radar, live teleprompter, and instant PNG graphic cards.",
    steps: [
      {
        id: "ai-1",
        titleVi: "Thiết lập Hồ sơ Giọng điệu Thương hiệu (Persona DNA)",
        titleEn: "Define your Brand Persona DNA",
        detailVi:
          "Ở cột Persona, nhập tên thương hiệu, phong cách nói chuyện (VD: gần gũi, chuyên gia rang xay, hài hước), khách hàng mục tiêu và từ khóa cấm. Mọi bài AI viết ra sẽ luôn giữ đúng một chất giọng thống nhất.",
        detailEn:
          "Configure brand name, tone of voice, audience, and keywords so every generated asset stays on-brand.",
      },
      {
        id: "ai-2",
        titleVi: "Chọn chủ đề & bấm 'Phân tích & Tạo trọn bộ nội dung'",
        titleEn: "Enter a topic and generate the full multi-channel pack",
        detailVi:
          "Gõ chủ đề sản phẩm hoặc chọn nhanh từ danh sách Trend Radar → Chọn mục tiêu (Kéo view / Chốt đơn / Tuyển sỉ) → Bấm tạo. Chế độ 'Nội bộ 0đ' chạy tức thì kể cả khi mất mạng; bật 'Gemini Cloud' nếu muốn phân tích sâu hơn.",
        detailEn:
          "Type a topic or click a Trend Radar card, select your goal, and generate posts, short video scripts, and photo series in seconds.",
      },
      {
        id: "ai-3",
        titleVi: "Đưa thẳng bài ưng ý sang Lịch đăng chỉ bằng 1 nút",
        titleEn: "Push finished posts straight to Scheduler",
        detailVi:
          "Sau khi kiểm tra và chỉnh sửa nhẹ bài viết, bấm 'Đưa vào lịch đăng' ở góc thẻ bài viết để đẩy thẳng sang phân hệ Lịch đăng & Fanpage.",
        detailEn:
          "Review, tweak if needed, and click 'Schedule Post' to send it straight into the weekly queue.",
      },
      {
        id: "ai-4",
        titleVi: "Tạo ảnh Card bán hàng kèm mã QR & dùng Teleprompter khi Live",
        titleEn: "Design QR Brand Cards & run Live Teleprompter",
        detailVi:
          "Mở tab 'Ảnh Card & QR' để xuất file PNG chuẩn 1:1 hoặc 4:5 (có sẵn logo, giá bán, mã QR tự đặt hàng). Mở tab 'Live & Teleprompter' để chạy chữ tự động toàn màn hình khi livestream TikTok/Facebook.",
        detailEn:
          "Use Brand Card Designer for 1:1 or 4:5 PNG exports with QR codes, and Teleprompter mode for smooth 30-45 min livestreams.",
      },
    ],
    subFeatures: [
      {
        id: "ai-sf-card",
        nameVi: "Thiết kế Ảnh Card & Mã QR (Thay thế Canva)",
        nameEn: "Brand Visual Card & QR Designer",
        targetSection: "ai-studio",
        targetSubTab: "brand-card",
        summaryVi: "Tự phối màu thương hiệu, chèn tiêu đề, giá bán và mã QR dẫn thẳng về cổng đặt hàng, tải PNG nét căng.",
        summaryEn: "Build on-brand 1:1 / 4:5 promotional graphics with live QR codes.",
        howToUseVi: "Chọn khổ ảnh (Vuông 1:1 cho Facebook / Dọc 4:5 cho IG & TikTok) → Nhập dòng tiêu đề & giá → Bấm 'Tải ảnh PNG'.",
        howToUseEn: "Choose aspect ratio, edit headline and price, then download the PNG.",
      },
      {
        id: "ai-sf-tele",
        nameVi: "Kịch bản Livestream & Máy chạy chữ Teleprompter",
        nameEn: "Livestream Script & Teleprompter",
        targetSection: "ai-studio",
        targetSubTab: "teleprompter",
        summaryVi: "Chia khung 30–45 phút thành từng nhịp (Mở đầu kéo mắt → Demo → Mini-game → Chốt deal) và chạy chữ cỡ lớn chống quên lời.",
        summaryEn: "Structured 30-45 min live run-of-show with adjustable scroll-speed teleprompter.",
        howToUseVi: "Chọn sản phẩm live → Bấm 'Tạo kịch bản' → Bấm 'Chạy chữ toàn màn hình', chỉnh tốc độ cuộn và cỡ chữ theo ý muốn.",
        howToUseEn: "Pick a product, generate the timed script, and launch fullscreen scrolling mode.",
      },
      {
        id: "ai-sf-video-6modes",
        nameVi: "Tạo Video AI 6 Chế Độ (Từ ảnh, video của tôi)",
        nameEn: "6-Mode AI Video Studio (From Photos & Videos)",
        targetSection: "ai-studio",
        targetSubTab: "video-studio",
        summaryVi: "Đầy đủ 6 chế độ: (1) Tạo video với ảnh tải lên, (2) Thêm giọng đọc & phụ đề cho video tải lên, (3) Clip AI chuyển động từ ảnh tĩnh, (4) Cắt clip từ video dài, (5) Việt hoá video nước ngoài có che phụ đề gốc, (6) Trộn clip hàng loạt Hook × Sản phẩm × CTA — kèm 5 mẫu bán hàng/Tết.",
        summaryEn: "All 6 browser-side video rendering modes exporting HD WebM videos with sales/Tet overlays and automatic Trial watermark removal on paid tiers.",
        howToUseVi: "Mở Studio Nội dung → Tab 'Tạo Video AI (6 Chế độ)' → Chọn 1 trong 6 thẻ hình ảnh → Tải ảnh/video & chọn mẫu đồ họa → Bấm 'Xuất Video ngay' rồi tải về hoặc đẩy thẳng Lịch đăng.",
        howToUseEn: "Open AI Studio → AI Video Studio (6 Modes), select a card, configure media/overlays, and render immediately.",
      },
      {
        id: "ai-sf-voice-remix",
        nameVi: "Phòng Thu Voice AI, Chuẩn Hóa Dấu Câu, Trộn 27 Kịch Bản & Series Drama",
        nameEn: "Voice AI Studio, 27-Variant Script Remix & Series Drama",
        targetSection: "ai-studio",
        targetSubTab: "voice-remix",
        summaryVi: "Tự động phân bổ dấu câu ngắt nghỉ tiếng Việt cho giọng AI đọc truyền cảm, xuất file phụ đề .SRT, trộn 3×3×3 = 27 biến thể kịch bản bán hàng và viết dàn ý Series Drama khóa đồng nhất nhân vật qua từng tập.",
        summaryEn: "Auto-formats Vietnamese cadence/punctuation for TTS, exports SRT, mixes 27 Hook×Body×CTA scripts, and locks character identity across multi-episode drama series.",
        howToUseVi: "Mở Studio Nội dung → Tab 'Voice AI · Trộn 27 Kịch bản · Drama' → Dán kịch bản rồi bấm 'Chuẩn hóa dấu câu 1-chạm' hoặc chuyển sang tab Trộn 27 biến thể / Series Drama.",
        howToUseEn: "Open AI Studio → Voice AI & Script Remix to optimize punctuation, preview voices, or generate 27 script variants.",
      },
    ],
    proTipsVi: [
      "Nếu không muốn tốn phí API hàng tháng, hãy luôn giữ công tắc ở chế độ 'Nội bộ (0đ · No Gemini)' — thuật toán nội bộ đã tối ưu sẵn khung viết bài bán hàng tiếng Việt chuẩn AIDA & PAS.",
    ],
    proTipsEn: [
      "Keep the engine on '$0 Local Mode' for zero recurring API bills with instant offline Vietnamese copy templates.",
    ],
  },

  {
    id: "scheduler-connections",
    order: 5,
    groupId: "content",
    groupVi: "Sáng tạo & Đăng bài",
    groupEn: "Create & Publish",
    titleVi: "Lịch đăng Tuần, A/B Test, Tái chế Evergreen & Kết nối MXH",
    titleEn: "Weekly Scheduler, A/B Headline Lab, Evergreen Recycle & Social Connections",
    shortTitleVi: "5. Lịch đăng & Kết nối MXH",
    shortTitleEn: "5. Scheduler & Connections",
    summaryVi:
      "Quản lý toàn bộ Fanpage, kéo thả lịch đăng theo tuần, thử nghiệm tiêu đề A/B, tự tái chế bài tương tác cao, đồng bộ Google Sheets và gắn kết nối đa mạng xã hội.",
    summaryEn:
      "Manage fanpages, weekly calendar posts, A/B title testing, evergreen recycling, Google Sheets sync, and multi-channel webhook connections.",
    rolesVi: "Admin · Quản lý · Nội dung (Editor)",
    rolesEn: "Admin · Manager · Editor",
    readMinutes: 4,
    targetSection: "scheduler",
    keywords:
      "lich dang tuan fanpage ab test tieu de evergreen tai che bai mua vu le tet google sheets ket noi mxh facebook tiktok youtube zalo oa webhook make n8n",
    purposeVi:
      "Giúp bài đăng lên đều đặn vào đúng khung giờ vàng mỗi ngày, kết nối linh hoạt cả Facebook, TikTok, Instagram, YouTube, Zalo OA qua Webhook Make/n8n/Zapier hoặc API chính thức.",
    purposeEn:
      "Ensures consistent golden-hour publishing across all social networks with structured approval and webhook/API integrations.",
    steps: [
      {
        id: "sc-1",
        titleVi: "Kết nối các trang MXH trong mục 'Kết nối MXH'",
        titleEn: "Link channels inside 'Social Connections'",
        detailVi:
          "Mở phân hệ 'Kết nối MXH' → Chọn nền tảng (Facebook Fanpage, TikTok, Instagram, YouTube, Zalo OA) → Dán Link trang, Token hoặc Webhook Make/n8n/Zapier → Bấm 'Ping kiểm thử' để xác nhận kết nối xanh.",
        detailEn:
          "Open Social Connections, add your page URLs and Make/n8n/Zapier webhooks or tokens, and run Ping Test.",
      },
      {
        id: "sc-2",
        titleVi: "Lên lịch bài trên Bảng Lịch Tuần (Weekly Calendar)",
        titleEn: "Plan posts on the Weekly Calendar Board",
        detailVi:
          "Vào 'Lịch đăng & Fanpage' → Tab 'Lịch đăng'. Xem toàn bộ bài theo từng ngày trong tuần, bấm 'Thêm lịch đăng' hoặc đổi ngày giờ trực tiếp. Bạn có thể bật tùy chọn 'Kéo view chéo' để tự chia sẻ sang các Fanpage vệ tinh.",
        detailEn:
          "View and schedule posts across the 7-day grid, reschedule dates, and enable cross-fanpage sharing.",
      },
      {
        id: "sc-3",
        titleVi: "Nhân bản hiệu quả bằng Mùa vụ, A/B Lab & Tái chế Evergreen",
        titleEn: "Multiply reach with Seasonal, A/B Lab & Evergreen Recycle",
        detailVi:
          "Dùng tab 'Mùa vụ' để sinh chuỗi 4 bài cho Tết, 8/3, Trung Thu, 20/10; dùng 'A/B Lab' tạo 3 tiêu đề gắn UTM đo bài thắng; dùng 'Evergreen' để tự đổi góc nhìn những bài từng nổ view và xếp lại sau 30 ngày.",
        detailEn:
          "Generate seasonal 4-post arcs, test 3 UTM headline variants, and automatically recycle top-performing evergreen posts.",
      },
      {
        id: "sc-4",
        titleVi: "Đồng bộ lịch đăng với Google Sheets",
        titleEn: "Sync schedules with Google Sheets",
        detailVi:
          "Bấm nút 'Google Sheets' trên thanh công cụ Lịch đăng để xuất/nhập bảng lịch bài cho khách hàng hoặc đối tác cùng duyệt dễ dàng.",
        detailEn:
          "Export or import content calendars directly via the Google Sheets Sync dialog.",
      },
    ],
    subFeatures: [
      {
        id: "sc-sf-ab",
        nameVi: "Phòng Thử nghiệm Tiêu đề A/B (A/B Headline Lab)",
        nameEn: "A/B Headline Lab",
        targetSection: "scheduler",
        targetSubTab: "ab-lab",
        summaryVi: "Sinh 3 góc tiêu đề khác nhau kèm mã UTM theo dõi để biết mẫu câu nào kéo nhiều người bấm nhất.",
        summaryEn: "Creates 3 distinct headline hooks with unique UTM tags.",
        howToUseVi: "Nhập sản phẩm/ưu đãi → Bấm sinh 3 biến thể → Đẩy cả 3 vào lịch đăng lệch khung giờ.",
        howToUseEn: "Enter an offer, generate 3 hooks, and schedule across staggered time slots.",
      },
      {
        id: "sc-sf-seasonal",
        nameVi: "Chiến dịch Mùa vụ & Lễ Tết",
        nameEn: "Seasonal Campaigns",
        targetSection: "scheduler",
        targetSubTab: "seasonal",
        summaryVi: "Tự tạo sẵn lịch trình bài viết 4 bước (Nhá hàng → Ra mắt → Bằng chứng xã hội → Đếm ngược chốt đơn) cho mọi dịp lễ lớn.",
        summaryEn: "4-stage holiday campaign generator (Teaser, Launch, Social Proof, Last Call).",
        howToUseVi: "Chọn dịp lễ sắp tới → Bấm 'Sinh chuỗi 4 bài' → Duyệt đưa vào lịch đăng.",
        howToUseEn: "Select an upcoming holiday and generate the 4-post sequence in one click.",
      },
    ],
    proTipsVi: [
      "Nếu bạn có nhân viên nội dung (vai trò Editor), bài họ tạo sẽ vào trạng thái 'Chờ duyệt' để Admin/Quản lý kiểm tra tại mục Admin CMS → Phê duyệt nội dung trước khi đăng chính thức.",
    ],
    proTipsEn: [
      "Posts drafted by Editors automatically enter Pending Approval so Managers/Admins can review before publishing.",
    ],
  },

  {
    id: "crm-orders-portals",
    order: 6,
    groupId: "sales",
    groupVi: "Bán hàng, CRM & Xưởng",
    groupEn: "Sales, CRM & Fulfillment",
    titleVi: "CRM, Hộp thư Đa kênh, Sổ Đơn VietQR & 3 Cổng Đặt Hàng Công Khai",
    titleEn: "CRM, Unified Inbox, VietQR Orders & 3 Public Storefront Portals",
    shortTitleVi: "6. CRM, Đơn VietQR & Cổng",
    shortTitleEn: "6. CRM, Orders & Portals",
    summaryVi:
      "Chốt đơn siêu tốc qua Hộp thư /Macros, quét ẩn SĐT chống cướp khách, tạo mã VietQR thu tiền tự động, gạch nợ bằng SMS ngân hàng, in tem K80 và mở 3 link công khai cho khách tự đặt.",
    summaryEn:
      "Close orders fast with /Macros inbox, auto-hide phone comments, dynamic VietQR invoices, bank SMS reconciliation, QR labels, and 3 public portals.",
    rolesVi: "Admin · Quản lý (Manager)",
    rolesEn: "Admin · Manager",
    readMinutes: 6,
    targetSection: "network-crm",
    targetSubTab: "orders",
    keywords:
      "crm hop thu inbox macro an sdt vietqr gach no sms sao ke nhap don zalo excel tem qr k80 cong tu dat hang mini catalog tra cuu don track",
    purposeVi:
      "Gom trọn quy trình bán hàng từ lúc khách bình luận/nhắn tin đến khi ra đơn, thu tiền ngân hàng, in tem vận chuyển và cho khách tự đặt lại qua QR dán trên bao bì.",
    purposeEn:
      "Connects every step from comment/DM inquiry to VietQR payment, bank matching, label printing, and QR customer reordering.",
    steps: [
      {
        id: "cr-1",
        titleVi: "Trả lời nhanh đa kênh bằng phím tắt /Macros trong Hộp thư",
        titleEn: "Reply faster with /Macros in Unified Inbox",
        detailVi:
          "Vào 'CRM, Chốt Đơn & Báo Giá' → Tab 'Hộp thư'. Khi khách hỏi giá, chỉ cần gõ /gia-si, /mau-thu, /qua-tet hoặc bấm mẫu trả lời sẵn. Hệ thống tự lọc SĐT từ bình luận và cảnh báo Hot Lead qua Telegram/Zalo.",
        detailEn:
          "Type /gia-si or /mau-thu in Unified Inbox for instant canned replies while comment lead scanning captures phone numbers automatically.",
      },
      {
        id: "cr-2",
        titleVi: "Tạo đơn mới, nhập hàng loạt từ Zalo/Excel và tạo mã VietQR",
        titleEn: "Create orders, bulk-import Zalo/Excel, and issue VietQR",
        detailVi:
          "Mở tab 'Sổ Đơn & Tem'. Bạn có thể bấm '+ Tạo đơn' từng cái, hoặc bấm 'Nhập đơn loạt (Zalo/Excel)' để dán hàng chục dòng chốt đơn cùng lúc. Mỗi đơn tự sinh mã VietQR đúng số tiền & nội dung chuyển khoản.",
        detailEn:
          "Create single orders or paste bulk Zalo messages/Excel sheets; every order auto-generates an exact-amount VietQR code.",
      },
      {
        id: "cr-3",
        titleVi: "Gạch nợ tự động bằng tin nhắn SMS / Sao kê ngân hàng",
        titleEn: "Auto-reconcile payments from Bank SMS / Statements",
        detailVi:
          "Trong tab Sổ Đơn, bấm 'Gạch nợ Bank SMS' → Dán đoạn tin nhắn biến động số dư VCB/TCB/MB/ACB → Hệ thống tự khớp mã đơn và đánh dấu 'Đã thu tiền' hàng loạt trong 2 giây.",
        detailEn:
          "Paste bank balance SMS alerts to automatically match order codes and mark them Paid.",
      },
      {
        id: "cr-4",
        titleVi: "Chia sẻ 3 Cổng công khai lên Bio TikTok, Facebook & Bao bì",
        titleEn: "Share 3 Public Customer Portals on Bio Links & Packaging",
        detailVi:
          "Sao chép 3 đường link công khai gắn vào Bio và mã QR trên sản phẩm: (1) ?order=1 Cổng Khách Tự Đặt Hàng & Quét VietQR, (2) ?catalog=1 Mini-Catalog Bio Link, (3) ?track=1 Cổng Tra Cứu Đơn Hàng & Lô Sản Xuất.",
        detailEn:
          "Share ?order=1 (Self-Order), ?catalog=1 (Bio Mini-Catalog), and ?track=1 (Order & Batch Tracker) publicly with customers.",
      },
    ],
    subFeatures: [
      {
        id: "cr-sf-inbox",
        nameVi: "Hộp thư Đa kênh & Quét Comment ẩn SĐT",
        nameEn: "Unified Inbox & Comment Lead Scanner",
        targetSection: "network-crm",
        targetSubTab: "inbox",
        summaryVi: "Gộp tin nhắn bán hàng, gõ /Macros trả lời trong 1 giây và tự động lưu khách mới vào danh bạ CRM.",
        summaryEn: "Centralized sales inbox with /Macros and automatic CRM capture.",
        howToUseVi: "Mở tab 'Hộp thư' → Chọn hội thoại → Gõ dấu / để chọn mẫu câu → Bấm 'Tạo đơn nhanh' ngay góc phải.",
        howToUseEn: "Select a conversation, type / for macros, and convert to an order in one click.",
      },
      {
        id: "cr-sf-portals",
        nameVi: "Bộ 3 Cổng Công Khai (?order=1 · ?catalog=1 · ?track=1) + Quiz & Brew Timer",
        nameEn: "3 Public Storefront Portals + Taste Quiz & Brew Timer",
        summaryVi: "Khách không cần đăng nhập vẫn xem được bảng giá, tự đặt đơn có mã VietQR, tra cứu tiến độ đơn hàng, làm trắc nghiệm gu vị giác (?quiz=1) và bấm giờ pha chế (?brew=1).",
        summaryEn: "Zero-login customer portals for ordering, tracking, taste quiz, and brew guidance.",
        howToUseVi: "Mở nhanh bất kỳ cổng nào qua Ctrl + K hoặc copy link gắn trực tiếp lên trang bán hàng, bao bì QR.",
        howToUseEn: "Launch any portal via Ctrl + K and copy its public URL to your social bio or product QR sticker.",
      },
      {
        id: "cr-sf-daily-tasks",
        nameVi: "Bảng Việc Cần Làm Hôm Nay cho Sale & Nhắc Sinh Nhật VIP",
        nameEn: "Daily Sales Checklist & VIP Birthday Queue",
        targetSection: "network-crm",
        targetSubTab: "daily-tasks",
        summaryVi: "Tự động gom đơn chờ thu tiền, khách VIP sắp sinh nhật trong 7 ngày (kèm nút sao chép lời chúc + mã Voucher đang chạy) và lịch chăm khách cần đặt lại.",
        summaryEn: "Auto-aggregates unpaid orders, upcoming VIP birthdays (with 1-click wish + voucher copy), reorder follow-ups, and custom tasks.",
        howToUseVi: "Vào CRM & Báo Giá → Tab 'Việc Sale hôm nay' mỗi đầu ca sáng để xử lý sạch hàng đợi và thêm ghi chú việc riêng.",
        howToUseEn: "Open Network & CRM → Daily Tasks every morning to work through pending collections, birthdays, and custom follow-ups.",
      },
      {
        id: "cr-sf-vouchers-loyalty",
        nameVi: "Mã Giảm Giá (Voucher) & Tích Điểm Hạng Khách VIP",
        nameEn: "Promo Vouchers & VIP Loyalty Tiers",
        targetSection: "network-crm",
        targetSubTab: "vouchers-loyalty",
        summaryVi: "Tạo mã giảm theo %, giảm tiền mặt hoặc Freeship áp dụng trực tiếp trên Cổng Tự Đặt Hàng (?order=1), kết hợp tự động tích điểm 10.000đ = 1 điểm (4 hạng Member → Silver → Gold → Diamond).",
        summaryEn: "Create %, fixed VND, or free-shipping codes usable on ?order=1, paired with automatic 4-tier loyalty point tracking.",
        howToUseVi: "Vào CRM & Báo Giá → Tab 'Voucher & VIP' để tạo mã mới, bật/tắt mã, cộng/đổi điểm thưởng hoặc lưu ngày sinh nhật khách.",
        howToUseEn: "Open Network & CRM → Vouchers & VIP to manage promo codes, adjust points, and record customer birthdays.",
      },
      {
        id: "cr-sf-batch-thermal",
        nameVi: "In Hàng Loạt Phiếu Giao Hàng Nhiệt K80 & A6",
        nameEn: "Batch Thermal Print (K80 / A6)",
        targetSection: "network-crm",
        targetSubTab: "orders",
        summaryVi: "In liên tục nhiều đơn hàng đã chọn ra máy in nhiệt K80 (bill bán hàng) hoặc A6 (tem vận đơn), tự chèn Logo White-Label, mã vạch SVG, mã VietQR (nếu chưa thanh toán) và QR tra cứu ?track=1.",
        summaryEn: "Continuously print selected orders in K80 receipt or A6 shipping label layouts with White-Label logo, barcode, VietQR, and tracking QR.",
        howToUseVi: "Vào CRM & Báo Giá → Sổ Đơn → Tích chọn các đơn cần in (hoặc để trống để in đơn đang lọc) → Bấm 'In nhiệt K80 loạt' hoặc 'In phiếu A6 loạt'.",
        howToUseEn: "In Orders tab, select orders and click Batch K80 or Batch A6 Thermal Print.",
      },
    ],
    proTipsVi: [
      "Dán mã QR dẫn tới link ?order=1 kèm mã sản phẩm lên túi/hộp hàng — khách dùng hết chỉ cần giơ điện thoại quét là tự đặt lại không cần nhắn tin hỏi giá.",
      "Dùng tính năng 'Đối soát Công nợ Sỉ' trong Sổ Đơn để gom tất cả đơn chưa thanh toán của 1 khách sỉ thành 1 file PDF kèm duy nhất 1 mã VietQR tổng gửi qua Zalo.",
    ],
    proTipsEn: [
      "Print ?order=1 QR stickers on product packaging for 1-scan repeat purchases.",
      "Use B2B Aging Statement to merge unpaid wholesale invoices into one PDF with a single VietQR code.",
    ],
  },

  {
    id: "b2b-roastery-affiliates",
    order: 7,
    groupId: "sales",
    groupVi: "Bán hàng, CRM & Xưởng",
    groupEn: "Sales, CRM & Fulfillment",
    titleVi: "Bán sỉ B2B Kanban, Báo giá PDF, COGS, App Xưởng Mobile & CTV",
    titleEn: "B2B Kanban, PDF Quotes, COGS Calculator, Mobile Staff Mode & Affiliates",
    shortTitleVi: "7. Sỉ B2B, Xưởng & CTV",
    shortTitleEn: "7. B2B, Staff & Affiliates",
    summaryVi:
      "Quản lý chuỗi chốt khách sỉ B2B 5 bước, xuất báo giá PDF chuẩn có VAT, tính giá vốn COGS/lãi từng ly, vận hành xưởng trên điện thoại (ẩn doanh thu) và tính hoa hồng CTV tự động.",
    summaryEn:
      "Run a 5-stage B2B pipeline, export PDF quotes, compute COGS/cafe margins, equip fulfillment staff with revenue-hidden mobile mode, and track affiliate commissions.",
    rolesVi: "Admin · Quản lý · Nhân viên Xưởng (chỉ xem App Xưởng Mobile)",
    rolesEn: "Admin · Manager · Fulfillment Staff (Mobile Mode only)",
    readMinutes: 5,
    targetSection: "network-crm",
    targetSubTab: "kanban",
    keywords:
      "b2b kanban ban si bao gia pdf cogs gia von loi nhuan mo quan xuong rang mobile staff an doanh thu dinh ky bom kho nhan xanh ctv affiliate hoa hong tai dat",
    purposeVi:
      "Tối ưu mảng khách sỉ doanh thu lớn, kiểm soát chặt biên lợi nhuận thực tế (trừ hao hụt sản xuất, bao bì, hoa hồng CTV) và tách biệt hoàn toàn màn hình sản xuất của nhân viên xưởng.",
    purposeEn:
      "Scales recurring wholesale revenue while protecting true net margins and isolating fulfillment screens from financial data.",
    steps: [
      {
        id: "b2b-1",
        titleVi: "Kéo thả khách sỉ qua 5 chặng trên bảng B2B Kanban",
        titleEn: "Track wholesale leads across the 5-stage B2B Kanban",
        detailVi:
          "Vào 'CRM & Báo Giá' → Tab 'Pipeline Sỉ B2B'. Theo dõi khách từ Mới tiếp cận → Gửi mẫu thử → Báo giá → Đã chốt sỉ → Nhắc tái đặt chu kỳ 14–21 ngày.",
        detailEn:
          "Move B2B accounts from New Lead through Sample Sent, Quoted, Closed Won, and 14-21 day Reorder Alerts.",
      },
      {
        id: "b2b-2",
        titleVi: "Tính giá vốn COGS & Xuất Bảng Báo Giá PDF gửi Zalo",
        titleEn: "Compute COGS & Export B2B Quotation PDF",
        detailVi:
          "Mở tab 'Kho & PDF' → Nhập giá nguyên liệu, hao hụt rang 18%, bao bì & chiết khấu sỉ để biết giá bán chuẩn có lãi → Chuyển xuống khung 'Báo giá PDF' chọn sản phẩm, bậc chiết khấu 5–15%, VAT → Bấm 'Xuất Báo giá PDF'.",
        detailEn:
          "Use the COGS Calculator to lock in target margins, then export a branded B2B Quotation PDF ready for Zalo.",
      },
      {
        id: "b2b-3",
        titleVi: "Cài đặt Lịch giao định kỳ & Kho Nguyên liệu (BOM)",
        titleEn: "Automate Recurring Deliveries & Raw Material BOM",
        detailVi:
          "Vào tab 'Định kỳ & Kho BOM' để cài lịch giao lặp lại 7/14/30 ngày cho quán sỉ; hệ thống tự tính lượng nhân xanh cần dùng, trừ kho và xuất phiếu đặt mua hàng (PO PDF) khi sắp hết tồn kho.",
        detailEn:
          "Set 7/14/30-day recurring orders with automatic green-bean BOM deduction and low-stock PO PDF generation.",
      },
      {
        id: "b2b-4",
        titleVi: "Cấp tài khoản 'Xưởng Rang (Roaster)' & Quản lý CTV Affiliate",
        titleEn: "Enable Mobile Roastery Staff Mode & Affiliate Tracking",
        detailVi:
          "Tạo tài khoản vai trò 'Xưởng Rang & Đóng Gói' cho thợ xưởng: khi đăng nhập điện thoại, họ chỉ thấy tổng kg cần rang, nút tích đã xong, in Tem QR và đẩy GHTK — tuyệt đối ẩn toàn bộ doanh thu & lợi nhuận. Vào tab 'CTV & Hoa hồng' để tạo link ?ref= và xuất CSV trả hoa hồng cuối tháng.",
        detailEn:
          "Assign the Roaster role so staff only see batch weights, packing checklists, and shipping labels (zero financial visibility). Manage ?ref= partner links in Affiliates.",
      },
    ],
    subFeatures: [
      {
        id: "b2b-sf-calc",
        nameVi: "Máy tính Lợi nhuận Mở Quán B2B (?calc=1)",
        nameEn: "B2B Cafe Profit Calculator (?calc=1)",
        summaryVi: "Công cụ chốt sale chủ quán cực mạnh: nhập giá bán ly, công thức gram, tiền mặt bằng → tính ngay lãi/ly và số ngày hòa vốn, xuất PDF gửi khách.",
        summaryEn: "Calculates per-cup cost, break-even days, and wholesale discount savings as a shareable PDF.",
        howToUseVi: "Mở qua Ctrl + K → Gõ 'Máy tính mở quán' hoặc gửi link ?calc=1 trực tiếp cho chủ quán tự tính.",
        howToUseEn: "Open via Ctrl + K or share the ?calc=1 link with prospective cafe owners.",
      },
      {
        id: "b2b-sf-aff",
        nameVi: "Hệ thống CTV, Barista & Link Giới thiệu (?ref=)",
        nameEn: "Affiliates & Referral Links (?ref=)",
        targetSection: "network-crm",
        targetSubTab: "affiliates",
        summaryVi: "Tự sinh link & mã QR riêng cho từng CTV/Barista, tự ghi nhận đơn hàng qua link và tổng hợp bảng đối soát hoa hồng CSV.",
        summaryEn: "Generates unique partner links/QRs and compiles monthly commission payouts.",
        howToUseVi: "Mở tab 'CTV & Hoa hồng' → Thêm tên & % hoa hồng → Copy link/QR gửi đối tác.",
        howToUseEn: "Add a partner, set commission percentage, and share their referral link or QR.",
      },
    ],
    proTipsVi: [
      "Mỗi sáng kiểm tra bảng 'Hàng đợi Chăm sóc & Dự báo Tái đặt' để nhắn hỏi thăm đúng những khách sắp dùng hết hàng — tỷ lệ chốt đơn lại thường cao gấp 3 lần tìm khách mới.",
    ],
    proTipsEn: [
      "Check the Reorder Forecast Queue every morning to message customers right before they run out.",
    ],
  },

  {
    id: "analytics-reports",
    order: 8,
    groupId: "sales",
    groupVi: "Bán hàng, CRM & Xưởng",
    groupEn: "Sales, CRM & Fulfillment",
    titleVi: "Phân tích Tăng trưởng, Tính ROI & Xuất Báo cáo Word · Excel · PDF",
    titleEn: "Growth Analytics, ROI Calculator & Word / Excel / PDF Executive Reports",
    shortTitleVi: "8. Phân tích & Báo cáo",
    shortTitleEn: "8. Analytics & Exports",
    summaryVi:
      "Đo hiệu quả từng kênh bán hàng, tính chính xác số tiền quảng cáo tiết kiệm được nhờ kéo view tự nhiên và xuất trọn bộ báo cáo CEO chuẩn Word (.doc), Excel (.xlsx), PDF hoàn toàn 0đ offline.",
    summaryEn:
      "Measure channel ROI, calculate organic ad-spend savings, and generate offline Word (.doc), multi-sheet Excel (.xlsx), and PDF CEO reports.",
    rolesVi: "Admin · Quản lý · Chỉ xem (Viewer)",
    rolesEn: "Admin · Manager · Viewer",
    readMinutes: 3,
    targetSection: "analytics",
    keywords: "phan tich roi bao cao word doc excel xlsx pdf doanh thu lai rong ke toan cong no cpm",
    purposeVi:
      "Biến toàn bộ dữ liệu vận hành trong tháng thành báo cáo điều hành chuyên nghiệp chỉ với 1 cú click để họp ban giám đốc, gửi kế toán hoặc báo cáo đối tác.",
    purposeEn:
      "Transforms monthly operational metrics into board-ready Word, multi-sheet Excel, and PDF reports in one click.",
    steps: [
      {
        id: "an-1",
        titleVi: "Xem phân bổ hiệu suất từng nền tảng & khung giờ vàng",
        titleEn: "Inspect platform breakdown & hourly engagement peaks",
        detailVi:
          "Vào phân hệ 'Phân tích & ROI' để xem tỷ trọng tương tác giữa Facebook, TikTok, Instagram, YouTube và biết khung giờ nào khách hoạt động mạnh nhất.",
        detailEn:
          "Compare reach across platforms and identify peak audience hours for smarter scheduling.",
      },
      {
        id: "an-2",
        titleVi: "Dùng Bảng tính ROI & Tiền quảng cáo tiết kiệm",
        titleEn: "Calculate ROI & Organic Ad-Spend Savings",
        detailVi:
          "Nhập mức chi phí CPM quảng cáo trung bình ngành của bạn để hệ thống quy đổi tổng lượt tiếp cận tự nhiên thành số tiền quảng cáo tiết kiệm được mỗi tháng.",
        detailEn:
          "Adjust benchmark CPM rates to quantify monthly ad spend saved through organic cross-view growth.",
      },
      {
        id: "an-3",
        titleVi: "Xuất Báo cáo CEO bằng 3 định dạng: Word · Excel · PDF",
        titleEn: "Export CEO Reports in Word, Excel & PDF",
        detailVi:
          "Nhấn Ctrl + K hoặc dùng nút xuất báo cáo ngay trên màn hình: File Word (.doc A4 chuẩn tiếng Việt có dấu) để trình ký/họp; File Excel (.xlsx 4 sheet: TongQuan_CEO, SoDonHang, KhachVIP, HoaHong_CTV) cho kế toán; File PDF để gửi nhanh qua Zalo.",
        detailEn:
          "Download UTF-8 A4 Word reports, 4-sheet Excel accounting ledgers, or instant PDF summaries offline.",
      },
    ],
    subFeatures: [
      {
        id: "an-sf-excel",
        nameVi: "Sổ Kế toán Đa Sheet (.XLSX)",
        nameEn: "Multi-Sheet Excel Accounting Ledger (.XLSX)",
        targetSection: "analytics",
        summaryVi: "Tự tách 4 trang tính gọn gàng: Tổng quan CEO, Sổ Đơn Hàng (có giá vốn & lãi ròng), Khách VIP và Hoa hồng CTV.",
        summaryEn: "Exports 4 clean worksheets covering Executive KPIs, Orders, VIPs, and Affiliate Commissions.",
        howToUseVi: "Mở Ctrl + K → Chọn 'Xuất Sổ Kế Toán & Công Nợ Đa Sheet (.XLSX)'.",
        howToUseEn: "Open Ctrl + K and trigger Multi-Sheet Excel Export.",
      },
      {
        id: "an-sf-mini-pnl",
        nameVi: "Sổ Thu–Chi & Bảng Lãi/Lỗ Thực Tế Theo Kênh (Mini P&L)",
        nameEn: "Cashbook & Real Net Profit Mini P&L Ledger",
        targetSection: "analytics",
        summaryVi: "Tự động nối Doanh thu & Giá vốn COGS từ Sổ Đơn với các khoản chi FB Ads, TikTok Ads, phí ship, bao bì, nhân sự/mặt bằng để ra Lãi ròng thực tế, Biên lãi % và chỉ số ROAS.",
        summaryEn: "Automatically merges Order Revenue & COGS with categorized Ads/OpEx expenses to compute real Net Profit, Margin %, and ROAS.",
        howToUseVi: "Vào Phân tích & ROI → Kéo xuống khu vực 'Sổ Thu–Chi & Bảng Lãi/Lỗ thực tế (Mini P&L)' để thêm khoản chi và bấm 'Xuất P&L Excel (.XLSX)'.",
        howToUseEn: "Open Analytics & ROI → Mini P&L Ledger to record operating expenses and export a 2-sheet Excel P&L workbook.",
      },
    ],
    proTipsVi: [
      "Tất cả file Word, Excel, PDF đều được tạo trực tiếp ngay trên trình duyệt của bạn, không gửi dữ liệu tài chính ra máy chủ bên thứ ba và dùng được ngay cả khi mất Internet.",
    ],
    proTipsEn: [
      "All Word, Excel, and PDF exports run 100% client-side offline for complete financial privacy.",
    ],
  },

  {
    id: "admin-users-saas",
    order: 9,
    groupId: "admin",
    groupVi: "Quản trị & Bảo mật",
    groupEn: "Admin & Security",
    titleVi: "Quản lý User, Phân quyền RBAC, Cấp/Đổi Mật khẩu & Duyệt 7 ngày SaaS",
    titleEn: "User Governance, 5-Role RBAC, Password Reset & 7-Day Trial SaaS Billing",
    shortTitleVi: "9. Admin, User & Duyệt gói",
    shortTitleEn: "9. Admin, Users & Billing",
    summaryVi:
      "Hướng dẫn toàn tập cho Quản trị viên: duyệt tài khoản Google dùng thử 7 ngày, mở gói Starter/Pro/Agency, tự động gia hạn/cắt khi chưa thanh toán, phân quyền 5 vai trò và cấp lại/đổi mật khẩu cho User.",
    summaryEn:
      "Complete Admin guide: approve 7-day Google trials, activate/renew/cutoff SaaS packages, manage 5-role RBAC permissions, and issue or reset user passwords.",
    rolesVi: "Chỉ Quản trị viên (Admin) & Chủ hệ thống",
    rolesEn: "Administrators & System Owner only",
    readMinutes: 6,
    targetSection: "admin-cms",
    targetSubTab: "trial-approvals",
    keywords:
      "admin quan ly user phan quyen rbac 5 vai tro cap lai mat khau doi mat khau duyet 7 ngay dung thu mo goi starter pro agency gia han cat quyen thanh toan license key",
    purposeVi:
      "Trao toàn quyền kiểm soát nhân sự nội bộ lẫn khách hàng thương mại SaaS trong 1 bảng điều khiển tập trung: rõ ràng ai được xem gì, ai còn hạn gói và hỗ trợ đổi mật khẩu chỉ trong 5 giây.",
    purposeEn:
      "Centralizes internal team RBAC, customer trial approvals, automated billing cutoffs, and 1-click credential resets.",
    steps: [
      {
        id: "ad-1",
        titleVi: "Duyệt tài khoản Google dùng thử 7 ngày & Mở gói trả phí",
        titleEn: "Approve 7-Day Google Trials & Activate Paid Packages",
        detailVi:
          "Vào 'Quản lý User & Admin' → Tab 'Duyệt 7 ngày & Gói'. Khi có khách mới đăng ký, Chuông báo đỏ và danh sách hiện trạng thái 'Chờ duyệt'. Bấm 'Duyệt 7 ngày' để mở ngay 7 ngày dùng thử, hoặc bấm 'Mở gói' (Starter / Pro / Agency) khi đã nhận thanh toán chuyển khoản.",
        detailEn:
          "Open 'Trial & Package Approvals' to grant 7-day trials or activate Starter/Pro/Agency subscriptions with 1 click.",
      },
      {
        id: "ad-2",
        titleVi: "Bật Tự động gia hạn & Quét tự cắt khi quá hạn thanh toán",
        titleEn: "Manage Auto-Renew & Unpaid Cutoff Sweeps",
        detailVi:
          "Trên mỗi dòng tài khoản khách hàng, bạn có thể bật/tắt 'Tự gia hạn', bấm 'Đã nhận tiền (+30 ngày)', bấm 'Cắt quyền ngay' hoặc bấm nút 'Quét tự động gia hạn / cắt' ở đầu trang để hệ thống rà soát toàn bộ tài khoản đến hạn.",
        detailEn:
          "Toggle auto-renew, log +30 day payments, cut off unpaid accounts, or run the bulk expiration sweep.",
      },
      {
        id: "ad-3",
        titleVi: "Thêm nhân sự & Phân quyền chi tiết theo 5 vai trò hoặc từng phân hệ",
        titleEn: "Add team members & customize 5-Role or Per-Module RBAC",
        detailVi:
          "Chuyển sang tab 'User & Phân quyền' → Bấm '+ Thêm User'. Chọn loại 'Google ID (Email)' hoặc 'Tài khoản Thành viên (Username + Mật khẩu)', chọn 1 trong 5 vai trò (Admin / Quản lý / Nội dung / Xưởng Rang / Chỉ xem) và có thể tích chọn riêng từng phân hệ trong 9 phân hệ nếu muốn tùy chỉnh.",
        detailEn:
          "Add Google ID or Username/Password users, pick from 5 roles, and optionally customize individual module checkboxes.",
      },
      {
        id: "ad-4",
        titleVi: "Cấp lại / Đổi mật khẩu cho User và sao chép gửi Zalo/Email",
        titleEn: "Issue or Reset User Passwords & Copy Credentials",
        detailVi:
          "Có 2 cách siêu nhanh: (Cách 1) Mở khung 'Cấp lại / Đổi mật khẩu nhanh' ngay trong tab User & Phân quyền; hoặc (Cách 2) Bấm nút 'Đổi MK' màu tím ngay trên dòng của User (có mặt ở cả tab User lẫn tab Duyệt 7 ngày). Bấm 'Tạo MK mạnh' → 'Lưu mật khẩu mới' → Bấm 'Sao chép thông tin đăng nhập' gửi thẳng cho nhân viên/khách qua Zalo.",
        detailEn:
          "Click 'Reset PW' on any user row or use the dedicated Password Reset panel, auto-generate a strong password, save, and copy the ready-to-send credential block.",
      },
    ],
    subFeatures: [
      {
        id: "ad-sf-credits-ratelimit",
        nameVi: "Hệ Thống Credits, Hạn Mức Ngày (Reset 00:00 GMT+7) & CTV Bán SaaS 25–30%",
        nameEn: "Credits, Daily Rate Limiting (00:00 GMT+7) & 25–30% SaaS Affiliate",
        targetSection: "admin-cms",
        targetSubTab: "saas-customers",
        summaryVi: "Quy đổi minh bạch (1 Kịch bản/Voice = 1 credit, 1 Ảnh AI = 2 credits, 1 Video = 5 credits, 1 Clip ảnh AI = 10 credits). Gói Dùng thử giới hạn 2 video có Watermark; gói Starter/Pro/Agency xuất 60–120 video/ngày sạch Watermark & reset 00:00 GMT+7. Admin có thể cộng/trừ Credit và đổi gói cho từng tài khoản.",
        summaryEn: "Transparent credit accounting, daily rate limits resetting at midnight GMT+7, Admin credit adjustments, and 25–30% SaaS partner commission portal.",
        howToUseVi: "Admin vào Quản trị CMS → Khách mua SaaS để cộng/trừ Credit & reset hạn mức ngày. Mọi thành viên có thể vào CRM & Báo Giá → Tab 'CTV Bán SaaS (30%)' để lấy link giới thiệu và rút hoa hồng về VietQR.",
        howToUseEn: "Manage user credit wallets in Admin CMS → SaaS Customers, and share referral links in Network & CRM → SaaS Partner (30%).",
      },
      {
        id: "ad-sf-trial",
        nameVi: "Tab Duyệt 7 ngày & Gói SaaS",
        nameEn: "Trial & SaaS Package Approvals Tab",
        targetSection: "admin-cms",
        targetSubTab: "trial-approvals",
        summaryVi: "Quản lý trọn vòng đời khách dùng thử 7 ngày → nâng gói Starter/Pro/Agency → gia hạn hoặc cắt tự động khi chưa nhận thanh toán.",
        summaryEn: "End-to-end lifecycle control for 7-day trials, paid tiers, auto-renewal, and payment cutoffs.",
        howToUseVi: "Bấm thẳng thông báo trên Chuông Admin hoặc vào Admin CMS → Tab 'Duyệt 7 ngày & Gói'.",
        howToUseEn: "Click any Admin Bell alert or navigate to Admin CMS → Trial & Packages.",
      },
      {
        id: "ad-sf-team",
        nameVi: "Tab User & Phân quyền + Cấp/Đổi Mật khẩu",
        nameEn: "Users, RBAC Matrix & Password Issuance Tab",
        targetSection: "admin-cms",
        targetSubTab: "team",
        summaryVi: "Quản lý thành viên, khóa/mở khóa tài khoản tức thì, cấp mật khẩu dự phòng cho cả tài khoản Google ID và xem ma trận quyền hạn.",
        summaryEn: "Member governance, instant suspend/reactivate, backup passwords for Google IDs, and RBAC matrix.",
        howToUseVi: "Tìm User theo tên/email → Bấm 'Đổi MK', 'Tùy chỉnh phân hệ', 'Khóa' hoặc đổi vai trò ngay trên dòng.",
        howToUseEn: "Search any member to reset password, customize modules, suspend, or change role inline.",
      },
      {
        id: "ad-sf-saas-crm",
        nameVi: "Tab Khách hàng SaaS, Duyệt bài & Nhật ký Hệ thống (Audit Log)",
        nameEn: "SaaS Customers CRM, Content Approval & Audit Logs",
        targetSection: "admin-cms",
        targetSubTab: "saas-customers",
        summaryVi: "Cấp License Key bản quyền, quản lý đại lý 25–30%, duyệt bài viết của Editor và tra cứu toàn bộ lịch sử thao tác nhạy cảm.",
        summaryEn: "Manage software licenses, agency partners, post approvals, and immutable security audit trails.",
        howToUseVi: "Chuyển qua các tab 'Khách hàng SaaS', 'Duyệt bài', 'Nhật ký' ngay trên thanh đầu trang Admin CMS.",
        howToUseEn: "Switch between SaaS Customers, Approvals, and Audit Log tabs in Admin CMS.",
      },
    ],
    proTipsVi: [
      "Khi cấp mật khẩu dự phòng cho 1 tài khoản Google ID, người dùng đó có thể đăng nhập bằng cả 2 cách: nút Google ID HOẶC tab Thành viên (Email + Mật khẩu) nếu máy tính không đăng nhập sẵn Gmail.",
      "Nhân viên nghỉ việc chỉ cần bấm nút 'Khóa' thay vì 'Xóa' để vẫn giữ nguyên lịch sử đơn hàng và Nhật ký Audit Log.",
    ],
    proTipsEn: [
      "Issuing a password to a Google ID user lets them sign in via either Google or Email + Password.",
      "Suspend departing staff instead of deleting them to preserve audit history.",
    ],
    warningsVi: [
      "Luôn giữ ít nhất 1 tài khoản Chủ hệ thống (Admin) đang hoạt động; hệ thống sẽ tự bảo vệ không cho khóa hoặc hạ quyền Admin cuối cùng.",
    ],
  },

  {
    id: "security-cloud-pwa",
    order: 10,
    groupId: "admin",
    groupVi: "Quản trị & Bảo mật",
    groupEn: "Admin & Security",
    titleVi: "Bảo mật Cloud Vault, 0% Mất dữ liệu khi Cập nhật, 2FA & Cài App PWA",
    titleEn: "Cloud Vault Sync, Zero-Data-Loss Updates, 2FA & Mobile PWA Install",
    shortTitleVi: "10. Bảo mật, Cloud & PWA",
    shortTitleEn: "10. Security, Cloud & PWA",
    summaryVi:
      "Hiểu cách dữ liệu được bảo vệ an toàn khi cập nhật phiên bản mới trên Vercel, tự động chụp ảnh Daily Snapshot mỗi ngày, sao lưu file JSON, bật 2FA và cài SocialFlow thành App trên điện thoại.",
    summaryEn:
      "Learn how production updates preserve 100% of your data, daily auto-snapshots, JSON backups, 2FA protection, and installing SocialFlow as a native mobile PWA.",
    rolesVi: "Admin · Tất cả người dùng (với tính năng Cài App PWA)",
    rolesEn: "Admin · All users (for PWA install)",
    readMinutes: 4,
    targetSection: "security-cloud",
    keywords:
      "bao mat cloud vault sao luu json backup khong mat du lieu vercel production snapshot 2fa pwa cai len dien thoai iphone android offline",
    purposeVi:
      "Đảm bảo dữ liệu khách hàng, đơn hàng và lịch đăng của doanh nghiệp luôn an toàn tuyệt đối qua mọi lần nâng cấp phần mềm và truy cập mượt mà cả trên điện thoại lẫn lúc mất mạng.",
    purposeEn:
      "Guarantees zero data loss across production updates, reliable offline operation, and 1-tap mobile installation.",
    steps: [
      {
        id: "sec-1",
        titleVi: "An tâm cập nhật phần mềm mới: Cơ chế Không đổi dữ liệu Production",
        titleEn: "Zero-Data-Loss Production Persistence",
        detailVi:
          "SocialFlow khóa cố định toàn bộ khóa lưu trữ dữ liệu và tự tạo bản chụp an toàn trước mỗi lần nâng cấp phiên bản trên Vercel. Khi có bản cập nhật mới, bạn chỉ cần mở app bình thường — toàn bộ đơn hàng, User, gói SaaS và CRM giữ nguyên 100%.",
        detailEn:
          "Storage keys are permanently pinned and pre-update checkpoints run automatically before any schema migration on Vercel.",
      },
      {
        id: "sec-2",
        titleVi: "Khôi phục bản chụp tự động (Daily Snapshot) & Xuất file JSON",
        titleEn: "Restore Daily Snapshots & Export JSON Backups",
        detailVi:
          "Vào 'Bảo mật & Tích hợp' để tạo bản sao lưu đám mây, tải file sao lưu JSON về máy tính hoặc nhập lại khi chuyển máy. Nếu lỡ xóa nhầm dữ liệu trong ngày, nhấn Ctrl + K → Chọn 'Khôi phục Bản chụp Tự động Hôm nay'.",
        detailEn:
          "Export full workspace JSON backups in Security & Cloud, or restore today's auto-snapshot anytime via Ctrl + K.",
      },
      {
        id: "sec-3",
        titleVi: "Bật Xác thực 2 lớp (2FA) & Gắn Webhook Cảnh báo Telegram/Zalo",
        titleEn: "Enable 2FA & Connect Telegram/Zalo Alert Webhooks",
        detailVi:
          "Bật công tắc 2FA cho tài khoản Admin để chặn truy cập trái phép. Dán Webhook Telegram/Zalo để nhận tin nhắn tức thì mỗi khi có khách để lại SĐT mua hàng hoặc đơn mới phát sinh.",
        detailEn:
          "Activate 2FA protection and paste your Telegram/Zalo webhook URLs for instant hot-lead notifications.",
      },
      {
        id: "sec-4",
        titleVi: "Cài SocialFlow lên màn hình chính Điện thoại (PWA App)",
        titleEn: "Install SocialFlow as a Mobile App (PWA)",
        detailVi:
          "Bấm nút 'Cài lên điện thoại' ở góc dưới menu trái (hoặc thanh trên cùng). Trên iPhone (Safari): bấm nút Chia sẻ → 'Thêm vào MH chính'. Trên Android (Chrome): bấm 'Cài đặt ứng dụng'. App chạy toàn màn hình và mở được cả khi mất mạng.",
        detailEn:
          "Click 'Install on Phone' (Chrome Android) or Safari Share → 'Add to Home Screen' (iPhone) for full offline mobile app access.",
      },
    ],
    subFeatures: [
      {
        id: "sec-sf-vault",
        nameVi: "Cloud Vault & Chế độ Ngoại tuyến (Offline Mode)",
        nameEn: "Cloud Vault & Offline Mode",
        targetSection: "security-cloud",
        summaryVi: "Vẫn tạo đơn, viết bài AI 0đ và xuất báo cáo khi mất Wi-Fi; có mạng lại hệ thống tự đồng bộ lên Cloud.",
        summaryEn: "Work uninterrupted offline and auto-sync to Firestore once reconnected.",
        howToUseVi: "Biểu tượng 'Cloud' xanh ở góc dưới menu báo đã đồng bộ; khi mất mạng chuyển sang 'Ngoại tuyến' và tự đồng bộ lại ngay khi có mạng.",
        howToUseEn: "Watch the bottom sidebar Cloud indicator; queued offline edits sync automatically on reconnect.",
      },
      {
        id: "sec-sf-industry-whitelabel",
        nameVi: "Preset 6 Ngành Hàng 1-Chạm & White-Label Thương Hiệu Riêng",
        nameEn: "1-Click 6-Industry Presets & Custom White-Label Studio",
        targetSection: "security-cloud",
        summaryVi: "Nạp nhanh bộ sản phẩm SKU mẫu, kịch bản /Macros và mã Voucher khởi động cho 6 ngành (Cà phê/F&B, Thời trang, Mỹ phẩm/Spa, Thực phẩm sạch, Gia dụng, Dịch vụ/Agency) và thay Logo, tên thương hiệu, màu chủ đạo, chân trang hóa đơn riêng.",
        summaryEn: "Apply tailored starter SKUs, /Macros, and vouchers for 6 industries and rebrand the sidebar, ?order=1 portal, and K80/A6 prints with your own logo and colors.",
        howToUseVi: "Vào Bảo mật & Tích hợp → Chọn ngành hàng và bấm 'Áp dụng ngành hàng này ngay', hoặc bật công tắc 'White-Label Thương hiệu riêng' rồi tải Logo và bấm Lưu.",
        howToUseEn: "Open Security & Integrations → select an industry pack or enable White-Label Branding, upload your logo, and save.",
      },
    ],
    proTipsVi: [
      "Nên bấm 'Xuất bản sao lưu JSON' 1 lần mỗi cuối tháng lưu vào Google Drive của công ty như một két sắt dự phòng thứ 2.",
    ],
    proTipsEn: [
      "Export a monthly JSON backup to your company drive as a secondary cold-storage safety net.",
    ],
  },

  {
    id: "troubleshooting-faq",
    order: 11,
    groupId: "onboarding",
    groupVi: "Hỏi đáp & Xử lý sự cố",
    groupEn: "FAQ & Troubleshooting",
    titleVi: "Xử lý sự cố thường gặp & Bảng Phím tắt nhanh",
    titleEn: "Common Troubleshooting & Keyboard Shortcuts Cheat Sheet",
    shortTitleVi: "11. Xử lý sự cố & Hỏi đáp",
    shortTitleEn: "11. FAQ & Troubleshooting",
    summaryVi:
      "Giải đáp nhanh các tình huống thực tế hay gặp nhất: đăng nhập Google thấy ít phân hệ, quên mật khẩu, khách chưa mở khóa sau khi Admin duyệt, tải file báo cáo và danh sách phím tắt.",
    summaryEn:
      "Quick fixes for common questions: limited sidebar menus, forgotten passwords, instant trial unlock, offline exports, and keyboard shortcuts.",
    rolesVi: "Tất cả người dùng",
    rolesEn: "All users",
    readMinutes: 3,
    keywords:
      "su co loi khac phuc it phan he quen mat khau khong vao duoc google dang nhap phim tat faq hoi dap",
    purposeVi:
      "Giúp bạn và nhân viên tự xử lý ngay 95% tình huống phát sinh trong vòng 30 giây mà không cần chờ bộ phận kỹ thuật hỗ trợ.",
    purposeEn:
      "Empowers any user or team member to resolve 95% of everyday issues in under 30 seconds.",
    steps: [
      {
        id: "faq-1",
        titleVi: "Đăng nhập bằng Google nhưng thấy ít phân hệ ở menu bên trái?",
        titleEn: "Signed in with Google but only see 2 modules in the sidebar?",
        detailVi:
          "Nguyên nhân: Tài khoản Google đó đang ở vai trò 'Chỉ xem (Viewer)' hoặc đang ở gói Starter (chỉ mở các phân hệ theo gói). Cách xử lý: Admin vào 'Quản lý User & Admin' → Tab 'User & Phân quyền' đổi vai trò lên 'Quản lý / Admin' (hoặc tích chọn đủ 9 phân hệ), và kiểm tra gói đã mở trong tab 'Duyệt 7 ngày & Gói'.",
        detailEn:
          "Cause: The account has Viewer role or Starter tier limits. Fix: Admin upgrades the user's role or custom modules in Users & RBAC and verifies package tier in Trial Approvals.",
      },
      {
        id: "faq-2",
        titleVi: "Nhân viên hoặc khách hàng quên mật khẩu đăng nhập?",
        titleEn: "Staff member or customer forgot their password?",
        detailVi:
          "Admin vào 'Quản lý User & Admin' → Tìm tài khoản → Bấm 'Đổi MK' → Bấm 'Tạo MK mạnh' → Lưu → Bấm 'Sao chép thông tin đăng nhập' gửi lại cho người dùng qua Zalo. Đổi xong có hiệu lực ngay lập tức.",
        detailEn:
          "Admin opens Users & Admin, clicks 'Reset PW', generates a strong password, saves, and copies the credentials to send via Zalo/Email.",
      },
      {
        id: "faq-3",
        titleVi: "Admin đã bấm Duyệt 7 ngày nhưng phía khách chưa thấy mở khóa?",
        titleEn: "Admin approved the 7-day trial, why hasn't the user unlocked?",
        detailVi:
          "Kiểm tra hai bên đều đang có kết nối Internet (không bật chế độ Ngoại tuyến). Nếu vẫn chờ quá 5 giây, khách chỉ cần bấm nút 'Kiểm tra trạng thái duyệt ngay' ở màn hình chờ hoặc tải lại trang (F5) để nhận quyền tức thì.",
        detailEn:
          "Ensure both devices are online and click 'Check Approval Status' (or refresh) to fetch the live cloud status immediately.",
      },
      {
        id: "faq-4",
        titleVi: "Bảng phím tắt nhanh cho người dùng chuyên nghiệp",
        titleEn: "Power-User Keyboard Shortcuts",
        detailVi:
          "Ctrl + K (hoặc Cmd + K): Mở tìm kiếm vạn năng toàn app · Phím ?: Bật tìm kiếm nhanh · Phím N: Nhảy nhanh tạo đơn hàng mới · Esc: Đóng nhanh cửa sổ hoặc hộp thoại đang mở.",
        detailEn:
          "Ctrl/Cmd + K: Command Palette · ?: Quick Search · N: New Order · Esc: Close active dialog.",
      },
    ],
    subFeatures: [
      {
        id: "faq-sf-support",
        nameVi: "Trợ lý Hỏi đáp & Trang Kinh doanh SaaS",
        nameEn: "In-App Support & SaaS Storefront",
        summaryVi: "Bấm nút 'Trang bán SaaS' ở góc dưới menu trái để xem lại bảng so sánh gói Starter / Pro / Agency, bảng giá và chính sách đại lý.",
        summaryEn: "Open the SaaS Storefront anytime from the bottom sidebar to compare tiers and pricing.",
        howToUseVi: "Bấm 'Trang bán SaaS' ở chân thanh menu bên trái hoặc tìm 'Trang kinh doanh SaaS' trong Ctrl + K.",
        howToUseEn: "Click 'SaaS Storefront' at the bottom of the sidebar or search in Ctrl + K.",
      },
    ],
    proTipsVi: [
      "Khi đào tạo nhân viên mới, hãy bấm nút 'Sao chép hướng dẫn' ngay đầu mỗi chương Wiki này rồi dán vào nhóm Zalo nội bộ — mỗi chương đã trình bày sẵn như 1 tài liệu quy trình SOP chuẩn.",
    ],
    proTipsEn: [
      "Click 'Copy SOP Guide' at the top of any Wiki chapter to share step-by-step onboarding docs with your team.",
    ],
  },
];

export const WIKI_GROUPS: {
  id: WikiChapter["groupId"];
  labelVi: string;
  labelEn: string;
}[] = [
  { id: "onboarding", labelVi: "Bắt đầu & Hỏi đáp", labelEn: "Start & FAQ" },
  { id: "operations", labelVi: "Điều hành & Tự động", labelEn: "Command & Auto" },
  { id: "content", labelVi: "Sáng tạo & Đăng bài", labelEn: "Content & Channels" },
  { id: "sales", labelVi: "Bán hàng, CRM & Xưởng", labelEn: "Sales, CRM & Staff" },
  { id: "admin", labelVi: "Quản trị & Bảo mật", labelEn: "Admin & Security" },
];
