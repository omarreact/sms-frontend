/**
 * Examination & Admit Card Gatekeeper (State Machine)
 * Evaluates real-time clearance rules:
 * 1. Attendance Gate: Every active enrolled course must have recorded sessions AND meet
 *    the configured threshold (default >= 75%), unless Admin granted a Medical/Official Waiver.
 *    Approved Leave dates count as excused attendance for sessions on those dates.
 * 2. Financial Gate: Student settled ledger balance (Total Billed - Verified Credits) <= 0 BDT.
 */

import { computeStudentLedgerSummary } from "./accountingEngine";

export const ATTENDANCE_THRESHOLD = 75;

const isDateInLeaveRange = (dateStr, leave) => {
  if (!dateStr || !leave) return false;
  const start = leave.startDate || leave.date;
  const end = leave.endDate || start;
  if (!start) return false;
  return dateStr >= start && dateStr <= end;
};

export const computeCourseAttendancePercent = (
  sessions = [],
  studentId,
  approvedLeaves = [],
  courseId = null
) => {
  if (!sessions.length) {
    return {
      percent: 0,
      attended: 0,
      total: 0,
      missingCount: 0,
      excusedCount: 0,
      hasRecordedSessions: false,
      status: "No Classes Recorded",
    };
  }

  const studentLeaves = (approvedLeaves || []).filter(
    (l) =>
      l.status === "Approved" &&
      l.applicantId === studentId &&
      (!l.courseId || !courseId || l.courseId === courseId)
  );

  let total = sessions.length;
  let attendedPoints = 0;
  let missingCount = 0;
  let excusedCount = 0;

  sessions.forEach((session) => {
    const status = session.records?.[studentId];
    const excused = studentLeaves.some((leave) => isDateInLeaveRange(session.date, leave));

    if (status === "Present") {
      attendedPoints += 1;
    } else if (status === "Late") {
      attendedPoints += 0.5;
    } else if (status === "Absent") {
      if (excused) {
        attendedPoints += 1;
        excusedCount += 1;
      }
    } else {
      // Missing student record in an existing session MUST still count in the denominator
      missingCount += 1;
      if (excused) {
        attendedPoints += 1;
        excusedCount += 1;
      }
    }
  });

  const percent = total > 0 ? Number(((attendedPoints / total) * 100).toFixed(1)) : 0;
  let status = "Recorded";
  if (missingCount === total && excusedCount === 0) {
    status = "Unrecorded";
  }

  return {
    percent,
    attended: attendedPoints,
    total,
    missingCount,
    excusedCount,
    hasRecordedSessions: true,
    status,
  };
};

export const evaluateAdmitCardEligibility = ({
  studentId,
  enrollments = [],
  courses = [],
  attendanceSessions = [],
  attendanceWaivers = [],
  ledgerEntries = [],
  attendanceThreshold = ATTENDANCE_THRESHOLD,
  approvedLeaves = [],
}) => {
  const threshold =
    Number(attendanceThreshold) > 0 ? Number(attendanceThreshold) : ATTENDANCE_THRESHOLD;
  const studentEnrollments = enrollments.filter((e) => e.studentId === studentId);
  const studentWaivers = attendanceWaivers.filter((w) => w.studentId === studentId);

  const courseChecks = studentEnrollments.map((enr) => {
    const course = courses.find((c) => c.id === enr.courseId);
    const courseSessions = attendanceSessions.filter((s) => s.courseId === enr.courseId);
    const stats = computeCourseAttendancePercent(
      courseSessions,
      studentId,
      approvedLeaves,
      enr.courseId
    );
    const waiver = studentWaivers.find((w) => w.courseId === enr.courseId);
    const isAttendanceMet =
      Boolean(waiver) || (stats.hasRecordedSessions && stats.percent >= threshold);

    return {
      courseId: enr.courseId,
      courseCode: course?.courseCode || enr.courseId,
      courseName: course?.courseName || "Course",
      credits: course?.credits || 3,
      attendancePercent: stats.percent,
      attendedSessions: stats.attended,
      totalSessions: stats.total,
      missingCount: stats.missingCount,
      excusedCount: stats.excusedCount,
      hasRecordedSessions: stats.hasRecordedSessions,
      attendanceStatus: stats.status,
      waiver: waiver || null,
      passed: isAttendanceMet,
    };
  });

  const blockedCourses = courseChecks.filter((c) => !c.passed);
  const unrecordedCourses = courseChecks.filter((c) => !c.hasRecordedSessions && !c.waiver);
  const attendancePassed = studentEnrollments.length > 0 && blockedCourses.length === 0;

  const ledgerSummary = computeStudentLedgerSummary(ledgerEntries, studentId);
  const financePassed = ledgerSummary.currentBalance <= 0;

  const eligible = attendancePassed && financePassed && studentEnrollments.length > 0;

  const blockedDetailParts = [];
  const lowAttendance = blockedCourses.filter((c) => c.hasRecordedSessions);
  if (lowAttendance.length > 0) {
    blockedDetailParts.push(
      `${lowAttendance.length} course(s) below ${threshold}%: ${lowAttendance
        .map((c) => `${c.courseCode} (${c.attendancePercent}%)`)
        .join(", ")}`
    );
  }
  if (unrecordedCourses.length > 0) {
    blockedDetailParts.push(
      `${unrecordedCourses.length} course(s) have no attendance sessions recorded yet: ${unrecordedCourses
        .map((c) => c.courseCode)
        .join(", ")}`
    );
  }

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
      label: `Minimum ${threshold}% Attendance Threshold`,
      passed: attendancePassed,
      detail: attendancePassed
        ? `All registered courses meet the ${threshold}% requirement or hold an approved waiver`
        : blockedDetailParts.join(" · ") || `Attendance below ${threshold}%`,
    },
    {
      id: "finance",
      label: "Zero Outstanding Tuition & Fee Balance",
      passed: financePassed,
      detail: financePassed
        ? "Student financial ledger is cleared (Balance: ৳0)"
        : ledgerSummary.pendingPayments > 0
        ? `৳${ledgerSummary.currentBalance.toLocaleString()} due (৳${ledgerSummary.pendingPayments.toLocaleString()} awaiting Accounts verification)`
        : `Outstanding dues of ৳${ledgerSummary.currentBalance.toLocaleString()} must be settled before admit card issuance`,
    },
  ];

  return {
    eligible,
    attendancePassed,
    financePassed,
    attendanceThreshold: threshold,
    currentBalance: ledgerSummary.currentBalance,
    pendingPayments: ledgerSummary.pendingPayments,
    ledgerSummary,
    courseChecks,
    blockedCourses,
    diagnosticChecklist,
  };
};
