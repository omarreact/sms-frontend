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
import {
  TENANT_COLLECTIONS,
  getTenantDocPath,
  getTenantCollectionPath,
  getTenantRecordPath,
  getUserPrivateContactPath,
  mergeInvoicesAndTransactions,
  sanitizeMarks,
  sanitizeUserProfilePayload,
  sanitizeCoursePayload,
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
        } else {
          await ensureUserMembershipInTenant(activeTenantId, currentUser);
        }
      } catch (err) {
        if (!cancelled) {
          console.warn("Initial tenant bootstrap check:", err?.message || err);
        }
      }

      if (cancelled) return;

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
          (err) => handleFirestoreError(err, OperationType.GET, tenantPath)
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
          (err) => handleFirestoreError(err, OperationType.LIST, path)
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

      // 11 & 12. Admin-only lists: admissions & audit_logs
      if (isBootstrappedAdmin) {
        subscribeCollection("admissions", setLiveAdmissions);
        subscribeCollection("auditLogs", setLiveAuditLogs, null, (docs) =>
          [...docs].sort((a, b) =>
            String(b.timestamp || "").localeCompare(String(a.timestamp || ""))
          )
        );
      } else {
        setLiveAdmissions([]);
        setLiveAuditLogs([]);
      }
    };

    setupTenantListeners();

    return () => {
      cancelled = true;
      unsubscribers.forEach((u) => u());
    };
  }, [sandboxMode, activeTenantId, currentUser, isBootstrappedAdmin]);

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

  const tenantAuditLogs = useMemo(() => {
    if (sandboxMode) {
      return state.auditLogs.filter((l) => l.tenantId === activeTenantId);
    }
    return liveAuditLogs;
  }, [sandboxMode, state.auditLogs, activeTenantId, liveAuditLogs]);

  const obeConfigs = useMemo(() => {
    return sandboxMode ? state.obeConfigs : liveObeConfigs;
  }, [sandboxMode, state.obeConfigs, liveObeConfigs]);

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
    return [
      {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
      const logId = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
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
    setState((prev) => ({
      ...prev,
      activeTenantId: tenantId,
      activeRole:
        tenantId !== "dmu" && prev.activeRole === "iqac"
          ? "admin"
          : prev.activeRole,
    }));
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

  // Student Course Add / Drop
  const registerStudentCourse = async (studentId, courseId) => {
    if (sandboxMode) {
      setState((prev) => {
        const exists = prev.enrollments.some(
          (e) => e.studentId === studentId && e.courseId === courseId
        );
        if (exists) return prev;
        const tenant = prev.tenants[prev.activeTenantId];
        const course = prev.courses.find((c) => c.id === courseId);
        const student = prev.users.find((u) => u.id === studentId);
        const newEnrollment = {
          id: `enr-${Date.now()}`,
          tenantId: prev.activeTenantId,
          studentId,
          courseId,
          semester: tenant.activeTerm,
          marks: { quiz: 0, assignment: 0, midterm: 0, final: 0 },
        };
        const creditFee =
          Number(course?.credits || 1) * Number(tenant.feeStructure.perCreditTuition);
        const newDebit = {
          id: `led-${Date.now()}`,
          tenantId: prev.activeTenantId,
          studentId,
          date: todayIso(),
          type: "DEBIT",
          category: "Course Add Tuition",
          description: `Course Registration: ${course?.courseCode} (${course?.credits} cr)`,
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
            `${student?.name} added ${course?.courseCode} (+৳${creditFee.toLocaleString()} tuition)`
          ),
        };
      });
      return;
    }

    const exists = tenantEnrollments.some(
      (e) => e.studentId === studentId && e.courseId === courseId
    );
    if (exists) return;

    const course = tenantCourses.find((c) => c.id === courseId);
    const student = tenantUsers.find((u) => u.id === studentId);
    const studentUid = student?.uid || currentUser?.uid || studentId;
    const enrId = `enr-${Date.now()}`;
    const invId = `led-${Date.now()}`;
    const creditFee =
      Number(course?.credits || 1) *
      Number(activeTenant.feeStructure.perCreditTuition);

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
      reconciled: true,
      createdAt: serverTimestamp(),
    });

    await writeLiveAuditLog(
      "COURSE_REGISTERED",
      `${student?.name || studentId} added ${course?.courseCode} (+৳${creditFee.toLocaleString()} tuition)`
    );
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
    const invId = `led-drop-${Date.now()}`;

    await deleteTenantDoc(activeTenantId, "enrollments", enr.id);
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
    await writeLiveAuditLog(
      "COURSE_DROPPED",
      `${student?.name || studentId} dropped ${course?.courseCode} (-৳${creditRefund.toLocaleString()} tuition)`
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
  const updateStudentMarks = async (enrollmentId, marks) => {
    if (sandboxMode) {
      setState((prev) => ({
        ...prev,
        enrollments: prev.enrollments.map((e) =>
          e.id === enrollmentId ? { ...e, marks: { ...e.marks, ...marks } } : e
        ),
      }));
      return;
    }

    const enr = tenantEnrollments.find((e) => e.id === enrollmentId);
    if (!enr) return;
    const sanitized = sanitizeMarks({ ...enr.marks, ...marks });
    await updateTenantDoc(activeTenantId, "enrollments", enrollmentId, {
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

  const processStudentPayment = ({
    studentId,
    amount,
    channel,
    walletNumber,
    description,
  }) => {
    const txnId = generateTransactionId(channel);
    const paymentId = `led-pay-${Date.now()}`;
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
      reconciled: channel !== "Bank Challan",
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
      reconciled: channel !== "Bank Challan",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (walletNumber) {
      payload.walletNumber = clampString(walletNumber, 32);
    }
    writeTenantDoc(activeTenantId, "transactions", paymentId, payload);
    writeLiveAuditLog(
      "PAYMENT_RECORDED",
      `Received ৳${Number(amount).toLocaleString()} via ${channel} (${txnId}) for ${student?.name || studentId}`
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

  const value = {
    state,
    activeTenant,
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
    saveCourse,
    deleteCourse,
    assignCourseToFaculty,
    registerStudentCourse,
    dropStudentCourse,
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
  };

  return (
    <ERPStoreContext.Provider value={value}>{children}</ERPStoreContext.Provider>
  );
};
