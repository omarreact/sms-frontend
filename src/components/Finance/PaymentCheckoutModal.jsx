import React, { useState, useEffect, useRef } from "react";
import {
  X,
  ShieldCheck,
  Smartphone,
  Landmark,
  CreditCard,
  CheckCircle2,
  Printer,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import {
  PAYMENT_CHANNELS,
  formatBDT,
  validateBangladeshiMobile,
} from "../../utils/accountingEngine";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";

const BRAND_ACCENTS = {
  bKash: {
    hex: "#E2136E",
    bg: "bg-[#E2136E]/10",
    border: "border-[#E2136E]",
    text: "text-[#E2136E]",
    btn: "bg-[#E2136E] hover:bg-[#c5105f]",
    tagline: "Instant Mobile Wallet",
  },
  Nagad: {
    hex: "#F6921E",
    bg: "bg-[#F6921E]/10",
    border: "border-[#F6921E]",
    text: "text-[#d97706]",
    btn: "bg-[#F6921E] hover:bg-[#e08114]",
    tagline: "Postal MFS Gateway",
  },
  Rocket: {
    hex: "#8C3494",
    bg: "bg-[#8C3494]/10",
    border: "border-[#8C3494]",
    text: "text-[#8C3494]",
    btn: "bg-[#8C3494] hover:bg-[#762b7d]",
    tagline: "DBBL Mobile Banking",
  },
  SSLCommerz: {
    hex: "#1E40AF",
    bg: "bg-blue-50",
    border: "border-blue-600",
    text: "text-blue-700",
    btn: "bg-blue-700 hover:bg-blue-800",
    tagline: "Cards & NetBanking",
  },
  "Bank Challan": {
    hex: "#0F766E",
    bg: "bg-teal-50",
    border: "border-teal-700",
    text: "text-teal-800",
    btn: "bg-teal-700 hover:bg-teal-800",
    tagline: "Counter Deposit Slip",
  },
  "Cash Counter": {
    hex: "#334155",
    bg: "bg-slate-100",
    border: "border-slate-700",
    text: "text-slate-800",
    btn: "bg-slate-800 hover:bg-slate-900",
    tagline: "Accounts Desk Receipt",
  },
};

const detectBdOperator = (num = "") => {
  if (num.startsWith("017") || num.startsWith("013")) return "Grameenphone";
  if (num.startsWith("018")) return "Robi";
  if (num.startsWith("019") || num.startsWith("014")) return "Banglalink";
  if (num.startsWith("016")) return "Airtel";
  if (num.startsWith("015")) return "Teletalk";
  return null;
};

const PaymentCheckoutModal = ({
  isOpen,
  onClose,
  student,
  defaultAmount = 0,
  onPaymentComplete,
  onPrintReceipt,
}) => {
  const { activeTenant, sandboxMode, processStudentPayment } = useERPStore();
  const { addToast } = useUI();

  const [step, setStep] = useState(1);
  const [channel, setChannel] = useState("bKash");
  const [amount, setAmount] = useState(String(defaultAmount || ""));
  const [walletNumber, setWalletNumber] = useState(student?.phone || "");
  const [pinOrRef, setPinOrRef] = useState("");
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState(null);

  const prevOpenKeyRef = useRef("");

  useEffect(() => {
    const key = isOpen ? `${student?.id || ""}` : "";
    if (isOpen && prevOpenKeyRef.current !== key) {
      prevOpenKeyRef.current = key;
      setStep(1);
      setAmount(defaultAmount > 0 ? String(defaultAmount) : "");
      setWalletNumber(student?.phone || "");
      setPinOrRef("");
      setError("");
      setReceipt(null);
    } else if (!isOpen) {
      prevOpenKeyRef.current = "";
    }
  }, [isOpen, student?.id, defaultAmount, student?.phone]);

  if (!isOpen || !student) return null;

  const selectedChannel = PAYMENT_CHANNELS.find((c) => c.id === channel);
  const brand = BRAND_ACCENTS[channel] || BRAND_ACCENTS.bKash;
  const operator = detectBdOperator(walletNumber);

  const handleStep1Continue = (e) => {
    e.preventDefault();
    setError("");
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setError("Enter a valid payment amount in BDT (৳).");
      return;
    }
    setStep(2);
  };

  const handlePaySubmit = (e) => {
    e.preventDefault();
    setError("");

    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setError("Enter a valid payment amount in BDT (৳).");
      return;
    }

    if (
      selectedChannel?.requiresMobile &&
      !validateBangladeshiMobile(walletNumber)
    ) {
      setError(
        "Enter a valid 11-digit Bangladeshi mobile wallet number (01XXXXXXXXX)."
      );
      return;
    }

    if (selectedChannel?.requiresMobile && pinOrRef.trim().length < 4) {
      setError("Enter your 4–6 digit mobile wallet OTP / PIN to authorize.");
      return;
    }

    const entry = processStudentPayment({
      studentId: student.id,
      amount: numAmount,
      channel,
      walletNumber: selectedChannel?.requiresMobile
        ? walletNumber.trim()
        : undefined,
      description: `${activeTenant.activeTerm} Fee Settlement via ${channel}`,
    });

    setReceipt(entry);
    setStep(3);
    addToast({
      title: entry.reconciled
        ? `Payment Authorized (${entry.referenceId})`
        : `Payment Submitted (${entry.referenceId})`,
      description: entry.reconciled
        ? `${formatBDT(entry.amount)} settled via ${channel}.`
        : `${formatBDT(entry.amount)} queued for Accounts verification.`,
      variant: entry.reconciled ? "success" : "info",
    });
    if (onPaymentComplete) onPaymentComplete(entry);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-[1px] p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Bangladesh Payment Checkout"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden animate-fade-up">
        {/* Header with 3-Step Indicator */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Bangladesh Tuition &amp; Fee Checkout
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeTenant.name} · {student.name} (
                <span className="font-mono">{student.idNumber}</span>)
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-200/60 cursor-pointer"
              aria-label="Close payment modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px] font-semibold">
            {[
              { num: 1, label: "1. Channel & Amount" },
              { num: 2, label: "2. Wallet & OTP" },
              { num: 3, label: "3. Confirmation" },
            ].map((s) => (
              <div
                key={s.num}
                className={`px-2.5 py-1 rounded-md text-center border ${
                  step === s.num
                    ? "bg-tenant text-white border-tenant"
                    : step > s.num
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-white text-slate-400 border-slate-200"
                }`}
              >
                {s.label}
              </div>
            ))}
          </div>
        </div>

        {/* Step 1: Select Branded Gateway & Amount */}
        {step === 1 && (
          <form onSubmit={handleStep1Continue} className="p-5 space-y-4">
            {error && (
              <div className="p-3 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Select Payment Gateway
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {PAYMENT_CHANNELS.map((ch) => {
                  const active = channel === ch.id;
                  const accent = BRAND_ACCENTS[ch.id] || BRAND_ACCENTS.bKash;
                  const Icon = ch.requiresMobile
                    ? Smartphone
                    : ch.id === "SSLCommerz"
                    ? CreditCard
                    : Landmark;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setChannel(ch.id)}
                      className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        active
                          ? `${accent.border} ${accent.bg}`
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Icon
                          className={`w-4 h-4 ${
                            active ? accent.text : "text-slate-500"
                          }`}
                        />
                        {active && (
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: accent.hex }}
                          />
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-900 mt-2">
                        {ch.id}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {accent.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="checkout-amount"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Payment Amount (BDT ৳)
              </label>
              <input
                id="checkout-amount"
                type="number"
                min="1"
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2.5 text-base font-mono font-bold tabular-nums border border-slate-300 rounded-lg ring-tenant"
                placeholder="e.g. 14500"
                required
              />
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-tenant" />
                Double-entry CREDIT posting
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer transition-colors ${brand.btn}`}
                >
                  Continue with {channel}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Step 2: Bangladeshi Mobile Wallet & OTP / Reference Verification */}
        {step === 2 && (
          <form onSubmit={handlePaySubmit} className="p-5 space-y-4">
            {error && (
              <div className="p-3 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
                {error}
              </div>
            )}

            <div
              className={`p-3.5 rounded-xl border ${brand.border} ${brand.bg} flex items-center justify-between`}
            >
              <div>
                <p className={`text-xs font-bold ${brand.text}`}>
                  {channel} Checkout Authorization
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Paying {student.idNumber} tuition dues
                </p>
              </div>
              <p className="text-base font-extrabold font-mono tabular-nums text-slate-900">
                {formatBDT(amount)}
              </p>
            </div>

            {selectedChannel?.requiresMobile ? (
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="wallet-number"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      {channel} Account Number (01XXXXXXXXX)
                    </label>
                    {operator && (
                      <span className="text-[11px] font-semibold text-emerald-700">
                        {operator} Network
                      </span>
                    )}
                  </div>
                  <input
                    id="wallet-number"
                    type="text"
                    value={walletNumber}
                    onChange={(e) => setWalletNumber(e.target.value)}
                    placeholder="017XXXXXXXX"
                    maxLength={11}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="wallet-pin"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    One-Time Verification Code / Wallet PIN
                  </label>
                  <input
                    id="wallet-pin"
                    type="password"
                    value={pinOrRef}
                    onChange={(e) => setPinOrRef(e.target.value)}
                    placeholder="Enter 4–6 digit OTP / PIN (e.g. 1234)"
                    maxLength={6}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="bank-ref"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {channel === "SSLCommerz"
                    ? "Card Last 4 Digits / NetBank Ref"
                    : "Bank Branch & Challan Scroll No."}
                </label>
                <input
                  id="bank-ref"
                  type="text"
                  value={pinOrRef}
                  onChange={(e) => setPinOrRef(e.target.value)}
                  placeholder={
                    channel === "SSLCommerz"
                      ? "VISA / NexusPay Ref"
                      : "Sonali Bank Bashundhara Branch #402"
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                />
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setStep(1);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="submit"
                className={`px-5 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer transition-colors ${brand.btn}`}
              >
                Authorize {formatBDT(amount)}
              </button>
            </div>
          </form>
        )}

        {/* Step 3: Confirmation & Transaction Reference */}
        {step === 3 && receipt && (
          <div className="p-6 space-y-5 animate-fade-up">
            <div
              className={`flex items-start gap-3 p-4 rounded-xl border ${
                receipt.reconciled
                  ? "bg-emerald-50 border-emerald-200"
                  : "bg-sky-50 border-sky-200"
              }`}
            >
              <CheckCircle2
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  receipt.reconciled ? "text-emerald-700" : "text-sky-700"
                }`}
              />
              <div>
                <h4
                  className={`text-sm font-bold ${
                    receipt.reconciled ? "text-emerald-900" : "text-sky-900"
                  }`}
                >
                  {receipt.reconciled
                    ? "Payment Authorized & Credited to Ledger"
                    : "Payment Submitted — Pending Verification"}
                </h4>
                <p
                  className={`text-xs mt-1 ${
                    receipt.reconciled ? "text-emerald-800" : "text-sky-800"
                  }`}
                >
                  {receipt.reconciled
                    ? sandboxMode
                      ? "Sandbox settlement complete. Student balance updated immediately."
                      : "Verified settlement complete. Student balance updated immediately."
                    : "Recorded in ledger as Pending Verification until Accounts Office reconciles the reference."}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm border border-slate-200 rounded-xl p-4 bg-slate-50/50">
              <div>
                <dt className="text-xs text-slate-500">Transaction ID</dt>
                <dd className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                  {receipt.referenceId}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Amount Credited</dt>
                <dd className="font-mono font-bold text-emerald-700 tabular-nums mt-0.5">
                  {formatBDT(receipt.amount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Channel</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {receipt.channel}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Date</dt>
                <dd className="font-mono text-slate-900 tabular-nums mt-0.5">
                  {receipt.date}
                </dd>
              </div>
            </dl>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Done
              </button>
              {onPrintReceipt && (
                <button
                  type="button"
                  onClick={() => {
                    onPrintReceipt(receipt);
                    onClose();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Print Dual-Copy Receipt
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentCheckoutModal;
