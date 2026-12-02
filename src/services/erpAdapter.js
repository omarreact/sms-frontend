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
      const seeded = fallbackFactory();
      const mergeById = (existing = [], additions = []) => {
        const seen = new Set(existing.map((x) => x.id));
        return [...existing, ...additions.filter((x) => !seen.has(x.id))];
      };
      const mergedTenants = { ...seeded.tenants };
      Object.entries(parsed.tenants || {}).forEach(([tid, tVal]) => {
        mergedTenants[tid] = {
          ...(seeded.tenants[tid] || {}),
          ...tVal,
        };
      });
      const upgraded = {
        ...seeded,
        ...parsed,
        tenants: mergedTenants,
        activeUserIdByTenantRole: {
          ...seeded.activeUserIdByTenantRole,
          ...(parsed.activeUserIdByTenantRole || {}),
        },
        users: mergeById(parsed.users || [], seeded.users),
        courses: mergeById(parsed.courses || [], seeded.courses),
        enrollments: mergeById(parsed.enrollments || [], seeded.enrollments),
        pastGrades: mergeById(parsed.pastGrades || [], seeded.pastGrades),
        attendanceSessions: mergeById(
          parsed.attendanceSessions || [],
          seeded.attendanceSessions
        ),
        ledgerEntries: mergeById(parsed.ledgerEntries || [], seeded.ledgerEntries),
        admissions: mergeById(parsed.admissions || [], seeded.admissions),
        notices: parsed.notices || seeded.notices || [],
        leaveRequests: parsed.leaveRequests || seeded.leaveRequests || [],
        expenses: parsed.expenses || seeded.expenses || [],
        auditLogs: mergeById(parsed.auditLogs || [], seeded.auditLogs),
      };
      return upgraded;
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
