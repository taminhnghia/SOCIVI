/**
 * SOCIVI V2.5.0-rc.1 — Safe Local Browser Persistence & Backup Utility (MP54).
 *
 * Rules:
 * - Strictly for unconfigured MANUAL/DEMO preferences and draft backup export/import.
 * - NEVER stores API keys, access tokens, secrets, or passwords in browser storage.
 * - Validates and strips secret-like keys on both export and import.
 */

const SECRET_KEY_PATTERN = /(secret|token|apikey|api_key|password|credential|private_key|authorization)/i;

function stripSecretsDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripSecretsDeep);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEY_PATTERN.test(k)) continue;
      out[k] = stripSecretsDeep(v);
    }
    return out;
  }
  return value;
}

export interface LocalDraftBackupPayload {
  format: "socivi-local-backup-v1";
  exportedAt: string;
  workspaceId: string;
  storageMode: "browser_local_manual_only";
  secretsStripped: true;
  data: Record<string, unknown>;
}

export function saveSafePreference(key: string, value: unknown): boolean {
  if (SECRET_KEY_PATTERN.test(key)) {
    return false;
  }
  try {
    localStorage.setItem(`socivi_pref_${key}`, JSON.stringify(stripSecretsDeep(value)));
    return true;
  } catch {
    return false;
  }
}

export function loadSafePreference<T>(key: string, fallback: T): T {
  if (SECRET_KEY_PATTERN.test(key)) return fallback;
  try {
    const raw = localStorage.getItem(`socivi_pref_${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function createSanitizedBackupPayload(
  workspaceId: string,
  data: Record<string, unknown>,
): LocalDraftBackupPayload {
  return {
    format: "socivi-local-backup-v1",
    exportedAt: new Date().toISOString(),
    workspaceId,
    storageMode: "browser_local_manual_only",
    secretsStripped: true,
    data: stripSecretsDeep(data) as Record<string, unknown>,
  };
}

export function parseSanitizedBackupPayload(rawJson: string): { ok: true; payload: LocalDraftBackupPayload } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<LocalDraftBackupPayload>;
    if (parsed.format !== "socivi-local-backup-v1" || !parsed.data || typeof parsed.data !== "object") {
      return { ok: false, error: "Invalid SOCIVI backup file format." };
    }
    return {
      ok: true,
      payload: {
        format: "socivi-local-backup-v1",
        exportedAt: typeof parsed.exportedAt === "string" ? parsed.exportedAt : new Date().toISOString(),
        workspaceId: typeof parsed.workspaceId === "string" ? parsed.workspaceId : "default",
        storageMode: "browser_local_manual_only",
        secretsStripped: true,
        data: stripSecretsDeep(parsed.data) as Record<string, unknown>,
      },
    };
  } catch {
    return { ok: false, error: "Backup file is not valid JSON." };
  }
}
