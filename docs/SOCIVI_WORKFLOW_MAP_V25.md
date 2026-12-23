# SOCIVI V2.5.0-rc.1 — Operational Workflow Map (MP45–MP52)

## 1. End-to-End Content-to-Conversion Loop
1. **Plan (`planning`):** Inspect scheduled dates via `GET /api/socivi/v25/planning/gaps?days=14`, create or duplicate 7/30/90/365-day campaigns (`Campaign Planner Pro`), and review channel conflicts.
2. **Create & Import (`content` / `creative-studio`):** Create drafts directly, generate storyboards/SRT/prompts in Creative Studio, or run Magic Import 4.0 / Smart Content Factory batches with duplicate protection and rollback.
3. **Review & Approve (`publishing/approvals`):** Submit content into the canonical 12-state lifecycle (`IDEA → DRAFT → IN_REVIEW → APPROVED → SCHEDULED → PUBLISHING → PUBLISHED`, plus `NEEDS_REVISION`, `FAILED`, `PARTIALLY_PUBLISHED`, `CANCELLED`, `ARCHIVED`). Maker-checker rules block self-approval and force reapproval on content version drift.
4. **Publish (`publishing`):**
   - **DEMO:** Simulates outcomes with zero external calls.
   - **MANUAL:** Exports TXT/JSON package, operator posts manually, confirms URL once per destination (`MANUAL_REPORTED`).
   - **LIVE:** Hard-locked until durable cloud persistence and valid provider credentials are verified.
5. **Engage & Convert (`engagement`):** Manage Unified Inbox events, KB-grounded AI draft replies (requiring human handoff when uncertain), UTM builder, SLA tracking, and ERP handoff contracts.
6. **Automate (`automation`):** Use pre-built workflow templates (34 validated templates) or XYFlow visual builder with mandatory human approval gates before publishing.
7. **Measure Honestly (`analytics`):** External provider metrics remain explicitly marked unavailable when unconnected. Operators log real manually exported numbers via `POST /api/socivi/v25/analytics/manual-report` (`MANUAL_REPORTED`).

## 2. Startup & Data-Fetch Flow (V2.5 Optimization)
```text
Browser Mount -> GET /api/socivi/v25/dashboard (single aggregate call)
              -> GET /api/socivi/content (active workspace list)
Tab Switch    -> AbortController cancels superseded request
              -> On-demand fetch for ai-agents / integrations / settings / planning gaps / manual reports
```

## 3. Operational Recovery & Safety Gates
- **Quiet Hours & Pause/Resume:** Midnight-crossing timezone-aware scheduler guard (`Asia/Ho_Chi_Minh` default).
- **Backup & Restore (MANUAL Mode):** Safe JSON export/import strips all secret-like keys via `src/utils/localBackup.ts`.
