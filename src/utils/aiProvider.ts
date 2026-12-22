/**
 * SocialFlow V1.2 AI Provider Abstraction helpers:
 * - Supports "auto" | "gemini" | "local" modes.
 * - Tracks actual engine used (never labels local templates as Gemini output).
 * - Deduplicates identical in-flight requests to prevent double spend.
 * - Safely parses & validates structured JSON outputs with safe fallbacks.
 */

export type AiEnginePreference = "auto" | "gemini" | "local";
export type ActualAiEngineUsed = "gemini" | "local";

export interface AiExecutionMetadata {
  requestedMode: AiEnginePreference;
  actualEngineUsed: ActualAiEngineUsed;
  fellBackToLocal: boolean;
  fallbackReason?: string;
  durationMs: number;
  cached?: boolean;
}

const inFlightRequests = new Map<string, Promise<Response>>();

export function buildAiRequestKey(url: string, body: Record<string, unknown>): string {
  try {
    return `${url}::${JSON.stringify(body)}`;
  } catch {
    return `${url}::${Object.keys(body).sort().join(",")}`;
  }
}

export async function runDeduplicatedRequest(
  key: string,
  executor: () => Promise<Response>,
): Promise<Response> {
  const existing = inFlightRequests.get(key);
  if (existing) {
    const shared = await existing;
    return shared.clone();
  }
  const promise = executor().finally(() => {
    inFlightRequests.delete(key);
  });
  inFlightRequests.set(key, promise);
  const result = await promise;
  return result.clone();
}

export function safeParseAiJson<T>(
  raw: unknown,
  validator: (value: unknown) => value is T,
  fallback: T,
): { ok: boolean; data: T; recovered: boolean } {
  if (validator(raw)) {
    return { ok: true, data: raw, recovered: false };
  }
  if (typeof raw === "string") {
    try {
      const cleaned = raw
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      const parsed: unknown = JSON.parse(cleaned);
      if (validator(parsed)) {
        return { ok: true, data: parsed, recovered: true };
      }
    } catch {
      // fall through to safe fallback
    }
  }
  return { ok: false, data: fallback, recovered: false };
}

export function attachAiMetadataHeaders(
  response: Response,
  meta: AiExecutionMetadata,
): Response {
  const headers = new Headers(response.headers);
  headers.set("X-AI-Engine-Requested", meta.requestedMode);
  headers.set("X-AI-Engine-Used", meta.actualEngineUsed);
  headers.set("X-AI-Fallback", meta.fellBackToLocal ? "true" : "false");
  headers.set("X-AI-Duration-Ms", String(Math.max(0, Math.round(meta.durationMs))));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
