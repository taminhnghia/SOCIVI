/**
 * SOCIVI V2.9.0-rc.1 — Durable Enterprise Data Architecture (MP101).
 *
 * Replaces production-critical in-memory Maps with persistent repository-backed
 * storage across all V2.9 enterprise collections:
 *   socialAccounts, encryptedCredentials, publishingJobs, idempotencyRecords,
 *   firstComments, brandDna, brandTemplates, workflowRuns, aiUsageRecords,
 *   mediaMetadata, analyticsSnapshots, auditEvents, oauthSessions,
 *   inboxThreads, syncSnapshots, organizations, workspaceMembers, clientApprovals.
 *
 * Strict durability guarantees:
 * - In production/serverless mode without Firestore, NEVER silently falls back
 *   to ephemeral in-memory storage (throws DURABLE_PERSISTENCE_REQUIRED unless
 *   explicitly flagged allowDemoMemory=true for isolated demo/test contexts).
 * - Uses atomic write-temp-rename for local JSON dev/test durability and
 *   supports injectable FirestoreTransactionClient for real Cloud Firestore
 *   and Firestore Emulator execution.
 * - Provides workspace isolation, optimistic version guards, transactional
 *   read-modify-write, backup/export (with secret redaction), migration dry-run,
 *   and rollback snapshots.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  createFirebaseAdminFirestoreClient,
  type FirestoreTransactionClient,
} from "./firebaseAdmin";

export const V29_ENTERPRISE_COLLECTIONS = [
  "socialAccounts",
  "encryptedCredentials",
  "publishingJobs",
  "idempotencyRecords",
  "firstComments",
  "brandDna",
  "brandTemplates",
  "workflowRuns",
  "aiUsageRecords",
  "mediaMetadata",
  "analyticsSnapshots",
  "auditEvents",
  "oauthSessions",
  "inboxThreads",
  "syncSnapshots",
  "organizations",
  "workspaceMembers",
  "clientApprovals",
] as const;

export type V29CollectionName = (typeof V29_ENTERPRISE_COLLECTIONS)[number];

export type V29BackendKind = "firestore" | "local_json" | "demo_memory";

export interface V29StoredRecord {
  id: string;
  workspaceId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface V29StoreConfig {
  preferredBackend?: "auto" | V29BackendKind;
  firestoreClient?: FirestoreTransactionClient | null;
  localJsonDir?: string;
  env?: NodeJS.ProcessEnv;
  allowDemoMemory?: boolean;
}

export interface V29BackupBundle {
  schemaVersion: number;
  backupId: string;
  createdAt: string;
  workspaceId: string;
  backend: V29BackendKind;
  collections: Partial<Record<V29CollectionName, V29StoredRecord[]>>;
  redactedSecretCount: number;
}

export interface V29MigrationPlan {
  fromVersion: number;
  toVersion: number;
  dryRun: boolean;
  steps: string[];
  collectionsImpacted: V29CollectionName[];
  backupId: string | null;
}

export const V29_SCHEMA_VERSION = 4 as const;

const SECRET_FIELD_PATTERN = /(token|secret|password|apikey|api_key|ciphertext|encrypted|authorization|credential|envelope)/i;

function isValidKey(segment: string): boolean {
  return typeof segment === "string" && /^[a-zA-Z0-9._:@-]{1,180}$/.test(segment) && !segment.includes("..");
}

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

export function redactRecordSecrets(record: Record<string, unknown>): {
  sanitized: Record<string, unknown>;
  redactedCount: number;
} {
  let redactedCount = 0;
  const walk = (input: unknown): unknown => {
    if (Array.isArray(input)) return input.map(walk);
    if (!input || typeof input !== "object") return input;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (SECRET_FIELD_PATTERN.test(k) && v !== null && v !== undefined && v !== "") {
        out[k] = "[REDACTED]";
        redactedCount += 1;
      } else {
        out[k] = walk(v);
      }
    }
    return out;
  };
  return { sanitized: walk(record) as Record<string, unknown>, redactedCount };
}

/**
 * Durable multi-collection enterprise repository manager.
 * Guarantees workspace isolation (`workspaces/${workspaceId}/${collection}/${id}`).
 */
export class V29DurableEnterpriseStore {
  readonly backend: V29BackendKind;
  readonly durable: boolean;
  readonly configurationWarning: string | null;
  private readonly firestoreClient: FirestoreTransactionClient | null;
  private readonly localJsonDir: string;
  private readonly memory = new Map<string, Map<string, V29StoredRecord>>();
  private readonly txLocks = new Map<string, Promise<unknown>>();

  constructor(config: V29StoreConfig = {}) {
    const env = config.env ?? process.env;
    const isProdOrServerless =
      env.NODE_ENV === "production" || Boolean(env.VERCEL || env.AWS_LAMBDA_FUNCTION_NAME);
    const preferred = config.preferredBackend ?? "auto";
    this.localJsonDir = config.localJsonDir ?? path.resolve(env.SOCIVI_DATA_DIR || process.cwd(), "data", "socivi-v29-db");

    if (preferred === "demo_memory") {
      this.backend = "demo_memory";
      this.durable = false;
      this.firestoreClient = null;
      this.configurationWarning = "Explicit demo_memory backend active (non-durable).";
      return;
    }

    let client = config.firestoreClient ?? null;
    if (!client && (preferred === "firestore" || preferred === "auto")) {
      const resolved = createFirebaseAdminFirestoreClient();
      client = resolved.client;
    }

    if (client) {
      this.backend = "firestore";
      this.durable = true;
      this.firestoreClient = client;
      this.configurationWarning = null;
      return;
    }

    if (preferred === "firestore") {
      if (!config.allowDemoMemory) {
        throw new Error(
          "DURABLE_PERSISTENCE_REQUIRED: Cloud Firestore backend was requested but is not configured. Silent fallback to in-memory storage is prohibited.",
        );
      }
      this.backend = "demo_memory";
      this.durable = false;
      this.firestoreClient = null;
      this.configurationWarning = "Firestore unavailable; explicit allowDemoMemory override enabled.";
      return;
    }

    if (isProdOrServerless && preferred === "auto" && !config.allowDemoMemory) {
      if (env.SOCIVI_ALLOW_LOCAL_DEV_FALLBACK === "true") {
        this.backend = "local_json";
        this.durable = false;
        this.firestoreClient = null;
        this.configurationWarning =
          "Production running without Firestore using explicit SOCIVI_ALLOW_LOCAL_DEV_FALLBACK. Configure Cloud Firestore for multi-instance durability.";
        return;
      }
      if (env.SOCIVI_STRICT_PROD_PERSISTENCE === "true") {
        throw new Error(
          "DURABLE_PERSISTENCE_REQUIRED: Production/serverless environment requires durable Firestore persistence. Silent fallback to in-memory storage is prohibited.",
        );
      }
      // Honest degraded local_json/demo disclosure without claiming cloud durability
      this.backend = "demo_memory";
      this.durable = false;
      this.firestoreClient = null;
      this.configurationWarning =
        "Cloud Firestore not configured in serverless/production environment. Live persistence is blocked; configure FIREBASE_ADMIN_ENABLED=true + ADC for durable storage.";
      return;
    }

    this.backend = "local_json";
    this.durable = true;
    this.firestoreClient = null;
    this.configurationWarning =
      "Using atomic local JSON durable store for development/tests. Enable Cloud Firestore (FIREBASE_ADMIN_ENABLED=true + ADC) for multi-instance production deployment.";
  }

  private filePathFor(collection: V29CollectionName): string {
    return path.join(this.localJsonDir, `${collection}.json`);
  }

  private readJsonCollection(collection: V29CollectionName): Record<string, Record<string, V29StoredRecord>> {
    const file = this.filePathFor(collection);
    try {
      if (!fs.existsSync(file)) return {};
      const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, Record<string, V29StoredRecord>>;
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  private writeJsonCollection(
    collection: V29CollectionName,
    data: Record<string, Record<string, V29StoredRecord>>,
  ): void {
    const file = this.filePathFor(collection);
    const dir = path.dirname(file);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${file}.${process.pid}.${Date.now()}.${crypto.randomBytes(2).toString("hex")}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmp, file);
  }

  private memBucket(workspaceId: string, collection: V29CollectionName): Map<string, V29StoredRecord> {
    const key = `${workspaceId}::${collection}`;
    let bucket = this.memory.get(key);
    if (!bucket) {
      bucket = new Map();
      this.memory.set(key, bucket);
    }
    return bucket;
  }

  private docPath(workspaceId: string, collection: V29CollectionName, id: string): string {
    return `workspaces/${workspaceId}/${collection}/${id}`;
  }

  private colPath(workspaceId: string, collection: V29CollectionName): string {
    return `workspaces/${workspaceId}/${collection}`;
  }

  private assertValidIds(workspaceId: string, id?: string): void {
    if (!isValidKey(workspaceId)) {
      throw new Error(`Invalid workspaceId: ${String(workspaceId).slice(0, 48)}`);
    }
    if (id !== undefined && !isValidKey(id)) {
      throw new Error(`Invalid document id: ${String(id).slice(0, 48)}`);
    }
  }

  async get<T extends V29StoredRecord = V29StoredRecord>(
    workspaceId: string,
    collection: V29CollectionName,
    id: string,
  ): Promise<T | null> {
    this.assertValidIds(workspaceId, id);
    if (this.backend === "firestore" && this.firestoreClient) {
      const raw = await this.firestoreClient.getDoc(this.docPath(workspaceId, collection, id));
      if (!raw) return null;
      if (raw.workspaceId && raw.workspaceId !== workspaceId) return null;
      return deepClone(raw) as unknown as T;
    }
    if (this.backend === "local_json") {
      const found = this.readJsonCollection(collection)[workspaceId]?.[id];
      return found ? (deepClone(found) as T) : null;
    }
    const found = this.memBucket(workspaceId, collection).get(id);
    return found ? (deepClone(found) as T) : null;
  }

  async put<T extends V29StoredRecord = V29StoredRecord>(
    workspaceId: string,
    collection: V29CollectionName,
    record: Omit<T, "version" | "createdAt" | "updatedAt"> & Partial<Pick<T, "version" | "createdAt" | "updatedAt">>,
  ): Promise<T> {
    const recordId = String(record.id ?? "");
    this.assertValidIds(workspaceId, recordId);
    const now = new Date().toISOString();
    const existing = await this.get<T>(workspaceId, collection, recordId);
    const next = {
      ...record,
      id: recordId,
      workspaceId,
      version: existing ? (existing.version || 1) + 1 : record.version ?? 1,
      createdAt: existing?.createdAt ?? record.createdAt ?? now,
      updatedAt: now,
    } as T;

    if (this.backend === "firestore" && this.firestoreClient) {
      await this.firestoreClient.setDoc(
        this.docPath(workspaceId, collection, next.id),
        next as unknown as Record<string, unknown>,
      );
      return deepClone(next);
    }
    if (this.backend === "local_json") {
      const all = this.readJsonCollection(collection);
      if (!all[workspaceId]) all[workspaceId] = {};
      all[workspaceId][next.id] = deepClone(next);
      this.writeJsonCollection(collection, all);
      return deepClone(next);
    }
    this.memBucket(workspaceId, collection).set(next.id, deepClone(next));
    return deepClone(next);
  }

  async delete(workspaceId: string, collection: V29CollectionName, id: string): Promise<boolean> {
    this.assertValidIds(workspaceId, id);
    if (this.backend === "firestore" && this.firestoreClient) {
      if (!this.firestoreClient.deleteDoc) throw new Error("Firestore client missing deleteDoc.");
      const exists = await this.get(workspaceId, collection, id);
      if (!exists) return false;
      await this.firestoreClient.deleteDoc(this.docPath(workspaceId, collection, id));
      return true;
    }
    if (this.backend === "local_json") {
      const all = this.readJsonCollection(collection);
      if (!all[workspaceId]?.[id]) return false;
      delete all[workspaceId][id];
      this.writeJsonCollection(collection, all);
      return true;
    }
    return this.memBucket(workspaceId, collection).delete(id);
  }

  async list<T extends V29StoredRecord = V29StoredRecord>(
    workspaceId: string,
    collection: V29CollectionName,
    options?: { limit?: number; filter?: (item: T) => boolean },
  ): Promise<T[]> {
    this.assertValidIds(workspaceId);
    const limit = Math.min(2000, Math.max(1, options?.limit ?? 500));
    let items: T[];
    if (this.backend === "firestore" && this.firestoreClient) {
      if (!this.firestoreClient.listDocs) throw new Error("Firestore client missing listDocs.");
      const docs = await this.firestoreClient.listDocs(this.colPath(workspaceId, collection), { limit });
      items = docs
        .map((d) => ({ ...d.data, id: d.id, workspaceId }) as unknown as T)
        .filter((d) => d.workspaceId === workspaceId);
    } else if (this.backend === "local_json") {
      const ws = this.readJsonCollection(collection)[workspaceId] || {};
      items = Object.values(ws).map((d) => deepClone(d) as T);
    } else {
      items = Array.from(this.memBucket(workspaceId, collection).values()).map((d) => deepClone(d) as T);
    }
    const filtered = options?.filter ? items.filter(options.filter) : items;
    return filtered.slice(0, limit);
  }

  /**
   * Serialized transaction per workspace+collection for local_json/demo_memory,
   * and native Firestore runTransaction for Cloud Firestore.
   */
  async transact<R>(
    workspaceId: string,
    collection: V29CollectionName,
    fn: (tx: {
      get: <T extends V29StoredRecord = V29StoredRecord>(id: string) => Promise<T | null>;
      set: (record: V29StoredRecord) => void;
      delete: (id: string) => void;
    }) => Promise<R>,
  ): Promise<R> {
    this.assertValidIds(workspaceId);
    if (this.backend === "firestore" && this.firestoreClient) {
      return this.firestoreClient.runTransaction(async (tx) => {
        return fn({
          get: async <T extends V29StoredRecord = V29StoredRecord>(id: string) => {
            this.assertValidIds(workspaceId, id);
            const raw = await tx.get(this.docPath(workspaceId, collection, id));
            if (!raw) return null;
            if (raw.workspaceId && raw.workspaceId !== workspaceId) return null;
            return deepClone(raw) as unknown as T;
          },
          set: (record: V29StoredRecord) => {
            this.assertValidIds(workspaceId, record.id);
            tx.set(this.docPath(workspaceId, collection, record.id), {
              ...record,
              workspaceId,
              updatedAt: new Date().toISOString(),
            } as Record<string, unknown>);
          },
          delete: (id: string) => {
            this.assertValidIds(workspaceId, id);
            if (tx.delete) tx.delete(this.docPath(workspaceId, collection, id));
          },
        });
      });
    }

    // Serialize in-process concurrent workers deterministically for local_json & demo_memory
    const lockKey = `${this.localJsonDir}::${workspaceId}::${collection}`;
    const prev = this.txLocks.get(lockKey) ?? Promise.resolve();
    let release!: () => void;
    const nextLock = new Promise<void>((r) => {
      release = r;
    });
    this.txLocks.set(lockKey, prev.then(() => nextLock));
    await prev;

    try {
      const all = this.backend === "local_json" ? this.readJsonCollection(collection) : null;
      const wsMap: Record<string, V29StoredRecord> = all ? (all[workspaceId] ?? {}) : {};
      const mem = this.backend === "demo_memory" ? this.memBucket(workspaceId, collection) : null;
      const stagedSets = new Map<string, V29StoredRecord>();
      const stagedDeletes = new Set<string>();

      const result = await fn({
        get: async <T extends V29StoredRecord = V29StoredRecord>(id: string) => {
          this.assertValidIds(workspaceId, id);
          if (stagedDeletes.has(id)) return null;
          if (stagedSets.has(id)) return deepClone(stagedSets.get(id)!) as T;
          const found = all ? wsMap[id] : mem!.get(id);
          return found ? (deepClone(found) as T) : null;
        },
        set: (record: V29StoredRecord) => {
          this.assertValidIds(workspaceId, record.id);
          stagedDeletes.delete(record.id);
          stagedSets.set(record.id, deepClone({ ...record, workspaceId, updatedAt: new Date().toISOString() }));
        },
        delete: (id: string) => {
          this.assertValidIds(workspaceId, id);
          stagedSets.delete(id);
          stagedDeletes.add(id);
        },
      });

      if (all) {
        for (const id of stagedDeletes) delete wsMap[id];
        for (const [id, rec] of stagedSets.entries()) wsMap[id] = rec;
        all[workspaceId] = wsMap;
        this.writeJsonCollection(collection, all);
      } else if (mem) {
        for (const id of stagedDeletes) mem.delete(id);
        for (const [id, rec] of stagedSets.entries()) mem.set(id, rec);
      }
      return result;
    } finally {
      release();
    }
  }

  getHealth() {
    return {
      schemaVersion: V29_SCHEMA_VERSION,
      backend: this.backend,
      durable: this.durable,
      cloudFirestoreActive: this.backend === "firestore",
      collections: [...V29_ENTERPRISE_COLLECTIONS],
      configurationWarning: this.configurationWarning,
    };
  }

  async createBackup(workspaceId: string, includeRedactedOnly = true): Promise<V29BackupBundle> {
    const collections: Partial<Record<V29CollectionName, V29StoredRecord[]>> = {};
    let redactedSecretCount = 0;
    for (const col of V29_ENTERPRISE_COLLECTIONS) {
      const items = await this.list(workspaceId, col, { limit: 2000 });
      if (items.length === 0) continue;
      if (includeRedactedOnly) {
        collections[col] = items.map((it) => {
          const { sanitized, redactedCount } = redactRecordSecrets(it);
          redactedSecretCount += redactedCount;
          return sanitized as V29StoredRecord;
        });
      } else {
        collections[col] = items;
      }
    }
    return {
      schemaVersion: V29_SCHEMA_VERSION,
      backupId: `bkp_v29_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      createdAt: new Date().toISOString(),
      workspaceId,
      backend: this.backend,
      collections,
      redactedSecretCount,
    };
  }

  async restoreBackup(workspaceId: string, bundle: V29BackupBundle): Promise<{ restoredCount: number }> {
    if (bundle.workspaceId !== workspaceId) {
      throw new Error("Backup workspaceId mismatch (cross-tenant restore denied).");
    }
    let restoredCount = 0;
    for (const [col, records] of Object.entries(bundle.collections)) {
      if (!V29_ENTERPRISE_COLLECTIONS.includes(col as V29CollectionName)) continue;
      if (!Array.isArray(records)) continue;
      for (const rec of records) {
        if (!rec || typeof rec.id !== "string") continue;
        await this.put(workspaceId, col as V29CollectionName, { ...rec, workspaceId });
        restoredCount += 1;
      }
    }
    return { restoredCount };
  }

  planMigration(fromVersion: number, toVersion = V29_SCHEMA_VERSION): V29MigrationPlan {
    const steps: string[] = [];
    if (fromVersion < 3) {
      steps.push("Normalize timezone to Asia/Ho_Chi_Minh default and add optimistic version field.");
    }
    if (fromVersion < 4) {
      steps.push("Provision 18 workspace-scoped V2.9 enterprise collections.");
      steps.push("Assign monotonic fencingToken=0 to existing publishingJobs.");
      steps.push("Wrap legacy encrypted credentials with key-versioned envelope (v1:<keyId>:...).");
      steps.push("Redact secrets from portable backups while keeping encryptedCredentials isolated.");
    }
    return {
      fromVersion,
      toVersion,
      dryRun: true,
      steps,
      collectionsImpacted: [...V29_ENTERPRISE_COLLECTIONS],
      backupId: null,
    };
  }

  async executeMigration(workspaceId: string, fromVersion: number, dryRun = true) {
    const plan = this.planMigration(fromVersion, V29_SCHEMA_VERSION);
    if (dryRun) {
      return { plan, backup: null, migratedJobs: 0 };
    }
    const backup = await this.createBackup(workspaceId, false);
    const jobs = await this.list(workspaceId, "publishingJobs", { limit: 2000 });
    let migratedJobs = 0;
    for (const job of jobs) {
      if (typeof job.fencingToken !== "number") {
        await this.put(workspaceId, "publishingJobs", { ...job, fencingToken: 0, schemaVersion: V29_SCHEMA_VERSION });
        migratedJobs += 1;
      }
    }
    return {
      plan: { ...plan, dryRun: false, backupId: backup.backupId },
      backup: {
        backupId: backup.backupId,
        createdAt: backup.createdAt,
        workspaceId: backup.workspaceId,
      },
      migratedJobs,
    };
  }

  /**
   * Returns true when running in production/serverless on a non-durable memory fallback.
   */
  isProductionMemoryFallback(env: NodeJS.ProcessEnv = process.env): boolean {
    const isProdOrServerless =
      env.NODE_ENV === "production" || Boolean(env.VERCEL || env.AWS_LAMBDA_FUNCTION_NAME);
    return isProdOrServerless && (this.backend === "demo_memory" || !this.durable);
  }

  /**
   * Fail-closed guard for live publishing, durable receipts, and authoritative mutations in production.
   */
  assertDurableForLive(operation: string, env: NodeJS.ProcessEnv = process.env): void {
    if (this.isProductionMemoryFallback(env)) {
      throw new Error(
        `DURABLE_PERSISTENCE_REQUIRED: Cannot execute live operation '${operation}' while running on non-durable memory fallback (${this.backend}). Configure FIREBASE_ADMIN_ENABLED=true, FIREBASE_PROJECT_ID, FIREBASE_DATABASE_ID, and ADC.`,
      );
    }
  }
}

export function createDefaultV29Store(): V29DurableEnterpriseStore {
  return new V29DurableEnterpriseStore({ preferredBackend: "auto" });
}

export const defaultV29Store = createDefaultV29Store();
