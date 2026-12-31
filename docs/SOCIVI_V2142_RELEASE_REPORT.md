# SOCIVI V2.14.2 — Customer Zero Multi-Channel Publishing Release Report
*(Bounded Implementation Addendum — Final Go Live Hardening)*

## 1. Baseline SHA & Release Track
- **Reference GitHub Repository**: `https://github.com/taminhnghia/SOCIVI`
- **Reference Main Baseline (provided in brief)**: `9eaeca0066c50ec8bf0f3ad9ad7ea4b1fb6380d8` (CI run `52350993233` — SUCCESS)
- **PR #1 Reference**: `https://github.com/taminhnghia/SOCIVI/pull/1` (`da26ea853c30f9eda4ebbad08f14c11e1a606152`, OPEN, `mergeable=false`)
- **Package Version Preserved**: `2.13.1` (`package.json` giữ nguyên nguyên bản các script `build:serverless`, `test:serverless`, `server-runtime.mjs`, `test:v3`, `test:all`)
- **Release Track Exposed on `/api/ready`**: `2.14.2-hardening`

## 2. Files Modified & Added
- `server/persistence/v29DurableStore.ts` — Bổ sung `isProductionMemoryFallback()` và `assertDurableForLive()` (chặn fail-closed khi chạy production/serverless trên bộ nhớ tạm `demo_memory`).
- `server.ts` — Nâng cấp `GET /api/ready` theo hướng cộng thêm: trả `releaseTrack: "2.14.2-hardening"`, `livePaymentsEnabled: false`, `memoryFallbackActive`, `checks.persistence.v29Backend`, `checks.persistence.memoryFallbackBlocked`, `checks.persistence.firebaseContract` (khớp `firebaseAdmin.ts`), và `checks.scheduler.evidenceSource`. Chặn `allReady` khi `memoryFallbackActive === true`.
- `.env.example` — Bổ sung biến môi trường Firebase Admin SDK khớp chính xác `server/persistence/firebaseAdmin.ts`: `FIREBASE_ADMIN_ENABLED=false`, `FIREBASE_PROJECT_ID=`, `FIREBASE_DATABASE_ID=`, `GOOGLE_APPLICATION_CREDENTIALS=` (không chứa secret).
- `server/services/customerZeroPilotWorker.ts` — Cập nhật lịch sử bảo vệ cứng (`RWA001–RWA005`, `C208`), hỗ trợ cả `SINGLE_IMAGE` và `THREE_IMAGE_CAROUSEL`, `normalizeQcStatus()` (bao gồm sửa lỗi chuẩn hóa chữ `Đ/đ` tiếng Việt trong `validateAndMapSheetHeaders`), `evaluateMixPlan9To1()`, `toPublicContentPackageView()`, 35-channel `CHANNEL_OPERATIONS_REGISTRY`, `PLATFORM_PRIORITY_MATRIX` Phase 1–4, atomic lease & stale-lease `PROVIDER_UNCERTAIN`, `executePublishingPipelineStep()`, `confirmVisualReviewByAuthenticatedReviewer()`, private answer comment jobs (`executeAnswerCommentJob()` cập nhật bền vững `DUPLICATE_BLOCKED` cho `C208`), `reconcileManualPublishedHistory()`, và `computeOperationsDigest()`.
- `server/routes/customerZeroRoutes.ts` — Bổ sung RBAC `REVIEWER_ROLES`, `PUBLISHER_ROLES`; mở rộng `GET /registry/channels` (35 slot); khóa cứng `POST /rwa/readback-record` (`visualOrderConfirmed: false` từ server); bổ sung `/rwa/reconcile-history`, `/rwa/visual-review`, `/answer-comments` (ẩn `answerTextPrivate`), `/answer-comments/:jobId/execute`, và `/operations/digest`.
- `src/v2/components/V2CustomerZeroHub.tsx` — Gọi thêm `GET /api/socivi/customer-zero/operations/digest` và hiển thị bảng tổng quan vận hành 35 slot (16/19), `writebackPending`, `answerCommentsPending`, `needsVisualReview`, `providerUncertain`, lịch báo cáo ICT (`08:30 / 13:30 / 21:00 Asia/Ho_Chi_Minh`, `autoSent=false`), và ma trận ưu tiên nền tảng Phase 1–4.
- `docs/DATA_HYGIENE_AND_SETUP.md` — Sửa lệch biến môi trường Firebase (bỏ `FIRESTORE_DATABASE_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`; chuẩn hóa sang `FIREBASE_ADMIN_ENABLED`, `FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_ID`, ADC / `GOOGLE_APPLICATION_CREDENTIALS`) và cập nhật danh sách bảo vệ `RWA001–RWA005`, `C208`.
- `docs/SOCIVI_RELEASE_GATES.md` — Cập nhật trạng thái Gate B / Gate D theo V2.14.2.
- `tests/socivi-v3-gates.test.ts` — Cập nhật assertion `RWA005` (`PUBLISHED_HISTORY_PROTECTED`), thêm kiểm tra `HOLD` bằng `RWA099`, và bổ sung 5 bộ kiểm thử hành vi V2.14.2 (tổng cộng 22 test).

## 3. Reused from Baseline `main`
- Giữ nguyên toàn bộ `package.json`, Native Node 22 ESM, bản vá Vercel serverless (`api/index.ts`, `vercel.json`, `scripts/serverless-smoke.mjs`, `server-runtime.d.mts`).
- Giữ nguyên PWA fallback denylist trong `vite.config.ts`.
- Giữ nguyên Classic V1, V2, AI Sales OS, CRM, Consent Engine, Brand Brain, Commerce, Flow Studio, Ecosystem Connect, `firebaseAdmin.ts`, và toàn bộ hợp đồng V2.14.1 (`PayOS`, `Customer 360`, `Consent`).

## 4. Selectively Integrated PR #1 Capabilities (Code-Level)
- Thực hiện ở mức code trong sandbox (chưa thể xem remote diff PR #1 do thiếu `.git`/GitHub credentials):
  - Xác minh binary/magic-bytes/SHA-256 Drive private media cho cả `SINGLE_IMAGE` và `THREE_IMAGE_CAROUSEL`.
  - Atomic lease, tách biệt dry-run và live dispatch, stale lease -> `PROVIDER_UNCERTAIN`.
  - Pipeline POST -> bắt buộc GET readback -> `NEEDS_VISUAL_REVIEW` -> ghi ngược Sheet `R:V` hoặc `WRITEBACK_PENDING`.
  - Duyệt trực quan xác thực bởi RBAC `reviewer` trên receipt đã có từ provider.

## 5. Schema & API Changes (Additive Only)
- **Mở rộng `GET /api/ready`**: bổ sung `releaseTrack`, `livePaymentsEnabled`, `memoryFallbackActive`, `checks.persistence.v29Backend`, `checks.persistence.memoryFallbackBlocked`, `checks.persistence.firebaseContract`, `checks.scheduler.evidenceSource`.
- **Mở rộng `GET /api/socivi/customer-zero/registry/channels`**: trả 35 slot (`totalChannels: 35`, `verifiedDestinations: 16`, `missingDestinations: 19`), `knownReceipts`, `platformPriorityMatrix`, `operationsRegistry`.
- **Siết chặt `POST /api/socivi/customer-zero/rwa/readback-record`**: bỏ qua cờ `visualOrderConfirmed` từ client (luôn chuyển về `NEEDS_VISUAL_REVIEW`).
- **Route mới dưới `/api/socivi/customer-zero`**:
  - `POST /rwa/reconcile-history` (Owner/Admin/Manager + replay nonce)
  - `POST /rwa/visual-review` (Reviewer/Manager/Admin/Owner + replay nonce)
  - `POST /answer-comments` (Owner/Admin/Manager + replay nonce — ẩn `answerTextPrivate`)
  - `POST /answer-comments/:jobId/execute` (Publisher/Manager/Admin/Owner + replay nonce — fail-closed `MANUAL_COMMENT_TASK` khi thiếu quyền API chính thức)
  - `GET /operations/digest` (read verified workspace — `autoSent: false`)

## 6. Verification & Test Results (Executed Locally)
- `compile_applet` (Vite + serverless build): **PASS** (`Build succeeded`)
- `lint_applet` (`eslint firestore.rules && tsc --noEmit`): **PASS**
- `npm run typecheck`: **PASS**
- `npm run security:scan`: **PASS** (`288 files`, `0 critical findings`)
- `npm run test:all`: **PASS** (`EXIT=0`, `# fail 0` trên toàn bộ test suite; `tests/socivi-v3-gates.test.ts`: **22/22 PASS**; `Native Node ESM serverless smoke passed`)
- `npm run test:emulator`: **`NOT_RUN`** (`JAVA_MISSING` trong sandbox)
- **Ghi nhận 2 lỗi thật được test phát hiện và đã sửa**:
  1. `validateAndMapSheetHeaders`: bổ sung `.replace(/đ/g, "d")` vì `Đ`/`đ` tiếng Việt không tách dấu qua `normalize("NFD")` (đã xác nhận map đúng header `"Định dạng"`).
  2. `executeAnswerCommentJob`: cập nhật bền vững `status: "DUPLICATE_BLOCKED"` vào store khi chặn `C208`, giúp `computeOperationsDigest()` không báo sai `C208` đang chờ bình luận.

## 7. Commit & CI ID Status
- **Git Commit / Push / PR Merge / GitHub Actions CI**: **`NOT_RUN`** (môi trường sandbox không có `.git`, GitHub token, hoặc Vercel CLI/credentials).

## 8. Readiness & Safety Flags
- `billingEnabled`: `false`
- `pricingPublished`: `false`
- `trialDays`: `null`
- `SOCIVI_AUTO_LIVE_PUBLISH`: `false`
- `livePaymentsEnabled`: `false`
- `/api/ready` live production status: **`CONFIGURATION_REQUIRED`** (chờ cấu hình `REQUIRE_BACKEND_AUTH=true`, Firebase Admin ADC env, Cloud Media storage, Google OAuth, Meta OAuth và scheduler heartbeat thật).

## 9. Multi-Channel Capability Matrix (Honest Status)
| Nhóm / Nền tảng | Phase | Trạng thái Master | Trạng thái SOCIVI OAuth | Tự động đăng |
| :--- | :---: | :--- | :--- | :---: |
| Facebook Pages (`16` kênh Master gồm `P11`, `VN02`) | 1 | `VERIFIED_IN_MASTER` | `CONFIGURATION_REQUIRED` (`sociviOAuthVerified: false`) | `false` |
| `19` slot kênh chưa có destination | — | `HOLD_MISSING_DESTINATION` | `BLOCKED` (không tự suy diễn Page ID/URL) | `false` |
| Instagram Business | 2 | — | `CONFIGURATION_REQUIRED` | `false` |
| TikTok (Content Posting API) | 3 | — | `SUPPORTED` (chờ app review) | `false` |
| YouTube (Data API v3) | 3 | — | `SUPPORTED` (chờ OAuth scope) | `false` |
| LinkedIn / Zalo OA | 4 | — | `CONFIGURATION_REQUIRED` | `false` |

## 10. Duplicate Protection & Historical Reconciliation Evidence
- **`P11` (`1549809328209675`, ROAR Coffee World Menu)**: `RWA001`, `RWA002`, `RWA003`, `RWA004`, **`RWA005`** được khóa cứng (`PUBLISHED_HISTORY_PROTECTED`).
  - Receipt `RWA005`: published `2026-12-29T14:01:00+07:00`, Post ID `122108269179590929`, Permalink `https://www.facebook.com/roarcoffeeworldmenu/posts/pfbid0qjAM1RXmnz2LFdGuMoWMw1wJHnDHnSWfvPzjPgYFyDAtJDdW4xRMVch5Py332iFgl`.
- **`VN02` (`254326994722851`, Nhìn Hình Đoán Câu)**: **`C208`** được khóa cứng cả đăng bài lẫn bình luận đáp án.
  - Receipt `C208`: published `2026-12-29T13:49:00+07:00`, Post ID `1804978471627741`, Answer Comment ID `2193393741259666`.
- Cơ chế đối chiếu động `reconcileManualPublishedHistory()` đã được kiểm thử khóa thành công mã tùy ý (`RWA088`) trong persistence store.

## 11. Pilot Candidate Rationale
- Tuyệt đối **KHÔNG** dùng `RWA005` hoặc `C208` làm bài pilot (cả hai đã đăng live và được bảo vệ).
- Bài pilot kế tiếp trên `P11` phải là bài chưa từng đăng (ví dụ `RWA006` trở đi nếu đã đủ Drive binary, `APPROVED`, `QC_PASSED`, và đúng giờ lịch), chạy dry-run trước, rồi mới xem xét mở live khi đủ OAuth + phê duyệt Owner.

## 12. Blockers Requiring TIM / Owner Action
1. Đồng bộ code từ sandbox lên GitHub `main` và rà soát remote diff PR #1.
2. Cấu hình biến môi trường production (Vercel) theo `docs/DATA_HYGIENE_AND_SETUP.md`:
   - `REQUIRE_BACKEND_AUTH=true`
   - `FIREBASE_ADMIN_ENABLED=true`, `FIREBASE_PROJECT_ID=ai-studio-applet-webapp-d1040`, `FIREBASE_DATABASE_ID=ai-studio-71000a06-0271-4576-b40e-285fb49b3f03`, ADC / `GOOGLE_APPLICATION_CREDENTIALS`
   - Cloud media adapter bền vững, Google Workspace OAuth, Meta OAuth, và `SOCIVI_TOKEN_ENCRYPTION_KEY`
3. Bổ sung Page ID / URL chuẩn cho 19 slot `HOLD_MISSING_DESTINATION` trong Master Sheet (không tự đoán).
4. Chạy `npm run test:emulator` trên máy có Java/CI.

## 13. Rollback Plan
- Toàn bộ thay đổi V2.14.2 mang tính **additive** và giữ nguyên cờ an toàn (`SOCIVI_AUTO_LIVE_PUBLISH=false`, `billingEnabled=false`).
- Nếu cần quay lại bản trước, revert các tệp đã liệt kê tại Mục 2 về commit `9eaeca0066c50ec8bf0f3ad9ad7ea4b1fb6380d8`; không có migration phá hủy hay xóa dữ liệu hiện hữu.

## 14. Unexecuted Actions (Honest Log)
- Không pull/merge PR #1, không push Git, không trigger GitHub Actions CI (`NOT_RUN` — thiếu credentials).
- Không deploy Vercel production (`NOT_RUN` — theo giới hạn an toàn và thiếu credentials).
- Không tạo project/database/key Firebase mới.
- Không đăng bài thật, không bình luận thật, không bật billing hay thu phí thật.
