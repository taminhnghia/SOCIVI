# SOCIVI User Guide — V2.10.0-rc.1

**Bilingual UI:** Vietnamese (default for VN workspaces) & English  
**Modes:** `SIMPLE` · `PROFESSIONAL` · `AGENCY`

## 1. Navigation by Mode (MP128)
- **SIMPLE**: Overview · Calendar · Content · Publishing · Inbox · Analytics
- **PROFESSIONAL**: Adds Creative Studio · Automation
- **AGENCY**: Adds Clients · Permissions · Go-Live Control

## 2. 6-Step Guided Onboarding Wizard
1. Create workspace (`Tạo workspace`)
2. Add brand (`Thêm thương hiệu`)
3. Connect social account (`Kết nối mạng xã hội`) — start with Facebook Pages (Priority 1)
4. Create first post (`Tạo bài viết đầu tiên`)
5. Preview and approve (`Xem trước & duyệt`)
6. Schedule or publish (`Lên lịch hoặc đăng`)

## 3. Go-Live Control & Kill Switch (Settings → V2.10 Readiness Panel)
- Review all 11 subsystem readiness checks (`IMPLEMENTED_AND_TESTED`, `IMPLEMENTED_NOT_LIVE_VERIFIED`, `CONFIGURATION_REQUIRED`, `PERMISSION_REQUIRED`).
- Inspect the real scheduler heartbeat (`lastExecutionAt`, `nextExpectedRunAt`, backlog, and DLQ counts).
- Confirm kill switch state before scheduling any live pilot post.
- Demo/seed content is never auto-published; human confirmation is always mandatory before the first live publish.
