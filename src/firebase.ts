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
