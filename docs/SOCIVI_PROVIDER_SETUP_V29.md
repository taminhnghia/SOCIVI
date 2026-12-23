# SOCIVI Social Provider Setup — V2.9.0-rc.1

All social accounts use honest connection states: `CONNECTED`, `DISCONNECTED`, `CONFIGURATION_REQUIRED`, `PERMISSION_REQUIRED`, `TOKEN_EXPIRED`, `APP_REVIEW_REQUIRED`, `MANUAL_ONLY`. SOCIVI never fabricates live connections or successful publishes.

## 1. OAuth Security Baseline (MP103)
- Every OAuth flow persists a single-use TTL state record in `oauthSessions` with **PKCE S256** (`code_challenge` / `code_verifier`).
- Replayed or expired `state` tokens are rejected automatically.
- Access/refresh tokens are encrypted at rest via key-versioned **AES-256-GCM** (`v1:<keyId>:<iv>:<tag>:<ciphertext>`) in `encryptedCredentials`.

## 2. Provider Configuration Matrix

| Provider | Required Server Env Vars | Status Without Secrets |
| --- | --- | --- |
| Threads | `THREADS_APP_ID`, `THREADS_APP_SECRET` | `CONFIGURATION_REQUIRED` |
| LinkedIn | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | `CONFIGURATION_REQUIRED` |
| X (Twitter) | `X_CLIENT_ID`, `X_CLIENT_SECRET` | `CONFIGURATION_REQUIRED` |
| Meta (Facebook / Instagram) | Existing Meta App vars in `.env.example` + App Review | `CONFIGURATION_REQUIRED` / `APP_REVIEW_REQUIRED` |
| YouTube / TikTok | Existing Google / TikTok OAuth vars in `.env.example` | `CONFIGURATION_REQUIRED` |

## 3. Unified Inbox Webhook Setup (MP110)
- Configure `INBOX_WEBHOOK_SECRET` on the server.
- Configure providers to send signed payloads to `/api/socivi/v29/inbox/webhook`.
- Incoming requests are authenticated with timing-safe **HMAC-SHA256** (`crypto.timingSafeEqual`) and deduplicated by event ID before creating SLA-tracked threads.

## 4. Key Rotation Procedure
1. Set `SOCIVI_PREVIOUS_ENCRYPTION_KEYS="<oldKeyId>:<oldSecret>"`.
2. Update `SOCIVI_TOKEN_ENCRYPTION_KEY_ID` and `SOCIVI_TOKEN_ENCRYPTION_KEY` to the new key.
3. Run workspace key rotation (`POST /api/socivi/v29/credentials/rotate`) to re-encrypt stored envelopes under the new key ID.
