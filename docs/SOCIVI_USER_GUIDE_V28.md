# SOCIVI V2.8.0-rc.1 — User Guide

SOCIVI V2.8.0-rc.1 preserves all 8 primary and 6 admin workspaces in Vietnamese and English, and adds four focused operational panels directly inside existing sections.

## 1. Connection Center (`integrations`)
- Displays every social provider with its honest connection state (`CONNECTED` only after verified OAuth completion — never assumed from environment variables alone).
- Shows PKCE S256 readiness, required scopes, expiration status, and safe disconnect controls.

## 2. Content Master Sync 2.0 (`content`)
- Imports and previews CSV / XLSX batches with **no 200-row silent cap** (verified with 500+ rows).
- Detects invalid rows and intra-batch duplicates before applying changes.
- Supports conflict policies: `protect_approved`, `skip_existing`, and `update_drafts`.
- Paginates preview rows and stores batch rollback snapshots so mistaken imports can be reverted cleanly.

## 3. AI Content Factory (`ai-studio`)
- Generates bilingual draft posts using Brand DNA rules (tone, approved hashtags, prohibited claims).
- Clearly labels output origin: `GEMINI_LIVE` (when server-side Gemini is configured) or `LOCAL_TEMPLATE_FALLBACK`.
- Flags duplicate similarity and always saves outputs as `draft` requiring human approval before publishing.

## 4. Workflow Studio 3.0 Dry-Run (`workflows` / `templates`)
- Simulates multi-node workflows (e.g., `Trigger → AI Generate → Approval → Publish`) with **zero external side effects**.
- Automatically pauses execution trace at `Approval` (`WAITING_APPROVAL`) so teams can verify governance before enabling any live workflow.

## 5. Studio 3.0, Calendar 3.0, Analytics & Inbox Guarantees
- **No silent caption truncation**: captions exceeding platform limits return validation errors instead of cutting text.
- **First comment** is stored separately from the main caption.
- **Duplicating a post** clears `externalPostIds`, `publishStatus`, `approvalStatus`, `scheduledAt`, and metrics.
- **Published items cannot be reset** to `scheduled` or `unscheduled`.
- **Analytics** keeps unmeasured values as `null` rather than `0`, and gates recommendations on ≥ 10 measured posts.
- **Inbox draft replies** always require human approval before sending.
