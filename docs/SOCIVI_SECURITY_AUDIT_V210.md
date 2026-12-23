# SOCIVI Security Audit — V2.10.0-rc.1

## 1. Automated Scan Results (Measured)
- `bun audit --audit-level=high`: **0 vulnerabilities found** (918 packages checked, 4 below `--audit-level=high`).
- `npm run security:scan`: **260 files checked, 0 critical findings**.
- `eslint firestore.rules && tsc --noEmit`: **PASS (0 errors)**.

## 2. Trust-Boundary Hardening Applied (MP116)
| Untrusted Client Input | V2.10 Enforcement |
| --- | --- |
| `verifiedByProvider` | Ignored on user routes; derived strictly from verified worker authentication (`authSource === "worker_secret"`). Forged client attempts are logged to `auditEvents`. |
| `authorizedReconciler` | Forced `false` on HTTP worker confirm routes; reconciliation requires trusted internal control. |
| `requireApproved` / `requireVerifiedAccount` | Forced `true` server-side on both `/api/socivi/v29/queue/schedule` and `/api/socivi/v210/publish/schedule`. |
| `actor` / `approver` | Derived from verified session (`getAuthContext(req)?.member.email`), never from request body. |
| `workerId` / worker auth | Derived from `requireInternalWorkerAuth` (timing-safe Bearer secret + 5-min timestamp drift + nonce replay cache). |
| `workspaceQuotaBytes` | Server-enforced ceiling in transactional quota ledger (`__quota_ledger__`). |
| `remoteObjectVerified` | Forced `false` on user `/verify` route so clients cannot spoof `durableCloudStored=true`. |
| Kill switch toggle | Requires authenticated publisher/admin role or valid internal worker credential (`403` otherwise). |

## 3. Additional Safeguards Verified
- Timing-safe webhook subscription challenge check (`INBOX_WEBHOOK_VERIFY_TOKEN`).
- Strict tenant isolation via `resolveVerifiedWorkspace` across user and worker APIs.
- Access tokens and encrypted envelopes are never returned from `/connections` or portable backups.
- Live publishing kill switch (`SOCIVI_LIVE_PUBLISH_KILL_SWITCH=true` or durable workspace override) halts all live scheduling and worker execution immediately.
