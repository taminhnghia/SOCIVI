# SOCIVI V2.6.0-rc.1 — Feature & Honesty Matrix (MP56–MP70)

Status labels: `VERIFIED`, `IMPLEMENTED`, `DEMO_ONLY`, `CONFIGURATION_REQUIRED`, `BLOCKED`, `PLANNED`.

| ID | Capability | Module / Route | Status | Evidence / Notes |
| --- | --- | --- | --- | --- |
| MP56 | CI Modernization, `bun.lock`, Security Scan & Java 21 Emulator Job | `.github/workflows/ci.yml`, `scripts/security-scan.mjs` | `VERIFIED` | Verified by `test:v26` & `npm run security:scan` (243 files, 0 findings) |
| MP57 | Durable Persistence Audit & LIVE Ephemeral Gate | `buildPersistenceAudit`, `/api/socivi/v26/persistence-audit` | `VERIFIED` | Blocks LIVE mode on ephemeral Vercel serverless |
| MP57 | Production Cloud Firestore Admin on Vercel | `server/persistence/firebaseAdmin.ts` | `CONFIGURATION_REQUIRED` | Requires project IAM / service account credentials |
| MP58 | Multi-Brand Hierarchy & Cross-Workspace Isolation | `/orgs-workspaces`, `/brand-switch/:brandId` | `VERIFIED` | Cross-workspace brand lookup returns `403` |
| MP59 | Unified Social Connection Diagnostics (7 core + 4 extended) | `/connections/diagnostics`, `SociviSocialConnectionCenter` | `VERIFIED` | Real env checks; zero fake connected states |
| MP59 | Live OAuth Connections (FB, IG, Threads, TikTok, YouTube, LinkedIn, X) | Provider developer apps & OAuth | `CONFIGURATION_REQUIRED` | Env credentials required before user OAuth |
| MP60 | Scheduler Reliability & Multi-Timezone Diagnostics | `/scheduler/diagnostics` | `VERIFIED` | Quiet hours, DLQ, heartbeat age & Vercel Cron notice |
| MP61 | Brand-Specific Content Master Import Templates | `/import/templates` | `VERIFIED` | ROAR (`CJ,RWM,RCF,J,NP`), NEXO (`NX`), Generic |
| MP62 | Universal Content Composer & Validator | `/composer/validate`, `SociviUniversalComposer` | `VERIFIED` | Multi-channel limits, forbidden words, Manual TXT export |
| MP63 | Media Storage Diagnostics (R2 / S3 / Firebase Storage) | `/media/diagnostics` | `VERIFIED` | Honest `local_meta_only` state until bucket set |
| MP63 | Live Cloud Binary Media Uploads | R2 / S3 / GCS bucket | `CONFIGURATION_REQUIRED` | SigV4 presigner ready; bucket credentials unset |
| MP64 | XYFlow Workflow Automation & Approval Gates | `VisualWorkflowStudio.tsx`, `aiFlowGenerator.ts` | `VERIFIED` | 34 validated templates; mandatory human approval gate |
| MP65 | Contextual AI Operations Assistant | `/assistant/ops-plan`, `SociviAiOpsAssistantPanel` | `VERIFIED` | Grounded in real workspace records; approval always required |
| MP65 | Cloud Gemini LLM Synthesis | `GEMINI_API_KEY` | `CONFIGURATION_REQUIRED` | Runs deterministically when key is unset |
| MP66 | ROAR Coffee Pilot (`CJ`, `RWM`, `RCF`, `J`, `NP`) | `/pilots/roar`, `SociviEcosystemPilotsV26Panel` | `DEMO_ONLY` | Separated inside `roar-coffee-pilot` |
| MP67 | NEXO Ecosystem Pilot (10 core brands + 4 additional) | `/pilots/nexo`, `SociviEcosystemPilotsV26Panel` | `DEMO_ONLY` | All marked `DEMO_ONLY` / `CONFIGURATION_REQUIRED` |
| MP68 | Canonical 8+6 UX, Flat Light/Dark Tokens & Mobile Support | `src/config/navigation.ts`, `src/index.css` | `VERIFIED` | Zero gradients, reduced motion, responsive tables |
| MP69 | Operations Control Center (10 real diagnostics) | `/operations/health`, `SociviOpsControlCenter` | `VERIFIED` | Tested live over HTTP in `test:v26` |
| MP70 | Commercial Billing Blueprint (`billingEnabled=false`) | `sociviOsServices.ts` | `VERIFIED` | Strictly disabled across all plans |
| MP70 | Local Firestore Emulator Run (`npm run test:emulator`) | `tests/emulator/` | `BLOCKED` | Java 11+ unavailable in build container (configured for CI) |
| — | Commercial Checkout & Paid Subscriptions | Future phase | `PLANNED` | Deferred until internal operations mature |
