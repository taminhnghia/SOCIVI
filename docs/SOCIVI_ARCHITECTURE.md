# SOCIVI V2.0 — Architecture & Documentation Index (`2.0.0-rc.1`)

- **Brand**: SOCIVI — *AI Social Automation OS*
- **Tagline**: *Create. Automate. Publish. Convert.* | *Sáng tạo. Tự động hóa. Lan tỏa. Chuyển đổi.*
- **Brand Statement**: *One Platform. Infinite Possibilities.*
- **Design System**: Flat, accessible, zero gradients (`#101C35` primary, `#2DD4BF` teal accent, `#6366F1` AI accent, `#F8FAFC` light background).

## Documentation Map
| Document Topic | File |
| --- | --- |
| Architecture, DB Schema, API Reference, Env Reference | `docs/SOCIVI_ARCHITECTURE.md` (this doc) + `docs/SF_MP02_ARCHITECTURE.md` |
| Feature Matrix & Status (`PASS` / `ADAPTER` / `FEATURE-GATED`) | `docs/SOCIVI_FEATURE_MATRIX.md` |
| Node Catalog (30 nodes) & Workflow Templates (30 templates) | `docs/SF_MP02_WORKFLOW_CATALOG.md` + `server/workflows/workflowTemplates.ts` |
| Content Package Specification (`campaign.socivi.zip` v2.0) | `docs/SOCIVI_CONTENT_PACKAGE_SPEC.md` |
| Test Report, Known Limitations, Production Checklist | `docs/SOCIVI_TEST_REPORT.md` |
| Security Guide & Integration Guide | See security rules below + `docs/SOCIAL_PROVIDER_SETUP.md` |
| Vercel Deployment & Scheduler | `docs/VERCEL_DEPLOYMENT.md`, `docs/SCHEDULER_24_7_SETUP.md`, `docs/FIRESTORE_QUEUE_SETUP.md` |
| Changelog | `CHANGELOG.md` |

## API Route Hierarchy (Backward Compatible)
- **`/api/socivi/*`** — Primary SOCIVI V2.0 OS API (`info`, `magic-upload/*`, `packages/*`, `workflows/ai-generate`, `brand-brain/check`, `campaigns/autopilot`, `agents`, `universal-connect`, `ecosystem-contracts`, `plans`, `pilot/roar/seed`, plus all mounted platform routes).
- **`/api/platform/*`** — Legacy SF-MP02 alias preserved untouched.
- **`/api/v13/*`** — Legacy V1.3 Social Commerce & AI Growth alias preserved untouched.

## Security Guarantees
- Upload guards reject ZIP path traversal (`..`, absolute paths), forbidden executable extensions (`.exe`, `.sh`, `.svg`, `.html`, `.js`, etc.), payloads > 25 MB, > 200 entries, uncompressed > 50 MB, and compression ratios > 100x.
- Outbound HTTP/import URLs enforce SSRF checks blocking `localhost`, `127.0.0.1`, `::1`, `169.254.169.254`, and `.internal`.
- `.socivi.zip` export recursively strips keys matching `secret|token|apikey|password|credential|authorization` and emits SHA-256 checksums for every packaged file.
- Zero `eval()` or `new Function()` anywhere in Flow Studio or expression evaluation.
- AI agents never autonomously publish, send messages, or spend money (`autonomousPublishAllowed: false`).
