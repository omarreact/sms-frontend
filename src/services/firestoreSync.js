import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  query,
  where,
} from "firebase/firestore";
import { db } from "../firebaseConfig";
import { createSeedData } from "../data/seedData";
import {
  TENANT_COLLECTIONS,
  assertValidTenantId,
  assertValidDocId,
  getTenantDocPath,
  getTenantCollectionPath,
  getTenantRecordPath,
  getUserPrivateContactPath,
  classifyLedgerCollection,
  sanitizeMarks,
  sanitizeUserProfilePayload,
  sanitizeCoursePayload,
  sanitizeNoticePayload,
  sanitizeLeaveRequestPayload,
  sanitizeExpensePayload,
  clampString,
} from "../utils/tenantScope";
import { OperationType, handleFirestoreError } from "./firebaseError";

export const ensureUserMembershipInTenant = async (
  tenantId,
  firebaseUser,
  { role = "student", name, idNumber, department, phone } = {}
) => {
  if (!firebaseUser?.uid) return null;
  const safeTenant = assertValidTenantId(tenantId);
  const uid = assertValidDocId(firebaseUser.uid, "uid");
  const userPath = getTenantRecordPath(safeTenant, "users", uid);
  const contactPath = getUserPrivateContactPath(safeTenant, uid);

  try {
    const tenantRef = doc(db, getTenantDocPath(safeTenant));
    const tenantSnap = await getDoc(tenantRef);
    if (!tenantSnap.exists()) {
      return null;
    }

    const userRef = doc(db, userPath);
    const existingSnap = await getDoc(userRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      let contactData = {};
      try {
        const cSnap = await getDoc(doc(db, contactPath));
        if (cSnap.exists()) contactData = cSnap.data();
      } catch {
        // Ignore private contact fetch errors for non-owners
      }
      return { ...existingData, ...contactData };
    }

    const isBootstrapped =
      firebaseUser.email === "farukkhanone@gmail.com" && firebaseUser.emailVerified;
    const assignedRole = isBootstrapped ? role || "admin" : "student";
    const assignedStatus = isBootstrapped ? "Active" : "Pending";
    const resolvedName = clampString(
      name || firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "ERP User",
      120
    );
    const resolvedIdNumber = clampString(
      idNumber ||
        `${safeTenant.toUpperCase()}-${assignedRole.slice(0, 3).toUpperCase()}-${uid.slice(0, 6).toUpperCase()}`,
      64
    );

    const profilePayload = sanitizeUserProfilePayload(
      {
        id: uid,
        uid,
        tenantId: safeTenant,
        role: assignedRole,
        name: resolvedName,
        idNumber: resolvedIdNumber,
        department:
          department ||
          (safeTenant === "dmu"
            ? "CSE"
            : safeTenant === "gmhs"
            ? "Class 10"
            : "Science"),
        designation: assignedRole === "admin" ? "Institution Admin" : undefined,
        semesterLevel:
          assignedRole === "student"
            ? safeTenant === "dmu"
              ? "1st Semester"
              : safeTenant === "gmhs"
              ? "Class 10 · Morning · Section A"
              : "HSC 1st Year (Class XI)"
            : undefined,
        status: assignedStatus,
        scholarshipPercent: 0,
      },
      safeTenant
    );

    await setDoc(userRef, {
      ...profilePayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const contactPayload = {
      uid,
      tenantId: safeTenant,
      email: clampString(firebaseUser.email || "", 160),
      phone: clampString(phone || "", 32),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, contactPath), contactPayload);

    return {
      ...profilePayload,
      email: contactPayload.email,
      phone: contactPayload.phone,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
    return null;
  }
};

export const seedTenantToFirestore = async (tenantId, firebaseUser) => {
  const safeTenant = assertValidTenantId(tenantId);
  if (!firebaseUser?.uid) return false;

  const seed = createSeedData();
  const tenantDocData = seed.tenants[safeTenant];
  if (!tenantDocData) throw new Error(`Unknown seed tenant: ${safeTenant}`);

  const tenantPath = getTenantDocPath(safeTenant);
  try {
    await setDoc(doc(db, tenantPath), {
      ...tenantDocData,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, tenantPath);
  }

  // Ensure current authenticated user exists inside this tenant
  await ensureUserMembershipInTenant(safeTenant, firebaseUser, {
    role: firebaseUser.email === "farukkhanone@gmail.com" ? "admin" : "student",
  });

  // Collect all tenant-scoped records and commit in safe batches (<400 ops each)
  const ops = [];

  seed.users
    .filter((u) => u.tenantId === safeTenant)
    .forEach((u) => {
      const profile = sanitizeUserProfilePayload({ ...u, uid: u.id }, safeTenant);
      ops.push({
        ref: doc(db, getTenantRecordPath(safeTenant, "users", u.id)),
        data: {
          ...profile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
      ops.push({
        ref: doc(db, getUserPrivateContactPath(safeTenant, u.id)),
        data: {
          uid: u.id,
          tenantId: safeTenant,
          email: clampString(u.email, 160),
          phone: clampString(u.phone || "", 32),
          updatedAt: serverTimestamp(),
        },
      });
    });

  const tenantUsersMap = Object.fromEntries(
    seed.users.filter((u) => u.tenantId === safeTenant).map((u) => [u.id, u])
  );

  seed.courses
    .filter((c) => c.tenantId === safeTenant)
    .forEach((c) => {
      const sanitized = sanitizeCoursePayload(
        {
          ...c,
          facultyUid: c.facultyId || "",
          facultyName: tenantUsersMap[c.facultyId]?.name || "",
        },
        safeTenant
      );
      ops.push({
        ref: doc(db, getTenantRecordPath(safeTenant, "courses", c.id)),
        data: {
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    });

  const tenantCoursesMap = Object.fromEntries(
    seed.courses.filter((c) => c.tenantId === safeTenant).map((c) => [c.id, c])
  );

  seed.enrollments
    .filter((e) => e.tenantId === safeTenant)
    .forEach((e) => {
      const course = tenantCoursesMap[e.courseId];
      ops.push({
        ref: doc(db, getTenantRecordPath(safeTenant, "enrollments", e.id)),
        data: {
          id: e.id,
          tenantId: safeTenant,
          studentId: e.studentId,
          studentUid: e.studentId,
          courseId: e.courseId,
          facultyUid: course?.facultyId || "",
          semester: clampString(e.semester, 80),
          marks: sanitizeMarks(e.marks),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    });

  seed.attendanceSessions
    .filter((s) => s.tenantId === safeTenant)
    .forEach((s) => {
      ops.push({
        ref: doc(db, getTenantRecordPath(safeTenant, "attendance", s.id)),
        data: {
          id: s.id,
          tenantId: safeTenant,
          courseId: s.courseId,
          date: s.date,
          records: s.records || {},
          studentUids: Object.keys(s.records || {}).slice(0, 200),
          updatedByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    });

  seed.pastGrades
    .filter((g) => g.tenantId === safeTenant)
    .forEach((g) => {
      ops.push({
        ref: doc(db, getTenantRecordPath(safeTenant, "grades", g.id)),
        data: {
          id: g.id,
          tenantId: safeTenant,
          studentId: g.studentId,
          studentUid: g.studentId,
          semester: clampString(g.semester, 80),
          semesterOrder: Number(g.semesterOrder || 1),
          courseCode: clampString(g.courseCode, 32),
          courseName: clampString(g.courseName, 160),
          credits: Number(g.credits || 3),
          totalMarks: Number(g.totalMarks || 0),
          createdAt: serverTimestamp(),
        },
      });
    });

  Object.entries(seed.obeConfigs || {}).forEach(([courseId, cfg]) => {
    if (!tenantCoursesMap[courseId]) return;
    ops.push({
      ref: doc(db, getTenantRecordPath(safeTenant, "obeMappings", courseId)),
      data: {
        courseId,
        tenantId: safeTenant,
        assessmentCoMap: cfg.assessmentCoMap,
        coPoMatrix: cfg.coPoMatrix,
        updatedAt: serverTimestamp(),
      },
    });
  });

  seed.ledgerEntries
    .filter((l) => l.tenantId === safeTenant)
    .forEach((l) => {
      const col = classifyLedgerCollection(l);
      const docData = {
        id: l.id,
        tenantId: safeTenant,
        studentId: l.studentId,
        studentUid: l.studentId,
        date: l.date,
        type: l.type,
        category: clampString(l.category, 80),
        description: clampString(l.description, 240),
        amount: Number(l.amount),
        channel: clampString(l.channel, 60),
        referenceId: clampString(l.referenceId, 80),
        reconciled: Boolean(l.reconciled),
        createdAt: serverTimestamp(),
      };
      if (col === TENANT_COLLECTIONS.transactions) {
        if (l.walletNumber) docData.walletNumber = clampString(l.walletNumber, 32);
        docData.updatedAt = serverTimestamp();
      }
      ops.push({
        ref: doc(db, getTenantRecordPath(safeTenant, col, l.id)),
        data: docData,
      });
    });

  seed.admissions
    .filter((a) => a.tenantId === safeTenant)
    .forEach((a) => {
      ops.push({
        ref: doc(db, getTenantRecordPath(safeTenant, "admissions", a.id)),
        data: {
          id: a.id,
          tenantId: safeTenant,
          applicantName: clampString(a.applicantName, 120),
          email: clampString(a.email, 160),
          phone: clampString(a.phone, 32),
          department: clampString(a.department, 80),
          sscGpa: Number(a.sscGpa || 5.0),
          hscGpa: a.hscGpa !== null && a.hscGpa !== undefined ? Number(a.hscGpa) : null,
          testScore: a.testScore !== null && a.testScore !== undefined ? Number(a.testScore) : null,
          stage: a.stage,
          appliedAt: a.appliedAt,
          documentsVerified: Boolean(a.documentsVerified),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    });

  (seed.notices || [])
    .filter((n) => n.tenantId === safeTenant)
    .forEach((n) => {
      const sanitized = sanitizeNoticePayload(n, safeTenant);
      ops.push({
        ref: doc(db, getTenantRecordPath(safeTenant, "notices", n.id)),
        data: {
          ...sanitized,
          createdAt: serverTimestamp(),
        },
      });
    });

  (seed.leaveRequests || [])
    .filter((l) => l.tenantId === safeTenant)
    .forEach((l) => {
      const sanitized = sanitizeLeaveRequestPayload(l, safeTenant);
      ops.push({
        ref: doc(db, getTenantRecordPath(safeTenant, "leaveRequests", l.id)),
        data: {
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    });

  (seed.expenses || [])
    .filter((ex) => ex.tenantId === safeTenant)
    .forEach((ex) => {
      const sanitized = sanitizeExpensePayload(ex, safeTenant);
      ops.push({
        ref: doc(db, getTenantRecordPath(safeTenant, "expenses", ex.id)),
        data: {
          ...sanitized,
          createdAt: serverTimestamp(),
        },
      });
    });

  seed.auditLogs
    .filter((log) => log.tenantId === safeTenant)
    .forEach((log) => {
      ops.push({
        ref: doc(db, getTenantRecordPath(safeTenant, "auditLogs", log.id)),
        data: {
          id: log.id,
          tenantId: safeTenant,
          timestamp: clampString(log.timestamp, 40),
          actor: clampString(log.actor, 160),
          actorUid: firebaseUser.uid,
          action: clampString(log.action, 80),
          detail: clampString(log.detail, 400),
          createdAt: serverTimestamp(),
        },
      });
    });

  for (let i = 0; i < ops.length; i += 300) {
    const chunk = ops.slice(i, i + 300);
    const batch = writeBatch(db);
    chunk.forEach((item) => batch.set(item.ref, item.data));
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, getTenantDocPath(safeTenant));
    }
  }

  return true;
};

export const writeTenantDoc = async (tenantId, collectionKey, docId, data, op = OperationType.CREATE) => {
  const path = getTenantRecordPath(tenantId, collectionKey, docId);
  try {
    await setDoc(doc(db, path), data);
  } catch (error) {
    handleFirestoreError(error, op, path);
  }
};

export const updateTenantDoc = async (tenantId, collectionKey, docId, updates) => {
  const path = getTenantRecordPath(tenantId, collectionKey, docId);
  try {
    await updateDoc(doc(db, path), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const deleteTenantDoc = async (tenantId, collectionKey, docId) => {
  const path = getTenantRecordPath(tenantId, collectionKey, docId);
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

export const lookupUserEmailByIdNumber = async (tenantId, idNumber) => {
  const safeTenant = assertValidTenantId(tenantId);
  const usersPath = getTenantCollectionPath(safeTenant, "users");
  try {
    const q = query(collection(db, usersPath), where("idNumber", "==", idNumber));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const userDoc = snap.docs[0].data();
    const contactPath = getUserPrivateContactPath(safeTenant, userDoc.id);
    const contactSnap = await getDoc(doc(db, contactPath));
    return contactSnap.exists() ? contactSnap.data().email : null;
  } catch {
    return null;
  }
};
