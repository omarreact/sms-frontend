import test from "node:test";
import assert from "node:assert/strict";
import {
  computeCourseAttendancePercent,
  evaluateAdmitCardEligibility,
} from "./examGatekeeper.js";

test("computeCourseAttendancePercent does not false-pass when zero sessions exist", () => {
  const stats = computeCourseAttendancePercent([], "stu-1");
  assert.equal(stats.hasRecordedSessions, false);
  assert.equal(stats.percent, 0);
  assert.equal(stats.total, 0);
  assert.equal(stats.status, "No Classes Recorded");
});

test("computeCourseAttendancePercent counts missing student records in denominator", () => {
  const sessions = [
    { id: "s1", date: "2026-02-01", records: { "stu-1": "Present" } },
    { id: "s2", date: "2026-02-03", records: { "stu-other": "Present" } }, // stu-1 missing!
    { id: "s3", date: "2026-02-05", records: { "stu-1": "Late" } }, // 0.5
    { id: "s4", date: "2026-02-07", records: { "stu-1": "Present" } },
  ];
  const stats = computeCourseAttendancePercent(sessions, "stu-1");
  assert.equal(stats.hasRecordedSessions, true);
  assert.equal(stats.total, 4);
  assert.equal(stats.missingCount, 1);
  // (1 + 0 + 0.5 + 1) / 4 = 2.5 / 4 = 62.5%
  assert.equal(stats.percent, 62.5);
});

test("computeCourseAttendancePercent grants excused attendance credit on approved leave dates", () => {
  const sessions = [
    { id: "s1", date: "2026-02-01", records: { "stu-1": "Present" } },
    { id: "s2", date: "2026-02-03", records: { "stu-1": "Absent" } },
    { id: "s3", date: "2026-02-05", records: { "stu-1": "Absent" } },
    { id: "s4", date: "2026-02-07", records: { "stu-1": "Present" } },
  ];
  const approvedLeaves = [
    {
      id: "lv-1",
      applicantId: "stu-1",
      startDate: "2026-02-02",
      endDate: "2026-02-04",
      status: "Approved",
    },
  ];
  const stats = computeCourseAttendancePercent(sessions, "stu-1", approvedLeaves);
  assert.equal(stats.excusedCount, 1);
  assert.equal(stats.percent, 75);
});

test("evaluateAdmitCardEligibility blocks unrecorded courses unless waiver exists and respects threshold", () => {
  const baseInput = {
    studentId: "stu-1",
    enrollments: [{ id: "e1", studentId: "stu-1", courseId: "c1" }],
    courses: [{ id: "c1", courseCode: "CSE-101", courseName: "Intro", credits: 3 }],
    attendanceSessions: [],
    attendanceWaivers: [],
    ledgerEntries: [
      { id: "l1", studentId: "stu-1", date: "2026-01-01", type: "DEBIT", category: "Tuition", amount: 5000 },
      { id: "l2", studentId: "stu-1", date: "2026-01-02", type: "CREDIT", category: "Payment", amount: 5000, reconciled: true },
    ],
  };

  const unrecordedResult = evaluateAdmitCardEligibility(baseInput);
  assert.equal(unrecordedResult.eligible, false);
  assert.equal(unrecordedResult.attendancePassed, false);

  const customThresholdResult = evaluateAdmitCardEligibility({
    ...baseInput,
    attendanceSessions: [
      { id: "s1", courseId: "c1", date: "2026-02-01", records: { "stu-1": "Present" } },
      { id: "s2", courseId: "c1", date: "2026-02-02", records: { "stu-1": "Present" } },
      { id: "s3", courseId: "c1", date: "2026-02-03", records: { "stu-1": "Present" } },
      { id: "s4", courseId: "c1", date: "2026-02-04", records: { "stu-1": "Absent" } },
      { id: "s5", courseId: "c1", date: "2026-02-05", records: { "stu-1": "Absent" } }, // 60%
    ],
    attendanceThreshold: 60,
  });
  assert.equal(customThresholdResult.eligible, true);
});
