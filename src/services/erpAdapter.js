/**
 * Service Adapter Layer
 * Abstracts persistence so ERPStoreContext can run seamlessly on localStorage today
 * and swap to Firebase Firestore (src/firebaseConfig.js) or REST API (docs/api/openapi.yaml).
 */

const STORAGE_KEY = "pincode_bd_academic_erp_v1";

export const LocalStorageAdapter = {
  name: "LocalStorageAdapter",
  loadState(fallbackFactory) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = fallbackFactory();
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.tenants || !parsed.activeTenantId) {
        const seeded = fallbackFactory();
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      return parsed;
    } catch {
      return fallbackFactory();
    }
  },
  saveState(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota warnings in restricted environments
    }
  },
  resetState(fallbackFactory) {
    const seeded = fallbackFactory();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    } catch {
      // Ignore
    }
    return seeded;
  },
};

export const FirebaseAdapterConfig = {
  name: "FirebaseFirestoreAdapter",
  collections: {
    tenants: "tenants",
    users: "users",
    courses: "courses",
    enrollments: "enrollments",
    attendance: "attendanceSessions",
    ledger: "financialLedger",
    admissions: "admissions",
    obeConfigs: "obeConfigs",
    auditLogs: "auditLogs",
  },
};

export const RestApiAdapterConfig = {
  name: "OpenApiRestAdapter",
  specPath: "/docs/api/openapi.yaml",
  endpoints: {
    tenants: "/api/v1/tenants",
    users: "/api/v1/users",
    courses: "/api/v1/courses",
    enrollments: "/api/v1/enrollments",
    ledger: "/api/v1/finance/ledger",
    admissions: "/api/v1/admissions",
    obe: "/api/v1/iqac/obe",
  },
};
