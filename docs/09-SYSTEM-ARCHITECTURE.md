# 09 — System Architecture

## Architectural choice

PINCODE Education ERP will begin as a custom TypeScript modular monolith, deployed as a small number of well-bounded runtime units:

- Public Next.js institution/CMS frontend.
- Authenticated Next.js ERP frontend.
- NestJS application API.
- PostgreSQL relational database.
- Redis cache and BullMQ worker queue.
- Object storage for private and public documents.
- Optional self-hosted or managed Keycloak for identity federation.

Monorepo modules may be split only after explicit scaling, team and operational evidence. Module boundaries are not microservices in the initial deployment.

## Trust boundaries

1. Public website and public verification endpoints.
2. Browser ERP and device session.
3. API gateway/authentication middleware.
4. Application modules and authorization service.
5. PostgreSQL with RLS and tenant context.
6. Private object storage.
7. Worker queue and asynchronous integrations.
8. External SMS, email, biometric, LMS and payment providers.

## Core modules

- Platform and tenancy
- Identity and memberships
- Academic and SIS
- Admissions
- Attendance
- Examinations
- Finance and accounting
- HR/payroll
- LMS
- Library, inventory and assets
- Hostel and transport
- Communication
- CMS
- OBE/IQAC
- Documents and verification
- Analytics and AI

## Request flow

Browser → Next.js → NestJS API → authorization/tenant context → PostgreSQL transaction or queue.

The API must independently validate:

- Authenticated identity.
- Institution membership.
- Campus scope.
- Resource scope.
- Permission.
- Academic-period status.
- Idempotency key for consequential posts.

## Data boundaries

PostgreSQL is authoritative for relational and immutable records. Object storage is authoritative for file bytes, while database metadata is authoritative for classification, ownership and retention.

Redis is a cache and job coordination store, never the authority for an academic or financial record.

## Consistency

- Strong transactions for registration, result publication, fee posting and payroll.
- Append-only revision tables for official academic records.
- Event outbox for asynchronous notifications and integrations.
- Idempotency records for payment callbacks, document generation and bulk operations.
- Optimistic locking for editable drafts.

## Resilience

- Public reads degrade gracefully.
- Workers retry with bounded exponential backoff.
- External providers have provider-specific idempotency and reconciliation.
- Document uploads use direct signed upload with server validation and malware scanning.
- Database backups are encrypted and restore-tested.
