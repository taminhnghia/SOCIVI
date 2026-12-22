# SocialFlow V1.2 — Upgrade Plan

## Mục tiêu
Nâng cấp SocialFlow từ V1.1 lên **V1.2.0-rc.1** (hoặc `V1.2.0` khi đủ điều kiện production gate) theo hướng ổn định, trung thực dữ liệu, bền vững hàng đợi, bảo mật backend, kiểm thử tự động và tài liệu vận hành đầy đủ — giữ nguyên 100% tính năng, dữ liệu và nhận diện thương hiệu hiện tại.

## Thứ tự thực thi theo độ ưu tiên

| Phase | Hạng mục | Ưu tiên | Mục tiêu chính |
|---|---|---|---|
| **Phase 0** | Audit & Baseline | P0 | Kiểm tra mã nguồn, chạy baseline typecheck/build, lập bộ `docs/` |
| **Phase 1** | True Automation Engine | P0 | State machine 12 trạng thái, `DEMO`/`LIVE` mode, không báo `published` giả, UTC/+07:00 chuẩn |
| **Phase 2** | Persistent Queue & Scheduler | P0 | Lưu trữ bền vững (adapter JSON atomic + schema Firestore `workspaces/{id}/...`), lease locking, idempotency, backoff jitter (1m/3m/10m/30m), `Retry-After`, hướng dẫn Vercel/external cron |
| **Phase 3** | Auth, RBAC & Data Isolation | P0 | Middleware xác thực phiên & Firebase ID token, phân tách `super_admin` vs workspace owner, fail-closed cho cron/webhook khi cấu hình production, bổ sung `firestore.rules` cho `workspaces/{workspaceId}/*` |
| **Phase 4** | Modular Architecture Refactor | P1 | Tách module types, persistence, middleware, logger, validators, order reliability khỏi `server.ts` & `autonomousRuntime.ts` (giữ nguyên toàn bộ API endpoints tương thích ngược) |
| **Phase 5** | AI Engine Optimization | P1 | Interface provider chung, chế độ `auto / gemini / local`, metadata engine thực tế (`X-AI-Engine-Used`), chống gửi request trùng, validate JSON an toàn |
| **Phase 6** | Real Social Integrations | P1 | Capability matrix 5 nền tảng (FB Pages, IG Pro, TikTok, YouTube, Zalo OA) với trạng thái chuẩn & adapter kiểm tra điều kiện cấu hình |
| **Phase 7** | Order, Payment & Shipping Reliability | P1 | Chống đơn trùng, tính tổng VNĐ số nguyên phía backend, dedup webhook ngân hàng theo `bankRef`, chặn mã vận đơn giả ở Live Mode |
| **Phase 8** | Observability & System Health | P1 | Structured logging ẩn secret, `/api/system/health`, quản trị job queue (xem, lọc, retry, hủy) không dùng số liệu ngẫu nhiên |
| **Phase 9** | UX, Performance & PWA | P2 | Giữ giao diện hiện tại, bổ sung trạng thái đồng bộ & thông tin chế độ `DEMO`/`LIVE` rõ ràng trong tab vận hành/hệ thống |
| **Phase 10** | Automated Testing & CI | P1 | Unit/integration tests dùng `node:test` + `tsx --test` cho Automation, Auth, AI, Order/Payment/Shipping + `.github/workflows/ci.yml` |
| **Phase 11** | Documentation & Release Prep | P1 | `README.md`, `CHANGELOG.md`, `.env.example` và bộ docs vận hành đầy đủ |
| **Phase 12** | Final Quality Gate | P0 | Chạy `typecheck`, `lint`, `test`, `build`, đối chiếu checklist và báo cáo trung thực |
