# 00 — PINCODE Education ERP Master Blueprint

## Status

Planning DRAFT. Production implementation is prohibited until approval.

## Product

PINCODE Education ERP is a modular, multi-tenant education operating system for Bangladesh. It is intended to serve schools, colleges, universities, madrasahs, technical institutes and medical institutions.

## Architecture

Initial architecture: TypeScript modular monolith with Next.js, NestJS, PostgreSQL, Redis/BullMQ and S3-compatible storage. Keycloak or a managed OIDC provider is an identity candidate.

## Core invariants

- Authentication, profiles and memberships are separate.
- Every tenant record has tenant scope.
- Server authorization is mandatory.
- Academic and financial records preserve history.
- Bangladesh academic formulas are configurable.
- Personal and child data are minimized.
- AI is assistive and cannot publish academic or financial decisions.

## Planning index

The numbered deliverables under `docs/` define requirements, architecture, security, interfaces, operations and implementation sequencing. Machine-readable artifacts are under `docs/data`, `docs/api`, `docs/database` and `docs/diagrams`.

## Approval gates

Owner approval is required before licensing, vendor, payment, production infrastructure and any repository implementation decisions.
