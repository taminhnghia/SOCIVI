# SOCIVI V2.0 — Feature Matrix (`2.0.0-rc.1`)

| Module | Status | Notes |
| --- | --- | --- |
| Brand Identity & Flat UI (`SOCIVI`, `#101C35` / `#2DD4BF` / `#6366F1`) | **IMPLEMENTED** | Centralized `src/config/brand.ts`, flat `icon.svg`, `SociviLogo`, PWA manifest, HTML meta, footers. |
| Magic Upload (XLSX/CSV/DOCX/TXT/MD/JSON/ZIP) | **IMPLEMENTED** | Hardened against ZIP bombs, path traversal, executable files, SSRF; 150-item x 3-image scale tested. |
| Portable Content Package (`campaign.socivi.zip` v2.0) | **IMPLEMENTED** | SHA-256 manifest checksums, tamper detection, automatic secret stripping. |
| OnePost & 11 Social Provider Adapters | **ADAPTER / DEMO** | 6 core + 5 extended adapters; live publishing requires official OAuth tokens. |
| Content Master Data (Table/Calendar/Kanban/Gallery/Timeline) | **IMPLEMENTED** | Bulk edit/approve, filters, CSV/JSON export, version history. |
| Flow Studio (Simple / Visual `@xyflow/react` / AI Mode) | **IMPLEMENTED** | 30 typed core nodes, 30 validated templates, human review gate on AI flows, `n8nCompatible: false`. |
| Durable Workflow Engine | **IMPLEMENTED (Node File)** | Checkpoints, idempotency, leases, DLQ, approval pause/resume, HMAC verify. Serverless defaults to `memory-ephemeral` until Firestore IAM wired. |
| Brand Brain Compliance Checker | **IMPLEMENTED** | Forbidden word audit, tone/hashtag check, brand-scoped context. |
| AI Content Factory & Campaign Autopilot | **IMPLEMENTED** | 7/30/90/365-day factory + multi-day autopilot planner with approval separation. |
| AI Agent Team (8 Scoped Agents) | **IMPLEMENTED** | Roles, allowed tools, budget caps, mandatory human approval gates. |
| Media & Video Studio | **METADATA / ADAPTER** | Folders, tags, aspect ratios, watermark presets, 30s (3x10s) storyboard template. External FFmpeg worker & signed object storage deferred. |
| Universal Connect (19 Adapters) | **CONTRACT / ADAPTER** | SSRF-guarded catalog covering n8n, Make, Zapier, Postiz, Buffer, Drive, Sheets, OneDrive, S3, R2, Airtable, Gmail, Telegram, Slack, WordPress, RSS, Shopify, REST, Webhooks. |
| Business Ecosystem (10 Contracts) | **CONTRACT / SANDBOX** | ROAR Coffee, NEXO ERP, NEXO One, VinaOffice, NTrip, NTrip Pro, NESTRA, NESTRA Pro, BIZBOX, Vista24. |
| ROAR Coffee Pilot V2.0 | **IMPLEMENTED (DEMO)** | Isolated `roar-coffee-pilot` workspace, 9 series, 8 content codes, 3-image packs, 2 posts/day + video. |
| Public Landing Showcase | **IMPLEMENTED** | Flat showcase in `SociviLandingShowcase.tsx` (zero fake testimonials/stats). |
| Commercial SaaS Plans & Billing | **FEATURE-GATED** | Plan/quota blueprints only (`billingEnabled: false`). |
