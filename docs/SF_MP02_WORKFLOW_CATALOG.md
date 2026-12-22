# SocialFlow SF-MP02 — Workflow Node (30) & Template (20) Catalog

> **Important**: SocialFlow uses its own native durable workflow engine (`n8nCompatible: false`). It does not claim n8n workflow JSON import compatibility.

## 30-Node Catalog (Grouped by Category)
- **Triggers (3)**: `manual_trigger`, `schedule_trigger`, `webhook_trigger`
- **Data I/O (6)**: `http_request` (SSRF-guarded), `google_sheets`, `google_drive`, `excel_reader`, `csv_reader`, `rss_reader`
- **Logic & Transform (7)**: `json_transform`, `filter`, `if_condition`, `switch`, `loop` (bounded), `merge`, `delay` (persistent checkpoint)
- **AI Nodes (6)**: `gemini_ai`, `openai`, `prompt_template`, `caption_generator`, `translation`, `duplicate_checker`
- **Media (3)**: `image_generation_adapter`, `video_generation_adapter`, `media_processor`
- **Actions (5)**: `approval` (`waiting_approval` human gate), `social_publisher` (mode-aware), `email_notification`, `crm_webhook`, `execution_logger`

## Security Guarantees
- **Zero `eval()` or `new Function()`** anywhere in expression evaluation or node execution.
- Prototype-pollution protection blocks `__proto__`, `constructor`, and `prototype` dot-path traversal.
- Outbound HTTP requests block `localhost`, `127.0.0.1`, `::1`, `169.254.169.254`, and `.internal` hosts.
- Webhook triggers support constant-time HMAC-SHA256 verification via `INBOUND_WEBHOOK_SECRET`.

## 20 Configurable Templates
All 20 templates in `server/workflows/workflowTemplates.ts` pass `validateWorkflowDefinition()` and can be instantiated directly from the **Templates** section inside the SF-MP02 Visual Workflow Studio.
