# SocialFlow V1.3 — Architecture (`1.3.0-rc.1`)

## Overview

SocialFlow V1.3 extends V1.2.2 with modular Social Commerce & AI Growth services without inflating `src/App.tsx` or `server.ts`:

```
server/
  integrations/social/
    types.ts             # Canonical 6-provider interface, 9 statuses, capability matrix
    providers.ts         # Facebook Pages (Graph API v21.0) + honest adapters for 5 providers
    providerRegistry.ts  # Registry & priority ordering
    socialService.ts     # Server-side token vault (never returned), fan-out publish, retry-failed-only
  services/
    inboxService.ts           # Unified Inbox, webhook eventId idempotency, out-of-order sorting
    knowledgeBaseService.ts   # Versioned KB, approved-only retrieval, live catalog overlay, anti-injection
    aiSalesAssistantService.ts# 11 intents, OFF/ASSIST/AUTO_FAQ, mandatory human handoff guardrails
    briefingService.ts        # Deterministic backend-metric Daily Business Briefing
  routes/
    v13Routes.ts              # Mounted at /api/v13/*

src/features/
  publisher/publisherEngine.ts     # Validation, AI adaptation, approval re-check, per-account fan-out
  crm/customer360Engine.ts         # Duplicate flagging, confirm-merge, lead scoring, segments, opt-out
  workflows/workflowEngine.ts      # Trigger/Condition/Action/Delay/Approval/End + loop/quiet-hours/opt-out
  attribution/revenueEngine.ts     # PII-free UTM, AOV/CR/ROAS/ROI, tx dedup, N/A honesty
  coffee/coffeeSuiteEngine.ts      # Optional g<->kg, COGS/break-even, repurchase forecast, grounded consultant
  dashboard/V13GrowthHubView.tsx   # Lazy-loaded chunk (36.50 kB / 8.73 kB gzip) mounted inside OverviewView
```

## Bundle Impact (Before vs After)

| Metric | V1.2.2-rc.1 | V1.3.0-rc.1 | Delta |
| --- | --- | --- | --- |
| Main entry `index-*.js` | `447.39 kB` (`129.31 kB` gzip) | `447.39 kB` (`129.30 kB` gzip) | **0 kB** |
| New lazy chunk `V13GrowthHubView` | — | `36.50 kB` (`8.73 kB` gzip) | Lazy loaded |
| PWA precache | `141 entries` (`9327.69 KiB`) | `142 entries` (`9370.15 KiB`) | `+42.46 KiB` |
| Build time | `4.26s` | `3.85s` | `-0.41s` |

## Security Boundaries

- **Tokens stay server-side:** `SocialHubService` strips `accessToken` / `refreshToken` before returning public records; never written to `localStorage` or logs.
- **Prompt-injection mitigation:** `sanitizeAsUntrustedData()` treats external messages and KB text strictly as data.
- **Financial & consent integrity:** AI cannot confirm payments, alter prices, invent promos, or bypass `marketingConsent === false`.
- **Workspace isolation:** Every V1.3 service keys state strictly by `workspaceId`.
