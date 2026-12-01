# 30 — Testing and QA Strategy

## Test layers

- Unit: domain rules and grading/accounting engines.
- Integration: API, database, RLS and provider callbacks.
- Contract: OpenAPI and event schemas.
- Cross-tenant: 2+ tenants and enumerated objects.
- Security: OWASP, auth and upload suites.
- Accessibility: automated WCAG checks plus keyboard/manual review.
- End-to-end: Playwright role journeys.
- Migration: fixtures, rollback and data reconciliation.
- Performance: normal and examination spikes.

## Critical scenarios

- Cross-tenant data denial.
- Duplicate and replayed payment callbacks.
- Result publication and revision.
- Ledger balanced transaction and reversal.
- Marks moderation and approval.
- Bulk upload partial failure.
- Offline attendance reconciliation.
