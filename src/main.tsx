import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import "./index.css";

// Enable safe offline shell caching & clean background updates; API/OAuth/webhook routes stay NetworkOnly
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    updateSW(true).catch(() => {
      // Ignore update errors in offline mode
    });
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    // Check for updated SW every 30 minutes so clients never stay pinned to stale caches
    window.setInterval(() => {
      registration.update().catch(() => {
        // Ignore transient offline update errors
      });
    }, 30 * 60 * 1000);
  },
});

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
