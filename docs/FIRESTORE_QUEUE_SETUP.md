# Firestore Persistent Queue Setup Guide (`V1.2.2`)

SocialFlow V1.2.2 stores automation state as **one Firestore document per job** instead of a single monolithic snapshot document:

```
workspaces/{workspaceId}/automationJobs/{jobId}
workspaces/{workspaceId}/automationLogs/{logId}
workspaces/{workspaceId}/automationSettings/runtime
```

This avoids the 1 MiB document size limit, isolates workspaces cleanly, and allows atomic multi-worker claims via Firestore transactions.

## 1. Status Codes

`server/persistence/firebaseAdmin.ts` reports one of five exact status codes in `/api/health`, `/api/system/health`, and `SystemHealthPanel`:

| Code | Meaning |
| --- | --- |
| `FIRESTORE_READY` | Admin SDK initialized and read/write health check succeeded. |
| `FIRESTORE_NOT_CONFIGURED` | Neither `FIRESTORE_EMULATOR_HOST` nor `FIREBASE_ADMIN_ENABLED=true` + `FIREBASE_PROJECT_ID` is set. Admin SDK remains inert. |
| `FIRESTORE_UNAVAILABLE` | Network/backend unreachable or emulator not running. |
| `FIRESTORE_PERMISSION_ERROR` | Credentials missing or IAM lacks `roles/datastore.user`. |
| `FIRESTORE_WRITE_FAILED` | Connected, but write/transaction confirmation failed. Runtime never fakes `lastPersistedAt` or returns HTTP 200 on failed writes. |

## 2. Local Firestore Emulator Testing

`firebase.json` is pre-configured for Firestore Emulator on `127.0.0.1:8080` using `firestore.rules`.

Prerequisites: **Java 11+** (required by Firebase Emulator Suite) and `firebase-tools` (`npx firebase`).

```bash
npx firebase emulators:exec --only firestore "npm run test:emulator"
```

Or run the emulator manually in one terminal and the test suite in another:

```bash
npx firebase emulators:start --only firestore
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run test:emulator
```

When `FIRESTORE_EMULATOR_HOST` is unset, `npm run test:emulator` exits cleanly with a `SKIP / BLOCKED` notice rather than faking results with mocks.

## 3. Production Setup (User-Owned GCP / Firebase Project)

**Security rule:** Never commit, paste, or generate service account JSON keys inside the repository. Use **Application Default Credentials (ADC)** or **Workload Identity Federation (WIF)**.

1. Confirm the target GCP/Firebase project you own (note: Starter Tier / AI Studio-managed projects like `ai-studio-applet-webapp-d1040` must be confirmed as owned/upgraded before enabling server-side IAM writes).
2. Ensure the runtime identity (Cloud Run service account, Workload Identity pool, or Vercel OIDC federated identity) has the IAM role:
   ```
   roles/datastore.user
   ```
3. Set the following environment variables on the server:
   ```env
   FIREBASE_ADMIN_ENABLED=true
   FIREBASE_PROJECT_ID=<your-gcp-project-id>
   FIREBASE_DATABASE_ID=(default)
   REQUIRE_DURABLE_QUEUE=true
   ```
4. **Named Database Pitfall:** `firebase-applet-config.json` may omit `firestoreDatabaseId`. If your Firestore database is a **named database** (not `(default)`), you **must** explicitly set `FIREBASE_DATABASE_ID=<your-named-database-id>`. `firebaseAdmin.ts` passes `databaseId` to `getFirestore(app, databaseId)` whenever it differs from `"(default)"`.
5. Deploy updated security rules via Firebase CLI or AI Studio deployment flow before opening multi-tenant traffic.

## 4. Safe Failure Mode

When `REQUIRE_DURABLE_QUEUE=true` or Live Mode execution is requested without `FIRESTORE_READY` (or file persistence on non-serverless hosts), the backend rejects the operation with HTTP `503` and `configuration_required` rather than silently falling back to ephemeral RAM.
