# 08 — User Roles and Permissions

## Role model

Permissions are not stored only as role names. API authorization combines:

- Institution membership
- Role grant
- Permission action
- Resource scope
- Campus
- Academic period
- Approval state

## Baseline roles

| Role | Scope |
|---|---|
| Super administrator | Cross-tenant operations, subject to separate elevated control |
| Institution administrator | Institution configuration and tenant administration |
| Principal/head | Strategic and approval oversight |
| Registrar | Student, enrollment and academic records |
| Exam controller | Exam, moderation and publication workflows |
| Teacher | Assigned courses and students |
| Accountant | Fees and finance |
| HR manager | Employee and payroll |
| Librarian | Library operations |
| Student | Own profile and authorized academic records |
| Guardian | Verified relationship and authorized student data |
| Auditor | Read-only approved scope |

## Permission conventions

Examples:

- `users.read`, `users.manage`
- `students.read`, `students.profile.update`, `students.transfer.approve`
- `attendance.enter`, `attendance.correct`, `attendance.approve`
- `marks.enter`, `marks.moderate`, `results.publish`
- `fees.invoice.create`, `fees.receipt.post`, `fees.reverse`
- `ledger.post`, `journal.approve`, `reports.finance.export`
- `cms.page.publish`
- `documents.issue`, `documents.revoke`

## Enforcement

The API must deny a request when:

- No authenticated identity exists.
- No active tenant membership exists.
- The tenant ID conflicts with the route or resource.
- The permission is missing.
- Campus or academic-period scope is excluded.
- Approval status is insufficient.

Frontend route hiding is only usability behavior.
