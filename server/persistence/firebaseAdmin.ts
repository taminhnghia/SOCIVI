import fs from "fs";
import path from "path";
import { getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

export type FirestoreHealthCode =
  | "FIRESTORE_READY"
  | "FIRESTORE_NOT_CONFIGURED"
  | "FIRESTORE_UNAVAILABLE"
  | "FIRESTORE_PERMISSION_ERROR"
  | "FIRESTORE_WRITE_FAILED";

export interface FirestoreTransactionHandle {
  get(docPath: string): Promise<Record<string, unknown> | null>;
  set(docPath: string, data: Record<string, unknown>, options?: { merge?: boolean }): void;
  delete?(docPath: string): void;
}

export interface FirestoreTransactionClient {
  runTransaction<T>(fn: (tx: FirestoreTransactionHandle) => Promise<T>): Promise<T>;
  getDoc(docPath: string): Promise<Record<string, unknown> | null>;
  setDoc(docPath: string, data: Record<string, unknown>, options?: { merge?: boolean }): Promise<void>;
  deleteDoc?(docPath: string): Promise<void>;
  listDocs?(
    collectionPath: string,
    options?: { limit?: number },
  ): Promise<Array<{ id: string; data: Record<string, unknown> }>>;
  listCollectionIds?(docPath: string): Promise<string[]>;
  ping?(): Promise<void>;
}

export interface FirebaseAdminConfigSummary {
  enabled: boolean;
  projectId: string | null;
  databaseId: string;
  emulatorHost: string | null;
  hasExplicitCredentialsEnv: boolean;
  statusCode: FirestoreHealthCode;
  reason: string;
}

interface AppletFirebaseConfigFile {
  projectId?: string;
  firestoreDatabaseId?: string;
}

let cachedApp: App | null = null;
let cachedFirestore: Firestore | null = null;
let cachedClient: FirestoreTransactionClient | null = null;
let cachedConfigKey: string | null = null;

function readAppletConfigFile(): AppletFirebaseConfigFile {
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) return {};
    const parsed = JSON.parse(fs.readFileSync(configPath, "utf8")) as AppletFirebaseConfigFile;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function classifyFirestoreError(err: unknown): {
  code: FirestoreHealthCode;
  message: string;
} {
  const rawMessage = err instanceof Error ? err.message : String(err || "Unknown Firestore error");
  const lower = rawMessage.toLowerCase();
  const numericCode =
    err && typeof err === "object" && "code" in err
      ? (err as { code?: unknown }).code
      : undefined;

  if (
    numericCode === 7 ||
    numericCode === "permission-denied" ||
    numericCode === "PERMISSION_DENIED" ||
    lower.includes("permission_denied") ||
    lower.includes("permission-denied") ||
    lower.includes("insufficient permissions") ||
    lower.includes("missing or insufficient")
  ) {
    return {
      code: "FIRESTORE_PERMISSION_ERROR",
      message: "Firestore access denied (verify IAM role roles/datastore.user on the target project).",
    };
  }

  if (
    numericCode === 14 ||
    numericCode === 4 ||
    numericCode === 16 ||
    numericCode === "unavailable" ||
    numericCode === "deadline-exceeded" ||
    numericCode === "unauthenticated" ||
    lower.includes("unavailable") ||
    lower.includes("deadline") ||
    lower.includes("econnrefused") ||
    lower.includes("could not reach") ||
    lower.includes("could not load the default credentials") ||
    lower.includes("default credentials") ||
    lower.includes("network")
  ) {
    return {
      code: "FIRESTORE_UNAVAILABLE",
      message: sanitizeErrorMessage(rawMessage),
    };
  }

  return {
    code: "FIRESTORE_WRITE_FAILED",
    message: sanitizeErrorMessage(rawMessage),
  };
}

function sanitizeErrorMessage(message: string): string {
  return message
    .replace(/private_key['"]?\s*[:=]\s*['"][^'"]+['"]/gi, "private_key=[REDACTED]")
    .replace(/-----BEGIN [A-Z ]+-----[\s\S]*?-----END [A-Z ]+-----/g, "[REDACTED_KEY]")
    .slice(0, 260);
}

/**
 * Inspects environment variables and firebase-applet-config.json without
 * triggering network calls, logging secrets, or initializing IAM credentials.
 */
export function resolveFirebaseAdminConfig(): FirebaseAdminConfigSummary {
  const emulatorHost = (process.env.FIRESTORE_EMULATOR_HOST || "").trim() || null;
  const adminEnabledFlag = process.env.FIREBASE_ADMIN_ENABLED === "true";
  const envProjectId = (process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || "").trim();
  const envDatabaseId = (process.env.FIREBASE_DATABASE_ID || "").trim();
  const fileConfig = readAppletConfigFile();

  const fileProjectId =
    fileConfig.projectId && fileConfig.projectId !== "remixed-project-id"
      ? fileConfig.projectId.trim()
      : "";
  const fileDatabaseId =
    fileConfig.firestoreDatabaseId && fileConfig.firestoreDatabaseId !== "remixed-firestore-database-id"
      ? fileConfig.firestoreDatabaseId.trim()
      : "";

  const projectId = envProjectId || (adminEnabledFlag || emulatorHost ? fileProjectId : "") || null;
  const databaseId = envDatabaseId || fileDatabaseId || "(default)";
  const hasExplicitCredentialsEnv = Boolean((process.env.GOOGLE_APPLICATION_CREDENTIALS || "").trim());

  // Activate real Admin SDK ONLY when:
  // 1. Running against local Firestore Emulator (FIRESTORE_EMULATOR_HOST is set), OR
  // 2. Explicitly opted in via FIREBASE_ADMIN_ENABLED=true with a valid project ID (ADC / WIF).
  const enabled = Boolean(projectId && (emulatorHost || adminEnabledFlag));

  if (!enabled) {
    return {
      enabled: false,
      projectId,
      databaseId,
      emulatorHost,
      hasExplicitCredentialsEnv,
      statusCode: "FIRESTORE_NOT_CONFIGURED",
      reason:
        "Server-side Firebase Admin Firestore is not enabled. Set FIRESTORE_EMULATOR_HOST for local emulator tests, or set FIREBASE_ADMIN_ENABLED=true and FIREBASE_PROJECT_ID on a user-owned GCP/Firebase project configured with ADC/Workload Identity (roles/datastore.user).",
    };
  }

  return {
    enabled: true,
    projectId,
    databaseId,
    emulatorHost,
    hasExplicitCredentialsEnv,
    statusCode: "FIRESTORE_READY",
    reason: emulatorHost
      ? `Firebase Admin configured for Firestore Emulator (${emulatorHost}, project=${projectId}, db=${databaseId}).`
      : `Firebase Admin configured for Cloud Firestore (project=${projectId}, db=${databaseId}).`,
  };
}

function getOrCreateAdminApp(projectId: string, emulatorHost: string | null): App {
  if (cachedApp && cachedConfigKey === `${projectId}|${emulatorHost || ""}`) {
    return cachedApp;
  }
  const existing = getApps();
  if (existing.length > 0) {
    cachedApp = getApp();
    return cachedApp;
  }
  // Uses Application Default Credentials (ADC) or FIRESTORE_EMULATOR_HOST automatically.
  // Never hardcode, generate, or read embedded service account JSON keys.
  cachedApp = initializeApp({ projectId });
  return cachedApp;
}

export function getFirebaseAdminFirestoreInstance(): {
  db: Firestore | null;
  config: FirebaseAdminConfigSummary;
  error?: { code: FirestoreHealthCode; message: string };
} {
  const config = resolveFirebaseAdminConfig();
  if (!config.enabled || !config.projectId) {
    return { db: null, config };
  }

  const key = `${config.projectId}|${config.databaseId}|${config.emulatorHost || ""}`;
  if (cachedFirestore && cachedConfigKey === key) {
    return { db: cachedFirestore, config };
  }

  try {
    const app = getOrCreateAdminApp(config.projectId, config.emulatorHost);
    const db =
      config.databaseId && config.databaseId !== "(default)"
        ? getFirestore(app, config.databaseId)
        : getFirestore(app);
    cachedFirestore = db;
    cachedConfigKey = key;
    cachedClient = null;
    return { db, config };
  } catch (err) {
    const classified = classifyFirestoreError(err);
    return {
      db: null,
      config: { ...config, statusCode: classified.code, reason: classified.message },
      error: classified,
    };
  }
}

/**
 * Wraps a real firebase-admin Firestore instance in our minimal transactional
 * FirestoreTransactionClient adapter so both production Firestore and unit
 * contract tests share the exact same repository logic.
 */
export function wrapFirestoreInstance(db: Firestore): FirestoreTransactionClient {
  return {
    async runTransaction<T>(fn: (tx: FirestoreTransactionHandle) => Promise<T>): Promise<T> {
      return db.runTransaction(async (adminTx) => {
        const handle: FirestoreTransactionHandle = {
          async get(docPath: string): Promise<Record<string, unknown> | null> {
            const snap = await adminTx.get(db.doc(docPath));
            if (!snap.exists) return null;
            return (snap.data() as Record<string, unknown>) ?? null;
          },
          set(docPath: string, data: Record<string, unknown>, options?: { merge?: boolean }): void {
            if (options?.merge) {
              adminTx.set(db.doc(docPath), data, { merge: true });
            } else {
              adminTx.set(db.doc(docPath), data);
            }
          },
          delete(docPath: string): void {
            adminTx.delete(db.doc(docPath));
          },
        };
        return fn(handle);
      });
    },
    async getDoc(docPath: string): Promise<Record<string, unknown> | null> {
      const snap = await db.doc(docPath).get();
      if (!snap.exists) return null;
      return (snap.data() as Record<string, unknown>) ?? null;
    },
    async setDoc(
      docPath: string,
      data: Record<string, unknown>,
      options?: { merge?: boolean },
    ): Promise<void> {
      if (options?.merge) {
        await db.doc(docPath).set(data, { merge: true });
      } else {
        await db.doc(docPath).set(data);
      }
    },
    async deleteDoc(docPath: string): Promise<void> {
      await db.doc(docPath).delete();
    },
    async listDocs(
      collectionPath: string,
      options?: { limit?: number },
    ): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
      const colRef = db.collection(collectionPath);
      const query = options?.limit ? colRef.limit(options.limit) : colRef;
      const snap = await query.get();
      return snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
    },
    async listCollectionIds(docPath: string): Promise<string[]> {
      if (docPath === "") {
        const cols = await db.listCollections();
        return cols.map((c) => c.id);
      }
      const cols = await db.doc(docPath).listCollections();
      return cols.map((c) => c.id);
    },
    async ping(): Promise<void> {
      await db.doc("workspaces/_health/automationSettings/runtime").get();
    },
  };
}

/**
 * Returns the cached singleton FirestoreTransactionClient if Admin SDK is
 * explicitly enabled or pointing at FIRESTORE_EMULATOR_HOST.
 * Returns null otherwise without fabricating mock durability.
 */
export function createFirebaseAdminFirestoreClient(): {
  client: FirestoreTransactionClient | null;
  config: FirebaseAdminConfigSummary;
  error?: { code: FirestoreHealthCode; message: string };
} {
  if (cachedClient && cachedConfigKey) {
    const config = resolveFirebaseAdminConfig();
    if (config.enabled && `${config.projectId}|${config.databaseId}|${config.emulatorHost || ""}` === cachedConfigKey) {
      return { client: cachedClient, config };
    }
  }
  const { db, config, error } = getFirebaseAdminFirestoreInstance();
  if (!db) {
    return { client: null, config, error };
  }
  cachedClient = wrapFirestoreInstance(db);
  return { client: cachedClient, config };
}

export function resetFirebaseAdminCacheForTest(): void {
  cachedClient = null;
  cachedFirestore = null;
  cachedConfigKey = null;
  cachedApp = null;
}
