import React, { useState, useMemo } from "react";
import {
  UserPlus,
  ArrowRight,
  CheckCircle2,
  X,
  LayoutGrid,
  Table2,
  Search,
  FileCheck2,
  Award,
  Mail,
  Phone,
  Calendar,
} from "lucide-react";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";
import { getInitials } from "../../utils/i18n";
import StatusBadge from "../Common/StatusBadge";
import { getPortalDomainVocabulary } from "../../utils/portalConfig";

const STAGES = [
  "Applicant Submitted",
  "Document Verified",
  "Admission Test Scored",
  "Approved & Enrolled",
];

const computeAdmissionMerit = (app, mode) => {
  const ssc = Number(app.sscGpa || 0);
  const hsc = Number(app.hscGpa || 0);
  const test = app.testScore !== null && app.testScore !== undefined ? Number(app.testScore) : null;

  if (mode === "University") {
    const gpaPoints = ssc * 4 + hsc * 6; // out of 50
    const score = test !== null ? gpaPoints + test * 0.5 : gpaPoints;
    return Number(score.toFixed(1));
  }
  if (mode === "College") {
    // SSC GPA weighted out of 100 (or blended with admission test if recorded)
    const sscOutOf100 = ssc * 20;
    const score = test !== null ? sscOutOf100 * 0.6 + test * 0.4 : sscOutOf100;
    return Number(score.toFixed(1));
  }
  const base = ssc * 10;
  return Number((test !== null ? base * 0.4 + test * 0.6 : base).toFixed(1));
};

const AdmissionPipeline = () => {
  const {
    activeTenant,
    tenantAdmissions,
    submitApplicant,
    advanceAdmissionStage,
    approveAndEnrollApplicant,
  } = useERPStore();
  const { addToast, requestConfirm } = useUI();
  const vocab = getPortalDomainVocabulary(activeTenant);

  const [viewMode, setViewMode] = useState("kanban");
  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedApplicantId, setSelectedApplicantId] = useState(null);
  const [drawerScore, setDrawerScore] = useState("85");

  const [newApp, setNewApp] = useState({
    applicantName: "",
    email: "",
    phone: "",
    department: activeTenant.departments[0] || "CSE",
    sscGpa: 5.0,
    hscGpa: activeTenant.mode === "University" ? 5.0 : null,
  });

  const enrichedAdmissions = useMemo(() => {
    const withMerit = tenantAdmissions.map((app) => ({
      ...app,
      meritScore: computeAdmissionMerit(app, activeTenant.mode),
    }));
    const sortedIds = [...withMerit]
      .sort((a, b) => b.meritScore - a.meritScore)
      .map((a) => a.id);
    return withMerit.map((app) => ({
      ...app,
      meritRank: sortedIds.indexOf(app.id) + 1,
    }));
  }, [tenantAdmissions, activeTenant.mode]);

  const filteredAdmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedAdmissions.filter((app) => {
      const matchesQ =
        !q ||
        app.applicantName.toLowerCase().includes(q) ||
        app.email.toLowerCase().includes(q) ||
        app.department.toLowerCase().includes(q) ||
        (app.enrolledStudentId || "").toLowerCase().includes(q);
      const matchesStage =
        stageFilter === "all" || app.stage === stageFilter;
      return matchesQ && matchesStage;
    });
  }, [enrichedAdmissions, searchQuery, stageFilter]);

  const selectedApplicant = useMemo(
    () => enrichedAdmissions.find((a) => a.id === selectedApplicantId) || null,
    [enrichedAdmissions, selectedApplicantId]
  );

  const openDossier = (app) => {
    setSelectedApplicantId(app.id);
    setDrawerScore(
      app.testScore !== null && app.testScore !== undefined
        ? String(app.testScore)
        : "84"
    );
  };

  const handleCreateApplicant = (e) => {
    e.preventDefault();
    submitApplicant({
      ...newApp,
      sscGpa: Number(newApp.sscGpa),
      hscGpa: newApp.hscGpa ? Number(newApp.hscGpa) : null,
    });
    addToast({
      title: "Admission Application Submitted",
      description: `${newApp.applicantName} added to Applicant Submitted stage.`,
      variant: "success",
    });
    setModalOpen(false);
    setNewApp({
      applicantName: "",
      email: "",
      phone: "",
      department: activeTenant.departments[0] || "CSE",
      sscGpa: 5.0,
      hscGpa: activeTenant.mode === "University" ? 5.0 : null,
    });
  };

  const handleVerifyDocuments = (app) => {
    advanceAdmissionStage(app.id, "Document Verified");
    addToast({
      title: "Documents Verified",
      description: `${app.applicantName} moved to Document Verified.`,
      variant: "success",
    });
  };

  const handleSaveScore = (e, app) => {
    e.preventDefault();
    const score = Number(drawerScore);
    if (Number.isNaN(score) || score < 0 || score > 100) return;
    advanceAdmissionStage(app.id, "Admission Test Scored", score);
    addToast({
      title: "Admission Test Score Recorded",
      description: `${app.applicantName} scored ${score}/100.`,
      variant: "success",
    });
  };

  const handleApproveAndEnroll = (app) => {
    requestConfirm({
      title: `Approve & Enroll ${app.applicantName}?`,
      message: `This generates a permanent Student ID under ${activeTenant.shortCode}, enrolls ${app.applicantName} in core ${app.department} courses, and posts the initial tuition invoice to Accounts.`,
      confirmLabel: "Approve & Enroll Student",
      onConfirm: () => {
        const result = approveAndEnrollApplicant(app.id);
        addToast({
          title: "Student Approved & Enrolled",
          description: result?.student?.idNumber
            ? `Issued Student ID ${result.student.idNumber} and posted initial invoice.`
            : `${app.applicantName} enrolled and initial invoice posted.`,
          variant: "success",
        });
      },
    });
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header & View Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Admission Approval Pipeline
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Click any applicant card or row to open their full verification dossier
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5"
            role="group"
            aria-label="Admission view mode"
          >
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                viewMode === "kanban"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Kanban Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                viewMode === "table"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Table View
            </button>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            New Applicant
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="erp-card p-3.5 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search applicants by name, email, program, or Student ID..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
          />
        </div>
        <select
          aria-label="Filter by admission stage"
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
        >
          <option value="all">All Pipeline Stages ({tenantAdmissions.length})</option>
          {STAGES.map((stage) => (
            <option key={stage} value={stage}>
              {stage}
            </option>
          ))}
        </select>
      </div>

      {/* Kanban Board View */}
      {viewMode === "kanban" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {STAGES.map((stage) => {
            const stageApps = filteredAdmissions.filter(
              (a) => a.stage === stage
            );
            return (
              <div
                key={stage}
                className="bg-slate-100/70 border border-slate-200 rounded-xl p-3 space-y-3 min-h-[260px]"
              >
                <div className="flex items-center justify-between px-1">
                  <StatusBadge status={stage} />
                  <span className="text-xs font-mono font-bold tabular-nums text-slate-500">
                    {stageApps.length}
                  </span>
                </div>

                {stageApps.length === 0 ? (
                  <div className="p-6 text-center border border-dashed border-slate-300 rounded-lg bg-white/60">
                    <p className="text-xs text-slate-500">
                      No applicants in this stage
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {stageApps.map((app) => (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => openDossier(app)}
                        className="w-full text-left bg-white border border-slate-200 hover:border-tenant rounded-lg p-3.5 space-y-2.5 shadow-2xs transition-all cursor-pointer group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-tenant-tint text-tenant border border-tenant-soft flex items-center justify-center text-xs font-bold shrink-0">
                              {getInitials(app.applicantName)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate group-hover:text-tenant">
                                {app.applicantName}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {app.department} · {app.submittedAt || "Fall 2026"}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                          <span className="font-mono tabular-nums text-slate-600">
                            SSC {Number(app.sscGpa).toFixed(2)}
                            {app.hscGpa
                              ? ` · HSC ${Number(app.hscGpa).toFixed(2)}`
                              : ""}
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-tenant">
                            Merit #{app.meritRank} ({app.meritScore})
                          </span>
                        </div>

                        {app.enrolledStudentId && (
                          <div className="text-[11px] font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                            ID: {app.enrolledStudentId}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Filterable Table View */
        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Applicant</th>
                  <th className="px-4 py-3">{vocab.unitLabel}</th>
                  <th className="px-4 py-3 text-right">SSC / Prior GPA</th>
                  <th className="px-4 py-3 text-right">Merit Score</th>
                  <th className="px-4 py-3">Pipeline Stage</th>
                  <th className="px-4 py-3 text-right">Workflow Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredAdmissions.length === 0 ? (
                  <tr>
                    <td
                      colSpan="6"
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      No applicants match your current search or stage filter.
                    </td>
                  </tr>
                ) : (
                  filteredAdmissions.map((app) => (
                    <tr
                      key={app.id}
                      onClick={() => openDossier(app)}
                      className="hover:bg-slate-50/90 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {app.applicantName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {app.email} · {app.phone}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700">
                        {app.department}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-slate-700">
                        SSC {Number(app.sscGpa).toFixed(2)}
                        {app.hscGpa
                          ? ` / HSC ${Number(app.hscGpa).toFixed(2)}`
                          : ""}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-xs font-semibold text-tenant">
                        #{app.meritRank} · {app.meritScore}
                        {app.testScore !== null ? ` (Test ${app.testScore})` : ""}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={app.stage} />
                        {app.enrolledStudentId && (
                          <div className="text-xs font-mono text-emerald-700 mt-1">
                            ID: {app.enrolledStudentId}
                          </div>
                        )}
                      </td>
                      <td
                        className="px-4 py-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => openDossier(app)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-tenant bg-tenant-tint border border-tenant-soft rounded-md hover:opacity-90 cursor-pointer"
                        >
                          Open Dossier
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Slide-Over Applicant Dossier Drawer */}
      {selectedApplicant && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[1px] no-print"
          role="dialog"
          aria-modal="true"
          aria-label={`Applicant Dossier: ${selectedApplicant.applicantName}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedApplicantId(null);
          }}
        >
          <div className="w-full max-w-md bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col animate-slide-in-right">
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-tenant text-white flex items-center justify-center font-bold text-sm shrink-0">
                  {getInitials(selectedApplicant.applicantName)}
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 truncate">
                    {selectedApplicant.applicantName}
                  </h3>
                  <div className="flex items-center gap-2 mt-1">
                    <StatusBadge status={selectedApplicant.stage} />
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApplicantId(null)}
                aria-label="Close applicant dossier"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-200/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Contact & Program */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">{vocab.unitLabel}</span>
                  <span className="font-semibold text-slate-900">
                    {selectedApplicant.department}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <Mail className="w-3.5 h-3.5" />
                    Email
                  </span>
                  <span className="font-medium text-slate-800">
                    {selectedApplicant.email}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <Phone className="w-3.5 h-3.5" />
                    Mobile
                  </span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {selectedApplicant.phone}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <Calendar className="w-3.5 h-3.5" />
                    Submitted
                  </span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {selectedApplicant.submittedAt || "2026-09-01"}
                  </span>
                </div>
              </div>

              {/* Academic History */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Prior Academic Credentials
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-lg border border-slate-200 bg-white">
                    <p className="text-[11px] text-slate-500">
                      {activeTenant.mode === "School" ? "PSC / JSC / Prior GPA" : "SSC GPA"}
                    </p>
                    <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                      {Number(selectedApplicant.sscGpa).toFixed(2)} / 5.00
                    </p>
                  </div>
                  <div className="p-3.5 rounded-lg border border-slate-200 bg-white">
                    <p className="text-[11px] text-slate-500">
                      {activeTenant.mode === "University"
                        ? "HSC GPA"
                        : activeTenant.mode === "College"
                        ? "HSC Stream"
                        : "Shift / Section"}
                    </p>
                    <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                      {selectedApplicant.hscGpa
                        ? `${Number(selectedApplicant.hscGpa).toFixed(2)} / 5.00`
                        : activeTenant.mode === "College"
                        ? selectedApplicant.department
                        : "Day / Morning"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Document Verification Checklist */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <FileCheck2 className="w-3.5 h-3.5 text-tenant" />
                  Document Verification
                </h4>
                <div className="p-3.5 rounded-lg border border-slate-200 space-y-2 text-xs">
                  {[
                    "SSC / HSC Academic Transcript & Marksheet",
                    "Birth Certificate / National ID Verification",
                    "Passport Photograph & Guardian Contact",
                  ].map((doc) => (
                    <div key={doc} className="flex items-center gap-2 text-slate-700">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          selectedApplicant.stage !== "Applicant Submitted"
                            ? "text-emerald-600"
                            : "text-slate-300"
                        }`}
                      />
                      <span>{doc}</span>
                    </div>
                  ))}
                  {selectedApplicant.stage === "Applicant Submitted" && (
                    <button
                      type="button"
                      onClick={() => handleVerifyDocuments(selectedApplicant)}
                      className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
                    >
                      Verify Documents &amp; Advance
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Admission Test Score Entry */}
              {(selectedApplicant.stage === "Document Verified" ||
                selectedApplicant.stage === "Admission Test Scored" ||
                selectedApplicant.stage === "Approved & Enrolled") && (
                <form
                  onSubmit={(e) => handleSaveScore(e, selectedApplicant)}
                  className="space-y-2.5"
                >
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-tenant" />
                    Admission Test Score (0–100)
                  </h4>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      disabled={selectedApplicant.stage === "Approved & Enrolled"}
                      value={drawerScore}
                      onChange={(e) => setDrawerScore(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant disabled:bg-slate-100"
                      required
                    />
                    {selectedApplicant.stage !== "Approved & Enrolled" && (
                      <button
                        type="submit"
                        className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 cursor-pointer whitespace-nowrap"
                      >
                        Save Score
                      </button>
                    )}
                  </div>
                </form>
              )}

              {selectedApplicant.enrolledStudentId && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                  <p className="text-xs font-bold text-emerald-900">
                    Active Student Record Provisioned
                  </p>
                  <p className="text-xs font-mono text-emerald-800">
                    Student ID: {selectedApplicant.enrolledStudentId}
                  </p>
                  <p className="text-[11px] text-emerald-700">
                    Core term courses enrolled &amp; initial fee invoice posted to Accounts ledger.
                  </p>
                </div>
              )}
            </div>

            {/* Sticky Drawer Footer CTA */}
            {selectedApplicant.stage !== "Approved & Enrolled" && (
              <div className="p-4 border-t border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => handleApproveAndEnroll(selectedApplicant)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg transition-colors cursor-pointer shadow-xs"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve &amp; Enroll Student
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Applicant Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-fade-up">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">
                Submit Admission Application
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close applicant modal"
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateApplicant} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Applicant Full Name
                </label>
                <input
                  type="text"
                  value={newApp.applicantName}
                  onChange={(e) =>
                    setNewApp({ ...newApp, applicantName: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={newApp.email}
                    onChange={(e) =>
                      setNewApp({ ...newApp, email: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mobile (01XXXXXXXXX)
                  </label>
                  <input
                    type="text"
                    value={newApp.phone}
                    onChange={(e) =>
                      setNewApp({ ...newApp, phone: e.target.value })
                    }
                    placeholder="017XXXXXXXX"
                    maxLength={11}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Program
                  </label>
                  <select
                    value={newApp.department}
                    onChange={(e) =>
                      setNewApp({ ...newApp, department: e.target.value })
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
                    SSC GPA
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    max="5"
                    value={newApp.sscGpa}
                    onChange={(e) =>
                      setNewApp({ ...newApp, sscGpa: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
                {activeTenant.mode === "University" && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      HSC GPA
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      max="5"
                      value={newApp.hscGpa || ""}
                      onChange={(e) =>
                        setNewApp({ ...newApp, hscGpa: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
                      required
                    />
                  </div>
                )}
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
                  Submit Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdmissionPipeline;
