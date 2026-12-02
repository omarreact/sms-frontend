import React, { useState, useMemo } from "react";
import { UserCheck, ShieldAlert, CheckCircle2 } from "lucide-react";
import { useERPStore } from "../../contexts/ERPStoreContext";
import {
  ATTENDANCE_THRESHOLD,
  computeCourseAttendancePercent,
} from "../../utils/examGatekeeper";
import StatusBadge from "../Common/StatusBadge";

const AssignCourse = () => {
  const {
    tenantCourses,
    tenantUsers,
    tenantEnrollments,
    tenantAttendanceSessions,
    tenantWaivers,
    assignCourseToFaculty,
    grantAttendanceWaiver,
  } = useERPStore();

  const facultyList = useMemo(
    () => tenantUsers.filter((u) => u.role === "teacher"),
    [tenantUsers]
  );
  const students = useMemo(
    () => tenantUsers.filter((u) => u.role === "student"),
    [tenantUsers]
  );

  const [selectedCourseId, setSelectedCourseId] = useState(
    tenantCourses[0]?.id || ""
  );
  const [selectedFacultyId, setSelectedFacultyId] = useState(
    facultyList[0]?.id || ""
  );
  const [section, setSection] = useState("A");
  const [feedback, setFeedback] = useState("");
  const [waiverReason, setWaiverReason] = useState(
    "Verified Medical Leave (CMH / DMCH Certificate)"
  );

  // Find all enrollments currently below 75% attendance
  const shortageList = useMemo(() => {
    const items = [];
    tenantEnrollments.forEach((enr) => {
      const student = students.find((s) => s.id === enr.studentId);
      const course = tenantCourses.find((c) => c.id === enr.courseId);
      if (!student || !course) return;
      const sessions = tenantAttendanceSessions.filter(
        (s) => s.courseId === course.id
      );
      const stats = computeCourseAttendancePercent(sessions, student.id);
      if (stats.percent < ATTENDANCE_THRESHOLD) {
        const waiver = tenantWaivers.find(
          (w) => w.studentId === student.id && w.courseId === course.id
        );
        items.push({
          student,
          course,
          stats,
          waiver,
        });
      }
    });
    return items;
  }, [
    tenantEnrollments,
    students,
    tenantCourses,
    tenantAttendanceSessions,
    tenantWaivers,
  ]);

  const handleAssign = (e) => {
    e.preventDefault();
    if (!selectedCourseId || !selectedFacultyId) return;
    assignCourseToFaculty(selectedCourseId, selectedFacultyId, section);
    setFeedback("Faculty course assignment updated and recorded in audit log.");
    setTimeout(() => setFeedback(""), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Faculty Assignment Form */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Faculty Course Assignment
          </h2>
          <p className="text-xs text-slate-500">
            Assign courses and sections to teaching faculty for the active term
          </p>
        </div>

        {feedback && (
          <div className="flex items-center gap-2 p-3 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </div>
        )}

        <form
          onSubmit={handleAssign}
          className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Course
            </label>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {tenantCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.courseCode} — {c.courseName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Assign Faculty Member
            </label>
            <select
              value={selectedFacultyId}
              onChange={(e) => setSelectedFacultyId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {facultyList.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.department})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Section
            </label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </select>
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap"
          >
            <UserCheck className="w-4 h-4" />
            Assign Course
          </button>
        </form>

        <div className="overflow-x-auto pt-2">
          <table className="w-full text-sm text-left border border-slate-200 rounded">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Course</th>
                <th className="px-4 py-2.5">Department</th>
                <th className="px-4 py-2.5">Section</th>
                <th className="px-4 py-2.5">Assigned Faculty</th>
                <th className="px-4 py-2.5">Schedule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {tenantCourses.map((course) => {
                const faculty = facultyList.find(
                  (f) => f.id === course.facultyId
                );
                return (
                  <tr key={course.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      <span className="font-mono text-xs text-slate-600 mr-2">
                        {course.courseCode}
                      </span>
                      {course.courseName}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">
                      {course.department}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-mono">
                      {course.section}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-medium text-slate-800">
                      {faculty ? `${faculty.name} (${faculty.designation})` : "Unassigned"}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">
                      {course.schedule}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Attendance Exemption / Medical Waiver Manager */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              Attendance Shortage Waivers (&lt;75% Exam Gate Override)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Grant documented medical or official waivers to unblock eligible examinees
            </p>
          </div>
          <input
            type="text"
            value={waiverReason}
            onChange={(e) => setWaiverReason(e.target.value)}
            placeholder="Documented waiver reason..."
            className="w-full sm:w-80 px-3 py-1.5 text-xs border border-slate-300 rounded-md"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border border-slate-200">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Student</th>
                <th className="px-4 py-2.5">Course</th>
                <th className="px-4 py-2.5 text-right">Attendance</th>
                <th className="px-4 py-2.5">Gate Status</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {shortageList.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-4 py-6 text-center text-slate-500">
                    All enrolled students currently meet the 75% attendance requirement.
                  </td>
                </tr>
              ) : (
                shortageList.map(({ student, course, stats, waiver }) => (
                  <tr key={`${student.id}-${course.id}`}>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-slate-900">{student.name}</div>
                      <div className="text-xs font-mono text-slate-500">
                        {student.idNumber}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      <span className="font-mono font-semibold">{course.courseCode}</span>{" "}
                      · {course.courseName}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-rose-700 font-semibold">
                      {stats.percent}% ({stats.attended}/{stats.total})
                    </td>
                    <td className="px-4 py-2.5">
                      {waiver ? (
                        <StatusBadge status="Waived" label="Waived by Admin" />
                      ) : (
                        <StatusBadge status="Blocked" label="Below 75%" />
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {waiver ? (
                        <span className="text-xs text-slate-500">{waiver.reason}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            grantAttendanceWaiver(student.id, course.id, waiverReason)
                          }
                          className="px-3 py-1 text-xs font-medium text-white bg-emerald-700 rounded hover:bg-emerald-800 whitespace-nowrap"
                        >
                          Grant Medical Waiver
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AssignCourse;
