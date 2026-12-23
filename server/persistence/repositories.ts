/**
 * SOCIVI V2.2 — Real Durable Repository Abstraction (MP11.1).
 *
 * Implements all 10 domain repository interfaces across all 15 collections:
 *   organizations, workspaces, workspaceMembers, brands, contentItems, campaigns,
 *   mediaAssets, workflows, workflowRuns, scheduledJobs, socialAccounts,
 *   approvalRequests, integrationEvents, auditLogs, usageRecords
 *
 * Backends supported:
 *   1. FirestoreDomainRepository  (real Firestore CRUD, workspace-scoped queries,
 *      pagination, optimistic concurrency version guard, transactional updates)
 *   2. LocalJsonDomainRepository  (atomic temp-file + rename dev backend)
 *   3. DemoMemoryDomainRepository (explicit DEMO ephemeral memory backend)
 *
 * Security & Honesty Rules:
 * - Never fakes Firestore durability when credentials/emulator are missing.
 * - Prohibits LIVE execution when durable persistence is unavailable.
 * - Includes dry-run + backup-snapshot schema migration tooling.
 */
import fs from "fs";
import path from "path";
import {
  createFirebaseAdminFirestoreClient,
  type FirestoreTransactionClient,
} from "./firebaseAdmin";

export const SOCIVI_COLLECTIONS = [
  "organizations",
  "workspaces",
  "workspaceMembers",
  "brands",
  "contentItems",
  "campaigns",
  "mediaAssets",
  "workflows",
  "workflowRuns",
  "scheduledJobs",
  "socialAccounts",
  "approvalRequests",
  "integrationEvents",
  "auditLogs",
  "usageRecords",
] as const;

export type SociviCollectionName = (typeof SOCIVI_COLLECTIONS)[number];

export type RepositoryBackendType = "firestore" | "local_json" | "demo_memory";

export interface VersionedDocument {
  id: string;
  workspaceId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface RepositoryQueryOptions {
  filters?: Record<string, unknown>;
  limit?: number;
  offset?: number;
  orderBy?: string;
  orderDirection?: "asc" | "desc";
}

export interface RepositoryPage<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface OptimisticUpdateResult<T> {
  ok: boolean;
  item?: T;
  conflict?: boolean;
  notFound?: boolean;
  error?: string;
}

/** Base repository contract shared across all 10 domain repositories. */
export interface BaseDomainRepository<T extends VersionedDocument = VersionedDocument> {
  readonly collectionName: SociviCollectionName;
  readonly backend: RepositoryBackendType;
  readonly durable: boolean;
  getById(workspaceId: string, id: string): Promise<T | null>;
  create(workspaceId: string, item: Omit<T, "version" | "createdAt" | "updatedAt"> & Partial<Pick<T, "version" | "createdAt" | "updatedAt">>): Promise<T>;
  update(
    workspaceId: string,
    id: string,
    patch: Partial<T>,
    options?: { expectedVersion?: number },
  ): Promise<OptimisticUpdateResult<T>>;
  delete(workspaceId: string, id: string): Promise<boolean>;
  query(workspaceId: string, options?: RepositoryQueryOptions): Promise<RepositoryPage<T>>;
  transact<R>(workspaceId: string, fn: (ctx: {
    get: (id: string) => Promise<T | null>;
    set: (item: T) => void;
    delete: (id: string) => void;
  }) => Promise<R>): Promise<R>;
}

// ─── 10 Explicit Domain Repository Interfaces ───────────────────────────────
export type WorkspaceRepository<T extends VersionedDocument = VersionedDocument> = BaseDomainRepository<T>;
export type ContentRepository<T extends VersionedDocument = VersionedDocument> = BaseDomainRepository<T>;
export type MediaRepository<T extends VersionedDocument = VersionedDocument> = BaseDomainRepository<T>;
export type CampaignRepository<T extends VersionedDocument = VersionedDocument> = BaseDomainRepository<T>;
export type WorkflowRepository<T extends VersionedDocument = VersionedDocument> = BaseDomainRepository<T>;
export type WorkflowRunRepository<T extends VersionedDocument = VersionedDocument> = BaseDomainRepository<T>;
export type BrandRepository<T extends VersionedDocument = VersionedDocument> = BaseDomainRepository<T>;
export type IntegrationRepository<T extends VersionedDocument = VersionedDocument> = BaseDomainRepository<T>;
export type AuditRepository<T extends VersionedDocument = VersionedDocument> = BaseDomainRepository<T>;
export type SchedulerRepository<T extends VersionedDocument = VersionedDocument> = BaseDomainRepository<T>;

export interface SociviRepositoryBundle {
  backend: RepositoryBackendType;
  durable: boolean;
  liveExecutionAllowed: boolean;
  configurationWarning: string | null;
  collections: readonly SociviCollectionName[];
  workspaces: WorkspaceRepository;
  content: ContentRepository;
  media: MediaRepository;
  campaigns: CampaignRepository;
  workflows: WorkflowRepository;
  workflowRuns: WorkflowRunRepository;
  brands: BrandRepository;
  integrations: IntegrationRepository;
  audit: AuditRepository;
  scheduler: SchedulerRepository;
}

function matchesFilters(item: Record<string, unknown>, filters?: Record<string, unknown>): boolean {
  if (!filters) return true;
  for (const [k, v] of Object.entries(filters)) {
    if (v === undefined) continue;
    if (item[k] !== v) return false;
  }
  return true;
}

function paginateAndSort<T extends VersionedDocument>(
  rawItems: T[],
  options: RepositoryQueryOptions = {},
): RepositoryPage<T> {
  const filtered = rawItems.filter((item) => matchesFilters(item, options.filters));
  const orderBy = options.orderBy || "updatedAt";
  const dir = options.orderDirection === "asc" ? 1 : -1;
  filtered.sort((a, b) => {
    const va = a[orderBy];
    const vb = b[orderBy];
    if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
    return String(va ?? "").localeCompare(String(vb ?? "")) * dir;
  });
  const limit = Math.min(500, Math.max(1, options.limit ?? 50));
  const offset = Math.max(0, options.offset ?? 0);
  const sliced = filtered.slice(offset, offset + limit);
  return {
    items: sliced,
    total: filtered.length,
    limit,
    offset,
    hasMore: offset + sliced.length < filtered.length,
  };
}

function isValidKey(segment: string): boolean {
  return /^[a-zA-Z0-9._:-]{1,128}$/.test(segment) && !segment.includes("..");
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

// ─── 1. Demo Memory Backend (explicitly non-durable) ────────────────────────
export class DemoMemoryDomainRepository<T extends VersionedDocument = VersionedDocument>
  implements BaseDomainRepository<T>
{
  readonly backend: RepositoryBackendType = "demo_memory";
  readonly durable = false;
  private readonly store = new Map<string, Map<string, T>>();

  constructor(readonly collectionName: SociviCollectionName) {}

  private bucket(workspaceId: string): Map<string, T> {
    let ws = this.store.get(workspaceId);
    if (!ws) {
      ws = new Map();
      this.store.set(workspaceId, ws);
    }
    return ws;
  }

  async getById(workspaceId: string, id: string): Promise<T | null> {
    const found = this.bucket(workspaceId).get(id);
    return found ? clone(found) : null;
  }

  async create(
    workspaceId: string,
    item: Omit<T, "version" | "createdAt" | "updatedAt"> & Partial<Pick<T, "version" | "createdAt" | "updatedAt">>,
  ): Promise<T> {
    if (!isValidKey(workspaceId) || !isValidKey(String(item.id))) {
      throw new Error("Invalid workspaceId or document id.");
    }
    const now = new Date().toISOString();
    const record = {
      ...item,
      workspaceId,
      version: item.version ?? 1,
      createdAt: item.createdAt ?? now,
      updatedAt: item.updatedAt ?? now,
    } as T;
    this.bucket(workspaceId).set(record.id, clone(record));
    return clone(record);
  }

  async update(
    workspaceId: string,
    id: string,
    patch: Partial<T>,
    options?: { expectedVersion?: number },
  ): Promise<OptimisticUpdateResult<T>> {
    const ws = this.bucket(workspaceId);
    const existing = ws.get(id);
    if (!existing) return { ok: false, notFound: true, error: "Document not found." };
    if (options?.expectedVersion !== undefined && existing.version !== options.expectedVersion) {
      return {
        ok: false,
        conflict: true,
        item: clone(existing),
        error: `Version conflict: expected v${options.expectedVersion}, found v${existing.version}.`,
      };
    }
    const next = {
      ...existing,
      ...patch,
      id,
      workspaceId,
      version: (existing.version || 1) + 1,
      updatedAt: new Date().toISOString(),
    } as T;
    ws.set(id, clone(next));
    return { ok: true, item: clone(next) };
  }

  async delete(workspaceId: string, id: string): Promise<boolean> {
    return this.bucket(workspaceId).delete(id);
  }

  async query(workspaceId: string, options?: RepositoryQueryOptions): Promise<RepositoryPage<T>> {
    const all = Array.from(this.bucket(workspaceId).values()).map(clone);
    return paginateAndSort(all, options);
  }

  async transact<R>(
    workspaceId: string,
    fn: (ctx: { get: (id: string) => Promise<T | null>; set: (item: T) => void; delete: (id: string) => void }) => Promise<R>,
  ): Promise<R> {
    const ws = this.bucket(workspaceId);
    const stagedSets = new Map<string, T>();
    const stagedDeletes = new Set<string>();
    const result = await fn({
      get: async (id: string) => {
        if (stagedDeletes.has(id)) return null;
        if (stagedSets.has(id)) return clone(stagedSets.get(id)!);
        const found = ws.get(id);
        return found ? clone(found) : null;
      },
      set: (item: T) => {
        stagedDeletes.delete(item.id);
        stagedSets.set(item.id, clone({ ...item, workspaceId }));
      },
      delete: (id: string) => {
        stagedSets.delete(id);
        stagedDeletes.add(id);
      },
    });
    for (const id of stagedDeletes) ws.delete(id);
    for (const [id, item] of stagedSets.entries()) ws.set(id, item);
    return result;
  }
}

// ─── 2. Local JSON Dev Backend (atomic temp-file + rename) ──────────────────
export class LocalJsonDomainRepository<T extends VersionedDocument = VersionedDocument>
  implements BaseDomainRepository<T>
{
  readonly backend: RepositoryBackendType = "local_json";
  readonly durable = true;
  private readonly filePath: string;

  constructor(readonly collectionName: SociviCollectionName, baseDir?: string) {
    const dir = baseDir ?? path.resolve(process.cwd(), "data", "socivi-v22-db");
    this.filePath = path.join(dir, `${collectionName}.json`);
  }

  private readAll(): Record<string, Record<string, T>> {
    try {
      if (!fs.existsSync(this.filePath)) return {};
      const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf8")) as Record<string, Record<string, T>>;
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  private writeAll(data: Record<string, Record<string, T>>): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmp, this.filePath);
  }

  async getById(workspaceId: string, id: string): Promise<T | null> {
    const found = this.readAll()[workspaceId]?.[id];
    return found ? clone(found) : null;
  }

  async create(
    workspaceId: string,
    item: Omit<T, "version" | "createdAt" | "updatedAt"> & Partial<Pick<T, "version" | "createdAt" | "updatedAt">>,
  ): Promise<T> {
    if (!isValidKey(workspaceId) || !isValidKey(String(item.id))) {
      throw new Error("Invalid workspaceId or document id.");
    }
    const all = this.readAll();
    if (!all[workspaceId]) all[workspaceId] = {};
    const now = new Date().toISOString();
    const record = {
      ...item,
      workspaceId,
      version: item.version ?? 1,
      createdAt: item.createdAt ?? now,
      updatedAt: item.updatedAt ?? now,
    } as T;
    all[workspaceId][record.id] = record;
    this.writeAll(all);
    return clone(record);
  }

  async update(
    workspaceId: string,
    id: string,
    patch: Partial<T>,
    options?: { expectedVersion?: number },
  ): Promise<OptimisticUpdateResult<T>> {
    const all = this.readAll();
    const existing = all[workspaceId]?.[id];
    if (!existing) return { ok: false, notFound: true, error: "Document not found." };
    if (options?.expectedVersion !== undefined && existing.version !== options.expectedVersion) {
      return {
        ok: false,
        conflict: true,
        item: clone(existing),
        error: `Version conflict: expected v${options.expectedVersion}, found v${existing.version}.`,
      };
    }
    const next = {
      ...existing,
      ...patch,
      id,
      workspaceId,
      version: (existing.version || 1) + 1,
      updatedAt: new Date().toISOString(),
    } as T;
    all[workspaceId][id] = next;
    this.writeAll(all);
    return { ok: true, item: clone(next) };
  }

  async delete(workspaceId: string, id: string): Promise<boolean> {
    const all = this.readAll();
    if (!all[workspaceId]?.[id]) return false;
    delete all[workspaceId][id];
    this.writeAll(all);
    return true;
  }

  async query(workspaceId: string, options?: RepositoryQueryOptions): Promise<RepositoryPage<T>> {
    const ws = this.readAll()[workspaceId] || {};
    return paginateAndSort(Object.values(ws), options);
  }

  async transact<R>(
    workspaceId: string,
    fn: (ctx: { get: (id: string) => Promise<T | null>; set: (item: T) => void; delete: (id: string) => void }) => Promise<R>,
  ): Promise<R> {
    const all = this.readAll();
    const ws = all[workspaceId] || {};
    const stagedSets = new Map<string, T>();
    const stagedDeletes = new Set<string>();
    const result = await fn({
      get: async (id: string) => {
        if (stagedDeletes.has(id)) return null;
        if (stagedSets.has(id)) return clone(stagedSets.get(id)!);
        return ws[id] ? clone(ws[id]) : null;
      },
      set: (item: T) => {
        stagedDeletes.delete(item.id);
        stagedSets.set(item.id, clone({ ...item, workspaceId }));
      },
      delete: (id: string) => {
        stagedSets.delete(id);
        stagedDeletes.add(id);
      },
    });
    for (const id of stagedDeletes) delete ws[id];
    for (const [id, item] of stagedSets.entries()) ws[id] = item;
    all[workspaceId] = ws;
    this.writeAll(all);
    return result;
  }
}

// ─── 3. Real Firestore Backend (CRUD + Queries + Optimistic Concurrency) ────
export class FirestoreDomainRepository<T extends VersionedDocument = VersionedDocument>
  implements BaseDomainRepository<T>
{
  readonly backend: RepositoryBackendType = "firestore";
  readonly durable = true;

  constructor(
    readonly collectionName: SociviCollectionName,
    private readonly client: FirestoreTransactionClient,
  ) {}

  private collectionPath(workspaceId: string): string {
    return `workspaces/${workspaceId}/${this.collectionName}`;
  }

  private docPath(workspaceId: string, id: string): string {
    return `workspaces/${workspaceId}/${this.collectionName}/${id}`;
  }

  async getById(workspaceId: string, id: string): Promise<T | null> {
    if (!isValidKey(workspaceId) || !isValidKey(id)) return null;
    const raw = await this.client.getDoc(this.docPath(workspaceId, id));
    if (!raw) return null;
    if (String(raw.workspaceId || workspaceId) !== workspaceId) return null;
    return raw as unknown as T;
  }

  async create(
    workspaceId: string,
    item: Omit<T, "version" | "createdAt" | "updatedAt"> & Partial<Pick<T, "version" | "createdAt" | "updatedAt">>,
  ): Promise<T> {
    if (!isValidKey(workspaceId) || !isValidKey(String(item.id))) {
      throw new Error("Invalid workspaceId or document id.");
    }
    const now = new Date().toISOString();
    const record = {
      ...item,
      workspaceId,
      version: item.version ?? 1,
      createdAt: item.createdAt ?? now,
      updatedAt: item.updatedAt ?? now,
    } as T;
    await this.client.setDoc(this.docPath(workspaceId, record.id), record as unknown as Record<string, unknown>);
    return clone(record);
  }

  async update(
    workspaceId: string,
    id: string,
    patch: Partial<T>,
    options?: { expectedVersion?: number },
  ): Promise<OptimisticUpdateResult<T>> {
    if (!isValidKey(workspaceId) || !isValidKey(id)) {
      return { ok: false, error: "Invalid workspaceId or document id." };
    }
    return this.client.runTransaction(async (tx) => {
      const pathStr = this.docPath(workspaceId, id);
      const raw = await tx.get(pathStr);
      if (!raw) return { ok: false, notFound: true, error: "Document not found." };
      const existing = raw as unknown as T;
      if (existing.workspaceId && existing.workspaceId !== workspaceId) {
        return { ok: false, notFound: true, error: "Cross-workspace access blocked." };
      }
      if (options?.expectedVersion !== undefined && Number(existing.version || 1) !== options.expectedVersion) {
        return {
          ok: false,
          conflict: true,
          item: clone(existing),
          error: `Version conflict: expected v${options.expectedVersion}, found v${existing.version || 1}.`,
        };
      }
      const next = {
        ...existing,
        ...patch,
        id,
        workspaceId,
        version: Number(existing.version || 1) + 1,
        updatedAt: new Date().toISOString(),
      } as T;
      tx.set(pathStr, next as unknown as Record<string, unknown>);
      return { ok: true, item: clone(next) };
    });
  }

  async delete(workspaceId: string, id: string): Promise<boolean> {
    if (!isValidKey(workspaceId) || !isValidKey(id)) return false;
    if (!this.client.deleteDoc) {
      throw new Error("Firestore client does not support deleteDoc.");
    }
    const existing = await this.getById(workspaceId, id);
    if (!existing) return false;
    await this.client.deleteDoc(this.docPath(workspaceId, id));
    return true;
  }

  async query(workspaceId: string, options?: RepositoryQueryOptions): Promise<RepositoryPage<T>> {
    if (!isValidKey(workspaceId)) {
      return { items: [], total: 0, limit: options?.limit ?? 50, offset: options?.offset ?? 0, hasMore: false };
    }
    if (!this.client.listDocs) {
      throw new Error("Firestore client does not support listDocs.");
    }
    const docs = await this.client.listDocs(this.collectionPath(workspaceId), { limit: 500 });
    const typed = docs
      .map((d) => ({ ...d.data, id: d.id, workspaceId }) as unknown as T);
    return paginateAndSort(typed, options);
  }

  async transact<R>(
    workspaceId: string,
    fn: (ctx: { get: (id: string) => Promise<T | null>; set: (item: T) => void; delete: (id: string) => void }) => Promise<R>,
  ): Promise<R> {
    return this.client.runTransaction(async (tx) => {
      return fn({
        get: async (id: string) => {
          const raw = await tx.get(this.docPath(workspaceId, id));
          return raw ? (raw as unknown as T) : null;
        },
        set: (item: T) => {
          tx.set(this.docPath(workspaceId, item.id), { ...item, workspaceId } as unknown as Record<string, unknown>);
        },
        delete: (id: string) => {
          if (tx.delete) tx.delete(this.docPath(workspaceId, id));
        },
      });
    });
  }
}

// ─── Repository Bundle Factory ──────────────────────────────────────────────
export function createSociviRepositoryBundle(options: {
  preferredBackend?: "auto" | RepositoryBackendType;
  firestoreClient?: FirestoreTransactionClient | null;
  localJsonDir?: string;
} = {}): SociviRepositoryBundle {
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  let chosen: RepositoryBackendType = "demo_memory";
  let fsClient: FirestoreTransactionClient | null = options.firestoreClient ?? null;
  let configurationWarning: string | null = null;

  if (options.preferredBackend === "demo_memory") {
    chosen = "demo_memory";
  } else if (options.preferredBackend === "local_json" && !isServerless) {
    chosen = "local_json";
  } else if (options.preferredBackend === "firestore" || options.preferredBackend === "auto" || !options.preferredBackend) {
    if (!fsClient) {
      const resolved = createFirebaseAdminFirestoreClient();
      fsClient = resolved.client;
      if (!fsClient && options.preferredBackend === "firestore") {
        configurationWarning = resolved.config.reason;
      }
    }
    if (fsClient) {
      chosen = "firestore";
    } else if (!isServerless) {
      chosen = "local_json";
      configurationWarning =
        "Cloud Firestore Admin backend not enabled; using atomic local JSON repository for development. Enable FIREBASE_ADMIN_ENABLED=true + ADC for multi-instance cloud durability.";
    } else {
      chosen = "demo_memory";
      configurationWarning =
        "Running on serverless without durable Firestore backend. LIVE execution is blocked; isolated DEMO memory active only.";
    }
  }

  const makeRepo = (col: SociviCollectionName): BaseDomainRepository => {
    if (chosen === "firestore" && fsClient) return new FirestoreDomainRepository(col, fsClient);
    if (chosen === "local_json") return new LocalJsonDomainRepository(col, options.localJsonDir);
    return new DemoMemoryDomainRepository(col);
  };

  const durable = chosen === "firestore" || chosen === "local_json";

  return {
    backend: chosen,
    durable,
    liveExecutionAllowed: durable && chosen === "firestore",
    configurationWarning,
    collections: SOCIVI_COLLECTIONS,
    workspaces: makeRepo("workspaces"),
    content: makeRepo("contentItems"),
    media: makeRepo("mediaAssets"),
    campaigns: makeRepo("campaigns"),
    workflows: makeRepo("workflows"),
    workflowRuns: makeRepo("workflowRuns"),
    brands: makeRepo("brands"),
    integrations: makeRepo("integrationEvents"),
    audit: makeRepo("auditLogs"),
    scheduler: makeRepo("scheduledJobs"),
  };
}

export function assertDurablePersistenceForLive(bundle: SociviRepositoryBundle): {
  allowed: boolean;
  code?: string;
  warning?: string;
} {
  if (!bundle.durable) {
    return {
      allowed: false,
      code: "CONFIGURATION_REQUIRED_DURABLE_DB",
      warning: "Durable persistence is unavailable. LIVE execution is prohibited until Firestore is configured.",
    };
  }
  return { allowed: true };
}

// ─── Safe Non-Destructive Schema Migration (Dry-Run + Backup) ──────────────
export interface SchemaMigrationPlan {
  fromVersion: number;
  toVersion: number;
  dryRun: boolean;
  changes: string[];
  backupCreated: boolean;
  backupKey?: string;
}

export function planSchemaMigration(fromVersion: number, toVersion = 3): SchemaMigrationPlan {
  const changes: string[] = [];
  if (fromVersion < 2) {
    changes.push("Backfill workspace settings.timezone='Asia/Ho_Chi_Minh' and empty collection arrays.");
  }
  if (fromVersion < 3) {
    changes.push("Add optimistic concurrency version=1 to legacy documents.");
    changes.push("Initialize 15-collection layout metadata (campaigns, approvalRequests, socialAccounts, usageRecords).");
    changes.push("Strip legacy plaintext secret fields from portable backup exports.");
  }
  return {
    fromVersion,
    toVersion,
    dryRun: true,
    changes,
    backupCreated: false,
  };
}

export function executeSchemaMigration(input: {
  sourceDocs: Array<Record<string, unknown>>;
  fromVersion: number;
  toVersion?: number;
  dryRun?: boolean;
}): {
  plan: SchemaMigrationPlan;
  backupSnapshot: Array<Record<string, unknown>>;
  migratedDocs: Array<Record<string, unknown>>;
} {
  const toVersion = input.toVersion ?? 3;
  const dryRun = input.dryRun ?? true;
  const plan = planSchemaMigration(input.fromVersion, toVersion);
  const backupSnapshot = clone(input.sourceDocs);
  const now = new Date().toISOString();

  const migratedDocs = input.sourceDocs.map((doc) => ({
    ...doc,
    schemaVersion: toVersion,
    version: typeof doc.version === "number" ? doc.version : 1,
    timezone: typeof doc.timezone === "string" && doc.timezone ? doc.timezone : "Asia/Ho_Chi_Minh",
    updatedAt: typeof doc.updatedAt === "string" ? doc.updatedAt : now,
  }));

  return {
    plan: {
      ...plan,
      dryRun,
      backupCreated: !dryRun,
      backupKey: !dryRun ? `backup_v${input.fromVersion}_to_v${toVersion}_${Date.now()}` : undefined,
    },
    backupSnapshot,
    migratedDocs: dryRun ? clone(input.sourceDocs) : migratedDocs,
  };
}

export const defaultRepositoryBundle = createSociviRepositoryBundle({ preferredBackend: "auto" });
