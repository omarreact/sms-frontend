import React, { useState, useMemo } from "react";
import { Search, Plus, Edit2, RefreshCw, X, Users, Download, CheckCircle2 } from "lucide-react";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";
import { getInitials } from "../../utils/i18n";
import StatusBadge from "../Common/StatusBadge";
import { getPortalDomainVocabulary } from "../../utils/portalConfig";
import { exportRowsToCsv } from "../../utils/institutionOperations";
import { validateBangladeshiMobile } from "../../utils/accountingEngine";

const UserList = () => {
  const {
    activeTenant,
    tenantUsers,
    createUser,
    updateUser,
    toggleUserStatus,
    approvePendingMember,
  } = useERPStore();
  const { addToast } = useUI();
  const vocab = getPortalDomainVocabulary(activeTenant);

  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    idNumber: "",
    phone: "",
    role: "student",
    department: activeTenant.departments[0] || "CSE",
    semesterLevel: activeTenant.mode === "University" ? "1st Semester" : "Class XI",
    designation: "",
    status: "Active",
    scholarshipPercent: 0,
  });

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tenantUsers.filter((u) => {
      const matchesQuery =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.idNumber.toLowerCase().includes(q) ||
        (u.department || "").toLowerCase().includes(q);
      const matchesRole = roleFilter === "all" || u.role === roleFilter;
      const matchesStatus = statusFilter === "all" || u.status === statusFilter;
      return matchesQuery && matchesRole && matchesStatus;
    });
  }, [tenantUsers, searchTerm, roleFilter, statusFilter]);

  const openCreateModal = () => {
    setEditingUser(null);
    setFormData({
      name: "",
      email: "",
      idNumber: `${activeTenant.shortCode}-261-${String(Math.floor(100 + Math.random() * 899))}`,
      phone: "",
      role: "student",
      department: activeTenant.departments[0] || "CSE",
      semesterLevel: activeTenant.mode === "University" ? "1st Semester" : "Class XI",
      designation: "Lecturer",
      status: "Active",
      scholarshipPercent: 0,
    });
    setModalOpen(true);
  };

  const openEditModal = (user) => {
    setEditingUser(user);
    setFormData({
      name: user.name || "",
      email: user.email || "",
      idNumber: user.idNumber || "",
      phone: user.phone || "",
      role: user.role || "student",
      department: user.department || activeTenant.departments[0],
      semesterLevel: user.semesterLevel || "",
      designation: user.designation || "",
      status: user.status || "Active",
      scholarshipPercent: user.scholarshipPercent || 0,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (formData.phone && !validateBangladeshiMobile(formData.phone)) {
      addToast({
        title: "Invalid Phone Format",
        description: "Enter an 11-digit Bangladeshi mobile number (01XXXXXXXXX).",
        variant: "warning",
      });
      return;
    }
    if (editingUser) {
      updateUser(editingUser.id, formData);
      addToast({
        title: "Account Updated",
        description: `${formData.name} (${formData.idNumber}) saved.`,
        variant: "success",
      });
    } else {
      createUser(formData);
      addToast({
        title: "Account Provisioned",
        description: `${formData.name} added to ${activeTenant.shortCode}.`,
        variant: "success",
      });
    }
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    const csv = exportRowsToCsv(
      ["idNumber", "name", "email", "phone", "role", "department", "status"],
      filteredUsers
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeTenant.shortCode.toLowerCase()}-directory.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addToast({
      title: "Roster Exported",
      description: `Exported ${filteredUsers.length} account(s) to CSV.`,
      variant: "success",
    });
  };

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            {vocab.peopleNavLabel} Directory
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {tenantUsers.length} total accounts in {activeTenant.name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add User Account
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="erp-card p-3.5 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, ID number, email, or department..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
          />
        </div>
        <select
          aria-label="Filter users by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
        >
          <option value="all">All Roles</option>
          <option value="student">Students</option>
          <option value="teacher">Teachers / Faculty</option>
          <option value="accounts">Accounts &amp; Finance</option>
          <option value="iqac">IQAC / OBE Coordinator</option>
          <option value="admin">Institution Admin</option>
        </select>
        <select
          aria-label="Filter users by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
        >
          <option value="all">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Pending">Pending Approval</option>
          <option value="Probation">Probation</option>
          <option value="Suspended">Suspended</option>
        </select>
      </div>

      {/* Table */}
      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">ID Number</th>
                <th className="px-4 py-3">Full Name &amp; Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">{vocab.unitLabel} / Level</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-4 py-10 text-center text-slate-500">
                    <Users className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                    No matching accounts found. Adjust filters or add a new user.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-tenant tabular-nums whitespace-nowrap">
                      {user.idNumber}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-tenant-tint text-tenant border border-tenant-soft flex items-center justify-center text-[11px] font-bold shrink-0">
                          {getInitials(user.name)}
                        </div>
                        <div>
                          <div className="font-medium text-slate-900">
                            {user.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {user.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-700 whitespace-nowrap">
                      {user.role}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {user.department} ·{" "}
                      {user.designation || user.semesterLevel || "Staff"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={user.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      {user.status === "Pending" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await approvePendingMember(user.id);
                            addToast({
                              title: "Member Approved",
                              description: `${user.name} activated.`,
                              variant: "success",
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 rounded-md hover:bg-emerald-700 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(user)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          toggleUserStatus(user.id);
                          addToast({
                            title: "Account Status Updated",
                            description: `Cycled status for ${user.name}.`,
                            variant: "info",
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-tenant bg-tenant-tint border border-tenant-soft rounded-md hover:opacity-90 cursor-pointer"
                        title="Cycle Active / Probation / Suspended"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Toggle Status
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-fade-up">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingUser ? "Edit User & Role" : "Create New User Account"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close user modal"
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    ID Number
                  </label>
                  <input
                    type="text"
                    value={formData.idNumber}
                    onChange={(e) =>
                      setFormData({ ...formData, idNumber: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Institutional Email
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg ring-tenant"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Phone (01XXXXXXXXX)
                  </label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    placeholder="017XXXXXXXX"
                    maxLength={11}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg ring-tenant"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Role
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) =>
                      setFormData({ ...formData, role: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
                  >
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                    <option value="accounts">Accounts</option>
                    <option value="iqac">IQAC</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department / Group
                  </label>
                  <select
                    value={formData.department}
                    onChange={(e) =>
                      setFormData({ ...formData, department: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
                  >
                    {activeTenant.departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                    <option value="Administration">Administration</option>
                    <option value="Finance & Accounts">Finance &amp; Accounts</option>
                    <option value="IQAC Cell">IQAC Cell</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white ring-tenant"
                  >
                    <option value="Active">Active</option>
                    <option value="Probation">Probation</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
                >
                  {editingUser ? "Save Changes" : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserList;
