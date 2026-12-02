import React, { useState } from "react";
import {
  Building2,
  GraduationCap,
  Users,
  BookOpen,
  Calculator,
  Award,
  RotateCcw,
  Menu,
  X,
} from "lucide-react";
import { useERPStore } from "../../contexts/ERPStoreContext";

const ROLE_OPTIONS = [
  { id: "admin", label: "Institution Admin", icon: Users },
  { id: "teacher", label: "Teacher / Faculty", icon: BookOpen },
  { id: "student", label: "Student", icon: GraduationCap },
  { id: "accounts", label: "Accounts & Finance", icon: Calculator },
  { id: "iqac", label: "IQAC / OBE Coordinator", icon: Award },
];

const ERPShell = ({ navItems = [], activeTab, onTabChange, children }) => {
  const {
    state,
    activeTenant,
    activeRole,
    activeUser,
    tenantUsers,
    switchTenant,
    switchRole,
    switchActiveUser,
    resetDemoData,
  } = useERPStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const usersForRole = tenantUsers.filter((u) => u.role === activeRole);

  const handleReset = () => {
    resetDemoData();
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Persistent Top Context Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 no-print">
        <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-3 px-4 lg:px-6 py-2.5">
          {/* Brand & Mobile Menu Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-100"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>
            <div className="flex items-center gap-2.5 whitespace-nowrap">
              <div className="w-8 h-8 rounded-md bg-emerald-700 text-white flex items-center justify-center font-bold text-sm">
                {activeTenant.shortCode}
              </div>
              <span className="text-sm font-bold tracking-tight text-slate-900">
                Bangladesh Academic ERP
              </span>
            </div>
          </div>

          {/* Tenant, Role, and Acting User Switchers */}
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto lg:justify-end">
            {/* Tenant Switcher */}
            <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-md px-2.5 py-1">
              <Building2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <select
                aria-label="Select Institution Tenant"
                value={state.activeTenantId}
                onChange={(e) => switchTenant(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer pr-1"
              >
                <option value="dmu">Dhaka Metropolitan University (UGC 4.00)</option>
                <option value="umsc">Uttara Model Science College (NCTB 5.00)</option>
              </select>
            </div>

            {/* Role Switcher */}
            <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-md px-2.5 py-1">
              <Users className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <select
                aria-label="Select Active Portal Role"
                value={activeRole}
                onChange={(e) => switchRole(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer pr-1"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    Portal: {r.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Acting User Switcher (especially useful for testing different students/faculty) */}
            {usersForRole.length > 0 && (
              <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-md px-2.5 py-1">
                <select
                  aria-label="Select Acting User"
                  value={activeUser?.id || ""}
                  onChange={(e) => switchActiveUser(e.target.value)}
                  className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none cursor-pointer max-w-[200px] truncate"
                >
                  {usersForRole.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.idNumber})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Reset Demo Data */}
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo Data
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Sidebar Navigation */}
        <aside
          className={`${
            mobileMenuOpen ? "fixed inset-y-0 left-0 z-40 block w-64 pt-16" : "hidden"
          } lg:static lg:block lg:w-64 shrink-0 bg-white border-r border-slate-200 no-print`}
        >
          <div className="p-4 space-y-5 h-full flex flex-col justify-between">
            <div className="space-y-5">
              {/* Active Institution Summary */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-1">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {activeTenant.name}
                </p>
                <p className="text-xs text-slate-500">
                  {activeTenant.regulatoryBody}
                </p>
                <div className="flex items-center gap-1.5 text-xs text-emerald-800 font-medium pt-1">
                  <span>{activeTenant.activeTerm}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {activeTenant.maxGpa.toFixed(2)} Scale
                  </span>
                </div>
              </div>

              {/* Portal Navigation */}
              <nav className="space-y-1" aria-label="Portal sections">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onTabChange(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors text-left whitespace-nowrap ${
                        isActive
                          ? "bg-emerald-700 text-white"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Active User Context Footer */}
            {activeUser && (
              <div className="pt-4 border-t border-slate-200 text-xs space-y-1">
                <p className="font-semibold text-slate-900 truncate">
                  {activeUser.name}
                </p>
                <p className="text-slate-500 font-mono tabular-nums">
                  {activeUser.idNumber}
                </p>
                <p className="text-slate-500 truncate">
                  {activeUser.designation || activeUser.semesterLevel} ·{" "}
                  {activeUser.department}
                </p>
              </div>
            )}
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1440px]">
          {children}
        </main>
      </div>
    </div>
  );
};

export default ERPShell;
