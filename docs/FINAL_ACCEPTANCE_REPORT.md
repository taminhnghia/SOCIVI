# SocialFlow V1.2 — Final Independent QA & Release Acceptance Report

- **Vai trò đánh giá**: Independent QA Lead & Release Manager
- **Ngày đánh giá**: 2026-12-20
- **Phiên bản**: `SocialFlow V1.2` (`package.json` version `0.0.0`, API `/api/health` báo `version: "1.2.0"`)
- **Môi trường kiểm thử**: Node.js `v22.24.0`, npm `10.9.9`, Express dev server (`127.0.0.1:3000`), `firebase` CLI `15.39.0` (không có Java, không có Playwright/Chromium).

---

## 1. Kết Luận Phát Hành

### **B. READY FOR CONTROLLED BETA**

**Lý do**:
- Toàn bộ lỗi báo cáo thành công giả (fake `published`, fake `dispatched`, fake tracking codes, fake webhook `200 delivered: true`) đã được sửa và xác minh bằng mã nguồn, unit test tự động và gọi API thật.
- Build production, `typecheck`, `eslint firestore.rules`, và **15/15** bài test tự động đều **PASS**.
- **Chưa đủ điều kiện chọn A (READY FOR PRODUCTION)** do: chưa cưỡng bức middleware xác thực trên các route `/api/automation/*`, `/api/system/logs`, `/api/workflows/*`; `POST /api/auth/google-role` chưa xác minh Firebase ID Token; chưa có Firebase Emulator (thiếu Java) & chưa deploy `firestore.rules`; hàng đợi trên Vercel chỉ là `memory-ephemeral` và cron Vercel chạy 1 lần/ngày; các Maps phụ (`approvals`, `reviews`, `promos`, `members`/`sessions`) còn nằm trên RAM; chưa cấu hình OAuth/App Review của 5 nền tảng MXH chính thức; chưa chạy Playwright E2E trên trình duyệt thật.

---

## 2. Lỗi Thực Tế Phát Hiện & Đã Sửa Ngay Trong Đợt Kiểm Toán Này

1. **Bug: `server.ts` không gửi HTTP header `X-AI-Engine-Used` trên `/api/ai/*`** — khiến `src/utils/aiClient.ts` mặc định hiểu nhầm fallback `local` là `gemini`.
   - **Đã sửa**: Thêm middleware `app.use("/api/ai", ...)` tại `server.ts:86-105` tự gắn `X-AI-Engine-Used` theo `body.engineUsed` / `resolveEngineMode(req)`, và cập nhật `src/utils/aiClient.ts:245-261` kiểm tra cả header lẫn `body.engineUsed` trước khi kết luận engine.
   - **Bằng chứng xác minh**: `curl -i -X POST -H "X-AI-Engine: local" http://127.0.0.1:3000/api/ai/chat` trả về `X-AI-Engine-Used: local` và JSON `{"engineUsed":"local",...}`.
2. **Bug: `POST /api/automation/cron/tick` bỏ qua `verifyCronSecret` dù đã bật `REQUIRE_CRON_SECRET=true` hoặc đặt `CRON_SECRET`**.
   - **Đã sửa**: Bổ sung kiểm tra `verifyCronSecret(req.header("authorization"))` tại `server.ts:1958-1966`.
3. **Sai lệch tài liệu trước đó: `README.md` chưa tồn tại** dù `docs/IMPLEMENTATION_STATUS.md` ghi đã có.
   - **Đã sửa**: Tạo `README.md` phản ánh đúng kiến trúc, lệnh chạy và tài liệu hiện có.
4. **Thiếu test thực tế chứng minh hàng đợi sống sót qua restart & fallback `memory-ephemeral` trên Vercel**.
   - **Đã sửa**: Thêm test thứ 15 trong `tests/v12.test.ts` kiểm chứng `DurableQueueStore.save()` → instance mới `.load()` và hành vi `process.env.VERCEL="1"`.

---

## 3. Đánh Giá Chi Tiết 15 Hạng Mục Kiểm Toán

| # | Hạng mục kiểm tra | Trạng thái | Bằng chứng file / hàm / dòng code / kết quả thực tế |
| --- | --- | --- | --- |
| 1 | Automation có thực sự thực thi hay chỉ thay đổi trạng thái? | **PASS** | `server/autonomousRuntime.ts` (`dispatchSingleJob`, `dispatchOutboundWebhook`) gửi HTTP POST thật khi `executionMode === "live"` và có URL webhook hợp lệ; ở `demo` ghi `simulated` (không tăng `totalPublished`/`totalDispatched`); thiếu webhook ở `live` trả `configuration_required`. `server.ts:1657-1724` (`/api/social/publish-facebook`) gọi trực tiếp `https://graph.facebook.com/v21.0/{pageId}/feed`. |
| 2 | Bài đăng có được xác nhận bởi nền tảng đích? | **PASS** | `server/autonomousRuntime.ts:584-617`: HTTP 2xx từ webhook **không** tự chuyển `published` (chỉ chuyển `dispatched`); chỉ chuyển `published` khi nhận `{ confirmed: true, externalPostId }` hoặc gọi `POST /api/automation/jobs/:id/confirm` (`confirmJobPublished`). `src/components/SchedulerView.tsx:327-330` chỉ đổi status sang `published` khi `result.status === "published"`. |
| 3 | Queue có tồn tại sau khi server khởi động lại? | **PARTIAL** | **Node server có ổ đĩa**: **PASS** — `server/persistence/jobQueueStore.ts` (`file-atomic` ghi `data/socialflow-runtime.json`); kiểm tra thực tế `lastSweepAt: "2026-12-20T02:12:43.172Z"` tồn tại sau `restart_dev_server` lúc `02:13:11Z` và test #15 PASS. **Vercel/Serverless**: **không bền vững** (`memory-ephemeral`). Ngoài ra `workflowExecutionHistory`, `approvalPacksMap`, `reviewsMap`, `promosMap`, `workflowInboundHooksMap`, `workflowCronJobsMap` (`server.ts`) và `members`/`sessions` (`server/memberAuth.ts`) vẫn chỉ lưu trong RAM. |
| 4 | Scheduler có hoạt động khi người dùng đóng trình duyệt? | **PASS** (Node server) | `server/autonomousRuntime.ts:824-830` (`startAutonomousCronWorker`) chạy `setInterval(..., 30_000)` phía server khi không phải Vercel/test. Bằng chứng: `/api/system/health` trả `lastSuccessfulCronAt: "2026-12-20T02:12:43.172Z"` mà không cần trình duyệt mở. |
| 5 | Scheduler có phù hợp môi trường Vercel? | **PARTIAL** | `vercel.json:12-17` khai báo cron `0 1 * * *` (chỉ 1 lần/ngày trên Vercel Hobby) và `jobQueueStore.ts:23` chuyển sang `memory-ephemeral` khi `process.env.VERCEL` được đặt. Muốn chạy tần suất cao trên Vercel cần external cron (`GET /api/automation/cron/tick` kèm `CRON_SECRET`) + kho lưu trữ bền vững bên ngoài. |
| 6 | Dashboard có sử dụng dữ liệu thật? | **PARTIAL** | `src/components/SystemHealthPanel.tsx` đọc 100% từ `/api/system/health`, `/api/automation/jobs`, `/api/system/logs`, `/api/social/capabilities` (không có số ngẫu nhiên). Tuy nhiên `src/App.tsx:212-222, 646-669, 730-731` vẫn khởi tạo `INITIAL_FANPAGES`, `INITIAL_POSTS`, `INITIAL_CONTACTS`, `INITIAL_ALERTS` khi chưa đăng nhập/offline, và `OverviewView.tsx:148` chỉ đếm `p.status !== "published"` chưa tách rõ `simulated`/`dispatched` trong tổng quan cũ. |
| 7 | Demo Mode và Live Mode có được phân biệt? | **PASS** | `server/autonomousRuntime.ts` (`executionMode: "demo" | "live"`, mặc định `"demo"`), `POST /api/automation/mode`, `SystemHealthPanel.tsx:242-254` có nút chuyển rõ ràng `DEMO MODE` / `LIVE MODE`, live check `POST /api/webhooks/shipping-dispatch` ở `LIVE MODE` trả HTTP `503` + `status: "configuration_required"` + `trackingCode: null`. |
| 8 | AI Engine có hiển thị đúng provider thực tế? | **PASS** (đã sửa) | Trước audit: **FAIL** do `server.ts` không gửi header `X-AI-Engine-Used`. Sau khi sửa (`server.ts:86-105` & `src/utils/aiClient.ts:245-261`): live `curl` xác nhận `X-AI-Engine-Used: local` khớp `{"engineUsed":"local"}`. |
| 9 | Đơn hàng và thanh toán có được xử lý chính xác? | **PASS** (unit-level) | `server/utils/orderReliability.ts` (`calculateServerOrderTotals` số nguyên VNĐ, `isValidOrderTransition`, `isValidPaymentTransition`, `isOutOfOrderShippingEvent`); `recordBankPaymentEvent` chống trùng theo `bankRef`, `recordShippingStatusWebhook` chống trùng theo `carrier:trackingCode:orderCode:nextStatus`; `OrdersAndLabelsTab.tsx:644-656` & `RoasterMobileView.tsx:233-252` không tạo mã vận đơn giả. Chưa tích hợp cổng thanh toán trực tuyến thu tiền thật tự động. |
| 10 | Các luồng phân quyền có vượt qua kiểm thử bằng emulator? | **BLOCKED** | `firebase emulators:exec --only firestore "echo OK"` thất bại do thiếu Java (`Error: Could not spawn java -version`) và chưa có `firebase.json`. Ngoài ra **`server/middleware/authMiddleware.ts` chưa được gắn vào route thực tế trong `server.ts`** và `POST /api/auth/google-role` (`server.ts:2186-2194`) tin tưởng email từ body client chưa verify Firebase ID Token. Chỉ có kiểm thử tĩnh `eslint firestore.rules` (PASS) và unit test hàm `mapToCanonicalRole`/`canAccessWorkspace` (PASS). |
| 11 | Các thay đổi có làm mất chức năng cũ? | **PASS** | Giữ nguyên toàn bộ route cũ, `src/App.tsx`, 12 phân hệ và 8 cổng công khai; `tsc --noEmit` & `vite build` PASS. Các thay đổi ở `SchedulerView`, `OrdersAndLabelsTab`, `RoasterMobileView` chỉ ngăn ghi đè trạng thái/mã giả. |
| 12 | Giao diện Mobile và Desktop có hoạt động đúng? | **NOT RUN** | Không có Playwright/Chromium trong môi trường (`which playwright chromium google-chrome` rỗng), nên chưa kiểm thử trực quan tự động trên viewport Mobile/Desktop. Chỉ xác nhận Tailwind responsive classes biên dịch sạch qua `vite build`. |
| 13 | Production build có thành công? | **PASS** | `npm run build` PASS (`4.03s`, PWA precache `141 entries / 9322.83 KiB`); `compile_applet` PASS; `lint_applet` (`eslint firestore.rules && tsc --noEmit`) PASS. |
| 14 | Các API bên ngoài đã được cấu hình và xác minh đến đâu? | **PARTIAL** | `GEMINI_API_KEY`: **có cấu hình** (`hasGeminiKey: true` từ `/api/health`). Cloud Firestore `ai-studio-71000a06-0271-4576-b40e-285fb49b3f03`: **đã xác minh kết nối HTTP/2** (đã sửa `experimentalAutoDetectLongPolling: true` trong `src/firebase.ts`). `CRON_SECRET`, `INBOUND_WEBHOOK_SECRET`, `FACEBOOK_APP_ID/SECRET`, `TIKTOK_CLIENT_KEY/SECRET`, `ZALO_APP_ID/SECRET`: **chưa cấu hình** (`false` trên `/api/system/health`). |
| 15 | Các chức năng được báo cáo hoàn thành có code xử lý đầy đủ? | **PARTIAL** | 12/12 hạng mục Automation/Scheduler/Logger/OrderReliability/AI/SystemHealthPanel có code đầy đủ & đã test. **Ba điểm báo cáo trước chưa phản ánh hết thực tế**: (a) `README.md` chưa tồn tại (đã tạo mới); (b) `authMiddleware.ts` mới tạo nhưng chưa gắn vào các route `server.ts`; (c) `X-AI-Engine-Used` chưa được `server.ts` phát ra (đã sửa). |

---

## 4. Điều Kiện Bắt Buộc Để Nâng Từ **B (Controlled Beta)** Lên **A (Ready for Production)**

1. **Bảo mật backend**: Gắn `requireAuthenticated` / `requireRole` (kèm xác minh Firebase ID Token ở `POST /api/auth/google-role`) lên `/api/automation/*`, `/api/system/logs`, `/api/workflows/*`, đồng thời cập nhật frontend gửi `Authorization` token tương ứng.
2. **Firebase Emulator & Deploy Rules**: Cài Java + `firebase.json` để chạy kiểm thử thực thi `firestore.rules` bằng emulator, sau đó mới deploy rules lên production.
3. **Bền vững dữ liệu khi scale / serverless**: Nếu deploy Vercel, chuyển `jobQueueStore`, `memberAuth` (`members`/`sessions`), và các Maps nghiệp vụ (`approvals`, `reviews`, `promos`, `workflows`) sang DB/queue bền vững (Firestore/Redis/PostgreSQL) và cấu hình external cron gọi `GET /api/automation/cron/tick`.
4. **Cấu hình secrets production**: Đặt `CRON_SECRET`, `REQUIRE_CRON_SECRET=true`, `INBOUND_WEBHOOK_SECRET`, `REQUIRE_WEBHOOK_SECRET=true`.
5. **Tích hợp MXH chính thức**: Hoàn tất OAuth & App Review cho từng nền tảng muốn chạy `LIVE MODE` (Facebook Pages, Instagram Professional, TikTok, YouTube, Zalo OA).
6. **Kiểm thử E2E trình duyệt**: Chạy Playwright trên Desktop & Mobile (bao gồm đăng nhập Google thật, tạo lịch, chuyển DEMO/LIVE, và đồng bộ `onSnapshot`).
