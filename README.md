# SocialFlow V1.3 (`1.3.0-rc.1`)

Nền tảng quản trị nội dung AI, bán hàng đa kênh, Social Connect Hub, Unified Inbox, AI Sales Assistant, Knowledge Base, CRM Customer 360, Workflow Automation, Revenue Attribution và Coffee Business Suite.

## Kiến trúc hiện tại
- **Frontend**: React 19, TypeScript 7, Vite 8, Tailwind CSS 4, PWA (`vite-plugin-pwa`).
- **Backend**: Node.js 22 + Express 4 (`server.ts`, `/api/v13/*`) & Vercel Serverless entry (`api/index.ts`).
- **Database / Auth**: Firebase Authentication & Cloud Firestore (client SDK + opt-in server-side `firebase-admin` ADC), `FileQueueRepository` atomic JSON persistence trên Node.js server.
- **AI Engine**: Hỗ trợ `auto | gemini | local` với `@google/genai` và engine nội bộ.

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
npm test
npm run test:v13
npm run test:integration
npm run test:smoke
npm run test:e2e
npm run build
```

## Tài liệu vận hành V1.3
- `docs/V13_BASELINE_AUDIT.md`, `docs/V13_IMPLEMENTATION_PLAN.md`, `docs/V13_PROGRESS.md`
- `docs/V13_ARCHITECTURE.md`, `docs/V13_FEATURE_MATRIX.md`, `docs/SOCIAL_PROVIDER_SETUP.md`
- `docs/V13_TEST_REPORT.md`, `docs/V13_PRODUCTION_CHECKLIST.md`, `docs/V13_KNOWN_LIMITATIONS.md`
- `docs/FIRESTORE_QUEUE_SETUP.md`, `docs/SCHEDULER_24_7_SETUP.md`, `docs/VERCEL_DEPLOYMENT.md`, `docs/ENVIRONMENT_VARIABLES.md`
