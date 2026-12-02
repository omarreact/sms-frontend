import React, { useState, useEffect } from "react";
import { X, ShieldCheck, Smartphone, Landmark, CreditCard, CheckCircle2, Printer } from "lucide-react";
import {
  PAYMENT_CHANNELS,
  formatBDT,
  validateBangladeshiMobile,
} from "../../utils/accountingEngine";
import { useERPStore } from "../../contexts/ERPStoreContext";

const PaymentCheckoutModal = ({
  isOpen,
  onClose,
  student,
  defaultAmount = 0,
  onPaymentComplete,
  onPrintReceipt,
}) => {
  const { activeTenant, processStudentPayment } = useERPStore();
  const [channel, setChannel] = useState("bKash");
  const [amount, setAmount] = useState(String(defaultAmount || ""));
  const [walletNumber, setWalletNumber] = useState(student?.phone || "017");
  const [pinOrRef, setPinOrRef] = useState("");
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setAmount(defaultAmount > 0 ? String(defaultAmount) : "");
      setWalletNumber(student?.phone || "017");
      setPinOrRef("");
      setError("");
      setReceipt(null);
    }
  }, [isOpen, defaultAmount, student]);

  if (!isOpen || !student) return null;

  const selectedChannel = PAYMENT_CHANNELS.find((c) => c.id === channel);

  const handlePaySubmit = (e) => {
    e.preventDefault();
    setError("");

    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setError("Enter a valid payment amount in BDT (৳).");
      return;
    }

    if (selectedChannel?.requiresMobile && !validateBangladeshiMobile(walletNumber)) {
      setError("Enter a valid 11-digit Bangladeshi mobile wallet number (01XXXXXXXXX).");
      return;
    }

    if (selectedChannel?.requiresMobile && pinOrRef.trim().length < 4) {
      setError("Enter your 4–5 digit mobile wallet PIN / OTP to authorize.");
      return;
    }

    const entry = processStudentPayment({
      studentId: student.id,
      amount: numAmount,
      channel,
      walletNumber: selectedChannel?.requiresMobile ? walletNumber.trim() : undefined,
      description: `${activeTenant.activeTerm} Fee Settlement via ${channel}`,
    });

    setReceipt(entry);
    if (onPaymentComplete) onPaymentComplete(entry);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Bangladesh Tuition & Fee Payment Gateway
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeTenant.name} · {student.name} ({student.idNumber})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-200/60"
            aria-label="Close payment modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {receipt ? (
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-md">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-emerald-900">
                  Payment Authorized & Credited to Ledger
                </h4>
                <p className="text-xs text-emerald-800 mt-1">
                  {receipt.channel === "Bank Challan"
                    ? "Challan recorded as pending bank reconciliation."
                    : "Real-time settlement complete. Student balance updated immediately."}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm border border-slate-200 rounded-md p-4">
              <div>
                <dt className="text-xs text-slate-500">Transaction ID</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                  {receipt.referenceId}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Amount Credited</dt>
                <dd className="font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
                  {formatBDT(receipt.amount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Channel</dt>
                <dd className="text-slate-900 mt-0.5">{receipt.channel}</dd>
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
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                Close
              </button>
              {onPrintReceipt && (
                <button
                  type="button"
                  onClick={() => {
                    onPrintReceipt(receipt);
                    onClose();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap"
                >
                  <Printer className="w-4 h-4" />
                  Print Money Receipt
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handlePaySubmit} className="p-5 space-y-4">
            {error && (
              <div className="p-3 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-md">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Select Payment Channel
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PAYMENT_CHANNELS.map((ch) => {
                  const active = channel === ch.id;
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
                      className={`flex items-center gap-2 px-3 py-2 text-xs font-medium border rounded-md text-left transition-colors ${
                        active
                          ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{ch.id}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Payment Amount (BDT ৳)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                placeholder="e.g. 14500"
                required
              />
            </div>

            {selectedChannel?.requiresMobile ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {channel} Account (01XXXXXXXXX)
                  </label>
                  <input
                    type="text"
                    value={walletNumber}
                    onChange={(e) => setWalletNumber(e.target.value)}
                    placeholder="017XXXXXXXX"
                    maxLength={11}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Wallet PIN / OTP (Simulated)
                  </label>
                  <input
                    type="password"
                    value={pinOrRef}
                    onChange={(e) => setPinOrRef(e.target.value)}
                    placeholder="e.g. 1234"
                    maxLength={6}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    required
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {channel === "SSLCommerz"
                    ? "Card Last 4 Digits / NetBank Ref"
                    : "Bank Branch & Scroll No."}
                </label>
                <input
                  type="text"
                  value={pinOrRef}
                  onChange={(e) => setPinOrRef(e.target.value)}
                  placeholder={
                    channel === "SSLCommerz"
                      ? "VISA / NexusPay Ref"
                      : "Sonali Bank Bashundhara Branch #402"
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                Double-entry CREDIT posting
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap"
                >
                  Confirm & Pay {amount ? formatBDT(amount) : ""}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default PaymentCheckoutModal;
