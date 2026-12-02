import React from "react";
import { X, Printer, CheckCircle2 } from "lucide-react";
import { formatBDT } from "../../utils/accountingEngine";

export const PrintModalShell = ({ title, onClose, children }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto print-only-container">
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-lg overflow-hidden my-6 print-sheet">
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-200 bg-slate-50 no-print">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-200/70"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="p-8 bg-white text-slate-900">{children}</div>
      </div>
    </div>
  );
};

export const PrintableAdmitCard = ({
  tenant,
  student,
  courseChecks = [],
  onClose,
}) => {
  return (
    <PrintModalShell title="Official Exam Admit Card" onClose={onClose}>
      <div className="border-2 border-slate-800 p-6 space-y-6">
        <div className="flex items-start justify-between border-b border-slate-300 pb-4">
          <div>
            <p className="text-xs font-medium text-emerald-800">
              {tenant.regulatoryBody}
            </p>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">
              {tenant.name}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {tenant.campusAddress}
            </p>
          </div>
          <div className="text-right">
            <span className="inline-block px-3 py-1 text-xs font-semibold border border-slate-800 text-slate-900">
              OFFICIAL ADMIT CARD
            </span>
            <p className="text-xs font-mono text-slate-600 mt-1.5">
              Term: {tenant.activeTerm}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <span className="block text-xs text-slate-500">Examinee Name</span>
            <span className="font-semibold text-slate-900">{student.name}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Student ID</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {student.idNumber}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Department / Group</span>
            <span className="font-medium text-slate-900">{student.department}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Batch / Level</span>
            <span className="text-slate-900">{student.semesterLevel}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Financial Clearance</span>
            <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Cleared (৳0 Due)
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Exam Roll / Seat</span>
            <span className="font-mono font-medium text-slate-900">
              {student.idNumber.slice(-4)}-{tenant.shortCode}
            </span>
          </div>
        </div>

        <div>
          <h4 className="text-xs font-semibold text-slate-700 mb-2">
            Authorized Courses for Examination
          </h4>
          <table className="w-full text-xs border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-3 py-2 text-left">Code</th>
                <th className="border border-slate-300 px-3 py-2 text-left">Course Title</th>
                <th className="border border-slate-300 px-3 py-2 text-right">Attendance</th>
                <th className="border border-slate-300 px-3 py-2 text-left">Clearance</th>
              </tr>
            </thead>
            <tbody>
              {courseChecks.map((c) => (
                <tr key={c.courseId}>
                  <td className="border border-slate-300 px-3 py-2 font-mono">
                    {c.courseCode}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">{c.courseName}</td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono tabular-nums">
                    {c.attendancePercent}%
                  </td>
                  <td className="border border-slate-300 px-3 py-2">
                    {c.waiver ? "Waived by Admin" : "Eligible"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-end justify-between pt-8 text-xs text-slate-600">
          <div>
            <p className="border-t border-slate-400 pt-1 w-40 text-center">
              Student Signature
            </p>
          </div>
          <div>
            <p className="border-t border-slate-400 pt-1 w-48 text-center">
              Controller of Examinations
            </p>
          </div>
        </div>
      </div>
    </PrintModalShell>
  );
};

export const PrintableTranscript = ({
  tenant,
  student,
  transcript,
  onClose,
}) => {
  return (
    <PrintModalShell title="Official Academic Transcript" onClose={onClose}>
      <div className="space-y-6">
        <div className="flex items-start justify-between border-b-2 border-slate-800 pb-4">
          <div>
            <p className="text-xs font-medium text-emerald-800">
              {tenant.regulatoryBody}
            </p>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">
              {tenant.name}
            </h2>
            <p className="text-xs text-slate-600">{tenant.campusAddress}</p>
          </div>
          <div className="text-right">
            <h3 className="text-sm font-bold text-slate-900">
              PROVISIONAL ACADEMIC TRANSCRIPT
            </h3>
            <p className="text-xs font-mono text-slate-600 mt-1">
              Scale: {tenant.maxGpa.toFixed(2)} ({tenant.mode})
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs bg-slate-50 border border-slate-200 p-4 rounded">
          <div>
            <span className="block text-slate-500">Student Name</span>
            <span className="font-semibold text-slate-900">{student.name}</span>
          </div>
          <div>
            <span className="block text-slate-500">ID Number</span>
            <span className="font-mono font-semibold text-slate-900">
              {student.idNumber}
            </span>
          </div>
          <div>
            <span className="block text-slate-500">Program / Group</span>
            <span className="font-medium text-slate-900">{student.department}</span>
          </div>
          <div>
            <span className="block text-slate-500">Cumulative GPA</span>
            <span className="font-mono font-bold text-emerald-800 tabular-nums">
              {transcript.cgpa.toFixed(2)} / {tenant.maxGpa.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="space-y-5">
          {transcript.semesters.map((sem) => (
            <div key={sem.semester} className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                <span>{sem.semester}</span>
                <span className="font-mono tabular-nums">
                  SGPA: {sem.sgpa.toFixed(2)} · Earned: {sem.earnedCredits} /{" "}
                  {sem.attemptedCredits} Credits
                </span>
              </div>
              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2.5 py-1.5 text-left">
                      Code
                    </th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-left">
                      Course Title
                    </th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                      Credits
                    </th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                      Marks
                    </th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-center">
                      Grade
                    </th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                      Grade Point
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sem.courses.map((c, idx) => (
                    <tr key={`${c.courseCode}-${idx}`}>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
                        {c.courseCode}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5">
                        {c.courseName}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums">
                        {c.credits}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums">
                        {c.totalMarks}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-center font-semibold">
                        {c.letterGrade}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums">
                        {c.gradePoint.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-slate-300 text-xs">
          <div className="font-mono tabular-nums text-slate-700">
            Attempted Credits: {transcript.attemptedCredits} · Earned Credits:{" "}
            {transcript.earnedCredits} · Total Quality Points:{" "}
            {transcript.totalQualityPoints.toFixed(2)}
          </div>
          <div className="font-mono font-bold text-slate-900">
            CGPA: {transcript.cgpa.toFixed(2)}
          </div>
        </div>
      </div>
    </PrintModalShell>
  );
};

export const PrintableMoneyReceipt = ({
  tenant,
  student,
  receipt,
  currentBalance,
  onClose,
}) => {
  return (
    <PrintModalShell title="Official Student Money Receipt" onClose={onClose}>
      <div className="border border-slate-300 p-6 space-y-5">
        <div className="flex items-start justify-between border-b border-slate-300 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{tenant.name}</h2>
            <p className="text-xs text-slate-600">{tenant.campusAddress}</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Office of Finance & Student Accounts
            </p>
          </div>
          <div className="text-right">
            <span className="inline-block px-2.5 py-1 text-xs font-semibold bg-slate-100 border border-slate-300">
              MONEY RECEIPT
            </span>
            <p className="text-xs font-mono text-slate-700 mt-1.5">
              {receipt.referenceId}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <span className="block text-slate-500">Received From</span>
            <span className="font-semibold text-slate-900 text-sm">
              {student.name}
            </span>
            <span className="block font-mono text-slate-600 mt-0.5">
              ID: {student.idNumber} · {student.department}
            </span>
          </div>
          <div className="text-right">
            <span className="block text-slate-500">Transaction Date</span>
            <span className="font-mono font-medium text-slate-900">
              {receipt.date}
            </span>
            <span className="block text-slate-600 mt-0.5">
              Channel: {receipt.channel}
              {receipt.walletNumber ? ` (${receipt.walletNumber})` : ""}
            </span>
          </div>
        </div>

        <table className="w-full text-xs border-collapse border border-slate-300">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-3 py-2 text-left">
                Particulars
              </th>
              <th className="border border-slate-300 px-3 py-2 text-left">
                Entry Type
              </th>
              <th className="border border-slate-300 px-3 py-2 text-right">
                Amount (BDT)
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-300 px-3 py-2.5">
                {receipt.description}
              </td>
              <td className="border border-slate-300 px-3 py-2.5 font-mono">
                CREDIT
              </td>
              <td className="border border-slate-300 px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                {formatBDT(receipt.amount)}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="flex items-center justify-between pt-4 text-xs text-slate-700">
          <span>
            Remaining Ledger Balance:{" "}
            <strong className="font-mono tabular-nums">
              {formatBDT(currentBalance)}
            </strong>
          </span>
          <span className="border-t border-slate-400 pt-1 px-4">
            Authorized Accounts Signature
          </span>
        </div>
      </div>
    </PrintModalShell>
  );
};
