import React from "react";

const STATUS_STYLES = {
  Cleared: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Active: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Attained: "bg-emerald-50 text-emerald-800 border-emerald-200",
  "Approved & Enrolled": "bg-emerald-50 text-emerald-800 border-emerald-200",
  Reconciled: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Present: "bg-emerald-50 text-emerald-800 border-emerald-200",
  CREDIT: "bg-emerald-50 text-emerald-800 border-emerald-200",

  Partial: "bg-amber-50 text-amber-800 border-amber-200",
  Probation: "bg-amber-50 text-amber-800 border-amber-200",
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  "Document Verified": "bg-amber-50 text-amber-800 border-amber-200",
  "Admission Test Scored": "bg-teal-50 text-teal-800 border-teal-200",
  Late: "bg-amber-50 text-amber-800 border-amber-200",
  Waived: "bg-teal-50 text-teal-800 border-teal-200",

  Blocked: "bg-rose-50 text-rose-800 border-rose-200",
  Overdue: "bg-rose-50 text-rose-800 border-rose-200",
  Suspended: "bg-rose-50 text-rose-800 border-rose-200",
  "Below Benchmark": "bg-rose-50 text-rose-800 border-rose-200",
  Absent: "bg-rose-50 text-rose-800 border-rose-200",
  DEBIT: "bg-slate-100 text-slate-700 border-slate-300",

  "Applicant Submitted": "bg-slate-100 text-slate-700 border-slate-200",
  Unmapped: "bg-slate-100 text-slate-600 border-slate-200",
};

const StatusBadge = ({ status, label }) => {
  const text = label || status;
  const cls =
    STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium border rounded ${cls} whitespace-nowrap shrink-0`}
    >
      {text}
    </span>
  );
};

export default StatusBadge;
