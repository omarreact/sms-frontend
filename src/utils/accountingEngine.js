/**
 * Double-Entry Accounting Engine & Bangladesh Payment Gateway Simulator
 * - Every fee assessment creates a DEBIT entry
 * - Every payment / scholarship / waiver creates a CREDIT entry
 * - Running balance in BDT (৳) = Sum(DEBIT) - Sum(CREDIT)
 */

export const PAYMENT_CHANNELS = [
  { id: "bKash", label: "bKash", requiresMobile: true, prefix: "01" },
  { id: "Nagad", label: "Nagad", requiresMobile: true, prefix: "01" },
  { id: "Rocket", label: "Rocket", requiresMobile: true, prefix: "01" },
  { id: "SSLCommerz", label: "SSLCommerz (Card / NetBank)", requiresMobile: false },
  { id: "Bank Challan", label: "Sonali / Dutch-Bangla Bank Challan", requiresMobile: false },
];

export const formatBDT = (amount) => {
  const num = Number(amount || 0);
  const absFormatted = Math.abs(num).toLocaleString("en-IN");
  return num < 0 ? `-৳${absFormatted}` : `৳${absFormatted}`;
};

export const validateBangladeshiMobile = (mobile) => {
  return /^01[3-9]\d{8}$/.test((mobile || "").trim());
};

export const generateTransactionId = (channel = "bKash") => {
  const codeMap = {
    bKash: "BKS",
    Nagad: "NGD",
    Rocket: "RKT",
    SSLCommerz: "SSL",
    "Bank Challan": "BNK",
  };
  const prefix = codeMap[channel] || "BD";
  const rand = Math.floor(100000 + Math.random() * 900000);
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
  let totalWaivers = 0;

  const entriesWithBalance = studentEntries.map((entry) => {
    const amount = Number(entry.amount || 0);
    if (entry.type === "DEBIT") {
      runningBalance += amount;
      totalDebits += amount;
    } else {
      runningBalance -= amount;
      totalCredits += amount;
      if (entry.category === "Scholarship" || entry.category === "Waiver") {
        totalWaivers += amount;
      } else {
        totalPayments += amount;
      }
    }

    return {
      ...entry,
      runningBalance,
    };
  });

  let status = "Paid";
  if (totalDebits > 0 && runningBalance > 0) {
    status = totalCredits > 0 ? "Partial" : "Overdue";
  } else if (runningBalance <= 0) {
    status = "Cleared";
  }

  return {
    entries: entriesWithBalance,
    totalDebits,
    totalCredits,
    totalPayments,
    totalWaivers,
    currentBalance: Math.max(0, runningBalance),
    rawBalance: runningBalance,
    status,
  };
};
