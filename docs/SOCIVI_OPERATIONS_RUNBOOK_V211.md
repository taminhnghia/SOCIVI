# SOCIVI Operations Runbook — V2.11.0-rc.1

## 1. Emergency Pause (Kill Switch)

To immediately halt all live publishing across a workspace:
- **API**: `POST /api/socivi/v210/controls/kill-switch` with `{ "enabled": true, "reason": "Incident summary" }` (requires authenticated publisher/admin session or worker credential).
- **Global Env Override**: Set `SOCIVI_LIVE_PUBLISH_KILL_SWITCH=true` in Vercel and redeploy.

## 2. Diagnosing Split Health Failures

Query `GET /api/socivi/v211/health/split`:
- **`schedulerHealth` stale or `NOT_CONFIGURED`**: Check GitHub Actions `socivi-scheduler.yml` runs, `SOCIVI_SCHEDULER_URL`, `CRON_SECRET`, and ensure timestamp/nonce headers are sent on every tick.
- **`providerPublishingHealth` = `FAILED`**: Inspect `lastError` and `consecutiveFailures`. Common causes:
  - `DEMO_CONTENT_BLOCKED`: Content item has demo/seed/sample tag or ID prefix.
  - `APPROVAL_REQUIRED`: Item not approved by an authorized reviewer.
  - `ACCOUNT_NOT_VERIFIED` / `CREDENTIAL_MISSING_OR_REVOKED`: Reconnect the Facebook Page via OAuth.
  - `CREDENTIAL_DECRYPT_FAILED`: Verify `SOCIVI_TOKEN_ENCRYPTION_KEY` matches the key used to encrypt the token.
  - `Meta API rate limit hit`: Backoff respects provider `Retry-After` (minimum 60s).

## 3. Handling `confirmation_pending` Jobs

If Meta returns HTTP 200 without a post ID or a network reset (`ECONNRESET` / timeout) occurs during `POST /{pageId}/feed`, SOCIVI halts the job in `confirmation_pending` to prevent duplicate live posts.
1. Check the target Facebook Page directly to verify whether the post appeared.
2. Never use direct worker confirm bypasses (blocked with `403 PROVIDER_VERIFICATION_REQUIRED`).
3. Cancel or reschedule cleanly via workspace publishing controls after verifying the external Page state.

## 4. Expired Media Upload Tickets

Run `POST /api/socivi/v211/media/tickets/cleanup` periodically to remove expired `PENDING_UPLOAD` tickets and keep workspace media metadata tidy.

## 5. Webhook Verification Failures (`401`)

Verify `FACEBOOK_APP_SECRET` matches the Meta App and ensure no upstream proxy re-serializes JSON request bodies before Express captures `req.rawBody`.
