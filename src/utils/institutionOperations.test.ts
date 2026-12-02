import test from "node:test";
import assert from "node:assert/strict";
import {
  parseScheduleString,
  detectRoutineConflicts,
  exportRowsToCsv,
  parseCsvText,
  parseBulkImportRows,
  CSV_TEMPLATES,
  createTenantBackupPayload,
  validateTenantBackupPayload,
} from "./institutionOperations.js";

test("parseScheduleString and detectRoutineConflicts catch teacher, room, and section clashes", () => {
  const slots = parseScheduleString("Sun/Tue 09:30-11:00");
  assert.equal(slots.length, 2);
  assert.equal(slots[0].day, "Sun");
  assert.equal(slots[0].startMin, 570);

  const courses = [
    {
      id: "c1",
      courseCode: "CSE-3101",
      facultyId: "f1",
      facultyName: "Dr. Kamrul",
      room: "AB-402",
      department: "CSE",
      semester: "Spring 2026",
      section: "A",
      schedule: "Sun/Tue 09:30-11:00",
    },
    {
      id: "c2",
      courseCode: "CSE-4101",
      facultyId: "f1",
      facultyName: "Dr. Kamrul",
      room: "AB-402",
      department: "CSE",
      semester: "Spring 2026",
      section: "A",
      schedule: "Tue/Thu 10:00-11:30",
    },
  ];

  const report = detectRoutineConflicts(courses);
  assert.equal(report.hasConflicts, true);
  assert.equal(report.conflicts.length, 3);
});

test("CSV export/parse and bulk import validation work cleanly", () => {
  const csv = exportRowsToCsv(["name", "note"], [{ name: "A, B", note: 'Hello "World"' }]);
  const parsed = parseCsvText(csv);
  assert.equal(parsed.records[0].name, "A, B");
  assert.equal(parsed.records[0].note, 'Hello "World"');

  const bulk = parseBulkImportRows("students", CSV_TEMPLATES.students, "dmu");
  assert.equal(bulk.errors.length, 0);
  assert.equal(bulk.validRows.length, 2);
  assert.equal(bulk.validRows[0].tenantId, "dmu");
});

test("createTenantBackupPayload and validateTenantBackupPayload isolate tenant scope", () => {
  const payload = createTenantBackupPayload("dmu", {
    tenants: [{ id: "dmu", name: "DMU" }, { id: "gmhs", name: "GMHS" }],
    users: [{ id: "u1", tenantId: "dmu" }, { id: "u2", tenantId: "gmhs" }],
    courses: [{ id: "c1", tenantId: "dmu" }],
    enrollments: [],
    ledgerEntries: [],
    obeConfigs: { c1: { coPoMatrix: {} }, c2: { coPoMatrix: {} } },
  });
  assert.equal(payload.data.users.length, 1);
  assert.deepEqual(Object.keys(payload.data.obeConfigs), ["c1"]);

  const good = validateTenantBackupPayload(JSON.stringify(payload), "dmu");
  assert.equal(good.valid, true);

  const wrongTenant = validateTenantBackupPayload(JSON.stringify(payload), "gmhs");
  assert.equal(wrongTenant.valid, false);
});
