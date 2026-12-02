import React, { useState, useMemo } from "react";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  UserCheck,
  UserPlus,
  ClipboardList,
  Search,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import ERPShell from "../../components/Layout/ERPShell";
import UserList from "../../components/Users/UserList";
import AllCourse from "../../components/AllCourse/AllCourse";
import AssignCourse from "../../components/AllCourse/AssignCourse";
import AdmissionPipeline from "../../components/Admin/AdmissionPipeline";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { formatBDT } from "../../utils/accountingEngine";
import {
  ATTENDANCE_THRESHOLD,
  computeCourseAttendancePercent,
} from "../../utils/examGatekeeper";

const ADMIN_NAV = [
  { id: "overview", label: "Tenant Overview", icon: LayoutDashboard },
  { id: "users", label: "Users & Roles", icon: Users },
  { id: "courses", label: "Course Catalog", icon: BookOpen },
  { id: "assignments", label: "Faculty & Waivers", icon: UserCheck },
  { id: "admissions", label: "Admissions Pipeline", icon: UserPlus },
  { id: "audit", label: "System Audit Logs", icon: ClipboardList },
];

const AdminDashboard = () => {
  const {
    activeTenant,
    tenantUsers,
    tenantCourses,
    tenantEnrollments,
    tenantAttendanceSessions,
    tenantWaivers,
    tenantLedger,
    tenantAdmissions,
    tenantAuditLogs,
  } = useERPStore();

  const [activeTab, setActiveTab] = useState("overview");
  const [auditSearch, setAuditSearch] = useState("");

  const metrics = useMemo(() => {
    const students = tenantUsers.filter((u) => u.role === "student");
    const faculty = tenantUsers.filter((u) => u.role === "teacher");
    const pendingAdmissions = tenantAdmissions.filter(
      (a) => a.stage !== "Approved & Enrolled"
    ).length;

    const collected = tenantLedger
      .filter((l) => l.type === "CREDIT" && l.category === "Payment")
      .reduce((acc, l) => acc + Number(l.amount || 0), 0);

    let compliantEnrollments = 0;
    tenantEnrollments.forEach((enr) => {
      const sessions = tenantAttendanceSessions.filter(
        (s) => s.courseId === enr.courseId
      );
      const stats = computeCourseAttendancePercent(sessions, enr.studentId);
      const hasWaiver = tenantWaivers.some(
        (w) => w.studentId === enr.studentId && w.courseId === enr.courseId
      );
      if (stats.percent >= ATTENDANCE_THRESHOLD || hasWaiver) {
        compliantEnrollments += 1;
      }
    });

    const attendanceCompliance =
      tenantEnrollments.length > 0
        ? Math.round((compliantEnrollments / tenantEnrollments.length) * 100)
        : 100;

    const deptChartData = activeTenant.departments.map((dept) => ({
      department: dept,
      students: students.filter((s) => s.department === dept).length,
      courses: tenantCourses.filter((c) => c.department === dept).length,
    }));

    return {
      studentCount: students.length,
      facultyCount: faculty.length,
      courseCount: tenantCourses.length,
      pendingAdmissions,
      collected,
      attendanceCompliance,
      deptChartData,
    };
  }, [
    activeTenant,
    tenantUsers,
    tenantCourses,
    tenantEnrollments,
    tenantAttendanceSessions,
    tenantWaivers,
    tenantLedger,
    tenantAdmissions,
  ]);

  const filteredLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return tenantAuditLogs.filter(
      (l) =>
        !q ||
        l.action.toLowerCase().includes(q) ||
        l.actor.toLowerCase().includes(q) ||
        l.detail.toLowerCase().includes(q)
    );
  }, [tenantAuditLogs, auditSearch]);

  return (
    <ERPShell navItems={ADMIN_NAV} activeTab={activeTab} onTabChange={setActiveTab}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Institution Admin Console
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeTenant.name} · {activeTenant.academicSystem} ·{" "}
              {activeTenant.activeTerm}
            </p>
          </div>
          <span className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded">
            {activeTenant.regulatoryBody}
          </span>
        </div>

        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <p className="text-xs text-slate-500">Enrolled Students</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {metrics.studentCount}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <p className="text-xs text-slate-500">Active Faculty</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {metrics.facultyCount}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <p className="text-xs text-slate-500">Offered Courses</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {metrics.courseCount}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <p className="text-xs text-slate-500">Attendance Compliance</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                  {metrics.attendanceCompliance}%
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4 col-span-2 lg:col-span-1">
                <p className="text-xs text-slate-500">Fee Collections</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {formatBDT(metrics.collected)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5">
                <h3 className="text-sm font-semibold text-slate-900 mb-4">
                  Department / Group Footprint ({activeTenant.shortCode})
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={metrics.deptChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="department" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar
                        dataKey="students"
                        name="Students"
                        fill="#0f766e"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="courses"
                        name="Courses"
                        fill="#64748b"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Recent Audit Activity
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("audit")}
                    className="text-xs font-medium text-emerald-700 hover:underline"
                  >
                    View all
                  </button>
                </div>
                <div className="space-y-3">
                  {tenantAuditLogs.slice(0, 5).map((log) => (
                    <div
                      key={log.id}
                      className="pb-3 border-b border-slate-100 last:border-0 last:pb-0 text-xs"
                    >
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="font-mono font-semibold text-slate-700">
                          {log.action}
                        </span>
                        <span className="font-mono tabular-nums">
                          {log.timestamp}
                        </span>
                      </div>
                      <p className="text-slate-700 mt-1">{log.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "users" && <UserList />}
        {activeTab === "courses" && <AllCourse />}
        {activeTab === "assignments" && <AssignCourse />}
        {activeTab === "admissions" && <AdmissionPipeline />}

        {activeTab === "audit" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  System Audit Logs
                </h2>
                <p className="text-xs text-slate-500">
                  Immutable tenant-scoped record of administrative, grading, and financial mutations
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filter audit logs..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Actor</th>
                      <th className="px-4 py-3">Event</th>
                      <th className="px-4 py-3">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {log.timestamp}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-800 whitespace-nowrap">
                          {log.actor}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-emerald-800 whitespace-nowrap">
                          {log.action}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {log.detail}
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
    </ERPShell>
  );
};

export default AdminDashboard;
