import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Search,
  X,
  GraduationCap,
  BookOpen,
  FileText,
  UserPlus,
  ArrowRight,
} from "lucide-react";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";
import { formatBDT } from "../../utils/accountingEngine";

const CommandPaletteModal = ({ onNavigateTab }) => {
  const {
    activeTenant,
    tenantUsers,
    tenantCourses,
    tenantAdmissions,
    tenantLedger,
    switchRole,
    switchActiveUser,
  } = useERPStore();
  const { commandPaletteOpen, setCommandPaletteOpen, addToast } = useUI();

  const [query, setQuery] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    const matchedUsers = tenantUsers
      .filter(
        (u) =>
          !q ||
          u.name.toLowerCase().includes(q) ||
          u.idNumber.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.department || "").toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map((u) => ({
        id: `user-${u.id}`,
        group: "People",
        title: u.name,
        subtitle: `${u.idNumber} · ${u.role.toUpperCase()} · ${u.department}`,
        icon: GraduationCap,
        action: () => {
          switchRole(u.role);
          switchActiveUser(u.id);
          addToast({
            title: `Switched to ${u.name}`,
            description: `Opened ${u.role} portal (${u.idNumber})`,
            variant: "info",
          });
        },
      }));

    const matchedCourses = tenantCourses
      .filter(
        (c) =>
          !q ||
          c.courseCode.toLowerCase().includes(q) ||
          c.courseName.toLowerCase().includes(q) ||
          (c.department || "").toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map((c) => ({
        id: `course-${c.id}`,
        group: "Courses",
        title: `${c.courseCode} — ${c.courseName}`,
        subtitle: `${c.department} · Sec ${c.section} · ${c.schedule}`,
        icon: BookOpen,
        action: () => {
          if (onNavigateTab) {
            onNavigateTab("courses");
          } else {
            switchRole("admin");
          }
          addToast({
            title: `Selected ${c.courseCode}`,
            description: `${c.courseName} (${c.room})`,
            variant: "info",
          });
        },
      }));

    const matchedAdmissions = tenantAdmissions
      .filter(
        (a) =>
          !q ||
          a.applicantName.toLowerCase().includes(q) ||
          a.department.toLowerCase().includes(q) ||
          a.stage.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .map((a) => ({
        id: `adm-${a.id}`,
        group: "Admissions",
        title: a.applicantName,
        subtitle: `${a.department} · ${a.stage}`,
        icon: UserPlus,
        action: () => {
          switchRole("admin");
          onNavigateTab?.("admissions");
          addToast({
            title: `Opened Admission Pipeline`,
            description: `Reviewing ${a.applicantName} (${a.stage})`,
            variant: "info",
          });
        },
      }));

    const matchedLedger = tenantLedger
      .filter(
        (l) =>
          !q ||
          l.referenceId.toLowerCase().includes(q) ||
          l.description.toLowerCase().includes(q) ||
          (l.channel || "").toLowerCase().includes(q)
      )
      .slice(0, 3)
      .map((l) => ({
        id: `led-${l.id}`,
        group: "Invoices & Ledger",
        title: `${l.referenceId} · ${formatBDT(l.amount)}`,
        subtitle: `${l.type} · ${l.description}`,
        icon: FileText,
        action: () => {
          switchRole("accounts");
          addToast({
            title: `Opened Accounts Ledger`,
            description: `Reference ${l.referenceId} (${formatBDT(l.amount)})`,
            variant: "info",
          });
        },
      }));

    return [
      ...matchedUsers,
      ...matchedCourses,
      ...matchedAdmissions,
      ...matchedLedger,
    ];
  }, [
    query,
    tenantUsers,
    tenantCourses,
    tenantAdmissions,
    tenantLedger,
    switchRole,
    switchActiveUser,
    onNavigateTab,
    addToast,
  ]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-start justify-center pt-[12vh] bg-slate-900/50 backdrop-blur-[1px] p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Search"
      onClick={(e) => {
        if (e.target === e.currentTarget) setCommandPaletteOpen(false);
      }}
    >
      <div className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden animate-fade-up">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${activeTenant.shortCode} student ID, course code, applicant, or invoice...`}
            className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-slate-500 bg-slate-100 border border-slate-200 rounded">
            ESC
          </kbd>
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            aria-label="Close global search"
            className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
          {results.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-1">
              <p className="text-sm font-medium text-slate-700">
                No matching records in {activeTenant.name}
              </p>
              <p className="text-xs text-slate-500">
                Try searching by student ID (e.g. DMU-241), course code (CSE-3101), or TXN reference.
              </p>
            </div>
          ) : (
            results.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    item.action();
                    setCommandPaletteOpen(false);
                  }}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-tenant-tint text-tenant flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {item.group}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 truncate font-mono tabular-nums">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-tenant shrink-0 transition-colors" />
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>Tenant Scope: {activeTenant.name}</span>
          <span>Click any result to jump directly</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPaletteModal;
