import { getApp, getApps, initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from "firebase/auth";
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

export const WORKSPACE_SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const firestoreDatabaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  "ai-studio-71000a06-0271-4576-b40e-285fb49b3f03";

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export const googleWorkspaceProvider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => googleWorkspaceProvider.addScope(scope));

// Strictly in-memory OAuth access token cache (never persisted to localStorage/sessionStorage)
let cachedGoogleAccessToken: string | null = null;

onAuthStateChanged(auth, (firebaseUser) => {
  if (!firebaseUser) {
    cachedGoogleAccessToken = null;
  }
});

// Standard Google ID login (only basic profile/email — avoids Google sensitive-scope verification block)
export async function signInWithGoogle(): Promise<{
  user: User;
}> {
  const result = await signInWithPopup(auth, googleProvider);
  return { user: result.user };
}

/**
 * Formats Firebase Auth errors into clear, actionable VI/EN messages.
 * In particular, `auth/unauthorized-domain` includes the exact current hostname
 * and Firebase projectId so admins can allowlist it immediately.
 */
export function formatFirebaseAuthError(err: unknown, lang: "vi" | "en" = "vi"): string {
  const code = (err as { code?: string })?.code || "";
  const rawMessage = err instanceof Error ? err.message : String(err || "");
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  const projectId = firebaseConfig.projectId || "";

  if (code === "auth/unauthorized-domain" || rawMessage.includes("auth/unauthorized-domain")) {
    return lang === "vi"
      ? `Tên miền "${host || "hiện tại"}" chưa được cấp phép trong Firebase Authentication (project: ${projectId}). Vào Firebase Console → Authentication → Settings → Authorized domains và thêm "${host}". Trong lúc chờ, bạn vẫn có thể đăng nhập bằng tài khoản thành viên hoặc chế độ Nội bộ.`
      : `Domain "${host || "current"}" is not authorized in Firebase Authentication (project: ${projectId}). Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains. Meanwhile, you can sign in with a member account or local preview.`;
  }
  if (code === "auth/popup-blocked" || rawMessage.includes("auth/popup-blocked")) {
    return lang === "vi"
      ? "Trình duyệt đang chặn cửa sổ bật lên (popup) Google Sign-In. Vui lòng cho phép popup cho trang này rồi thử lại."
      : "Your browser blocked the Google Sign-In popup. Please allow popups for this site and try again.";
  }
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return lang === "vi"
      ? "Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất."
      : "Google sign-in popup was closed before finishing.";
  }
  if (code === "auth/network-request-failed") {
    return lang === "vi"
      ? "Lỗi kết nối mạng tới Firebase Authentication. Vui lòng kiểm tra internet và thử lại."
      : "Network error reaching Firebase Authentication. Check your connection and try again.";
  }
  return rawMessage || (lang === "vi" ? "Đăng nhập Google thất bại." : "Google sign-in failed.");
}

// Explicit Google Sheets sync login (requests sensitive spreadsheets scope only when syncing Sheets)
export async function signInWithGoogleWorkspace(): Promise<{
  user: User;
  accessToken: string | null;
}> {
  const result = await signInWithPopup(auth, googleWorkspaceProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  cachedGoogleAccessToken = credential?.accessToken ?? null;
  return { user: result.user, accessToken: cachedGoogleAccessToken };
}

export function getGoogleAccessToken(): string | null {
  return cachedGoogleAccessToken;
}

export function clearGoogleAccessToken(): void {
  cachedGoogleAccessToken = null;
}


export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionCheckScheduled = false;

async function testConnection(attempt = 1): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return;
  }
  if (!firebaseConfig.projectId || !firebaseConfig.apiKey) {
    console.error("Please check your Firebase configuration: missing projectId or apiKey.");
    return;
  }
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    const code = (error as { code?: string })?.code || "";
    const message = error instanceof Error ? error.message : String(error);

    // Default-deny rules reject unauthenticated reads on test/connection with permission-denied,
    // which confirms Cloud Firestore is reachable and responding normally.
    if (code === "permission-denied" || message.includes("Missing or insufficient permissions")) {
      return;
    }

    if (code === "not-found") {
      console.error(
        `Please check your Firebase configuration: Firestore database "${firestoreDatabaseId}" was not found.`,
      );
      return;
    }

    if (
      (code === "unavailable" || message.includes("the client is offline")) &&
      attempt < 2 &&
      typeof window !== "undefined"
    ) {
      window.setTimeout(() => {
        void testConnection(attempt + 1);
      }, 3000);
      return;
    }

    if (code === "unavailable" || message.includes("the client is offline")) {
      console.warn(
        "Cloud Firestore temporarily unreachable; operating with local cache until connection resumes.",
      );
    }
  }
}

if (typeof window !== "undefined" && !connectionCheckScheduled) {
  connectionCheckScheduled = true;
  window.setTimeout(() => {
    void testConnection(1);
  }, 500);
}
