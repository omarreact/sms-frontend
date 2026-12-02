import React from "react";
import { AlertTriangle, RefreshCw, ShieldAlert } from "lucide-react";
import { isFirebaseEnvConfigured } from "../../firebaseConfig";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("Application ErrorBoundary caught:", error, info);
  }

  handleSwitchToSandbox = () => {
    try {
      window.localStorage.setItem("pincode_bd_erp_mode", "sandbox");
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let parsedError = null;
    try {
      parsedError = JSON.parse(this.state.error?.message || "");
    } catch {
      parsedError = null;
    }

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-rose-700" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {parsedError ? "Firestore Permission or Sync Error" : "Unexpected Application Error"}
              </h1>
              <p className="text-xs text-slate-600 mt-1">
                {parsedError
                  ? `Operation "${parsedError.operationType}" on "${parsedError.path}" failed: ${parsedError.error}`
                  : this.state.error?.message || "An unexpected error occurred."}
              </p>
            </div>
          </div>

          {parsedError && (
            <div className="p-3 rounded bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700 space-y-1">
              <div className="flex items-center gap-1.5 font-sans font-semibold text-slate-800">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                Tenant Security Context
              </div>
              <p>User ID: {parsedError.authInfo?.userId || "Unauthenticated"}</p>
              <p>Path: {parsedError.path || "N/A"}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200">
            {!isFirebaseEnvConfigured && (
              <button
                type="button"
                onClick={this.handleSwitchToSandbox}
                className="px-4 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
              >
                Switch to Demo Sandbox Mode
              </button>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reload Application
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
