/**
 * SocialFlow SF-MP02 — Ecosystem Integrations Hub (8 adapters).
 * Scoped SHA-256 hashed API key issuance (one-time reveal), HMAC webhook sandbox test, delivery logs.
 */
import React, { useCallback, useEffect, useState } from "react";
import { KeyRound, Radio, ShieldCheck } from "lucide-react";

interface EcosystemCatalogItem {
  systemKey: string;
  displayName: string;
  domain: string;
  eventSchemas: string[];
  recommendedScopes: string[];
  notesVi: string;
}

interface EcosystemRecord {
  systemKey: string;
  displayName: string;
  status: string;
  apiKeyPrefix?: string;
  lastDeliveryAt?: string | null;
  deliveryLogs: Array<{
    deliveryId: string;
    eventType: string;
    status: string;
    httpStatus?: number;
    at: string;
    message: string;
  }>;
}

export function EcosystemIntegrationsView({ workspaceId, lang }: { workspaceId: string; lang: "vi" | "en" }) {
  const [catalog, setCatalog] = useState<EcosystemCatalogItem[]>([]);
  const [integrations, setIntegrations] = useState<EcosystemRecord[]>([]);
  const [oneTimeKey, setOneTimeKey] = useState<{ system: string; key: string; warning: string } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/platform/ecosystem", { headers: { "x-workspace-id": workspaceId } });
    const json = (await res.json()) as { catalog?: EcosystemCatalogItem[]; integrations?: EcosystemRecord[] };
    setCatalog(json.catalog ?? []);
    setIntegrations(json.integrations ?? []);
  }, [workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const issueKey = async (systemKey: string) => {
    const res = await fetch(`/api/platform/ecosystem/${systemKey}/api-key`, {
      method: "POST",
      headers: { "x-workspace-id": workspaceId },
    });
    const json = (await res.json()) as { oneTimeApiKey?: string; warning?: string };
    if (json.oneTimeApiKey) {
      setOneTimeKey({ system: systemKey, key: json.oneTimeApiKey, warning: json.warning || "" });
    }
    await load();
  };

  const testWebhook = async (systemKey: string) => {
    await fetch(`/api/platform/ecosystem/${systemKey}/test-webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
      body: JSON.stringify({ eventType: "content.published.test" }),
    });
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 text-white rounded-2xl p-4 flex items-center justify-between gap-3 text-xs">
        <div className="inline-flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            {lang === "vi"
              ? "8 hệ sinh thái được quản lý bằng API key băm SHA-256 & HMAC webhook. Không tự gọi hệ thống thật khi chưa có endpoint."
              : "All 8 ecosystem adapters use SHA-256 hashed scoped API keys & HMAC-SHA256 webhook contracts."}
          </span>
        </div>
      </div>

      {oneTimeKey && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 space-y-1 text-xs text-amber-950">
          <div className="font-bold">One-Time API Key ({oneTimeKey.system})</div>
          <div className="font-mono bg-white border border-amber-200 rounded-lg px-3 py-2 break-all select-all">
            {oneTimeKey.key}
          </div>
          <div className="text-[11px]">{oneTimeKey.warning}</div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {catalog.map((item) => {
          const rec = integrations.find((i) => i.systemKey === item.systemKey);
          return (
            <div key={item.systemKey} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{item.displayName}</h4>
                  <div className="text-[11px] text-slate-500">{item.domain}</div>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[10px] text-slate-700">
                  {rec?.status ?? "not_configured"}
                </span>
              </div>
              <div className="text-[11px] text-slate-600">
                Events: {item.eventSchemas.join(" · ")}
              </div>
              <div className="text-[11px] text-slate-500">
                Scopes: {item.recommendedScopes.join(", ")}
              </div>
              {rec?.apiKeyPrefix && (
                <div className="text-[11px] font-mono text-emerald-700">
                  Active key prefix: {rec.apiKeyPrefix}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void issueKey(item.systemKey)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold inline-flex items-center gap-1"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {lang === "vi" ? "Cấp API Key" : "Issue API Key"}
                </button>
                <button
                  type="button"
                  onClick={() => void testWebhook(item.systemKey)}
                  className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-800 font-semibold inline-flex items-center gap-1"
                >
                  <Radio className="w-3.5 h-3.5" />
                  Test HMAC Webhook
                </button>
              </div>
              {rec && rec.deliveryLogs.length > 0 && (
                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                  Last delivery: <span className="font-mono">{rec.deliveryLogs[0].status}</span> · {rec.deliveryLogs[0].message}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
