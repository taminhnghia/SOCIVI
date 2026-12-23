# SOCIVI V2.8.0-rc.1 — Ecosystem Pilot Status

- **Billing Flag**: `billingEnabled=false`
- **Data Honesty Policy**: All pilot states reflect verified workspace configurations; no live metrics or official schedules are fabricated.

## 1. ROAR Coffee Pilot
- **Brand Segments**: `CJ`, `RWM`, `RCF`, `J`, `NP`
- **Official Schedule Loaded**: `false` (`DEMO_ONLY` sample content only until official ROAR master sheet is imported via Content Master Sync 2.0)
- **Live Publishing**: `CONFIGURATION_REQUIRED` (awaiting real OAuth app review & account connection in Connection Center)
- **Recommended Pilot Workflow**:
  1. Import official ROAR content spreadsheet via **Content Master Sync 2.0** using `protect_approved` mode.
  2. Configure Brand DNA prohibited claims and approved hashtags.
  3. Generate bilingual drafts in **AI Content Factory** (always saved as `draft`).
  4. Verify schedule spacing in **Smart Calendar 3.0** (`Asia/Ho_Chi_Minh`).
  5. Test automation trace with **Workflow Studio 3.0 Dry-Run** (`WAITING_APPROVAL`).

## 2. NEXO Ecosystem Pilot
- **Registered Brands**: `14` NEXO ecosystem brands (verified via `GET /api/socivi/v28/pilots`).
- **Workspace Isolation**: Cross-tenant access blocked with HTTP `403`.
- **Current Stage**: Internal readiness & dry-run validation (`DEMO_ONLY` / `CONFIGURATION_REQUIRED` for live channels).

## Pilot Exit Criteria Before Live Rollout
1. GitHub Actions CI (`verify`, `security`, `firebase-emulator`) green on `main`.
2. `SOCIVI_TOKEN_ENCRYPTION_KEY` and required social OAuth credentials configured in production secrets.
3. At least one real brand account connected and verified via OAuth PKCE S256 (not env-var inferred).
4. Official ROAR schedule imported with zero invalid/unresolved rows and human approval completed.
5. Durable cloud object storage configured to flip Smart Media `durableCloudStored` to `true`.
