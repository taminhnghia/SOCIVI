# SOCIVI V2.4 Deferred & Feature-Gated Services

To keep internal operations stable and cost-free (`billingEnabled = false`), the following services remain intentionally disabled (`CONFIGURATION_REQUIRED` or `PLANNED`) until explicitly enabled:

- **Paid Cloud Object Storage (S3 / R2 / GCS):** Disabled; local metadata indexing (`local_meta`) active.
- **Commercial Billing / Payment Gateways:** Disabled (`billingEnabled = false`).
- **Live Third-Party Social Auto-Publishing APIs:** Blocked without verified workspace tokens and explicit LIVE approval; use **Manual Publishing Workbench** (`MANUAL_REPORTED`) instead.
- **Paid External LLM Inference:** Disabled by default in Copilot; local rule-based guidance runs with zero external spend.
- **Firebase Emulator CI Suite:** Deferred in container environment pending Java 11+ runtime.
