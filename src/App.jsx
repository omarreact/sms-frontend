import React, { useState, useEffect, Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import ErrorBoundary from "./components/Common/ErrorBoundary";
import ToastContainer from "./components/Common/ToastContainer";
import ConfirmModal from "./components/Common/ConfirmModal";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { ERPStoreProvider, useERPStore } from "./contexts/ERPStoreContext";
import { UIProvider } from "./contexts/UIContext";
import { getPortalBySlug, getPortalByTenantId } from "./utils/portalConfig";

const GatewayHome = lazy(() => import("./components/Home/GatewayHome"));
const Login = lazy(() => import("./components/Login"));
const Register = lazy(() => import("./components/Register"));
const AdminDashboard = lazy(() => import("./dashboard/Admin/AdminDashboard"));
const TeacherDashboard = lazy(() => import("./dashboard/Teacher/TeacherDashboard"));
const StudentDashboard = lazy(() => import("./dashboard/Student/StudentDashboard"));
const AccountsDashboard = lazy(() => import("./dashboard/Accounts/AccountsDashboard"));
const IQACDashboard = lazy(() => import("./dashboard/IQAC/IQACDashboard"));

const PortalSkeleton = () => (
  <div
    className="min-h-screen bg-slate-50 p-6 space-y-6 animate-pulse"
    aria-busy="true"
    aria-label="Loading workspace"
  >
    <div className="h-14 bg-white border border-slate-200 rounded-xl" />
    <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="hidden lg:block lg:col-span-3 h-[520px] bg-white border border-slate-200 rounded-xl" />
      <div className="lg:col-span-9 space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-24 bg-white border border-slate-200 rounded-xl" />
          ))}
        </div>
        <div className="h-80 bg-white border border-slate-200 rounded-xl" />
      </div>
    </div>
  </div>
);

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const ActivePortalRouter = () => {
  const { activeRole, activeTenant } = useERPStore();

  const resolvedRole =
    activeRole === "iqac" && activeTenant.mode !== "University"
      ? "admin"
      : activeRole;

  return (
    <Suspense fallback={<PortalSkeleton />}>
      {resolvedRole === "admin" ? (
        <AdminDashboard />
      ) : resolvedRole === "teacher" ? (
        <TeacherDashboard />
      ) : resolvedRole === "accounts" ? (
        <AccountsDashboard />
      ) : resolvedRole === "iqac" ? (
        <IQACDashboard />
      ) : (
        <StudentDashboard />
      )}
    </Suspense>
  );
};

const PortalWorkspaceRoute = ({ portalSlug = null }) => {
  const { tenantId: paramTenantId } = useParams();
  const { sandboxMode, currentUser } = useAuth();
  const { state, activeTenant, allTenants, switchTenant } = useERPStore();
  const [authView, setAuthView] = useState("login");

  const resolvedPortal = paramTenantId
    ? getPortalByTenantId(paramTenantId, allTenants)
    : getPortalBySlug(portalSlug);

  useEffect(() => {
    if (resolvedPortal && state.activeTenantId !== resolvedPortal.tenantId) {
      switchTenant(resolvedPortal.tenantId);
    }
  }, [resolvedPortal, state.activeTenantId, switchTenant]);

  const activeTenantId = resolvedPortal?.tenantId || state.activeTenantId || "dmu";
  const themeStyle = activeTenant?.accentHex
    ? {
        "--tenant-primary": activeTenant.accentHex,
        "--tenant-primary-hover": activeTenant.accentHoverHex || activeTenant.accentHex,
        "--tenant-tint": activeTenant.tintBg || "#f0fdfa",
        "--tenant-border": activeTenant.borderSoft || "#99f6e4",
        "--tenant-text": activeTenant.accentHex,
      }
    : undefined;

  return (
    <div data-tenant={activeTenantId} style={themeStyle} className="min-h-screen">
      {!sandboxMode && !currentUser ? (
        <Suspense fallback={<PortalSkeleton />}>
          {authView === "register" ? (
            <Register
              onSwitchToRegister={() => setAuthView("register")}
              onSwitchToLogin={() => setAuthView("login")}
            />
          ) : (
            <Login onSwitchToRegister={() => setAuthView("register")} />
          )}
        </Suspense>
      ) : (
        <ActivePortalRouter />
      )}
    </div>
  );
};

const App = () => {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ScrollToTop />
        <AuthProvider>
          <ERPStoreProvider>
            <UIProvider>
              <Suspense fallback={<PortalSkeleton />}>
                <Routes>
                  <Route path="/" element={<GatewayHome />} />
                  <Route
                    path="/university"
                    element={<PortalWorkspaceRoute portalSlug="university" />}
                  />
                  <Route
                    path="/school"
                    element={<PortalWorkspaceRoute portalSlug="school" />}
                  />
                  <Route
                    path="/college"
                    element={<PortalWorkspaceRoute portalSlug="college" />}
                  />
                  <Route
                    path="/portal/:tenantId"
                    element={<PortalWorkspaceRoute />}
                  />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
              <ToastContainer />
              <ConfirmModal />
            </UIProvider>
          </ERPStoreProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
};

export default App;
