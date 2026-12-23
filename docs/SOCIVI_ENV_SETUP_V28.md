# SOCIVI V2.8.0-rc.1 — Environment Setup

> Never commit real secrets to source control or enter API keys inside client-side UI. Define placeholders in `.env.example` and store real values in Vercel / GitHub Actions secrets.

## Runtime & Core
| Variable | Scope | Purpose | Status |
|---|---|---|---|
| `NODE_ENV` | Server | `development`, `test`, or `production` | Required |
| `SOCIVI_TOKEN_ENCRYPTION_KEY` | Server | 32+ character key for AES-256-GCM OAuth token vault (MP87) | `CONFIGURATION_REQUIRED` |
| `GEMINI_API_KEY` | Server | Enables live `@google/genai` (`gemini-helium`, `store: false`) drafts in MP92; otherwise uses `LOCAL_TEMPLATE_FALLBACK` | `CONFIGURATION_REQUIRED` |
| `CRON_SECRET` | Server / GitHub Secret | Authenticates optional external scheduler ticks (`socivi-scheduler.yml`) | `CONFIGURATION_REQUIRED` |
| `SOCIVI_SCHEDULER_URL` | GitHub Secret | Target scheduler endpoint for external cron | `CONFIGURATION_REQUIRED` |
| `VERCEL_DEPLOY_HOOK_URL` | GitHub Secret | Triggers controlled Vercel production promotion after CI passes | `CONFIGURATION_REQUIRED` |

## Social OAuth Providers (MP87)
Setting these environment variables marks `envConfigured: true` only — accounts remain honestly `DISCONNECTED` until OAuth completes and provider verification succeeds:
- `META_APP_ID` / `META_APP_SECRET` (Facebook Pages, Instagram, Threads)
- `TIKTOK_CLIENT_KEY` / `TIKTOK_CLIENT_SECRET`
- `YOUTUBE_CLIENT_ID` / `YOUTUBE_CLIENT_SECRET`
- `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET`
- `X_CLIENT_ID` / `X_CLIENT_SECRET`

## Local Setup
```bash
bun --version        # expects 1.4.5
node --version       # expects 22.x
bun install --frozen-lockfile
npm run test:all
```

## Notes
- Firebase configuration resides in `firebase-applet-config.json` (project DB `ai-studio-71000a06-0271-4576-b40e-285fb49b3f03`).
- Local `npm run test:emulator` requires Java 21; CI installs Temurin Java 21 automatically.
- `billingEnabled=false` has no paid activation override in V2.8.
