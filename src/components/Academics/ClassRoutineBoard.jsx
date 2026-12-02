import React, { useState, useMemo } from "react";
import {
  CalendarClock,
  AlertTriangle,
  CheckCircle2,
  Printer,
  Edit2,
  X,
} from "lucide-react";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";
import {
  ROUTINE_DAYS,
  parseScheduleString,
  detectRoutineConflicts,
} from "../../utils/institutionOperations";
import { getPortalDomainVocabulary } from "../../utils/portalConfig";

const DAY_LABELS = {
  Sat: "Saturday",
  Sun: "Sunday",
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
};

const ClassRoutineBoard = ({ canEdit = false, filterStudentCoursesOnly = false }) => {
  const {
    activeTenant,
    activeUser,
    tenantCourses,
    tenantUsers,
    tenantEnrollments,
    saveCourse,
  } = useERPStore();
  const { addToast } = useUI();
  const vocab = getPortalDomainVocabulary(activeTenant);

  const [deptFilter, setDeptFilter] = useState("all");
  const [editingCourse, setEditingCourse] = useState(null);
  const [slotForm, setSlotForm] = useState({ schedule: "", room: "", section: "A" });

  const relevantCourses = useMemo(() => {
    let base = tenantCourses;
    if (filterStudentCoursesOnly && activeUser?.id) {
      const myCourseIds = new Set(
        tenantEnrollments
          .filter((e) => e.studentId === activeUser.id)
          .map((e) => e.courseId)
      );
      base = base.filter((c) => myCourseIds.has(c.id));
    }
    if (deptFilter !== "all") {
      base = base.filter((c) => c.department === deptFilter);
    }
    return base;
  }, [
    tenantCourses,
    filterStudentCoursesOnly,
    activeUser,
    tenantEnrollments,
    deptFilter,
  ]);

  const conflictReport = useMemo(
    () =>
      detectRoutineConflicts(
        tenantCourses.map((c) => {
          const fac = tenantUsers.find((u) => u.id === c.facultyId);
          return { ...c, facultyName: fac?.name || c.facultyName || "" };
        })
      ),
    [tenantCourses, tenantUsers]
  );

  const dayColumns = useMemo(() => {
    const map = {};
    ROUTINE_DAYS.forEach((d) => {
      map[d] = [];
    });

    relevantCourses.forEach((course) => {
      const slots = parseScheduleString(course.schedule);
      const faculty = tenantUsers.find((u) => u.id === course.facultyId);
      slots.forEach((slot) => {
        if (!map[slot.day]) return;
        map[slot.day].push({
          ...slot,
          course,
          facultyName: faculty?.name || course.facultyName || "TBA",
        });
      });
    });

    ROUTINE_DAYS.forEach((d) => {
      map[d].sort((a, b) => a.startMin - b.startMin);
    });
    return map;
  }, [relevantCourses, tenantUsers]);

  const openSlotEditor = (course) => {
    setEditingCourse(course);
    setSlotForm({
      schedule: course.schedule || "Sun/Tue 09:30-11:00",
      room: course.room || "Room 101",
      section: course.section || "A",
    });
  };

  const handleSaveSlot = async (e) => {
    e.preventDefault();
    if (!editingCourse) return;
    await saveCourse(
      {
        ...editingCourse,
        schedule: slotForm.schedule,
        room: slotForm.room,
        section: slotForm.section,
      },
      editingCourse.id
    );
    addToast({
      title: "Routine Slot Updated",
      description: `${editingCourse.courseCode} updated to ${slotForm.schedule} (${slotForm.room}).`,
      variant: "success",
    });
    setEditingCourse(null);
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header & Controls */}
      <div className="erp-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-tenant" />
            Weekly Class Routine (Saturday – Thursday Academic Week)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {activeTenant.name} · {activeTenant.activeTerm} · Automatic Teacher, Room &amp; Section clash detection
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {!filterStudentCoursesOnly && (
            <select
              aria-label={`Filter routine by ${vocab.unitLabel}`}
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white ring-tenant"
            >
              <option value="all">All {vocab.unitPlural}</option>
              {(activeTenant.departments || []).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Routine
          </button>
        </div>
      </div>

      {/* Conflict Banner */}
      {conflictReport.hasConflicts ? (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            {conflictReport.conflicts.length} Timetable Clash(es) Detected
          </div>
          <ul className="space-y-1 text-xs text-amber-800 pl-6 list-disc">
            {conflictReport.conflicts.slice(0, 5).map((c, idx) => (
              <li key={idx}>{c.message}</li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          Zero faculty, room, or section schedule conflicts detected across {activeTenant.shortCode}.
        </div>
      )}

      {/* 6-Day Grid (Sat - Thu) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3">
        {ROUTINE_DAYS.map((day) => {
          const items = dayColumns[day] || [];
          return (
            <div
              key={day}
              className="border border-slate-200 rounded-xl p-3 bg-slate-50/80 space-y-2.5 flex flex-col"
            >
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-200">
                <h3 className="text-xs font-bold text-slate-900">
                  {DAY_LABELS[day]}
                </h3>
                <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                  {items.length}
                </span>
              </div>

              {items.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  No classes
                </p>
              ) : (
                <div className="space-y-2">
                  {items.map((item, idx) => (
                    <div
                      key={`${item.course.id}-${idx}`}
                      className="p-2.5 bg-white border border-slate-200 rounded-lg text-xs space-y-1 shadow-2xs"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono font-bold text-tenant">
                          {item.course.courseCode}
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openSlotEditor(item.course)}
                            aria-label={`Edit routine for ${item.course.courseCode}`}
                            className="p-1 text-slate-400 hover:text-tenant rounded cursor-pointer no-print"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <p className="font-semibold text-slate-900 leading-snug">
                        {item.course.courseName}
                      </p>
                      <p className="font-mono text-[11px] text-slate-700 tabular-nums">
                        {item.timeLabel}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.course.room || "TBA"} · Sec {item.course.section}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {item.facultyName}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Quick Slot Edit Modal */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-fade-up">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Edit Routine Slot — {editingCourse.courseCode}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSlot} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Weekly Schedule (e.g. Sun/Tue 09:30-11:00 or Sun-Thu 08:00-08:45)
                </label>
                <input
                  type="text"
                  value={slotForm.schedule}
                  onChange={(e) =>
                    setSlotForm({ ...slotForm, schedule: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg ring-tenant"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Room / Lab
                  </label>
                  <input
                    type="text"
                    value={slotForm.room}
                    onChange={(e) =>
                      setSlotForm({ ...slotForm, room: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Section
                  </label>
                  <input
                    type="text"
                    value={slotForm.section}
                    onChange={(e) =>
                      setSlotForm({ ...slotForm, section: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
                >
                  Save Schedule Slot
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClassRoutineBoard;
