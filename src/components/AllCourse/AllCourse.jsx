import React, { useState, useMemo } from "react";
import { Search, Plus, Edit2, Trash2, X, BookOpen } from "lucide-react";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";
import { getPortalDomainVocabulary } from "../../utils/portalConfig";

const AllCourse = () => {
  const { activeTenant, tenantCourses, tenantUsers, saveCourse, deleteCourse } =
    useERPStore();
  const { addToast, requestConfirm } = useUI();
  const vocab = getPortalDomainVocabulary(activeTenant);

  const [searchQuery, setSearchQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [formData, setFormData] = useState({
    courseCode: "",
    courseName: "",
    department: activeTenant.departments[0] || "CSE",
    credits: 3,
    prerequisite: "None",
    section: "A",
    schedule: "Sun / Tue · 11:15 - 12:45",
    room: "AB-301",
    capacity: 45,
    facultyId: "",
  });

  const facultyList = useMemo(
    () => tenantUsers.filter((u) => u.role === "teacher"),
    [tenantUsers]
  );

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tenantCourses.filter((c) => {
      const matchesQ =
        !q ||
        c.courseCode.toLowerCase().includes(q) ||
        c.courseName.toLowerCase().includes(q) ||
        (c.prerequisite || "").toLowerCase().includes(q);
      const matchesDept = deptFilter === "all" || c.department === deptFilter;
      return matchesQ && matchesDept;
    });
  }, [tenantCourses, searchQuery, deptFilter]);

  const openModal = (course = null) => {
    if (course) {
      setEditingId(course.id);
      setFormData({
        courseCode: course.courseCode,
        courseName: course.courseName,
        department: course.department,
        credits: course.credits,
        prerequisite: course.prerequisite || "None",
        section: course.section || "A",
        schedule: course.schedule || "",
        room: course.room || "",
        capacity: course.capacity || 45,
        facultyId: course.facultyId || "",
      });
    } else {
      setEditingId(null);
      setFormData({
        courseCode: "",
        courseName: "",
        department: activeTenant.departments[0] || "CSE",
        credits: activeTenant.mode === "University" ? 3 : 1,
        prerequisite: "None",
        section: "A",
        schedule: "Sun / Tue · 11:15 - 12:45",
        room: "AB-301",
        capacity: 45,
        facultyId: facultyList[0]?.id || "",
      });
    }
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    saveCourse(
      {
        ...formData,
        credits: Number(formData.credits),
        capacity: Number(formData.capacity),
      },
      editingId
    );
    addToast({
      title: editingId ? "Course Updated" : "Course Created",
      description: `${formData.courseCode} — ${formData.courseName}`,
      variant: "success",
    });
    setModalOpen(false);
  };

  const handleDelete = (course) => {
    requestConfirm({
      title: `Delete ${course.courseCode}?`,
      message: `Removing "${course.courseName}" removes it from the active ${activeTenant.shortCode} catalog.`,
      confirmLabel: "Delete Course",
      variant: "danger",
      onConfirm: () => {
        deleteCourse(course.id);
        addToast({
          title: "Course Removed",
          description: `${course.courseCode} removed from catalog.`,
          variant: "warning",
        });
      },
    });
  };

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            {vocab.curriculumNavLabel}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {tenantCourses.length} offered {vocab.coursePlural.toLowerCase()} ·{" "}
            {activeTenant.activeTerm}
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add {vocab.courseLabel}
        </button>
      </div>

      <div className="erp-card p-3.5 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search by code, ${vocab.courseLabel.toLowerCase()}, or prerequisite...`}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
          />
        </div>
        <select
          aria-label={`Filter by ${vocab.unitLabel}`}
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
        >
          <option value="all">All {vocab.unitPlural}</option>
          {activeTenant.departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">{vocab.courseLabel} Title</th>
                <th className="px-4 py-3">{vocab.unitLabel}</th>
                <th className="px-4 py-3 text-right">{vocab.creditUnitPlural}</th>
                <th className="px-4 py-3">Prerequisite</th>
                <th className="px-4 py-3">Schedule &amp; Room</th>
                <th className="px-4 py-3">Assigned Instructor</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-4 py-10 text-center">
                    <div className="space-y-2">
                      <BookOpen className="w-7 h-7 text-slate-300 mx-auto" />
                      <p className="text-sm font-medium text-slate-700">
                        No courses match your search criteria
                      </p>
                      <button
                        type="button"
                        onClick={() => openModal()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-tenant rounded-md cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add First Course
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredCourses.map((course) => {
                  const faculty = facultyList.find(
                    (f) => f.id === course.facultyId
                  );
                  return (
                    <tr key={course.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-tenant whitespace-nowrap">
                        {course.courseCode}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {course.courseName}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {course.department} (Sec {course.section})
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                        {course.credits}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {course.prerequisite || "None"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {course.schedule} · {course.room}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {faculty?.name || course.facultyName || "Unassigned"}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => openModal(course)}
                          aria-label={`Edit ${course.courseCode}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(course)}
                          aria-label={`Delete ${course.courseCode}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-fade-up">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingId ? "Edit Course Catalog Entry" : "Add New Course"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close course modal"
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Course Code
                  </label>
                  <input
                    type="text"
                    value={formData.courseCode}
                    onChange={(e) =>
                      setFormData({ ...formData, courseCode: e.target.value })
                    }
                    placeholder="CSE-4201"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Course Title
                  </label>
                  <input
                    type="text"
                    value={formData.courseName}
                    onChange={(e) =>
                      setFormData({ ...formData, courseName: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department
                  </label>
                  <select
                    value={formData.department}
                    onChange={(e) =>
                      setFormData({ ...formData, department: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
                  >
                    {activeTenant.departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Credits
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="6"
                    value={formData.credits}
                    onChange={(e) =>
                      setFormData({ ...formData, credits: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Section
                  </label>
                  <input
                    type="text"
                    value={formData.section}
                    onChange={(e) =>
                      setFormData({ ...formData, section: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Prerequisite
                  </label>
                  <input
                    type="text"
                    value={formData.prerequisite}
                    onChange={(e) =>
                      setFormData({ ...formData, prerequisite: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg ring-tenant"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Class Schedule
                  </label>
                  <input
                    type="text"
                    value={formData.schedule}
                    onChange={(e) =>
                      setFormData({ ...formData, schedule: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Assigned Faculty
                  </label>
                  <select
                    value={formData.facultyId}
                    onChange={(e) =>
                      setFormData({ ...formData, facultyId: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
                  >
                    <option value="">Unassigned</option>
                    {facultyList.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.department})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
                >
                  {editingId ? "Save Changes" : "Create Course"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AllCourse;
