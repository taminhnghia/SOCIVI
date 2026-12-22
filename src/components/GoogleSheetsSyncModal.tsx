import React, { useState } from "react";
import { CheckCircle2, ExternalLink, FileSpreadsheet, Loader2, ShieldAlert, X } from "lucide-react";
import { getGoogleAccessToken, signInWithGoogleWorkspace } from "../firebase";
import type { ContactLead, FanpageAccount, Language, ScheduledPost } from "../types/app";
import { syncWorkspaceToGoogleSheets, type SheetsSyncResult } from "../utils/googleSheetsSync";

interface GoogleSheetsSyncModalProps {
  lang: Language;
  mode: "crm" | "analytics";
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  contacts: ContactLead[];
  onClose: () => void;
}

export const GoogleSheetsSyncModal: React.FC<GoogleSheetsSyncModalProps> = ({
  lang,
  mode,
  fanpages,
  posts,
  contacts,
  onClose,
}) => {
  const [hasToken, setHasToken] = useState<boolean>(() => Boolean(getGoogleAccessToken()));
  const [targetSheetInput, setTargetSheetInput] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SheetsSyncResult | null>(null);

  const itemCountSummary =
    mode === "crm"
      ? lang === "vi"
        ? `${contacts.length} liên hệ CRM (SĐT, trạng thái & trí nhớ AI)`
        : `${contacts.length} CRM leads (phone, status & AI memory)`
      : lang === "vi"
        ? `${fanpages.length} Fanpage & ${posts.length} lịch đăng bài`
        : `${fanpages.length} fanpages & ${posts.length} scheduled posts`;

  const handleGoogleConnect = async () => {
    setAuthLoading(true);
    setError(null);
    try {
      const { accessToken } = await signInWithGoogleWorkspace();
      if (!accessToken) {
        throw new Error(
          lang === "vi"
            ? "Chưa nhận được quyền truy cập Google Sheets. Vui lòng thử đăng nhập lại."
            : "Could not obtain Google Sheets access token. Please sign in again.",
        );
      }
      setHasToken(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập Google thất bại.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleExecuteSync = async () => {
    const token = getGoogleAccessToken();
    if (!token) {
      setHasToken(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const synced = await syncWorkspaceToGoogleSheets({
        accessToken: token,
        mode,
        existingSpreadsheetInput: targetSheetInput,
        fanpages,
        posts,
        contacts,
      });
      setResult(synced);
      setConfirming(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đồng bộ Google Sheets thất bại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">
              {lang === "vi" ? "Đồng bộ Google Sheets" : "Sync to Google Sheets"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!hasToken ? (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                {lang === "vi"
                  ? "Đăng nhập tài khoản Google để cấp quyền tạo hoặc cập nhật bảng tính Google Sheets trực tiếp từ SocialFlow."
                  : "Sign in with Google to create or update Google Sheets spreadsheets directly from SocialFlow."}
              </p>
              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleConnect}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-3 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-800 shadow-xs transition-colors"
              >
                {authLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 48 48" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                )}
                <span>Sign in with Google</span>
              </button>
            </div>
          ) : result ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === "vi" ? "Đồng bộ Google Sheets thành công!" : "Synced to Google Sheets!"}
                  </span>
                </div>
                <p className="text-xs text-emerald-700">
                  {lang === "vi"
                    ? `Đã ghi ${result.updatedRows} dòng dữ liệu vào trang tính "${result.sheetTitle}".`
                    : `Wrote ${result.updatedRows} rows to sheet "${result.sheetTitle}".`}
                </p>
              </div>
              <a
                href={result.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{lang === "vi" ? "Mở bảng tính Google Sheets" : "Open Spreadsheet"}</span>
              </a>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                <div className="font-semibold text-slate-900">
                  {lang === "vi" ? "Dữ liệu chuẩn bị đồng bộ:" : "Data to synchronize:"}
                </div>
                <div>{itemCountSummary}</div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === "vi"
                    ? "URL / ID Google Sheet có sẵn (để trống nếu muốn tạo file mới)"
                    : "Existing Spreadsheet URL or ID (leave empty to create new)"}
                </label>
                <input
                  type="text"
                  value={targetSheetInput}
                  onChange={(e) => setTargetSheetInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="w-full min-h-[44px] px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {!confirming ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 min-h-[44px] px-4 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                  >
                    {lang === "vi" ? "Hủy" : "Cancel"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(true)}
                    className="flex-1 min-h-[44px] px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
                  >
                    {lang === "vi" ? "Tiếp tục đồng bộ" : "Continue"}
                  </button>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
                  <div className="flex items-start gap-2 text-xs text-amber-900">
                    <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      {targetSheetInput.trim()
                        ? lang === "vi"
                          ? `Xác nhận ghi đè dữ liệu (${itemCountSummary}) từ ô A1 vào bảng tính đã chọn?`
                          : `Confirm updating (${itemCountSummary}) starting at cell A1 in the target spreadsheet?`
                        : lang === "vi"
                          ? `Xác nhận tạo một bảng tính Google Sheets mới trong tài khoản Google của bạn với ${itemCountSummary}?`
                          : `Confirm creating a new Google Sheet in your Google account with ${itemCountSummary}?`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => setConfirming(false)}
                      className="flex-1 min-h-[44px] px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl"
                    >
                      {lang === "vi" ? "Hủy" : "Cancel"}
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleExecuteSync}
                      className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-xl"
                    >
                      {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{lang === "vi" ? "Xác nhận đồng bộ" : "Confirm Sync"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
