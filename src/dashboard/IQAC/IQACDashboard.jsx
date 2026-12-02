import React, { useState, useMemo } from "react";
import { Award, BarChart3, Grid3X3, Download, Printer } from "lucide-react";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Legend,
} from "recharts";
import ERPShell from "../../components/Layout/ERPShell";
import StatusBadge from "../../components/Common/StatusBadge";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";
import {
  COURSE_OUTCOMES,
  PROGRAM_OUTCOMES,
  computeProgramPOAttainment,
} from "../../utils/obeEngine";

const IQAC_NAV = [
  { id: "analytics", label: "IQAC Attainment Analytics", icon: Award, group: "quality" },
  { id: "co-benchmark", label: "CO1–CO4 Benchmarks", icon: BarChart3, group: "quality" },
  { id: "matrix", label: "CO–PO Heatmap", icon: Grid3X3, group: "quality" },
];

const IQACDashboard = () => {
  const {
    activeTenant,
    tenantCourses,
    tenantEnrollments,
    obeConfigs,
    updateObeThreshold,
    updateCoPoMatrix,
  } = useERPStore();
  const { addToast } = useUI();

  const [activeTab, setActiveTab] = useState("analytics");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");

  const threshold = activeTenant.obeThreshold || 60;
  const themeColor = activeTenant.id === "umsc" ? "#1d4ed8" : "#0f766e";

  const { poChartData, courseBreakdowns } = useMemo(
    () =>
      computeProgramPOAttainment({
        courses: tenantCourses,
        enrollments: tenantEnrollments,
        obeConfigs,
        thresholdPercent: threshold,
        departmentFilter,
      }),
    [tenantCourses, tenantEnrollments, obeConfigs, threshold, departmentFilter]
  );

  const mappedPoCount = poChartData.filter((p) => p.status !== "Unmapped").length;
  const attainedPoCount = poChartData.filter(
    (p) => p.status === "Attained"
  ).length;
  const avgPoAttainment =
    mappedPoCount > 0
      ? (
          poChartData
            .filter((p) => p.status !== "Unmapped")
            .reduce((acc, p) => acc + p.attainment, 0) / mappedPoCount
        ).toFixed(1)
      : "0.0";

  const handleDownloadComplianceReport = () => {
    const lines = [
      `IQAC / OBE ACCREDITATION COMPLIANCE SUMMARY`,
      `Institution: ${activeTenant.name} (${activeTenant.shortCode})`,
      `Regulatory Body: ${activeTenant.regulatoryBody}`,
      `Active Term: ${activeTenant.activeTerm}`,
      `Department Scope: ${departmentFilter}`,
      `CO Attainment Threshold: >= ${threshold}%`,
      `Generated: ${new Date().toISOString()}`,
      ``,
      `--- PROGRAM OUTCOME (PO1 - PO12) ATTAINMENT ---`,
      ...poChartData.map(
        (p) =>
          `${p.code} (${p.title}): ${p.attainment}% [Target: ${p.target}%] - ${p.status}`
      ),
      ``,
      `--- COURSE OUTCOME (CO1 - CO4) BREAKDOWN ---`,
      ...courseBreakdowns.map(
        ({ course, coAttainment }) =>
          `${course.courseCode} ${course.courseName}: ` +
          COURSE_OUTCOMES.map(
            (co) => `${co}=${coAttainment[co]?.attainmentPercent || 0}%`
          ).join(", ")
      ),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeTenant.shortCode}_IQAC_OBE_Compliance_${departmentFilter}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    addToast({
      title: "Compliance Report Downloaded",
      description: `${activeTenant.shortCode}_IQAC_OBE_Compliance_${departmentFilter}.txt`,
      variant: "success",
    });
  };

  return (
    <ERPShell navItems={IQAC_NAV} activeTab={activeTab} onTabChange={setActiveTab}>
      <div className="space-y-6 animate-fade-up">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              IQAC &amp; OBE Accreditation Analytics
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeTenant.name} ·{" "}
              {activeTenant.obeEnabled
                ? "Full BAETE / UGC Outcome-Based Education Mode"
                : "NCTB Academic Quality Assurance & CO Readiness Preview"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 no-print">
            <select
              aria-label="Filter by department"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white ring-tenant"
            >
              <option value="ALL">All Departments</option>
              {activeTenant.departments.map((d) => (
                <option key={d} value={d}>
                  {d} Department
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs">
              <span className="text-slate-600">CO Threshold:</span>
              <input
                type="number"
                min="40"
                max="85"
                value={threshold}
                onChange={(e) => updateObeThreshold(e.target.value)}
                className="w-12 font-mono font-semibold text-slate-900 focus:outline-none text-right tabular-nums"
              />
              <span>%</span>
            </div>

            <button
              type="button"
              onClick={handleDownloadComplianceReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download Compliance Summary
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="erp-card p-4">
            <p className="text-xs text-slate-500">Mean PO Attainment</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-tenant mt-1">
              {avgPoAttainment}%
            </p>
          </div>
          <div className="erp-card p-4">
            <p className="text-xs text-slate-500">POs Meeting Benchmark</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
              {attainedPoCount}{" "}
              <span className="text-sm font-normal text-slate-400">
                / {mappedPoCount} mapped
              </span>
            </p>
          </div>
          <div className="erp-card p-4">
            <p className="text-xs text-slate-500">Courses Audited</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
              {courseBreakdowns.length}
            </p>
          </div>
          <div className="erp-card p-4">
            <p className="text-xs text-slate-500">Accreditation Benchmark</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
              &ge; {threshold}%
            </p>
          </div>
        </div>

        {/* PO1-PO12 Radar & Bar Charts */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="erp-card p-5">
                <h2 className="text-sm font-semibold text-slate-900 mb-3">
                  Program Outcome (PO1–PO12) Attainment Radar
                </h2>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={poChartData}>
                      <PolarGrid stroke="#cbd5e1" />
                      <PolarAngleAxis dataKey="code" tick={{ fontSize: 11 }} />
                      <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                      <Radar
                        name="Achieved %"
                        dataKey="attainment"
                        stroke={themeColor}
                        fill={themeColor}
                        fillOpacity={0.28}
                      />
                      <Radar
                        name="Target Benchmark"
                        dataKey="target"
                        stroke="#64748b"
                        fill="none"
                        strokeDasharray="4 4"
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Tooltip />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="erp-card p-5">
                <h2 className="text-sm font-semibold text-slate-900 mb-3">
                  PO Attainment vs {threshold}% Accreditation Benchmark
                </h2>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={poChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <ReferenceLine
                        y={threshold}
                        stroke="#d97706"
                        strokeDasharray="4 4"
                      />
                      <Bar
                        dataKey="attainment"
                        name="Attainment %"
                        fill={themeColor}
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* PO Detail Table */}
            <div className="erp-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Code</th>
                      <th className="px-4 py-2.5">Program Outcome Descriptor</th>
                      <th className="px-4 py-2.5 text-right">
                        Contributing Courses
                      </th>
                      <th className="px-4 py-2.5 text-right">Achieved %</th>
                      <th className="px-4 py-2.5">Compliance Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {poChartData.map((po) => (
                      <tr key={po.code} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-semibold text-tenant">
                          {po.code}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">{po.title}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600">
                          {po.contributingCourses}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                          {po.attainment}%
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={po.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* CO1-CO4 Benchmark Analysis */}
        {activeTab === "co-benchmark" && (
          <div className="erp-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-900">
                Course Outcome (CO1–CO4) Benchmark Analysis
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-white border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Course</th>
                    <th className="px-4 py-2.5">Dept</th>
                    {COURSE_OUTCOMES.map((co) => (
                      <th key={co} className="px-4 py-2.5 text-right font-mono">
                        {co}
                      </th>
                    ))}
                    <th className="px-4 py-2.5 text-right">Course Avg</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {courseBreakdowns.map(({ course, coAttainment }) => {
                    const avg = (
                      COURSE_OUTCOMES.reduce(
                        (acc, co) =>
                          acc + (coAttainment[co]?.attainmentPercent || 0),
                        0
                      ) / 4
                    ).toFixed(1);
                    return (
                      <tr key={course.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs font-semibold text-tenant mr-2">
                            {course.courseCode}
                          </span>
                          <span className="text-slate-900 font-medium">
                            {course.courseName}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {course.department}
                        </td>
                        {COURSE_OUTCOMES.map((co) => {
                          const val = coAttainment[co]?.attainmentPercent || 0;
                          return (
                            <td
                              key={co}
                              className={`px-4 py-3 text-right font-mono tabular-nums font-semibold ${
                                val >= threshold
                                  ? "text-emerald-700"
                                  : "text-rose-700"
                              }`}
                            >
                              {val}%
                            </td>
                          );
                        })}
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-slate-900">
                          {avg}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Interactive CO-PO Matrix Heatmap */}
        {activeTab === "matrix" && (
          <div className="space-y-4">
            {courseBreakdowns.map(({ course, config }) => (
              <div key={course.id} className="erp-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      <span className="font-mono text-tenant mr-2">
                        {course.courseCode}
                      </span>
                      {course.courseName}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Click any cell to adjust correlation weight (0 → 1 → 2 → 3)
                    </p>
                  </div>
                  <span className="text-xs text-slate-500">
                    {course.department} · {course.credits} Credits
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="px-2.5 py-1.5 text-left">CO</th>
                        {PROGRAM_OUTCOMES.map((po) => (
                          <th
                            key={po.code}
                            className="px-2 py-1.5 text-center font-mono"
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
                          <td className="px-2.5 py-1.5 font-mono font-semibold">
                            {co}
                          </td>
                          {PROGRAM_OUTCOMES.map((po) => {
                            const w = config.coPoMatrix?.[co]?.[po.code] || 0;
                            return (
                              <td
                                key={po.code}
                                className="px-1 py-1 text-center"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCoPoMatrix(
                                      course.id,
                                      co,
                                      po.code,
                                      (w + 1) % 4
                                    )
                                  }
                                  className={`w-9 h-7 rounded font-mono tabular-nums cursor-pointer transition-colors ${
                                    w === 3
                                      ? "bg-tenant text-white font-bold"
                                      : w === 2
                                      ? "bg-tenant-tint-strong text-tenant-strong font-semibold"
                                      : w === 1
                                      ? "bg-sky-50 text-sky-800"
                                      : "text-slate-300 hover:bg-slate-100"
                                  }`}
                                >
                                  {w || "·"}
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
            ))}
          </div>
        )}
      </div>
    </ERPShell>
  );
};

export default IQACDashboard;
