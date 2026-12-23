# SOCIVI Operations Runbook — V2.10.0-rc.1

Nine standardized recovery procedures for internal live operations:

1. **Failed publishing**: Inspect `publishingJobs` logs and `dead_letter` count; verify account permissions and media constraints; reschedule only after fixing the root cause.
2. **Expired token**: Account displays `EXPIRED`; guide owner through OAuth reconnection wizard; verify scopes and encrypted vault update (`v1:<keyId>:...`).
3. **Duplicate prevention**: Never force-retry `confirmation_pending`; reconcile against the actual provider Page feed using the external post ID first. Scoped idempotency and monotonic `fencingToken` guard active workers.
4. **Scheduler outage**: Check `scheduler_heartbeat_latest.lastExecutionAt`; verify `SOCIVI_WORKER_SECRET`/`CRON_SECRET` and Vercel Cron or `.github/workflows/socivi-scheduler.yml` run logs.
5. **Database outage**: Strict persistence mode fails closed (`DURABLE_PERSISTENCE_REQUIRED`); confirm Firestore status, ADC credentials, and quota limits before resuming live ops.
6. **Provider outage**: Enable workspace/global kill switch (`SOCIVI_LIVE_PUBLISH_KILL_SWITCH=true`) if sustained 5xx errors occur; keep posts in `MANUAL_ONLY` export mode until recovered.
7. **Media upload failure**: Verify `FIREBASE_STORAGE_BUCKET` (or R2/S3) config, file size (<100MB video / <20MB image), magic-byte signature, and workspace quota ledger (`__quota_ledger__`).
8. **Security incident**: Immediately enable `SOCIVI_LIVE_PUBLISH_KILL_SWITCH=true`, rotate `SOCIVI_WORKER_SECRET`, `SOCIVI_TOKEN_ENCRYPTION_KEY` (keep old key in `SOCIVI_PREVIOUS_ENCRYPTION_KEYS` during rotation), `INBOX_WEBHOOK_SECRET`, and review `auditEvents` for `security.forged_claim_ignored`.
9. **Backup and recovery**: Export workspace redacted backup via `POST /api/socivi/v29/persistence/backup`; verify `workspaceId` match before restoring; roll back sync batches via `POST /api/socivi/v29/sync/:batchId/rollback`.
