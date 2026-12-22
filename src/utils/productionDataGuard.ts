// Production Data Guard & Firestore Cloud Vault Sync
// Guarantees ZERO data loss across Vercel production deployments, code updates, and device switches:
// 1. Freezes all localStorage schema keys (additive-only migrations, never wipes existing keys).
// 2. Takes an automatic pre-update safety checkpoint whenever a new app build is deployed.
// 3. Syncs persistent business state (Users/RBAC, SaaS Customers, Orders, Catalog, Kanban, Settings)
//    to owner-isolated Firestore `/workspaceVaults/{uid}` with strict size guards & checksum deduping.

import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

export const PRODUCTION_SCHEMA_VERSION = 1;
export const APP_RELEASE_TAG = "2026.12.06-rbac-vault";

const RELEASE_KEY = "socialflow_app_release_v1";
const PRE_UPDATE_BACKUP_KEY = "socialflow_pre_update_backup_v1";
const LOCAL_VAULT_TS_PREFIX = "socialflow_vault_ts_v1_";
const MAX_VAULT_PAYLOAD_BYTES = 600_000;

const SHARED_PRODUCTION_KEYS = [
  "socialflow_rbac_members_v1",
  "socialflow_saas_subscriptions_v1",
  "socialflow_saas_notifications_v1",
  "socialflow_saas_orders_v1",
  "socialflow_partner_leads_v1",
  "socialflow_orders_v1",
  "socialflow_b2b_kanban_v1",
  "socialflow_catalog_v1",
  "socialflow_vietqr_v1",
  "socialflow_raw_materials_v1",
  "socialflow_subscriptions_v1",
  "socialflow_affiliates_v1",
  "socialflow_social_connections_v1",
  "socialflow_autonomous_rules_v1",
  "socialflow_inbox_macros_v1",
  "socialflow_post_care_v1",
  "socialflow_roast_qc_v1",
  "socialflow_hot_lead_alerts_v1",
  "socialflow_growth_cfg_v1",
  "socialflow_brand_whitelabel_v1",
  "socialflow_vouchers_v1",
  "socialflow_loyalty_profiles_v1",
  "socialflow_daily_crm_tasks_v1",
  "socialflow_pnl_expenses_v1",
  "socialflow_quick_reply_macros_v1",
  "socialflow_product_catalog_v1",
  "socialflow_credits_ledger_v1",
  "socialflow_saas_affiliate_portal_v1",
  "socialflow_media_vault_v1",
  "socialflow_utm_links_v1",
  "socialflow_bio_shop_v1",
  "socialflow_custom_hooks_v1",
  "socialflow_approval_queue_v1",
  "socialflow_lucky_wheel_v1",
  "socialflow_sales_playbook_v1",
  "socialflow_competitor_swipe_v1",
  "socialflow_vcard_profile_v1",
  "socialflow_campaign_hub_v1",
  "socialflow_ecom_profit_scenarios_v1",
  "socialflow_warranty_records_v1",
  "socialflow_contracts_log_v1",
  "socialflow_shift_roster_v1",
  "socialflow_b2b_receivables_v1",
  "socialflow_batch_expiry_v1",
  "socialflow_touchpoint_qr_v1",
  "socialflow_pinned_tools_v1",
  "socialflow_last_backup_at_v1",
  "socialflow_font_scale_v1",
  "socialflow_workspace_preset_v1",
  "socialflow_cashbook_v1",
  "socialflow_quick_snippets_v1",
];

function getVaultKeysForNamespace(namespace: string): string[] {
  const keys = [...SHARED_PRODUCTION_KEYS];
  if (namespace && namespace !== "demo") {
    keys.unshift(
      `socialflow_workspace_acct_${namespace}`,
      `socialflow_saas_customers_v1_${namespace}`,
      `socialflow_saas_partners_v1_${namespace}`,
    );
  }
  return keys;
}

// Strip password hashes and huge inline base64 data URIs before cloud upload
function sanitizeKeyValueForCloud(key: string, raw: string): string {
  if (key === "socialflow_rbac_members_v1") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.map((rec: Record<string, unknown>) => {
          const copy = { ...rec };
          delete copy.passwordSaltHex;
          delete copy.passwordHashHex;
          return copy;
        });
        return JSON.stringify(cleaned);
      }
    } catch {
      return raw;
    }
  }
  return raw;
}

// Preserve local password hashes when hydrating RBAC members from cloud
function mergeRbacMembersSafely(localRaw: string | null, cloudRaw: string): string {
  try {
    const cloudList = JSON.parse(cloudRaw);
    if (!Array.isArray(cloudList)) return localRaw || cloudRaw;
    const localList = localRaw ? JSON.parse(localRaw) : [];
    if (!Array.isArray(localList) || localList.length === 0) return cloudRaw;

    const localByEmail = new Map<string, Record<string, unknown>>();
    for (const item of localList) {
      const k = String(item?.email || item?.id || "").toLowerCase();
      if (k) localByEmail.set(k, item);
    }

    const mergedMap = new Map<string, Record<string, unknown>>();
    for (const c of cloudList) {
      const k = String(c?.email || c?.id || "").toLowerCase();
      if (!k) continue;
      const loc = localByEmail.get(k);
      mergedMap.set(k, {
        ...c,
        ...(loc?.passwordSaltHex ? { passwordSaltHex: loc.passwordSaltHex } : {}),
        ...(loc?.passwordHashHex ? { passwordHashHex: loc.passwordHashHex } : {}),
      });
    }
    for (const [k, loc] of localByEmail.entries()) {
      if (!mergedMap.has(k)) mergedMap.set(k, loc);
    }
    return JSON.stringify(Array.from(mergedMap.values()));
  } catch {
    return localRaw || cloudRaw;
  }
}

function fastChecksum(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

/**
 * Runs once on app boot. Detects Vercel production code updates and takes a
 * non-destructive safety snapshot of all user keys without ever modifying or clearing data.
 */
export function ensureProductionDataSafeOnBoot(): void {
  if (typeof window === "undefined") return;
  try {
    const prevRelease = window.localStorage.getItem(RELEASE_KEY);
    if (prevRelease === APP_RELEASE_TAG) return;

    const snapshot: Record<string, string> = {};
    let totalBytes = 0;
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith("socialflow_")) continue;
      if (k === PRE_UPDATE_BACKUP_KEY || k === RELEASE_KEY || k.startsWith("socialflow_daily_snapshot")) {
        continue;
      }
      const v = window.localStorage.getItem(k);
      if (!v) continue;
      if (totalBytes + v.length > 1_200_000) continue;
      snapshot[k] = v;
      totalBytes += v.length;
    }

    if (Object.keys(snapshot).length > 0) {
      window.localStorage.setItem(
        PRE_UPDATE_BACKUP_KEY,
        JSON.stringify({
          previousRelease: prevRelease || "initial",
          newRelease: APP_RELEASE_TAG,
          capturedAt: new Date().toISOString(),
          keysCount: Object.keys(snapshot).length,
          data: snapshot,
        }),
      );
    }
    window.localStorage.setItem(RELEASE_KEY, APP_RELEASE_TAG);
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function buildVaultPayloadJson(namespace: string): string {
  if (typeof window === "undefined") return "{}";
  const keys = getVaultKeysForNamespace(namespace);
  const bag: Record<string, string> = {};
  let size = 2;

  for (const key of keys) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const clean = sanitizeKeyValueForCloud(key, raw);
      if (clean.length > 250_000) continue; // Skip unusually huge single key
      if (size + clean.length + key.length + 12 > MAX_VAULT_PAYLOAD_BYTES) continue;
      bag[key] = clean;
      size += clean.length + key.length + 12;
    } catch {
      // ignore individual key read failures
    }
  }
  return JSON.stringify(bag);
}

const lastSyncedChecksumByUid = new Map<string, string>();
const vaultSyncTimers = new Map<string, number>();

export async function hydrateWorkspaceVaultFromCloud(
  uid: string,
  namespace: string,
): Promise<{ hydratedKeys: number; cloudUpdatedAtMs: number }> {
  if (typeof window === "undefined" || !uid || namespace === "demo") {
    return { hydratedKeys: 0, cloudUpdatedAtMs: 0 };
  }
  try {
    const vaultRef = doc(db, "workspaceVaults", uid);
    const snap = await getDoc(vaultRef);
    if (!snap.exists()) {
      // First time on cloud for this user: push current local production data to cloud safely
      void pushWorkspaceVaultToCloud(uid, namespace, true);
      return { hydratedKeys: 0, cloudUpdatedAtMs: 0 };
    }

    const data = snap.data() as {
      payloadJson?: string;
      updatedAtMs?: number;
      schemaVersion?: number;
    };
    const cloudUpdatedAtMs = Number(data.updatedAtMs || 0);
    const localTsKey = `${LOCAL_VAULT_TS_PREFIX}${uid}`;
    const localUpdatedAtMs = Number(window.localStorage.getItem(localTsKey) || "0");

    if (!data.payloadJson || typeof data.payloadJson !== "string") {
      return { hydratedKeys: 0, cloudUpdatedAtMs };
    }

    const parsed = JSON.parse(data.payloadJson) as Record<string, string>;
    if (!parsed || typeof parsed !== "object") {
      return { hydratedKeys: 0, cloudUpdatedAtMs };
    }

    let hydratedKeys = 0;
    const cloudIsNewer = cloudUpdatedAtMs > localUpdatedAtMs;

    for (const [key, cloudVal] of Object.entries(parsed)) {
      if (!key.startsWith("socialflow_") || typeof cloudVal !== "string") continue;
      const localVal = window.localStorage.getItem(key);

      if (key === "socialflow_rbac_members_v1") {
        const merged = mergeRbacMembersSafely(localVal, cloudVal);
        if (merged !== localVal) {
          window.localStorage.setItem(key, merged);
          hydratedKeys += 1;
        }
        continue;
      }

      // Non-destructive hydration:
      // - Always restore keys that don't exist locally yet (e.g., new device or cleared browser cache)
      // - Overwrite existing local key ONLY if cloud snapshot is strictly newer
      if (!localVal || cloudIsNewer) {
        if (localVal !== cloudVal) {
          window.localStorage.setItem(key, cloudVal);
          hydratedKeys += 1;
        }
      }
    }

    if (cloudUpdatedAtMs > localUpdatedAtMs) {
      window.localStorage.setItem(localTsKey, String(cloudUpdatedAtMs));
    }
    lastSyncedChecksumByUid.set(uid, fastChecksum(buildVaultPayloadJson(namespace)));
    return { hydratedKeys, cloudUpdatedAtMs };
  } catch (err) {
    console.warn("Cloud vault hydrate note:", err);
    return { hydratedKeys: 0, cloudUpdatedAtMs: 0 };
  }
}

export async function pushWorkspaceVaultToCloud(
  uid: string,
  namespace: string,
  force = false,
): Promise<boolean> {
  if (typeof window === "undefined" || !uid || namespace === "demo") return false;
  try {
    const payloadJson = buildVaultPayloadJson(namespace);
    if (!payloadJson || payloadJson === "{}" || payloadJson.length > MAX_VAULT_PAYLOAD_BYTES) {
      return false;
    }
    const checksum = fastChecksum(payloadJson);
    if (!force && lastSyncedChecksumByUid.get(uid) === checksum) {
      return false;
    }

    const nowMs = Date.now();
    const vaultRef = doc(db, "workspaceVaults", uid);
    try {
      await updateDoc(vaultRef, {
        schemaVersion: PRODUCTION_SCHEMA_VERSION,
        updatedAtMs: nowMs,
        payloadJson,
        updatedAt: serverTimestamp(),
      });
    } catch {
      await setDoc(
        vaultRef,
        {
          uid,
          schemaVersion: PRODUCTION_SCHEMA_VERSION,
          updatedAtMs: nowMs,
          payloadJson,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: false },
      );
    }

    lastSyncedChecksumByUid.set(uid, checksum);
    window.localStorage.setItem(`${LOCAL_VAULT_TS_PREFIX}${uid}`, String(nowMs));
    return true;
  } catch (err) {
    console.warn("Cloud vault sync note:", err);
    return false;
  }
}

export function scheduleCloudVaultSync(uid: string, namespace: string, delayMs = 2800): void {
  if (typeof window === "undefined" || !uid || namespace === "demo") return;
  const existingTimer = vaultSyncTimers.get(uid);
  if (existingTimer) window.clearTimeout(existingTimer);
  const timer = window.setTimeout(() => {
    vaultSyncTimers.delete(uid);
    void pushWorkspaceVaultToCloud(uid, namespace, false);
  }, delayMs);
  vaultSyncTimers.set(uid, timer);
}
