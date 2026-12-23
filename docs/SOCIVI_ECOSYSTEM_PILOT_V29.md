# SOCIVI Ecosystem Pilot Guide — V2.9.0-rc.1

**Mode:** Internal Ecosystem Pilot (`billingEnabled = false`)  
**Official Schedule Loaded:** `false` (no fabricated post dates or fake metrics)

## 1. Pilot 1 — ROAR Coffee
- **Tagline (VI):** `Khơi bản lĩnh. Đậm chất riêng.`
- **Tagline (EN):** `Igniting Courage. Defining Character.`
- **Core Content Series (6):**
  1. `Coffee Journey`
  2. `World Menu`
  3. `Coffee Fast`
  4. `Nutrition 360`
  5. `Coffee Journal`
  6. `Coffee Market News`
- **Target Workflow:** Persistent Brand DNA (MP107) → AI draft generation (`draft` only, MP106) → Media validation (MP104) → Human approval (`bulkApproveWorkspaceContent`, MP105) → Scheduled durable job with fencing token (MP102).

## 2. Pilot 2 — NEXO Multi-Brand Workspace
- Demonstrates strict tenant isolation (`workspaces/{workspaceId}/...`), 10-role RBAC enforcement (MP112), and cross-brand operational reporting (`null` vs `0`, MP111).

## 3. 8-Step Guided Onboarding Checklist
1. Verify workspace & Brand DNA profile.
2. Assign team roles using the 10-role RBAC matrix.
3. Confirm durable persistence backend and create a baseline redacted backup.
4. Configure encryption key & optional previous keys for rotation.
5. Connect social accounts via PKCE S256 OAuth (or mark `MANUAL_ONLY`).
6. Validate media assets against size, magic-byte, PNG dimension, and video duration rules.
7. Test one dry-run workflow through the `APPROVAL` checkpoint and resume flow.
8. Load the official ROAR Coffee editorial calendar and review first operational report.
