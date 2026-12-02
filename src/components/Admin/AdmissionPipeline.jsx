import React, { useState } from "react";
import { UserPlus, ArrowRight, CheckCircle2, X } from "lucide-react";
import { useERPStore } from "../../contexts/ERPStoreContext";
import StatusBadge from "../Common/StatusBadge";

const AdmissionPipeline = () => {
  const {
    activeTenant,
    tenantAdmissions,
    submitApplicant,
    advanceAdmissionStage,
    approveAndEnrollApplicant,
  } = useERPStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [scoreModalApp, setScoreModalApp] = useState(null);
  const [testScoreInput, setTestScoreInput] = useState("82");
  const [notice, setNotice] = useState("");

  const [newApp, setNewApp] = useState({
    applicantName: "",
    email: "",
    phone: "017",
    department: activeTenant.departments[0] || "CSE",
    sscGpa: 5.0,
    hscGpa: activeTenant.mode === "University" ? 5.0 : null,
  });

  const handleCreateApplicant = (e) => {
    e.preventDefault();
    submitApplicant({
      ...newApp,
      sscGpa: Number(newApp.sscGpa),
      hscGpa: newApp.hscGpa ? Number(newApp.hscGpa) : null,
    });
    setModalOpen(false);
    setNewApp({
      applicantName: "",
      email: "",
      phone: "017",
      department: activeTenant.departments[0] || "CSE",
      sscGpa: 5.0,
      hscGpa: activeTenant.mode === "University" ? 5.0 : null,
    });
  };

  const handleSaveScore = (e) => {
    e.preventDefault();
    if (!scoreModalApp) return;
    advanceAdmissionStage(
      scoreModalApp.id,
      "Admission Test Scored",
      Number(testScoreInput)
    );
    setScoreModalApp(null);
  };

  const handleApproveAndEnroll = (app) => {
    approveAndEnrollApplicant(app.id);
    setNotice(
      `Approved & enrolled ${app.applicantName}: Student ID created, core courses registered, and initial admission & tuition invoice posted to Accounts ledger.`
    );
    setTimeout(() => setNotice(""), 6000);
  };

  const stages = [
    "Applicant Submitted",
    "Document Verified",
    "Admission Test Scored",
    "Approved & Enrolled",
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Admission Approval Pipeline
          </h2>
          <p className="text-xs text-slate-500">
            Workflow: Submitted → Document Verified → Test Scored → Approved & Enrolled
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          New Applicant
        </button>
      </div>

      {notice && (
        <div className="flex items-start gap-2.5 p-3.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs font-medium text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {/* Stage Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stages.map((stage) => {
          const count = tenantAdmissions.filter((a) => a.stage === stage).length;
          return (
            <div
              key={stage}
              className="bg-white border border-slate-200 rounded-lg p-4"
            >
              <p className="text-xs text-slate-500">{stage}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {count}
              </p>
            </div>
          );
        })}
      </div>

      {/* Applicants Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Applicant</th>
                <th className="px-4 py-3">Program / Group</th>
                <th className="px-4 py-3 text-right">SSC / HSC GPA</th>
                <th className="px-4 py-3 text-right">Test Score</th>
                <th className="px-4 py-3">Pipeline Stage</th>
                <th className="px-4 py-3 text-right">Workflow Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {tenantAdmissions.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/80">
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
                    {app.hscGpa ? ` / HSC ${Number(app.hscGpa).toFixed(2)}` : ""}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-xs font-semibold text-slate-800">
                    {app.testScore !== null ? `${app.testScore}/100` : "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <StatusBadge status={app.stage} />
                    {app.enrolledStudentId && (
                      <div className="text-xs font-mono text-emerald-700 mt-1">
                        ID: {app.enrolledStudentId}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {app.stage === "Applicant Submitted" && (
                      <button
                        type="button"
                        onClick={() =>
                          advanceAdmissionStage(app.id, "Document Verified")
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-100"
                      >
                        Verify Documents
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {app.stage === "Document Verified" && (
                      <button
                        type="button"
                        onClick={() => {
                          setScoreModalApp(app);
                          setTestScoreInput("82");
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded hover:bg-teal-100"
                      >
                        Record Test Score
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {app.stage === "Admission Test Scored" && (
                      <button
                        type="button"
                        onClick={() => handleApproveAndEnroll(app)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve & Enroll
                      </button>
                    )}
                    {app.stage === "Approved & Enrolled" && (
                      <span className="text-xs text-slate-500">
                        Account & Ledger Active
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Applicant Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">
                Submit Admission Application
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900"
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
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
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
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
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
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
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
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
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
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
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
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                      required
                    />
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800"
                >
                  Submit Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Test Score Modal */}
      {scoreModalApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">
                Enter Admission Test Score
              </h3>
              <button
                type="button"
                onClick={() => setScoreModalApp(null)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveScore} className="p-5 space-y-4">
              <p className="text-xs text-slate-600">
                Applicant: <strong>{scoreModalApp.applicantName}</strong> (
                {scoreModalApp.department})
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Admission Test Score (0–100)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={testScoreInput}
                  onChange={(e) => setTestScoreInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setScoreModalApp(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800"
                >
                  Save Score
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
