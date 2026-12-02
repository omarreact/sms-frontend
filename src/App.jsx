import React from "react";
import { ERPStoreProvider, useERPStore } from "./contexts/ERPStoreContext";
import AdminDashboard from "./dashboard/Admin/AdminDashboard";
import TeacherDashboard from "./dashboard/Teacher/TeacherDashboard";
import StudentDashboard from "./dashboard/Student/StudentDashboard";
import AccountsDashboard from "./dashboard/Accounts/AccountsDashboard";
import IQACDashboard from "./dashboard/IQAC/IQACDashboard";

const ActivePortalRouter = () => {
  const { activeRole } = useERPStore();

  switch (activeRole) {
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

const App = () => {
  return (
    <ERPStoreProvider>
      <ActivePortalRouter />
    </ERPStoreProvider>
  );
};

export default App;
