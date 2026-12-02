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
} from "recharts";
import ERPShell from "../../components/Layout/ERPShell";
import StatusBadge from "../../components/Common/StatusBadge";
import { useERPStore } from "../../contexts/ERPStoreContext";
import {
  COURSE_OUTCOMES,
  PROGRAM_OUTCOMES,
  computeProgramPOAttainment,
} from "../../utils/obeEngine";

const IQAC_NAV = [
  { id: "analytics", label: "PO1–PO12 Analytics", icon: Award },
  { id: "co-benchmark", label: "CO1–CO4 Benchmarks", icon: BarChart3 },
  { id: "matrix", label: "CO–PO Matrix Audit", icon: Grid3X3 },
];

const IQACDashboard = () => {
  const {
    activeTenant,
    tenantCourses,
    tenantEnrollments,
    obeConfigs,
    updateObeThreshold,
  } = useERPStore();

  const [activeTab, setActiveTab] = useState("analytics");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");

  const threshold = activeTenant.obeThreshold || 60;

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
  };

  return (
    <ERPShell navItems={IQAC_NAV} activeTab={activeTab} onTabChange={setActiveTab}>
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              IQAC & OBE Accreditation Analytics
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
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Departments</option>
              {activeTenant.departments.map((d) => (
                <option key={d} value={d}>
                  {d} Department
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 px-3 py-1 bg-white border border-slate-300 rounded-md text-xs">
              <span className="text-slate-600">CO Threshold:</span>
              <input
                type="number"
                min="40"
                max="85"
                value={threshold}
                onChange={(e) => updateObeThreshold(e.target.value)}
                className="w-12 font-mono font-semibold text-slate-900 focus:outline-none text-right"
              />
              <span>%</span>
            </div>

            <button
              type="button"
              onClick={handleDownloadComplianceReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download Compliance Summary
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Mean PO Attainment</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
              {avgPoAttainment}%
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">POs Meeting Benchmark</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {attainedPoCount}{" "}
              <span className="text-sm font-normal text-slate-400">
                / {mappedPoCount} mapped
              </span>
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Courses Audited</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {courseBreakdowns.length}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Accreditation Benchmark</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              &ge; {threshold}%
            </p>
          </div>
        </div>

        {/* PO1-PO12 Radar & Bar Charts */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  Program Outcome (PO1–PO12) Attainment Radar
                </h3>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={poChartData}>
                      <PolarGrid stroke="#cbd5e1" />
                      <PolarAngleAxis dataKey="code" tick={{ fontSize: 11 }} />
                      <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                      <Radar
                        name="Achieved %"
                        dataKey="attainment"
                        stroke="#0f766e"
                        fill="#0f766e"
                        fillOpacity={0.28}
                      />
                      <Radar
                        name="Benchmark"
                        dataKey="target"
                        stroke="#64748b"
                        fill="none"
                        strokeDasharray="4 4"
                      />
                      <Tooltip />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  PO Attainment vs {threshold}% Accreditation Benchmark
                </h3>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={poChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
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
                        fill="#0f766e"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* PO Detail Table */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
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
                        <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">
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
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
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
                          <span className="font-mono text-xs font-semibold text-slate-800 mr-2">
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

        {/* CO-PO Matrix Overview */}
        {activeTab === "matrix" && (
          <div className="space-y-4">
            {courseBreakdowns.map(({ course, config }) => (
              <div
                key={course.id}
                className="bg-white border border-slate-200 rounded-lg p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    <span className="font-mono text-emerald-800 mr-2">
                      {course.courseCode}
                    </span>
                    {course.courseName}
                  </h3>
                  <span className="text-xs text-slate-500">
                    {course.department} · {course.credits} Credits
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border border-slate-200">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="px-2.5 py-1.5 text-left">CO</th>
                        {PROGRAM_OUTCOMES.map((po) => (
                          <th
                            key={po.code}
                            className="px-2 py-1.5 text-center font-mono"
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
                                className={`px-2 py-1.5 text-center font-mono ${
                                  w === 3
                                    ? "bg-emerald-50 text-emerald-900 font-bold"
                                    : w === 2
                                    ? "bg-teal-50 text-teal-800"
                                    : w === 1
                                    ? "text-slate-700"
                                    : "text-slate-300"
                                }`}
                              >
                                {w || "·"}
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
