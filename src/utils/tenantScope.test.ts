import test from "node:test";
import assert from "node:assert/strict";
import {
  TENANT_COLLECTIONS,
  assertValidTenantId,
  getTenantDocPath,
  getTenantCollectionPath,
  getTenantRecordPath,
  getUserPrivateContactPath,
  classifyLedgerCollection,
  mergeInvoicesAndTransactions,
  splitLedgerEntries,
  resolveInitialSandboxMode,
  sanitizeMarks,
  sanitizeUserProfilePayload,
  sanitizeCoursePayload,
} from "./tenantScope.js";

test("tenantScope constructs strictly scoped /tenants/{tenantId}/... paths", () => {
  assert.equal(getTenantDocPath("dmu"), "tenants/dmu");
  assert.equal(getTenantCollectionPath("dmu", "users"), "tenants/dmu/users");
  assert.equal(getTenantCollectionPath("dmu", "courses"), "tenants/dmu/courses");
  assert.equal(getTenantCollectionPath("dmu", "enrollments"), "tenants/dmu/enrollments");
  assert.equal(getTenantCollectionPath("dmu", "attendance"), "tenants/dmu/attendance");
  assert.equal(getTenantCollectionPath("dmu", "grades"), "tenants/dmu/grades");
  assert.equal(getTenantCollectionPath("dmu", "obeMappings"), "tenants/dmu/obe_mappings");
  assert.equal(getTenantCollectionPath("dmu", "invoices"), "tenants/dmu/invoices");
  assert.equal(getTenantCollectionPath("dmu", "transactions"), "tenants/dmu/transactions");
  assert.equal(
    getTenantRecordPath("umsc", "courses", "umsc-phy-101"),
    "tenants/umsc/courses/umsc-phy-101"
  );
  assert.equal(
    getUserPrivateContactPath("dmu", "usr-123"),
    "tenants/dmu/users/usr-123/private/contact"
  );
});

test("assertValidTenantId rejects path traversal and invalid tenant IDs", () => {
  assert.throws(() => assertValidTenantId("../admin"), /Invalid tenantId/);
  assert.throws(() => assertValidTenantId("dmu/users"), /Invalid tenantId/);
  assert.throws(() => assertValidTenantId("x"), /Invalid tenantId/);
  assert.throws(() => getTenantCollectionPath("dmu", "unknown_col"), /Unsupported/);
});

test("splitLedgerEntries and mergeInvoicesAndTransactions preserve double-entry balance", () => {
  const entries = [
    { id: "led-2", date: "2026-01-15", type: "CREDIT", category: "Payment", amount: 20000 },
    { id: "led-1", date: "2026-01-10", type: "DEBIT", category: "Tuition", amount: 30000 },
    { id: "led-3", date: "2026-01-11", type: "CREDIT", category: "Scholarship", amount: 10000 },
  ];

  const { invoices, transactions } = splitLedgerEntries(entries);
  assert.equal(invoices.length, 2);
  assert.equal(transactions.length, 1);
  assert.equal(classifyLedgerCollection(entries[0]), TENANT_COLLECTIONS.transactions);
  assert.equal(classifyLedgerCollection(entries[1]), TENANT_COLLECTIONS.invoices);

  const merged = mergeInvoicesAndTransactions(invoices, transactions);
  assert.deepEqual(
    merged.map((m) => m.id),
    ["led-1", "led-3", "led-2"]
  );
});

test("resolveInitialSandboxMode defaults to sandbox when env vars are not configured", () => {
  assert.equal(resolveInitialSandboxMode({ envConfigured: false, storedPreference: null }), true);
  assert.equal(resolveInitialSandboxMode({ envConfigured: false, storedPreference: "live" }), false);
  assert.equal(resolveInitialSandboxMode({ envConfigured: true, storedPreference: null }), false);
  assert.equal(resolveInitialSandboxMode({ envConfigured: true, storedPreference: "sandbox" }), true);
});

test("sanitizers enforce blueprint volumetric bounds and tenant scope", () => {
  const marks = sanitizeMarks({ quiz: 15, assignment: -2, midterm: 28, final: 99 });
  assert.deepEqual(marks, { quiz: 10, assignment: 0, midterm: 28, final: 50 });

  const user = sanitizeUserProfilePayload(
    {
      id: "u-1",
      uid: "u-1",
      tenantId: "umsc",
      role: "superadmin", // invalid role must fall back to student
      name: "  Tanvir Ahmed  ",
      idNumber: "DMU-241-0101",
      status: "Active",
      scholarshipPercent: 150,
    },
    "dmu"
  );
  assert.equal(user.tenantId, "dmu");
  assert.equal(user.role, "student");
  assert.equal(user.name, "Tanvir Ahmed");
  assert.equal(user.scholarshipPercent, 100);

  const course = sanitizeCoursePayload(
    {
      id: "dmu-cse-3101",
      courseCode: "CSE-3101",
      courseName: "Algorithms",
      department: "CSE",
      credits: 20,
    },
    "dmu"
  );
  assert.equal(course.credits, 12);
  assert.equal(course.tenantId, "dmu");
});
