# SocialFlow V1.3 — Implementation Plan (`1.3.0-rc.1`)

## Milestone Mapping

| Milestone | Scope | Key Modules |
| --- | --- | --- |
| M1 | V1.2.2 Stability Gate & Audit | `docs/V13_BASELINE_AUDIT.md`, `docs/V13_IMPLEMENTATION_PLAN.md`, `docs/V13_PROGRESS.md` |
| M2–M4 | Social Connect Hub & Provider Architecture (6 providers, Facebook Pages priority) | `server/integrations/social/{types,providers,providerRegistry,socialService}.ts` |
| M5 | Omnichannel Publisher Validation, AI Adaptation & Approval Workflow | `src/features/publisher/publisherEngine.ts` |
| M6 | Unified Social Inbox Service & Idempotent Webhook Processing | `server/services/inboxService.ts` |
| M7 | Business Knowledge Base (Versioned, Approved-Only Retrieval, Citations) | `server/services/knowledgeBaseService.ts` |
| M8 | AI Sales Assistant (11 Intents, `OFF/ASSIST/AUTO_FAQ`, Handoff Guardrails) | `server/services/aiSalesAssistantService.ts` |
| M9 | Smart CRM & Customer 360 (Duplicate Detection, Lead Scoring, Segments, Pipeline) | `src/features/crm/customer360Engine.ts` |
| M10 | Customer Journey Automation Engine (Loop Guard, Quiet Hours, Opt-Out, Dry Run) | `src/features/workflows/workflowEngine.ts` |
| M11 | Revenue Attribution & Content Intelligence (PII-Free UTM, ROAS/ROI, `N/A` Honesty) | `src/features/attribution/revenueEngine.ts` |
| M12 | Coffee Business Suite (Optional: COGS, Break-Even, Repurchase Forecast, AI Consultant) | `src/features/coffee/coffeeSuiteEngine.ts` |
| M13 | AI Daily Business Briefing (Backend-Calculated Local/Gemini Synthesis) | `server/services/briefingService.ts` |
| M14 | V1.3 API Router, Lazy-Loaded Growth Hub UI & Mobile-First Entry | `server/routes/v13Routes.ts`, `src/features/dashboard/V13GrowthHubView.tsx`, `server.ts`, `src/App.tsx` |
| M15 | Automated Unit/E2E Tests, Documentation & Final Quality Gate | `tests/v13.test.ts`, `tests/e2e/v13.e2e.test.ts`, `docs/V13_*.md`, `README.md`, `CHANGELOG.md` |
