import React, { useState } from "react";
import {
  Building2,
  UserPlus,
  ArrowLeft,
  FlaskConical,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useERPStore } from "../contexts/ERPStoreContext";
import { createSeedData } from "../data/seedData";

const TENANTS = createSeedData().tenants;

const Register = ({ onSwitchToLogin }) => {
  const {
    registerWithEmail,
    authLoading,
    authError,
    setAuthError,
    toggleSandboxMode,
  } = useAuth();
  const { state, switchTenant } = useERPStore();

  const [selectedTenant, setSelectedTenant] = useState(
    state.activeTenantId || "dmu"
  );
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [department, setDepartment] = useState(
    TENANTS[state.activeTenantId || "dmu"]?.departments?.[0] || "CSE"
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [localError, setLocalError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const tenantMeta = TENANTS[selectedTenant] || TENANTS.dmu;
  const displayError = localError || authError;

  const handleTenantChange = (tenantId) => {
    setSelectedTenant(tenantId);
    switchTenant(tenantId);
    const nextDepts = TENANTS[tenantId]?.departments || ["General"];
    setDepartment(nextDepts[0]);
    setLocalError("");
    setAuthError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError("");
    setSuccessMsg("");

    if (password.length < 6) {
      setLocalError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setLocalError("Passwords do not match.");
      return;
    }

    try {
      switchTenant(selectedTenant);
      await registerWithEmail({
        firstName,
        lastName,
        email,
        phoneNumber,
        password,
        tenantId: selectedTenant,
        department,
      });
      setSuccessMsg("Student account created and scoped to your institution tenant.");
    } catch {
      // authError handled by AuthContext
    }
  };

  return (
    <div
      className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8"
      data-testid="auth-gateway-register"
    >
      <div className="max-w-lg w-full mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-tenant text-white font-bold text-sm shadow-xs">
            {tenantMeta.shortCode}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Student Account Registration
          </h1>
          <p className="text-xs text-slate-600">
            Accounts are provisioned strictly inside{" "}
            <span className="font-mono font-semibold text-tenant">
              /tenants/{selectedTenant}/users
            </span>{" "}
            with isolated PII storage
          </p>
        </div>

        <div className="erp-card p-6 space-y-5">
          {displayError && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-start gap-2 p-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="reg-tenant"
                  className="flex items-center gap-1 text-xs font-semibold text-slate-700"
                >
                  <Building2 className="w-3.5 h-3.5 text-tenant" />
                  Institution
                </label>
                <select
                  id="reg-tenant"
                  value={selectedTenant}
                  onChange={(e) => handleTenantChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
                >
                  <option value="dmu">DMU (University)</option>
                  <option value="gmhs">GMHS (School)</option>
                  <option value="umsc">UMSC (College)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="reg-dept"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Department / Group
                </label>
                <select
                  id="reg-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
                >
                  {tenantMeta.departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="firstName"
                  className="block text-xs font-semibold text-slate-700"
                >
                  First Name
                </label>
                <input
                  type="text"
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                  required
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="lastName"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Last Name
                </label>
                <input
                  type="text"
                  id="lastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="reg-email"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Email Address
                </label>
                <input
                  type="email"
                  id="reg-email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                  required
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="phoneNumber"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Phone Number
                </label>
                <input
                  type="tel"
                  id="phoneNumber"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="reg-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <input
                  type="password"
                  id="reg-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                  required
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="confirmPassword"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Confirm Password
                </label>
                <input
                  type="password"
                  id="confirmPassword"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                  required
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-500">
              Self-registration assigns the <span className="font-semibold">Student</span> role. Faculty, Accounts, IQAC, and Admin memberships are assigned by your Institution Admin.
            </p>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-tenant bg-tenant-hover rounded-lg disabled:opacity-60 transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              {authLoading ? "Creating Account..." : "Register Student Account"}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setAuthError("");
                setLocalError("");
                onSwitchToLogin?.();
              }}
              className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </button>

            <button
              type="button"
              onClick={() => toggleSandboxMode(true)}
              className="inline-flex items-center gap-1 font-semibold text-amber-800 hover:text-amber-900 cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              Enter Demo Sandbox Mode
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
