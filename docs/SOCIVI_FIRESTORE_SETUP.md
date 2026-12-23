# SOCIVI Firestore Setup (V2.2.0-rc.1)

- **Provisioned Project**: `ai-studio-applet-webapp-d1040` (region `asia-south1`, database `ai-studio-71000a06-0271-4576-b40e-285fb49b3f03`).
- **Security Rules**: Deployed via `firestore.rules` and validated with ESLint security rules plugin.
- **15 Collections**: `organizations`, `workspaces`, `workspaceMembers`, `brands`, `contentItems`, `campaigns`, `mediaAssets`, `workflows`, `workflowRuns`, `scheduledJobs`, `socialAccounts`, `approvalRequests`, `integrationEvents`, `auditLogs`, `usageRecords`.
- **Server-Side Persistence**: Opt-in via `FIREBASE_ADMIN_ENABLED=true` with service account credentials (or `FIRESTORE_EMULATOR_HOST` for local emulator testing).
- **Fallback Backends**: `LocalJsonDomainRepository` (dev/single-node atomic writes) and `DemoMemoryDomainRepository` (explicitly non-durable, blocks LIVE execution).
