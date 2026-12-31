# SOCIVI V2.14.1 — Data Hygiene & One-Time Production Setup

> **Nguyên tắc bắt buộc**: Không tạo dự án Firebase mới, không tạo database mới, không bật billing/dịch vụ trả phí, không bật tự động đăng thật (`SOCIVI_AUTO_LIVE_PUBLISH=false`), và không tự động xóa dữ liệu vận hành hoặc lịch sử Git khi chưa được Owner phê duyệt.

## 1. Kiểm toán Data Hygiene (Mục 6)

| Đường dẫn | Phân loại | Nguồn tạo | Hành động V2.14.1 |
| :--- | :--- | :--- | :--- |
| `data/socialflow-platform.json` | Runtime state (workspace/brand/content) | `server/persistence/workspacePlatformStore.ts` | Thêm vào `.gitignore` — giữ nguyên tệp hiện có trên đĩa |
| `data/socialflow-runtime.json` | Runtime queue & jobs | `server/persistence/queueRepository.ts`, `jobQueueStore.ts` | Thêm vào `.gitignore` — giữ nguyên tệp hiện có trên đĩa |
| `data/socivi-v24-ops.json` | Runtime ops data | V2.4 ops store | Thêm vào `.gitignore` — giữ nguyên tệp hiện có trên đĩa |
| `data/socivi-v29-db/` | Runtime durable JSON dev DB (audit, idempotency, inbox, orgs) | `server/persistence/v29DurableStore.ts` | Thêm vào `.gitignore` — giữ nguyên tệp hiện có trên đĩa |
| `dev-dist/` | VitePWA dev build artifacts (`sw.js`, `workbox-*.js`) | Vite dev server | Thêm vào `.gitignore` |
| `public/assets/aistudio/` | Tệp đính kèm do người dùng tải lên (không có tham chiếu trong `src/`, `server/`, `tests/`) | AI Studio upload | Không xóa; ghi chú comment trong `.gitignore` để Owner rà soát trước khi commit |

### Tách biệt Fixture tổng hợp và Runtime Data
- Fixture kiểm thử ẩn danh phải dùng generator có sẵn (`generateSanitizedCustomerZeroFixture()` trong `server/services/customerZeroService.ts`) hoặc tạo thư mục tạm trong `tests/` rồi xóa sau khi test xong.
- Tuyệt đối không commit dữ liệu khách hàng thật, token OAuth, checksum key, audit log hoặc file JSON sinh ra khi chạy local/dev.
- **Lưu ý lịch sử Git**: Nếu các tệp `data/` hoặc `dev-dist/` đã từng được theo dõi trên GitHub `main`, Owner có thể tự chạy `git rm --cached` sau khi sao lưu (không thực hiện tự động để bảo vệ dữ liệu vận hành).

## 2. Checklist One-Time Setup Production (Mục 10)

### 2.1 Firebase & Firestore (Dùng dự án hiện hữu — đúng hợp đồng `firebaseAdmin.ts`)
- **Project ID**: `ai-studio-applet-webapp-d1040` (KHÔNG tạo project mới)
- **Database ID**: `ai-studio-71000a06-0271-4576-b40e-285fb49b3f03` (KHÔNG tạo database mới)
- **Biến môi trường server-side** (khớp chính xác `server/persistence/firebaseAdmin.ts`):
  - `FIREBASE_ADMIN_ENABLED=true`
  - `FIREBASE_PROJECT_ID=ai-studio-applet-webapp-d1040`
  - `FIREBASE_DATABASE_ID=ai-studio-71000a06-0271-4576-b40e-285fb49b3f03`
  - `GOOGLE_APPLICATION_CREDENTIALS=` (dùng ADC / Workload Identity Federation — **KHÔNG** tạo hoặc commit file service account private key JSON)
  - `REQUIRE_BACKEND_AUTH=true`
  - `SOCIVI_STRICT_PROD_PERSISTENCE=true`
  - `SOCIVI_TOKEN_ENCRYPTION_KEY` (tối thiểu 32 ký tự ngẫu nhiên)
- **Kiểm tra**: `GET /api/ready?workspaceId=<workspace>` chỉ trả `READY` khi auth bắt buộc, không chạy `memoryFallbackActive`, và persistence, cloud storage, OAuth, scheduler đều có bằng chứng thực tế.

### 2.2 Google Workspace OAuth (Sheets & Drive Private Media)
- **Owner email**: `taminhnghia.vn@gmail.com`
- **P11 Master Sheet ID**: `1D3GZmpv3tMQdFIKIu1Gp6hQqWAIwuHgmTcEk_3DmH2E` — tab `Hàng đợi xuất bản` (`A:V` đúng thứ tự 22 cột thực tế)
- **P11 Drive Folder ID**: `1KIU7In4f6Lh0waUty3FzGEPpS00TfLq5`
- **Biến môi trường server-side**:
  - `GOOGLE_CLIENT_ID`
  - `GOOGLE_CLIENT_SECRET`
  - `GOOGLE_REDIRECT_URI` (exact HTTPS callback URL)
  - `ALLOWED_OAUTH_REDIRECT_URIS` (danh sách HTTPS callback URL được phép)
- **Xác minh**:
  - Kết nối OAuth trong app, gọi `POST /api/socivi/customer-zero/google/test-access` kiểm tra đọc Sheet + Drive.
  - Gọi `POST /api/socivi/customer-zero/rwa/verify-drive-media` kiểm tra đọc binary thật, magic bytes và SHA-256 của 3 ảnh (K:M) thuộc đúng folder `N`.

### 2.3 Meta Page `P11` (ROAR Customer Zero) & `VN02`
- **Canonical Page ID (`P11`)**: `1549809328209675` (`ROAR Coffee World Menu`)
- **Canonical Page ID (`VN02`)**: `254326994722851` (`Nhìn Hình Đoán Câu`)
- **Trạng thái bài viết được bảo vệ cứng**:
  - `P11`: **`RWA001`, `RWA002`, `RWA003`, `RWA004`, `RWA005`**: ĐÃ ĐĂNG — bị khóa cứng (`PUBLISHED_HISTORY_PROTECTED`), tuyệt đối không đăng lại. Riêng `RWA005` đã đăng live lúc `2026-12-29T14:01:00+07:00` (Post ID `122108269179590929`). Không dùng `RWA005` làm bài pilot.
  - `VN02`: **`C208`**: ĐÃ ĐĂNG lúc `2026-12-29T13:49:00+07:00` (Post ID `1804978471627741`, Answer Comment ID `2193393741259666`). Tuyệt đối không đăng lại hoặc bình luận đáp án lần nữa.
- **Kênh Master**: 35 slot tổng cộng — **16 kênh đã xác minh trong Master** (`sociviOAuthVerified: false` cho đến khi xác minh OAuth thật) và **19 slot `HOLD_MISSING_DESTINATION`** (không tự suy diễn Page ID/URL).
- **Biến môi trường server-side**:
  - `META_APP_ID` / `META_APP_SECRET`
  - `META_REDIRECT_URI`
  - `META_GRAPH_API_VERSION=v21.0`
  - `SOCIVI_AUTO_LIVE_PUBLISH=false` (GIỮ FALSE cho đến khi hoàn tất dry-run + phê duyệt live)
- **Xác minh sau mỗi lần đăng thử có phê duyệt**:
  - Bắt buộc GET readback lấy `provider_post_id` & `permalink`.
  - Trạng thái mặc định sau readback là `NEEDS_VISUAL_REVIEW` để người vận hành kiểm tra đúng thứ tự ảnh `01 → 02 → 03`.
  - Ghi ngược (writeback) **chỉ** cột `R:V` theo đúng dòng `post_code`.

### 2.4 Scheduler (Dry-Run Mặc Định)
- **Endpoint**: `POST /api/socivi/customer-zero/rwa/scheduler-tick` (RBAC Owner/Admin + replay nonce).
- **Biến môi trường**: `SOCIVI_WORKER_SECRET` (khóa bảo vệ cron/scheduler).
- Mặc định `dryRun: true` — chỉ kiểm tra hàng đợi, xác minh hash media Drive và ghi durable marker, KHÔNG gọi API đăng bài thật khi `SOCIVI_AUTO_LIVE_PUBLISH !== "true"` hoặc thiếu cờ ủy quyền `livePublishAuthorized: true`.

### 2.5 PayOS Webhook (Chưa Bật Thương Mại)
- **Biến môi trường server-side**: `PAYOS_CHECKSUM_KEY=` (để trống trong `.env.example`, không lưu secret trong code).
- **Endpoint**: `POST /api/socivi/v3/payments/payos/webhook?workspaceId=<workspace>`
- Fail-closed (`503 CONFIGURATION_REQUIRED`) khi thiếu `PAYOS_CHECKSUM_KEY`.
- Xác minh đúng contract chính thức PayOS: chữ ký HMAC-SHA256 trên chuỗi key sắp xếp Alphabet của `data`, kiểm tra `code === "00"`, `success === true`, `orderCode`, `reference`, `amount`, `currency === "VND"`, `transactionDateTime`, đối chiếu đơn hàng server-side và chống replay bằng atomic transaction bền vững.
- Giữ `billingEnabled = false`, `pricingPublished = false`, `trialDays = null` cho đến khi có phê duyệt thương mại.

## 3. Rà soát Trước Khi Deploy
- [ ] Xác nhận `package.json` giữ nguyên `build:serverless`, `test:serverless`, `server-runtime.mjs`, `test:v3`, `test:all`.
- [ ] Xác nhận `data/` và `dev-dist/` không xuất hiện trong `git status` mới.
- [ ] Xác nhận không có secrets trong mã nguồn hoặc `.env.example`.
- [ ] Chạy đầy đủ `typecheck`, `lint`, `security:scan`, `test:all`, `build`.
- [ ] Không bật `SOCIVI_AUTO_LIVE_PUBLISH=true` cho tới khi Owner xác nhận P11 live.
