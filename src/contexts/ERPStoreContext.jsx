import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
} from "react";
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";
import { db, isFirebaseProvisioned } from "../firebaseConfig";
import { useAuth } from "./AuthContext";
import { createSeedData } from "../data/seedData";
import { LocalStorageAdapter } from "../services/erpAdapter";
import { generateTransactionId } from "../utils/accountingEngine";
import { validateCourseRegistration, GRADING_SCALES } from "../utils/academicEngine";
import {
  TENANT_COLLECTIONS,
  assertValidTenantId,
  getTenantDocPath,
  getTenantCollectionPath,
  getUserPrivateContactPath,
  mergeInvoicesAndTransactions,
  sanitizeMarks,
  sanitizeUserProfilePayload,
  sanitizeCoursePayload,
  sanitizeNoticePayload,
  sanitizeLeaveRequestPayload,
  sanitizeExpensePayload,
  clampString,
} from "../utils/tenantScope";
import { OperationType, handleFirestoreError } from "../services/firebaseError";
import {
  ensureUserMembershipInTenant,
  seedTenantToFirestore,
  writeTenantDoc,
  updateTenantDoc,
  deleteTenantDoc,
} from "../services/firestoreSync";

const ERPStoreContext = createContext(null);

export const useERPStore = () => {
  const ctx = useContext(ERPStoreContext);
  if (!ctx) {
    throw new Error("useERPStore must be used inside ERPStoreProvider");
  }
  return ctx;
};

const nowStamp = () => {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
};

const todayIso = () => new Date().toISOString().slice(0, 10);

const DEFAULT_TENANTS = createSeedData().tenants;

export const ERPStoreProvider = ({ children }) => {
  const {
    currentUser,
    sandboxMode,
    toggleSandboxMode,
    isFirebaseEnvConfigured,
  } = useAuth();

  // Sandbox (localStorage) state
  const [state, setState] = useState(() =>
    LocalStorageAdapter.loadState(createSeedData)
  );

  // Firebase Live tenant-scoped state
  const [liveTenant, setLiveTenant] = useState(null);
  const [liveUsers, setLiveUsers] = useState([]);
  const [liveCourses, setLiveCourses] = useState([]);
  const [liveEnrollments, setLiveEnrollments] = useState([]);
  const [liveGrades, setLiveGrades] = useState([]);
  const [liveAttendance, setLiveAttendance] = useState([]);
  const [liveWaivers, setLiveWaivers] = useState([]);
  const [liveObeConfigs, setLiveObeConfigs] = useState({});
  const [liveInvoices, setLiveInvoices] = useState([]);
  const [liveTransactions, setLiveTransactions] = useState([]);
  const [liveAdmissions, setLiveAdmissions] = useState([]);
  const [liveNotices, setLiveNotices] = useState([]);
  const [liveLeaveRequests, setLiveLeaveRequests] = useState([]);
  const [liveExpenses, setLiveExpenses] = useState([]);
  const [liveAuditLogs, setLiveAuditLogs] = useState([]);
  const [firestoreLoading, setFirestoreLoading] = useState(false);

  // Persist sandbox state only when in sandboxMode
  useEffect(() => {
    if (sandboxMode) {
      LocalStorageAdapter.saveState(state);
    }
  }, [state, sandboxMode]);

  const activeTenantId = state.activeTenantId || "dmu";
  const isBootstrappedAdmin = Boolean(
    currentUser?.email === "farukkhanone@gmail.com" && currentUser?.emailVerified
  );

  // Attach tenant-scoped Cloud Firestore listeners when in Firebase Live Mode
  useEffect(() => {
    if (sandboxMode || !isFirebaseProvisioned || !currentUser?.uid) {
      setFirestoreLoading(false);
      return undefined;
    }

    let cancelled = false;
    const unsubscribers = [];

    const setupTenantListeners = async () => {
      setFirestoreLoading(true);
      const tenantPath = getTenantDocPath(activeTenantId);
      const tenantRef = doc(db, tenantPath);

      try {
        const snap = await getDoc(tenantRef);
        if (!snap.exists() && isBootstrappedAdmin) {
          await seedTenantToFirestore(activeTenantId, currentUser);
        } else if (isBootstrappedAdmin) {
          await ensureUserMembershipInTenant(activeTenantId, currentUser);
        }
      } catch (err) {
        if (!cancelled) {
          console.warn("Initial tenant bootstrap check:", err?.message || err);
        }
      }

      if (cancelled) return;

      const handleListenerFallback = (err, opType, path) => {
        if (cancelled) return;
        console.warn(`[Firestore ${opType} @ ${path}] Falling back to Local Workspace:`, err?.message || err);
        setFirestoreLoading(false);
        toggleSandboxMode(true);
      };

      // 1. Tenant Document
      unsubscribers.push(
        onSnapshot(
          tenantRef,
          (snap) => {
            if (snap.exists()) {
              setLiveTenant(snap.data());
            } else {
              setLiveTenant(DEFAULT_TENANTS[activeTenantId] || DEFAULT_TENANTS.dmu);
            }
            setFirestoreLoading(false);
          },
          (err) => handleListenerFallback(err, OperationType.GET, tenantPath)
        )
      );

      const subscribeCollection = (collectionKey, setter, buildQuery = null, transform = null) => {
        const path = getTenantCollectionPath(activeTenantId, collectionKey);
        const colRef = collection(db, path);
        const targetRef = buildQuery ? buildQuery(colRef) : colRef;
        const unsub = onSnapshot(
          targetRef,
          (snap) => {
            const docs = snap.docs.map((d) => d.data());
            setter(transform ? transform(docs) : docs);
          },
          (err) => handleListenerFallback(err, OperationType.LIST, path)
        );
        unsubscribers.push(unsub);
      };

      // 2. /tenants/{tenantId}/users
      subscribeCollection(
        "users",
        setLiveUsers,
        isBootstrappedAdmin
          ? null
          : (ref) => query(ref, where("uid", "==", currentUser.uid))
      );

      // 3. /tenants/{tenantId}/courses
      subscribeCollection("courses", setLiveCourses);

      // 4. /tenants/{tenantId}/enrollments
      subscribeCollection(
        "enrollments",
        setLiveEnrollments,
        isBootstrappedAdmin
          ? null
          : (ref) => query(ref, where("studentUid", "==", currentUser.uid))
      );

      // 5. /tenants/{tenantId}/attendance
      subscribeCollection(
        "attendance",
        setLiveAttendance,
        isBootstrappedAdmin
          ? null
          : (ref) =>
              query(ref, where("studentUids", "array-contains", currentUser.uid))
      );

      // 6. /tenants/{tenantId}/attendance_waivers
      subscribeCollection(
        "attendanceWaivers",
        setLiveWaivers,
        isBootstrappedAdmin
          ? null
          : (ref) => query(ref, where("studentUid", "==", currentUser.uid))
      );

      // 7. /tenants/{tenantId}/grades
      subscribeCollection(
        "grades",
        setLiveGrades,
        isBootstrappedAdmin
          ? null
          : (ref) => query(ref, where("studentUid", "==", currentUser.uid))
      );

      // 8. /tenants/{tenantId}/obe_mappings
      subscribeCollection("obeMappings", setLiveObeConfigs, null, (docs) => {
        const map = {};
        docs.forEach((d) => {
          map[d.courseId] = {
            assessmentCoMap: d.assessmentCoMap,
            coPoMatrix: d.coPoMatrix,
          };
        });
        return map;
      });

      // 9. /tenants/{tenantId}/invoices
      subscribeCollection(
        "invoices",
        setLiveInvoices,
        isBootstrappedAdmin
          ? null
          : (ref) => query(ref, where("studentUid", "==", currentUser.uid))
      );

      // 10. /tenants/{tenantId}/transactions
      subscribeCollection(
        "transactions",
        setLiveTransactions,
        isBootstrappedAdmin
          ? null
          : (ref) => query(ref, where("studentUid", "==", currentUser.uid))
      );

      // 11 & 12. Admin-only lists & tenant notices/leaves/expenses
      subscribeCollection(
        "leaveRequests",
        setLiveLeaveRequests,
        isBootstrappedAdmin
          ? null
          : (ref) => query(ref, where("applicantUid", "==", currentUser.uid))
      );

      if (isBootstrappedAdmin) {
        subscribeCollection("admissions", setLiveAdmissions);
        subscribeCollection("notices", setLiveNotices);
        subscribeCollection("expenses", setLiveExpenses);
        subscribeCollection("auditLogs", setLiveAuditLogs, null, (docs) =>
          [...docs].sort((a, b) =>
            String(b.timestamp || "").localeCompare(String(a.timestamp || ""))
          )
        );
      } else {
        setLiveAdmissions([]);
        setLiveNotices([]);
        setLiveExpenses([]);
        setLiveAuditLogs([]);
      }
    };

    setupTenantListeners();

    return () => {
      cancelled = true;
      unsubscribers.forEach((u) => u());
    };
  }, [sandboxMode, activeTenantId, currentUser, isBootstrappedAdmin, toggleSandboxMode]);

  // Derived Tenant-Scoped Collections (Sandbox vs Firebase Live)
  const activeTenant = useMemo(() => {
    if (sandboxMode) {
      return state.tenants[activeTenantId] || state.tenants.dmu;
    }
    return liveTenant || DEFAULT_TENANTS[activeTenantId] || DEFAULT_TENANTS.dmu;
  }, [sandboxMode, state.tenants, activeTenantId, liveTenant]);

  const tenantUsers = useMemo(() => {
    if (sandboxMode) {
      return state.users.filter((u) => u.tenantId === activeTenantId);
    }
    return liveUsers;
  }, [sandboxMode, state.users, activeTenantId, liveUsers]);

  const tenantCourses = useMemo(() => {
    if (sandboxMode) {
      return state.courses.filter((c) => c.tenantId === activeTenantId);
    }
    return liveCourses;
  }, [sandboxMode, state.courses, activeTenantId, liveCourses]);

  const tenantEnrollments = useMemo(() => {
    if (sandboxMode) {
      return state.enrollments.filter((e) => e.tenantId === activeTenantId);
    }
    return liveEnrollments;
  }, [sandboxMode, state.enrollments, activeTenantId, liveEnrollments]);

  const tenantPastGrades = useMemo(() => {
    if (sandboxMode) {
      return state.pastGrades.filter((g) => g.tenantId === activeTenantId);
    }
    return liveGrades;
  }, [sandboxMode, state.pastGrades, activeTenantId, liveGrades]);

  const tenantAttendanceSessions = useMemo(() => {
    if (sandboxMode) {
      return state.attendanceSessions.filter((s) => s.tenantId === activeTenantId);
    }
    return liveAttendance;
  }, [sandboxMode, state.attendanceSessions, activeTenantId, liveAttendance]);

  const tenantWaivers = useMemo(() => {
    if (sandboxMode) {
      return state.attendanceWaivers.filter((w) => w.tenantId === activeTenantId);
    }
    return liveWaivers;
  }, [sandboxMode, state.attendanceWaivers, activeTenantId, liveWaivers]);

  const tenantLedger = useMemo(() => {
    if (sandboxMode) {
      return state.ledgerEntries.filter((l) => l.tenantId === activeTenantId);
    }
    return mergeInvoicesAndTransactions(liveInvoices, liveTransactions);
  }, [sandboxMode, state.ledgerEntries, activeTenantId, liveInvoices, liveTransactions]);

  const tenantAdmissions = useMemo(() => {
    if (sandboxMode) {
      return state.admissions.filter((a) => a.tenantId === activeTenantId);
    }
    return liveAdmissions;
  }, [sandboxMode, state.admissions, activeTenantId, liveAdmissions]);

  const tenantNotices = useMemo(() => {
    if (sandboxMode) {
      return (state.notices || []).filter((n) => n.tenantId === activeTenantId);
    }
    return liveNotices;
  }, [sandboxMode, state.notices, activeTenantId, liveNotices]);

  const tenantLeaveRequests = useMemo(() => {
    if (sandboxMode) {
      return (state.leaveRequests || []).filter((l) => l.tenantId === activeTenantId);
    }
    return liveLeaveRequests;
  }, [sandboxMode, state.leaveRequests, activeTenantId, liveLeaveRequests]);

  const tenantExpenses = useMemo(() => {
    if (sandboxMode) {
      return (state.expenses || []).filter((ex) => ex.tenantId === activeTenantId);
    }
    return liveExpenses;
  }, [sandboxMode, state.expenses, activeTenantId, liveExpenses]);

  const tenantAuditLogs = useMemo(() => {
    if (sandboxMode) {
      return state.auditLogs.filter((l) => l.tenantId === activeTenantId);
    }
    return liveAuditLogs;
  }, [sandboxMode, state.auditLogs, activeTenantId, liveAuditLogs]);

  const obeConfigs = useMemo(() => {
    return sandboxMode ? state.obeConfigs : liveObeConfigs;
  }, [sandboxMode, state.obeConfigs, liveObeConfigs]);

  const allTenants = useMemo(() => {
    return Object.values(state.tenants || DEFAULT_TENANTS);
  }, [state.tenants]);

  const activeUser = useMemo(() => {
    const key = `${activeTenantId}:${state.activeRole}`;
    const preferredId = state.activeUserIdByTenantRole?.[key];
    if (!sandboxMode && currentUser) {
      return (
        tenantUsers.find((u) => u.id === preferredId && u.role === state.activeRole) ||
        tenantUsers.find((u) => u.uid === currentUser.uid) ||
        tenantUsers.find((u) => u.role === state.activeRole) ||
        tenantUsers[0] || {
          id: currentUser.uid,
          uid: currentUser.uid,
          tenantId: activeTenantId,
          role: state.activeRole,
          name: currentUser.displayName || currentUser.email || "Authenticated User",
          email: currentUser.email || "",
          idNumber: currentUser.uid.slice(0, 8).toUpperCase(),
          department: activeTenant.departments?.[0] || "General",
          status: "Active",
        }
      );
    }
    return (
      tenantUsers.find((u) => u.id === preferredId && u.role === state.activeRole) ||
      tenantUsers.find((u) => u.role === state.activeRole) ||
      tenantUsers[0] ||
      null
    );
  }, [
    sandboxMode,
    currentUser,
    tenantUsers,
    activeTenantId,
    state.activeRole,
    state.activeUserIdByTenantRole,
    activeTenant.departments,
  ]);

  // Helper to append audit logs in Sandbox or Firestore
  const appendAudit = (prev, action, detail, tenantId = prev.activeTenantId) => {
    const actorUser = prev.users.find(
      (u) => u.id === prev.activeUserIdByTenantRole?.[`${tenantId}:${prev.activeRole}`]
    );
    const actor = actorUser
      ? `${actorUser.name} (${prev.activeRole.toUpperCase()})`
      : `System (${prev.activeRole.toUpperCase()})`;
    const suffix = globalThis.crypto?.randomUUID
      ? globalThis.crypto.randomUUID().slice(0, 6)
      : String(Date.now()).slice(-6);
    return [
      {
        id: `aud-${Date.now()}-${suffix}`,
        tenantId,
        timestamp: nowStamp(),
        actor,
        action,
        detail,
      },
      ...prev.auditLogs,
    ];
  };

  const writeLiveAuditLog = useCallback(
    async (action, detail) => {
      if (sandboxMode || !currentUser?.uid) return;
      const suffix = globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID().slice(0, 6)
        : String(Date.now()).slice(-6);
      const logId = `aud-${Date.now()}-${suffix}`;
      const actorLabel = activeUser
        ? `${activeUser.name} (${state.activeRole.toUpperCase()})`
        : `${currentUser.email || "User"} (${state.activeRole.toUpperCase()})`;
      await writeTenantDoc(activeTenantId, "auditLogs", logId, {
        id: logId,
        tenantId: activeTenantId,
        timestamp: nowStamp(),
        actor: clampString(actorLabel, 160),
        actorUid: currentUser.uid,
        action: clampString(action, 80),
        detail: clampString(detail, 400),
        createdAt: serverTimestamp(),
      });
    },
    [sandboxMode, currentUser, activeUser, state.activeRole, activeTenantId]
  );

  // Context Switchers
  const switchTenant = (tenantId) => {
    setState((prev) => {
      const targetTenant = prev.tenants?.[tenantId];
      const iqacAllowed = Boolean(targetTenant?.obeEnabled || tenantId === "dmu");
      return {
        ...prev,
        activeTenantId: tenantId,
        activeRole:
          !iqacAllowed && prev.activeRole === "iqac"
            ? "admin"
            : prev.activeRole,
      };
    });
  };

  const switchRole = (role) => {
    setState((prev) => ({
      ...prev,
      activeRole: role,
    }));
  };

  const switchActiveUser = (userId) => {
    setState((prev) => ({
      ...prev,
      activeUserIdByTenantRole: {
        ...prev.activeUserIdByTenantRole,
        [`${prev.activeTenantId}:${prev.activeRole}`]: userId,
      },
    }));
  };

  const resetDemoData = async () => {
    if (sandboxMode) {
      const fresh = LocalStorageAdapter.resetState(createSeedData);
      setState(fresh);
      return;
    }
    if (currentUser && isBootstrappedAdmin) {
      setFirestoreLoading(true);
      await seedTenantToFirestore(activeTenantId, currentUser);
      setFirestoreLoading(false);
    }
  };

  // User CRUD
  const createUser = async (payload) => {
    const id = `${activeTenantId}-usr-${Date.now()}`;
    if (sandboxMode) {
      setState((prev) => {
        const newUser = {
          ...payload,
          id,
          tenantId: prev.activeTenantId,
          status: payload.status || "Active",
          scholarshipPercent: Number(payload.scholarshipPercent || 0),
        };
        return {
          ...prev,
          users: [newUser, ...prev.users],
          auditLogs: appendAudit(
            prev,
            "USER_CREATED",
            `Created ${newUser.role} account for ${newUser.name} (${newUser.idNumber})`
          ),
        };
      });
      return;
    }

    const sanitized = sanitizeUserProfilePayload(
      { ...payload, id, uid: id },
      activeTenantId
    );
    await writeTenantDoc(activeTenantId, "users", id, {
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const contactPath = getUserPrivateContactPath(activeTenantId, id);
    try {
      const { setDoc } = await import("firebase/firestore");
      await setDoc(doc(db, contactPath), {
        uid: id,
        tenantId: activeTenantId,
        email: clampString(payload.email || `${id}@${activeTenantId}.edu.bd`, 160),
        phone: clampString(payload.phone || "", 32),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, contactPath);
    }
    await writeLiveAuditLog(
      "USER_CREATED",
      `Created ${sanitized.role} account for ${sanitized.name} (${sanitized.idNumber})`
    );
  };

  const updateUser = async (userId, updates) => {
    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, ...updates } : u)),
        auditLogs: appendAudit(
          prev,
          "USER_UPDATED",
          `Updated user record ${updates.name || userId} (Role: ${updates.role || "unchanged"})`
        ),
      }));
      return;
    }

    const target = tenantUsers.find((u) => u.id === userId);
    if (!target) return;
    const sanitized = sanitizeUserProfilePayload(
      { ...target, ...updates, id: userId, uid: target.uid || userId },
      activeTenantId
    );
    await updateTenantDoc(activeTenantId, "users", userId, {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
    await writeLiveAuditLog(
      "USER_UPDATED",
      `Updated user record ${updates.name || userId} (Role: ${updates.role || "unchanged"})`
    );
  };

  const toggleUserStatus = async (userId, nextStatus) => {
    if (sandboxMode) {
      setState((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        const cycle = { Active: "Probation", Probation: "Suspended", Suspended: "Active" };
        const status = nextStatus || cycle[target?.status] || "Active";
        return {
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? { ...u, status } : u)),
          auditLogs: appendAudit(
            prev,
            "USER_STATUS_CHANGED",
            `Changed status of ${target?.name || userId} to ${status}`
          ),
        };
      });
      return;
    }

    const target = tenantUsers.find((u) => u.id === userId);
    const cycle = { Active: "Probation", Probation: "Suspended", Suspended: "Active" };
    const status = nextStatus || cycle[target?.status] || "Active";
    await updateTenantDoc(activeTenantId, "users", userId, {
      status,
      updatedAt: serverTimestamp(),
    });
    await writeLiveAuditLog(
      "USER_STATUS_CHANGED",
      `Changed status of ${target?.name || userId} to ${status}`
    );
  };

  // Course CRUD & Faculty Assignment
  const saveCourse = async (courseData, editingId = null) => {
    if (sandboxMode) {
      setState((prev) => {
        if (editingId) {
          return {
            ...prev,
            courses: prev.courses.map((c) =>
              c.id === editingId ? { ...c, ...courseData } : c
            ),
            auditLogs: appendAudit(
              prev,
              "COURSE_UPDATED",
              `Updated course ${courseData.courseCode}: ${courseData.courseName}`
            ),
          };
        }
        const id = `${prev.activeTenantId}-${courseData.courseCode.toLowerCase()}-${Date.now()}`;
        const newCourse = {
          ...courseData,
          id,
          tenantId: prev.activeTenantId,
          semester: prev.tenants[prev.activeTenantId].activeTerm,
        };
        return {
          ...prev,
          courses: [...prev.courses, newCourse],
          obeConfigs: {
            ...prev.obeConfigs,
            [id]: {
              assessmentCoMap: {
                quiz: "CO1",
                assignment: "CO2",
                midterm: "CO3",
                final: "CO4",
              },
              coPoMatrix: {
                CO1: { PO1: 3, PO2: 2 },
                CO2: { PO2: 3, PO3: 2 },
                CO3: { PO3: 3, PO5: 2 },
                CO4: { PO6: 2, PO8: 2, PO12: 2 },
              },
            },
          },
          auditLogs: appendAudit(
            prev,
            "COURSE_CREATED",
            `Added course ${newCourse.courseCode}: ${newCourse.courseName} (${newCourse.credits} cr)`
          ),
        };
      });
      return;
    }

    const faculty = tenantUsers.find((u) => u.id === courseData.facultyId);
    if (editingId) {
      const existingCourse = tenantCourses.find((c) => c.id === editingId) || {};
      const sanitized = sanitizeCoursePayload(
        {
          ...existingCourse,
          ...courseData,
          id: editingId,
          facultyUid: faculty?.uid || courseData.facultyId || "",
          facultyName: faculty?.name || existingCourse.facultyName || "",
        },
        activeTenantId
      );
      await updateTenantDoc(activeTenantId, "courses", editingId, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
      await writeLiveAuditLog(
        "COURSE_UPDATED",
        `Updated course ${sanitized.courseCode}: ${sanitized.courseName}`
      );
      return;
    }

    const id = `${activeTenantId}-${courseData.courseCode.toLowerCase().replace(/[^a-z0-9_-]/g, "-")}-${Date.now()}`;
    const sanitized = sanitizeCoursePayload(
      {
        ...courseData,
        id,
        semester: activeTenant.activeTerm,
        facultyUid: faculty?.uid || courseData.facultyId || "",
        facultyName: faculty?.name || "",
      },
      activeTenantId
    );
    await writeTenantDoc(activeTenantId, "courses", id, {
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeTenantDoc(activeTenantId, "obeMappings", id, {
      courseId: id,
      tenantId: activeTenantId,
      assessmentCoMap: {
        quiz: "CO1",
        assignment: "CO2",
        midterm: "CO3",
        final: "CO4",
      },
      coPoMatrix: {
        CO1: { PO1: 3, PO2: 2 },
        CO2: { PO2: 3, PO3: 2 },
        CO3: { PO3: 3, PO5: 2 },
        CO4: { PO6: 2, PO8: 2, PO12: 2 },
      },
      updatedAt: serverTimestamp(),
    });
    await writeLiveAuditLog(
      "COURSE_CREATED",
      `Added course ${sanitized.courseCode}: ${sanitized.courseName} (${sanitized.credits} cr)`
    );
  };

  const deleteCourse = async (courseId) => {
    if (sandboxMode) {
      setState((prev) => {
        const target = prev.courses.find((c) => c.id === courseId);
        return {
          ...prev,
          courses: prev.courses.filter((c) => c.id !== courseId),
          enrollments: prev.enrollments.filter((e) => e.courseId !== courseId),
          auditLogs: appendAudit(
            prev,
            "COURSE_DELETED",
            `Removed course ${target?.courseCode || courseId}`
          ),
        };
      });
      return;
    }

    const target = tenantCourses.find((c) => c.id === courseId);
    await deleteTenantDoc(activeTenantId, "courses", courseId);
    await writeLiveAuditLog(
      "COURSE_DELETED",
      `Removed course ${target?.courseCode || courseId}`
    );
  };

  const assignCourseToFaculty = async (courseId, facultyId, section) => {
    if (sandboxMode) {
      setState((prev) => {
        const course = prev.courses.find((c) => c.id === courseId);
        const faculty = prev.users.find((u) => u.id === facultyId);
        return {
          ...prev,
          courses: prev.courses.map((c) =>
            c.id === courseId
              ? { ...c, facultyId, section: section || c.section }
              : c
          ),
          auditLogs: appendAudit(
            prev,
            "FACULTY_ASSIGNED",
            `Assigned ${course?.courseCode} (Sec ${section || course?.section}) to ${faculty?.name}`
          ),
        };
      });
      return;
    }

    const course = tenantCourses.find((c) => c.id === courseId);
    const faculty = tenantUsers.find((u) => u.id === facultyId);
    await updateTenantDoc(activeTenantId, "courses", courseId, {
      facultyId,
      facultyUid: faculty?.uid || facultyId,
      facultyName: faculty?.name || "",
      section: section || course?.section || "A",
      updatedAt: serverTimestamp(),
    });
    await writeLiveAuditLog(
      "FACULTY_ASSIGNED",
      `Assigned ${course?.courseCode} (Sec ${section || course?.section}) to ${faculty?.name}`
    );
  };

  // Student Course Add / Drop (with prerequisite, capacity & credit-limit enforcement)
  const registerStudentCourse = async (studentId, courseId, options = {}) => {
    const targetCourses = sandboxMode
      ? state.courses.filter((c) => c.tenantId === activeTenantId)
      : tenantCourses;
    const targetEnrollments = sandboxMode
      ? state.enrollments.filter((e) => e.tenantId === activeTenantId)
      : tenantEnrollments;
    const targetPastGrades = sandboxMode
      ? state.pastGrades.filter((g) => g.tenantId === activeTenantId)
      : tenantPastGrades;

    const course = targetCourses.find((c) => c.id === courseId);
    const completedCodes = targetPastGrades
      .filter((g) => g.studentId === studentId && Number(g.totalMarks || 0) >= 40 && g.status !== "W" && g.status !== "I")
      .map((g) => g.courseCode);

    const check = validateCourseRegistration({
      studentId,
      course,
      allEnrollments: targetEnrollments.map((e) => {
        const cObj = targetCourses.find((x) => x.id === e.courseId);
        return { ...e, credits: cObj?.credits || 3 };
      }),
      completedCodes,
      maxCreditsPerTerm: activeTenant?.maxCreditsPerTerm || 18,
    });

    if (!check.valid && !options.bypassValidation) {
      return { ok: false, errors: check.errors };
    }

    if (sandboxMode) {
      setState((prev) => {
        const exists = prev.enrollments.some(
          (e) => e.studentId === studentId && e.courseId === courseId
        );
        if (exists) return prev;
        const tenant = prev.tenants[prev.activeTenantId];
        const cObj = prev.courses.find((c) => c.id === courseId);
        const student = prev.users.find((u) => u.id === studentId);
        const newEnrollment = {
          id: `enr-${Date.now()}`,
          tenantId: prev.activeTenantId,
          studentId,
          courseId,
          semester: tenant.activeTerm,
          isOptional: Boolean(cObj?.isOptional),
          marks: { quiz: 0, assignment: 0, midterm: 0, final: 0 },
        };
        const creditFee =
          Number(cObj?.credits || 1) * Number(tenant.feeStructure.perCreditTuition);
        const newDebit = {
          id: `led-${Date.now()}`,
          tenantId: prev.activeTenantId,
          studentId,
          date: todayIso(),
          type: "DEBIT",
          category: "Course Add Tuition",
          description: `Course Registration: ${cObj?.courseCode} (${cObj?.credits} cr)`,
          amount: creditFee,
          channel: "Invoice",
          referenceId: `INV-ADD-${String(Date.now()).slice(-5)}`,
          reconciled: true,
        };
        return {
          ...prev,
          enrollments: [...prev.enrollments, newEnrollment],
          ledgerEntries: [...prev.ledgerEntries, newDebit],
          auditLogs: appendAudit(
            prev,
            "COURSE_REGISTERED",
            `${student?.name} added ${cObj?.courseCode} (+৳${creditFee.toLocaleString()} tuition)`
          ),
        };
      });
      return { ok: true };
    }

    const exists = tenantEnrollments.some(
      (e) => e.studentId === studentId && e.courseId === courseId
    );
    if (exists) return { ok: false, errors: ["Already enrolled in this course."] };

    const student = tenantUsers.find((u) => u.id === studentId);
    const studentUid = student?.uid || currentUser?.uid || studentId;
    const enrId = `enr-${Date.now()}`;
    const invId = `led-${Date.now()}`;
    const creditFee =
      Number(course?.credits || 1) *
      Number(activeTenant.feeStructure.perCreditTuition);
    const isStaffActor = isBootstrappedAdmin || ["admin", "accounts"].includes(state.activeRole);

    await writeTenantDoc(activeTenantId, "enrollments", enrId, {
      id: enrId,
      tenantId: activeTenantId,
      studentId,
      studentUid,
      courseId,
      facultyUid: course?.facultyUid || course?.facultyId || "",
      semester: activeTenant.activeTerm,
      marks: { quiz: 0, assignment: 0, midterm: 0, final: 0 },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await writeTenantDoc(activeTenantId, "invoices", invId, {
      id: invId,
      tenantId: activeTenantId,
      studentId,
      studentUid,
      date: todayIso(),
      type: "DEBIT",
      category: "Course Add Tuition",
      description: `Course Registration: ${course?.courseCode} (${course?.credits} cr)`,
      amount: creditFee,
      channel: "Invoice",
      referenceId: `INV-ADD-${String(Date.now()).slice(-5)}`,
      reconciled: isStaffActor,
      createdAt: serverTimestamp(),
    });

    await writeLiveAuditLog(
      "COURSE_REGISTERED",
      `${student?.name || studentId} added ${course?.courseCode} (+৳${creditFee.toLocaleString()} tuition)`
    );
    return { ok: true };
  };

  const dropStudentCourse = async (studentId, courseId) => {
    if (sandboxMode) {
      setState((prev) => {
        const course = prev.courses.find((c) => c.id === courseId);
        const student = prev.users.find((u) => u.id === studentId);
        const tenant = prev.tenants[prev.activeTenantId];
        const creditRefund =
          Number(course?.credits || 1) * Number(tenant.feeStructure.perCreditTuition);
        const refundCredit = {
          id: `led-drop-${Date.now()}`,
          tenantId: prev.activeTenantId,
          studentId,
          date: todayIso(),
          type: "CREDIT",
          category: "Waiver",
          description: `Course Drop Adjustment: ${course?.courseCode}`,
          amount: creditRefund,
          channel: "Add/Drop Adjustment",
          referenceId: `ADJ-DRP-${String(Date.now()).slice(-5)}`,
          reconciled: true,
        };
        return {
          ...prev,
          enrollments: prev.enrollments.filter(
            (e) => !(e.studentId === studentId && e.courseId === courseId)
          ),
          ledgerEntries: [...prev.ledgerEntries, refundCredit],
          auditLogs: appendAudit(
            prev,
            "COURSE_DROPPED",
            `${student?.name} dropped ${course?.courseCode} (-৳${creditRefund.toLocaleString()} tuition)`
          ),
        };
      });
      return;
    }

    const enr = tenantEnrollments.find(
      (e) => e.studentId === studentId && e.courseId === courseId
    );
    if (!enr) return;
    const course = tenantCourses.find((c) => c.id === courseId);
    const student = tenantUsers.find((u) => u.id === studentId);
    const studentUid = student?.uid || currentUser?.uid || studentId;
    const creditRefund =
      Number(course?.credits || 1) *
      Number(activeTenant.feeStructure.perCreditTuition);
    const isStaffActor = isBootstrappedAdmin || ["admin", "accounts"].includes(state.activeRole);

    await deleteTenantDoc(activeTenantId, "enrollments", enr.id);

    // Only Admin/Accounts can issue CREDIT Waiver adjustments in Firestore Live Mode
    if (isStaffActor) {
      const invId = `led-drop-${Date.now()}`;
      await writeTenantDoc(activeTenantId, "invoices", invId, {
        id: invId,
        tenantId: activeTenantId,
        studentId,
        studentUid,
        date: todayIso(),
        type: "CREDIT",
        category: "Waiver",
        description: `Course Drop Adjustment: ${course?.courseCode}`,
        amount: creditRefund,
        channel: "Add/Drop Adjustment",
        referenceId: `ADJ-DRP-${String(Date.now()).slice(-5)}`,
        reconciled: true,
        createdAt: serverTimestamp(),
      });
    }
    await writeLiveAuditLog(
      "COURSE_DROPPED",
      isStaffActor
        ? `${student?.name || studentId} dropped ${course?.courseCode} (-৳${creditRefund.toLocaleString()} tuition)`
        : `${student?.name || studentId} dropped ${course?.courseCode} (pending Accounts fee adjustment)`
    );
  };

  // Attendance & Waivers
  const markAttendance = async (courseId, date, records) => {
    if (sandboxMode) {
      setState((prev) => {
        const existing = prev.attendanceSessions.find(
          (s) =>
            s.courseId === courseId &&
            s.date === date &&
            s.tenantId === prev.activeTenantId
        );
        const course = prev.courses.find((c) => c.id === courseId);
        const updatedSessions = existing
          ? prev.attendanceSessions.map((s) =>
              s.id === existing.id ? { ...s, records: { ...s.records, ...records } } : s
            )
          : [
              ...prev.attendanceSessions,
              {
                id: `att-${courseId}-${date}-${Date.now()}`,
                tenantId: prev.activeTenantId,
                courseId,
                date,
                records,
              },
            ];

        return {
          ...prev,
          attendanceSessions: updatedSessions,
          auditLogs: appendAudit(
            prev,
            "ATTENDANCE_SAVED",
            `Saved attendance sheet for ${course?.courseCode || courseId} on ${date}`
          ),
        };
      });
      return;
    }

    const existing = tenantAttendanceSessions.find(
      (s) => s.courseId === courseId && s.date === date
    );
    const course = tenantCourses.find((c) => c.id === courseId);
    const mergedRecords = { ...(existing?.records || {}), ...records };
    const studentUids = Object.keys(mergedRecords).slice(0, 200);

    if (existing) {
      await updateTenantDoc(activeTenantId, "attendance", existing.id, {
        records: mergedRecords,
        studentUids,
        updatedByUid: currentUser?.uid || "",
        updatedAt: serverTimestamp(),
      });
    } else {
      const sessionId = `att-${courseId}-${date}-${Date.now()}`;
      await writeTenantDoc(activeTenantId, "attendance", sessionId, {
        id: sessionId,
        tenantId: activeTenantId,
        courseId,
        date,
        records: mergedRecords,
        studentUids,
        updatedByUid: currentUser?.uid || "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await writeLiveAuditLog(
      "ATTENDANCE_SAVED",
      `Saved attendance sheet for ${course?.courseCode || courseId} on ${date}`
    );
  };

  const grantAttendanceWaiver = async (studentId, courseId, reason) => {
    if (sandboxMode) {
      setState((prev) => {
        const student = prev.users.find((u) => u.id === studentId);
        const course = prev.courses.find((c) => c.id === courseId);
        const exists = prev.attendanceWaivers.some(
          (w) => w.studentId === studentId && w.courseId === courseId
        );
        if (exists) return prev;
        return {
          ...prev,
          attendanceWaivers: [
            ...prev.attendanceWaivers,
            {
              id: `wav-att-${Date.now()}`,
              tenantId: prev.activeTenantId,
              studentId,
              courseId,
              reason: reason || "Approved Medical / Official Institutional Waiver",
              grantedAt: todayIso(),
            },
          ],
          auditLogs: appendAudit(
            prev,
            "ATTENDANCE_WAIVER_GRANTED",
            `Granted exam attendance waiver for ${student?.name} in ${course?.courseCode}: ${reason}`
          ),
        };
      });
      return;
    }

    const exists = tenantWaivers.some(
      (w) => w.studentId === studentId && w.courseId === courseId
    );
    if (exists) return;
    const student = tenantUsers.find((u) => u.id === studentId);
    const course = tenantCourses.find((c) => c.id === courseId);
    const waiverId = `wav-att-${Date.now()}`;
    await writeTenantDoc(activeTenantId, "attendanceWaivers", waiverId, {
      id: waiverId,
      tenantId: activeTenantId,
      studentId,
      studentUid: student?.uid || studentId,
      courseId,
      reason: clampString(
        reason || "Approved Medical / Official Institutional Waiver",
        240
      ),
      grantedAt: todayIso(),
      grantedByUid: currentUser?.uid || "",
      createdAt: serverTimestamp(),
    });
    await writeLiveAuditLog(
      "ATTENDANCE_WAIVER_GRANTED",
      `Granted exam attendance waiver for ${student?.name} in ${course?.courseCode}: ${reason}`
    );
  };

  // Marks & OBE
  const updateStudentMarks = async (enrollmentId, marks, extraFields = {}) => {
    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        enrollments: prev.enrollments.map((e) =>
          e.id === enrollmentId
            ? {
                ...e,
                ...extraFields,
                marks: sanitizeMarks({ ...(e.marks || {}), ...marks }),
              }
            : e
        ),
      }));
      return;
    }

    const enr = tenantEnrollments.find((e) => e.id === enrollmentId);
    if (!enr) return;
    const sanitized = sanitizeMarks({ ...(enr.marks || {}), ...marks });
    await updateTenantDoc(activeTenantId, "enrollments", enrollmentId, {
      ...extraFields,
      marks: sanitized,
      updatedAt: serverTimestamp(),
    });
  };

  const saveCourseMarksAudit = async (courseCode) => {
    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        auditLogs: appendAudit(
          prev,
          "MARKS_PUBLISHED",
          `Updated assessment marks for ${courseCode}`
        ),
      }));
      return;
    }
    await writeLiveAuditLog(
      "MARKS_PUBLISHED",
      `Updated assessment marks for ${courseCode}`
    );
  };

  const updateCoPoMatrix = async (courseId, co, po, weight) => {
    if (sandboxMode) {
      setState((prev) => {
        const existing = prev.obeConfigs[courseId] || {
          assessmentCoMap: {
            quiz: "CO1",
            assignment: "CO2",
            midterm: "CO3",
            final: "CO4",
          },
          coPoMatrix: {},
        };
        return {
          ...prev,
          obeConfigs: {
            ...prev.obeConfigs,
            [courseId]: {
              ...existing,
              coPoMatrix: {
                ...existing.coPoMatrix,
                [co]: {
                  ...(existing.coPoMatrix?.[co] || {}),
                  [po]: Number(weight),
                },
              },
            },
          },
        };
      });
      return;
    }

    const existing = obeConfigs[courseId] || {
      assessmentCoMap: {
        quiz: "CO1",
        assignment: "CO2",
        midterm: "CO3",
        final: "CO4",
      },
      coPoMatrix: {},
    };
    const nextMatrix = {
      ...existing.coPoMatrix,
      [co]: {
        ...(existing.coPoMatrix?.[co] || {}),
        [po]: Number(weight),
      },
    };
    await writeTenantDoc(
      activeTenantId,
      "obeMappings",
      courseId,
      {
        courseId,
        tenantId: activeTenantId,
        assessmentCoMap: existing.assessmentCoMap,
        coPoMatrix: nextMatrix,
        updatedAt: serverTimestamp(),
      },
      OperationType.UPDATE
    );
  };

  const updateAssessmentCoMap = async (courseId, component, co) => {
    if (sandboxMode) {
      setState((prev) => {
        const existing = prev.obeConfigs[courseId] || {
          assessmentCoMap: {
            quiz: "CO1",
            assignment: "CO2",
            midterm: "CO3",
            final: "CO4",
          },
          coPoMatrix: {},
        };
        return {
          ...prev,
          obeConfigs: {
            ...prev.obeConfigs,
            [courseId]: {
              ...existing,
              assessmentCoMap: {
                ...existing.assessmentCoMap,
                [component]: co,
              },
            },
          },
        };
      });
      return;
    }

    const existing = obeConfigs[courseId] || {
      assessmentCoMap: {
        quiz: "CO1",
        assignment: "CO2",
        midterm: "CO3",
        final: "CO4",
      },
      coPoMatrix: {},
    };
    await writeTenantDoc(
      activeTenantId,
      "obeMappings",
      courseId,
      {
        courseId,
        tenantId: activeTenantId,
        assessmentCoMap: {
          ...existing.assessmentCoMap,
          [component]: co,
        },
        coPoMatrix: existing.coPoMatrix,
        updatedAt: serverTimestamp(),
      },
      OperationType.UPDATE
    );
  };

  const updateObeThreshold = async (threshold) => {
    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        tenants: {
          ...prev.tenants,
          [prev.activeTenantId]: {
            ...prev.tenants[prev.activeTenantId],
            obeThreshold: Number(threshold),
          },
        },
      }));
      return;
    }

    const tenantPath = getTenantDocPath(activeTenantId);
    try {
      const { updateDoc } = await import("firebase/firestore");
      await updateDoc(doc(db, tenantPath), {
        obeThreshold: Number(threshold),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, tenantPath);
    }
  };

  // Finance & Accounting
  const updateFeeStructure = async (feeUpdates) => {
    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        tenants: {
          ...prev.tenants,
          [prev.activeTenantId]: {
            ...prev.tenants[prev.activeTenantId],
            feeStructure: {
              ...prev.tenants[prev.activeTenantId].feeStructure,
              ...feeUpdates,
            },
          },
        },
        auditLogs: appendAudit(
          prev,
          "FEE_STRUCTURE_UPDATED",
          `Updated institutional fee schedule for ${prev.tenants[prev.activeTenantId].shortCode}`
        ),
      }));
      return;
    }

    const tenantPath = getTenantDocPath(activeTenantId);
    try {
      const { updateDoc } = await import("firebase/firestore");
      await updateDoc(doc(db, tenantPath), {
        feeStructure: {
          ...activeTenant.feeStructure,
          ...feeUpdates,
        },
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, tenantPath);
    }
    await writeLiveAuditLog(
      "FEE_STRUCTURE_UPDATED",
      `Updated institutional fee schedule for ${activeTenant.shortCode}`
    );
  };

  const postInvoiceToStudent = async (
    studentId,
    { category, description, amount }
  ) => {
    if (sandboxMode) {
      setState((prev) => {
        const student = prev.users.find((u) => u.id === studentId);
        const entry = {
          id: `led-${Date.now()}`,
          tenantId: prev.activeTenantId,
          studentId,
          date: todayIso(),
          type: "DEBIT",
          category: category || "Tuition & Semester Fee",
          description,
          amount: Number(amount),
          channel: "Invoice",
          referenceId: `INV-${prev.tenants[prev.activeTenantId].shortCode}-${String(Date.now()).slice(-5)}`,
          reconciled: true,
        };
        return {
          ...prev,
          ledgerEntries: [...prev.ledgerEntries, entry],
          auditLogs: appendAudit(
            prev,
            "INVOICE_POSTED",
            `Posted DEBIT ৳${Number(amount).toLocaleString()} to ${student?.name} (${description})`
          ),
        };
      });
      return;
    }

    const student = tenantUsers.find((u) => u.id === studentId);
    const invId = `led-${Date.now()}`;
    await writeTenantDoc(activeTenantId, "invoices", invId, {
      id: invId,
      tenantId: activeTenantId,
      studentId,
      studentUid: student?.uid || studentId,
      date: todayIso(),
      type: "DEBIT",
      category: clampString(category || "Tuition & Semester Fee", 80),
      description: clampString(description, 240),
      amount: Number(amount),
      channel: "Invoice",
      referenceId: `INV-${activeTenant.shortCode}-${String(Date.now()).slice(-5)}`,
      reconciled: true,
      createdAt: serverTimestamp(),
    });
    await writeLiveAuditLog(
      "INVOICE_POSTED",
      `Posted DEBIT ৳${Number(amount).toLocaleString()} to ${student?.name || studentId} (${description})`
    );
  };

  const applyScholarshipWaiver = async (studentId, { amount, description }) => {
    if (sandboxMode) {
      setState((prev) => {
        const student = prev.users.find((u) => u.id === studentId);
        const entry = {
          id: `led-wav-${Date.now()}`,
          tenantId: prev.activeTenantId,
          studentId,
          date: todayIso(),
          type: "CREDIT",
          category: "Scholarship",
          description: description || "Merit / Need-Based Scholarship Waiver",
          amount: Number(amount),
          channel: "Institutional Waiver",
          referenceId: `WAV-${prev.tenants[prev.activeTenantId].shortCode}-${String(Date.now()).slice(-5)}`,
          reconciled: true,
        };
        return {
          ...prev,
          ledgerEntries: [...prev.ledgerEntries, entry],
          auditLogs: appendAudit(
            prev,
            "SCHOLARSHIP_APPLIED",
            `Credited ৳${Number(amount).toLocaleString()} waiver to ${student?.name}`
          ),
        };
      });
      return;
    }

    const student = tenantUsers.find((u) => u.id === studentId);
    const wavId = `led-wav-${Date.now()}`;
    await writeTenantDoc(activeTenantId, "invoices", wavId, {
      id: wavId,
      tenantId: activeTenantId,
      studentId,
      studentUid: student?.uid || studentId,
      date: todayIso(),
      type: "CREDIT",
      category: "Scholarship",
      description: clampString(
        description || "Merit / Need-Based Scholarship Waiver",
        240
      ),
      amount: Number(amount),
      channel: "Institutional Waiver",
      referenceId: `WAV-${activeTenant.shortCode}-${String(Date.now()).slice(-5)}`,
      reconciled: true,
      createdAt: serverTimestamp(),
    });
    await writeLiveAuditLog(
      "SCHOLARSHIP_APPLIED",
      `Credited ৳${Number(amount).toLocaleString()} waiver to ${student?.name || studentId}`
    );
  };

  const processStudentPayment = async ({
    studentId,
    amount,
    channel,
    walletNumber,
    description,
  }) => {
    const txnId = generateTransactionId(channel);
    const paymentId = `led-pay-${Date.now()}`;
    // Live payments are claims only; no client role or UI can mark a payment as settled.
    const autoReconciled = sandboxMode && channel !== "Bank Challan";

    const paymentEntry = {
      id: paymentId,
      tenantId: activeTenantId,
      studentId,
      date: todayIso(),
      type: "CREDIT",
      category: "Payment",
      description: description || `Fee Payment via ${channel}`,
      amount: Number(amount),
      channel,
      walletNumber: walletNumber || undefined,
      referenceId: txnId,
      reconciled: autoReconciled,
    };

    if (sandboxMode) {
      setState((prev) => {
        const student = prev.users.find((u) => u.id === studentId);
        return {
          ...prev,
          ledgerEntries: [...prev.ledgerEntries, paymentEntry],
          auditLogs: appendAudit(
            prev,
            "PAYMENT_RECORDED",
            `Received ৳${Number(amount).toLocaleString()} via ${channel} (${txnId}) for ${student?.name}`
          ),
        };
      });
      return paymentEntry;
    }

    const student = tenantUsers.find((u) => u.id === studentId);
    const studentUid = student?.uid || currentUser?.uid || studentId;
    const payload = {
      id: paymentId,
      tenantId: activeTenantId,
      studentId,
      studentUid,
      date: paymentEntry.date,
      type: "CREDIT",
      category: "Payment",
      description: clampString(paymentEntry.description, 240),
      amount: Number(amount),
      channel,
      referenceId: txnId,
      reconciled: autoReconciled,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (walletNumber) {
      payload.walletNumber = clampString(walletNumber, 32);
    }
    await writeTenantDoc(activeTenantId, "transactions", paymentId, payload);
    writeLiveAuditLog(
      "PAYMENT_RECORDED",
      `Submitted ৳${Number(amount).toLocaleString()} via ${channel} (${txnId}) [${autoReconciled ? "Reconciled" : "Pending Verification"}]`
    );
    return paymentEntry;
  };

  const reconcilePayment = async (entryId) => {
    if (sandboxMode) {
      setState((prev) => {
        const entry = prev.ledgerEntries.find((e) => e.id === entryId);
        return {
          ...prev,
          ledgerEntries: prev.ledgerEntries.map((e) =>
            e.id === entryId ? { ...e, reconciled: true } : e
          ),
          auditLogs: appendAudit(
            prev,
            "PAYMENT_RECONCILED",
            `Verified & reconciled ${entry?.channel} ref ${entry?.referenceId}`
          ),
        };
      });
      return;
    }

    const entry = liveTransactions.find((e) => e.id === entryId);
    await updateTenantDoc(activeTenantId, "transactions", entryId, {
      reconciled: true,
      updatedAt: serverTimestamp(),
    });
    await writeLiveAuditLog(
      "PAYMENT_RECONCILED",
      `Verified & reconciled ${entry?.channel} ref ${entry?.referenceId}`
    );
  };

  // Admission Pipeline
  const submitApplicant = async (applicant) => {
    if (sandboxMode) {
      setState((prev) => {
        const newApp = {
          ...applicant,
          id: `adm-${Date.now()}`,
          tenantId: prev.activeTenantId,
          stage: "Applicant Submitted",
          appliedAt: todayIso(),
          documentsVerified: false,
          testScore: null,
        };
        return {
          ...prev,
          admissions: [newApp, ...prev.admissions],
          auditLogs: appendAudit(
            prev,
            "APPLICANT_SUBMITTED",
            `New admission application received from ${applicant.applicantName} (${applicant.department})`
          ),
        };
      });
      return;
    }

    const admId = `adm-${Date.now()}`;
    await writeTenantDoc(activeTenantId, "admissions", admId, {
      id: admId,
      tenantId: activeTenantId,
      applicantName: clampString(applicant.applicantName, 120),
      email: clampString(applicant.email, 160),
      phone: clampString(applicant.phone, 32),
      department: clampString(applicant.department, 80),
      sscGpa: Number(applicant.sscGpa || 5.0),
      hscGpa:
        applicant.hscGpa !== null && applicant.hscGpa !== undefined
          ? Number(applicant.hscGpa)
          : null,
      testScore: null,
      stage: "Applicant Submitted",
      appliedAt: todayIso(),
      documentsVerified: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeLiveAuditLog(
      "APPLICANT_SUBMITTED",
      `New admission application received from ${applicant.applicantName} (${applicant.department})`
    );
  };

  const advanceAdmissionStage = async (
    applicantId,
    nextStage,
    testScore = null
  ) => {
    if (sandboxMode) {
      setState((prev) => {
        const app = prev.admissions.find((a) => a.id === applicantId);
        return {
          ...prev,
          admissions: prev.admissions.map((a) =>
            a.id === applicantId
              ? {
                  ...a,
                  stage: nextStage,
                  documentsVerified:
                    nextStage === "Document Verified" ||
                    nextStage === "Admission Test Scored" ||
                    a.documentsVerified,
                  testScore:
                    testScore !== null ? Number(testScore) : a.testScore,
                }
              : a
          ),
          auditLogs: appendAudit(
            prev,
            "ADMISSION_STAGE_UPDATED",
            `${app?.applicantName} moved to "${nextStage}"`
          ),
        };
      });
      return;
    }

    const app = tenantAdmissions.find((a) => a.id === applicantId);
    const updates = {
      stage: nextStage,
      documentsVerified:
        nextStage === "Document Verified" ||
        nextStage === "Admission Test Scored" ||
        Boolean(app?.documentsVerified),
      updatedAt: serverTimestamp(),
    };
    if (testScore !== null) {
      updates.testScore = Number(testScore);
    }
    await updateTenantDoc(activeTenantId, "admissions", applicantId, updates);
    await writeLiveAuditLog(
      "ADMISSION_STAGE_UPDATED",
      `${app?.applicantName || applicantId} moved to "${nextStage}"`
    );
  };

  const approveAndEnrollApplicant = async (applicantId) => {
    if (sandboxMode) {
      let createdStudent = null;
      setState((prev) => {
        const app = prev.admissions.find((a) => a.id === applicantId);
        if (!app || app.stage === "Approved & Enrolled") return prev;

        const tenant = prev.tenants[prev.activeTenantId];
        const existingCount = prev.users.filter(
          (u) => u.tenantId === prev.activeTenantId && u.role === "student"
        ).length;
        const serial = String(101 + existingCount * 4).padStart(4, "0");
        const formattedId =
          prev.activeTenantId === "dmu"
            ? `DMU-261-${serial}`
            : prev.activeTenantId === "gmhs"
            ? `GMHS-26-${serial}`
            : `UMSC-26-${serial}`;

        const newStudentId = `${prev.activeTenantId}-stu-${Date.now()}`;
        createdStudent = {
          id: newStudentId,
          tenantId: prev.activeTenantId,
          role: "student",
          name: app.applicantName,
          email: app.email,
          idNumber: formattedId,
          department: app.department,
          batch: tenant.activeTerm,
          semesterLevel:
            prev.activeTenantId === "dmu"
              ? "1st Semester"
              : prev.activeTenantId === "gmhs"
              ? `${app.department} · Morning · Section A`
              : "HSC 1st Year (Class XI)",
          phone: app.phone,
          status: "Active",
          scholarshipPercent: 0,
        };

        const deptCore = prev.courses.filter(
          (c) =>
            c.tenantId === prev.activeTenantId &&
            c.department === app.department
        );
        const fallbackCore = prev.courses.filter(
          (c) => c.tenantId === prev.activeTenantId && c.isCore
        );
        const targetCourses = (deptCore.length ? deptCore : fallbackCore).slice(
          0,
          2
        );

        const newEnrollments = targetCourses.map((c, i) => ({
          id: `enr-adm-${Date.now()}-${i}`,
          tenantId: prev.activeTenantId,
          studentId: newStudentId,
          courseId: c.id,
          semester: tenant.activeTerm,
          marks: { quiz: 0, assignment: 0, midterm: 0, final: 0 },
        }));

        const totalCredits = targetCourses.reduce(
          (acc, c) => acc + Number(c.credits || 1),
          0
        );
        const initialFee =
          Number(tenant.feeStructure.admissionFee) +
          totalCredits * Number(tenant.feeStructure.perCreditTuition) +
          Number(tenant.feeStructure.libraryFee);

        const initialInvoice = {
          id: `led-adm-${Date.now()}`,
          tenantId: prev.activeTenantId,
          studentId: newStudentId,
          date: todayIso(),
          type: "DEBIT",
          category: "Admission & Tuition Fee",
          description: `Admission Fee + ${totalCredits} Cr Core Tuition (${targetCourses
            .map((c) => c.courseCode)
            .join(", ")})`,
          amount: initialFee,
          channel: "Invoice",
          referenceId: `INV-ADM-${serial}`,
          reconciled: true,
        };

        return {
          ...prev,
          users: [createdStudent, ...prev.users],
          enrollments: [...prev.enrollments, ...newEnrollments],
          ledgerEntries: [...prev.ledgerEntries, initialInvoice],
          admissions: prev.admissions.map((a) =>
            a.id === applicantId
              ? { ...a, stage: "Approved & Enrolled", enrolledStudentId: formattedId }
              : a
          ),
          auditLogs: appendAudit(
            prev,
            "APPLICANT_ENROLLED",
            `Enrolled ${app.applicantName} as ${formattedId}, registered ${targetCourses.length} core course(s), posted ৳${initialFee.toLocaleString()} invoice`
          ),
        };
      });
      return createdStudent;
    }

    const app = tenantAdmissions.find((a) => a.id === applicantId);
    if (!app || app.stage === "Approved & Enrolled") return null;

    const existingCount = tenantUsers.filter((u) => u.role === "student").length;
    const serial = String(101 + existingCount * 4).padStart(4, "0");
    const formattedId =
      activeTenantId === "dmu"
        ? `DMU-261-${serial}`
        : activeTenantId === "gmhs"
        ? `GMHS-26-${serial}`
        : `UMSC-26-${serial}`;
    const newStudentId = `${activeTenantId}-stu-${Date.now()}`;

    const createdStudent = sanitizeUserProfilePayload(
      {
        id: newStudentId,
        uid: newStudentId,
        tenantId: activeTenantId,
        role: "student",
        name: app.applicantName,
        idNumber: formattedId,
        department: app.department,
        batch: activeTenant.activeTerm,
        semesterLevel:
          activeTenantId === "dmu"
            ? "1st Semester"
            : activeTenantId === "gmhs"
            ? `${app.department} · Morning · Section A`
            : "HSC 1st Year (Class XI)",
        status: "Active",
        scholarshipPercent: 0,
      },
      activeTenantId
    );

    await writeTenantDoc(activeTenantId, "users", newStudentId, {
      ...createdStudent,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const deptCore = tenantCourses.filter((c) => c.department === app.department);
    const fallbackCore = tenantCourses.filter((c) => c.isCore);
    const targetCourses = (deptCore.length ? deptCore : fallbackCore).slice(0, 2);

    for (let i = 0; i < targetCourses.length; i += 1) {
      const c = targetCourses[i];
      const enrId = `enr-adm-${Date.now()}-${i}`;
      await writeTenantDoc(activeTenantId, "enrollments", enrId, {
        id: enrId,
        tenantId: activeTenantId,
        studentId: newStudentId,
        studentUid: newStudentId,
        courseId: c.id,
        facultyUid: c.facultyUid || c.facultyId || "",
        semester: activeTenant.activeTerm,
        marks: { quiz: 0, assignment: 0, midterm: 0, final: 0 },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const totalCredits = targetCourses.reduce(
      (acc, c) => acc + Number(c.credits || 1),
      0
    );
    const initialFee =
      Number(activeTenant.feeStructure.admissionFee) +
      totalCredits * Number(activeTenant.feeStructure.perCreditTuition) +
      Number(activeTenant.feeStructure.libraryFee);

    const invId = `led-adm-${Date.now()}`;
    await writeTenantDoc(activeTenantId, "invoices", invId, {
      id: invId,
      tenantId: activeTenantId,
      studentId: newStudentId,
      studentUid: newStudentId,
      date: todayIso(),
      type: "DEBIT",
      category: "Admission & Tuition Fee",
      description: `Admission Fee + ${totalCredits} Cr Core Tuition (${targetCourses
        .map((c) => c.courseCode)
        .join(", ")})`,
      amount: initialFee,
      channel: "Invoice",
      referenceId: `INV-ADM-${serial}`,
      reconciled: true,
      createdAt: serverTimestamp(),
    });

    await updateTenantDoc(activeTenantId, "admissions", applicantId, {
      stage: "Approved & Enrolled",
      enrolledStudentId: formattedId,
      updatedAt: serverTimestamp(),
    });

    await writeLiveAuditLog(
      "APPLICANT_ENROLLED",
      `Enrolled ${app.applicantName} as ${formattedId}, registered ${targetCourses.length} core course(s), posted ৳${initialFee.toLocaleString()} invoice`
    );

    return createdStudent;
  };

  // SaaS Institution Lifecycle, Settings, Notices, Leaves, Cashbook & Bulk Import
  const createCustomInstitution = async (form) => {
    const rawSlug = String(form.shortCode || form.name || "inst")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 20);
    const id = assertValidTenantId(
      state.tenants[rawSlug] ? `${rawSlug}-${String(Date.now()).slice(-4)}` : rawSlug || `inst-${Date.now()}`
    );
    const mode = ["University", "School", "College"].includes(form.mode) ? form.mode : "School";
    const scale = mode === "University" ? GRADING_SCALES.UGC_4_0 : GRADING_SCALES.NCTB_5_0;
    const maxGpa = scale === GRADING_SCALES.UGC_4_0 ? 4.0 : 5.0;
    const paletteMap = {
      University: { accentHex: "#0F766E", accentHoverHex: "#0D9488", tintBg: "#F0FDFA", borderSoft: "#99F6E4" },
      School: { accentHex: "#0284C7", accentHoverHex: "#0369A1", tintBg: "#F0F9FF", borderSoft: "#BAE6FD" },
      College: { accentHex: "#4338CA", accentHoverHex: "#4F46E5", tintBg: "#EEF2FF", borderSoft: "#C7D2FE" },
    };
    const palette = paletteMap[mode];
    const departments = String(form.departments || (mode === "School" ? "Class 6, Class 7, Class 8, Class 9, Class 10" : mode === "College" ? "Science, Business Studies, Humanities" : "CSE, EEE, BBA"))
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const newTenant = {
      id,
      name: clampString(form.name, 160, "New Institution"),
      bengaliName: clampString(form.bengaliName || "", 160),
      shortCode: clampString(form.shortCode || id.toUpperCase(), 20),
      eiin: clampString(form.eiin || "", 32),
      regulatoryBody: clampString(form.boardOrAuthority || (mode === "University" ? "UGC Bangladesh" : "NCTB Education Board"), 160),
      boardOrAuthority: clampString(form.boardOrAuthority || (mode === "University" ? "UGC Bangladesh" : "NCTB Education Board"), 120),
      mode,
      gradingScale: scale,
      maxGpa,
      activeTerm: clampString(form.activeTerm || (mode === "University" ? "Spring 2026" : "Annual Session 2026"), 80),
      academicSystem: mode === "University" ? "Credit-Hour Semester System" : mode === "College" ? "HSC Group & Practical Lab System" : "Class, Shift & Section System",
      shifts: ["Morning Shift", "Day Shift"],
      attendanceThreshold: Number(form.attendanceThreshold || 75),
      retakePolicy: "best_attempt",
      maxCreditsPerTerm: 18,
      obeEnabled: mode === "University",
      obeThreshold: 60,
      departments: departments.length ? departments : ["General"],
      campusAddress: clampString(form.campusAddress || "Dhaka, Bangladesh", 240),
      districtUpazila: clampString(form.districtUpazila || "", 120),
      accentHex: form.accentHex || palette.accentHex,
      accentHoverHex: palette.accentHoverHex,
      tintBg: palette.tintBg,
      borderSoft: palette.borderSoft,
      feeStructure: {
        admissionFee: mode === "University" ? 12000 : 5500,
        perCreditTuition: mode === "University" ? 3000 : 1500,
        labFee: mode === "University" ? 2500 : 800,
        libraryFee: 800,
        examFee: 1500,
      },
    };

    const adminId = `${id}-admin-1`;
    const teacherId = `${id}-fac-1`;
    const studentId = `${id}-stu-1`;
    const accId = `${id}-acc-1`;
    const starterCourseId = `${id}-core-101`;
    const firstDept = newTenant.departments[0];

    const starterUsers = [
      { id: adminId, tenantId: id, role: "admin", name: form.adminName?.trim() || `Principal / Admin (${newTenant.shortCode})`, idNumber: `${newTenant.shortCode}-ADM-01`, department: "Administration", designation: "Head of Institution", status: "Active", email: `admin@${id}.edu.bd`, phone: "" },
      { id: teacherId, tenantId: id, role: "teacher", name: "Senior Faculty Member", idNumber: `${newTenant.shortCode}-FAC-01`, department: firstDept, designation: mode === "University" ? "Assistant Professor" : "Senior Lecturer", status: "Active", email: `faculty@${id}.edu.bd`, phone: "" },
      { id: studentId, tenantId: id, role: "student", name: "Sample Enrolled Student", idNumber: `${newTenant.shortCode}-26-0001`, department: firstDept, batch: newTenant.activeTerm, semesterLevel: firstDept, status: "Active", scholarshipPercent: 0, email: `student@${id}.edu.bd`, phone: "" },
      { id: accId, tenantId: id, role: "accounts", name: "Accounts Officer", idNumber: `${newTenant.shortCode}-FIN-01`, department: "Accounts", designation: "Accounts Officer", status: "Active", email: `accounts@${id}.edu.bd`, phone: "" },
    ];

    const starterCourse = {
      id: starterCourseId,
      tenantId: id,
      courseCode: mode === "University" ? "GEN-101" : "CORE-101",
      courseName: mode === "University" ? "Foundation Computing & Academic Skills" : "General Mathematics & Core Studies",
      department: firstDept,
      credits: mode === "University" ? 3 : 1,
      prerequisite: "None",
      semester: newTenant.activeTerm,
      section: "A",
      facultyId: teacherId,
      schedule: "Sun/Tue 09:30-11:00",
      room: "Room 101",
      capacity: 45,
      isCore: true,
    };

    const starterEnrollment = {
      id: `enr-${id}-1`,
      tenantId: id,
      studentId,
      courseId: starterCourseId,
      semester: newTenant.activeTerm,
      marks: { quiz: 8, assignment: 8, midterm: 24, final: 40 },
    };

    const starterSession = {
      id: `att-${id}-1`,
      tenantId: id,
      courseId: starterCourseId,
      date: todayIso(),
      records: { [studentId]: "Present" },
    };

    const starterInvoice = {
      id: `led-${id}-1`,
      tenantId: id,
      studentId,
      date: todayIso(),
      type: "DEBIT",
      category: "Session & Tuition Fee",
      description: `${newTenant.activeTerm} Initial Fee Assessment`,
      amount: newTenant.feeStructure.admissionFee,
      channel: "Invoice",
      referenceId: `INV-${newTenant.shortCode}-001`,
      reconciled: true,
    };

    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        activeTenantId: id,
        activeRole: "admin",
        activeUserIdByTenantRole: {
          ...prev.activeUserIdByTenantRole,
          [`${id}:admin`]: adminId,
          [`${id}:teacher`]: teacherId,
          [`${id}:student`]: studentId,
          [`${id}:accounts`]: accId,
          [`${id}:iqac`]: adminId,
        },
        tenants: { ...prev.tenants, [id]: newTenant },
        users: [...starterUsers, ...prev.users],
        courses: [...prev.courses, starterCourse],
        enrollments: [...prev.enrollments, starterEnrollment],
        attendanceSessions: [...prev.attendanceSessions, starterSession],
        ledgerEntries: [...prev.ledgerEntries, starterInvoice],
        auditLogs: appendAudit(
          prev,
          "INSTITUTION_CREATED",
          `Created new ${mode} workspace: ${newTenant.name} (${newTenant.shortCode})`,
          id
        ),
      }));
    } else if (isBootstrappedAdmin) {
      const { setDoc } = await import("firebase/firestore");
      await setDoc(doc(db, getTenantDocPath(id)), {
        ...newTenant,
        updatedAt: serverTimestamp(),
      });
      await ensureUserMembershipInTenant(id, currentUser, { role: "admin" });
      setState((prev) => ({ ...prev, activeTenantId: id, activeRole: "admin" }));
    }

    return newTenant;
  };

  const updateTenantSettings = async (updates) => {
    const cleanUpdates = {
      name: clampString(updates.name ?? activeTenant.name, 160),
      bengaliName: clampString(updates.bengaliName ?? activeTenant.bengaliName ?? "", 160),
      shortCode: clampString(updates.shortCode ?? activeTenant.shortCode, 20),
      eiin: clampString(updates.eiin ?? activeTenant.eiin ?? "", 32),
      boardOrAuthority: clampString(updates.boardOrAuthority ?? activeTenant.boardOrAuthority ?? "", 120),
      activeTerm: clampString(updates.activeTerm ?? activeTenant.activeTerm, 80),
      campusAddress: clampString(updates.campusAddress ?? activeTenant.campusAddress ?? "", 240),
      districtUpazila: clampString(updates.districtUpazila ?? activeTenant.districtUpazila ?? "", 120),
      attendanceThreshold: Math.max(40, Math.min(100, Number(updates.attendanceThreshold ?? activeTenant.attendanceThreshold ?? 75))),
      retakePolicy: ["best_attempt", "latest_attempt", "average_attempt"].includes(updates.retakePolicy)
        ? updates.retakePolicy
        : activeTenant.retakePolicy || "best_attempt",
      maxCreditsPerTerm: Math.max(3, Math.min(36, Number(updates.maxCreditsPerTerm ?? activeTenant.maxCreditsPerTerm ?? 18))),
      departments: Array.isArray(updates.departments) && updates.departments.length > 0
        ? updates.departments
        : activeTenant.departments,
      shifts: Array.isArray(updates.shifts) ? updates.shifts : activeTenant.shifts || [],
      logoDataUrl:
        typeof updates.logoDataUrl === "string"
          ? updates.logoDataUrl.slice(0, 200000)
          : activeTenant.logoDataUrl || "",
    };

    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        tenants: {
          ...prev.tenants,
          [prev.activeTenantId]: {
            ...prev.tenants[prev.activeTenantId],
            ...cleanUpdates,
          },
        },
        auditLogs: appendAudit(
          prev,
          "INSTITUTION_SETTINGS_UPDATED",
          `Updated academic settings & branding for ${cleanUpdates.shortCode}`
        ),
      }));
      return;
    }

    const tenantPath = getTenantDocPath(activeTenantId);
    try {
      const { updateDoc } = await import("firebase/firestore");
      await updateDoc(doc(db, tenantPath), {
        ...cleanUpdates,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, tenantPath);
    }
    await writeLiveAuditLog(
      "INSTITUTION_SETTINGS_UPDATED",
      `Updated academic settings & branding for ${cleanUpdates.shortCode}`
    );
  };

  const restoreTenantBackup = (backupPayload) => {
    if (!sandboxMode || !backupPayload?.data) return;
    const tid = activeTenantId;
    const replaceTenantSlice = (existing = [], incoming = []) => [
      ...existing.filter((x) => x.tenantId !== tid),
      ...incoming.map((x) => ({ ...x, tenantId: tid })),
    ];
    setState((prev) => ({
      ...prev,
      tenants: backupPayload.tenant
        ? { ...prev.tenants, [tid]: { ...backupPayload.tenant, id: tid } }
        : prev.tenants,
      users: replaceTenantSlice(prev.users, backupPayload.data.users || []),
      courses: replaceTenantSlice(prev.courses, backupPayload.data.courses || []),
      enrollments: replaceTenantSlice(prev.enrollments, backupPayload.data.enrollments || []),
      pastGrades: replaceTenantSlice(prev.pastGrades, backupPayload.data.pastGrades || []),
      attendanceSessions: replaceTenantSlice(prev.attendanceSessions, backupPayload.data.attendanceSessions || []),
      attendanceWaivers: replaceTenantSlice(prev.attendanceWaivers, backupPayload.data.attendanceWaivers || []),
      ledgerEntries: replaceTenantSlice(prev.ledgerEntries, backupPayload.data.ledgerEntries || []),
      admissions: replaceTenantSlice(prev.admissions, backupPayload.data.admissions || []),
      notices: replaceTenantSlice(prev.notices || [], backupPayload.data.notices || []),
      leaveRequests: replaceTenantSlice(prev.leaveRequests || [], backupPayload.data.leaveRequests || []),
      expenses: replaceTenantSlice(prev.expenses || [], backupPayload.data.expenses || []),
      obeConfigs: { ...prev.obeConfigs, ...(backupPayload.data.obeConfigs || {}) },
      auditLogs: appendAudit(prev, "BACKUP_RESTORED", `Restored JSON tenant snapshot for ${tid.toUpperCase()}`),
    }));
  };

  const bulkImportUsers = async (rows = []) => {
    let added = 0;
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      await createUser({ ...row, id: `${activeTenantId}-imp-${Date.now()}-${i}` });
      added += 1;
    }
    return added;
  };

  const bulkImportMarks = async (rows = []) => {
    let updated = 0;
    for (const row of rows) {
      const student = tenantUsers.find((u) => u.idNumber === row.idNumber && u.role === "student");
      const course = tenantCourses.find((c) => c.courseCode === row.courseCode);
      if (!student || !course) continue;
      const enr = tenantEnrollments.find((e) => e.studentId === student.id && e.courseId === course.id);
      if (!enr) continue;
      await updateStudentMarks(enr.id, row.marks, row.status ? { status: row.status } : {});
      updated += 1;
    }
    if (updated > 0) {
      await saveCourseMarksAudit(`Bulk CSV Import (${updated} records)`);
    }
    return updated;
  };

  const toggleEnrollmentOptional = async (enrollmentId) => {
    const enr = tenantEnrollments.find((e) => e.id === enrollmentId);
    if (!enr) return;
    const nextVal = !Boolean(enr.isOptional);
    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        enrollments: prev.enrollments.map((e) =>
          e.id === enrollmentId ? { ...e, isOptional: nextVal } : e
        ),
      }));
      return;
    }
    await updateTenantDoc(activeTenantId, "enrollments", enrollmentId, {
      isOptional: nextVal,
      updatedAt: serverTimestamp(),
    });
  };

  const setEnrollmentStatus = async (enrollmentId, nextStatus) => {
    const status = ["Enrolled", "W", "I"].includes(nextStatus) ? nextStatus : "Enrolled";
    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        enrollments: prev.enrollments.map((e) =>
          e.id === enrollmentId ? { ...e, status } : e
        ),
        auditLogs: appendAudit(prev, "ENROLLMENT_STATUS", `Set enrollment ${enrollmentId} status to ${status}`),
      }));
      return;
    }
    await updateTenantDoc(activeTenantId, "enrollments", enrollmentId, {
      status,
      updatedAt: serverTimestamp(),
    });
  };

  const publishNotice = async (noticeData) => {
    const id = `not-${Date.now()}`;
    const sanitized = sanitizeNoticePayload(
      {
        ...noticeData,
        id,
        publishedAt: todayIso(),
        authorName: activeUser?.name || "Administration",
      },
      activeTenantId
    );
    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        notices: [sanitized, ...(prev.notices || [])],
        auditLogs: appendAudit(prev, "NOTICE_PUBLISHED", `Published notice: ${sanitized.title}`),
      }));
      return;
    }
    await writeTenantDoc(activeTenantId, "notices", id, {
      ...sanitized,
      createdAt: serverTimestamp(),
    });
    await writeLiveAuditLog("NOTICE_PUBLISHED", `Published notice: ${sanitized.title}`);
  };

  const deleteNotice = async (noticeId) => {
    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        notices: (prev.notices || []).filter((n) => n.id !== noticeId),
      }));
      return;
    }
    await deleteTenantDoc(activeTenantId, "notices", noticeId);
  };

  const submitLeaveRequest = async (leaveData) => {
    const id = `lv-${Date.now()}`;
    const sanitized = sanitizeLeaveRequestPayload(
      {
        ...leaveData,
        id,
        applicantId: activeUser?.id || currentUser?.uid || "unknown",
        applicantUid: activeUser?.uid || currentUser?.uid || activeUser?.id || "unknown",
        applicantName: activeUser?.name || "Applicant",
        applicantRole: state.activeRole === "teacher" ? "teacher" : "student",
        status: "Pending",
      },
      activeTenantId
    );
    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        leaveRequests: [sanitized, ...(prev.leaveRequests || [])],
        auditLogs: appendAudit(
          prev,
          "LEAVE_SUBMITTED",
          `${sanitized.applicantName} requested leave (${sanitized.startDate} to ${sanitized.endDate})`
        ),
      }));
      return;
    }
    await writeTenantDoc(activeTenantId, "leaveRequests", id, {
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeLiveAuditLog(
      "LEAVE_SUBMITTED",
      `${sanitized.applicantName} requested leave (${sanitized.startDate} to ${sanitized.endDate})`
    );
  };

  const reviewLeaveRequest = async (leaveId, decision) => {
    const status = decision === "Approved" ? "Approved" : "Rejected";
    const reviewer = activeUser?.name || "Admin";
    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        leaveRequests: (prev.leaveRequests || []).map((l) =>
          l.id === leaveId ? { ...l, status, reviewedBy: reviewer } : l
        ),
        auditLogs: appendAudit(prev, "LEAVE_REVIEWED", `${status} leave request ${leaveId}`),
      }));
      return;
    }
    await updateTenantDoc(activeTenantId, "leaveRequests", leaveId, {
      status,
      reviewedBy: clampString(reviewer, 120),
      updatedAt: serverTimestamp(),
    });
    await writeLiveAuditLog("LEAVE_REVIEWED", `${status} leave request ${leaveId}`);
  };

  const recordExpense = async (expenseData) => {
    const id = `exp-${Date.now()}`;
    const sanitized = sanitizeExpensePayload(
      {
        ...expenseData,
        id,
        date: expenseData.date || todayIso(),
        recordedBy: activeUser?.name || "Accounts Office",
      },
      activeTenantId
    );
    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        expenses: [sanitized, ...(prev.expenses || [])],
        auditLogs: appendAudit(
          prev,
          "EXPENSE_RECORDED",
          `Recorded expense ৳${Number(sanitized.amount).toLocaleString()} (${sanitized.category})`
        ),
      }));
      return;
    }
    await writeTenantDoc(activeTenantId, "expenses", id, {
      ...sanitized,
      createdAt: serverTimestamp(),
    });
    await writeLiveAuditLog(
      "EXPENSE_RECORDED",
      `Recorded expense ৳${Number(sanitized.amount).toLocaleString()} (${sanitized.category})`
    );
  };

  const approvePendingMember = async (userId) => {
    await toggleUserStatus(userId, "Active");
  };

  const value = {
    state,
    activeTenant,
    allTenants,
    activeRole: state.activeRole,
    activeUser,
    tenantUsers,
    tenantCourses,
    tenantEnrollments,
    tenantPastGrades,
    tenantAttendanceSessions,
    tenantWaivers,
    tenantLedger,
    tenantAdmissions,
    tenantNotices,
    tenantLeaveRequests,
    tenantExpenses,
    tenantAuditLogs,
    obeConfigs,
    sandboxMode,
    toggleSandboxMode,
    isFirebaseEnvConfigured,
    firestoreLoading,
    switchTenant,
    switchRole,
    switchActiveUser,
    resetDemoData,
    createUser,
    updateUser,
    toggleUserStatus,
    approvePendingMember,
    saveCourse,
    deleteCourse,
    assignCourseToFaculty,
    registerStudentCourse,
    dropStudentCourse,
    toggleEnrollmentOptional,
    setEnrollmentStatus,
    markAttendance,
    grantAttendanceWaiver,
    updateStudentMarks,
    saveCourseMarksAudit,
    updateCoPoMatrix,
    updateAssessmentCoMap,
    updateObeThreshold,
    updateFeeStructure,
    postInvoiceToStudent,
    applyScholarshipWaiver,
    processStudentPayment,
    reconcilePayment,
    submitApplicant,
    advanceAdmissionStage,
    approveAndEnrollApplicant,
    createCustomInstitution,
    updateTenantSettings,
    restoreTenantBackup,
    bulkImportUsers,
    bulkImportMarks,
    publishNotice,
    deleteNotice,
    submitLeaveRequest,
    reviewLeaveRequest,
    recordExpense,
  };

  return (
    <ERPStoreContext.Provider value={value}>{children}</ERPStoreContext.Provider>
  );
};
