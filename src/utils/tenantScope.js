/**
 * Tenant Isolation & Firestore Collection Path Utilities
 * Enforces strict /tenants/{tenantId}/... scoping and payload sanitization.
 */

export const TENANT_ID_PATTERN = /^[a-zA-Z0-9_-]{2,64}$/;
export const DOC_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export const TENANT_COLLECTIONS = {
  users: "users",
  courses: "courses",
  enrollments: "enrollments",
  attendance: "attendance",
  attendanceWaivers: "attendance_waivers",
  grades: "grades",
  obeMappings: "obe_mappings",
  invoices: "invoices",
  transactions: "transactions",
  admissions: "admissions",
  notices: "notices",
  leaveRequests: "leave_requests",
  expenses: "expenses",
  auditLogs: "audit_logs",
};

export const assertValidTenantId = (tenantId) => {
  if (typeof tenantId !== "string" || !TENANT_ID_PATTERN.test(tenantId)) {
    throw new Error(`Invalid tenantId: "${String(tenantId)}"`);
  }
  return tenantId;
};

export const assertValidDocId = (docId, label = "docId") => {
  if (typeof docId !== "string" || !DOC_ID_PATTERN.test(docId)) {
    throw new Error(`Invalid ${label}: "${String(docId)}"`);
  }
  return docId;
};

export const getTenantDocPath = (tenantId) => {
  const safeTenant = assertValidTenantId(tenantId);
  return `tenants/${safeTenant}`;
};

export const getTenantCollectionPath = (tenantId, collectionKey) => {
  const safeTenant = assertValidTenantId(tenantId);
  const resolved = TENANT_COLLECTIONS[collectionKey] || collectionKey;
  if (!Object.values(TENANT_COLLECTIONS).includes(resolved)) {
    throw new Error(`Unsupported tenant subcollection: "${String(collectionKey)}"`);
  }
  return `tenants/${safeTenant}/${resolved}`;
};

export const getTenantRecordPath = (tenantId, collectionKey, docId) => {
  const base = getTenantCollectionPath(tenantId, collectionKey);
  const safeDoc = assertValidDocId(docId);
  return `${base}/${safeDoc}`;
};

export const getUserPrivateContactPath = (tenantId, userId) => {
  const safeTenant = assertValidTenantId(tenantId);
  const safeUser = assertValidDocId(userId, "userId");
  return `tenants/${safeTenant}/users/${safeUser}/private/contact`;
};

/**
 * Classifies a ledger entry into either `invoices` (DEBITs & Scholarship/Waiver credits)
 * or `transactions` (Payment gateway / Bank Challan CREDITs).
 */
export const classifyLedgerCollection = (entry) => {
  if (entry?.type === "CREDIT" && entry?.category === "Payment") {
    return TENANT_COLLECTIONS.transactions;
  }
  return TENANT_COLLECTIONS.invoices;
};

/**
 * Merges tenant-scoped invoices and payment transactions into a unified ledger array.
 */
export const mergeInvoicesAndTransactions = (invoices = [], transactions = []) => {
  return [...invoices, ...transactions].sort(
    (a, b) => new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime()
  );
};

/**
 * Splits a unified ledgerEntries array into tenant-scoped invoices & transactions arrays.
 */
export const splitLedgerEntries = (ledgerEntries = []) => {
  const invoices = [];
  const transactions = [];
  ledgerEntries.forEach((entry) => {
    if (classifyLedgerCollection(entry) === TENANT_COLLECTIONS.transactions) {
      transactions.push(entry);
    } else {
      invoices.push(entry);
    }
  });
  return { invoices, transactions };
};

/**
 * Resolves whether the app should start in Demo Sandbox Mode.
 * When VITE_FIREBASE_* env vars are not configured, defaults to Demo Sandbox Mode
 * unless the user explicitly opted into Firebase Live Mode ("live").
 */
export const resolveInitialSandboxMode = ({ envConfigured, storedPreference }) => {
  if (storedPreference === "sandbox") return true;
  if (storedPreference === "live") return false;
  return !envConfigured;
};

/**
 * Truncates and clamps strings to adhere to firebase-blueprint.json maxLength limits.
 */
export const clampString = (val, maxLen, fallback = "") => {
  const str = typeof val === "string" ? val.trim() : String(val ?? fallback).trim();
  return str.slice(0, maxLen);
};

export const sanitizeMarks = (marks = {}) => {
  if (
    marks.markFormat === "cq_mcq" ||
    marks.cq !== undefined ||
    marks.mcq !== undefined ||
    marks.practical !== undefined
  ) {
    return {
      markFormat: "cq_mcq",
      cq: Math.max(0, Math.min(70, Number(marks.cq || 0))),
      mcq: Math.max(0, Math.min(30, Number(marks.mcq || 0))),
      practical: Math.max(0, Math.min(25, Number(marks.practical || 0))),
    };
  }
  return {
    quiz: Math.max(0, Math.min(10, Number(marks.quiz || 0))),
    assignment: Math.max(0, Math.min(10, Number(marks.assignment || 0))),
    midterm: Math.max(0, Math.min(30, Number(marks.midterm || 0))),
    final: Math.max(0, Math.min(50, Number(marks.final || 0))),
  };
};

export const sanitizeUserProfilePayload = (user, tenantId) => {
  const safeTenant = assertValidTenantId(tenantId);
  const safeId = assertValidDocId(user.id, "user.id");
  const uid = assertValidDocId(user.uid || user.id, "user.uid");
  const payload = {
    id: safeId,
    uid,
    tenantId: safeTenant,
    role: ["admin", "teacher", "student", "accounts", "iqac"].includes(user.role)
      ? user.role
      : "student",
    name: clampString(user.name, 120, "User"),
    idNumber: clampString(user.idNumber, 64, safeId),
    department: clampString(user.department, 80, "General"),
    status: ["Active", "Pending", "Probation", "Suspended"].includes(user.status)
      ? user.status
      : "Active",
    scholarshipPercent: Math.max(0, Math.min(100, Number(user.scholarshipPercent || 0))),
  };
  if (user.designation) payload.designation = clampString(user.designation, 100);
  if (user.batch) payload.batch = clampString(user.batch, 60);
  if (user.semesterLevel) payload.semesterLevel = clampString(user.semesterLevel, 60);
  return payload;
};

export const sanitizeCoursePayload = (course, tenantId) => {
  const safeTenant = assertValidTenantId(tenantId);
  const safeId = assertValidDocId(course.id, "course.id");
  return {
    id: safeId,
    tenantId: safeTenant,
    courseCode: clampString(course.courseCode, 32, "COURSE-101"),
    courseName: clampString(course.courseName, 160, "Untitled Course"),
    department: clampString(course.department, 80, "General"),
    credits: Math.max(0.5, Math.min(12, Number(course.credits || 3))),
    prerequisite: clampString(course.prerequisite || "None", 64, "None"),
    semester: clampString(course.semester, 80, "Spring 2026"),
    section: clampString(course.section || "A", 16, "A"),
    facultyId: clampString(course.facultyId || "", 128),
    facultyUid: clampString(course.facultyUid || course.facultyId || "", 128),
    facultyName: clampString(course.facultyName || "", 120),
    schedule: clampString(course.schedule || "", 120),
    room: clampString(course.room || "", 60),
    capacity: Math.max(1, Math.min(500, Number(course.capacity || 45))),
    isCore: Boolean(course.isCore),
    isOptional: Boolean(course.isOptional),
  };
};

export const sanitizeNoticePayload = (notice, tenantId) => {
  const safeTenant = assertValidTenantId(tenantId);
  const safeId = assertValidDocId(notice.id, "notice.id");
  return {
    id: safeId,
    tenantId: safeTenant,
    title: clampString(notice.title, 160, "Institutional Notice"),
    body: clampString(notice.body, 2000, ""),
    category: ["Academic", "Exam", "Finance", "Holiday", "General"].includes(notice.category)
      ? notice.category
      : "General",
    targetRole: ["all", "student", "teacher", "accounts"].includes(notice.targetRole)
      ? notice.targetRole
      : "all",
    urgent: Boolean(notice.urgent),
    publishedAt: clampString(notice.publishedAt || new Date().toISOString().slice(0, 10), 32),
    authorName: clampString(notice.authorName || "Administration", 120),
  };
};

export const sanitizeLeaveRequestPayload = (leave, tenantId) => {
  const safeTenant = assertValidTenantId(tenantId);
  const safeId = assertValidDocId(leave.id, "leave.id");
  return {
    id: safeId,
    tenantId: safeTenant,
    applicantId: clampString(leave.applicantId, 128, ""),
    applicantUid: clampString(leave.applicantUid || leave.applicantId || "", 128),
    applicantName: clampString(leave.applicantName, 120, "Applicant"),
    applicantRole: ["student", "teacher"].includes(leave.applicantRole)
      ? leave.applicantRole
      : "student",
    courseId: clampString(leave.courseId || "", 128),
    startDate: clampString(leave.startDate, 32, ""),
    endDate: clampString(leave.endDate || leave.startDate, 32, ""),
    reason: clampString(leave.reason, 500, ""),
    status: ["Pending", "Approved", "Rejected"].includes(leave.status) ? leave.status : "Pending",
    reviewedBy: clampString(leave.reviewedBy || "", 120),
  };
};

export const sanitizeExpensePayload = (expense, tenantId) => {
  const safeTenant = assertValidTenantId(tenantId);
  const safeId = assertValidDocId(expense.id, "expense.id");
  return {
    id: safeId,
    tenantId: safeTenant,
    date: clampString(expense.date || new Date().toISOString().slice(0, 10), 32),
    category: clampString(expense.category || "Operations", 80),
    description: clampString(expense.description || "", 240),
    amount: Math.max(0, Math.min(100000000, Number(expense.amount || 0))),
    channel: clampString(expense.channel || "Cash Counter", 64),
    voucherRef: clampString(expense.voucherRef || "", 64),
    recordedBy: clampString(expense.recordedBy || "Accounts", 120),
  };
};
