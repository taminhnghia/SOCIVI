# SOCIVI V2.2.0-rc.1 Security Safeguards Overview

- **Workspace Access Control**: Authenticated requests derive workspace membership server-side. Unauthenticated preview traffic is restricted to allowlisted demo workspaces (`default`, `demo`, `roar-coffee-pilot`, `nexo-pilot`) and receives `403` for arbitrary workspace IDs.
- **Role-Based Permissions**: 12 structured roles (`super_admin` through `client`) plus legacy aliases enforce granular permissions including separate approval and live-publishing gates.
- **Request & Webhook Protection**: Sliding-window rate limiting guards API routes, and inbound webhooks support HMAC-SHA256 verification with timestamp skew checks and nonce replay rejection.
- **Upload Safety**: Media uploads validate magic-byte file signatures and SHA-256 checksums before confirming objects.
- **Secrets Handling**: Portable exports exclude credentials, zero paid keys are hardcoded, and optional cloud credentials remain environment-driven.
- **Remaining Operational Step**: Enable `FIREBASE_ADMIN_ENABLED=true` and run `npm run test:emulator` in an environment with Java 11+ before switching to live multi-tenant production.
