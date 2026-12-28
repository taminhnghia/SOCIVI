// Vercel serverless entry point. Defer loading Express so a configuration
// failure during module initialization is reported as an explicit JSON 503.
import type { IncomingMessage, ServerResponse } from "node:http";

type ApiApp = (req: IncomingMessage, res: ServerResponse) => unknown;
type LoadApp = () => Promise<ApiApp>;

export function createApiHandler(loadApp: LoadApp) {
  let appPromise: Promise<ApiApp> | undefined;

  return async function handler(req: IncomingMessage, res: ServerResponse) {
    let app: ApiApp;
    try {
      appPromise ??= Promise.resolve().then(loadApp);
      app = await appPromise;
    } catch (error) {
      appPromise = undefined;
      // Do not expose stack traces, credentials, provider details or paths.
      const persistenceRequired =
        error instanceof Error && error.message.startsWith("DURABLE_PERSISTENCE_REQUIRED:");
      const code = persistenceRequired
        ? "DURABLE_PERSISTENCE_REQUIRED"
        : "SERVER_INITIALIZATION_FAILED";
      console.error("[SOCIVI API startup]", code);
      res.statusCode = 503;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Retry-After", "60");
      res.end(JSON.stringify({
        ok: false,
        status: persistenceRequired ? "CONFIGURATION_REQUIRED" : "NOT_READY",
        code,
        message: "SOCIVI backend is not ready. Check server configuration and runtime logs.",
      }));
      return;
    }

    // Dispatch only after successful initialization. Never fall back to a demo
    // store, change production auth settings, or claim readiness here.
    return app(req, res);
  };
}

export default createApiHandler(async () => (await import("../server-runtime.mjs")).default);
