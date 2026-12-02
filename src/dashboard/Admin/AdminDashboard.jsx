import React, { useState, useMemo } from "react";
import {
  LayoutDashboard,
  UserPlus,
  BookOpen,
  UserCheck,
  Users,
  ShieldAlert,
  TrendingUp,
  ArrowUpRight,
  GraduationCap,
  CheckCircle2,
  Clock,
  ChevronRight,
  CalendarClock,
  Award,
  Megaphone,
  Settings,
  Download,
  Printer,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import ERPShell from "../../components/Layout/ERPShell";
import AdmissionPipeline from "../../components/Admin/AdmissionPipeline";
import InstitutionSettings from "../../components/Admin/InstitutionSettings";
import AllCourse from "../../components/AllCourse/AllCourse";
import AssignCourse from "../../components/AllCourse/AssignCourse";
import ClassRoutineBoard from "../../components/Academics/ClassRoutineBoard";
import NoticesAndLeaves from "../../components/Operations/NoticesAndLeaves";
import UserList from "../../components/Users/UserList";
import StatusBadge from "../../components/Common/StatusBadge";
import { useERPStore } from "../../contexts/ERPStoreContext";
import {
  ATTENDANCE_THRESHOLD,
  computeCourseAttendancePercent,
  evaluateAdmitCardEligibility,
} from "../../utils/examGatekeeper";
import { computeTabulationSheet } from "../../utils/academicEngine";
import { formatBDT } from "../../utils/accountingEngine";
import { exportRowsToCsv } from "../../utils/institutionOperations";
import { getPortalDomainVocabulary } from "../../utils/portalConfig";

const downloadCsv = (filename, headers, rows) => {
  const csv = exportRowsToCsv(headers, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const AdminDashboard = () => {
  const {
    activeTenant,
    tenantUsers,
    tenantCourses,
    tenantEnrollments,
    tenantAttendanceSessions,
    tenantWaivers,
    tenantAdmissions,
    tenantLedger,
    tenantLeaveRequests = [],
    tenantAuditLogs = [],
  } = useERPStore();

  const [activeTab, setActiveTab] = useState("overview");
  const [tabulationDeptFilter, setTabulationDeptFilter] = useState("all");
  const [tabulationSubView, setTabulationSubView] = useState("tabulation");

  const attendanceThreshold =
    Number(activeTenant?.attendanceThreshold) || ATTENDANCE_THRESHOLD;

  const vocab = useMemo(
    () => getPortalDomainVocabulary(activeTenant),
    [activeTenant]
  );

  const adminNav = useMemo(
    () => [
      { id: "overview", label: "Executive Overview", icon: LayoutDashboard, group: "overview" },
      { id: "courses", label: vocab.curriculumNavLabel, icon: BookOpen, group: "academics" },
      { id: "assign", label: vocab.facultyNavLabel, icon: UserCheck, group: "academics" },
      { id: "routine", label: "Class Routine", icon: CalendarClock, group: "academics" },
      { id: "tabulation", label: "Tabulation & Merit", icon: Award, group: "academics" },
      { id: "admissions", label: "Admission Pipeline", icon: UserPlus, group: "admissions" },
      { id: "users", label: vocab.peopleNavLabel, icon: Users, group: "admissions" },
      { id: "notices", label: "Notices & Leaves", icon: Megaphone, group: "operations" },
      { id: "settings", label: "Institution Settings", icon: Settings, group: "operations" },
    ],
    [vocab]
  );

  const stats = useMemo(() => {
    const students = tenantUsers.filter((u) => u.role === "student");
    const faculty = tenantUsers.filter((u) => u.role === "teacher");
    const pendingAdmissions = tenantAdmissions.filter(
      (a) => a.stage !== "Approved & Enrolled"
    ).length;

    let shortageCount = 0;
    tenantEnrollments.forEach((enr) => {
      const course = tenantCourses.find((c) => c.id === enr.courseId);
      if (!course) return;
      const sessions = tenantAttendanceSessions.filter(
        (s) => s.courseId === course.id
      );
      const att = computeCourseAttendancePercent(
        sessions,
        enr.studentId,
        tenantLeaveRequests,
        course.id
      );
      const waived = tenantWaivers.some(
        (w) => w.studentId === enr.studentId && w.courseId === course.id
      );
      if (att.percent < attendanceThreshold && !waived) shortageCount += 1;
    });

    const totalDebits = tenantLedger
      .filter((l) => l.type === "DEBIT")
      .reduce((s, l) => s + Number(l.amount || 0), 0);
    const totalCredits = tenantLedger
      .filter((l) => l.type === "CREDIT")
      .reduce((s, l) => s + Number(l.amount || 0), 0);
    const receivable = Math.max(0, totalDebits - totalCredits);

    return {
      studentCount: students.length,
      facultyCount: faculty.length,
      courseCount: tenantCourses.length,
      pendingAdmissions,
      shortageCount,
      receivable,
    };
  }, [
    tenantUsers,
    tenantAdmissions,
    tenantCourses,
    tenantEnrollments,
    tenantAttendanceSessions,
    tenantWaivers,
    tenantLeaveRequests,
    attendanceThreshold,
    tenantLedger,
  ]);

  const deptChartData = useMemo(() => {
    return (activeTenant.departments || []).map((dept) => ({
      department: dept,
      Students: tenantUsers.filter(
        (u) => u.role === "student" && u.department === dept
      ).length,
      Courses: tenantCourses.filter((c) => c.department === dept).length,
    }));
  }, [activeTenant, tenantUsers, tenantCourses]);

  const tabulationRows = useMemo(() => {
    const students = tenantUsers.filter((u) => u.role === "student");
    return computeTabulationSheet({
      students,
      enrollments: tenantEnrollments,
      courses: tenantCourses,
      scale: activeTenant.gradingScale,
      departmentFilter: tabulationDeptFilter === "all" ? "" : tabulationDeptFilter,
    });
  }, [
    tenantUsers,
    tenantEnrollments,
    tenantCourses,
    activeTenant.gradingScale,
    tabulationDeptFilter,
  ]);

  const seatPlanRows = useMemo(() => {
    const students = tenantUsers
      .filter(
        (u) =>
          u.role === "student" &&
          (tabulationDeptFilter === "all" || u.department === tabulationDeptFilter)
      )
      .sort((a, b) => String(a.idNumber).localeCompare(String(b.idNumber)));

    return students.map((student, idx) => {
      const roomNum = Math.floor(idx / 30) + 1;
      const hall = activeTenant.mode === "University" ? `Academic Building Hall ${roomNum}` : `Exam Room ${100 + roomNum}`;
      const seatNo = `${activeTenant.shortCode}-R${roomNum}-${String((idx % 30) + 1).padStart(2, "0")}`;
      const gate = evaluateAdmitCardEligibility({
        studentId: student.id,
        enrollments: tenantEnrollments,
        courses: tenantCourses,
        attendanceSessions: tenantAttendanceSessions,
        attendanceWaivers: tenantWaivers,
        ledgerEntries: tenantLedger,
        attendanceThreshold,
        approvedLeaves: tenantLeaveRequests,
      });
      return {
        studentId: student.id,
        idNumber: student.idNumber,
        name: student.name,
        department: student.department,
        hall,
        seatNo,
        admitCleared: gate.eligible,
      };
    });
  }, [
    tenantUsers,
    tabulationDeptFilter,
    activeTenant.mode,
    activeTenant.shortCode,
    tenantEnrollments,
    tenantCourses,
    tenantAttendanceSessions,
    tenantWaivers,
    tenantLedger,
    attendanceThreshold,
    tenantLeaveRequests,
  ]);

  const handleExportOverviewCsv = () => {
    downloadCsv(
      `${activeTenant.shortCode.toLowerCase()}-department-summary.csv`,
      ["department", "Students", "Courses"],
      deptChartData
    );
  };

  const handleExportTabulationCsv = () => {
    const rows = tabulationRows.map((row) => ({
      meritRank: row.meritRank ?? "Fail",
      idNumber: row.idNumber,
      name: row.name,
      department: row.department,
      subjectsCount: row.subjects.length,
      totalMarksSum: row.totalMarksSum,
      gpa: row.gpa.toFixed(2),
      result: row.passed ? "Passed" : "Failed",
    }));
    downloadCsv(
      `${activeTenant.shortCode.toLowerCase()}-tabulation-merit.csv`,
      ["meritRank", "idNumber", "name", "department", "subjectsCount", "totalMarksSum", "gpa", "result"],
      rows
    );
  };

  const primaryHex =
    activeTenant.accentHex ||
    (activeTenant.id === "gmhs"
      ? "#0284c7"
      : activeTenant.id === "umsc"
      ? "#4338ca"
      : "#0f766e");
  const secondaryHex =
    activeTenant.borderSoft ||
    (activeTenant.id === "gmhs"
      ? "#38bdf8"
      : activeTenant.id === "umsc"
      ? "#818cf8"
      : "#5eead4");

  return (
    <ERPShell navItems={adminNav} activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === "overview" && (
        <div className="space-y-6 animate-fade-up">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {activeTenant.mode} Executive Dashboard
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeTenant.name} · {activeTenant.regulatoryBody} ·{" "}
                {activeTenant.activeTerm}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportOverviewCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("admissions")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg transition-colors whitespace-nowrap cursor-pointer shadow-2xs"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Review Admissions
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("users")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                Directory
              </button>
            </div>
          </div>

          {/* 4 KPI Stat Cards with Trend & Click-Through */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setActiveTab("users")}
              className="erp-card p-5 text-left hover:border-slate-300 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Enrolled Students
                </span>
                <div className="p-1.5 rounded-lg bg-tenant-tint text-tenant">
                  <GraduationCap className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-2">
                {stats.studentCount}
              </p>
              <div className="flex items-center justify-between mt-2 text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                  <TrendingUp className="w-3 h-3" />
                  {stats.facultyCount} Faculty active
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-tenant transition-colors" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("admissions")}
              className="erp-card p-5 text-left hover:border-slate-300 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Admissions in Review
                </span>
                <div className="p-1.5 rounded-lg bg-sky-50 text-sky-700">
                  <UserPlus className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-2">
                {stats.pendingAdmissions}
              </p>
              <div className="flex items-center justify-between mt-2 text-xs">
                <span className="text-slate-600">
                  {tenantAdmissions.length} total applicants
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-tenant transition-colors" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("assign")}
              className="erp-card p-5 text-left hover:border-slate-300 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  &lt;{attendanceThreshold}% Exam Gate Blocks
                </span>
                <div
                  className={`p-1.5 rounded-lg ${
                    stats.shortageCount > 0
                      ? "bg-amber-50 text-amber-700"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  <ShieldAlert className="w-4 h-4" />
                </div>
              </div>
              <p
                className={`text-2xl font-extrabold font-mono tabular-nums mt-2 ${
                  stats.shortageCount > 0 ? "text-amber-700" : "text-emerald-700"
                }`}
              >
                {stats.shortageCount}
              </p>
              <div className="flex items-center justify-between mt-2 text-xs">
                <span className="text-slate-600">
                  {stats.shortageCount > 0
                    ? "Require medical waiver"
                    : "All students eligible"}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-tenant transition-colors" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("courses")}
              className="erp-card p-5 text-left hover:border-slate-300 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Offered {vocab.coursePlural} &amp; Dues
                </span>
                <div className="p-1.5 rounded-lg bg-slate-100 text-slate-700">
                  <BookOpen className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-2">
                {stats.courseCount}
              </p>
              <div className="flex items-center justify-between mt-2 text-xs">
                <span className="font-mono tabular-nums text-slate-600">
                  {formatBDT(stats.receivable)} receivable
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-tenant transition-colors" />
              </div>
            </button>
          </div>

          {/* Asymmetric 8/4 Middle Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 8 Columns: Department Analytics */}
            <div className="lg:col-span-8 erp-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    {vocab.chartTitle}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {vocab.chartSubtitle} · {activeTenant.shortCode}
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {activeTenant.activeTerm}
                </span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={deptChartData}
                    margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="department"
                      tick={{ fontSize: 12, fill: "#475569" }}
                      axisLine={{ stroke: "#cbd5e1" }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: "#475569" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#ffffff",
                        borderColor: "#e2e8f0",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="Students"
                      fill={primaryHex}
                      radius={[6, 6, 0, 0]}
                      barSize={30}
                    />
                    <Bar
                      dataKey="Courses"
                      fill={secondaryHex}
                      radius={[6, 6, 0, 0]}
                      barSize={30}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Right 4 Columns: Action Center & Audit Feed */}
            <div className="lg:col-span-4 erp-card p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Action Center
                  </h2>
                  <span className="text-[11px] font-medium text-slate-500">
                    Priority Queue
                  </span>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab("admissions")}
                    className="w-full flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Clock className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900">
                          {stats.pendingAdmissions} Applicants Pending Review
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Verify documents &amp; approve enrollments
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("assign")}
                    className="w-full flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900">
                          {stats.shortageCount} Attendance Gate Shortages
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Issue documented medical waivers
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Recent Audit Activity
                </p>
                {tenantAuditLogs.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    No mutations recorded yet in this session.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {tenantAuditLogs.slice(0, 3).map((log) => (
                      <div
                        key={log.id}
                        className="flex items-start gap-2 text-xs text-slate-600"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span className="truncate">{log.detail || log.action}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Actionable Queue Table */}
          <div className="erp-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Admission Pipeline Snapshot
                </h2>
                <p className="text-xs text-slate-500">
                  Latest prospective students awaiting stage transition
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("admissions")}
                className="text-xs font-semibold text-tenant hover:underline cursor-pointer"
              >
                Open Kanban Pipeline →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/60 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Applicant</th>
                    <th className="px-4 py-2.5">{vocab.unitLabel}</th>
                    <th className="px-4 py-2.5 text-right">SSC / Prior GPA</th>
                    <th className="px-4 py-2.5 text-right">Test / Merit</th>
                    <th className="px-4 py-2.5">Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tenantAdmissions.slice(0, 5).map((app) => (
                    <tr
                      key={app.id}
                      onClick={() => setActiveTab("admissions")}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">
                          {app.applicantName}
                        </div>
                        <div className="text-xs text-slate-500">{app.email}</div>
                      </td>
                      <td className="px-4 py-2.5 text-xs font-medium text-slate-700">
                        {app.department}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-xs text-slate-700">
                        {Number(app.sscGpa).toFixed(2)}
                        {app.hscGpa ? ` / ${Number(app.hscGpa).toFixed(2)}` : ""}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-xs font-semibold">
                        {app.testScore !== null ? `${app.testScore}/100` : "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={app.stage} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === "admissions" && <AdmissionPipeline />}
      {activeTab === "courses" && <AllCourse />}
      {activeTab === "assign" && <AssignCourse />}
      {activeTab === "routine" && <ClassRoutineBoard canEdit />}
      {activeTab === "tabulation" && (
        <div className="space-y-5 animate-fade-up">
          <div className="erp-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-tenant" />
                Official Tabulation Sheet &amp; Merit List — {activeTenant.activeTerm}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeTenant.mode === "University" ? "UGC 4.00 GPA" : "NCTB 5.00 GPA"} · Sorted by merit rank and aggregate marks
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 no-print">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setTabulationSubView("tabulation")}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    tabulationSubView === "tabulation"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  Tabulation &amp; Merit
                </button>
                <button
                  type="button"
                  onClick={() => setTabulationSubView("seat_plan")}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    tabulationSubView === "seat_plan"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  Exam Seat Plan
                </button>
              </div>
              <select
                aria-label={`Filter tabulation by ${vocab.unitLabel}`}
                value={tabulationDeptFilter}
                onChange={(e) => setTabulationDeptFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white ring-tenant"
              >
                <option value="all">All {vocab.unitPlural}</option>
                {(activeTenant.departments || []).map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleExportTabulationCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Sheet
              </button>
            </div>
          </div>

          {tabulationSubView === "seat_plan" ? (
            <div className="erp-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Seat Code</th>
                      <th className="px-4 py-2.5">Hall / Room</th>
                      <th className="px-4 py-2.5">Student ID</th>
                      <th className="px-4 py-2.5">Student Name</th>
                      <th className="px-4 py-2.5">{vocab.unitLabel}</th>
                      <th className="px-4 py-2.5">Admit Gate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {seatPlanRows.map((seat) => (
                      <tr key={seat.studentId} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono text-xs font-bold text-tenant tabular-nums">
                          {seat.seatNo}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-medium text-slate-800">
                          {seat.hall}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600 tabular-nums">
                          {seat.idNumber}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {seat.name}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">
                          {seat.department}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge
                            status={seat.admitCleared ? "Cleared" : "Blocked"}
                            label={seat.admitCleared ? "Admit Cleared" : "Gate Blocked"}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (

          <div className="erp-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Merit</th>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5">{vocab.unitLabel}</th>
                    <th className="px-4 py-2.5">Subject Grades</th>
                    <th className="px-4 py-2.5 text-right">Total Marks</th>
                    <th className="px-4 py-2.5 text-right">{vocab.termMetricLabel}</th>
                    <th className="px-4 py-2.5">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tabulationRows.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="px-4 py-8 text-center text-xs text-slate-500">
                        No student grade records found for this filter.
                      </td>
                    </tr>
                  ) : (
                    tabulationRows.map((row) => (
                      <tr key={row.studentId} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono text-xs font-bold text-tenant tabular-nums">
                          {row.meritRank ? `#${row.meritRank}` : "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{row.name}</div>
                          <div className="font-mono text-xs text-slate-500 tabular-nums">
                            {row.idNumber}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">
                          {row.department}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {row.subjects.map((sub) => (
                              <span
                                key={sub.id}
                                className={`px-1.5 py-0.5 text-[11px] font-mono rounded border ${
                                  sub.isFailed
                                    ? "bg-rose-50 text-rose-700 border-rose-200"
                                    : "bg-slate-50 text-slate-700 border-slate-200"
                                }`}
                              >
                                {sub.courseCode}: {sub.letterGrade}
                                {sub.isOptional ? " (4th)" : ""}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">
                          {row.totalMarksSum}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                          {row.gpa.toFixed(2)}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge
                            status={row.passed ? "Cleared" : "Blocked"}
                            label={row.passed ? "Passed" : "Failed"}
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </div>
      )}
      {activeTab === "users" && <UserList />}
      {activeTab === "notices" && (
        <NoticesAndLeaves canPublishNotice canReviewLeaves allowSubmitLeave={false} />
      )}
      {activeTab === "settings" && <InstitutionSettings />}
    </ERPShell>
  );
};

export default AdminDashboard;
