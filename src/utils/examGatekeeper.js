/**
 * Examination & Admit Card Gatekeeper (State Machine)
 * Evaluates real-time clearance rules:
 * 1. Attendance Gate: Every active enrolled course >= 75% (unless Admin granted Medical/Official Waiver)
 * 2. Financial Gate: Student ledger balance (Total Billed - Total Paid - Waivers) <= 0 BDT
 */

import { computeStudentLedgerSummary } from "./accountingEngine";

export const ATTENDANCE_THRESHOLD = 75;

export const computeCourseAttendancePercent = (sessions = [], studentId) => {
  if (!sessions.length) return { percent: 100, attended: 0, total: 0 };
  let total = 0;
  let attendedPoints = 0;

  sessions.forEach((session) => {
    const status = session.records?.[studentId];
    if (status) {
      total += 1;
      if (status === "Present") attendedPoints += 1;
      else if (status === "Late") attendedPoints += 0.5;
    }
  });

  if (total === 0) return { percent: 100, attended: 0, total: 0 };
  return {
    percent: Number(((attendedPoints / total) * 100).toFixed(1)),
    attended: attendedPoints,
    total,
  };
};

export const evaluateAdmitCardEligibility = ({
  studentId,
  enrollments = [],
  courses = [],
  attendanceSessions = [],
  attendanceWaivers = [],
  ledgerEntries = [],
}) => {
  const studentEnrollments = enrollments.filter((e) => e.studentId === studentId);
  const studentWaivers = attendanceWaivers.filter((w) => w.studentId === studentId);

  const courseChecks = studentEnrollments.map((enr) => {
    const course = courses.find((c) => c.id === enr.courseId);
    const courseSessions = attendanceSessions.filter((s) => s.courseId === enr.courseId);
    const stats = computeCourseAttendancePercent(courseSessions, studentId);
    const waiver = studentWaivers.find((w) => w.courseId === enr.courseId);
    const isAttendanceMet = stats.percent >= ATTENDANCE_THRESHOLD || Boolean(waiver);

    return {
      courseId: enr.courseId,
      courseCode: course?.courseCode || enr.courseId,
      courseName: course?.courseName || "Course",
      credits: course?.credits || 3,
      attendancePercent: stats.percent,
      attendedSessions: stats.attended,
      totalSessions: stats.total,
      waiver: waiver || null,
      passed: isAttendanceMet,
    };
  });

  const blockedCourses = courseChecks.filter((c) => !c.passed);
  const attendancePassed = studentEnrollments.length > 0 && blockedCourses.length === 0;

  const ledgerSummary = computeStudentLedgerSummary(ledgerEntries, studentId);
  const financePassed = ledgerSummary.currentBalance <= 0;

  const eligible = attendancePassed && financePassed && studentEnrollments.length > 0;

  const diagnosticChecklist = [
    {
      id: "enrollment",
      label: "Active Course Registration",
      passed: studentEnrollments.length > 0,
      detail:
        studentEnrollments.length > 0
          ? `${studentEnrollments.length} active course(s) registered for current term`
          : "No active courses registered for the current exam term",
    },
    {
      id: "attendance",
      label: `Minimum ${ATTENDANCE_THRESHOLD}% Attendance Threshold`,
      passed: attendancePassed,
      detail: attendancePassed
        ? "All registered courses meet the 75% requirement or hold an approved waiver"
        : `${blockedCourses.length} course(s) below 75% attendance: ${blockedCourses
            .map((c) => `${c.courseCode} (${c.attendancePercent}%)`)
            .join(", ")}`,
    },
    {
      id: "finance",
      label: "Zero Outstanding Tuition & Fee Balance",
      passed: financePassed,
      detail: financePassed
        ? "Student financial ledger is cleared (Balance: ৳0)"
        : `Outstanding dues of ৳${ledgerSummary.currentBalance.toLocaleString()} must be settled before admit card issuance`,
    },
  ];

  return {
    eligible,
    attendancePassed,
    financePassed,
    currentBalance: ledgerSummary.currentBalance,
    ledgerSummary,
    courseChecks,
    blockedCourses,
    diagnosticChecklist,
  };
};
