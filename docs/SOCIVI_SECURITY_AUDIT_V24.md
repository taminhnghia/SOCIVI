# SOCIVI V2.4.0-rc.1 Security Audit Summary

## Hardening Applied in V2.4
- **Workspace Verification Added to Legacy Admin Endpoints:**
  - `POST /api/socivi/pilot/roar/seed` (`resolveVerifiedWorkspace` + rate limit)
  - `POST /api/socivi/pilot/nexo/seed` (`resolveVerifiedWorkspace` + rate limit)
  - `POST /api/socivi/repositories/migrate` (`resolveVerifiedWorkspace` + rate limit)
  - `POST /api/platform/pilot/roar/seed` (`resolveVerifiedWorkspace`)
- **Cron & Heartbeat Guard:** `POST /api/socivi/v23/scheduler/heartbeat` and `POST /api/socivi/v24/scheduler/heartbeat` require either `isCronTickAuthorized` or verified workspace access.
- **Rate Limiting:** Applied `createRateLimiter` (`180 req/min` on `/api/socivi/v24/*`, `60 req/min` on seed/migrate actions).
- **Safe URL Validation:** Manual publishing URLs accept only `http:` / `https:`.
- **Maker-Checker Enforcement:** Self-approval blocked server-side (`409 MAKER_CHECKER_VIOLATION`) when `makerCheckerRequired: true`.
- **Bounded Ingestion:** Content Factory batch import capped at 50 rows per request.
- **Experience Modes:** `Simple`, `Professional`, and `Agency` never bypass server-side authorization.

## Open Requirements Before LIVE Production
- Configure `REQUIRE_BACKEND_AUTH=true` and `CRON_SECRET` in production environment.
- Run `npm run test:emulator` in a CI runner with Java 11+.
