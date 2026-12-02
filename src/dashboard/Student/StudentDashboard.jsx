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
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Megaphone,
} from "lucide-react";
import ERPShell from "../../components/Layout/ERPShell";
import StatusBadge from "../../components/Common/StatusBadge";
import PaymentCheckoutModal from "../../components/Finance/PaymentCheckoutModal";
import ClassRoutineBoard from "../../components/Academics/ClassRoutineBoard";
import NoticesAndLeaves from "../../components/Operations/NoticesAndLeaves";
import {
  PrintableAdmitCard,
  PrintableTranscript,
  PrintableMoneyReceipt,
} from "../../components/Print/PrintableDocuments";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";
import {
  calculateTotalMarks,
  getGradeForMarks,
  computeTranscriptMetrics,
} from "../../utils/academicEngine";
import { evaluateAdmitCardEligibility } from "../../utils/examGatekeeper";
import { formatBDT } from "../../utils/accountingEngine";
import { getPortalDomainVocabulary } from "../../utils/portalConfig";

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
    tenantLeaveRequests = [],
    registerStudentCourse,
    dropStudentCourse,
    toggleEnrollmentOptional,
  } = useERPStore();
  const { addToast } = useUI();

  const [activeTab, setActiveTab] = useState("overview");
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [showAdmitPrint, setShowAdmitPrint] = useState(false);
  const [showTranscriptPrint, setShowTranscriptPrint] = useState(false);
  const [receiptToPrint, setReceiptToPrint] = useState(null);
  const [whatIfMarks, setWhatIfMarks] = useState({});
  const [attendanceExpanded, setAttendanceExpanded] = useState(true);

  const vocab = useMemo(
    () => getPortalDomainVocabulary(activeTenant),
    [activeTenant]
  );

  const studentNav = useMemo(
    () => [
      { id: "overview", label: "Academic Overview", icon: LayoutDashboard, group: "overview" },
      { id: "registration", label: `${vocab.courseLabel} Add / Drop`, icon: BookOpen, group: "academics" },
      { id: "routine", label: "Class Routine", icon: CalendarClock, group: "academics" },
      { id: "attendance", label: "Attendance Tracker", icon: ClipboardCheck, group: "academics" },
      { id: "transcript", label: vocab.transcriptNavLabel, icon: GraduationCap, group: "academics" },
      { id: "admit", label: vocab.admitTitle, icon: ShieldCheck, group: "academics" },
      { id: "fees", label: "Fee Portal & Ledger", icon: Wallet, group: "finance" },
      { id: "notices", label: "Notices & Leaves", icon: Megaphone, group: "operations" },
    ],
    [vocab]
  );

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
      attendanceThreshold: activeTenant.attendanceThreshold,
      approvedLeaves: tenantLeaveRequests,
    });
  }, [
    student,
    tenantEnrollments,
    tenantCourses,
    tenantAttendanceSessions,
    tenantWaivers,
    tenantLedger,
    activeTenant.attendanceThreshold,
    tenantLeaveRequests,
  ]);

  const transcript = useMemo(() => {
    if (!student) return null;
    const past = tenantPastGrades.filter((g) => g.studentId === student.id);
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
        status: enr.status,
        isOptional: Boolean(enr.isOptional || course.isOptional),
      };
    });

    return computeTranscriptMetrics(
      [...past, ...currentTermRecords],
      activeTenant.gradingScale,
      { retakePolicy: activeTenant.retakePolicy }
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

  const handleRegisterCourse = async (course) => {
    const res = await registerStudentCourse(student.id, course.id);
    if (!res?.ok) {
      addToast({
        title: "Registration Blocked",
        description: res?.errors?.[0] || `Unable to register ${course.courseCode}.`,
        variant: "warning",
      });
      return;
    }
    addToast({
      title: `${vocab.courseLabel} Registered`,
      description: `${course.courseCode} added & tuition billed.`,
      variant: "success",
    });
  };

  const handleRequestWaiver = () => {
    setActiveTab("notices");
    addToast({
      title: "Leave & Waiver Portal Opened",
      description: `Submit your medical/official leave application below or request an Admin waiver to unblock <${gateStatus.attendanceThreshold}% attendance.`,
      variant: "info",
    });
  };

  return (
    <ERPShell navItems={studentNav} activeTab={activeTab} onTabChange={setActiveTab}>
      <div className="space-y-6 animate-fade-up">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {activeTenant.mode} Student Portal
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {student.name} ·{" "}
              <span className="font-mono font-semibold tabular-nums text-tenant">
                {student.idNumber}
              </span>{" "}
              ·{" "}
              {String(student.semesterLevel || "").startsWith(
                String(student.department || "")
              )
                ? student.semesterLevel
                : `${vocab.unitLabel}: ${student.department} · ${student.semesterLevel}`}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <StatusBadge
              status={gateStatus.eligible ? "Cleared" : "Blocked"}
              label={
                gateStatus.eligible
                  ? "Admit Card Cleared"
                  : "Admit Card Blocked"
              }
            />
            {gateStatus.currentBalance > 0 ? (
              <button
                type="button"
                onClick={() => setPaymentModalOpen(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg whitespace-nowrap cursor-pointer shadow-2xs"
              >
                Pay Dues ({formatBDT(gateStatus.currentBalance)})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab("admit")}
                className="px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg whitespace-nowrap cursor-pointer shadow-2xs"
              >
                Open Admit Card
              </button>
            )}
          </div>
        </div>

        {/* Overview Tab */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* 4 KPI Stat Cards with Click-Through */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => setActiveTab("transcript")}
                className="erp-card p-5 text-left hover:border-slate-300 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Cumulative {vocab.metricLabel}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-tenant" />
                </div>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-tenant mt-2">
                  {transcript.cgpa.toFixed(2)}{" "}
                  <span className="text-xs font-normal text-slate-400">
                    / {activeTenant.maxGpa.toFixed(2)}
                  </span>
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("registration")}
                className="erp-card p-5 text-left hover:border-slate-300 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Earned / Attempted {vocab.creditUnitPlural}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-tenant" />
                </div>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-2">
                  {transcript.earnedCredits}{" "}
                  <span className="text-sm font-normal text-slate-400">
                    / {transcript.attemptedCredits}
                  </span>
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("attendance")}
                className="erp-card p-5 text-left hover:border-slate-300 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Average Attendance
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-tenant" />
                </div>
                <p
                  className={`text-2xl font-extrabold font-mono tabular-nums mt-2 ${
                    avgAttendance < gateStatus.attendanceThreshold
                      ? "text-rose-700"
                      : "text-slate-900"
                  }`}
                >
                  {avgAttendance}%
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("fees")}
                className="erp-card p-5 text-left hover:border-slate-300 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Ledger Balance
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-tenant" />
                </div>
                <p
                  className={`text-2xl font-extrabold font-mono tabular-nums mt-2 ${
                    gateStatus.currentBalance > 0
                      ? "text-rose-700"
                      : "text-emerald-700"
                  }`}
                >
                  {formatBDT(gateStatus.currentBalance)}
                </p>
              </button>
            </div>

            {/* Asymmetric 8/4 Middle Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 8 Cols: Active Courses & Attendance Health */}
              <div className="lg:col-span-8 erp-card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Active Term Course Standing ({myEnrollments.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Real-time attendance percentage vs {gateStatus.attendanceThreshold}% exam eligibility
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("registration")}
                    className="text-xs font-semibold text-tenant hover:underline cursor-pointer"
                  >
                    Manage Add/Drop →
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {gateStatus.courseChecks.map((c) => (
                    <div
                      key={c.courseId}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-tenant">
                            {c.courseCode}
                          </span>
                          <span className="text-sm font-medium text-slate-900 truncate">
                            {c.courseName}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                          {c.attendedSessions}/{c.totalSessions} sessions attended
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="w-28 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              c.passed ? "bg-emerald-600" : "bg-rose-500"
                            }`}
                            style={{
                              width: `${Math.min(100, c.attendancePercent)}%`,
                            }}
                          />
                        </div>
                        <span
                          className={`font-mono text-xs font-bold tabular-nums w-12 text-right ${
                            c.passed ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          {c.attendancePercent}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right 4 Cols: Exam Gatekeeper Action Center */}
              <div className="lg:col-span-4 erp-card p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">
                      Exam Clearance Checklist
                    </h2>
                    <StatusBadge
                      status={gateStatus.eligible ? "Cleared" : "Blocked"}
                    />
                  </div>
                  <div className="space-y-2.5">
                    {gateStatus.diagnosticChecklist.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start gap-2.5 text-xs p-3 rounded-lg border border-slate-200 bg-slate-50/70"
                      >
                        {item.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">
                            {item.label}
                          </p>
                          <p className="text-slate-600 mt-0.5 leading-relaxed">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2 space-y-2">
                  {gateStatus.currentBalance > 0 && (
                    <button
                      type="button"
                      onClick={() => setPaymentModalOpen(true)}
                      className="w-full px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
                    >
                      Pay Dues Now ({formatBDT(gateStatus.currentBalance)})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab("admit")}
                    className="w-full px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 cursor-pointer"
                  >
                    Open Admit Card Gatekeeper
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Course Registration / Add-Drop */}
        {activeTab === "registration" && (
          <div className="space-y-6">
            <div className="erp-card p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900">
                Registered {vocab.coursePlural} — {activeTenant.activeTerm}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Code</th>
                      <th className="px-4 py-2.5">{vocab.courseLabel} Title</th>
                      <th className="px-4 py-2.5 text-right">{vocab.creditUnitPlural}</th>
                      <th className="px-4 py-2.5">Instructor</th>
                      {activeTenant.mode !== "University" && (
                        <th className="px-4 py-2.5 text-center">4th / Optional</th>
                      )}
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {myEnrollments.map(({ enr, course, faculty }) => (
                      <tr key={enr.id}>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-tenant">
                          {course.courseCode}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {course.courseName}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                          {course.credits}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          {faculty?.name || course.facultyName || "TBA"}
                        </td>
                        {activeTenant.mode !== "University" && (
                          <td className="px-4 py-2.5 text-center">
                            <input
                              type="checkbox"
                              aria-label={`Mark ${course.courseCode} as optional 4th subject`}
                              checked={Boolean(enr.isOptional || course.isOptional)}
                              onChange={() => toggleEnrollmentOptional(enr.id)}
                              className="accent-tenant cursor-pointer"
                            />
                          </td>
                        )}
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              dropStudentCourse(student.id, course.id);
                              addToast({
                                title: `${vocab.courseLabel} Dropped`,
                                description: `${course.courseCode} removed from registration.`,
                                variant: "warning",
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 cursor-pointer"
                          >
                            <MinusCircle className="w-3.5 h-3.5" />
                            Drop
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="erp-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  Available {vocab.coursePlural} to Add (Per-{vocab.creditUnitLabel} Fee:{" "}
                  <span className="font-mono tabular-nums text-tenant">
                    {formatBDT(activeTenant.feeStructure.perCreditTuition)}
                  </span>
                  )
                </h3>
                <span className="text-xs font-mono text-slate-500">
                  Max Term Load: {activeTenant.maxCreditsPerTerm || 18} {vocab.creditUnitPlural}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Code</th>
                      <th className="px-4 py-2.5">Course Title</th>
                      <th className="px-4 py-2.5">Prerequisite</th>
                      <th className="px-4 py-2.5 text-right">Credits</th>
                      <th className="px-4 py-2.5 text-center">Seats</th>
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
                      const seatsUsed = tenantEnrollments.filter(
                        (e) => e.courseId === course.id
                      ).length;
                      const seatsCap = Number(course.capacity || 45);
                      return (
                        <tr key={course.id}>
                          <td className="px-4 py-2.5 font-mono text-xs font-semibold text-tenant">
                            {course.courseCode}
                          </td>
                          <td className="px-4 py-2.5 font-medium text-slate-900">
                            {course.courseName}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs">
                            {course.prerequisite || "None"}{" "}
                            {!hasPrereq && (
                              <span className="text-amber-700 font-sans">
                                (Prereq required)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {course.credits}
                          </td>
                          <td className="px-4 py-2.5 text-center font-mono text-xs tabular-nums">
                            {seatsUsed}/{seatsCap}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-600">
                            {course.schedule}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleRegisterCourse(course)}
                              className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-md cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Add {vocab.courseLabel}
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
          <ClassRoutineBoard filterStudentCoursesOnly />
        )}

        {/* Attendance Tracker */}
        {activeTab === "attendance" && (
          <div className="erp-card p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Course Attendance Tracker ({gateStatus.attendanceThreshold}% Exam Eligibility Rule)
              </h2>
              <p className="text-xs text-slate-500">
                Students below {gateStatus.attendanceThreshold}% require an Admin-approved Medical/Official Waiver or Approved Leave
              </p>
            </div>
            <div className="space-y-3">
              {gateStatus.courseChecks.map((c) => (
                <div
                  key={c.courseId}
                  className="p-4 border border-slate-200 rounded-xl space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-tenant mr-2">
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
                            : !c.hasRecordedSessions
                            ? "No Classes Recorded"
                            : c.passed
                            ? `Eligible (>=${gateStatus.attendanceThreshold}%)`
                            : `Shortage (<${gateStatus.attendanceThreshold}%)`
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
                    <p className="text-xs text-tenant font-medium">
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
            <div className="erp-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {vocab.transcriptTitle} &amp; {vocab.metricLabel} Calculator
                </h2>
                <p className="text-xs text-slate-500">
                  {vocab.transcriptSubtitle} · Adjust projected marks below to
                  simulate target {vocab.metricLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTranscriptPrint(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print {vocab.transcriptNavLabel}
              </button>
            </div>

            {myEnrollments.length > 0 && (
              <div className="erp-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    What-If Active {vocab.termLabel} Marks Simulator
                  </h3>
                  <button
                    type="button"
                    onClick={() => setWhatIfMarks({})}
                    className="text-xs text-tenant font-semibold hover:underline cursor-pointer"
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
                        className="p-3 border border-slate-200 rounded-lg bg-slate-50 space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-bold text-tenant">
                            {course.courseCode}
                          </span>
                          <span className="font-mono font-bold tabular-nums text-slate-900">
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
                          className="w-full accent-tenant"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-4">
              {transcript.semesters.map((sem) => (
                <div key={sem.semester} className="erp-card overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-3 bg-slate-50 border-b border-slate-200">
                    <span className="text-sm font-bold text-slate-900">
                      {sem.semester}
                    </span>
                    <span className="text-xs font-mono tabular-nums font-semibold text-slate-800">
                      {vocab.termMetricLabel}: {sem.sgpa.toFixed(2)} · Earned:{" "}
                      {sem.earnedCredits}/{sem.attemptedCredits}{" "}
                      {vocab.creditUnitPlural}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-white border-b border-slate-200 text-xs text-slate-500">
                        <tr>
                          <th className="px-4 py-2">Code</th>
                          <th className="px-4 py-2">{vocab.courseLabel}</th>
                          <th className="px-4 py-2 text-right">{vocab.creditUnitPlural}</th>
                          <th className="px-4 py-2 text-right">Marks</th>
                          <th className="px-4 py-2 text-center">Grade</th>
                          <th className="px-4 py-2 text-right">Grade Point</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sem.courses.map((c, idx) => (
                          <tr key={`${c.courseCode}-${idx}`}>
                            <td className="px-4 py-2 font-mono text-xs font-semibold text-tenant">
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
                              <StatusBadge
                                status={c.isFailed ? "Blocked" : "Cleared"}
                                label={c.letterGrade}
                              />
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

        {/* Exam Admit Card 2-Step Gatekeeper */}
        {activeTab === "admit" && (
          <div className="erp-card p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {vocab.admitTitle} Gatekeeper
                </h2>
                <p className="text-xs text-slate-500">
                  {vocab.gateSubtitle}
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

            {/* Step 1: Attendance Clearance with Expandable Breakdown */}
            <div
              className={`border rounded-xl overflow-hidden ${
                gateStatus.attendancePassed
                  ? "border-emerald-200 bg-emerald-50/40"
                  : "border-rose-200 bg-rose-50/40"
              }`}
            >
              <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  {gateStatus.attendancePassed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Step 1: Course Attendance Threshold (&ge;{gateStatus.attendanceThreshold}%)
                    </h3>
                    <p className="text-xs text-slate-700 mt-0.5">
                      {gateStatus.attendancePassed
                        ? `All enrolled courses satisfy the ${gateStatus.attendanceThreshold}% requirement or have an Admin waiver.`
                        : `One or more courses are below ${gateStatus.attendanceThreshold}% attendance or unrecorded.`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {!gateStatus.attendancePassed && (
                    <button
                      type="button"
                      onClick={handleRequestWaiver}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-100 border border-amber-300 rounded-lg hover:bg-amber-200 cursor-pointer whitespace-nowrap"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      Request Attendance Waiver
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAttendanceExpanded((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    {attendanceExpanded ? "Hide Courses" : "Course Breakdown"}
                    {attendanceExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {attendanceExpanded && (
                <div className="px-4 pb-4 space-y-2 border-t border-slate-200/70 pt-3 bg-white/80">
                  {gateStatus.courseChecks.map((c) => (
                    <div
                      key={c.courseId}
                      className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-slate-50 border border-slate-200/80"
                    >
                      <div>
                        <span className="font-mono font-bold text-tenant mr-2">
                          {c.courseCode}
                        </span>
                        <span className="text-slate-800">{c.courseName}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono tabular-nums font-semibold">
                          {c.attendancePercent}%
                        </span>
                        <StatusBadge
                          status={
                            c.waiver ? "Waived" : c.passed ? "Cleared" : "Blocked"
                          }
                          label={
                            c.waiver
                              ? "Waived"
                              : c.passed
                              ? "Passed"
                              : "Shortage"
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Step 2: Financial Clearance */}
            <div
              className={`flex flex-wrap items-center justify-between gap-4 p-4 border rounded-xl ${
                gateStatus.financePassed
                  ? "border-emerald-200 bg-emerald-50/40"
                  : "border-rose-200 bg-rose-50/40"
              }`}
            >
              <div className="flex items-start gap-3">
                {gateStatus.financePassed ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Step 2: Financial Ledger Clearance (৳0 Outstanding)
                  </h3>
                  <p className="text-xs text-slate-700 mt-0.5 font-mono tabular-nums">
                    Current Balance: {formatBDT(gateStatus.currentBalance)}
                  </p>
                </div>
              </div>

              {!gateStatus.financePassed && (
                <button
                  type="button"
                  onClick={() => setPaymentModalOpen(true)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg whitespace-nowrap cursor-pointer shadow-xs"
                >
                  Pay Dues Now ({formatBDT(gateStatus.currentBalance)})
                </button>
              )}
            </div>

            {activeTenant.mode === "College" && (
              <div className="p-4 border border-indigo-200 bg-indigo-50/50 rounded-xl space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      HSC Board Form Fill-up Clearance
                    </h3>
                    <p className="text-xs text-slate-600">
                      Requires &ge;{gateStatus.attendanceThreshold}% attendance, passing Test Exam (no compulsory F), and ৳0 ledger dues.
                    </p>
                  </div>
                  <StatusBadge
                    status={
                      gateStatus.eligible && !transcript.hasUnresolvedFailure
                        ? "Cleared"
                        : "Blocked"
                    }
                    label={
                      gateStatus.eligible && !transcript.hasUnresolvedFailure
                        ? "Board Form Fill-up Eligible"
                        : "Form Fill-up Hold"
                    }
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                  <div className="px-3 py-2 rounded-lg bg-white border border-indigo-100 flex items-center justify-between">
                    <span className="text-slate-600">Attendance &ge;{gateStatus.attendanceThreshold}%</span>
                    <StatusBadge status={gateStatus.attendancePassed ? "Cleared" : "Blocked"} />
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-white border border-indigo-100 flex items-center justify-between">
                    <span className="text-slate-600">Test Exam Passed</span>
                    <StatusBadge status={!transcript.hasUnresolvedFailure ? "Cleared" : "Blocked"} />
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-white border border-indigo-100 flex items-center justify-between">
                    <span className="text-slate-600">Board &amp; Session Fees</span>
                    <StatusBadge status={gateStatus.financePassed ? "Cleared" : "Blocked"} />
                  </div>
                </div>
              </div>
            )}

            {gateStatus.eligible ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-tenant-tint border border-tenant-soft rounded-xl">
                <div className="text-xs text-slate-800">
                  All examination eligibility rules satisfied for{" "}
                  <strong>{activeTenant.activeTerm}</strong>. Your official A4
                  Admit Card is ready.
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdmitPrint(true)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg whitespace-nowrap cursor-pointer shadow-xs"
                >
                  <Printer className="w-4 h-4" />
                  Preview &amp; Print Official Admit Card
                </button>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
                Admit Card printing stays locked until both Step 1 and Step 2
                requirements pass.
              </div>
            )}
          </div>
        )}

        {/* Fee Portal & Double-Entry Ledger */}
        {activeTab === "fees" && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="erp-card p-4">
                <p className="text-xs text-slate-500">Total Billed (DEBIT)</p>
                <p className="text-xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
                  {formatBDT(gateStatus.ledgerSummary.totalDebits)}
                </p>
              </div>
              <div className="erp-card p-4">
                <p className="text-xs text-slate-500">Total Paid</p>
                <p className="text-xl font-extrabold font-mono tabular-nums text-emerald-700 mt-1">
                  {formatBDT(gateStatus.ledgerSummary.totalPayments)}
                </p>
              </div>
              <div className="erp-card p-4">
                <p className="text-xs text-slate-500">Waivers &amp; Scholarships</p>
                <p className="text-xl font-extrabold font-mono tabular-nums text-tenant mt-1">
                  {formatBDT(gateStatus.ledgerSummary.totalWaivers)}
                </p>
              </div>
              <div className="erp-card p-4 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-slate-500">Current Balance</p>
                  <p
                    className={`text-xl font-extrabold font-mono tabular-nums mt-1 ${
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
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg whitespace-nowrap cursor-pointer"
                >
                  Pay Online
                </button>
              </div>
            </div>

            <div className="erp-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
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
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-tenant bg-tenant-tint border border-tenant-soft rounded-md hover:opacity-90 cursor-pointer"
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

        {activeTab === "notices" && (
          <NoticesAndLeaves
            canPublishNotice={false}
            canReviewLeaves={false}
            allowSubmitLeave
          />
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
