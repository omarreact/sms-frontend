# 04 — Product Requirements

## Purpose

Build PINCODE Education ERP as a unified, tenant-safe, bilingual education operating system.

## Target users

- Super administrators
- Institution owners and principals
- Registrars and academic staff
- Exam controllers and teachers
- Accountants and auditors
- HR and payroll staff
- Librarians
- Students and guardians
- Public website visitors

## Business outcomes

1. Institution onboarding and operations can begin in a controlled, auditable process.
2. Students have one authoritative academic and guardian profile.
3. Teachers can mark attendance and submit academic work only for assigned periods.
4. Official results are versioned and published by approval.
5. Fee and accounting postings are immutable and reconciled.
6. Institutions can export authorized Bangladesh reports.
7. Public pages and certificates operate without exposing private records.

## Release principles

- Modular monolith before independent services.
- PostgreSQL as the operational source of truth.
- School workflows first, with shared contracts for college and university editions.
- Configuration rather than hardcoded laws or formulas.
- Server authorization for every mutation.
- Accessibility and mobile use are release requirements.

## Priority levels

- P0: security, tenant isolation, identity, core administration and data integrity.
- P1: admissions, attendance, grades, finance, HR and school operations.
- P2: university, OBE/IQAC, CMS, library and ancillary modules.
- P3: advanced analytics and AI.

## Non-functional requirements

- Tenant context is required in every application transaction.
- RTO and RPO follow the production readiness profile.
- WCAG 2.2 AA is the interface target.
- Official records preserve versions and actor/time provenance.
- Bangladesh time zone and currency are explicit.
- Bilingual data fields are preserved separately where required.
- Slow networks receive progress and retry behavior.
- Synthetic data is required in testing and demonstrations.
