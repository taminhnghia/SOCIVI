# SOCIVI User Guide — V2.9.0-rc.1

**Bilingual Interface:** Vietnamese & English (switchable in top bar)  
**Design Modes:** Simple · Professional · Agency

## 1. Where to Find V2.9 Capabilities
Open **SOCIVI OS Hub** and navigate to:
- **Workflows / Templates** → *Durable Workflow Engine 4.0*: Trigger automation runs across 12 node categories (including `APPROVAL` gates). If a run pauses at approval or the server restarts, resume it safely from the persisted checkpoint.
- **Integrations** → *OAuth & Credential Vault (V2.9)*: Review honest connection states (`CONNECTED`, `DISCONNECTED`, `CONFIGURATION_REQUIRED`, `PERMISSION_REQUIRED`, `TOKEN_EXPIRED`, `APP_REVIEW_REQUIRED`, `MANUAL_ONLY`), launch PKCE S256 OAuth sessions when configured, revoke connections, or rotate encryption keys.
- **Agency / Settings** → *Enterprise Operations (V2.9)*: Inspect durable store backend health, run redacted workspace backups, preview non-destructive migrations, check honest operational metrics (`null` indicates unconfigured/unavailable telemetry rather than `0`), and track ROAR Coffee / NEXO pilot checklists.

## 2. Publishing Safety Rules
- Every AI-generated post starts in **`draft`** status and must pass Brand DNA / human review before scheduling.
- Bulk approval skips already-published posts to prevent accidental overwrites.
- If a network timeout causes an uncertain outcome, the publishing job halts in **`confirmation_pending`** for manual verification before retrying.
- Rescheduling or canceling a post updates both the content record and its linked durable publishing job together.

## 3. Honest Status Guide
- **`CONFIGURATION_REQUIRED`**: External credentials (OAuth app, Firestore Admin, cloud storage, Google Sheets, or Gemini key) are not yet configured.
- **`MANUAL_ONLY`**: Post can be exported/copied for manual publishing while live API integration is pending.
- **`billingEnabled = false`**: All commercial billing features remain disabled during internal pilot operations.
