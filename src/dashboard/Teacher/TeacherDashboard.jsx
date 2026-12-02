import React, { useState, useMemo, useEffect } from "react";
import {
  BookOpen,
  ClipboardCheck,
  FileSpreadsheet,
  Network,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import ERPShell from "../../components/Layout/ERPShell";
import StatusBadge from "../../components/Common/StatusBadge";
import { useERPStore } from "../../contexts/ERPStoreContext";
import {
  calculateTotalMarks,
  getGradeForMarks,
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

const TEACHER_NAV = [
  { id: "courses", label: "Assigned Courses", icon: BookOpen },
  { id: "attendance", label: "Daily Attendance Sheet", icon: ClipboardCheck },
  { id: "marks", label: "Marks Entry Grid", icon: FileSpreadsheet },
  { id: "obe", label: "CO-PO Attainment", icon: Network },
];

const TeacherDashboard = () => {
  const {
    activeTenant,
    activeUser,
    tenantCourses,
    tenantUsers,
    tenantEnrollments,
    tenantAttendanceSessions,
    tenantWaivers,
    obeConfigs,
    markAttendance,
    updateStudentMarks,
    saveCourseMarksAudit,
    updateCoPoMatrix,
    updateAssessmentCoMap,
  } = useERPStore();

  const [activeTab, setActiveTab] = useState("attendance");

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
  const [draftAttendance, setDraftAttendance] = useState({});
  const [saveNotice, setSaveNotice] = useState("");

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

  const handleSaveAttendance = () => {
    if (!selectedCourse) return;
    markAttendance(selectedCourse.id, sessionDate, draftAttendance);
    setSaveNotice(
      `Attendance saved for ${selectedCourse.courseCode} (${sessionDate}).`
    );
    setTimeout(() => setSaveNotice(""), 3500);
  };

  const courseSessions = useMemo(() => {
    if (!selectedCourse) return [];
    return tenantAttendanceSessions.filter(
      (s) => s.courseId === selectedCourse.id
    );
  }, [selectedCourse, tenantAttendanceSessions]);

  // OBE Course Config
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

  return (
    <ERPShell navItems={TEACHER_NAV} activeTab={activeTab} onTabChange={setActiveTab}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Faculty Academic Workbench
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeUser?.name} · {activeUser?.designation} ·{" "}
              {activeTenant.activeTerm}
            </p>
          </div>
          {assignedCourses.length > 0 && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
                Active Course:
              </label>
              <select
                value={selectedCourse?.id || ""}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="px-3 py-1.5 text-sm font-medium border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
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

        {saveNotice && (
          <div className="flex items-center gap-2 p-3 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            {saveNotice}
          </div>
        )}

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
                  className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono font-semibold text-emerald-800">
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
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCourseId(course.id);
                        setActiveTab("attendance");
                      }}
                      className="text-emerald-700 font-semibold hover:underline"
                    >
                      Open Sheet
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Daily Attendance Sheet */}
        {activeTab === "attendance" && selectedCourse && (
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Daily Attendance Sheet — {selectedCourse.courseCode}:{" "}
                  {selectedCourse.courseName}
                </h2>
                <p className="text-xs text-slate-500">
                  Auto-computes cumulative percentage across {courseSessions.length}{" "}
                  recorded session(s) and flags students below 75% exam threshold
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                />
                <button
                  type="button"
                  onClick={handleSaveAttendance}
                  className="px-4 py-1.5 text-sm font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap"
                >
                  Save Attendance
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border border-slate-200">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Student ID</th>
                    <th className="px-4 py-2.5">Student Name</th>
                    <th className="px-4 py-2.5 text-right">Cumulative %</th>
                    <th className="px-4 py-2.5">Exam Gate</th>
                    <th className="px-4 py-2.5 text-right">
                      Mark Status ({sessionDate})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {enrolledRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan="5"
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        No students enrolled in this course section yet.
                      </td>
                    </tr>
                  ) : (
                    enrolledRows.map(({ student }) => {
                      const stats = computeCourseAttendancePercent(
                        courseSessions,
                        student.id
                      );
                      const hasWaiver = tenantWaivers.some(
                        (w) =>
                          w.studentId === student.id &&
                          w.courseId === selectedCourse.id
                      );
                      const belowThreshold = stats.percent < ATTENDANCE_THRESHOLD;
                      const currentMark = draftAttendance[student.id] || "Present";

                      return (
                        <tr key={student.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums">
                            {student.idNumber}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {student.name}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            <span
                              className={
                                belowThreshold
                                  ? "text-rose-700 font-semibold"
                                  : "text-emerald-800 font-semibold"
                              }
                            >
                              {stats.percent}%
                            </span>{" "}
                            <span className="text-xs text-slate-400">
                              ({stats.attended}/{stats.total})
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {hasWaiver ? (
                              <StatusBadge status="Waived" label="Admin Waived" />
                            ) : belowThreshold ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                Shortage (&lt;75%)
                              </span>
                            ) : (
                              <StatusBadge status="Cleared" label="Eligible" />
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 gap-0.5">
                              {["Present", "Late", "Absent"].map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() =>
                                    setDraftAttendance((prev) => ({
                                      ...prev,
                                      [student.id]: opt,
                                    }))
                                  }
                                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                                    currentMark === opt
                                      ? opt === "Present"
                                        ? "bg-emerald-700 text-white"
                                        : opt === "Late"
                                        ? "bg-amber-600 text-white"
                                        : "bg-rose-600 text-white"
                                      : "text-slate-600 hover:bg-white"
                                  }`}
                                >
                                  {opt}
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

        {/* Marks Entry Grid */}
        {activeTab === "marks" && selectedCourse && (
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Marks Entry Grid — {selectedCourse.courseCode}
                </h2>
                <p className="text-xs text-slate-500">
                  Live grading using {activeTenant.name}{" "}
                  {activeTenant.mode === "University"
                    ? "UGC 4.00 Uniform Scale"
                    : "NCTB 5.00 Scale"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  saveCourseMarksAudit(selectedCourse.courseCode);
                  setSaveNotice(
                    `Marks & grades published for ${selectedCourse.courseCode}.`
                  );
                  setTimeout(() => setSaveNotice(""), 3500);
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap"
              >
                Publish Course Grades
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border border-slate-200">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Student</th>
                    <th className="px-3 py-2.5 text-center">Quiz (10)</th>
                    <th className="px-3 py-2.5 text-center">Assignment (10)</th>
                    <th className="px-3 py-2.5 text-center">Midterm (30)</th>
                    <th className="px-3 py-2.5 text-center">Final (50)</th>
                    <th className="px-3 py-2.5 text-right">Total (100)</th>
                    <th className="px-3 py-2.5 text-center">Grade</th>
                    <th className="px-3 py-2.5 text-right">GP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {enrolledRows.map(({ enr, student }) => {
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
                          <div className="text-xs font-mono text-slate-500">
                            {student.idNumber}
                          </div>
                        </td>
                        {[
                          { key: "quiz", max: 10 },
                          { key: "assignment", max: 10 },
                          { key: "midterm", max: 30 },
                          { key: "final", max: 50 },
                        ].map((comp) => (
                          <td key={comp.key} className="px-2 py-2 text-center">
                            <input
                              type="number"
                              min="0"
                              max={comp.max}
                              value={enr.marks?.[comp.key] ?? 0}
                              onChange={(e) => {
                                const val = Math.max(
                                  0,
                                  Math.min(comp.max, Number(e.target.value || 0))
                                );
                                updateStudentMarks(enr.id, { [comp.key]: val });
                              }}
                              className="w-16 px-2 py-1 text-center font-mono text-xs tabular-nums border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-emerald-600"
                            />
                          </td>
                        ))}
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {total}
                        </td>
                        <td className="px-3 py-2.5 text-center font-semibold">
                          <span
                            className={
                              grade.letter === "F"
                                ? "text-rose-700"
                                : "text-emerald-800"
                            }
                          >
                            {grade.letter}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                          {grade.point.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CO-PO Attainment Mapping */}
        {activeTab === "obe" && selectedCourse && courseObeConfig && (
          <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Assessment-to-CO Mapping & Live CO Attainment —{" "}
                  {selectedCourse.courseCode}
                </h2>
                <p className="text-xs text-slate-500">
                  Threshold: &ge; {activeTenant.obeThreshold || 60}% marks in mapped
                  components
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
                    className="p-3 border border-slate-200 rounded-md bg-slate-50"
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
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-semibold border border-slate-300 rounded bg-white"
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

              {/* CO Attainment Summary */}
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
                      className="border border-slate-200 rounded-md p-3.5 bg-white"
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

            {/* CO-PO Correlation Matrix */}
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  CO–PO Correlation Matrix (0 = None, 1 = Low, 2 = Medium, 3 = High)
                </h3>
                <p className="text-xs text-slate-500">
                  Changes immediately recalculate IQAC Program Outcome (PO1–PO12)
                  rollups
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-slate-200">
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
                            <td key={po.code} className="px-1.5 py-2 text-center">
                              <select
                                value={weight}
                                onChange={(e) =>
                                  updateCoPoMatrix(
                                    selectedCourse.id,
                                    co,
                                    po.code,
                                    e.target.value
                                  )
                                }
                                className={`w-12 py-1 text-center font-mono rounded border ${
                                  weight === 3
                                    ? "bg-emerald-50 border-emerald-400 text-emerald-900 font-bold"
                                    : weight === 2
                                    ? "bg-teal-50 border-teal-300 text-teal-900"
                                    : weight === 1
                                    ? "bg-slate-50 border-slate-300 text-slate-800"
                                    : "bg-white border-slate-200 text-slate-400"
                                }`}
                              >
                                <option value={0}>0</option>
                                <option value={1}>1</option>
                                <option value={2}>2</option>
                                <option value={3}>3</option>
                              </select>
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
      </div>
    </ERPShell>
  );
};

export default TeacherDashboard;
