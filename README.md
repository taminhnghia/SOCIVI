# SOCIVI (`2.2.0-rc.1`) — Autonomous AI Social & Business Growth OS

*One Platform. Infinite Possibilities.* — *Create. Automate. Publish. Convert.* (*Sáng tạo. Tự động hóa. Lan tỏa. Chuyển đổi.*)

Nền tảng hợp nhất quản trị nội dung AI với 10 repositories / 15 collections (Firestore, Local JSON, Demo Memory), 12 vai trò RBAC, Media Storage SigV4 (R2 / S3 / Firebase Storage), Scheduler 2.0 + Worker độc lập (`npm run worker`), Creative Studio (Canvas PNG + SRT), Flow Studio (**34 templates**), **10 AI Agents** có kiểm soát phê duyệt, **15 TIM Ecosystem Contracts**, pilot cô lập `roar-coffee-pilot` và `nexo-pilot` (`DEMO` mode), cùng 6 cấu trúc gói SaaS (`billingEnabled: false`).

## Cài đặt & Chạy local
```bash
npm ci
cp .env.example .env
npm run dev
```

## Chạy Worker độc lập (ngoài Vercel)
```bash
SCHEDULER_MODE=dedicated-worker npm run worker
```

## Kiểm thử & Build
```bash
npm run typecheck
npm run lint
npm run test:v22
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

## Tài liệu SOCIVI V2.2
- `docs/SOCIVI_ARCHITECTURE_V22.md`
- `docs/SOCIVI_FEATURE_MATRIX_V22.md`
- `docs/SOCIVI_TEST_REPORT_V22.md`
- `docs/SOCIVI_SECURITY_AUDIT.md`
- `docs/SOCIVI_FIRESTORE_SETUP.md`
- `docs/SOCIVI_MEDIA_STORAGE_SETUP.md`
- `docs/SOCIVI_SCHEDULER_SETUP.md`
- `docs/SOCIVI_SOCIAL_CONNECTION_GUIDE.md`
- `docs/SOCIVI_ROAR_PILOT.md`
- `docs/SOCIVI_NEXO_PILOT.md`
- `docs/SOCIVI_PRODUCTION_CHECKLIST.md`
- `docs/SOCIVI_DEFERRED_SERVICES.md`
