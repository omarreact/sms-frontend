# 11 — Multi-Tenant Architecture

## Model

The SaaS platform uses shared PostgreSQL infrastructure with mandatory `tenant_id` scopes for tenant-owned records. Tenant, campus and academic period are explicit contextual boundaries.

## Isolation layers

1. API verifies membership in the institution.
2. Tenant context is derived server-side, never accepted solely from a hidden input.
3. Tenant-scoped repositories add tenant predicates.
4. PostgreSQL RLS uses an application-set tenant context.
5. Cross-tenant foreign keys are prevented by tenant-bearing composite keys.
6. Test suites perform cross-tenant denied requests.

## Separation

- Identity records are platform identity records, but membership is institution-specific.
- Personal profile fields are stored with purpose and consent metadata.
- Student and employee records are tenant-specific and separate.
- Guardian relationships require verification and relationship type.
- Campus records form an additional scope where required.

## Provisioning

- Generate institution, initial campus and owner membership.
- Create controlled feature grants and subscription state.
- Initialize system roles and permission groups.
- Configure timezone, currency, language and required institution identifiers.
- Add synthetic seed data only in non-production environments.

## Termination

- Block new writes and exports.
- Complete retention and legal-hold evaluation.
- Export approved tenant data.
- Delete or anonymize data according to policy.
- Preserve only the minimum billing, compliance and audit evidence.
