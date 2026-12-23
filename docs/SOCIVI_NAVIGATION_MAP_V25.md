# SOCIVI V2.5.0-rc.1 — Canonical Navigation Map (MP44)

Source of truth: `src/config/navigation.ts`.

## 1. Primary Workspaces (8)
| # | ID | Vietnamese | English | Sub-Views | Modes |
| --- | --- | --- | --- | --- | --- |
| 1 | `home` | Tổng quan | Home | `overview` | simple, professional, agency |
| 2 | `planning` | Kế hoạch | Planning | `calendar`, `campaigns` | simple, professional, agency |
| 3 | `content` | Nội dung | Content | `content`, `magic-upload`, `media` | simple, professional, agency |
| 4 | `creative-studio` | Sáng tạo | Creative Studio | `ai-studio` | simple, professional, agency |
| 5 | `publishing` | Xuất bản | Publishing | `publish`, `manual-publish`, `approvals` | simple, professional, agency |
| 6 | `engagement` | Tương tác | Engagement | `inbox`, `commerce` | simple, professional, agency |
| 7 | `automation` | Tự động hóa | Automation | `workflows`, `templates`, `ai-agents` | professional, agency |
| 8 | `analytics` | Phân tích | Analytics | `analytics` | simple, professional, agency |

## 2. Administration Workspaces (6)
| # | ID | Vietnamese | English | Sub-Views | Modes |
| --- | --- | --- | --- | --- | --- |
| 1 | `brand-management` | Thương hiệu | Brand Management | `brand` | professional, agency |
| 2 | `connections` | Kết nối | Connections | `integrations` | simple, professional, agency |
| 3 | `settings` | Cài đặt | Workspace Settings | `settings` | simple, professional, agency |
| 4 | `team-permissions` | Nhóm & Quyền | Team & Permissions | `team` | professional, agency |
| 5 | `agency-center` | Agency Center | Agency Center | `agency` | agency |
| 6 | `help-center` | Trợ giúp | Help Center | `help` | simple, professional, agency |

## 3. Universal Create Actions (7)
1. `create-post` → `publish` (shortcut `P`)
2. `create-campaign` → `campaigns`
3. `upload-content` → `magic-upload` (shortcut `U`)
4. `generate-ai` → `ai-studio`
5. `create-automation` → `workflows`
6. `manual-publish` → `manual-publish`
7. `submit-approval` → `approvals`

## 4. Backward-Compatible Legacy Aliases
Resolved by `resolveSociviRouteAlias(raw)`:
- `content-hub` → `content`
- `library` → `content`
- `calendar-publisher` → `publish`
- `publish-calendar` → `publish`
- `publishing` → `publish`
- `planning` → `calendar`
- `social-inbox` → `inbox`
- `inbox-crm` → `inbox`
- `engagement` → `inbox`
- `social-crm` → `commerce`
- `content-studio` → `ai-studio`
- `flow-studio` → `workflows`
- `analytics-revenue` → `analytics`
- `integrations` → `integrations`
- `brand-management` → `brand`
- `team-permissions` → `team`
