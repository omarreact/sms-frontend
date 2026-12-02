import React from "react";
import { X, Printer, CheckCircle2, Scissors } from "lucide-react";
import { formatBDT } from "../../utils/accountingEngine";
import { useUI } from "../../contexts/UIContext";
import { t, numberToWordsBDT, getInitials } from "../../utils/i18n";
import { getPortalDomainVocabulary } from "../../utils/portalConfig";

const VerificationQR = ({ code }) => {
  // Deterministic 7x7 verification matrix SVG from student ID / reference
  const seed = String(code || "ERP")
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const cells = [];
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const corner =
        (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2);
      const on = corner || ((seed + r * 7 + c * 13) % 3 !== 0);
      if (on) {
        cells.push(
          <rect
            key={`${r}-${c}`}
            x={c * 8 + 4}
            y={r * 8 + 4}
            width="6.5"
            height="6.5"
            rx="1"
            fill="#0f172a"
          />
        );
      }
    }
  }
  return (
    <svg
      width="64"
      height="64"
      viewBox="0 0 64 64"
      className="border border-slate-300 bg-white rounded p-0.5 shrink-0"
      aria-label="Digital verification QR code"
    >
      {cells}
    </svg>
  );
};

export const PrintModalShell = ({ title, onClose, children }) => {
  const { language, setLanguage } = useUI();
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/65 p-4 overflow-y-auto print-only-container">
      <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden my-4 print-sheet">
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3.5 border-b border-slate-200 bg-slate-50 no-print">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            <div className="inline-flex items-center bg-slate-200/70 rounded-md p-0.5">
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded cursor-pointer ${
                  language === "en"
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-600"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage("bn")}
                className={`px-2 py-0.5 text-[11px] font-semibold font-bn rounded cursor-pointer ${
                  language === "bn"
                    ? "bg-white text-tenant shadow-2xs"
                    : "text-slate-600"
                }`}
              >
                বাং
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              {t(language, "docs.printSavePdf")}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-200/70 cursor-pointer"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="p-6 sm:p-8 bg-white text-slate-900">{children}</div>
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
  const { language } = useUI();
  const vocab = getPortalDomainVocabulary(tenant);

  return (
    <PrintModalShell
      title={language === "en" ? vocab.admitTitle : t(language, "docs.admitTitle")}
      onClose={onClose}
    >
      <div className="relative border-2 border-slate-800 p-6 space-y-6 overflow-hidden">
        {/* Subtle Security Watermark Pattern */}
        <div
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.04]"
          aria-hidden="true"
        >
          <span className="text-5xl font-black tracking-widest -rotate-24 text-slate-900 uppercase">
            {tenant.shortCode} VERIFIED EXAM ADMIT
          </span>
        </div>

        {/* Bilingual Institution Header */}
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            {tenant.logoDataUrl ? (
              <img
                src={tenant.logoDataUrl}
                alt={tenant.shortCode}
                className="w-12 h-12 rounded-lg object-contain border border-slate-300 bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-tenant text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                {tenant.shortCode}
              </div>
            )}
            <div>
              <p className="text-[11px] font-semibold text-tenant uppercase tracking-wide">
                {tenant.regulatoryBody}
                {tenant.eiin ? ` · EIIN: ${tenant.eiin}` : ""}
              </p>
              <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
                {tenant.name}
              </h2>
              {tenant.bengaliName && (
                <p className="text-xs font-bn text-slate-700">{tenant.bengaliName}</p>
              )}
              <p className="text-xs text-slate-600">{tenant.campusAddress}</p>
            </div>
          </div>

          <div className="text-right space-y-1">
            <span className="inline-block px-3 py-1 text-xs font-bold border-2 border-slate-800 text-slate-900 uppercase">
              {t(language, "docs.admitTitle")}
            </span>
            <p className="text-xs font-bn font-semibold text-slate-700">
              {t(language, "docs.admitBnSub")}
            </p>
            <p className="text-xs font-mono text-slate-600 tabular-nums">
              Term: {tenant.activeTerm}
            </p>
          </div>
        </div>

        {/* Examinee Metadata + Photo Box + Verification QR */}
        <div className="relative z-10 flex flex-col sm:flex-row items-start justify-between gap-5">
          <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <span className="block text-slate-500">{t(language, "docs.examineeName")}</span>
              <span className="text-sm font-bold text-slate-900">
                {student.name}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">{t(language, "docs.studentId")}</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {student.idNumber}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">{vocab.unitLabel}</span>
              <span className="font-semibold text-slate-900">
                {student.department}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">{vocab.termLabel} / Level</span>
              <span className="text-slate-900">{student.semesterLevel}</span>
            </div>
            <div>
              <span className="block text-slate-500">{t(language, "docs.financialClearance")}</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {t(language, "statuses.Cleared")} (৳0)
              </span>
            </div>
            <div>
              <span className="block text-slate-500">{t(language, "docs.examSeatRoll")}</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {student.idNumber.slice(-4)}-{tenant.shortCode}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="w-[74px] h-[90px] border border-dashed border-slate-400 rounded bg-slate-50 flex flex-col items-center justify-center text-[10px] text-slate-500">
              <span className="font-bold text-slate-700 text-sm">
                {getInitials(student.name)}
              </span>
              <span>Photo</span>
            </div>
            <VerificationQR code={`${tenant.shortCode}-${student.idNumber}`} />
          </div>
        </div>

        {/* Authorized Courses Table with Exam Slot & Invigilator Signature */}
        <div className="relative z-10">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
            Authorized Examination Courses &amp; Invigilator Verification
          </h4>
          <table className="w-full text-xs border-collapse border border-slate-400">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-3 py-2 text-left">
                  Code
                </th>
                <th className="border border-slate-400 px-3 py-2 text-left">
                  Course Title
                </th>
                <th className="border border-slate-400 px-3 py-2 text-left">
                  Exam Date / Slot
                </th>
                <th className="border border-slate-400 px-3 py-2 text-right">
                  Attendance
                </th>
                <th className="border border-slate-400 px-3 py-2 text-center w-32">
                  {t(language, "docs.invigilatorSign")}
                </th>
              </tr>
            </thead>
            <tbody>
              {courseChecks.map((c, idx) => (
                <tr key={c.courseId}>
                  <td className="border border-slate-400 px-3 py-2.5 font-mono font-semibold">
                    {c.courseCode}
                  </td>
                  <td className="border border-slate-400 px-3 py-2.5">
                    {c.courseName}
                  </td>
                  <td className="border border-slate-400 px-3 py-2.5 font-mono tabular-nums text-slate-700">
                    Day {idx + 1} · 10:00 AM
                  </td>
                  <td className="border border-slate-400 px-3 py-2.5 text-right font-mono tabular-nums">
                    {c.attendancePercent}% {c.waiver ? "(Waived)" : ""}
                  </td>
                  <td className="border border-slate-400 px-3 py-2.5" />
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Signatures */}
        <div className="relative z-10 flex items-end justify-between pt-8 text-xs text-slate-700">
          <div className="text-center">
            <p className="border-t border-slate-500 pt-1.5 w-44">
              Examinee Signature
            </p>
          </div>
          <div className="text-center">
            <p className="font-mono text-[10px] text-emerald-700 mb-1">
              DIGITALLY VERIFIED · {tenant.shortCode}
            </p>
            <p className="border-t border-slate-500 pt-1.5 w-52 font-semibold">
              {t(language, "docs.controllerSign")}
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
  const { language } = useUI();
  const vocab = getPortalDomainVocabulary(tenant);

  return (
    <PrintModalShell
      title={
        language === "en"
          ? vocab.transcriptTitle
          : t(language, "docs.transcriptTitle")
      }
      onClose={onClose}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            {tenant.logoDataUrl ? (
              <img
                src={tenant.logoDataUrl}
                alt={tenant.shortCode}
                className="w-11 h-11 rounded-lg object-contain border border-slate-300 bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-lg bg-tenant text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                {tenant.shortCode}
              </div>
            )}
            <div>
              <p className="text-[11px] font-semibold text-tenant uppercase">
                {tenant.regulatoryBody}
                {tenant.eiin ? ` · EIIN: ${tenant.eiin}` : ""}
              </p>
              <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
                {tenant.name}
              </h2>
              {tenant.bengaliName && (
                <p className="text-xs font-bn text-slate-700">{tenant.bengaliName}</p>
              )}
              <p className="text-xs text-slate-600">{tenant.campusAddress}</p>
            </div>
          </div>
          <div className="text-right">
            <h3 className="text-sm font-bold text-slate-900 uppercase">
              {t(language, "docs.transcriptTitle")}
            </h3>
            <p className="text-xs font-bn text-slate-600">
              {t(language, "docs.transcriptBnSub")}
            </p>
            <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
              Scale: {tenant.maxGpa.toFixed(2)} ({tenant.mode})
            </p>
          </div>
        </div>

        {/* Student Info + Grading Scale Reference Box */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 p-4 rounded-lg">
            <div>
              <span className="block text-slate-500">{t(language, "docs.studentName")}</span>
              <span className="font-bold text-slate-900">{student.name}</span>
            </div>
            <div>
              <span className="block text-slate-500">{t(language, "docs.studentId")}</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {student.idNumber}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">{vocab.unitLabel}</span>
              <span className="font-medium text-slate-900">
                {student.department}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">Cumulative {vocab.metricLabel}</span>
              <span className="font-mono font-extrabold text-tenant tabular-nums">
                {transcript.cgpa.toFixed(2)} / {tenant.maxGpa.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="text-[10px] bg-slate-50 border border-slate-200 p-3 rounded-lg space-y-1">
            <p className="font-bold text-slate-700 uppercase tracking-wider">
              {tenant.mode === "University"
                ? "UGC 4.00 Grading Scale"
                : "NCTB 5.00 Grading Scale"}
            </p>
            <div className="grid grid-cols-2 gap-x-2 font-mono text-slate-600 tabular-nums">
              <span>80–100: A+ ({tenant.maxGpa.toFixed(2)})</span>
              <span>
                {tenant.mode === "University"
                  ? "75–79: A (3.75)"
                  : "70–79: A (4.00)"}
              </span>
              <span>
                {tenant.mode === "University"
                  ? "70–74: A- (3.50)"
                  : "60–69: A- (3.50)"}
              </span>
              <span>&lt;40 / &lt;33: F (0.00)</span>
            </div>
          </div>
        </div>

        {/* Semester Tables */}
        <div className="space-y-5">
          {transcript.semesters.map((sem) => (
            <div key={sem.semester} className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                <span>{sem.semester}</span>
                <span className="font-mono tabular-nums">
                  {vocab.termMetricLabel}: {sem.sgpa.toFixed(2)} · Earned:{" "}
                  {sem.earnedCredits} / {sem.attemptedCredits} {vocab.creditUnitPlural}
                </span>
              </div>
              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2.5 py-1.5 text-left">
                      Code
                    </th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-left">
                      {vocab.courseLabel} Title
                    </th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                      {vocab.creditUnitPlural}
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

        <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-300 text-xs">
          <div className="font-mono tabular-nums text-slate-700">
            Attempted {vocab.creditUnitPlural}: {transcript.attemptedCredits} ·
            Earned {vocab.creditUnitPlural}: {transcript.earnedCredits} ·
            Quality Points: {transcript.totalQualityPoints.toFixed(2)}
          </div>
          <div className="font-mono font-extrabold text-slate-900 tabular-nums">
            Cumulative {vocab.metricLabel}: {transcript.cgpa.toFixed(2)}
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 pt-8 text-xs text-slate-700">
          {tenant.mode !== "University" && (
            <>
              <p className="border-t border-slate-500 pt-1.5 w-40 text-center">
                {t(language, "docs.classTeacherSign")}
              </p>
              <p className="border-t border-slate-500 pt-1.5 w-44 text-center">
                {t(language, "docs.guardianSign")}
              </p>
            </>
          )}
          <p className="border-t border-slate-500 pt-1.5 w-48 text-center">
            {tenant.mode === "University"
              ? t(language, "docs.registrarSign")
              : t(language, "docs.headPrincipalSign")}
          </p>
        </div>
      </div>
    </PrintModalShell>
  );
};

const ReceiptSlip = ({
  copyLabel,
  tenant,
  student,
  receipt,
  currentBalance,
  language,
}) => (
  <div className="relative border border-slate-400 p-5 space-y-4 overflow-hidden">
    {/* Diagonal PAID stamp */}
    <div
      className="pointer-events-none select-none absolute right-10 top-14 -rotate-12 border-2 border-emerald-600/70 text-emerald-700/70 px-3 py-1 rounded text-sm font-black tracking-widest uppercase"
      aria-hidden="true"
    >
      PAID
    </div>

    <div className="flex items-start justify-between border-b border-slate-300 pb-3">
      <div className="flex items-start gap-2.5">
        {tenant.logoDataUrl ? (
          <img
            src={tenant.logoDataUrl}
            alt={tenant.shortCode}
            className="w-9 h-9 rounded object-contain border border-slate-200 bg-white p-0.5 shrink-0"
          />
        ) : (
          <div className="w-9 h-9 rounded bg-tenant text-white flex items-center justify-center font-bold text-xs shrink-0">
            {tenant.shortCode}
          </div>
        )}
        <div>
          <h2 className="text-base font-bold text-slate-900">{tenant.name}</h2>
          <p className="text-[11px] text-slate-600">
            {tenant.campusAddress}
            {tenant.eiin ? ` · EIIN ${tenant.eiin}` : ""}
          </p>
        </div>
      </div>
      <div className="text-right">
        <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-slate-100 border border-slate-300 uppercase">
          {t(language, "docs.receiptTitle")} · {copyLabel}
        </span>
        <p className="text-xs font-mono font-bold text-slate-800 mt-1 tabular-nums">
          {receipt.referenceId}
        </p>
      </div>
    </div>

    <div className="grid grid-cols-2 gap-4 text-xs">
      <div>
        <span className="block text-slate-500">{t(language, "docs.receivedFrom")}</span>
        <span className="font-bold text-slate-900 text-sm">{student.name}</span>
        <span className="block font-mono text-slate-600 mt-0.5 tabular-nums">
          ID: {student.idNumber} · {student.department}
        </span>
      </div>
      <div className="text-right">
        <span className="block text-slate-500">{t(language, "docs.paymentDateChannel")}</span>
        <span className="font-mono font-semibold text-slate-900 tabular-nums">
          {receipt.date}
        </span>
        <span className="block text-slate-700 font-medium mt-0.5">
          {receipt.channel}
          {receipt.walletNumber ? ` (${receipt.walletNumber})` : ""}
        </span>
      </div>
    </div>

    <table className="w-full text-xs border-collapse border border-slate-300">
      <thead>
        <tr className="bg-slate-100">
          <th className="border border-slate-300 px-3 py-1.5 text-left">
            {t(language, "docs.particulars")}
          </th>
          <th className="border border-slate-300 px-3 py-1.5 text-left">
            {t(language, "docs.entryType")}
          </th>
          <th className="border border-slate-300 px-3 py-1.5 text-right">
            {t(language, "docs.amountBdt")}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="border border-slate-300 px-3 py-2">
            {receipt.description}
          </td>
          <td className="border border-slate-300 px-3 py-2 font-mono">
            CREDIT
          </td>
          <td className="border border-slate-300 px-3 py-2 text-right font-mono font-bold tabular-nums">
            {formatBDT(receipt.amount)}
          </td>
        </tr>
      </tbody>
    </table>

    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 pt-1">
      <div className="space-y-0.5">
        <p>
          <span className="text-slate-500">{t(language, "docs.inWords")}:</span>{" "}
          <strong className="text-slate-900">
            {numberToWordsBDT(receipt.amount)}
          </strong>
        </p>
        <p>
          {t(language, "docs.remainingBalance")}:{" "}
          <strong className="font-mono tabular-nums text-slate-900">
            {formatBDT(currentBalance)}
          </strong>
        </p>
      </div>
      <span className="border-t border-slate-400 pt-1 px-4 mt-4">
        {t(language, "docs.accountsSign")}
      </span>
    </div>
  </div>
);

export const PrintableMoneyReceipt = ({
  tenant,
  student,
  receipt,
  currentBalance,
  onClose,
}) => {
  const { language } = useUI();

  return (
    <PrintModalShell title={t(language, "docs.receiptTitle")} onClose={onClose}>
      <div className="space-y-5">
        <ReceiptSlip
          copyLabel={t(language, "docs.studentCopy")}
          tenant={tenant}
          student={student}
          receipt={receipt}
          currentBalance={currentBalance}
          language={language}
        />

        <div className="flex items-center gap-2 text-slate-400">
          <Scissors className="w-4 h-4 shrink-0" />
          <div className="flex-1 border-t border-dashed border-slate-400" />
          <span className="text-[10px] font-mono uppercase tracking-wider">
            {t(language, "docs.cutHere")}
          </span>
          <div className="flex-1 border-t border-dashed border-slate-400" />
        </div>

        <ReceiptSlip
          copyLabel={t(language, "docs.accountsCopy")}
          tenant={tenant}
          student={student}
          receipt={receipt}
          currentBalance={currentBalance}
          language={language}
        />
      </div>
    </PrintModalShell>
  );
};
