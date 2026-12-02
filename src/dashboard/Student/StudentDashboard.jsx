import React, { useState, useMemo } from "react";
import {
  LayoutDashboard,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  Wallet,
  CheckCircle2,
  XCircle,
  Printer,
  Plus,
  MinusCircle,
} from "lucide-react";
import ERPShell from "../../components/Layout/ERPShell";
import StatusBadge from "../../components/Common/StatusBadge";
import PaymentCheckoutModal from "../../components/Finance/PaymentCheckoutModal";
import {
  PrintableAdmitCard,
  PrintableTranscript,
  PrintableMoneyReceipt,
} from "../../components/Print/PrintableDocuments";
import { useERPStore } from "../../contexts/ERPStoreContext";
import {
  calculateTotalMarks,
  getGradeForMarks,
  computeTranscriptMetrics,
} from "../../utils/academicEngine";
import { evaluateAdmitCardEligibility } from "../../utils/examGatekeeper";
import { formatBDT } from "../../utils/accountingEngine";

const STUDENT_NAV = [
  { id: "overview", label: "Academic Overview", icon: LayoutDashboard },
  { id: "registration", label: "Course Add / Drop", icon: BookOpen },
  { id: "routine", label: "Class Routine", icon: CalendarClock },
  { id: "attendance", label: "Attendance Tracker", icon: ClipboardCheck },
  { id: "transcript", label: "Transcript & CGPA", icon: GraduationCap },
  { id: "admit", label: "Exam Admit Card", icon: ShieldCheck },
  { id: "fees", label: "Fee Portal & Ledger", icon: Wallet },
];

const StudentDashboard = () => {
  const {
    activeTenant,
    activeUser,
    tenantCourses,
    tenantUsers,
    tenantEnrollments,
    tenantPastGrades,
    tenantAttendanceSessions,
    tenantWaivers,
    tenantLedger,
    registerStudentCourse,
    dropStudentCourse,
  } = useERPStore();

  const [activeTab, setActiveTab] = useState("overview");
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [showAdmitPrint, setShowAdmitPrint] = useState(false);
  const [showTranscriptPrint, setShowTranscriptPrint] = useState(false);
  const [receiptToPrint, setReceiptToPrint] = useState(null);
  const [whatIfMarks, setWhatIfMarks] = useState({});

  const student = activeUser;

  const myEnrollments = useMemo(() => {
    if (!student) return [];
    return tenantEnrollments
      .filter((e) => e.studentId === student.id)
      .map((enr) => {
        const course = tenantCourses.find((c) => c.id === enr.courseId);
        const faculty = tenantUsers.find((u) => u.id === course?.facultyId);
        return { enr, course, faculty };
      })
      .filter((r) => Boolean(r.course));
  }, [student, tenantEnrollments, tenantCourses, tenantUsers]);

  const gateStatus = useMemo(() => {
    if (!student) return null;
    return evaluateAdmitCardEligibility({
      studentId: student.id,
      enrollments: tenantEnrollments,
      courses: tenantCourses,
      attendanceSessions: tenantAttendanceSessions,
      attendanceWaivers: tenantWaivers,
      ledgerEntries: tenantLedger,
    });
  }, [
    student,
    tenantEnrollments,
    tenantCourses,
    tenantAttendanceSessions,
    tenantWaivers,
    tenantLedger,
  ]);

  const transcript = useMemo(() => {
    if (!student) return null;
    const past = tenantPastGrades.filter((g) => g.studentId === student.id);
    // Include current term courses as live projected term (using whatIfMarks if overridden)
    const currentTermRecords = myEnrollments.map(({ enr, course }) => {
      const liveTotal =
        typeof whatIfMarks[enr.id] === "number"
          ? whatIfMarks[enr.id]
          : calculateTotalMarks(enr.marks);
      return {
        id: enr.id,
        semester: `${activeTenant.activeTerm} (In-Progress)`,
        semesterOrder: 99,
        courseCode: course.courseCode,
        courseName: course.courseName,
        credits: course.credits,
        totalMarks: liveTotal,
      };
    });

    return computeTranscriptMetrics(
      [...past, ...currentTermRecords],
      activeTenant.gradingScale
    );
  }, [student, tenantPastGrades, myEnrollments, whatIfMarks, activeTenant]);

  const avgAttendance = useMemo(() => {
    if (!gateStatus?.courseChecks.length) return 100;
    const sum = gateStatus.courseChecks.reduce(
      (acc, c) => acc + c.attendancePercent,
      0
    );
    return Number((sum / gateStatus.courseChecks.length).toFixed(1));
  }, [gateStatus]);

  if (!student || !gateStatus || !transcript) return null;

  const availableToAdd = tenantCourses.filter(
    (c) => !myEnrollments.some((m) => m.course.id === c.id)
  );

  const completedCodes = new Set([
    ...tenantPastGrades
      .filter((g) => g.studentId === student.id && g.totalMarks >= 40)
      .map((g) => g.courseCode),
    ...myEnrollments.map((m) => m.course.courseCode),
  ]);

  return (
    <ERPShell navItems={STUDENT_NAV} activeTab={activeTab} onTabChange={setActiveTab}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Student Academic Portal
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {student.name} · <span className="font-mono">{student.idNumber}</span> ·{" "}
              {student.department} · {student.semesterLevel}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge
              status={gateStatus.eligible ? "Cleared" : "Blocked"}
              label={
                gateStatus.eligible
                  ? "Admit Card Cleared"
                  : "Admit Card Blocked"
              }
            />
            {gateStatus.currentBalance > 0 && (
              <button
                type="button"
                onClick={() => setPaymentModalOpen(true)}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap"
              >
                Pay Dues ({formatBDT(gateStatus.currentBalance)})
              </button>
            )}
          </div>
        </div>

        {/* Overview Tab */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <p className="text-xs text-slate-500">
                  Cumulative {activeTenant.mode === "University" ? "CGPA" : "GPA"}
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                  {transcript.cgpa.toFixed(2)}{" "}
                  <span className="text-xs font-normal text-slate-400">
                    / {activeTenant.maxGpa.toFixed(2)}
                  </span>
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <p className="text-xs text-slate-500">Earned / Attempted Credits</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {transcript.earnedCredits}{" "}
                  <span className="text-sm font-normal text-slate-400">
                    / {transcript.attemptedCredits}
                  </span>
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <p className="text-xs text-slate-500">Average Attendance</p>
                <p
                  className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
                    avgAttendance < 75 ? "text-rose-700" : "text-slate-900"
                  }`}
                >
                  {avgAttendance}%
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <p className="text-xs text-slate-500">Ledger Balance</p>
                <p
                  className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
                    gateStatus.currentBalance > 0
                      ? "text-rose-700"
                      : "text-emerald-700"
                  }`}
                >
                  {formatBDT(gateStatus.currentBalance)}
                </p>
              </div>
            </div>

            {/* Actionable Gate Diagnostic Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Active Courses ({myEnrollments.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("registration")}
                    className="text-xs font-medium text-emerald-700 hover:underline"
                  >
                    Manage Add/Drop
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {gateStatus.courseChecks.map((c) => (
                    <div
                      key={c.courseId}
                      className="py-2.5 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-mono font-semibold text-slate-800 mr-2">
                          {c.courseCode}
                        </span>
                        <span className="text-slate-700">{c.courseName}</span>
                      </div>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          c.passed ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {c.attendancePercent}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Exam Clearance Checklist
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("admit")}
                    className="text-xs font-medium text-emerald-700 hover:underline"
                  >
                    Open Admit Card
                  </button>
                </div>
                <div className="space-y-2.5">
                  {gateStatus.diagnosticChecklist.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-2.5 text-xs p-2.5 rounded border border-slate-100 bg-slate-50"
                    >
                      {item.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-semibold text-slate-900">{item.label}</p>
                        <p className="text-slate-600 mt-0.5">{item.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Course Registration / Add-Drop */}
        {activeTab === "registration" && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                Registered Courses — {activeTenant.activeTerm}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border border-slate-200">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Code</th>
                      <th className="px-4 py-2.5">Course Title</th>
                      <th className="px-4 py-2.5 text-right">Credits</th>
                      <th className="px-4 py-2.5">Instructor</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {myEnrollments.map(({ enr, course, faculty }) => (
                      <tr key={enr.id}>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                          {course.courseCode}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {course.courseName}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                          {course.credits}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          {faculty?.name || "TBA"}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => dropStudentCourse(student.id, course.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded hover:bg-rose-100"
                          >
                            <MinusCircle className="w-3.5 h-3.5" />
                            Drop Course
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-900">
                Available Courses to Add (Per-Credit Tuition:{" "}
                <span className="font-mono">
                  {formatBDT(activeTenant.feeStructure.perCreditTuition)}
                </span>
                )
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border border-slate-200">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Code</th>
                      <th className="px-4 py-2.5">Course Title</th>
                      <th className="px-4 py-2.5">Prerequisite</th>
                      <th className="px-4 py-2.5 text-right">Credits</th>
                      <th className="px-4 py-2.5">Schedule</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {availableToAdd.map((course) => {
                      const hasPrereq =
                        !course.prerequisite ||
                        course.prerequisite === "None" ||
                        completedCodes.has(course.prerequisite);
                      return (
                        <tr key={course.id}>
                          <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                            {course.courseCode}
                          </td>
                          <td className="px-4 py-2.5 font-medium text-slate-900">
                            {course.courseName}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs">
                            {course.prerequisite || "None"}{" "}
                            {!hasPrereq && (
                              <span className="text-amber-700 font-sans">
                                (Prereq recommended)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {course.credits}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-600">
                            {course.schedule}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                registerStudentCourse(student.id, course.id)
                              }
                              className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-white bg-emerald-700 rounded hover:bg-emerald-800"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Add Course
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Weekly Class Routine */}
        {activeTab === "routine" && (
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Weekly Class Routine (Sunday – Thursday Academic Week)
              </h2>
              <p className="text-xs text-slate-500">
                Synchronized with your active course registrations
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {["Sun", "Mon", "Tue", "Wed", "Thu"].map((day) => {
                const dayCourses = myEnrollments.filter(({ course }) =>
                  course.schedule?.includes(day)
                );
                return (
                  <div
                    key={day}
                    className="border border-slate-200 rounded-md p-3 bg-slate-50 space-y-2.5"
                  >
                    <h4 className="text-xs font-bold text-slate-900 pb-1.5 border-b border-slate-200">
                      {day === "Sun"
                        ? "Sunday"
                        : day === "Mon"
                        ? "Monday"
                        : day === "Tue"
                        ? "Tuesday"
                        : day === "Wed"
                        ? "Wednesday"
                        : "Thursday"}
                    </h4>
                    {dayCourses.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">
                        No scheduled classes
                      </p>
                    ) : (
                      dayCourses.map(({ course, faculty }) => (
                        <div
                          key={course.id}
                          className="p-2.5 bg-white border border-slate-200 rounded text-xs space-y-1"
                        >
                          <p className="font-mono font-semibold text-emerald-800">
                            {course.courseCode}
                          </p>
                          <p className="font-medium text-slate-900">
                            {course.courseName}
                          </p>
                          <p className="text-slate-500">{course.schedule}</p>
                          <p className="text-slate-500">
                            Room {course.room} · {faculty?.name}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Attendance Tracker */}
        {activeTab === "attendance" && (
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Course Attendance Tracker (75% Exam Eligibility Rule)
              </h2>
              <p className="text-xs text-slate-500">
                Students below 75% require an Admin-approved Medical/Official Waiver
              </p>
            </div>
            <div className="space-y-4">
              {gateStatus.courseChecks.map((c) => (
                <div
                  key={c.courseId}
                  className="p-4 border border-slate-200 rounded-md space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-semibold text-slate-800 mr-2">
                        {c.courseCode}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {c.courseName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                        {c.attendancePercent}% ({c.attendedSessions}/{c.totalSessions})
                      </span>
                      <StatusBadge
                        status={
                          c.waiver ? "Waived" : c.passed ? "Cleared" : "Blocked"
                        }
                        label={
                          c.waiver
                            ? "Waived by Admin"
                            : c.passed
                            ? "Eligible (>=75%)"
                            : "Shortage (<75%)"
                        }
                      />
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        c.passed ? "bg-emerald-600" : "bg-rose-600"
                      }`}
                      style={{ width: `${Math.min(100, c.attendancePercent)}%` }}
                    />
                  </div>
                  {c.waiver && (
                    <p className="text-xs text-teal-800">
                      Waiver Note: {c.waiver.reason} ({c.waiver.grantedAt})
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Transcript & Live SGPA/CGPA Calculator */}
        {activeTab === "transcript" && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg p-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Live Academic Transcript & SGPA / CGPA Calculator
                </h2>
                <p className="text-xs text-slate-500">
                  Adjust active term projected marks below to simulate target CGPA (
                  {activeTenant.mode === "University"
                    ? "UGC 4.00 Scale"
                    : "NCTB 5.00 Scale"}
                  )
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTranscriptPrint(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                Print Official Transcript
              </button>
            </div>

            {/* Interactive What-If Simulator */}
            {myEnrollments.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    What-If Active Semester Marks Simulator
                  </h3>
                  <button
                    type="button"
                    onClick={() => setWhatIfMarks({})}
                    className="text-xs text-emerald-700 font-medium hover:underline"
                  >
                    Reset to Actual Marks
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {myEnrollments.map(({ enr, course }) => {
                    const actual = calculateTotalMarks(enr.marks);
                    const val =
                      typeof whatIfMarks[enr.id] === "number"
                        ? whatIfMarks[enr.id]
                        : actual;
                    const grade = getGradeForMarks(val, activeTenant.gradingScale);
                    return (
                      <div
                        key={enr.id}
                        className="p-3 border border-slate-200 rounded bg-slate-50 space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold">
                            {course.courseCode}
                          </span>
                          <span className="font-mono font-bold text-emerald-800">
                            {val} · {grade.letter} ({grade.point.toFixed(2)})
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={val}
                          onChange={(e) =>
                            setWhatIfMarks((prev) => ({
                              ...prev,
                              [enr.id]: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-emerald-700"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Semester-by-semester breakdown */}
            <div className="space-y-4">
              {transcript.semesters.map((sem) => (
                <div
                  key={sem.semester}
                  className="bg-white border border-slate-200 rounded-lg overflow-hidden"
                >
                  <div className="flex items-center justify-between px-5 py-3 bg-slate-50 border-b border-slate-200">
                    <span className="text-sm font-semibold text-slate-900">
                      {sem.semester}
                    </span>
                    <span className="text-xs font-mono tabular-nums font-semibold text-slate-800">
                      SGPA: {sem.sgpa.toFixed(2)} · Earned: {sem.earnedCredits}/
                      {sem.attemptedCredits} Credits
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-white border-b border-slate-200 text-xs text-slate-500">
                        <tr>
                          <th className="px-4 py-2">Code</th>
                          <th className="px-4 py-2">Course</th>
                          <th className="px-4 py-2 text-right">Credits</th>
                          <th className="px-4 py-2 text-right">Marks</th>
                          <th className="px-4 py-2 text-center">Grade</th>
                          <th className="px-4 py-2 text-right">Grade Point</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sem.courses.map((c, idx) => (
                          <tr key={`${c.courseCode}-${idx}`}>
                            <td className="px-4 py-2 font-mono text-xs">
                              {c.courseCode}
                            </td>
                            <td className="px-4 py-2">{c.courseName}</td>
                            <td className="px-4 py-2 text-right font-mono tabular-nums">
                              {c.credits}
                            </td>
                            <td className="px-4 py-2 text-right font-mono tabular-nums">
                              {c.totalMarks}
                            </td>
                            <td className="px-4 py-2 text-center font-semibold">
                              <span
                                className={
                                  c.isFailed ? "text-rose-700" : "text-slate-900"
                                }
                              >
                                {c.letterGrade}
                              </span>
                            </td>
                            <td className="px-4 py-2 text-right font-mono tabular-nums">
                              {c.gradePoint.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Exam Admit Card Gatekeeper */}
        {activeTab === "admit" && (
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Examination Admit Card Gatekeeper
                </h2>
                <p className="text-xs text-slate-500">
                  Requires &ge; 75% course attendance (or Admin waiver) AND ৳0
                  outstanding ledger balance
                </p>
              </div>
              <StatusBadge
                status={gateStatus.eligible ? "Cleared" : "Blocked"}
                label={
                  gateStatus.eligible
                    ? "Cleared for Issuance"
                    : "Clearance Blocked"
                }
              />
            </div>

            <div className="space-y-3">
              {gateStatus.diagnosticChecklist.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-start justify-between gap-4 p-4 border rounded-md ${
                    item.passed
                      ? "bg-emerald-50/50 border-emerald-200"
                      : "bg-rose-50/60 border-rose-200"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {item.passed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">
                        {item.label}
                      </h4>
                      <p className="text-xs text-slate-700 mt-1">{item.detail}</p>
                    </div>
                  </div>
                  {item.id === "finance" && !item.passed && (
                    <button
                      type="button"
                      onClick={() => setPaymentModalOpen(true)}
                      className="px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap shrink-0"
                    >
                      Pay {formatBDT(gateStatus.currentBalance)} Now
                    </button>
                  )}
                </div>
              ))}
            </div>

            {gateStatus.eligible ? (
              <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-xs text-slate-700">
                  All examination eligibility rules satisfied for{" "}
                  <strong>{activeTenant.activeTerm}</strong>.
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdmitPrint(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap"
                >
                  <Printer className="w-4 h-4" />
                  Generate Printable Admit Card
                </button>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-600">
                Admit Card generation is locked until all diagnostic checks pass.
                {!gateStatus.attendancePassed &&
                  " For attendance shortages, switch to the Institution Admin portal → Faculty & Waivers to grant a Medical Waiver, or mark Present in the Teacher portal."}
              </div>
            )}
          </div>
        )}

        {/* Fee Portal & Double-Entry Ledger */}
        {activeTab === "fees" && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <p className="text-xs text-slate-500">Total Billed (DEBIT)</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {formatBDT(gateStatus.ledgerSummary.totalDebits)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <p className="text-xs text-slate-500">Total Paid</p>
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                  {formatBDT(gateStatus.ledgerSummary.totalPayments)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <p className="text-xs text-slate-500">Waivers & Scholarships</p>
                <p className="text-xl font-bold font-mono tabular-nums text-teal-700 mt-1">
                  {formatBDT(gateStatus.ledgerSummary.totalWaivers)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500">Current Balance</p>
                  <p
                    className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                      gateStatus.currentBalance > 0
                        ? "text-rose-700"
                        : "text-emerald-700"
                    }`}
                  >
                    {formatBDT(gateStatus.currentBalance)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPaymentModalOpen(true)}
                  className="px-3 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap"
                >
                  Pay Online
                </button>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Double-Entry Student Financial Ledger
                </h3>
                <StatusBadge status={gateStatus.ledgerSummary.status} />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-white border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Reference</th>
                      <th className="px-4 py-2.5">Particulars</th>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                      <th className="px-4 py-2.5 text-right">Running Balance</th>
                      <th className="px-4 py-2.5 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {gateStatus.ledgerSummary.entries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {entry.date}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-800 whitespace-nowrap">
                          {entry.referenceId}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-800">
                          {entry.description}
                          <span className="text-slate-400 ml-1">
                            ({entry.channel})
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={entry.type} />
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">
                          {formatBDT(entry.amount)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
                          {formatBDT(entry.runningBalance)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {entry.type === "CREDIT" &&
                          entry.category === "Payment" ? (
                            <button
                              type="button"
                              onClick={() => setReceiptToPrint(entry)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                            >
                              <Printer className="w-3 h-3" />
                              Receipt
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <PaymentCheckoutModal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        student={student}
        defaultAmount={gateStatus.currentBalance}
        onPrintReceipt={(entry) => setReceiptToPrint(entry)}
      />

      {showAdmitPrint && (
        <PrintableAdmitCard
          tenant={activeTenant}
          student={student}
          courseChecks={gateStatus.courseChecks}
          onClose={() => setShowAdmitPrint(false)}
        />
      )}

      {showTranscriptPrint && (
        <PrintableTranscript
          tenant={activeTenant}
          student={student}
          transcript={transcript}
          onClose={() => setShowTranscriptPrint(false)}
        />
      )}

      {receiptToPrint && (
        <PrintableMoneyReceipt
          tenant={activeTenant}
          student={student}
          receipt={receiptToPrint}
          currentBalance={gateStatus.currentBalance}
          onClose={() => setReceiptToPrint(null)}
        />
      )}
    </ERPShell>
  );
};

export default StudentDashboard;
