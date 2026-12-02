# 05 — Functional Specifications

## Specification method

Each feature uses a stable ID and traceable workflow. Detailed acceptance criteria are maintained in the backlog and traceability matrix.

## P0 foundations

| ID | Feature | Main workflow |
|---|---|---|
| TENANT-001 | Institution onboarding | Create institution, verify identity, provision tenant, configure campus |
| TENANT-002 | Tenant data isolation | Enforce membership, RLS, audit and cross-tenant denial |
| AUTH-001 | Secure authentication | Authenticate identity; resolve active memberships and permissions |
| AUTH-002 | MFA/passkeys | Enroll and challenge approved authenticators |
| PERM-001 | Role and resource authorization | Apply permissions server-side and return no protected data |
| AUDIT-001 | Immutable audit trail | Record actor, action, tenant, before/after and correlation |

## P1 academic and operations

| ID | Feature |
|---|---|
| SIS-001 | Academic years and sessions |
| SIS-002 | Campuses, classes, sections and shifts |
| SIS-003 | Student profiles and enrollment |
| ADM-001 | Application, test and admission decision |
| ATT-001 | Period/daily attendance and corrections |
| EXAM-001 | Versioned exam setup and marks entry |
| EXAM-002 | Result moderation, approval and publication |
| FIN-001 | Fee structures, invoices and reversals |
| FIN-002 | Chart of accounts and double-entry posting |
| HRM-001 | Employee, leave and payroll |

## P2 enterprise modules

| ID | Feature |
|---|---|
| UNI-001 | Faculty, department and degree programs |
| UNI-002 | Credit registration and prerequisites |
| OBE-001 | CLO/PLO mapping and attainment |
| CMS-001 | Institution website and public result/certificate verification |
| LMS-001 | Assignments, quizzes and course materials |
| LIB-001 | Catalog, circulation and fines |
| HOSTEL-001 | Rooms, beds and meal allocation |
| TRANSPORT-001 | Routes, vehicles and student allocation |
| COMM-001 | SMS, email, push and notices |

## Cross-feature rules

- Every protected API action declares permission and tenant scope.
- Every bulk operation uses preview, validation, confirmation and partial-failure reporting.
- Every consequential workflow records approver and effective period.
- Every draft has autosave or explicit save behavior.
- Every screen provides loading, empty, error and permission-denied states.
- Every exported file is logged and field-filtered.
