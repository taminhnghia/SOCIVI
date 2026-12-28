# SOCIVI V3.0 — Architecture & Channel Matrix

Positioning: **AI Customer Acquisition, Sales & Relationship OS** — *From Discovery to Loyalty. One Intelligent Platform.*

## Unified Reuse Strategy
- Preserves Classic V1 (`/`), V2 (`/v2`), all existing API aliases (`/api/platform`, `/api/v13`, `/api/socivi/*`), and existing Firestore database (`ai-studio-71000a06-0271-4576-b40e-285fb49b3f03`).
- Additive backend modules (zero duplicate DB or queues):
  - `server/services/customerZeroPilotWorker.ts`: 16-Page canonical registry (`P01..P11`, `T01..T02`, `VN01..VN03`), exact REAL P11 `Hàng đợi xuất bản` A:V 22-column contract (`post_code`, `page_name`, `canonical_page_id`, `format`, `scheduled_at_iso`, `timezone`, `caption_vi_en`, `media_url_01..03`, `drive_file_id_01..03`, `drive_folder_id`, `approval_status`, `qc_status`, `auto_dispatch_enabled`, `publish_status`, `provider_post_id`, `permalink`, `last_verified_at`, `notes`), private Drive binary/magic-byte/SHA-256 verification, durable atomic dispatch markers (`MEDIA_CHANGED`), dry-run scheduler tick, GET readback + `NEEDS_VISUAL_REVIEW` + exact-row `R:V` writeback, and ROAR Master V2.5 reference pricing tiers (`RC-RBN-ROS18-*`).
  - `server/services/sociviV3SalesOsService.ts`: Server-side durable Consent & suppression engine, Customer 360 safe merge from verified persistence, Brand Brain traceability & prompt-injection guard, 9-role AI Sales Agent runtime (`SUGGEST_ONLY` default), immutable quotation snapshot, official PayOS canonical HMAC-SHA256 webhook verification with durable atomic replay protection, and 8-channel capability matrix.
  - `server/routes/sociviV3Routes.ts`: RBAC-protected router mounted at `/api/socivi/v3` (`/capabilities`, `/consent/check`, `/consent/record`, `/consent/suppress`, `/consent/approve-outbound`, `/consent/simulate-dry-run`, `/customer360/identities`, `/customer360/merge-check`, `/brand-brain/query`, `/ai-sales/suggest`, `/quotations/draft`, `/payments/orders`, `/payments/payos/webhook`).
- Customer Zero routes under `/api/socivi/customer-zero`:
  - `GET /registry/channels`
  - `POST /rwa/validate-row`
  - `POST /rwa/verify-drive-media`
  - `POST /rwa/scheduler-tick` (dry-run default)
  - `POST /rwa/readback-record` (GET-only readback + `R:V` writeback enqueue)
  - `POST /rwa/reconcile-check`
  - `GET /roar/pricing-tiers`

## 8-Channel Capability Matrix (Default Without Live Keys)
| Channel | Publishing | Inbound Inbox | Outbound Follow-up | Consent Tracking |
| :--- | :--- | :--- | :--- | :--- |
| Facebook Pages | `SUPPORTED` | `SUPPORTED` | `UNSUPPORTED` | `SUPPORTED` |
| Facebook Messenger | `UNSUPPORTED` | `SUPPORTED` | `SUPPORTED` | `SUPPORTED` |
| Instagram Business | `SUPPORTED` | `SUPPORTED` | `SUPPORTED` | `SUPPORTED` |
| WhatsApp Business | `UNSUPPORTED` | `SUPPORTED` | `SUPPORTED` | `SUPPORTED` |
| Zalo OA | `SUPPORTED` | `SUPPORTED` | `SUPPORTED` | `SUPPORTED` |
| Viber Business | `UNSUPPORTED` | `SUPPORTED` | `SUPPORTED` | `SUPPORTED` |
| Web Chat Widget | `UNSUPPORTED` | `SUPPORTED` | `SUPPORTED` | `SUPPORTED` |
| Email | `UNSUPPORTED` | `UNSUPPORTED` | `SUPPORTED` | `SUPPORTED` |

## ROAR Customer Zero Runbook (Key Invariants)
- Customer Zero Page: `P11` — `ROAR Coffee World Menu` (`1549809328209675`).
- Historical Published (NEVER repost): `RWA001`, `RWA002`, `RWA003`, `RWA004`.
- Held Manual: `RWA005` (`APPROVED`, `QC=HOLD`, `AUTO=FALSE`, `READY_MANUAL`).
- Uncertain provider outcome enters `PROVIDER_UNCERTAIN` — reconcile via readback, never blind retry.
- Sheet writeback retry updates only `R:V` metadata — never triggers Meta publish.
