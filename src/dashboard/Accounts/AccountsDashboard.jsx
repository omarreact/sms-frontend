import React, { useState, useMemo } from "react";
import {
  LayoutDashboard,
  Sliders,
  Award,
  BookText,
  CheckSquare,
  Plus,
  Printer,
  Receipt,
  Megaphone,
  Download,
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
import StatusBadge from "../../components/Common/StatusBadge";
import PaymentCheckoutModal from "../../components/Finance/PaymentCheckoutModal";
import NoticesAndLeaves from "../../components/Operations/NoticesAndLeaves";
import { PrintableMoneyReceipt } from "../../components/Print/PrintableDocuments";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";
import {
  formatBDT,
  computeStudentLedgerSummary,
  computeInstitutionCashbookSummary,
} from "../../utils/accountingEngine";
import { exportRowsToCsv } from "../../utils/institutionOperations";
import { getPortalDomainVocabulary } from "../../utils/portalConfig";

const ACCOUNTS_NAV = [
  { id: "overview", label: "Financial Overview", icon: LayoutDashboard, group: "overview" },
  { id: "ledger", label: "Student Ledger", icon: BookText, group: "finance" },
  { id: "reconciliation", label: "Payment Reconciliation", icon: CheckSquare, group: "finance" },
  { id: "cashbook", label: "Cashbook & Expenses", icon: Receipt, group: "finance" },
  { id: "scholarships", label: "Invoices & Waivers", icon: Award, group: "finance" },
  { id: "fees", label: "Fee Structures", icon: Sliders, group: "finance" },
  { id: "notices", label: "Notices & Circulars", icon: Megaphone, group: "operations" },
];

const AccountsDashboard = () => {
  const {
    activeTenant,
    sandboxMode,
    tenantUsers,
    tenantLedger,
    tenantExpenses = [],
    updateFeeStructure,
    postInvoiceToStudent,
    applyScholarshipWaiver,
    reconcilePayment,
    recordExpense,
  } = useERPStore();
  const { addToast } = useUI();

  const [activeTab, setActiveTab] = useState("overview");
  const students = useMemo(
    () => tenantUsers.filter((u) => u.role === "student"),
    [tenantUsers]
  );

  const [selectedStudentId, setSelectedStudentId] = useState(
    students[0]?.id || ""
  );
  const [channelFilter, setChannelFilter] = useState("all");
  const [paymentModalStudent, setPaymentModalStudent] = useState(null);
  const [receiptData, setReceiptData] = useState(null);

  const vocab = useMemo(
    () => getPortalDomainVocabulary(activeTenant),
    [activeTenant]
  );

  const themeColor =
    activeTenant.accentHex ||
    (activeTenant.id === "gmhs"
      ? "#0284c7"
      : activeTenant.id === "umsc"
      ? "#4338ca"
      : "#0f766e");

  const [feeForm, setFeeForm] = useState(activeTenant.feeStructure);
  React.useEffect(() => {
    setFeeForm(activeTenant.feeStructure);
  }, [activeTenant]);

  const [invoiceForm, setInvoiceForm] = useState({
    studentId: students[0]?.id || "",
    category: "Tuition & Semester Fee",
    description: "Lab & Supplementary Exam Assessment",
    amount: "2500",
  });

  const [waiverForm, setWaiverForm] = useState({
    studentId: students[0]?.id || "",
    mode: "percent",
    percent: "25",
    fixedAmount: "5000",
    description: "Merit Scholarship Tuition Waiver",
  });

  const [expenseForm, setExpenseForm] = useState({
    category: "Utilities & Campus Maintenance",
    description: "",
    amount: "",
    date: new Date().toISOString().slice(0, 10),
    channel: "Cash Counter",
    voucherRef: "",
  });

  const financeStats = useMemo(() => {
    const totalDebits = tenantLedger
      .filter((e) => e.type === "DEBIT")
      .reduce((acc, e) => acc + Number(e.amount || 0), 0);
    const totalPayments = tenantLedger
      .filter((e) => e.type === "CREDIT" && e.category === "Payment")
      .reduce((acc, e) => acc + Number(e.amount || 0), 0);
    const totalWaivers = tenantLedger
      .filter(
        (e) =>
          e.type === "CREDIT" &&
          (e.category === "Scholarship" || e.category === "Waiver")
      )
      .reduce((acc, e) => acc + Number(e.amount || 0), 0);
    const pendingReconciliation = tenantLedger.filter(
      (e) => e.type === "CREDIT" && !e.reconciled
    ).length;

    const channels = [
      "bKash",
      "Nagad",
      "Rocket",
      "SSLCommerz",
      "Bank Challan",
      "Cash Counter",
    ];
    const channelData = channels.map((ch) => ({
      channel: ch,
      amount: tenantLedger
        .filter((e) => e.type === "CREDIT" && e.channel === ch)
        .reduce((acc, e) => acc + Number(e.amount || 0), 0),
    }));

    return {
      totalDebits,
      totalPayments,
      totalWaivers,
      outstanding: Math.max(0, totalDebits - totalPayments - totalWaivers),
      pendingReconciliation,
      channelData,
    };
  }, [tenantLedger]);

  const cashbookSummary = useMemo(
    () => computeInstitutionCashbookSummary(tenantLedger, tenantExpenses),
    [tenantLedger, tenantExpenses]
  );

  const studentSummaries = useMemo(() => {
    return students.map((stu) => ({
      student: stu,
      summary: computeStudentLedgerSummary(tenantLedger, stu.id),
    }));
  }, [students, tenantLedger]);

  const activeLedgerStudent =
    students.find((s) => s.id === selectedStudentId) || students[0];
  const activeStudentSummary = useMemo(() => {
    if (!activeLedgerStudent) return null;
    return computeStudentLedgerSummary(tenantLedger, activeLedgerStudent.id);
  }, [tenantLedger, activeLedgerStudent]);

  const paymentTransactions = useMemo(() => {
    return tenantLedger
      .filter(
        (e) =>
          e.type === "CREDIT" &&
          e.category === "Payment" &&
          (channelFilter === "all" || e.channel === channelFilter)
      )
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [tenantLedger, channelFilter]);

  const handleSaveFeeStructure = (e) => {
    e.preventDefault();
    updateFeeStructure({
      admissionFee: Number(feeForm.admissionFee),
      perCreditTuition: Number(feeForm.perCreditTuition),
      labFee: Number(feeForm.labFee),
      libraryFee: Number(feeForm.libraryFee),
      examFee: Number(feeForm.examFee),
    });
    addToast({
      title: "Fee Schedule Saved",
      description: `Updated institutional rates for ${activeTenant.shortCode}.`,
      variant: "success",
    });
  };

  const handlePostInvoice = (e) => {
    e.preventDefault();
    const targetId = invoiceForm.studentId || activeLedgerStudent?.id;
    if (!targetId) return;
    postInvoiceToStudent(targetId, {
      category: invoiceForm.category,
      description: invoiceForm.description,
      amount: Number(invoiceForm.amount),
    });
    addToast({
      title: "DEBIT Invoice Posted",
      description: `${formatBDT(invoiceForm.amount)} posted to student ledger.`,
      variant: "success",
    });
  };

  const handleApplyWaiver = (e) => {
    e.preventDefault();
    const targetId = waiverForm.studentId || students[0]?.id;
    if (!targetId) return;
    const summary = computeStudentLedgerSummary(tenantLedger, targetId);
    const amount =
      waiverForm.mode === "percent"
        ? Math.round((summary.totalDebits * Number(waiverForm.percent)) / 100)
        : Number(waiverForm.fixedAmount);
    applyScholarshipWaiver(targetId, {
      amount,
      description: `${waiverForm.description} (${
        waiverForm.mode === "percent"
          ? `${waiverForm.percent}%`
          : formatBDT(amount)
      })`,
    });
    addToast({
      title: "Scholarship Waiver Credited",
      description: `${formatBDT(amount)} CREDIT posted to student account.`,
      variant: "success",
    });
  };

  const handleRecordExpense = async (e) => {
    e.preventDefault();
    if (!expenseForm.description.trim() || Number(expenseForm.amount) <= 0) return;
    await recordExpense(expenseForm);
    addToast({
      title: "Expense Recorded",
      description: `${formatBDT(expenseForm.amount)} voucher posted to cashbook.`,
      variant: "success",
    });
    setExpenseForm((prev) => ({
      ...prev,
      description: "",
      amount: "",
      voucherRef: "",
    }));
  };

  const handleExportLedgerCsv = () => {
    if (!activeLedgerStudent || !activeStudentSummary) return;
    const csv = exportRowsToCsv(
      ["date", "referenceId", "description", "type", "channel", "amount", "runningBalance"],
      activeStudentSummary.entries
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeLedgerStudent.idNumber}-ledger.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ERPShell
      navItems={ACCOUNTS_NAV}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      <div className="space-y-6 animate-fade-up">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Accounts &amp; Student Finance
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {vocab.feeCycleLabel} · bKash, Nagad, Rocket, SSLCommerz, Bank Challan &amp; Cash Counter
            </p>
          </div>
          <span className="text-xs font-mono font-semibold text-tenant bg-tenant-tint border border-tenant-soft px-2.5 py-1 rounded-full">
            {activeTenant.shortCode} · {activeTenant.activeTerm}
          </span>
        </div>

        {/* Overview Tab */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="erp-card p-4">
                <p className="text-xs text-slate-500">Total Billed (DEBIT)</p>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
                  {formatBDT(financeStats.totalDebits)}
                </p>
              </div>
              <div className="erp-card p-4">
                <p className="text-xs text-slate-500">Collected Payments</p>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 mt-1">
                  {formatBDT(financeStats.totalPayments)}
                </p>
              </div>
              <div className="erp-card p-4">
                <p className="text-xs text-slate-500">Waivers &amp; Scholarships</p>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-tenant mt-1">
                  {formatBDT(financeStats.totalWaivers)}
                </p>
              </div>
              <div className="erp-card p-4">
                <p className="text-xs text-slate-500">Outstanding Receivable</p>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-rose-700 mt-1">
                  {formatBDT(financeStats.outstanding)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 erp-card p-5">
                <h2 className="text-sm font-semibold text-slate-900 mb-4">
                  Collections by Bangladesh Payment Gateway (BDT ৳)
                </h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={financeStats.channelData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="channel" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(val) => formatBDT(val)} />
                      <Bar
                        dataKey="amount"
                        name="Collected"
                        fill={themeColor}
                        radius={[6, 6, 0, 0]}
                        barSize={36}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-4 erp-card p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Students With Outstanding Dues
                </h2>
                <div className="divide-y divide-slate-100">
                  {studentSummaries.filter((s) => s.summary.currentBalance > 0)
                    .length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      All student tuition balances are currently cleared.
                    </p>
                  ) : (
                    studentSummaries
                      .filter((s) => s.summary.currentBalance > 0)
                      .map(({ student, summary }) => (
                        <div
                          key={student.id}
                          className="py-2.5 flex items-center justify-between text-xs"
                        >
                          <div>
                            <p className="font-medium text-slate-900">
                              {student.name}
                            </p>
                            <p className="font-mono text-slate-500 tabular-nums">
                              {student.idNumber}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono font-bold text-rose-700 tabular-nums">
                              {formatBDT(summary.currentBalance)}
                            </p>
                            <button
                              type="button"
                              onClick={() => setPaymentModalStudent(student)}
                              className="text-tenant font-semibold hover:underline mt-0.5 cursor-pointer"
                            >
                              Collect Payment
                            </button>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Double-Entry Student Ledger & Invoice Generator */}
        {activeTab === "ledger" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="erp-card p-4 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Select Student Account
              </h2>
              <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                {studentSummaries.map(({ student, summary }) => {
                  const active = student.id === activeLedgerStudent?.id;
                  return (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() => {
                        setSelectedStudentId(student.id);
                        setInvoiceForm((prev) => ({
                          ...prev,
                          studentId: student.id,
                        }));
                      }}
                      className={`w-full text-left px-3 py-2.5 flex items-center justify-between text-xs rounded-lg transition-colors cursor-pointer ${
                        active ? "bg-tenant-tint" : "hover:bg-slate-50"
                      }`}
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {student.name}
                        </p>
                        <p className="font-mono text-slate-500 tabular-nums">
                          {student.idNumber}
                        </p>
                      </div>
                      <div className="text-right space-y-1">
                        <p className="font-mono font-semibold tabular-nums text-slate-900">
                          {formatBDT(summary.currentBalance)}
                        </p>
                        <StatusBadge status={summary.status} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-2 space-y-4">
              {activeLedgerStudent && activeStudentSummary && (
                <>
                  <div className="erp-card p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          Ledger: {activeLedgerStudent.name} (
                          <span className="font-mono tabular-nums text-tenant">
                            {activeLedgerStudent.idNumber}
                          </span>
                          )
                        </h3>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          Billed: {formatBDT(activeStudentSummary.totalDebits)} ·
                          Paid: {formatBDT(activeStudentSummary.totalPayments)} ·
                          Waivers:{" "}
                          {formatBDT(activeStudentSummary.totalWaivers)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleExportLedgerCsv}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Export CSV
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPaymentModalStudent(activeLedgerStudent)
                          }
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          Record Payment
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border border-slate-200 rounded-lg overflow-hidden">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                          <tr>
                            <th className="px-3 py-2">Date</th>
                            <th className="px-3 py-2">Reference</th>
                            <th className="px-3 py-2">Description</th>
                            <th className="px-3 py-2">Type</th>
                            <th className="px-3 py-2 text-right">Amount</th>
                            <th className="px-3 py-2 text-right">Balance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {activeStudentSummary.entries.map((entry) => (
                            <tr key={entry.id}>
                              <td className="px-3 py-2 font-mono tabular-nums">
                                {entry.date}
                              </td>
                              <td className="px-3 py-2 font-mono">
                                {entry.referenceId}
                              </td>
                              <td className="px-3 py-2">{entry.description}</td>
                              <td className="px-3 py-2">
                                <StatusBadge status={entry.type} />
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                                {formatBDT(entry.amount)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">
                                {formatBDT(entry.runningBalance)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Invoice Generator */}
                  <form
                    onSubmit={handlePostInvoice}
                    className="erp-card p-5 space-y-3"
                  >
                    <h4 className="text-sm font-bold text-slate-900">
                      Post New DEBIT Invoice to {activeLedgerStudent.name}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">
                          Fee Category
                        </label>
                        <select
                          value={invoiceForm.category}
                          onChange={(e) =>
                            setInvoiceForm({
                              ...invoiceForm,
                              category: e.target.value,
                            })
                          }
                          className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white ring-tenant"
                        >
                          <option value="Tuition & Semester Fee">
                            Tuition &amp; Semester Fee
                          </option>
                          <option value="Lab & Library Fee">
                            Lab &amp; Library Fee
                          </option>
                          <option value="Exam & Retake Fee">
                            Exam &amp; Retake Fee
                          </option>
                          <option value="Late Fine">Late Fine</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs text-slate-600 mb-1">
                          Description
                        </label>
                        <input
                          type="text"
                          value={invoiceForm.description}
                          onChange={(e) =>
                            setInvoiceForm({
                              ...invoiceForm,
                              description: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg ring-tenant"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">
                          Amount (BDT)
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={invoiceForm.amount}
                          onChange={(e) =>
                            setInvoiceForm({
                              ...invoiceForm,
                              amount: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
                          required
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Post DEBIT Invoice
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        )}

        {/* Payment Reconciliation */}
        {activeTab === "reconciliation" && (
          <div className="erp-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Gateway &amp; Bank Challan Reconciliation
                </h2>
                <p className="text-xs text-slate-500">
                  {financeStats.pendingReconciliation} pending Bank Challan
                  verification(s)
                </p>
              </div>
              <select
                aria-label="Filter by payment channel"
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white ring-tenant"
              >
                <option value="all">All Payment Channels</option>
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Rocket">Rocket</option>
                <option value="SSLCommerz">SSLCommerz</option>
                <option value="Bank Challan">Bank Challan</option>
                <option value="Cash Counter">Cash Counter</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Transaction ID</th>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5">Channel</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paymentTransactions.map((tx) => {
                    const stu = students.find((s) => s.id === tx.studentId);
                    return (
                      <tr key={tx.id}>
                        <td className="px-4 py-2.5 font-mono text-xs tabular-nums">
                          {tx.date}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-800">
                          {tx.referenceId}
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          <span className="font-medium text-slate-900">
                            {stu?.name || "Student"}
                          </span>{" "}
                          <span className="font-mono text-slate-500">
                            ({stu?.idNumber})
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">
                          {tx.channel}
                          {tx.walletNumber ? ` · ${tx.walletNumber}` : ""}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-emerald-700">
                          {formatBDT(tx.amount)}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge
                            status={tx.reconciled ? "Reconciled" : "Pending Verification"}
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right space-x-2 whitespace-nowrap">
                          {!tx.reconciled && sandboxMode && (
                            <button
                              type="button"
                              onClick={() => {
                                reconcilePayment(tx.id);
                                addToast({
                                  title: "Demo Payment Reconciled",
                                  description: `Sandbox-only verification for ${tx.referenceId} (${formatBDT(tx.amount)}).`,
                                  variant: "success",
                                });
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-md cursor-pointer"
                            >
                              Verify Demo Payment
                            </button>
                          )}
                          {!tx.reconciled && !sandboxMode && (
                            <span className="text-xs font-medium text-amber-700" title="Live reconciliation requires a trusted payment-provider backend">
                              Backend verification required
                            </span>
                          )}
                          {stu && (
                            <button
                              type="button"
                              onClick={() =>
                                setReceiptData({ student: stu, receipt: tx })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                            >
                              <Printer className="w-3 h-3" />
                              Receipt
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Scholarships & Waivers */}
        {activeTab === "scholarships" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleApplyWaiver}
              className="erp-card p-5 space-y-4"
            >
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Merit &amp; Need-Based Scholarship / Waiver Manager
                </h2>
                <p className="text-xs text-slate-500">
                  Posts an immediate CREDIT entry reducing student receivable balance
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Target Student
                </label>
                <select
                  value={waiverForm.studentId}
                  onChange={(e) =>
                    setWaiverForm({ ...waiverForm, studentId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.idNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Waiver Basis
                  </label>
                  <select
                    value={waiverForm.mode}
                    onChange={(e) =>
                      setWaiverForm({ ...waiverForm, mode: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
                  >
                    <option value="percent">% of Billed Tuition</option>
                    <option value="fixed">Fixed BDT (৳) Grant</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {waiverForm.mode === "percent"
                      ? "Percentage (%)"
                      : "Amount (BDT ৳)"}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={waiverForm.mode === "percent" ? "100" : "500000"}
                    value={
                      waiverForm.mode === "percent"
                        ? waiverForm.percent
                        : waiverForm.fixedAmount
                    }
                    onChange={(e) =>
                      setWaiverForm(
                        waiverForm.mode === "percent"
                          ? { ...waiverForm, percent: e.target.value }
                          : { ...waiverForm, fixedAmount: e.target.value }
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Waiver Citation / Reason
                </label>
                <input
                  type="text"
                  value={waiverForm.description}
                  onChange={(e) =>
                    setWaiverForm({ ...waiverForm, description: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                  required
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
              >
                Post Scholarship Waiver Credit
              </button>
            </form>

            <div className="erp-card p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-900">
                Issued Waivers &amp; Scholarships
              </h3>
              <div className="divide-y divide-slate-200">
                {tenantLedger
                  .filter(
                    (e) =>
                      e.type === "CREDIT" &&
                      (e.category === "Scholarship" || e.category === "Waiver")
                  )
                  .map((w) => {
                    const stu = students.find((s) => s.id === w.studentId);
                    return (
                      <div
                        key={w.id}
                        className="py-2.5 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">
                            {stu?.name} ({stu?.idNumber})
                          </p>
                          <p className="text-slate-600">{w.description}</p>
                        </div>
                        <span className="font-mono font-bold text-tenant tabular-nums">
                          {formatBDT(w.amount)}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* Fee Structure Configurator */}
        {activeTab === "fees" && (
          <form
            onSubmit={handleSaveFeeStructure}
            className="erp-card p-6 max-w-2xl space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Fee Structure Configurator — {activeTenant.name}
              </h2>
              <p className="text-xs text-slate-500">
                Rates in BDT (৳) applied automatically to new Admissions and Course
                Add/Drop actions
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { key: "admissionFee", label: "Admission Fee (৳)" },
                {
                  key: "perCreditTuition",
                  label:
                    activeTenant.mode === "University"
                      ? "Per-Credit Tuition (৳)"
                      : "Per-Subject Tuition (৳)",
                },
                { key: "labFee", label: "Laboratory Fee (৳)" },
                { key: "libraryFee", label: "Library & Portal Fee (৳)" },
                { key: "examFee", label: "Semester / Board Exam Fee (৳)" },
              ].map((field) => (
                <div key={field.key}>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {field.label}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={feeForm[field.key]}
                    onChange={(e) =>
                      setFeeForm({ ...feeForm, [field.key]: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
              ))}
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
            >
              Save Institutional Fee Schedule
            </button>
          </form>
        )}

        {/* Institutional Cashbook & Expense Ledger */}
        {activeTab === "cashbook" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="erp-card p-4">
                <p className="text-xs text-slate-500">Net Cash Balance</p>
                <p
                  className={`text-2xl font-extrabold font-mono tabular-nums mt-1 ${
                    cashbookSummary.netCashBalance >= 0
                      ? "text-emerald-700"
                      : "text-rose-700"
                  }`}
                >
                  {formatBDT(cashbookSummary.netCashBalance)}
                </p>
              </div>
              <div className="erp-card p-4">
                <p className="text-xs text-slate-500">Verified Income</p>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-tenant mt-1">
                  {formatBDT(cashbookSummary.verifiedIncome)}
                </p>
              </div>
              <div className="erp-card p-4">
                <p className="text-xs text-slate-500">Pending Verification</p>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-amber-700 mt-1">
                  {formatBDT(cashbookSummary.pendingIncome)}
                </p>
              </div>
              <div className="erp-card p-4">
                <p className="text-xs text-slate-500">Total Institutional Expenses</p>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-rose-700 mt-1">
                  {formatBDT(cashbookSummary.totalExpenses)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleRecordExpense}
                className="lg:col-span-5 erp-card p-5 space-y-3.5"
              >
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Record Institutional Expense Voucher
                  </h2>
                  <p className="text-xs text-slate-500">
                    Log campus utilities, payroll, lab supplies, or exam logistics
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Category
                    </label>
                    <select
                      value={expenseForm.category}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, category: e.target.value })
                      }
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white ring-tenant"
                    >
                      <option value="Utilities & Campus Maintenance">Utilities &amp; Campus</option>
                      <option value="Faculty Payroll">Faculty Payroll</option>
                      <option value="Lab Equipment">Lab Equipment</option>
                      <option value="Exam Printing & Stationery">Exam Logistics</option>
                      <option value="Library & IT">Library &amp; IT</option>
                      <option value="General Admin">General Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Disbursement Channel
                    </label>
                    <select
                      value={expenseForm.channel}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, channel: e.target.value })
                      }
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white ring-tenant"
                    >
                      <option value="Cash Counter">Cash Counter</option>
                      <option value="Bank Challan">Bank Transfer</option>
                      <option value="bKash">bKash Merchant</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Description / Particulars
                  </label>
                  <input
                    type="text"
                    value={expenseForm.description}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, description: e.target.value })
                    }
                    placeholder="e.g. Generator fuel & campus internet bill"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Amount (৳)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={expenseForm.amount}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, amount: e.target.value })
                      }
                      placeholder="5000"
                      className="w-full px-2.5 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      value={expenseForm.date}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, date: e.target.value })
                      }
                      className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg ring-tenant"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Voucher Ref
                    </label>
                    <input
                      type="text"
                      value={expenseForm.voucherRef}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, voucherRef: e.target.value })
                      }
                      placeholder="VCH-042"
                      className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg ring-tenant"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Record Expense Voucher
                </button>
              </form>

              <div className="lg:col-span-7 erp-card overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    Expense History ({tenantExpenses.length})
                  </h3>
                  <span className="text-xs font-mono text-slate-500">
                    {activeTenant.shortCode} Cashbook
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-white border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Category &amp; Voucher</th>
                        <th className="px-4 py-2.5">Description</th>
                        <th className="px-4 py-2.5">Channel</th>
                        <th className="px-4 py-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {tenantExpenses.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="px-4 py-8 text-center text-slate-500">
                            No institutional expenses recorded yet.
                          </td>
                        </tr>
                      ) : (
                        tenantExpenses.map((exp) => (
                          <tr key={exp.id} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                              {exp.date}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="font-semibold text-slate-900">
                                {exp.category}
                              </div>
                              {exp.voucherRef && (
                                <div className="font-mono text-[11px] text-slate-500">
                                  {exp.voucherRef}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-slate-700">
                              {exp.description}
                            </td>
                            <td className="px-4 py-2.5 text-slate-600">
                              {exp.channel}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold text-rose-700 tabular-nums">
                              {formatBDT(exp.amount)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "notices" && (
          <NoticesAndLeaves
            canPublishNotice={false}
            canReviewLeaves={false}
            allowSubmitLeave={false}
          />
        )}
      </div>

      <PaymentCheckoutModal
        isOpen={Boolean(paymentModalStudent)}
        onClose={() => setPaymentModalStudent(null)}
        student={paymentModalStudent}
        defaultAmount={
          paymentModalStudent
            ? computeStudentLedgerSummary(tenantLedger, paymentModalStudent.id)
                .currentBalance
            : 0
        }
        onPrintReceipt={(entry) =>
          setReceiptData({ student: paymentModalStudent, receipt: entry })
        }
      />

      {receiptData && (
        <PrintableMoneyReceipt
          tenant={activeTenant}
          student={receiptData.student}
          receipt={receiptData.receipt}
          currentBalance={
            computeStudentLedgerSummary(tenantLedger, receiptData.student.id)
              .currentBalance
          }
          onClose={() => setReceiptData(null)}
        />
      )}
    </ERPShell>
  );
};

export default AccountsDashboard;
