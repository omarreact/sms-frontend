# 14 — API Specifications

The machine-readable contract is `docs/api/openapi.yaml`. This document defines the cross-cutting contract.

## Cross-cutting rules

- Every endpoint uses HTTPS.
- Authentication is an OIDC bearer token or equivalent server session.
- Tenant context is verified against membership and route scope.
- Request bodies use Zod-compatible schemas.
- List endpoints support cursor pagination, filtering and sorting.
- Mutations require permission and audited action type.
- Consequential writes require an idempotency key.
- Rate limits apply per identity, institution and IP.
- Private information is never included in URLs or logs.
- API errors use stable codes and no internal exception leakage.

## Initial endpoint families

| Family | Examples |
|---|---|
| Platform | `/institutions`, `/campuses`, `/subscriptions`, `/feature-grants` |
| Identity | `/memberships`, `/roles`, `/permissions`, `/sessions` |
| Students | `/students`, `/guardians`, `/enrollments` |
| Admissions | `/applications`, `/tests`, `/offers` |
| Attendance | `/attendance-sessions`, `/attendance-records` |
| Academics | `/academic-sessions`, `/classes`, `/courses`, `/sections` |
| Examinations | `/examinations`, `/mark-submissions`, `/results`, `/result-revisions` |
| Finance | `/fee-structures`, `/invoices`, `/receipts`, `/journals`, `/ledger` |
| HR | `/employees`, `/leave`, `/salary`, `/payroll-runs` |
| CMS | `/pages`, `/menus`, `/public-verifications` |

## Transactional requirements

- Admission decision and enrollment use a transaction.
- Course registration checks capacity and prerequisites in a transaction.
- Fee receipt and ledger posting use a transaction.
- Payroll posting uses a transaction.
- Result publication creates an immutable snapshot and revision.
- Bulk imports return row-level errors and do not partially publish silently.
