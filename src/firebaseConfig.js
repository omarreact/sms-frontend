import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore, doc, getDocFromServer } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import appletConfig from "../firebase-applet-config.json";

const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;

export const isFirebaseEnvConfigured = Boolean(
  envApiKey &&
    envProjectId &&
    envApiKey !== "demo-api-key" &&
    envProjectId !== "demo-project"
);

export const isFirebaseProvisioned = Boolean(
  isFirebaseEnvConfigured ||
    (appletConfig?.apiKey &&
      appletConfig?.projectId &&
      appletConfig.projectId !== "remixed-project-id")
);

export const firebaseConfig = {
  apiKey: envApiKey || appletConfig?.apiKey || "demo-api-key",
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    appletConfig?.authDomain ||
    "demo-project.firebaseapp.com",
  projectId: envProjectId || appletConfig?.projectId || "demo-project",
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    appletConfig?.storageBucket ||
    "demo-project.appspot.com",
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    appletConfig?.messagingSenderId ||
    "000000000000",
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    appletConfig?.appId ||
    "1:000000000000:web:000000000000",
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID ||
    appletConfig?.measurementId ||
    "",
  firestoreDatabaseId:
    import.meta.env.VITE_FIREBASE_DATABASE_ID ||
    appletConfig?.firestoreDatabaseId ||
    "",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

let connectionChecked = false;
export async function testConnection() {
  if (connectionChecked || !isFirebaseProvisioned) return;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("the client is offline")
    ) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

testConnection();
