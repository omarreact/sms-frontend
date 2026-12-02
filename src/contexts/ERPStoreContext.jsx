import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import { createSeedData } from "../data/seedData";
import { LocalStorageAdapter } from "../services/erpAdapter";
import { generateTransactionId } from "../utils/accountingEngine";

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

export const ERPStoreProvider = ({ children }) => {
  const [state, setState] = useState(() =>
    LocalStorageAdapter.loadState(createSeedData)
  );

  useEffect(() => {
    LocalStorageAdapter.saveState(state);
  }, [state]);

  const activeTenant = state.tenants[state.activeTenantId] || state.tenants.dmu;

  const tenantUsers = useMemo(
    () => state.users.filter((u) => u.tenantId === state.activeTenantId),
    [state.users, state.activeTenantId]
  );

  const tenantCourses = useMemo(
    () => state.courses.filter((c) => c.tenantId === state.activeTenantId),
    [state.courses, state.activeTenantId]
  );

  const tenantEnrollments = useMemo(
    () => state.enrollments.filter((e) => e.tenantId === state.activeTenantId),
    [state.enrollments, state.activeTenantId]
  );

  const tenantPastGrades = useMemo(
    () => state.pastGrades.filter((g) => g.tenantId === state.activeTenantId),
    [state.pastGrades, state.activeTenantId]
  );

  const tenantAttendanceSessions = useMemo(
    () =>
      state.attendanceSessions.filter((s) => s.tenantId === state.activeTenantId),
    [state.attendanceSessions, state.activeTenantId]
  );

  const tenantWaivers = useMemo(
    () =>
      state.attendanceWaivers.filter((w) => w.tenantId === state.activeTenantId),
    [state.attendanceWaivers, state.activeTenantId]
  );

  const tenantLedger = useMemo(
    () => state.ledgerEntries.filter((l) => l.tenantId === state.activeTenantId),
    [state.ledgerEntries, state.activeTenantId]
  );

  const tenantAdmissions = useMemo(
    () => state.admissions.filter((a) => a.tenantId === state.activeTenantId),
    [state.admissions, state.activeTenantId]
  );

  const tenantAuditLogs = useMemo(
    () => state.auditLogs.filter((l) => l.tenantId === state.activeTenantId),
    [state.auditLogs, state.activeTenantId]
  );

  const activeUser = useMemo(() => {
    const key = `${state.activeTenantId}:${state.activeRole}`;
    const preferredId = state.activeUserIdByTenantRole?.[key];
    return (
      tenantUsers.find((u) => u.id === preferredId && u.role === state.activeRole) ||
      tenantUsers.find((u) => u.role === state.activeRole) ||
      tenantUsers[0] ||
      null
    );
  }, [tenantUsers, state.activeTenantId, state.activeRole, state.activeUserIdByTenantRole]);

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

  // Context Switchers
  const switchTenant = (tenantId) => {
    setState((prev) => ({
      ...prev,
      activeTenantId: tenantId,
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

  const resetDemoData = () => {
    const fresh = LocalStorageAdapter.resetState(createSeedData);
    setState(fresh);
  };

  // User CRUD
  const createUser = (payload) => {
    setState((prev) => {
      const id = `${prev.activeTenantId}-usr-${Date.now()}`;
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
  };

  const updateUser = (userId, updates) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, ...updates } : u)),
      auditLogs: appendAudit(
        prev,
        "USER_UPDATED",
        `Updated user record ${updates.name || userId} (Role: ${updates.role || "unchanged"})`
      ),
    }));
  };

  const toggleUserStatus = (userId, nextStatus) => {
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
  };

  // Course CRUD & Faculty Assignment
  const saveCourse = (courseData, editingId = null) => {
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
  };

  const deleteCourse = (courseId) => {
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
  };

  const assignCourseToFaculty = (courseId, facultyId, section) => {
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
  };

  // Student Course Add / Drop
  const registerStudentCourse = (studentId, courseId) => {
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
      const creditFee = Number(course?.credits || 1) * Number(tenant.feeStructure.perCreditTuition);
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
  };

  const dropStudentCourse = (studentId, courseId) => {
    setState((prev) => {
      const course = prev.courses.find((c) => c.id === courseId);
      const student = prev.users.find((u) => u.id === studentId);
      const tenant = prev.tenants[prev.activeTenantId];
      const creditRefund = Number(course?.credits || 1) * Number(tenant.feeStructure.perCreditTuition);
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
  };

  // Attendance & Waivers
  const markAttendance = (courseId, date, records) => {
    setState((prev) => {
      const existing = prev.attendanceSessions.find(
        (s) => s.courseId === courseId && s.date === date && s.tenantId === prev.activeTenantId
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
  };

  const grantAttendanceWaiver = (studentId, courseId, reason) => {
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
  };

  // Marks & OBE
  const updateStudentMarks = (enrollmentId, marks) => {
    setState((prev) => ({
      ...prev,
      enrollments: prev.enrollments.map((e) =>
        e.id === enrollmentId ? { ...e, marks: { ...e.marks, ...marks } } : e
      ),
    }));
  };

  const saveCourseMarksAudit = (courseCode) => {
    setState((prev) => ({
      ...prev,
      auditLogs: appendAudit(
        prev,
        "MARKS_PUBLISHED",
        `Updated assessment marks for ${courseCode}`
      ),
    }));
  };

  const updateCoPoMatrix = (courseId, co, po, weight) => {
    setState((prev) => {
      const existing = prev.obeConfigs[courseId] || {
        assessmentCoMap: { quiz: "CO1", assignment: "CO2", midterm: "CO3", final: "CO4" },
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
  };

  const updateAssessmentCoMap = (courseId, component, co) => {
    setState((prev) => {
      const existing = prev.obeConfigs[courseId] || {
        assessmentCoMap: { quiz: "CO1", assignment: "CO2", midterm: "CO3", final: "CO4" },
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
  };

  const updateObeThreshold = (threshold) => {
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
  };

  // Finance & Accounting
  const updateFeeStructure = (feeUpdates) => {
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
  };

  const postInvoiceToStudent = (studentId, { category, description, amount }) => {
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
  };

  const applyScholarshipWaiver = (studentId, { amount, description }) => {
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
  };

  const processStudentPayment = ({
    studentId,
    amount,
    channel,
    walletNumber,
    description,
  }) => {
    const txnId = generateTransactionId(channel);
    const paymentEntry = {
      id: `led-pay-${Date.now()}`,
      tenantId: state.activeTenantId,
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
  };

  const reconcilePayment = (entryId) => {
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
  };

  // Admission Pipeline
  const submitApplicant = (applicant) => {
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
  };

  const advanceAdmissionStage = (applicantId, nextStage, testScore = null) => {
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
                testScore: testScore !== null ? Number(testScore) : a.testScore,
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
  };

  const approveAndEnrollApplicant = (applicantId) => {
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
        semesterLevel: prev.activeTenantId === "dmu" ? "1st Semester" : "Class XI",
        phone: app.phone,
        status: "Active",
        scholarshipPercent: 0,
      };

      // Enroll in up to 2 core courses in that department (or tenant core courses)
      const deptCore = prev.courses.filter(
        (c) =>
          c.tenantId === prev.activeTenantId &&
          c.department === app.department
      );
      const fallbackCore = prev.courses.filter(
        (c) => c.tenantId === prev.activeTenantId && c.isCore
      );
      const targetCourses = (deptCore.length ? deptCore : fallbackCore).slice(0, 2);

      const newEnrollments = targetCourses.map((c, i) => ({
        id: `enr-adm-${Date.now()}-${i}`,
        tenantId: prev.activeTenantId,
        studentId: newStudentId,
        courseId: c.id,
        semester: tenant.activeTerm,
        marks: { quiz: 0, assignment: 0, midterm: 0, final: 0 },
      }));

      const totalCredits = targetCourses.reduce((acc, c) => acc + Number(c.credits || 1), 0);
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
    obeConfigs: state.obeConfigs,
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
