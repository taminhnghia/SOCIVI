# SOCIVI (`2.1.0-rc.1`) — Unified AI Social Automation OS

*One Platform. Infinite Possibilities.* — *Create. Automate. Publish. Convert.* (*Sáng tạo. Tự động hóa. Lan tỏa. Chuyển đổi.*)

Nền tảng hợp nhất quản trị nội dung AI với 9 mục điều hướng chính, 3 chế độ trải nghiệm (`Simple`, `Professional`, `Agency`), Magic Upload 2.0 (7 bước), Media Storage Adapters (tắt mặc định các dịch vụ trả phí khi chưa cấu hình), OnePost (11 provider adapters), Flow Studio (30 nodes / 30 templates), 8 AI Agents có giới hạn quyền/chi phí, 19 Universal Connect Adapters, 10 Business Ecosystem Contracts (9 sự kiện chuẩn hóa) và 6 cấu trúc gói SaaS (`billingEnabled: false`).

## Cài đặt & Chạy local
```bash
npm ci
cp .env.example .env
npm run dev
```

## Kiểm thử & Build
```bash
npm run typecheck
npm run lint
npm run test:v21
npm run test:socivi
npm run test:mp02
npm test
npm run test:v13
npm run test:integration
npm run test:smoke
npm run test:e2e
npm run build
```

## Tài liệu SOCIVI V2.1
- `docs/SOCIVI_V21_ARCHITECTURE.md`
- `docs/SOCIVI_V21_FEATURE_MATRIX.md`
- `docs/SOCIVI_V21_TEST_REPORT.md`
- `docs/SOCIVI_V21_DEPLOYMENT.md`
- `docs/SOCIVI_V21_KNOWN_LIMITATIONS.md`
- `docs/SOCIVI_V21_PRODUCTION_CHECKLIST.md`

Tài liệu trước đó: `docs/SOCIVI_ARCHITECTURE.md`, `docs/VERCEL_DEPLOYMENT.md`, `docs/SCHEDULER_24_7_SETUP.md`, `docs/FIRESTORE_QUEUE_SETUP.md`.
