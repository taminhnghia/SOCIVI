// 1-Click Full App Backup & Device Transfer (.json)
// Exports and safely restores all localStorage keys belonging to SocialFlow without touching unrelated browser storage.

export const LAST_BACKUP_AT_KEY = "socialflow_last_backup_at_v1";
export const BACKUP_EVENT = "socialflow_backup_updated";

const EXCLUDED_KEYS = new Set<string>([
  "socialflow_pre_update_backup_v1",
]);

export interface AppBackupPayload {
  app: "SocialFlow";
  formatVersion: 1;
  exportedAt: string;
  keyCount: number;
  totalBytes: number;
  data: Record<string, string>;
}

export interface BackupHealthInfo {
  lastBackupAt: string | null;
  daysSinceBackup: number | null;
  needsReminder: boolean;
  storedKeyCount: number;
  approxKb: number;
}

export function collectSocialFlowStorage(): Record<string, string> {
  const result: Record<string, string> = {};
  if (typeof window === "undefined") return result;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith("socialflow_")) continue;
      if (EXCLUDED_KEYS.has(key)) continue;
      const val = window.localStorage.getItem(key);
      if (typeof val === "string") {
        result[key] = val;
      }
    }
  } catch {
    // ignore storage access issues
  }
  return result;
}

export function getBackupHealth(): BackupHealthInfo {
  const data = collectSocialFlowStorage();
  const keys = Object.keys(data);
  let bytes = 0;
  for (const k of keys) {
    bytes += k.length + (data[k]?.length || 0);
  }
  const lastRaw =
    typeof window !== "undefined" ? window.localStorage.getItem(LAST_BACKUP_AT_KEY) : null;
  let daysSinceBackup: number | null = null;
  if (lastRaw) {
    const parsedMs = Date.parse(lastRaw);
    if (!Number.isNaN(parsedMs)) {
      daysSinceBackup = Math.max(0, Math.floor((Date.now() - parsedMs) / (1000 * 60 * 60 * 24)));
    }
  }
  const needsReminder = keys.length >= 3 && (daysSinceBackup === null || daysSinceBackup >= 7);
  return {
    lastBackupAt: lastRaw,
    daysSinceBackup,
    needsReminder,
    storedKeyCount: keys.length,
    approxKb: Math.max(1, Math.round(bytes / 1024)),
  };
}

export function createBackupPayload(): AppBackupPayload {
  const data = collectSocialFlowStorage();
  const keys = Object.keys(data);
  let totalBytes = 0;
  for (const k of keys) {
    totalBytes += k.length + (data[k]?.length || 0);
  }
  return {
    app: "SocialFlow",
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    keyCount: keys.length,
    totalBytes,
    data,
  };
}

export function downloadAppBackupFile(): AppBackupPayload {
  const payload = createBackupPayload();
  const nowIso = payload.exportedAt;
  const dateTag = nowIso.slice(0, 10);
  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `SocialFlow_Backup_${dateTag}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  try {
    window.localStorage.setItem(LAST_BACKUP_AT_KEY, nowIso);
    window.dispatchEvent(new CustomEvent(BACKUP_EVENT, { detail: nowIso }));
  } catch {
    // ignore
  }
  return payload;
}

export interface ParsedBackupPreview {
  valid: boolean;
  error?: string;
  exportedAt?: string;
  keyCount: number;
  approxKb: number;
  data?: Record<string, string>;
}

export function parseBackupJson(rawText: string): ParsedBackupPreview {
  try {
    const parsed = JSON.parse(rawText) as Partial<AppBackupPayload>;
    if (!parsed || parsed.app !== "SocialFlow" || typeof parsed.data !== "object" || !parsed.data) {
      return {
        valid: false,
        error: "File không phải bản sao lưu hợp lệ của SocialFlow (.json).",
        keyCount: 0,
        approxKb: 0,
      };
    }
    const filtered: Record<string, string> = {};
    let bytes = 0;
    for (const [key, val] of Object.entries(parsed.data)) {
      if (key.startsWith("socialflow_") && typeof val === "string" && !EXCLUDED_KEYS.has(key)) {
        filtered[key] = val;
        bytes += key.length + val.length;
      }
    }
    const count = Object.keys(filtered).length;
    if (count === 0) {
      return {
        valid: false,
        error: "File sao lưu không chứa dữ liệu nào để khôi phục.",
        keyCount: 0,
        approxKb: 0,
      };
    }
    return {
      valid: true,
      exportedAt: parsed.exportedAt || "",
      keyCount: count,
      approxKb: Math.max(1, Math.round(bytes / 1024)),
      data: filtered,
    };
  } catch {
    return {
      valid: false,
      error: "Không thể đọc nội dung JSON. Vui lòng chọn đúng file SocialFlow_Backup_*.json.",
      keyCount: 0,
      approxKb: 0,
    };
  }
}

export function applyBackupRestore(data: Record<string, string>): number {
  let restored = 0;
  if (typeof window === "undefined") return 0;
  for (const [key, value] of Object.entries(data)) {
    if (!key.startsWith("socialflow_") || EXCLUDED_KEYS.has(key)) continue;
    try {
      window.localStorage.setItem(key, value);
      restored += 1;
    } catch {
      // ignore quota failures per key
    }
  }
  try {
    window.localStorage.setItem(LAST_BACKUP_AT_KEY, new Date().toISOString());
    window.dispatchEvent(new CustomEvent(BACKUP_EVENT));
  } catch {
    // ignore
  }
  return restored;
}
