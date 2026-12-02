import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  BookOpen,
  ClipboardCheck,
  FileSpreadsheet,
  Network,
  CheckCircle2,
  AlertTriangle,
  CheckCheck,
  Save,
  CalendarClock,
  Award,
  Megaphone,
  Download,
  Printer,
} from "lucide-react";
import ERPShell from "../../components/Layout/ERPShell";
import StatusBadge from "../../components/Common/StatusBadge";
import ClassRoutineBoard from "../../components/Academics/ClassRoutineBoard";
import NoticesAndLeaves from "../../components/Operations/NoticesAndLeaves";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";
import { getInitials } from "../../utils/i18n";
import {
  calculateTotalMarks,
  getGradeForMarks,
  computeTabulationSheet,
} from "../../utils/academicEngine";
import {
  ATTENDANCE_THRESHOLD,
  computeCourseAttendancePercent,
} from "../../utils/examGatekeeper";
import {
  COURSE_OUTCOMES,
  PROGRAM_OUTCOMES,
  computeCourseCOAttainment,
} from "../../utils/obeEngine";
import { exportRowsToCsv } from "../../utils/institutionOperations";
import { getPortalDomainVocabulary } from "../../utils/portalConfig";

const TeacherDashboard = () => {
  const {
    activeTenant,
    activeUser,
    tenantCourses,
    tenantUsers,
    tenantEnrollments,
    tenantAttendanceSessions,
    tenantWaivers,
    tenantLeaveRequests = [],
    obeConfigs,
    markAttendance,
    updateStudentMarks,
    setEnrollmentStatus,
    saveCourseMarksAudit,
    updateCoPoMatrix,
    updateAssessmentCoMap,
  } = useERPStore();
  const { addToast } = useUI();

  const [activeTab, setActiveTab] = useState("attendance");
  const [markFormatMode, setMarkFormatMode] = useState(
    activeTenant.mode === "University" ? "continuous" : "continuous"
  );
  const [tabulationDeptFilter, setTabulationDeptFilter] = useState("all");

  const attendanceThreshold =
    Number(activeTenant?.attendanceThreshold) || ATTENDANCE_THRESHOLD;

  const vocab = useMemo(
    () => getPortalDomainVocabulary(activeTenant),
    [activeTenant]
  );

  const teacherNav = useMemo(() => {
    const base = [
      {
        id: "courses",
        label: `Assigned ${vocab.coursePlural}`,
        icon: BookOpen,
        group: "academics",
      },
      {
        id: "attendance",
        label: vocab.attendanceTitle,
        icon: ClipboardCheck,
        group: "academics",
      },
      {
        id: "marks",
        label: "Marks & Grading",
        icon: FileSpreadsheet,
        group: "academics",
      },
      {
        id: "routine",
        label: "Class Routine",
        icon: CalendarClock,
        group: "academics",
      },
      {
        id: "tabulation",
        label: "Tabulation & Merit",
        icon: Award,
        group: "academics",
      },
    ];
    if (activeTenant.mode === "University") {
      base.push({
        id: "obe",
        label: "OBE CO-PO Matrix",
        icon: Network,
        group: "quality",
      });
    }
    base.push({
      id: "notices",
      label: "Notices & Leaves",
      icon: Megaphone,
      group: "operations",
    });
    return base;
  }, [activeTenant.mode, vocab]);

  const markComponents = useMemo(() => {
    if (markFormatMode === "cq_mcq" && activeTenant.mode !== "University") {
      return [
        { key: "cq", label: "CQ (Written)", max: 70, full: "CQ Written (70)" },
        { key: "mcq", label: "MCQ", max: 30, full: "MCQ (30)" },
        { key: "practical", label: "Practical", max: 25, full: "Practical (25)" },
      ];
    }
    return [
      { key: "quiz", label: vocab.marksCol1.replace(/\s*\(\d+\)$/, ""), max: 10, full: vocab.marksCol1 },
      { key: "assignment", label: vocab.marksCol2.replace(/\s*\(\d+\)$/, ""), max: 10, full: vocab.marksCol2 },
      { key: "midterm", label: vocab.marksCol3.replace(/\s*\(\d+\)$/, ""), max: 30, full: vocab.marksCol3 },
      { key: "final", label: vocab.marksCol4.replace(/\s*\(\d+\)$/, ""), max: 50, full: vocab.marksCol4 },
    ];
  }, [vocab, markFormatMode, activeTenant.mode]);

  useEffect(() => {
    if (activeTab === "obe" && activeTenant.mode !== "University") {
      setActiveTab("attendance");
    }
  }, [activeTab, activeTenant.mode]);

  const assignedCourses = useMemo(() => {
    const mine = tenantCourses.filter((c) => c.facultyId === activeUser?.id);
    return mine.length > 0 ? mine : tenantCourses;
  }, [tenantCourses, activeUser]);

  const [selectedCourseId, setSelectedCourseId] = useState(
    assignedCourses[0]?.id || ""
  );

  useEffect(() => {
    if (
      assignedCourses.length > 0 &&
      !assignedCourses.some((c) => c.id === selectedCourseId)
    ) {
      setSelectedCourseId(assignedCourses[0].id);
    }
  }, [assignedCourses, selectedCourseId]);

  const selectedCourse = useMemo(
    () =>
      assignedCourses.find((c) => c.id === selectedCourseId) ||
      assignedCourses[0] ||
      null,
    [assignedCourses, selectedCourseId]
  );

  const enrolledRows = useMemo(() => {
    if (!selectedCourse) return [];
    return tenantEnrollments
      .filter((e) => e.courseId === selectedCourse.id)
      .map((enr) => {
        const student = tenantUsers.find((u) => u.id === enr.studentId);
        return { enr, student };
      })
      .filter((r) => Boolean(r.student));
  }, [selectedCourse, tenantEnrollments, tenantUsers]);

  // Attendance state
  const [sessionDate, setSessionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [sessionTopic, setSessionTopic] = useState(
    "Lecture & Problem Solving Workshop"
  );
  const [draftAttendance, setDraftAttendance] = useState({});

  // Marks spreadsheet input refs for Enter / ArrowDown / ArrowUp navigation
  const gridRefs = useRef({});
  const [invalidCell, setInvalidCell] = useState(null);

  useEffect(() => {
    if (!selectedCourse) return;
    const existingSession = tenantAttendanceSessions.find(
      (s) => s.courseId === selectedCourse.id && s.date === sessionDate
    );
    const initial = {};
    enrolledRows.forEach(({ student }) => {
      initial[student.id] = existingSession?.records?.[student.id] || "Present";
    });
    setDraftAttendance(initial);
  }, [selectedCourse, sessionDate, tenantAttendanceSessions, enrolledRows]);

  const attendanceCounts = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    enrolledRows.forEach(({ student }) => {
      const val = draftAttendance[student.id] || "Present";
      if (val === "Present") present += 1;
      else if (val === "Late") late += 1;
      else absent += 1;
    });
    return { present, late, absent };
  }, [enrolledRows, draftAttendance]);

  const handleMarkAllPresent = () => {
    const next = {};
    enrolledRows.forEach(({ student }) => {
      next[student.id] = "Present";
    });
    setDraftAttendance(next);
    addToast({
      title: "Marked All Present",
      description: `${enrolledRows.length} students set to Present for ${sessionDate}.`,
      variant: "info",
    });
  };

  const handleSaveAttendance = () => {
    if (!selectedCourse) return;
    markAttendance(selectedCourse.id, sessionDate, draftAttendance);
    addToast({
      title: "Attendance Session Saved",
      description: `${selectedCourse.courseCode} (${sessionDate}) · ${attendanceCounts.present}P / ${attendanceCounts.late}L / ${attendanceCounts.absent}A`,
      variant: "success",
    });
  };

  const handleCellKeyDown = (e, rowIdx, colIdx) => {
    if (e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      const nextInput = gridRefs.current[`${rowIdx + 1}-${colIdx}`];
      nextInput?.focus();
      nextInput?.select?.();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prevInput = gridRefs.current[`${rowIdx - 1}-${colIdx}`];
      prevInput?.focus();
      prevInput?.select?.();
    }
  };

  const courseSessions = useMemo(() => {
    if (!selectedCourse) return [];
    return tenantAttendanceSessions.filter(
      (s) => s.courseId === selectedCourse.id
    );
  }, [selectedCourse, tenantAttendanceSessions]);

  const courseObeConfig = useMemo(() => {
    if (!selectedCourse) return null;
    return (
      obeConfigs[selectedCourse.id] || {
        assessmentCoMap: {
          quiz: "CO1",
          assignment: "CO2",
          midterm: "CO3",
          final: "CO4",
        },
        coPoMatrix: {},
      }
    );
  }, [selectedCourse, obeConfigs]);

  const courseCOAttainment = useMemo(() => {
    if (!selectedCourse || !courseObeConfig) return {};
    return computeCourseCOAttainment({
      courseId: selectedCourse.id,
      enrollments: tenantEnrollments,
      assessmentCoMap: courseObeConfig.assessmentCoMap,
      thresholdPercent: activeTenant.obeThreshold || 60,
    });
  }, [selectedCourse, courseObeConfig, tenantEnrollments, activeTenant]);

  const cycleCoPoWeight = (co, poCode, currentWeight) => {
    if (!selectedCourse) return;
    const nextWeight = (Number(currentWeight || 0) + 1) % 4;
    updateCoPoMatrix(selectedCourse.id, co, poCode, nextWeight);
  };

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

  const handleExportTabulationCsv = () => {
    const rows = tabulationRows.map((row) => ({
      meritRank: row.meritRank ?? "Fail",
      idNumber: row.idNumber,
      name: row.name,
      department: row.department,
      totalMarksSum: row.totalMarksSum,
      gpa: row.gpa.toFixed(2),
      result: row.passed ? "Passed" : "Failed",
    }));
    const csv = exportRowsToCsv(
      ["meritRank", "idNumber", "name", "department", "totalMarksSum", "gpa", "result"],
      rows
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeTenant.shortCode.toLowerCase()}-tabulation.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportAttendanceCsv = () => {
    if (!selectedCourse) return;
    const rows = enrolledRows.map(({ student }) => {
      const stats = computeCourseAttendancePercent(
        courseSessions,
        student.id,
        tenantLeaveRequests,
        selectedCourse.id
      );
      return {
        idNumber: student.idNumber,
        name: student.name,
        department: student.department,
        attended: stats.attended,
        totalSessions: stats.total,
        excusedLeaves: stats.excusedCount,
        percent: `${stats.percent}%`,
        gateStatus: !stats.hasRecordedSessions
          ? "No Classes Recorded"
          : stats.percent >= attendanceThreshold
          ? "Eligible"
          : "Shortage",
      };
    });
    const csv = exportRowsToCsv(
      ["idNumber", "name", "department", "attended", "totalSessions", "excusedLeaves", "percent", "gateStatus"],
      rows
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedCourse.courseCode.toLowerCase()}-attendance.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportMarksCsv = () => {
    if (!selectedCourse) return;
    const rows = enrolledRows.map(({ enr, student }) => {
      const total = calculateTotalMarks(enr.marks);
      const grade = getGradeForMarks(total, activeTenant.gradingScale);
      return {
        idNumber: student.idNumber,
        name: student.name,
        courseCode: selectedCourse.courseCode,
        status: enr.status || "Graded",
        totalMarks: enr.status === "W" || enr.status === "I" ? enr.status : total,
        letterGrade: enr.status === "W" || enr.status === "I" ? enr.status : grade.letter,
        gradePoint: enr.status === "W" || enr.status === "I" ? "0.00" : grade.point.toFixed(2),
      };
    });
    const csv = exportRowsToCsv(
      ["idNumber", "name", "courseCode", "status", "totalMarks", "letterGrade", "gradePoint"],
      rows
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedCourse.courseCode.toLowerCase()}-marks.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ERPShell navItems={teacherNav} activeTab={activeTab} onTabChange={setActiveTab}>
      <div className="space-y-6 animate-fade-up">
        {/* Course & Section Context Header */}
        <div className="erp-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                {activeTenant.mode === "School"
                  ? "Teacher Class Workbench"
                  : activeTenant.mode === "College"
                  ? "Lecturer Academic Workbench"
                  : "Faculty Academic Workbench"}
              </h1>
              {selectedCourse && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-mono font-semibold bg-tenant-tint text-tenant-strong border border-tenant-soft tabular-nums">
                  {selectedCourse.courseCode} · Sec {selectedCourse.section} ·{" "}
                  {selectedCourse.credits} {vocab.creditUnitLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              {activeUser?.name} · {activeUser?.designation || "Faculty"} ·{" "}
              {enrolledRows.length} enrolled students ·{" "}
              {activeTenant.mode === "University"
                ? "UGC 4.00 Scale"
                : "NCTB 5.00 Scale"}
            </p>
          </div>

          {assignedCourses.length > 0 && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="teacher-course-select"
                className="text-xs font-semibold text-slate-600 whitespace-nowrap"
              >
                Active {vocab.courseLabel}:
              </label>
              <select
                id="teacher-course-select"
                value={selectedCourse?.id || ""}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="px-3 py-2 text-sm font-semibold border border-slate-300 rounded-lg bg-white ring-tenant"
              >
                {assignedCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.courseCode} — {c.courseName} (Sec {c.section})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Assigned Courses Tab */}
        {activeTab === "courses" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {assignedCourses.map((course) => {
              const count = tenantEnrollments.filter(
                (e) => e.courseId === course.id
              ).length;
              const sessionsCount = tenantAttendanceSessions.filter(
                (s) => s.courseId === course.id
              ).length;
              return (
                <div
                  key={course.id}
                  className="erp-card p-5 flex flex-col justify-between space-y-4 hover:border-slate-300 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono font-bold text-tenant">
                        {course.courseCode}
                      </span>
                      <span>
                        {course.department} · Sec {course.section}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 mt-1.5">
                      {course.courseName}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {course.schedule} · Room {course.room}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="font-mono tabular-nums text-slate-700">
                      {count} Enrolled · {sessionsCount} Sessions
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCourseId(course.id);
                          setActiveTab("attendance");
                        }}
                        className="text-tenant font-semibold hover:underline cursor-pointer"
                      >
                        Attendance
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCourseId(course.id);
                          setActiveTab("marks");
                        }}
                        className="text-slate-700 font-semibold hover:underline cursor-pointer"
                      >
                        Marks
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Interactive Attendance Sheet */}
        {activeTab === "attendance" && selectedCourse && (
          <div className="erp-card p-5 space-y-4">
            <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">
                  {vocab.attendanceTitle} — {selectedCourse.courseCode}
                </h2>
                <p className="text-xs text-slate-500">
                  {vocab.attendanceSubtitle} · {courseSessions.length} recorded
                  session(s). Bars turn Amber/Rose below {attendanceThreshold}% exam threshold.
                </p>
              </div>

              {/* Live Present/Absent/Late Counters */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                  Present: {attendanceCounts.present}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                  Late: {attendanceCounts.late}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                  Absent: {attendanceCounts.absent}
                </span>
              </div>
            </div>

            {/* Session Controls Toolbar */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-3">
                <label
                  htmlFor="attendance-date"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Session Date
                </label>
                <input
                  id="attendance-date"
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg ring-tenant"
                />
              </div>
              <div className="md:col-span-5">
                <label
                  htmlFor="attendance-topic"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Session Topic
                </label>
                <input
                  id="attendance-topic"
                  type="text"
                  value={sessionTopic}
                  onChange={(e) => setSessionTopic(e.target.value)}
                  placeholder="Enter lecture or lab topic..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg ring-tenant"
                />
              </div>
              <div className="md:col-span-4 flex flex-wrap sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={handleExportAttendanceCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={handleMarkAllPresent}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-tenant" />
                  Mark All Present
                </button>
                <button
                  type="button"
                  onClick={handleSaveAttendance}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Attendance
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5 w-52">Cumulative Attendance</th>
                    <th className="px-4 py-2.5">Exam Gate</th>
                    <th className="px-4 py-2.5 text-right">
                      Toggle ({sessionDate})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {enrolledRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan="4"
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        No students enrolled in this course section yet.
                      </td>
                    </tr>
                  ) : (
                    enrolledRows.map(({ student }) => {
                      const stats = computeCourseAttendancePercent(
                        courseSessions,
                        student.id,
                        tenantLeaveRequests,
                        selectedCourse.id
                      );
                      const hasWaiver = tenantWaivers.some(
                        (w) =>
                          w.studentId === student.id &&
                          w.courseId === selectedCourse.id
                      );
                      const belowThreshold =
                        !stats.hasRecordedSessions || stats.percent < attendanceThreshold;
                      const nearThreshold =
                        stats.hasRecordedSessions &&
                        stats.percent >= attendanceThreshold &&
                        stats.percent < attendanceThreshold + 5;
                      const currentMark = draftAttendance[student.id] || "Present";

                      return (
                        <tr key={student.id} className="hover:bg-slate-50/80">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-tenant-tint text-tenant border border-tenant-soft flex items-center justify-center text-xs font-bold shrink-0">
                                {getInitials(student.name)}
                              </div>
                              <div>
                                <div className="font-medium text-slate-900">
                                  {student.name}
                                </div>
                                <div className="font-mono text-xs text-slate-500 tabular-nums">
                                  {student.idNumber}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                                <span
                                  className={
                                    belowThreshold
                                      ? "text-rose-700 font-bold"
                                      : nearThreshold
                                      ? "text-amber-700 font-bold"
                                      : "text-emerald-700 font-bold"
                                  }
                                >
                                  {stats.percent}%
                                </span>
                                <span className="text-slate-400">
                                  {stats.attended}/{stats.total}
                                  {stats.excusedCount > 0 ? ` (${stats.excusedCount} excused)` : ""}
                                </span>
                              </div>
                              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    belowThreshold
                                      ? "bg-rose-500"
                                      : nearThreshold
                                      ? "bg-amber-500"
                                      : "bg-emerald-600"
                                  }`}
                                  style={{
                                    width: `${Math.min(100, stats.percent)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {hasWaiver ? (
                              <StatusBadge status="Waived" label="Admin Waived" />
                            ) : !stats.hasRecordedSessions ? (
                              <StatusBadge status="No Classes Recorded" />
                            ) : belowThreshold ? (
                              <StatusBadge status="Blocked" label={`Shortage (<${attendanceThreshold}%)`} />
                            ) : nearThreshold ? (
                              <StatusBadge status="Warning" label="Probation Watch" />
                            ) : (
                              <StatusBadge status="Cleared" label="Eligible" />
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 gap-0.5">
                              {[
                                { value: "Present", short: "P" },
                                { value: "Absent", short: "A" },
                                { value: "Late", short: "L" },
                              ].map((opt) => (
                                <button
                                  key={opt.value}
                                  type="button"
                                  aria-label={`Mark ${opt.value} for ${student.name}`}
                                  onClick={() =>
                                    setDraftAttendance((prev) => ({
                                      ...prev,
                                      [student.id]: opt.value,
                                    }))
                                  }
                                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                                    currentMark === opt.value
                                      ? opt.value === "Present"
                                        ? "bg-emerald-600 text-white shadow-2xs"
                                        : opt.value === "Late"
                                        ? "bg-amber-500 text-white shadow-2xs"
                                        : "bg-rose-600 text-white shadow-2xs"
                                      : "text-slate-600 hover:bg-white"
                                  }`}
                                >
                                  {opt.short} · {opt.value}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Spreadsheet Marks Entry Grid */}
        {activeTab === "marks" && selectedCourse && (
          <div className="space-y-4 pb-16">
            <div className="erp-card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Spreadsheet Marks Entry Grid — {selectedCourse.courseCode}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Use <kbd className="px-1 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono text-[10px]">Enter</kbd> or{" "}
                    <kbd className="px-1 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono text-[10px]">↑ / ↓</kbd> to move down/up columns · Live{" "}
                    {activeTenant.mode === "University"
                      ? "UGC 4.00 Uniform Scale"
                      : "NCTB 5.00 Scale"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {activeTenant.mode !== "University" && (
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setMarkFormatMode("continuous")}
                        className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                          markFormatMode === "continuous"
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-600"
                        }`}
                      >
                        Term (CA/Mid/Final)
                      </button>
                      <button
                        type="button"
                        onClick={() => setMarkFormatMode("cq_mcq")}
                        className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                          markFormatMode === "cq_mcq"
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-600"
                        }`}
                      >
                        Board (CQ/MCQ/Prac)
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleExportMarksCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                  {invalidCell && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1 rounded-full">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {invalidCell}
                    </span>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Student</th>
                      {markComponents.map((comp) => (
                        <th key={comp.key} className="px-3 py-2.5 text-center">
                          {comp.full}
                        </th>
                      ))}
                      <th className="px-3 py-2.5 text-center">Status</th>
                      <th className="px-3 py-2.5 text-right">Total (100)</th>
                      <th className="px-3 py-2.5 text-center">Grade</th>
                      <th className="px-3 py-2.5 text-right">GP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {enrolledRows.map(({ enr, student }, rowIdx) => {
                      const specialStatus =
                        enr.status === "W" || enr.status === "I" ? enr.status : null;
                      const total = calculateTotalMarks(enr.marks);
                      const grade = getGradeForMarks(
                        total,
                        activeTenant.gradingScale
                      );
                      return (
                        <tr key={enr.id} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-slate-900">
                              {student.name}
                            </div>
                            <div className="text-xs font-mono tabular-nums text-slate-500">
                              {student.idNumber}
                            </div>
                          </td>
                          {markComponents.map((comp, colIdx) => (
                            <td key={comp.key} className="px-2 py-2 text-center">
                              <input
                                ref={(el) => {
                                  gridRefs.current[`${rowIdx}-${colIdx}`] = el;
                                }}
                                aria-label={`${student.name} ${comp.label} marks`}
                                type="number"
                                min="0"
                                max={comp.max}
                                disabled={Boolean(specialStatus)}
                                value={enr.marks?.[comp.key] ?? 0}
                                onKeyDown={(e) =>
                                  handleCellKeyDown(e, rowIdx, colIdx)
                                }
                                onChange={(e) => {
                                  const raw = Number(e.target.value || 0);
                                  if (raw < 0 || raw > comp.max) {
                                    setInvalidCell(
                                      `${comp.label} clamped to 0–${comp.max}`
                                    );
                                    setTimeout(() => setInvalidCell(null), 2500);
                                  }
                                  const val = Math.max(
                                    0,
                                    Math.min(comp.max, raw)
                                  );
                                  const payload =
                                    markFormatMode === "cq_mcq" &&
                                    activeTenant.mode !== "University"
                                      ? {
                                          markFormat: "cq_mcq",
                                          cq: enr.marks?.cq ?? 0,
                                          mcq: enr.marks?.mcq ?? 0,
                                          practical: enr.marks?.practical ?? 0,
                                          [comp.key]: val,
                                        }
                                      : { [comp.key]: val };
                                  updateStudentMarks(enr.id, payload);
                                }}
                                className="w-16 px-2 py-1.5 text-center font-mono text-xs tabular-nums border border-slate-300 rounded-md ring-tenant bg-white disabled:bg-slate-100 disabled:text-slate-400"
                              />
                            </td>
                          ))}
                          <td className="px-2 py-2 text-center">
                            <select
                              aria-label={`Enrollment status for ${student.name}`}
                              value={enr.status || "Enrolled"}
                              onChange={(e) =>
                                setEnrollmentStatus(enr.id, e.target.value)
                              }
                              className="px-2 py-1 text-xs font-mono border border-slate-300 rounded-md bg-white ring-tenant"
                            >
                              <option value="Enrolled">Graded</option>
                              <option value="W">W (Withdrawn)</option>
                              <option value="I">I (Incomplete)</option>
                            </select>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                            {specialStatus ? "—" : total}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <StatusBadge
                              status={
                                specialStatus
                                  ? specialStatus
                                  : grade.letter === "F"
                                  ? "Blocked"
                                  : "Cleared"
                              }
                              label={specialStatus || grade.letter}
                            />
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-800">
                            {specialStatus ? "—" : grade.point.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Sticky Bottom Publish Bar */}
            <div className="sticky bottom-4 z-20 erp-card px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-tenant-soft bg-white/95 backdrop-blur-xs shadow-lg">
              <div className="text-xs text-slate-600">
                Editing{" "}
                <span className="font-mono font-bold text-tenant">
                  {selectedCourse.courseCode}
                </span>{" "}
                · <span className="font-mono tabular-nums">{enrolledRows.length}</span>{" "}
                student grade records synced automatically
              </div>
              <button
                type="button"
                onClick={() => {
                  saveCourseMarksAudit(selectedCourse.courseCode);
                  addToast({
                    title: "Marks & Grades Published",
                    description: `${selectedCourse.courseCode} transcripts and OBE CO attainment updated.`,
                    variant: "success",
                  });
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg transition-colors whitespace-nowrap cursor-pointer shadow-xs"
              >
                <CheckCircle2 className="w-4 h-4" />
                Save &amp; Publish Marks
              </button>
            </div>
          </div>
        )}

        {/* OBE CO-PO Interactive Matrix (University only) */}
        {activeTab === "obe" &&
          activeTenant.mode === "University" &&
          selectedCourse &&
          courseObeConfig && (
          <div className="space-y-5">
            <div className="erp-card p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Assessment-to-CO Mapping &amp; Live CO Attainment —{" "}
                  {selectedCourse.courseCode}
                </h2>
                <p className="text-xs text-slate-500">
                  Threshold: &ge; {activeTenant.obeThreshold || 60}% marks in
                  mapped components
                </p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { key: "quiz", label: "Quiz (10 marks)" },
                  { key: "assignment", label: "Assignment (10 marks)" },
                  { key: "midterm", label: "Midterm Exam (30 marks)" },
                  { key: "final", label: "Final Exam (50 marks)" },
                ].map((comp) => (
                  <div
                    key={comp.key}
                    className="p-3 border border-slate-200 rounded-lg bg-slate-50"
                  >
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {comp.label}
                    </label>
                    <select
                      value={courseObeConfig.assessmentCoMap?.[comp.key] || "CO1"}
                      onChange={(e) =>
                        updateAssessmentCoMap(
                          selectedCourse.id,
                          comp.key,
                          e.target.value
                        )
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-semibold border border-slate-300 rounded-md bg-white ring-tenant"
                    >
                      {COURSE_OUTCOMES.map((co) => (
                        <option key={co} value={co}>
                          Mapped to {co}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                {COURSE_OUTCOMES.map((co) => {
                  const res = courseCOAttainment[co] || {
                    attainmentPercent: 0,
                    attainedCount: 0,
                    totalStudents: 0,
                  };
                  const met =
                    res.attainmentPercent >= (activeTenant.obeThreshold || 60);
                  return (
                    <div
                      key={co}
                      className="border border-slate-200 rounded-lg p-3.5 bg-white"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-slate-900">
                          {co}
                        </span>
                        <StatusBadge
                          status={met ? "Attained" : "Below Benchmark"}
                        />
                      </div>
                      <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
                        {res.attainmentPercent}%
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {res.attainedCount}/{res.totalStudents} students &ge;{" "}
                        {activeTenant.obeThreshold || 60}%
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive Click-to-Cycle CO-PO Correlation Matrix */}
            <div className="erp-card p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Interactive CO–PO Correlation Matrix
                  </h3>
                  <p className="text-xs text-slate-500">
                    Click any cell to cycle weight: 0 (None) → 1 (Low) → 2
                    (Medium) → 3 (High)
                  </p>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 font-mono">
                    0
                  </span>
                  <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 font-mono">
                    1 Low
                  </span>
                  <span className="px-2 py-0.5 rounded bg-tenant-tint text-tenant-strong border border-tenant-soft font-mono">
                    2 Med
                  </span>
                  <span className="px-2 py-0.5 rounded bg-tenant text-white font-mono font-bold">
                    3 High
                  </span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-slate-700">
                        CO \ PO
                      </th>
                      {PROGRAM_OUTCOMES.map((po) => (
                        <th
                          key={po.code}
                          className="px-2 py-2 text-center font-mono font-semibold text-slate-700"
                          title={po.title}
                        >
                          {po.code}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {COURSE_OUTCOMES.map((co) => (
                      <tr key={co}>
                        <td className="px-3 py-2 font-mono font-bold text-slate-900">
                          {co}
                        </td>
                        {PROGRAM_OUTCOMES.map((po) => {
                          const weight =
                            courseObeConfig.coPoMatrix?.[co]?.[po.code] || 0;
                          return (
                            <td key={po.code} className="px-1 py-1.5 text-center">
                              <button
                                type="button"
                                aria-label={`${co} to ${po.code} correlation weight ${weight}`}
                                onClick={() =>
                                  cycleCoPoWeight(co, po.code, weight)
                                }
                                className={`w-10 h-8 rounded-md font-mono tabular-nums transition-all cursor-pointer border ${
                                  weight === 3
                                    ? "bg-tenant text-white border-tenant font-bold shadow-2xs"
                                    : weight === 2
                                    ? "bg-tenant-tint-strong text-tenant-strong border-tenant-soft font-semibold"
                                    : weight === 1
                                    ? "bg-sky-50 text-sky-800 border-sky-200 font-medium"
                                    : "bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100"
                                }`}
                              >
                                {weight}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        {activeTab === "routine" && <ClassRoutineBoard />}

        {activeTab === "tabulation" && (
          <div className="space-y-4">
            <div className="erp-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Award className="w-4 h-4 text-tenant" />
                  Tabulation Sheet &amp; Merit Ranking — {activeTenant.activeTerm}
                </h2>
                <p className="text-xs text-slate-500">
                  {activeTenant.mode === "University" ? "UGC 4.00 Scale" : "NCTB 5.00 Scale"} · Live grade computation
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 no-print">
                <select
                  aria-label="Filter tabulation by department"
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
                  Print
                </button>
              </div>
            </div>

            <div className="erp-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Merit</th>
                      <th className="px-4 py-2.5">Student</th>
                      <th className="px-4 py-2.5">{vocab.unitLabel}</th>
                      <th className="px-4 py-2.5 text-right">Total Marks</th>
                      <th className="px-4 py-2.5 text-right">{vocab.termMetricLabel}</th>
                      <th className="px-4 py-2.5">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {tabulationRows.map((row) => (
                      <tr key={row.studentId} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono text-xs font-bold text-tenant tabular-nums">
                          {row.meritRank ? `#${row.meritRank}` : "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{row.name}</div>
                          <div className="font-mono text-xs text-slate-500">{row.idNumber}</div>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">{row.department}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">
                          {row.totalMarksSum}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold">
                          {row.gpa.toFixed(2)}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge
                            status={row.passed ? "Cleared" : "Blocked"}
                            label={row.passed ? "Passed" : "Failed"}
                          />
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
    </ERPShell>
  );
};

export default TeacherDashboard;
