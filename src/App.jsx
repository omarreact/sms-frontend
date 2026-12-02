import React, { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import ErrorBoundary from "./components/Common/ErrorBoundary";
import ToastContainer from "./components/Common/ToastContainer";
import ConfirmModal from "./components/Common/ConfirmModal";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { ERPStoreProvider, useERPStore } from "./contexts/ERPStoreContext";
import { UIProvider } from "./contexts/UIContext";
import GatewayHome from "./components/Home/GatewayHome";
import Login from "./components/Login";
import Register from "./components/Register";
import AdminDashboard from "./dashboard/Admin/AdminDashboard";
import TeacherDashboard from "./dashboard/Teacher/TeacherDashboard";
import StudentDashboard from "./dashboard/Student/StudentDashboard";
import AccountsDashboard from "./dashboard/Accounts/AccountsDashboard";
import IQACDashboard from "./dashboard/IQAC/IQACDashboard";
import { getPortalBySlug } from "./utils/portalConfig";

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

  switch (resolvedRole) {
    case "admin":
      return <AdminDashboard />;
    case "teacher":
      return <TeacherDashboard />;
    case "accounts":
      return <AccountsDashboard />;
    case "iqac":
      return <IQACDashboard />;
    case "student":
    default:
      return <StudentDashboard />;
  }
};

const PortalWorkspaceRoute = ({ portalSlug }) => {
  const portal = getPortalBySlug(portalSlug);
  const { sandboxMode, currentUser } = useAuth();
  const { state, switchTenant } = useERPStore();
  const [authView, setAuthView] = useState("login");

  useEffect(() => {
    if (portal && state.activeTenantId !== portal.tenantId) {
      switchTenant(portal.tenantId);
    }
  }, [portal, state.activeTenantId, switchTenant]);

  const activeTenantId = portal?.tenantId || state.activeTenantId || "dmu";

  return (
    <div data-tenant={activeTenantId} className="min-h-screen">
      {!sandboxMode && !currentUser ? (
        authView === "register" ? (
          <Register
            onSwitchToRegister={() => setAuthView("register")}
            onSwitchToLogin={() => setAuthView("login")}
          />
        ) : (
          <Login onSwitchToRegister={() => setAuthView("register")} />
        )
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
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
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
