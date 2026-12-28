# SOCIVI V3.0 — Architecture & Channel Matrix

Positioning: **AI Customer Acquisition, Sales & Relationship OS** — *From Discovery to Loyalty. One Intelligent Platform.*

## Unified Reuse Strategy
- Preserves Classic V1 (`/`), V2 (`/v2`), all existing API aliases (`/api/platform`, `/api/v13`, `/api/socivi/*`), and existing Firestore database (`ai-studio-71000a06-0271-4576-b40e-285fb49b3f03`).
- Additive backend modules (zero duplicate DB or queues):
  - `server/services/customerZeroPilotWorker.ts`: 16-Page canonical registry (`P01..P11`, `T01..T02`, `VN01..VN03`), P11 A:V queue parser/validator, publish lifecycle state machine, idempotency & payload hash drift (`MEDIA_CHANGED`), reconciliation helper, writeback-only patch builder, ROAR Master V2.5 reference pricing tiers (`RC-RBN-ROS18-*`).
  - `server/services/sociviV3SalesOsService.ts`: Consent & suppression engine, Customer 360 safe merge, Brand Brain traceability & prompt-injection guard, 9-role AI Sales Agent runtime (`SUGGEST_ONLY` default), immutable quotation snapshot, PayOS/VietQR webhook HMAC/replay/amount verification, and 8-channel capability matrix.
  - `server/routes/sociviV3Routes.ts`: RBAC-protected router mounted at `/api/socivi/v3`.
- Dry-run Customer Zero routes added under `/api/socivi/customer-zero`:
  - `GET /registry/channels`
  - `POST /rwa/validate-row`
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
