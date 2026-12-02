import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
} from "firebase/auth";
import {
  auth,
  googleProvider,
  isFirebaseEnvConfigured,
  isFirebaseProvisioned,
} from "../firebaseConfig";
import { resolveInitialSandboxMode } from "../utils/tenantScope";
import {
  ensureUserMembershipInTenant,
  lookupUserEmailByIdNumber,
} from "../services/firestoreSync";

const MODE_STORAGE_KEY = "pincode_bd_erp_mode";

const AuthContext = createContext(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
};

const readStoredModePreference = () => {
  try {
    return window.localStorage.getItem(MODE_STORAGE_KEY);
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [sandboxMode, setSandboxMode] = useState(() =>
    resolveInitialSandboxMode({
      envConfigured: isFirebaseEnvConfigured,
      storedPreference: readStoredModePreference(),
    })
  );

  useEffect(() => {
    if (!isFirebaseProvisioned) {
      setAuthReady(true);
      return undefined;
    }
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const toggleSandboxMode = useCallback(
    (nextMode) => {
      const target = typeof nextMode === "boolean" ? nextMode : !sandboxMode;
      // Allow sandbox toggle whenever Firebase env vars are not configured (or explicitly requested)
      if (!target && !isFirebaseProvisioned) {
        setAuthError(
          "Firebase configuration is missing. Provide VITE_FIREBASE_* environment variables or stay in Demo Sandbox Mode."
        );
        return;
      }
      setAuthError("");
      setSandboxMode(target);
      try {
        window.localStorage.setItem(MODE_STORAGE_KEY, target ? "sandbox" : "live");
      } catch {
        // Ignore storage errors
      }
    },
    [sandboxMode]
  );

  const handleSignInWithGoogle = useCallback(async (tenantId = "dmu") => {
    setAuthError("");
    setAuthLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureUserMembershipInTenant(tenantId, cred.user);
      return cred.user;
    } catch (err) {
      setAuthError(err?.message || "Google sign-in failed.");
      throw err;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleLoginWithEmail = useCallback(
    async ({ emailOrId, password, tenantId = "dmu" }) => {
      setAuthError("");
      setAuthLoading(true);
      try {
        let email = emailOrId.trim();
        if (!email.includes("@")) {
          const lookedUp = await lookupUserEmailByIdNumber(tenantId, email);
          if (!lookedUp) {
            throw new Error(
              `No user found with ID "${email}" in tenant ${tenantId.toUpperCase()}.`
            );
          }
          email = lookedUp;
        }
        const cred = await signInWithEmailAndPassword(auth, email, password);
        await ensureUserMembershipInTenant(tenantId, cred.user);
        return cred.user;
      } catch (err) {
        if (err?.code === "auth/operation-not-allowed") {
          setAuthError(
            "Email/Password sign-in is not enabled in this Firebase project yet. Enable it in Firebase Console → Authentication → Sign-in method, or use Google Sign-In / Demo Sandbox Mode."
          );
        } else {
          setAuthError(err?.message || "Invalid credentials.");
        }
        throw err;
      } finally {
        setAuthLoading(false);
      }
    },
    []
  );

  const handleRegisterWithEmail = useCallback(
    async ({
      firstName,
      lastName,
      email,
      phoneNumber,
      password,
      tenantId = "dmu",
      department,
    }) => {
      setAuthError("");
      setAuthLoading(true);
      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
        await updateProfile(cred.user, { displayName: fullName });
        await ensureUserMembershipInTenant(tenantId, cred.user, {
          role: "student",
          name: fullName,
          phone: phoneNumber,
          department,
        });
        return cred.user;
      } catch (err) {
        if (err?.code === "auth/operation-not-allowed") {
          setAuthError(
            "Email/Password registration is not enabled in Firebase Console → Authentication → Sign-in method. Use Google Sign-In or Demo Sandbox Mode."
          );
        } else {
          setAuthError(err?.message || "Registration failed.");
        }
        throw err;
      } finally {
        setAuthLoading(false);
      }
    },
    []
  );

  const handleLogout = useCallback(async () => {
    setAuthError("");
    await signOut(auth);
  }, []);

  const value = {
    currentUser,
    authReady,
    authLoading,
    authError,
    setAuthError,
    sandboxMode,
    toggleSandboxMode,
    isFirebaseEnvConfigured,
    isFirebaseProvisioned,
    signInWithGoogle: handleSignInWithGoogle,
    loginWithEmail: handleLoginWithEmail,
    registerWithEmail: handleRegisterWithEmail,
    logout: handleLogout,
  };

  return (
    <AuthContext.Provider value={value}>
      {authReady ? children : null}
    </AuthContext.Provider>
  );
};
