# 12 — Database ERD

See `docs/diagrams/database-erd.mmd` for the conceptual model.

## Core entities

- `tenants`
- `campuses`
- `identities`
- `personal_profiles`
- `memberships`
- `roles`
- `permissions`
- `role_permissions`
- `students`
- `guardians`
- `guardian_relationships`
- `employees`
- `academic_sessions`
- `classes`
- `sections`
- `subjects`
- `courses`
- `enrollments`
- `attendance_sessions`
- `attendance_records`
- `examinations`
- `exam_components`
- `marks_submissions`
- `official_results`
- `result_revisions`
- `fee_structures`
- `invoices`
- `receipts`
- `accounts`
- `journal_entries`
- `ledger_postings`
- `payroll_runs`
- `audit_events`

## Constraints

- Tenant-primary and tenant-foreign composite keys prevent cross-tenant relationships.
- Unique natural codes include tenant scope.
- Check constraints validate enums, positive quantities and debit/credit totals.
- Immutable records use append-only tables or database permissions.
- Academic and finance effective dates are required.
- External-provider IDs require unique provider-plus-key constraints.
