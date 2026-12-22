import fs from "fs";
import path from "path";

export type QueueStorageBackend = "file-atomic" | "memory-ephemeral";

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), "data");
const DEFAULT_STORE_FILE = path.join(DEFAULT_DATA_DIR, "socialflow-runtime.json");

/**
 * Durable runtime queue snapshot persistence using atomic temp-file + rename writes.
 * On read-only serverless environments (e.g. Vercel), falls back cleanly to memory-ephemeral
 * and explicitly exposes the active backend so System Health accurately reports durability.
 */
export class DurableQueueStore<T> {
  private readonly filePath: string;
  private readonly disabled: boolean;
  private backend: QueueStorageBackend;
  private lastPersistedAt: string | null = null;
  private lastError: string | null = null;

  constructor(options?: { filePath?: string; disableDisk?: boolean }) {
    this.filePath = options?.filePath || DEFAULT_STORE_FILE;
    this.disabled = Boolean(options?.disableDisk || process.env.VERCEL);
    this.backend = this.disabled ? "memory-ephemeral" : "file-atomic";
  }

  getStatus(): {
    backend: QueueStorageBackend;
    durable: boolean;
    filePath: string | null;
    lastPersistedAt: string | null;
    lastError: string | null;
  } {
    return {
      backend: this.backend,
      durable: this.backend === "file-atomic",
      filePath: this.backend === "file-atomic" ? path.basename(this.filePath) : null,
      lastPersistedAt: this.lastPersistedAt,
      lastError: this.lastError,
    };
  }

  load(): T | null {
    if (this.disabled) return null;
    try {
      if (!fs.existsSync(this.filePath)) return null;
      const raw = fs.readFileSync(this.filePath, "utf8");
      if (!raw.trim()) return null;
      return JSON.parse(raw) as T;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : "Failed to load queue snapshot";
      return null;
    }
  }

  save(snapshot: T): boolean {
    if (this.disabled) return false;
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), "utf8");
      fs.renameSync(tmpPath, this.filePath);
      this.backend = "file-atomic";
      this.lastPersistedAt = new Date().toISOString();
      this.lastError = null;
      return true;
    } catch (err) {
      this.backend = "memory-ephemeral";
      this.lastError = err instanceof Error ? err.message : "Failed to persist queue snapshot";
      return false;
    }
  }
}
