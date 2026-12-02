import test from "node:test";
import assert from "node:assert/strict";
import {
  PAYMENT_CHANNELS,
  generateTransactionId,
  validateBangladeshiMobile,
  computeStudentLedgerSummary,
  computeInstitutionCashbookSummary,
} from "./accountingEngine.js";

test("PAYMENT_CHANNELS includes Cash Counter and generates formatted BD transaction IDs", () => {
  assert.ok(PAYMENT_CHANNELS.some((c) => c.id === "Cash Counter"));
  const txn = generateTransactionId("Cash Counter");
  assert.match(txn, /^TXN-BD-CSH-\d{10}$/);
  assert.equal(validateBangladeshiMobile("01711223344"), true);
  assert.equal(validateBangladeshiMobile("01111223344"), false);
});

test("computeStudentLedgerSummary isolates unreconciled payments from settled balance", () => {
  const entries = [
    { id: "1", studentId: "stu-1", date: "2026-01-01", type: "DEBIT", category: "Tuition", amount: 15000, reconciled: true },
    { id: "2", studentId: "stu-1", date: "2026-01-02", type: "CREDIT", category: "Waiver", amount: 3000, reconciled: true },
    { id: "3", studentId: "stu-1", date: "2026-01-03", type: "CREDIT", category: "Payment", amount: 12000, reconciled: false },
  ];

  const summary = computeStudentLedgerSummary(entries, "stu-1");
  assert.equal(summary.totalDebits, 15000);
  assert.equal(summary.totalWaivers, 3000);
  assert.equal(summary.pendingPayments, 12000);
  assert.equal(summary.verifiedPayments, 0);
  assert.equal(summary.currentBalance, 12000);
  assert.equal(summary.projectedBalanceAfterPending, 0);
  assert.equal(summary.status, "Partial");
});

test("computeInstitutionCashbookSummary computes verified income minus expenses", () => {
  const entries = [
    { id: "1", type: "DEBIT", category: "Tuition", amount: 50000, reconciled: true },
    { id: "2", type: "CREDIT", category: "Payment", amount: 35000, reconciled: true },
    { id: "3", type: "CREDIT", category: "Payment", amount: 5000, reconciled: false },
  ];
  const expenses = [
    { id: "ex1", amount: 12000, category: "Lab Equipment" },
    { id: "ex2", amount: 3000, category: "Utilities" },
  ];

  const cashbook = computeInstitutionCashbookSummary(entries, expenses);
  assert.equal(cashbook.verifiedIncome, 35000);
  assert.equal(cashbook.pendingIncome, 5000);
  assert.equal(cashbook.totalExpenses, 15000);
  assert.equal(cashbook.netCashBalance, 20000);
  assert.equal(cashbook.outstandingReceivables, 15000);
});
