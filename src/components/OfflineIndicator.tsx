import React from "react";
import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "../hooks/usePWAInstall";
import type { Language } from "../types/app";

export const OfflineIndicator: React.FC<{ lang: Language }> = ({ lang }) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 left-3 lg:bottom-4 lg:left-4 z-40 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-medium text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {lang === "vi"
          ? "Chế độ Ngoại tuyến — Đang dùng dữ liệu bộ nhớ đệm."
          : "Offline Mode — Using cached local workspace."}
      </span>
    </div>
  );
};
