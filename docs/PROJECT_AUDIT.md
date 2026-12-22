# SocialFlow V1.2 — Project Audit (Phase 0 Baseline)

Ngày kiểm tra: 2026-12-20
Phiên bản trước nâng cấp: `0.0.0` (SocialFlow V1.1 codebase)
Node.js runtime: `v22.24.0` · npm: `10.9.9`

## 1. Cấu trúc & Công nghệ thực tế

| Thành phần | Công nghệ / Đường dẫn | Trạng thái baseline |
|---|---|---|
| Frontend | React `19.0.1`, TypeScript `7.0.2`, Vite `8.3.0`, Tailwind CSS `4.3.3` | Hoạt động |
| Entry & Layout | `src/App.tsx` (3,948 dòng — quá lớn, gom nhiều state/handler) | Cần refactor từng bước |
| Backend | Express `4.21.2` (`server.ts` 3,542 dòng) + `api/index.ts` (Vercel Serverless) | Hoạt động |
| Runtime Modules | `server/autonomousRuntime.ts` (784 dòng), `server/localEngine.ts` (1,372 dòng), `server/memberAuth.ts` (495 dòng) | Cần hardening |
| Firebase | `firebase` `13.4.0`, Auth (Google Sign-In), Firestore DB ID `ai-studio-71000a06-0271-4576-b40e-285fb49b3f03`, `firestore.rules` (448 dòng) | Hoạt động, cần bổ sung multi-tenant workspace rules |
| AI Engine | `@google/genai` `3.7.0` + `server/localEngine.ts` (`src/utils/aiClient.ts`) | Hoạt động, thiếu chế độ `auto`, metadata engine thực tế & dedup |
| PWA | `vite-plugin-pwa` `2.0.0`, `generateSW`, precache 141 entries (`9,302.56 KiB`) | Hoạt động |
| Hosting / Cron | `vercel.json` (`maxDuration: 30`, cron `0 1 * * *` — 1 lần/ngày) | Giới hạn tần suất trên Vercel Hobby |
| Linting | `eslint.config.js` chỉ cấu hình `@firebase/eslint-plugin-security-rules`; `npm run lint` đang chạy `tsc --noEmit` | Chưa kiểm tra lint mã nguồn & chưa có unit test |

## 2. Kết quả Baseline thực tế

- `npm run typecheck` (`tsc --noEmit`): **PASS** (exit code `0`).
- `npm run build` (`vite build`): **PASS** (`3.90s`, PWA precache `141 entries / 9,302.56 KiB`).
  - Cảnh báo chunk > 500 kB:
    - `vendor-pdf`: `623.16 kB` (gzip `184.95 kB`)
    - `vendor-firebase`: `567.48 kB` (gzip `170.35 kB`)
    - `vendor-charts`: `519.79 kB` (gzip `147.33 kB`)
  - Bundle chính `index`: `445.20 kB` (gzip `128.50 kB`)
- `npx eslint firestore.rules`: **PASS** (exit code `0`).
- Automated Unit / Integration Tests: **Chưa tồn tại**.

## 3. Phân loại Module & Phát hiện rủi ro P0/P1

### P0 — Tính chính xác của Automation (Bắt buộc sửa ngay)
1. `server/autonomousRuntime.ts` dòng 301–306: Khi **chưa cấu hình `outboundWebhookUrl`**, hàm `dispatchSingleJob()` vẫn đặt `job.status = "dispatched"`, tăng `totalDispatched += 1` và ghi log *"Đã tự động xuất bản"*.
2. `src/utils/publishBridge.ts` dòng 259–265: Khi không có kết nối ngoài nào, `dispatchLivePublish()` trả `externalOk: true` và báo *"Đã đánh dấu Đăng thành công"*.
3. `src/utils/localApiRouter.ts` dòng 276–283, 382–391, 449–461: Bản fallback static tự đánh dấu `dispatched`, tự sinh mã vận đơn giả (`GHTK-...`) và trả `{ ok: true, delivered: true, status: 200 }` cho `/api/social/publish-facebook`, `/api/alerts/telegram`, `/api/webhooks/test`.
4. `server/autonomousRuntime.ts` dòng 668–700: `dispatchShippingOrder()` tự sinh mã vận đơn ngẫu nhiên ngay cả khi chưa cấu hình `shippingWebhookUrl`.
5. `server/autonomousRuntime.ts` dòng 195–203: `parseScheduledTimestamp()` parse chuỗi `YYYY-MM-DD HH:mm` không kèm múi giờ (`+07:00`), gây lệch 7 giờ trên máy chủ UTC (Cloud Run / Vercel).
6. Thiếu bộ trạng thái chuẩn 12 trạng thái (`draft`, `scheduled`, `queued`, `processing`, `dispatched`, `published`, `simulated`, `retry_wait`, `failed`, `cancelled`, `configuration_required`, `confirmation_pending`), thiếu `executionMode` (`demo` | `live`), thiếu `correlationId`, `externalPostId`, `externalPostUrl`, `confirmedAt`.

### P0 — Persistent Queue & Scheduler
1. Toàn bộ hàng đợi cron, logs, inbound events, bank payments, shipping events, daily routines trong `server/autonomousRuntime.ts` chỉ lưu trong bộ nhớ RAM (`const state = ...`) — mất sạch khi khởi động lại hoặc serverless cold start.
2. `workflowExecutionHistory`, `approvalPacksMap`, `reviewsMap`, `promosMap`, `workflowInboundHooksMap`, `workflowCronJobsMap` trong `server.ts` và `members`/`sessions` trong `server/memberAuth.ts` cũng đang lưu trong RAM.
3. Chưa có cơ chế worker lease / atomic claiming / idempotencyKey / backoff jitter 1m-3m-10m-30m / `Retry-After` / đối soát trước khi retry khi kết quả gửi không rõ ràng.
4. `vercel.json` cron `0 1 * * *` chỉ chạy 1 lần mỗi ngày (01:00 UTC = 08:00 GMT+7).

### P0 — Authentication, RBAC & Data Isolation
1. `verifyInboundWebhookSecret()` và `verifyCronSecret()` trả `true` (fail-open) nếu biến môi trường chưa được đặt.
2. `POST /api/auth/google-role` tin tưởng email từ body client mà chưa xác minh Firebase ID Token ở backend.
3. Nhiều route nội bộ (`/api/automation/*`, `/api/webhooks/shipping-dispatch`, `/api/workflows/hooks`, `/api/workflows/crons`) chưa kiểm tra quyền xác thực backend.
4. `firestore.rules` đã bảo vệ theo `ownerId`/`userId` và default-deny, nhưng chưa có rules cho cấu trúc `workspaces/{workspaceId}/automationJobs|automationLogs|automationSettings`.

### P1 — Kiến trúc, AI, Social, Order/Payment/Shipping, Observability & Testing
1. `src/App.tsx` (3,948 dòng) và `server.ts` (3,542 dòng) quá lớn, cần tách module theo từng đợt có kiểm soát.
2. `src/utils/aiClient.ts` chỉ có `local | gemini`, thiếu `auto`, thiếu metadata cho biết engine nào thực sự chạy, thiếu dedup request trùng và validation output chuẩn.
3. Chưa có capability matrix rõ ràng cho 5 nền tảng MXH (`Facebook Pages`, `Instagram Professional`, `TikTok`, `YouTube`, `Zalo OA`).
4. Thanh toán (`recordBankPaymentEvent`) và vận chuyển (`recordShippingStatusWebhook`) chưa chống trùng lặp theo `bankRef` / callback idempotency & chưa kiểm soát tổng tiền VNĐ số nguyên ở backend.
5. Chưa có API `/api/system/health` thực tế và structured logging loại bỏ secret.
6. Chưa có bộ kiểm thử tự động (`npm run test`) và GitHub Actions CI (`.github/workflows/ci.yml`).

## 4. Điểm mạnh đang có (Bảo toàn nguyên vẹn)
- Giao diện responsive Desktop/Mobile, 12 phân hệ & 8 cổng công khai (`?approval=`, `?promo=`, `?review=`, `?order=1`, `?track=1`, `?catalog=1`, `?calc=1`, `?quiz=1`).
- Code splitting với `React.lazy` đã hoạt động tốt.
- `isSafeExternalWebhookUrl()` chặn địa chỉ nội bộ và chỉ cho phép HTTPS công khai.
- Mật khẩu thành viên dùng `crypto.scryptSync` + `crypto.timingSafeEqual`.
- `firestore.rules` theo nguyên tắc default-deny, kiểm tra `email_verified`, field allowlist và khóa trạng thái `published`.
- Trang giới thiệu bán hàng và nhận diện thương hiệu SocialFlow đã được hoàn thiện.
