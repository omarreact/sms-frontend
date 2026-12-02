import React, { useState, useEffect, useMemo } from "react";
import {
  Building2,
  Upload,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  UserCheck,
  Save,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  DatabaseBackup,
} from "lucide-react";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";
import StatusBadge from "../Common/StatusBadge";
import {
  CSV_TEMPLATES,
  parseBulkImportRows,
  createTenantBackupPayload,
  validateTenantBackupPayload,
} from "../../utils/institutionOperations";
import { getPortalDomainVocabulary } from "../../utils/portalConfig";

const InstitutionSettings = () => {
  const {
    state,
    activeTenant,
    tenantUsers,
    sandboxMode,
    updateTenantSettings,
    restoreTenantBackup,
    bulkImportUsers,
    bulkImportMarks,
    approvePendingMember,
    toggleUserStatus,
  } = useERPStore();
  const { addToast, requestConfirm } = useUI();
  const vocab = getPortalDomainVocabulary(activeTenant);

  const [form, setForm] = useState({
    name: activeTenant.name || "",
    bengaliName: activeTenant.bengaliName || "",
    shortCode: activeTenant.shortCode || "",
    eiin: activeTenant.eiin || "",
    boardOrAuthority: activeTenant.boardOrAuthority || activeTenant.regulatoryBody || "",
    activeTerm: activeTenant.activeTerm || "",
    campusAddress: activeTenant.campusAddress || "",
    districtUpazila: activeTenant.districtUpazila || "",
    departmentsText: (activeTenant.departments || []).join(", "),
    shiftsText: (activeTenant.shifts || []).join(", "),
    attendanceThreshold: Number(activeTenant.attendanceThreshold || 75),
    retakePolicy: activeTenant.retakePolicy || "best_attempt",
    maxCreditsPerTerm: Number(activeTenant.maxCreditsPerTerm || 18),
    logoDataUrl: activeTenant.logoDataUrl || "",
  });

  useEffect(() => {
    setForm({
      name: activeTenant.name || "",
      bengaliName: activeTenant.bengaliName || "",
      shortCode: activeTenant.shortCode || "",
      eiin: activeTenant.eiin || "",
      boardOrAuthority: activeTenant.boardOrAuthority || activeTenant.regulatoryBody || "",
      activeTerm: activeTenant.activeTerm || "",
      campusAddress: activeTenant.campusAddress || "",
      districtUpazila: activeTenant.districtUpazila || "",
      departmentsText: (activeTenant.departments || []).join(", "),
      shiftsText: (activeTenant.shifts || []).join(", "),
      attendanceThreshold: Number(activeTenant.attendanceThreshold || 75),
      retakePolicy: activeTenant.retakePolicy || "best_attempt",
      maxCreditsPerTerm: Number(activeTenant.maxCreditsPerTerm || 18),
      logoDataUrl: activeTenant.logoDataUrl || "",
    });
  }, [activeTenant]);

  // Bulk CSV State
  const [importKind, setImportKind] = useState("students");
  const [csvText, setCsvText] = useState(CSV_TEMPLATES.students);
  const [importing, setImporting] = useState(false);

  const parsedImport = useMemo(
    () => parseBulkImportRows(importKind, csvText, activeTenant.id),
    [importKind, csvText, activeTenant.id]
  );

  const pendingMembers = useMemo(
    () => tenantUsers.filter((u) => u.status === "Pending"),
    [tenantUsers]
  );

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 150 * 1024) {
      addToast({
        title: "Logo Too Large",
        description: "Please upload an image under 150 KB.",
        variant: "warning",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setForm((prev) => ({ ...prev, logoDataUrl: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    const departments = form.departmentsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const shifts = form.shiftsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    await updateTenantSettings({
      name: form.name,
      bengaliName: form.bengaliName,
      shortCode: form.shortCode,
      eiin: form.eiin,
      boardOrAuthority: form.boardOrAuthority,
      activeTerm: form.activeTerm,
      campusAddress: form.campusAddress,
      districtUpazila: form.districtUpazila,
      departments: departments.length ? departments : activeTenant.departments,
      shifts,
      attendanceThreshold: Number(form.attendanceThreshold),
      retakePolicy: form.retakePolicy,
      maxCreditsPerTerm: Number(form.maxCreditsPerTerm),
      logoDataUrl: form.logoDataUrl,
    });

    addToast({
      title: "Institution Settings Saved",
      description: `${form.shortCode} configuration & academic policies updated.`,
      variant: "success",
    });
  };

  const handleDownloadTemplate = () => {
    const content = CSV_TEMPLATES[importKind] || "";
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeTenant.shortCode.toLowerCase()}-${importKind}-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleRunBulkImport = async () => {
    if (!parsedImport.validRows.length) return;
    setImporting(true);
    try {
      const count =
        importKind === "marks"
          ? await bulkImportMarks(parsedImport.validRows)
          : await bulkImportUsers(parsedImport.validRows);
      addToast({
        title: "Bulk CSV Import Complete",
        description: `Processed ${count} ${importKind} record(s) into ${activeTenant.shortCode}.`,
        variant: "success",
      });
    } finally {
      setImporting(false);
    }
  };

  const handleExportBackup = () => {
    const stateForExport = {
      ...state,
      tenants: Object.values(state.tenants || {}),
    };
    const payload = createTenantBackupPayload(activeTenant.id, stateForExport);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeTenant.shortCode.toLowerCase()}-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast({
      title: "JSON Backup Exported",
      description: `Downloaded full snapshot for ${activeTenant.name}.`,
      variant: "success",
    });
  };

  const handleBackupFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const check = validateTenantBackupPayload(reader.result, activeTenant.id);
      if (!check.valid) {
        addToast({
          title: "Invalid Backup File",
          description: check.error,
          variant: "warning",
        });
        return;
      }
      if (!sandboxMode) {
        addToast({
          title: "Restore Available in Sandbox Mode",
          description: "Switch to Demo Sandbox Mode to restore JSON snapshots locally.",
          variant: "info",
        });
        return;
      }
      requestConfirm({
        title: `Restore ${activeTenant.shortCode} Snapshot?`,
        message: `This replaces current ${activeTenant.shortCode} records with the JSON backup exported at ${check.payload.exportedAt || "selected file"}.`,
        confirmLabel: "Restore Snapshot",
        variant: "danger",
        onConfirm: () => {
          restoreTenantBackup(check.payload);
          addToast({
            title: "Tenant Snapshot Restored",
            description: `Restored ${check.payload.data.users.length} users and ${check.payload.data.courses.length} courses.`,
            variant: "success",
          });
        },
      });
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Institution Settings, Bulk Import &amp; Backup
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure EIIN, academic policies, branding logo, pending approvals, CSV imports, and JSON snapshots
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-tenant-tint text-tenant-strong border border-tenant-soft">
          <Building2 className="w-3.5 h-3.5" />
          {activeTenant.shortCode} · EIIN {activeTenant.eiin || "N/A"}
        </span>
      </div>

      {/* Pending Member Approvals Queue */}
      {pendingMembers.length > 0 && (
        <div className="erp-card p-5 border-amber-200 bg-amber-50/40 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-amber-700" />
              <h2 className="text-sm font-bold text-slate-900">
                Pending Self-Registration Approvals ({pendingMembers.length})
              </h2>
            </div>
            <StatusBadge status="Pending" label="Needs Admin Review" />
          </div>
          <div className="divide-y divide-amber-200/60 bg-white rounded-lg border border-amber-200">
            {pendingMembers.map((member) => (
              <div
                key={member.id}
                className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {member.name}{" "}
                    <span className="font-mono text-slate-500">({member.idNumber})</span>
                  </p>
                  <p className="text-slate-600">
                    {member.role} · {member.department} · {member.email}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await approvePendingMember(member.id);
                      addToast({
                        title: "Member Approved",
                        description: `${member.name} is now Active.`,
                        variant: "success",
                      });
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md cursor-pointer"
                  >
                    Approve &amp; Activate
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await toggleUserStatus(member.id, "Suspended");
                      addToast({
                        title: "Account Suspended",
                        description: `${member.name} blocked.`,
                        variant: "warning",
                      });
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Institution Profile & Academic Policies */}
      <form onSubmit={handleSaveSettings} className="erp-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Institutional Identity &amp; Academic Policies
            </h2>
            <p className="text-xs text-slate-500">
              Displayed across Admit Cards, Official Transcripts, Report Cards &amp; Dual-Copy Receipts
            </p>
          </div>
          <div className="flex items-center gap-3">
            {form.logoDataUrl ? (
              <div className="flex items-center gap-2">
                <img
                  src={form.logoDataUrl}
                  alt="Institution logo preview"
                  className="w-10 h-10 rounded-lg object-contain border border-slate-200 bg-white p-0.5"
                />
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, logoDataUrl: "" }))}
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                  title="Remove logo"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Logo (&lt;150KB)
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Institution Name (English)
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Bengali Name (বাংলা নাম)
            </label>
            <input
              type="text"
              value={form.bengaliName}
              onChange={(e) => setForm({ ...form, bengaliName: e.target.value })}
              className="w-full px-3 py-2 text-sm font-bn border border-slate-300 rounded-lg ring-tenant"
              placeholder="প্রতিষ্ঠানের বাংলা নাম"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Short Code
              </label>
              <input
                type="text"
                value={form.shortCode}
                onChange={(e) => setForm({ ...form, shortCode: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg ring-tenant"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                EIIN Number
              </label>
              <input
                type="text"
                value={form.eiin}
                onChange={(e) => setForm({ ...form, eiin: e.target.value })}
                placeholder="108245"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg ring-tenant"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Board / Regulatory Authority
            </label>
            <input
              type="text"
              list="bd-boards-list"
              value={form.boardOrAuthority}
              onChange={(e) =>
                setForm({ ...form, boardOrAuthority: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
            />
            <datalist id="bd-boards-list">
              <option value="Dhaka Education Board (NCTB)" />
              <option value="Rajshahi Education Board (NCTB)" />
              <option value="Chattogram Education Board (NCTB)" />
              <option value="Cumilla Education Board (NCTB)" />
              <option value="Jashore Education Board (NCTB)" />
              <option value="Sylhet Education Board (NCTB)" />
              <option value="Barishal Education Board (NCTB)" />
              <option value="Dinajpur Education Board (NCTB)" />
              <option value="Mymensingh Education Board (NCTB)" />
              <option value="Bangladesh Madrasah Education Board" />
              <option value="Bangladesh Technical Education Board" />
              <option value="National University (NU)" />
              <option value="University Grants Commission (UGC Bangladesh)" />
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Active Term / Academic Session
            </label>
            <input
              type="text"
              value={form.activeTerm}
              onChange={(e) => setForm({ ...form, activeTerm: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              District / Upazila
            </label>
            <input
              type="text"
              value={form.districtUpazila}
              onChange={(e) =>
                setForm({ ...form, districtUpazila: e.target.value })
              }
              placeholder="e.g. Uttara, Dhaka"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Campus Address
            </label>
            <input
              type="text"
              value={form.campusAddress}
              onChange={(e) =>
                setForm({ ...form, campusAddress: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {vocab.unitPlural} (comma-separated)
            </label>
            <input
              type="text"
              value={form.departmentsText}
              onChange={(e) =>
                setForm({ ...form, departmentsText: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Campus Shifts (comma-separated)
            </label>
            <input
              type="text"
              value={form.shiftsText}
              onChange={(e) => setForm({ ...form, shiftsText: e.target.value })}
              placeholder="Morning Shift, Day Shift"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Attendance Gate Threshold (%)
            </label>
            <input
              type="number"
              min="40"
              max="100"
              value={form.attendanceThreshold}
              onChange={(e) =>
                setForm({ ...form, attendanceThreshold: e.target.value })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Retake / Improvement Policy
            </label>
            <select
              value={form.retakePolicy}
              onChange={(e) =>
                setForm({ ...form, retakePolicy: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
            >
              <option value="best_attempt">Best Attempt (Higher GPA)</option>
              <option value="latest_attempt">Latest Attempt Overrides</option>
              <option value="average_attempt">Average of Attempts</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Max Credits / Papers Per Term
            </label>
            <input
              type="number"
              min="3"
              max="36"
              value={form.maxCreditsPerTerm}
              onChange={(e) =>
                setForm({ ...form, maxCreditsPerTerm: e.target.value })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            data-testid="save-institution-settings-btn"
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer shadow-xs"
          >
            <Save className="w-4 h-4" />
            Save Institution Settings
          </button>
        </div>
      </form>

      {/* Bulk CSV Import + JSON Backup Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Bulk CSV Import (8 cols) */}
        <div className="lg:col-span-8 erp-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-tenant" />
                Bulk CSV Importer (Students, Teachers, Marks)
              </h2>
              <p className="text-xs text-slate-500">
                Download a sample template, upload a `.csv` file, or paste rows directly
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="CSV Import Type"
                value={importKind}
                onChange={(e) => {
                  const next = e.target.value;
                  setImportKind(next);
                  setCsvText(CSV_TEMPLATES[next] || "");
                }}
                className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white ring-tenant"
              >
                <option value="students">Students Roster</option>
                <option value="teachers">Faculty / Teachers</option>
                <option value="marks">Course Marks</option>
              </select>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Template
              </button>
              <label className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-tenant bg-tenant-tint border border-tenant-soft rounded-lg hover:opacity-90 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50 ring-tenant"
            aria-label="CSV Import Data"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {parsedImport.validRows.length} valid row(s) ready
              </span>
              {parsedImport.errors.length > 0 && (
                <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {parsedImport.errors[0]}
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={importing || parsedImport.validRows.length === 0}
              onClick={handleRunBulkImport}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              {importing
                ? "Importing..."
                : `Import ${parsedImport.validRows.length} Row(s)`}
            </button>
          </div>
        </div>

        {/* JSON Tenant Backup & Restore (4 cols) */}
        <div className="lg:col-span-4 erp-card p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <DatabaseBackup className="w-4 h-4 text-tenant" />
              JSON Tenant Backup
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Export all {activeTenant.shortCode} users, courses, enrollments,
              marks, ledger entries, notices, and OBE mappings as a portable JSON
              snapshot.
            </p>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Strict Tenant Validation
            </div>
            <p>
              Restore validates schema integrity and blocks cross-tenant snapshot
              imports automatically.
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export {activeTenant.shortCode} JSON Snapshot
            </button>
            <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
              <Upload className="w-4 h-4" />
              Restore from JSON Backup
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleBackupFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InstitutionSettings;
