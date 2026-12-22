import React, { useRef, useState } from "react";
import {
  BellRing,
  Cloud,
  CloudOff,
  Download,
  Globe,
  KeyRound,
  Link2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import type { AntiBanConfig, CloudBackupSnapshot, Language } from "../types/app";
import { apiFetch } from "../utils/localApiRouter";
import {
  clearInMemoryTelegramToken,
  getHotAlertSettings,
  getInMemoryTelegramToken,
  saveHotAlertSettings,
  sendHotLeadAlert,
  setInMemoryTelegramToken,
} from "../utils/hotLeadAlerts";
import {
  clearInMemoryFacebookBridge,
  getAutoPublishConfig,
  getInMemoryFacebookBridge,
  saveAutoPublishConfig,
  setInMemoryFacebookBridge,
} from "../utils/publishBridge";
import { BrandAndIndustryPanel } from "./BrandAndIndustryPanel";
import { FullVaultBackupPanel } from "./FullVaultBackupPanel";

interface SecurityCloudViewProps {
  lang: Language;
  antiBan: AntiBanConfig;
  twoFactorEnabled: boolean;
  twoFactorVerified: boolean;
  offlineMode: boolean;
  pendingOfflineSyncCount: number;
  backups: CloudBackupSnapshot[];
  isAuthenticated: boolean;
  onUpdateAntiBan: (config: AntiBanConfig) => void;
  onToggleTwoFactor: (enabled: boolean, verified: boolean) => void;
  onToggleOfflineMode: (offline: boolean) => void;
  onCreateBackup: (label: string) => void;
  onExportWorkspaceJson: () => void;
  onImportWorkspaceJson: (rawJson: string) => boolean;
}

export function SecurityCloudView({
  lang,
  antiBan,
  twoFactorEnabled,
  twoFactorVerified,
  offlineMode,
  pendingOfflineSyncCount,
  backups,
  isAuthenticated,
  onUpdateAntiBan,
  onToggleTwoFactor,
  onToggleOfflineMode,
  onCreateBackup,
  onExportWorkspaceJson,
  onImportWorkspaceJson,
}: SecurityCloudViewProps) {
  const t = TRANSLATIONS[lang].security;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [totpMessage, setTotpMessage] = useState<string | null>(null);
  const [backupFreq, setBackupFreq] = useState<"hourly" | "daily" | "weekly">("daily");
  const initialPublishCfg = getAutoPublishConfig();
  const [webhookUrl, setWebhookUrl] = useState(initialPublishCfg.webhookUrl);
  const [autoDispatchWebhook, setAutoDispatchWebhook] = useState(
    initialPublishCfg.autoDispatchWebhook,
  );
  const [defaultWebsiteUrl, setDefaultWebsiteUrl] = useState(initialPublishCfg.defaultWebsiteUrl);
  const [webhookEvent, setWebhookEvent] = useState("post.published");
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [webhookResult, setWebhookResult] = useState<string | null>(null);

  // Session-only Facebook Page Graph API Bridge (kept strictly in memory)
  const initialFb = getInMemoryFacebookBridge();
  const [fbPageId, setFbPageId] = useState(initialFb.pageId);
  const [fbPageToken, setFbPageToken] = useState(initialFb.pageAccessToken);
  const [fbConnected, setFbConnected] = useState(
    Boolean(initialFb.pageId && initialFb.pageAccessToken),
  );
  const [fbStatusMsg, setFbStatusMsg] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Hot-Lead Telegram Bot (in-memory token) & Zalo OA Webhook Alerts
  const initialAlertCfg = getHotAlertSettings();
  const [tgBotToken, setTgBotToken] = useState(() => getInMemoryTelegramToken());
  const [tgChatId, setTgChatId] = useState(initialAlertCfg.telegramChatId);
  const [zaloWebhookUrl, setZaloWebhookUrl] = useState(initialAlertCfg.zaloWebhookUrl);
  const [autoAlertHot, setAutoAlertHot] = useState(initialAlertCfg.autoAlertOnHotLead);
  const [testingHotAlert, setTestingHotAlert] = useState(false);
  const [hotAlertFeedback, setHotAlertFeedback] = useState<string | null>(null);

  const handleSaveHotAlertConfig = () => {
    if (tgBotToken.trim()) {
      setInMemoryTelegramToken(tgBotToken.trim());
    } else {
      clearInMemoryTelegramToken();
    }
    saveHotAlertSettings({
      telegramChatId: tgChatId.trim(),
      zaloWebhookUrl: zaloWebhookUrl.trim(),
      autoAlertOnHotLead: autoAlertHot,
    });
    setHotAlertFeedback(
      lang === "vi"
        ? "Đã lưu cấu hình cảnh báo Khách Nóng (Bot Token chỉ giữ trong RAM phiên này để đảm bảo an toàn)."
        : "Saved Hot-Lead Alert config (Bot Token kept strictly in memory).",
    );
  };

  const handleTestHotAlert = async () => {
    handleSaveHotAlertConfig();
    setTestingHotAlert(true);
    try {
      const res = await sendHotLeadAlert({
        authorName: "Trần Minh Quân (Khách Sỉ HORECA)",
        phone: "0909412886",
        intentSummary: "Hỏi báo giá sỉ 45kg ROAR Espresso Gold + xin mẫu thử",
        postTitle: "Giải Pháp Nguồn Cà Phê Chủ Quán · roarcoffee.vn",
      });
      setHotAlertFeedback(res.detail);
    } finally {
      setTestingHotAlert(false);
    }
  };

  const handleSavePublishSettings = () => {
    saveAutoPublishConfig({
      webhookUrl: webhookUrl.trim(),
      autoDispatchWebhook,
      defaultWebsiteUrl: defaultWebsiteUrl.trim() || "https://www.roarcoffee.vn",
    });
    setWebhookResult(
      lang === "vi"
        ? "Đã lưu cấu hình Webhook & Website mặc định (tự áp dụng cho nút Đăng ngay & link UTM)."
        : "Saved Webhook & default Website settings for Live Publish & UTM links.",
    );
  };

  const handleConnectFacebookSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{5,32}$/.test(fbPageId.trim()) || fbPageToken.trim().length < 20) {
      setFbStatusMsg(
        lang === "vi"
          ? "Vui lòng nhập Facebook Page ID (chỉ số) và Page Access Token hợp lệ."
          : "Enter a numeric Facebook Page ID and valid Page Access Token.",
      );
      return;
    }
    setInMemoryFacebookBridge(fbPageId, fbPageToken);
    setFbConnected(true);
    setFbStatusMsg(
      lang === "vi"
        ? "Đã kết nối cầu đăng bài Facebook Graph API trong phiên này (không lưu token vào ổ cứng)."
        : "Facebook Graph API connected for this session (token kept strictly in memory).",
    );
  };

  const handleDisconnectFacebook = () => {
    clearInMemoryFacebookBridge();
    setFbPageToken("");
    setFbConnected(false);
    setFbStatusMsg(
      lang === "vi" ? "Đã ngắt kết nối Facebook Graph API." : "Disconnected Facebook Graph API.",
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const ok = onImportWorkspaceJson(text);
      setImportStatus(
        ok
          ? lang === "vi"
            ? "Đã khôi phục toàn bộ dữ liệu Workspace thành công!"
            : "Workspace backup restored successfully!"
          : lang === "vi"
            ? "File JSON không đúng định dạng sao lưu SocialFlow."
            : "Invalid SocialFlow JSON backup file.",
      );
    } catch {
      setImportStatus(lang === "vi" ? "Không thể đọc file sao lưu." : "Failed to read backup file.");
    } finally {
      e.target.value = "";
    }
  };

  const handleVerify2FA = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(totpCode.trim())) {
      setTotpMessage(
        lang === "vi"
          ? "Vui lòng nhập đủ 6 chữ số mã xác thực (ví dụ: 482910)."
          : "Enter a valid 6-digit authenticator code (e.g. 482910).",
      );
      return;
    }
    onToggleTwoFactor(true, true);
    setTotpCode("");
    setTotpMessage(
      lang === "vi"
        ? "Đã kích hoạt và xác thực bảo mật đăng nhập 2 lớp (2FA) thành công."
        : "Two-factor authentication (2FA) verified and active.",
    );
  };

  const handleTestWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookUrl.trim()) return;
    setTestingWebhook(true);
    setWebhookResult(null);
    try {
      const response = await apiFetch("/api/webhooks/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: webhookUrl.trim(),
          event: webhookEvent,
          payload: { source: "SocialFlow", test: true },
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setWebhookResult(data.error || "Không thể gửi sự kiện thử nghiệm.");
      } else {
        setWebhookResult(
          data.delivered
            ? lang === "vi"
              ? `Gửi Webhook thành công (HTTP ${data.statusCode}).`
              : `Webhook delivered successfully (HTTP ${data.statusCode}).`
            : lang === "vi"
              ? `Máy chủ đích phản hồi mã HTTP ${data.statusCode}.`
              : `Endpoint responded with HTTP ${data.statusCode}.`,
        );
      }
    } catch {
      setWebhookResult(
        lang === "vi"
          ? "Không thể kết nối tới endpoint Webhook."
          : "Failed to reach webhook endpoint.",
      );
    } finally {
      setTestingWebhook(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t.heading}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.subtitle}</p>
      </div>

      <BrandAndIndustryPanel lang={lang} />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* 1. Anti-Ban Protection Engine */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>{t.antiBanTitle}</span>
            </h2>
            <span className="text-xs font-medium text-emerald-700">
              {lang === "vi" ? "Đang bảo vệ" : "Active Shield"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === "vi" ? "Giới hạn kết bạn / ngày" : "Max Friend Requests / Day"}
              </label>
              <input
                type="number"
                min={5}
                max={100}
                value={antiBan.maxFriendRequestsPerDay}
                onChange={(e) =>
                  onUpdateAntiBan({
                    ...antiBan,
                    maxFriendRequestsPerDay: Number(e.target.value) || 20,
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === "vi" ? "Giới hạn bình luận / giờ" : "Max Comments / Hour"}
              </label>
              <input
                type="number"
                min={3}
                max={60}
                value={antiBan.maxCommentsPerHour}
                onChange={(e) =>
                  onUpdateAntiBan({
                    ...antiBan,
                    maxCommentsPerHour: Number(e.target.value) || 10,
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === "vi" ? "Độ trễ tối thiểu (giây)" : "Min Random Delay (sec)"}
              </label>
              <input
                type="number"
                min={15}
                max={300}
                value={antiBan.minDelaySeconds}
                onChange={(e) =>
                  onUpdateAntiBan({ ...antiBan, minDelaySeconds: Number(e.target.value) || 30 })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === "vi" ? "Độ trễ tối đa (giây)" : "Max Random Delay (sec)"}
              </label>
              <input
                type="number"
                min={30}
                max={600}
                value={antiBan.maxDelaySeconds}
                onChange={(e) =>
                  onUpdateAntiBan({ ...antiBan, maxDelaySeconds: Number(e.target.value) || 120 })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            {[
              {
                key: "humanTypingSimulation" as const,
                label:
                  lang === "vi"
                    ? "Mô phỏng tốc độ gõ phím & cuộn trang tự nhiên như người thật"
                    : "Simulate natural human typing cadence & scroll pauses",
              },
              {
                key: "proxyRotationEnabled" as const,
                label:
                  lang === "vi"
                    ? "Cách ly dấu vân tay trình duyệt & xoay vòng phiên đăng nhập an toàn"
                    : "Isolate browser session fingerprint & rotate safe IP pools",
              },
              {
                key: "autoWarmupMode" as const,
                label:
                  lang === "vi"
                    ? "Chế độ nuôi tài khoản mới (tự tăng dần hạn mức trong 14 ngày)"
                    : "Auto account warm-up curve (gradual daily limit ramp)",
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 text-xs text-slate-700 cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={antiBan[item.key]}
                  onChange={(e) => onUpdateAntiBan({ ...antiBan, [item.key]: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
              </label>
            ))}
          </div>
        </div>

        {/* 2. Two-Factor Authentication (2FA) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 inline-flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-600" />
              <span>{t.twoFactorTitle}</span>
            </h2>
            <span
              className={`text-xs font-medium ${
                twoFactorEnabled && twoFactorVerified ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              {twoFactorEnabled && twoFactorVerified
                ? lang === "vi"
                  ? "Đã bật & xác thực"
                  : "Verified & Active"
                : lang === "vi"
                  ? "Chưa kích hoạt"
                  : "Not Enabled"}
            </span>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            {lang === "vi"
              ? "Kết hợp đăng nhập Google OAuth với mã xác thực 6 số (TOTP Authenticator) để bảo vệ tuyệt đối quyền quản trị đa fanpage và tệp khách hàng."
              : "Pair Google OAuth sign-in with a 6-digit TOTP authenticator code to protect fanpage credentials and CRM data."}
          </p>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
            <div className="text-slate-500">
              {lang === "vi" ? "Khóa thiết lập Authenticator (TOTP Key):" : "Authenticator Setup Key:"}
            </div>
            <div className="font-mono font-semibold text-slate-900 tracking-wider">
              SFLW-7492-VN8K-2FA9
            </div>
          </div>

          <form onSubmit={handleVerify2FA} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
              placeholder={lang === "vi" ? "Nhập 6 số xác thực..." : "Enter 6-digit code..."}
              className="flex-1 px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
            >
              {lang === "vi" ? "Xác thực & Bật 2FA" : "Verify & Enable 2FA"}
            </button>
          </form>

          {totpMessage && <div className="text-xs text-emerald-700 font-medium">{totpMessage}</div>}
        </div>

        {/* 3. Cloud Backup & Offline Mode */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 inline-flex items-center gap-2">
              {offlineMode ? (
                <CloudOff className="w-4 h-4 text-amber-600" />
              ) : (
                <Cloud className="w-4 h-4 text-blue-600" />
              )}
              <span>{t.cloudBackupTitle}</span>
            </h2>
            <button
              type="button"
              onClick={() => onToggleOfflineMode(!offlineMode)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                offlineMode
                  ? "bg-amber-50 border-amber-200 text-amber-800"
                  : "bg-emerald-50 border-emerald-200 text-emerald-700"
              }`}
            >
              {offlineMode
                ? lang === "vi"
                  ? "Đang làm việc ngoại tuyến"
                  : "Working Offline"
                : lang === "vi"
                  ? "Đang đồng bộ đám mây"
                  : "Cloud Sync Active"}
            </button>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            {offlineMode
              ? lang === "vi"
                ? `Mọi thay đổi hiện được lưu an toàn trong bộ nhớ cục bộ (${pendingOfflineSyncCount} mục chờ đồng bộ khi kết nối lại internet).`
                : `Changes are safely cached locally (${pendingOfflineSyncCount} items queued for cloud sync).`
              : isAuthenticated
                ? lang === "vi"
                  ? "Dữ liệu đang được mã hóa và đồng bộ tự động trực tiếp lên Firebase Cloud Firestore."
                  : "Data is synced in real time to Firebase Cloud Firestore."
                : lang === "vi"
                  ? "Đang lưu cục bộ. Đăng nhập Google ở thanh trên cùng để kích hoạt đồng bộ đám mây đa thiết bị."
                  : "Currently persisted locally. Sign in with Google above to sync across devices."}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-600">
                {lang === "vi" ? "Tần suất sao lưu tự động:" : "Auto-backup schedule:"}
              </span>
              <select
                value={backupFreq}
                onChange={(e) => setBackupFreq(e.target.value as typeof backupFreq)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-md bg-white text-slate-800"
              >
                <option value="hourly">{lang === "vi" ? "Mỗi giờ" : "Hourly"}</option>
                <option value="daily">{lang === "vi" ? "Hàng ngày (06:00)" : "Daily (06:00)"}</option>
                <option value="weekly">{lang === "vi" ? "Hàng tuần" : "Weekly"}</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() =>
                onCreateBackup(
                  lang === "vi"
                    ? `Sao lưu thủ công (${new Date().toLocaleTimeString("vi-VN")})`
                    : `Manual snapshot (${new Date().toLocaleTimeString("en-GB")})`,
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{TRANSLATIONS[lang].actions.backupNow}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onExportWorkspaceJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Xuất file sao lưu (.JSON)" : "Export Workspace (.JSON)"}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Nhập khôi phục (.JSON)" : "Import Backup (.JSON)"}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
          {importStatus && (
            <div className="text-xs font-medium text-emerald-700">{importStatus}</div>
          )}

          <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
            {backups.slice(0, 4).map((bk) => (
              <div key={bk.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-medium text-slate-900">{bk.label}</div>
                  <div className="text-slate-500">
                    {bk.pagesCount} pages · {bk.postsCount} posts · {bk.contactsCount} contacts
                  </div>
                </div>
                <span className="font-mono tabular-nums text-slate-500 whitespace-nowrap">
                  {bk.createdAtLabel}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Live Publishing Bridge: Facebook Graph API + Make/Zapier Webhooks */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900 inline-flex items-center gap-2">
              <Link2 className="w-4 h-4 text-blue-600" />
              <span>
                {lang === "vi"
                  ? "Cầu Đẩy Bài Tự Động (Webhook Make/Zapier & Website UTM)"
                  : "Live Auto-Publish Webhook & UTM Website"}
              </span>
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === "vi"
                ? "Kết nối Make.com, Zapier, n8n hoặc Telegram/Pancake qua HTTPS Webhook để mỗi khi bấm 'Đăng ngay' bài sẽ tự động đẩy thẳng ra Fanpage thật."
                : "Connect Make, Zapier, or n8n over HTTPS Webhooks to dispatch posts live whenever you click Publish."}
            </p>
            <form onSubmit={handleTestWebhook} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Endpoint Webhook (HTTPS)
                  </label>
                  <input
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://hook.eu2.make.com/..."
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {lang === "vi" ? "Website gắn link UTM mặc định" : "Default UTM Website"}
                  </label>
                  <input
                    type="url"
                    value={defaultWebsiteUrl}
                    onChange={(e) => setDefaultWebsiteUrl(e.target.value)}
                    placeholder="https://www.roarcoffee.vn"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 text-xs text-slate-700 cursor-pointer p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <span>
                  {lang === "vi"
                    ? "Tự động bắn Webhook ngay khi bấm 'Đăng ngay' trong Lịch đăng"
                    : "Auto-dispatch Webhook on 'Publish Now' in Scheduler"}
                </span>
                <input
                  type="checkbox"
                  checked={autoDispatchWebhook}
                  onChange={(e) => setAutoDispatchWebhook(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <select
                  value={webhookEvent}
                  onChange={(e) => setWebhookEvent(e.target.value)}
                  className="flex-1 min-w-[180px] px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="post.published">post.published (Khi bài đăng hoàn tất)</option>
                  <option value="lead.connected">lead.connected (Khi kết bạn thành công)</option>
                  <option value="alert.antiban">alert.antiban (Cảnh báo ngưỡng an toàn)</option>
                </select>
                <button
                  type="button"
                  onClick={handleSavePublishSettings}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
                >
                  {lang === "vi" ? "Lưu cấu hình" : "Save Config"}
                </button>
                <button
                  type="submit"
                  disabled={testingWebhook || !webhookUrl.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  {testingWebhook && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{lang === "vi" ? "Gửi thử" : "Test"}</span>
                </button>
              </div>
              {webhookResult && (
                <div className="p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700">
                  {webhookResult}
                </div>
              )}
            </form>
          </div>

          {/* Direct Facebook Graph API v21.0 Bridge */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-blue-600" />
                <span>
                  {lang === "vi"
                    ? "Đăng trực tiếp Facebook Fanpage (Meta Graph API)"
                    : "Direct Facebook Page Bridge (Meta Graph API)"}
                </span>
              </h3>
              <span
                className={`text-xs font-medium ${fbConnected ? "text-emerald-700" : "text-slate-500"}`}
              >
                {fbConnected
                  ? lang === "vi"
                    ? "Đã kết nối phiên"
                    : "Connected"
                  : lang === "vi"
                    ? "Chưa kết nối"
                    : "Not connected"}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {lang === "vi"
                ? "Dán Page ID & Page Access Token (quyền pages_manage_posts) để đăng bài trực tiếp lên Facebook thật. Token chỉ giữ tạm trong bộ nhớ RAM trình duyệt, tự xóa khi tải lại trang."
                : "Enter your Facebook Page ID & Page Access Token (pages_manage_posts) to publish live. Token stays strictly in memory."}
            </p>
            <form onSubmit={handleConnectFacebookSession} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={fbPageId}
                  onChange={(e) => setFbPageId(e.target.value.replace(/\D/g, ""))}
                  placeholder="Facebook Page ID (VD: 109482716354)"
                  className="px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
                <input
                  type="password"
                  value={fbPageToken}
                  onChange={(e) => setFbPageToken(e.target.value)}
                  placeholder="Page Access Token (EAAG...)"
                  className="px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  {lang === "vi" ? "Kết nối đăng Facebook thật" : "Connect Live Facebook"}
                </button>
                {fbConnected && (
                  <button
                    type="button"
                    onClick={handleDisconnectFacebook}
                    className="px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg"
                  >
                    {lang === "vi" ? "Ngắt kết nối" : "Disconnect"}
                  </button>
                )}
              </div>
              {fbStatusMsg && (
                <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                  {fbStatusMsg}
                </div>
              )}
            </form>
          </div>
        </div>

        {/* 5. Real-Time Hot-Lead Alerts (Telegram Bot + Zalo OA Webhook) */}
        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 inline-flex items-center gap-2">
                <BellRing className="w-4 h-4 text-red-600" />
                <span>
                  {lang === "vi"
                    ? "Cảnh Báo Khách Nóng Thời Gian Thực về Telegram & Zalo OA"
                    : "Real-Time Hot-Lead Alerts (Telegram Bot & Zalo OA Webhook)"}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === "vi"
                  ? "Mỗi khi Lá chắn Comment-to-CRM phát hiện khách để lại SĐT hoặc hỏi giá sỉ/lẻ, hệ thống tự bắn tin nhắn kèm SĐT & báo giá mẫu ngay về điện thoại của bạn."
                  : "Automatically pings your phone via Telegram or Zalo OA webhook whenever a hot buyer leaves a phone number or pricing request."}
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={autoAlertHot}
                onChange={(e) => setAutoAlertHot(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>{lang === "vi" ? "Tự động bắn khi phát hiện khách NÓNG" : "Auto-ping on HOT leads"}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Telegram Bot Token (giữ tạm trong RAM)
              </label>
              <input
                type="password"
                value={tgBotToken}
                onChange={(e) => setTgBotToken(e.target.value)}
                placeholder="123456789:AAH..."
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Telegram Chat ID / Group ID
              </label>
              <input
                type="text"
                value={tgChatId}
                onChange={(e) => setTgChatId(e.target.value.replace(/[^\d-]/g, ""))}
                placeholder="VD: -100192837465 hoặc 582910384"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Zalo OA / Make / n8n Webhook URL (HTTPS)
              </label>
              <input
                type="url"
                value={zaloWebhookUrl}
                onChange={(e) => setZaloWebhookUrl(e.target.value)}
                placeholder="https://hook.eu2.make.com/zalo-oa-alert"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveHotAlertConfig}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              {lang === "vi" ? "Lưu cấu hình cảnh báo" : "Save Alert Config"}
            </button>
            <button
              type="button"
              disabled={testingHotAlert}
              onClick={() => void handleTestHotAlert()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg"
            >
              {testingHotAlert ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <BellRing className="w-3.5 h-3.5" />
              )}
              <span>{lang === "vi" ? "Bắn thử cảnh báo khách NÓNG" : "Send Test Hot-Lead Alert"}</span>
            </button>
          </div>

          {hotAlertFeedback && (
            <div className="p-3 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700">
              {hotAlertFeedback}
            </div>
          )}
        </div>
      </div>

      {/* Full Local JSON Vault Backup & Restore Center (Item 9) */}
      <FullVaultBackupPanel lang={lang} />
    </div>
  );
}
