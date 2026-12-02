import React, { useState, useMemo } from "react";
import {
  Megaphone,
  CalendarPlus,
  Trash2,
  CheckCircle2,
  XCircle,
  Pin,
} from "lucide-react";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";
import StatusBadge from "../Common/StatusBadge";

const NoticesAndLeaves = ({
  canPublishNotice = false,
  canReviewLeaves = false,
  allowSubmitLeave = true,
}) => {
  const {
    activeTenant,
    activeRole,
    activeUser,
    tenantCourses,
    tenantNotices = [],
    tenantLeaveRequests = [],
    publishNotice,
    deleteNotice,
    submitLeaveRequest,
    reviewLeaveRequest,
  } = useERPStore();
  const { addToast } = useUI();

  const [noticeForm, setNoticeForm] = useState({
    title: "",
    body: "",
    category: "Academic",
    targetRole: "all",
    urgent: false,
  });

  const [leaveForm, setLeaveForm] = useState({
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    courseId: "",
    reason: "",
  });

  const TARGET_ROLE_LABELS = {
    all: "All Members",
    student: "Students",
    teacher: "Faculty / Teachers",
    accounts: "Accounts & Staff",
  };

  const visibleNotices = useMemo(() => {
    const filtered = canPublishNotice
      ? tenantNotices
      : tenantNotices.filter((n) => {
          const roleTarget = n.targetRole || "all";
          return roleTarget === "all" || roleTarget === activeRole;
        });
    return [...filtered].sort((a, b) => {
      const aUrgent = Boolean(a.urgent || a.priority === "Urgent");
      const bUrgent = Boolean(b.urgent || b.priority === "Urgent");
      if (aUrgent && !bUrgent) return -1;
      if (bUrgent && !aUrgent) return 1;
      return String(b.publishedAt || "").localeCompare(String(a.publishedAt || ""));
    });
  }, [tenantNotices, canPublishNotice, activeRole]);

  const visibleLeaves = useMemo(() => {
    if (canReviewLeaves) return tenantLeaveRequests;
    return tenantLeaveRequests.filter(
      (l) => l.applicantId === activeUser?.id
    );
  }, [tenantLeaveRequests, canReviewLeaves, activeUser]);

  const handlePublishNotice = async (e) => {
    e.preventDefault();
    if (!noticeForm.title.trim() || !noticeForm.body.trim()) return;
    await publishNotice(noticeForm);
    addToast({
      title: "Notice Published",
      description: `${noticeForm.title} posted to ${TARGET_ROLE_LABELS[noticeForm.targetRole] || "All Members"}.`,
      variant: "success",
    });
    setNoticeForm({
      title: "",
      body: "",
      category: "Academic",
      targetRole: "all",
      urgent: false,
    });
  };

  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    if (!leaveForm.reason.trim()) return;
    await submitLeaveRequest(leaveForm);
    addToast({
      title: "Leave Application Submitted",
      description: "Your leave request has been queued for Admin review.",
      variant: "success",
    });
    setLeaveForm((prev) => ({ ...prev, reason: "" }));
  };

  const handleReviewLeave = async (leaveId, decision) => {
    await reviewLeaveRequest(leaveId, decision);
    addToast({
      title: `Leave Request ${decision}`,
      description:
        decision === "Approved"
          ? "Matching absent attendance dates will automatically count as excused."
          : "Applicant notified of rejection.",
      variant: decision === "Approved" ? "success" : "warning",
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-up">
      {/* Left 7 Cols: Official Notice Board */}
      <div className="lg:col-span-7 space-y-5">
        <div className="erp-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-tenant" />
                Official Institutional Notice Board
              </h2>
              <p className="text-xs text-slate-500">
                Announcements, exam schedules, and circulars for {activeTenant.name}
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500">
              {visibleNotices.length} circular(s)
            </span>
          </div>

          {canPublishNotice && (
            <form
              onSubmit={handlePublishNotice}
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <p className="text-xs font-bold text-slate-800">
                Publish New Circular / Notice
              </p>
              <input
                type="text"
                value={noticeForm.title}
                onChange={(e) =>
                  setNoticeForm({ ...noticeForm, title: e.target.value })
                }
                placeholder="Notice headline (e.g. Midterm Exam Routine & Admit Card Deadline)"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white ring-tenant"
                required
              />
              <textarea
                rows={2}
                value={noticeForm.body}
                onChange={(e) =>
                  setNoticeForm({ ...noticeForm, body: e.target.value })
                }
                placeholder="Write full circular details..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white ring-tenant"
                required
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Notice Category"
                    value={noticeForm.category}
                    onChange={(e) =>
                      setNoticeForm({ ...noticeForm, category: e.target.value })
                    }
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white ring-tenant"
                  >
                    <option value="Academic">Academic</option>
                    <option value="Exam">Exam</option>
                    <option value="Finance">Finance</option>
                    <option value="Holiday">Holiday</option>
                    <option value="General">General</option>
                  </select>
                  <select
                    aria-label="Notice Target Audience"
                    value={noticeForm.targetRole}
                    onChange={(e) =>
                      setNoticeForm({ ...noticeForm, targetRole: e.target.value })
                    }
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white ring-tenant"
                  >
                    <option value="all">All Members</option>
                    <option value="student">Students Only</option>
                    <option value="teacher">Teachers Only</option>
                    <option value="accounts">Accounts &amp; Staff</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={noticeForm.urgent}
                      onChange={(e) =>
                        setNoticeForm({ ...noticeForm, urgent: e.target.checked })
                      }
                      className="accent-tenant"
                    />
                    Pin Urgent
                  </label>
                </div>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
                >
                  Publish Notice
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {visibleNotices.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No notices published yet for your role.
              </p>
            ) : (
              visibleNotices.map((notice) => {
                const isUrgent = Boolean(notice.urgent || notice.priority === "Urgent");
                const targetLabel =
                  TARGET_ROLE_LABELS[notice.targetRole] ||
                  notice.audience ||
                  "All Members";
                return (
                  <div
                    key={notice.id}
                    className={`p-4 rounded-xl border space-y-2 ${
                      isUrgent
                        ? "bg-rose-50/40 border-rose-200"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {isUrgent && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase bg-rose-100 text-rose-800 border border-rose-200 rounded-full">
                              <Pin className="w-3 h-3" />
                              Urgent
                            </span>
                          )}
                          {notice.category && (
                            <span className="px-2 py-0.5 text-[10px] font-semibold bg-tenant-tint text-tenant-strong border border-tenant-soft rounded-full">
                              {notice.category}
                            </span>
                          )}
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 rounded-full">
                            {targetLabel}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {notice.publishedAt}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 pt-1">
                          {notice.title}
                        </h3>
                      </div>
                      {canPublishNotice && (
                        <button
                          type="button"
                          onClick={() => deleteNotice(notice.id)}
                          aria-label={`Delete notice ${notice.title}`}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {notice.body}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Issued by {notice.authorName || "Administration"}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right 5 Cols: Leave & Absence Requests */}
      <div className="lg:col-span-5 space-y-5">
        <div className="erp-card p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CalendarPlus className="w-4 h-4 text-tenant" />
              Leave &amp; Medical Absence Portal
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {canReviewLeaves
                ? "Approve student/faculty leaves. Approved student leave excuses absent attendance dates."
                : "Submit documented medical or official leave requests for Admin approval."}
            </p>
          </div>

          {allowSubmitLeave && (
            <form
              onSubmit={handleSubmitLeave}
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    From Date
                  </label>
                  <input
                    type="date"
                    value={leaveForm.startDate}
                    onChange={(e) =>
                      setLeaveForm({ ...leaveForm, startDate: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white ring-tenant"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    To Date
                  </label>
                  <input
                    type="date"
                    value={leaveForm.endDate}
                    onChange={(e) =>
                      setLeaveForm({ ...leaveForm, endDate: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white ring-tenant"
                    required
                  />
                </div>
              </div>

              {activeRole === "student" && tenantCourses.length > 0 && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Course / Subject Scope (Optional)
                  </label>
                  <select
                    value={leaveForm.courseId}
                    onChange={(e) =>
                      setLeaveForm({ ...leaveForm, courseId: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white ring-tenant"
                  >
                    <option value="">All Enrolled Courses</option>
                    {tenantCourses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.courseCode} — {c.courseName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Reason &amp; Supporting Reference
                </label>
                <textarea
                  rows={2}
                  value={leaveForm.reason}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, reason: e.target.value })
                  }
                  placeholder="e.g. Hospitalization / Medical Prescription Ref #402"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white ring-tenant"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full py-2 text-xs font-semibold text-white bg-tenant bg-tenant-hover rounded-lg cursor-pointer"
              >
                Submit Leave Application
              </button>
            </form>
          )}

          <div className="space-y-2.5">
            {visibleLeaves.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No leave requests found.
              </p>
            ) : (
              visibleLeaves.map((leave) => (
                <div
                  key={leave.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {leave.applicantName}{" "}
                        <span className="capitalize text-slate-500 font-normal">
                          ({leave.applicantRole})
                        </span>
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                        {leave.startDate} → {leave.endDate}
                      </p>
                    </div>
                    <StatusBadge status={leave.status} />
                  </div>
                  <p className="text-slate-700 leading-relaxed">{leave.reason}</p>
                  {canReviewLeaves && leave.status === "Pending" && (
                    <div className="flex items-center justify-end gap-2 pt-1.5 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleReviewLeave(leave.id, "Approved")}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewLeave(leave.id, "Rejected")}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-md cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default NoticesAndLeaves;
