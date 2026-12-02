import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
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
  FlaskConical,
  Database,
  LogOut,
  Loader2,
  Search,
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
  Calendar,
  ChevronRight,
  AlertTriangle,
  Landmark,
  UserPlus,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useAuth } from "../../contexts/AuthContext";
import { useUI, ACADEMIC_SESSIONS } from "../../contexts/UIContext";
import { t, getInitials } from "../../utils/i18n";
import {
  PORTAL_DEFINITIONS,
  getPortalByTenantId,
  getPortalDomainVocabulary,
} from "../../utils/portalConfig";
import {
  ATTENDANCE_THRESHOLD,
  computeCourseAttendancePercent,
} from "../../utils/examGatekeeper";
import { formatBDT } from "../../utils/accountingEngine";
import CommandPaletteModal from "../Common/CommandPaletteModal";

const ROLE_OPTIONS = [
  { id: "admin", label: "Institution Admin", short: "Admin", icon: Users },
  { id: "teacher", label: "Faculty / Teacher", short: "Faculty", icon: BookOpen },
  { id: "student", label: "Student", short: "Student", icon: GraduationCap },
  { id: "accounts", label: "Accounts Officer", short: "Accounts", icon: Calculator },
  {
    id: "iqac",
    label: "IQAC Coordinator",
    short: "IQAC",
    icon: Award,
    universityOnly: true,
  },
];

const GROUP_MAP = {
  overview: "overview",
  summary: "overview",
  po_summary: "overview",
  courses: "academics",
  assign: "academics",
  attendance: "academics",
  marks: "academics",
  tabulation: "academics",
  registration: "academics",
  routine: "academics",
  transcript: "academics",
  admit: "academics",
  obe: "quality",
  heatmap: "quality",
  compliance: "quality",
  admissions: "admissions",
  users: "admissions",
  fees: "finance",
  invoices: "finance",
  reconcile: "finance",
  reconciliation: "finance",
  cashbook: "finance",
  structures: "finance",
  notices: "admin",
  settings: "admin",
  audit: "admin",
};

const GROUP_ORDER = [
  "overview",
  "academics",
  "quality",
  "admissions",
  "finance",
  "admin",
];

const ERPShell = ({ navItems = [], activeTab, onTabChange, children }) => {
  const navigate = useNavigate();
  const {
    state,
    activeTenant,
    allTenants = [],
    activeRole,
    activeUser,
    tenantUsers,
    tenantCourses,
    tenantEnrollments,
    tenantAttendanceSessions,
    tenantWaivers,
    tenantLedger,
    tenantAdmissions,
    tenantLeaveRequests = [],
    sandboxMode,
    toggleSandboxMode,
    firestoreLoading,
    switchTenant,
    switchRole,
    switchActiveUser,
    resetDemoData,
  } = useERPStore();

  const { currentUser, logout, isFirebaseEnvConfigured } = useAuth();
  const {
    language,
    setLanguage,
    sidebarCollapsed,
    setSidebarCollapsed,
    academicSession,
    setAcademicSession,
    addToast,
    requestConfirm,
    setCommandPaletteOpen,
    notificationsOpen,
    setNotificationsOpen,
  } = useUI();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const vocab = useMemo(
    () => getPortalDomainVocabulary(activeTenant),
    [activeTenant]
  );

  const visibleRoleOptions = useMemo(
    () =>
      ROLE_OPTIONS.filter(
        (r) => !r.universityOnly || activeTenant.mode === "University"
      ).map((r) => {
        if (r.id === "teacher" && activeTenant.mode === "School") {
          return { ...r, label: "Class Teacher", short: "Teacher" };
        }
        if (r.id === "teacher" && activeTenant.mode === "College") {
          return { ...r, label: "College Lecturer", short: "Lecturer" };
        }
        return r;
      }),
    [activeTenant.mode]
  );

  const usersForRole = useMemo(
    () => tenantUsers.filter((u) => u.role === activeRole),
    [tenantUsers, activeRole]
  );

  const alerts = useMemo(() => {
    const items = [];
    const students = tenantUsers.filter((u) => u.role === "student");
    const threshold = activeTenant.attendanceThreshold || ATTENDANCE_THRESHOLD;

    const shortageStudents = new Set();
    tenantEnrollments.forEach((enr) => {
      const student = students.find((s) => s.id === enr.studentId);
      const course = tenantCourses.find((c) => c.id === enr.courseId);
      if (!student || !course) return;
      const sessions = tenantAttendanceSessions.filter(
        (s) => s.courseId === course.id
      );
      const stats = computeCourseAttendancePercent(
        sessions,
        student.id,
        tenantLeaveRequests,
        course.id
      );
      const waived = tenantWaivers.some(
        (w) => w.studentId === student.id && w.courseId === course.id
      );
      if (stats.percent < threshold && !waived) {
        shortageStudents.add(student.id);
      }
    });

    if (shortageStudents.size > 0) {
      items.push({
        id: "alert-attendance",
        severity: "warning",
        title: `${shortageStudents.size} student${
          shortageStudents.size > 1 ? "s" : ""
        } below ${threshold}% attendance`,
        detail: "Exam Admit Card clearance blocked unless waiver is approved.",
        icon: AlertTriangle,
        action: () => {
          switchRole("admin");
          onTabChange?.("assign");
          setNotificationsOpen(false);
        },
      });
    }

    const pendingChallans = tenantLedger.filter((l) => l.reconciled === false);
    if (pendingChallans.length > 0) {
      const total = pendingChallans.reduce((s, l) => s + Number(l.amount || 0), 0);
      items.push({
        id: "alert-challans",
        severity: "info",
        title: `${pendingChallans.length} payment${
          pendingChallans.length > 1 ? "s" : ""
        } pending verification`,
        detail: `Total awaiting reconciliation: ${formatBDT(total)}`,
        icon: Landmark,
        action: () => {
          switchRole("accounts");
          onTabChange?.("reconciliation");
          setNotificationsOpen(false);
        },
      });
    }

    const pendingApps = tenantAdmissions.filter(
      (a) => a.stage !== "Approved & Enrolled"
    );
    if (pendingApps.length > 0) {
      items.push({
        id: "alert-admissions",
        severity: "tenant",
        title: `${pendingApps.length} admission applicant${
          pendingApps.length > 1 ? "s" : ""
        } in review`,
        detail: "Verify documents, record test scores, or approve enrollment.",
        icon: UserPlus,
        action: () => {
          switchRole("admin");
          onTabChange?.("admissions");
          setNotificationsOpen(false);
        },
      });
    }

    const pendingMembers = tenantUsers.filter((u) => u.status === "Pending");
    if (pendingMembers.length > 0) {
      items.push({
        id: "alert-pending-members",
        severity: "warning",
        title: `${pendingMembers.length} member account${
          pendingMembers.length > 1 ? "s" : ""
        } awaiting approval`,
        detail: "Activate self-registered accounts in Institution Settings.",
        icon: Users,
        action: () => {
          switchRole("admin");
          onTabChange?.("settings");
          setNotificationsOpen(false);
        },
      });
    }

    return items;
  }, [
    activeTenant.attendanceThreshold,
    tenantUsers,
    tenantEnrollments,
    tenantCourses,
    tenantAttendanceSessions,
    tenantLeaveRequests,
    tenantWaivers,
    tenantLedger,
    tenantAdmissions,
    switchRole,
    onTabChange,
    setNotificationsOpen,
  ]);

  const groupedNav = useMemo(() => {
    const groups = new Map();
    GROUP_ORDER.forEach((g) => groups.set(g, []));
    navItems.forEach((item) => {
      const gKey = item.group || GROUP_MAP[item.id] || "overview";
      if (!groups.has(gKey)) groups.set(gKey, []);
      groups.get(gKey).push(item);
    });
    return Array.from(groups.entries()).filter(([, list]) => list.length > 0);
  }, [navItems]);

  const activeNavItem = navItems.find((item) => item.id === activeTab);
  const activeNavGroupKey =
    activeNavItem?.group || GROUP_MAP[activeTab] || "overview";
  const activeRoleObj =
    visibleRoleOptions.find((r) => r.id === activeRole) || visibleRoleOptions[0];

  const handleReset = () => {
    requestConfirm({
      title: "Reset Institutional Demo Data?",
      message: `This restores ${activeTenant.name} records (attendance, marks, ledger transactions, and admissions) back to the clean baseline.`,
      confirmLabel: "Reset Demo Data",
      variant: "danger",
      onConfirm: async () => {
        await resetDemoData();
        addToast({
          title: "Demo data restored",
          description: `${activeTenant.shortCode} workspace reset to baseline seed.`,
          variant: "success",
        });
      },
    });
  };

  const handleTenantSwitch = (nextTenantId) => {
    if (nextTenantId === state.activeTenantId) return;
    const portal = getPortalByTenantId(nextTenantId, allTenants);
    switchTenant(nextTenantId);
    navigate(portal.route);
    addToast({
      title: `Switched to ${portal.en.institutionName}`,
      description: `${portal.en.title} · ${portal.en.badge}`,
      variant: "info",
    });
  };

  const SidebarBody = ({ isMobile = false }) => {
    const collapsed = !isMobile && sidebarCollapsed;
    return (
      <div className="h-full flex flex-col justify-between bg-white border-r border-slate-200 select-none">
        {/* Top Brand + Regulation */}
        <div className="flex-1 min-h-0 flex flex-col">
          <div
            className={`h-16 px-3.5 border-b border-slate-200 flex items-center ${
              collapsed ? "justify-center" : "justify-between"
            } gap-2 shrink-0`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {activeTenant.logoDataUrl ? (
                <img
                  src={activeTenant.logoDataUrl}
                  alt={activeTenant.shortCode}
                  className="w-9 h-9 rounded-lg object-contain border border-slate-200 bg-white p-0.5 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-tenant text-white flex items-center justify-center font-bold text-xs tracking-tight shadow-xs shrink-0 transition-colors">
                  {activeTenant.shortCode}
                </div>
              )}
              {!collapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate leading-tight">
                    {activeTenant.name}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-semibold bg-tenant-tint text-tenant-strong border border-tenant-soft font-mono tabular-nums">
                      {activeTenant.mode === "University" ? "UGC" : "NCTB"}{" "}
                      {activeTenant.maxGpa.toFixed(2)} Scale
                    </span>
                  </div>
                </div>
              )}
            </div>
            {!isMobile && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              >
                {collapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            )}
          </div>

          {/* Grouped Navigation */}
          <nav
            className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5"
            aria-label="Portal sections"
          >
            {groupedNav.map(([groupKey, items]) => (
              <div key={groupKey} className="space-y-1">
                {!collapsed && (
                  <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t(language, `navGroups.${groupKey}`, groupKey)}
                  </p>
                )}
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const labelText =
                    language === "en"
                      ? item.label
                      : t(language, `navLabels.${item.id}`, item.label);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onTabChange(item.id);
                        setMobileMenuOpen(false);
                      }}
                      title={collapsed ? labelText : undefined}
                      className={`w-full flex items-center ${
                        collapsed ? "justify-center px-2" : "gap-2.5 px-2.5"
                      } py-2 text-[13px] font-medium rounded-lg transition-all text-left whitespace-nowrap cursor-pointer ${
                        isActive
                          ? "bg-tenant text-white shadow-xs"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {!collapsed && (
                        <span className="truncate">{labelText}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Role & Persona Switcher Card */}
        <div className="p-2.5 border-t border-slate-200 bg-slate-50/70 space-y-2 shrink-0">
          {collapsed ? (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title={`${activeUser?.name || activeRoleObj.label} — Expand to switch role`}
              className="w-full flex items-center justify-center p-2 rounded-lg bg-white border border-slate-200 text-tenant font-bold text-xs cursor-pointer hover:bg-tenant-tint transition-colors"
            >
              {getInitials(activeUser?.name || activeRoleObj.short)}
            </button>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg p-2.5 space-y-2 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-tenant-tint text-tenant border border-tenant-soft flex items-center justify-center text-xs font-bold shrink-0">
                  {getInitials(activeUser?.name || activeRoleObj.short)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {activeUser?.name || activeRoleObj.label}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
                    {activeUser?.idNumber || activeRoleObj.short}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 pt-1 border-t border-slate-100">
                <select
                  aria-label="Select Active Portal Role"
                  value={activeRole}
                  onChange={(e) => {
                    switchRole(e.target.value);
                    addToast({
                      title: `Switched to ${
                        visibleRoleOptions.find((r) => r.id === e.target.value)
                          ?.label || e.target.value
                      }`,
                      variant: "info",
                    });
                  }}
                  className="w-full px-2 py-1.5 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-md ring-tenant cursor-pointer"
                >
                  {visibleRoleOptions.map((r) => (
                    <option key={r.id} value={r.id}>
                      Role: {r.label}
                    </option>
                  ))}
                </select>

                {usersForRole.length > 0 && (
                  <select
                    aria-label="Select Acting User"
                    value={activeUser?.id || ""}
                    onChange={(e) => switchActiveUser(e.target.value)}
                    className="w-full px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md ring-tenant cursor-pointer truncate"
                  >
                    {usersForRole.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.idNumber})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{t(language, "resetDemo")}</span>
                </button>
                {!sandboxMode && currentUser && (
                  <button
                    type="button"
                    onClick={logout}
                    title={t(language, "signOut")}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 no-print ${
          sidebarCollapsed ? "w-[72px]" : "w-[260px]"
        }`}
      >
        <SidebarBody />
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-[268px] max-w-[85vw] h-full shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-3.5 right-3 z-20 p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
            <SidebarBody isMobile />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky 64px Top Utility Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-2 sm:gap-3 no-print">
          {/* Left: Mobile Trigger + All Portals (Home) + Dynamic Breadcrumb */}
          <div className="flex items-center gap-2 min-w-0 overflow-hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              aria-label="Toggle navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="all-portals-home-btn"
              onClick={() => navigate("/")}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={t(language, "allPortals")}
            >
              <ArrowLeft className="w-3.5 h-3.5 text-tenant" />
              <span className="hidden sm:inline">{t(language, "allPortals")}</span>
              <span className="sm:hidden">Home</span>
            </button>

            <span className="hidden md:inline-flex font-mono text-xs font-bold text-tenant px-1.5 py-0.5 rounded bg-tenant-tint border border-tenant-soft shrink-0">
              {activeTenant.shortCode}
            </span>

            <nav
              aria-label="Breadcrumb"
              className="hidden 2xl:flex items-center gap-1.5 text-xs min-w-0"
            >
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="text-slate-500 whitespace-nowrap">
                {t(language, `navGroups.${activeNavGroupKey}`, activeNavGroupKey)}
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-semibold text-slate-900 truncate">
                {language === "en"
                  ? activeNavItem?.label || activeRoleObj.label
                  : t(
                      language,
                      `navLabels.${activeTab}`,
                      activeNavItem?.label || activeRoleObj.label
                    )}
              </span>
            </nav>
          </div>

          {/* Center: Global Command Search (Cmd+K) */}
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="hidden xl:flex items-center justify-between gap-2 w-44 2xl:w-56 px-3 py-1.5 text-xs text-slate-500 bg-slate-100/80 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{t(language, "searchPlaceholder")}</span>
            </span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-500 bg-white border border-slate-200 rounded shrink-0">
              ⌘K
            </kbd>
          </button>

          {/* Right: 3-Portal Switcher, Session, EN|বাং, Mode Toggle, Bell */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open command search"
              className="xl:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* 3-Portal Quick Switch Dropdown */}
            <div className="hidden sm:flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg px-2 py-1">
              <Building2 className="w-3.5 h-3.5 text-tenant shrink-0" />
              <select
                aria-label="Switch Management Portal"
                data-testid="portal-switcher-select"
                value={state.activeTenantId}
                onChange={(e) => handleTenantSwitch(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer pr-1 max-w-[220px]"
              >
                {(allTenants.length > 0 ? allTenants : PORTAL_DEFINITIONS.map((p) => ({ id: p.tenantId, mode: p.mode, shortCode: p.tenantId.toUpperCase() }))).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.mode} · {item.shortCode || item.id.toUpperCase()} (
                    {item.mode === "University" ? "UGC 4.00" : "NCTB 5.00"})
                  </option>
                ))}
              </select>
            </div>

            {/* Academic Session Selector */}
            <div className="hidden lg:flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg px-2 py-1">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <select
                aria-label="Select Academic Session"
                value={academicSession}
                onChange={(e) => setAcademicSession(e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none cursor-pointer"
              >
                {ACADEMIC_SESSIONS.map((sess) => (
                  <option key={sess} value={sess}>
                    {sess}
                  </option>
                ))}
              </select>
            </div>

            {/* EN | বাং Bilingual Segmented Toggle */}
            <div
              className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5"
              role="group"
              aria-label="Language toggle"
            >
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                  language === "en"
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage("bn")}
                className={`px-2 py-1 text-[11px] font-semibold font-bn rounded-md transition-colors cursor-pointer ${
                  language === "bn"
                    ? "bg-white text-tenant shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                বাং
              </button>
            </div>

            {/* Demo Sandbox Mode / Firebase Live Mode Toggle */}
            <button
              type="button"
              onClick={() => toggleSandboxMode(!sandboxMode)}
              aria-pressed={sandboxMode}
              data-testid="sandbox-mode-toggle"
              title={
                sandboxMode
                  ? isFirebaseEnvConfigured
                    ? "Local Workspace active (persisted offline). Click to switch to Cloud Synced Firebase Mode."
                    : "VITE_FIREBASE_* env vars not set — running in Local Workspace mode. Click to open Cloud Auth gateway."
                  : "Cloud Synced with Firebase Auth & Firestore (/tenants/{tenantId}/...)."
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sandboxMode
                  ? "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"
                  : "bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100"
              }`}
            >
              {sandboxMode ? (
                <>
                  <FlaskConical className="w-3.5 h-3.5 text-amber-700" />
                  <span className="hidden md:inline">
                    {t(language, "sandboxMode")}
                  </span>
                </>
              ) : (
                <>
                  {firestoreLoading ? (
                    <Loader2 className="w-3.5 h-3.5 text-emerald-700 animate-spin" />
                  ) : (
                    <Database className="w-3.5 h-3.5 text-emerald-700" />
                  )}
                  <span className="hidden md:inline">
                    {t(language, "firebaseLive")}
                  </span>
                </>
              )}
            </button>

            {/* Notification Bell + Badge */}
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label={`Open alerts drawer (${alerts.length} notifications)`}
              className="relative p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <Bell className="w-4 h-4" />
              {alerts.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono tabular-nums flex items-center justify-center">
                  {alerts.length}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Mobile Compact Tenant Bar */}
        <div className="sm:hidden px-3 py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-2 no-print">
          <select
            aria-label="Switch Management Portal Mobile"
            value={state.activeTenantId}
            onChange={(e) => handleTenantSwitch(e.target.value)}
            className="flex-1 min-w-0 px-2 py-1.5 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-md truncate"
          >
            {(allTenants.length > 0 ? allTenants : PORTAL_DEFINITIONS.map((p) => ({ id: p.tenantId, mode: p.mode, shortCode: p.tenantId.toUpperCase() }))).map((item) => (
              <option key={item.id} value={item.id}>
                {item.mode} · {item.shortCode || item.id.toUpperCase()} (
                {item.mode === "University" ? "UGC 4.00" : "NCTB 5.00"})
              </option>
            ))}
          </select>
          <select
            aria-label="Select Academic Session Mobile"
            value={academicSession}
            onChange={(e) => setAcademicSession(e.target.value)}
            className="shrink-0 px-2 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md"
          >
            {ACADEMIC_SESSIONS.map((sess) => (
              <option key={sess} value={sess}>
                {sess}
              </option>
            ))}
          </select>
        </div>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-5">
          {/* Compact Interactive Role Quick-Switch Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] no-print">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1.5">
                {activeTenant.mode} Role:
              </span>
              {visibleRoleOptions.map((r) => {
                const Icon = r.icon;
                const active = activeRole === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    data-testid={`quick-role-${r.id}`}
                    onClick={() => switchRole(r.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                      active
                        ? "bg-tenant text-white border-tenant shadow-2xs"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{r.short}</span>
                  </button>
                );
              })}
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums truncate">
              {activeUser?.name} · {vocab.unitLabel}:{" "}
              <strong className="text-slate-700">
                {activeUser?.department || activeTenant.shortCode}
              </strong>
            </span>
          </div>

          {children}
        </main>
      </div>

      {/* Global Command Search Modal */}
      <CommandPaletteModal onNavigateTab={onTabChange} />

      {/* Slide-Over Alerts & Notifications Drawer */}
      {notificationsOpen && (
        <div
          className="fixed inset-0 z-[60] flex justify-end bg-slate-900/40 backdrop-blur-[1px] no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Notifications Drawer"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNotificationsOpen(false);
          }}
        >
          <div className="w-full max-w-sm bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col animate-slide-in-right">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {t(language, "notifications")}
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {activeTenant.name} · {academicSession}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNotificationsOpen(false)}
                aria-label="Close alerts drawer"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-200/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {alerts.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <p className="text-xs font-medium text-slate-700">
                    {t(language, "noAlerts")}
                  </p>
                </div>
              ) : (
                alerts.map((alert) => {
                  const Icon = alert.icon;
                  const iconStyle =
                    alert.severity === "warning"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : alert.severity === "info"
                      ? "bg-sky-50 text-sky-700 border-sky-200"
                      : "bg-tenant-tint text-tenant border-tenant-soft";

                  return (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={alert.action}
                      className="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-all space-y-1.5 cursor-pointer"
                    >
                      <div className="flex items-start gap-2.5">
                        <div
                          className={`p-1.5 rounded-lg border shrink-0 ${iconStyle}`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-900">
                            {alert.title}
                          </p>
                          <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                            {alert.detail}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ERPShell;
