import React from "react";
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from "lucide-react";
import { useUI } from "../../contexts/UIContext";

const VARIANT_STYLES = {
  success: {
    wrap: "bg-white border-emerald-200 text-slate-900",
    iconWrap: "bg-emerald-50 text-emerald-700",
    Icon: CheckCircle2,
  },
  warning: {
    wrap: "bg-white border-amber-200 text-slate-900",
    iconWrap: "bg-amber-50 text-amber-700",
    Icon: AlertTriangle,
  },
  error: {
    wrap: "bg-white border-rose-200 text-slate-900",
    iconWrap: "bg-rose-50 text-rose-700",
    Icon: XCircle,
  },
  info: {
    wrap: "bg-white border-sky-200 text-slate-900",
    iconWrap: "bg-sky-50 text-sky-700",
    Icon: Info,
  },
};

const ToastContainer = () => {
  const { toasts, dismissToast } = useUI();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-20 right-4 z-[60] flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0 no-print"
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.slice(-2).map((toast) => {
        const cfg = VARIANT_STYLES[toast.variant] || VARIANT_STYLES.success;
        const Icon = cfg.Icon;
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-lg border shadow-lg animate-slide-in-right ${cfg.wrap}`}
          >
            <div className={`p-1.5 rounded-md shrink-0 ${cfg.iconWrap}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-900 leading-snug">
                {toast.title}
              </p>
              {toast.description && (
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default ToastContainer;
