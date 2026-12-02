/**
 * Double-Entry Accounting Engine & Bangladesh Payment Gateway Simulator
 * - Every fee assessment creates a DEBIT entry
 * - Every payment / scholarship / waiver creates a CREDIT entry
 * - Settled running balance in BDT (৳) = Sum(DEBIT) - Sum(Verified CREDIT)
 * - Unreconciled payments (reconciled === false) are tracked under pendingPayments
 */

export const PAYMENT_CHANNELS = [
  { id: "bKash", label: "bKash", requiresMobile: true, prefix: "01" },
  { id: "Nagad", label: "Nagad", requiresMobile: true, prefix: "01" },
  { id: "Rocket", label: "Rocket", requiresMobile: true, prefix: "01" },
  { id: "SSLCommerz", label: "SSLCommerz (Card / NetBank)", requiresMobile: false },
  { id: "Bank Challan", label: "Sonali / Dutch-Bangla Bank Challan", requiresMobile: false },
  { id: "Cash Counter", label: "Cash Counter (Accounts Desk)", requiresMobile: false },
];

export const formatBDT = (amount) => {
  const num = Number(amount || 0);
  const absFormatted = Math.abs(num).toLocaleString("en-IN");
  return num < 0 ? `-৳${absFormatted}` : `৳${absFormatted}`;
};

export const validateBangladeshiMobile = (mobile) => {
  return /^01[3-9]\d{8}$/.test((mobile || "").trim());
};

const getSecureRandomDigits = (length = 6) => {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.getRandomValues) {
    const arr = new Uint32Array(1);
    cryptoApi.getRandomValues(arr);
    const mod = 10 ** length;
    return String(arr[0] % mod).padStart(length, "0");
  }
  if (cryptoApi?.randomUUID) {
    return cryptoApi.randomUUID().replace(/\D/g, "").slice(0, length).padStart(length, "0");
  }
  return String(Date.now()).slice(-length).padStart(length, "0");
};

export const generateTransactionId = (channel = "bKash") => {
  const codeMap = {
    bKash: "BKS",
    Nagad: "NGD",
    Rocket: "RKT",
    SSLCommerz: "SSL",
    "Bank Challan": "BNK",
    "Cash Counter": "CSH",
  };
  const prefix = codeMap[channel] || "BD";
  const rand = getSecureRandomDigits(6);
  const stamp = String(Date.now()).slice(-4);
  return `TXN-BD-${prefix}-${stamp}${rand}`;
};

export const computeStudentLedgerSummary = (ledgerEntries = [], studentId) => {
  const studentEntries = ledgerEntries
    .filter((entry) => entry.studentId === studentId)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  let runningBalance = 0;
  let totalDebits = 0;
  let totalCredits = 0;
  let totalPayments = 0;
  let verifiedPayments = 0;
  let pendingPayments = 0;
  let totalWaivers = 0;

  const entriesWithBalance = studentEntries.map((entry) => {
    const amount = Number(entry.amount || 0);
    const isReconciled = entry.reconciled !== false;

    if (entry.type === "DEBIT") {
      runningBalance += amount;
      totalDebits += amount;
    } else {
      if (entry.category === "Scholarship" || entry.category === "Waiver") {
        totalWaivers += amount;
        totalCredits += amount;
        runningBalance -= amount;
      } else {
        totalPayments += amount;
        if (isReconciled) {
          verifiedPayments += amount;
          totalCredits += amount;
          runningBalance -= amount;
        } else {
          pendingPayments += amount;
        }
      }
    }

    return {
      ...entry,
      runningBalance,
    };
  });

  let status = "Paid";
  if (totalDebits > 0 && runningBalance > 0) {
    status = totalCredits > 0 || pendingPayments > 0 ? "Partial" : "Overdue";
  } else if (runningBalance <= 0) {
    status = "Cleared";
  }

  return {
    entries: entriesWithBalance,
    totalDebits,
    totalCredits,
    totalPayments,
    verifiedPayments,
    pendingPayments,
    totalWaivers,
    currentBalance: Math.max(0, runningBalance),
    settledBalance: Math.max(0, runningBalance),
    projectedBalanceAfterPending: Math.max(0, runningBalance - pendingPayments),
    rawBalance: runningBalance,
    status,
  };
};

export const computeInstitutionCashbookSummary = (ledgerEntries = [], expenses = []) => {
  let totalBilled = 0;
  let totalWaivers = 0;
  let verifiedIncome = 0;
  let pendingIncome = 0;

  ledgerEntries.forEach((entry) => {
    const amount = Number(entry.amount || 0);
    if (entry.type === "DEBIT") {
      totalBilled += amount;
    } else if (entry.category === "Scholarship" || entry.category === "Waiver") {
      totalWaivers += amount;
    } else if (entry.reconciled === false) {
      pendingIncome += amount;
    } else {
      verifiedIncome += amount;
    }
  });

  const totalExpenses = expenses.reduce((sum, exp) => sum + Number(exp.amount || 0), 0);

  return {
    totalBilled,
    totalWaivers,
    verifiedIncome,
    pendingIncome,
    totalExpenses,
    netCashBalance: verifiedIncome - totalExpenses,
    outstandingReceivables: Math.max(0, totalBilled - totalWaivers - verifiedIncome),
  };
};
