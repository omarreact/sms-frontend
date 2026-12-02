import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  ShieldCheck,
  LogIn,
  FlaskConical,
  UserPlus,
  AlertCircle,
  Users,
  BookOpen,
  GraduationCap,
  Calculator,
  Award,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useERPStore } from "../contexts/ERPStoreContext";
import { useUI } from "../contexts/UIContext";
import { getPortalByTenantId } from "../utils/portalConfig";

const DEMO_PERSONAS = [
  {
    role: "admin",
    title: "Institution Admin",
    subtitle: "Admissions, Waivers & Users",
    icon: Users,
  },
  {
    role: "teacher",
    title: "Faculty / Teacher",
    subtitle: "Attendance, Marks & Grading",
    icon: BookOpen,
  },
  {
    role: "student",
    title: "Student",
    subtitle: "Admit Card, GPA & bKash",
    icon: GraduationCap,
  },
  {
    role: "accounts",
    title: "Accounts Officer",
    subtitle: "Double-Entry Ledger & Challans",
    icon: Calculator,
  },
  {
    role: "iqac",
    title: "IQAC Coordinator",
    subtitle: "CO-PO Attainment & Audit",
    icon: Award,
    universityOnly: true,
  },
];

const TENANT_GRADIENTS = {
  dmu: "bg-gradient-to-br from-teal-950 via-emerald-900 to-teal-800",
  gmhs: "bg-gradient-to-br from-sky-950 via-sky-900 to-cyan-800",
  umsc: "bg-gradient-to-br from-indigo-950 via-indigo-900 to-blue-800",
};

const Login = ({ onSwitchToRegister }) => {
  const navigate = useNavigate();
  const {
    signInWithGoogle,
    loginWithEmail,
    authLoading,
    authError,
    setAuthError,
    toggleSandboxMode,
    isFirebaseEnvConfigured,
  } = useAuth();
  const { state, switchTenant, switchRole } = useERPStore();
  const { addToast } = useUI();

  const [selectedTenant, setSelectedTenant] = useState(
    state.activeTenantId || "dmu"
  );
  const [emailOrId, setEmailOrId] = useState("");
  const [password, setPassword] = useState("");
  const [rememberSession, setRememberSession] = useState(true);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (state.activeTenantId && state.activeTenantId !== selectedTenant) {
      setSelectedTenant(state.activeTenantId);
    }
  }, [state.activeTenantId, selectedTenant]);

  const activeTenantMeta = state.tenants?.[selectedTenant] || state.tenants?.dmu;
  const displayError = localError || authError;

  const visiblePersonas = DEMO_PERSONAS.filter(
    (p) => !p.universityOnly || selectedTenant === "dmu"
  );

  const handleTenantChange = (tenantId) => {
    setSelectedTenant(tenantId);
    switchTenant(tenantId);
    navigate(getPortalByTenantId(tenantId).route);
    setLocalError("");
    setAuthError("");
  };

  const handleGoogleSignIn = async () => {
    setLocalError("");
    try {
      switchTenant(selectedTenant);
      await signInWithGoogle(selectedTenant);
    } catch {
      // authError handled in AuthContext
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLocalError("");
    if (!emailOrId.trim() || !password) {
      setLocalError("Please enter your email or institutional ID and password.");
      return;
    }
    try {
      switchTenant(selectedTenant);
      await loginWithEmail({
        emailOrId,
        password,
        tenantId: selectedTenant,
        rememberSession,
      });
    } catch {
      // authError handled in AuthContext
    }
  };

  const handleQuickPersona = (persona) => {
    switchTenant(selectedTenant);
    switchRole(persona.role);
    toggleSandboxMode(true);
    addToast({
      title: `Signed in as ${persona.title}`,
      description: `${activeTenantMeta?.name || "Portal"} · Demo Sandbox Mode`,
      variant: "success",
    });
  };

  return (
    <div
      className="min-h-screen flex flex-col lg:flex-row bg-slate-50"
      data-testid="auth-gateway-login"
    >
      {/* Left 55% Architectural Campus & Accreditation Panel */}
      <div
        className={`relative lg:w-[55%] flex flex-col justify-between p-8 sm:p-12 text-white overflow-hidden transition-colors duration-300 ${
          TENANT_GRADIENTS[selectedTenant] || TENANT_GRADIENTS.dmu
        }`}
      >
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.09] pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <pattern
              id="campus-grid"
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 48 0 L 0 0 0 48"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#campus-grid)" />
        </svg>

        {/* Top Institution Switcher & Home Backlink */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/25 backdrop-blur-xs flex items-center justify-center font-extrabold text-sm tracking-tight">
              {activeTenantMeta?.shortCode || "DMU"}
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight">
                {activeTenantMeta?.name}
              </p>
              <p className="text-xs text-white/75 font-bn">
                {activeTenantMeta?.bengaliName} · {activeTenantMeta?.regulatoryBody}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/15 border border-white/25 hover:bg-white/25 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Portals (Home)
          </button>
        </div>

        {/* Center Hero Value Story */}
        <div className="relative z-10 my-10 lg:my-0 space-y-6 max-w-xl">
          <div
            className="inline-flex flex-wrap p-1 rounded-xl bg-black/20 border border-white/15 backdrop-blur-xs gap-1"
            role="group"
            aria-label="Preview Institution Tenant"
          >
            {[
              { id: "dmu", label: "University (DMU)" },
              { id: "gmhs", label: "School (GMHS)" },
              { id: "umsc", label: "College (UMSC)" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTenantChange(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  selectedTenant === item.id
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-white/80 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Bangladesh Academic Operating System
            </h1>
            <p className="text-sm sm:text-base text-white/80 leading-relaxed">
              Unified campus ERP engineered for UGC 4.00 &amp; NCTB 5.00 grading,
              double-entry student ledgers with bKash/Nagad settlement, and
              automated 75% exam gatekeeping.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-white/10 border border-white/15 backdrop-blur-xs space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                Grading Compliance
              </p>
              <p className="text-sm font-bold font-mono tabular-nums">
                {selectedTenant === "dmu" ? "UGC 4.00 CGPA" : "NCTB 5.00 GPA"}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/10 border border-white/15 backdrop-blur-xs space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                Exam Gatekeeper
              </p>
              <p className="text-sm font-bold font-mono tabular-nums">
                &ge;75% + ৳0 Dues
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/10 border border-white/15 backdrop-blur-xs space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                Tenant Scope
              </p>
              <p className="text-sm font-bold font-mono">
                /tenants/{selectedTenant}
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/75 pt-4 border-t border-white/15">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
            University, School &amp; College Modes
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
            bKash · Nagad · Rocket · SSLCommerz
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
            Bilingual EN / বাংলা Official A4 Prints
          </span>
        </div>
      </div>

      {/* Right 45% Login & Quick Demo Persona Panel */}
      <div className="lg:w-[45%] flex items-center justify-center p-6 sm:p-10 lg:p-12 overflow-y-auto">
        <div className="w-full max-w-md space-y-5">
          <div className="erp-card p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                  Sign in to Portal
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tenant-isolated Firebase Auth &amp; Institutional Access
                </p>
              </div>
              <span className="font-mono text-[11px] px-2 py-1 rounded bg-tenant-tint text-tenant-strong border border-tenant-soft font-semibold">
                {selectedTenant.toUpperCase()}
              </span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-tenant-select"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
              >
                <Building2 className="w-3.5 h-3.5 text-tenant" />
                Institution Tenant Scope
              </label>
              <select
                id="login-tenant-select"
                value={selectedTenant}
                onChange={(e) => handleTenantChange(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 ring-tenant"
              >
                <option value="dmu">
                  Dhaka Metropolitan University (UGC 4.00)
                </option>
                <option value="gmhs">
                  Greenfield Model High School (NCTB 5.00)
                </option>
                <option value="umsc">
                  Uttara Model Science &amp; Commerce College (NCTB 5.00)
                </option>
              </select>
            </div>

            {displayError && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{displayError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={authLoading}
              onClick={handleGoogleSignIn}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-tenant bg-tenant-hover rounded-lg disabled:opacity-60 transition-colors cursor-pointer shadow-xs"
            >
              <ShieldCheck className="w-4 h-4" />
              {authLoading ? "Signing in..." : "Continue with Google"}
            </button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-2.5 bg-white text-slate-500">
                  Or institutional email / ID
                </span>
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-3.5">
              <div className="space-y-1">
                <label
                  htmlFor="emailOrId"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Email or Student / Staff ID
                </label>
                <input
                  type="text"
                  id="emailOrId"
                  value={emailOrId}
                  onChange={(e) => setEmailOrId(e.target.value)}
                  placeholder="e.g. name@edu.bd or Institutional ID"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                  required
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <input
                  type="password"
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                  required
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberSession}
                    onChange={(e) => setRememberSession(e.target.checked)}
                    className="rounded border-slate-300 accent-tenant"
                  />
                  <span>Remember Session</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setAuthError("");
                    setLocalError("");
                    onSwitchToRegister?.();
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-tenant hover:underline cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Create Student Account
                </button>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Sign In to {selectedTenant.toUpperCase()} Portal
              </button>
            </form>
          </div>

          <div className="erp-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-amber-600 shrink-0" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Quick Demo Persona Login
                </h3>
              </div>
              <button
                type="button"
                onClick={() => toggleSandboxMode(true)}
                data-testid="enter-sandbox-mode-btn"
                className="text-xs font-semibold text-tenant hover:underline cursor-pointer"
              >
                Open Sandbox
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              {isFirebaseEnvConfigured
                ? "Jump directly into any role in Demo Sandbox Mode with pre-seeded Bangladesh academic data."
                : "Firebase keys are optional in preview — click any persona card to explore live workflows immediately."}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {visiblePersonas.map((persona) => {
                const Icon = persona.icon;
                return (
                  <button
                    key={persona.role}
                    type="button"
                    onClick={() => handleQuickPersona(persona)}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-tenant-tint hover:border-tenant-soft text-left transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-md bg-white border border-slate-200 text-tenant flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {persona.title}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate">
                          {persona.subtitle}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-tenant shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
