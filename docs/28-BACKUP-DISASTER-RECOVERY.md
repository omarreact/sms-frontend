# 28 — Backup and Disaster Recovery

## Requirements

- Encrypted PostgreSQL base backup and WAL/archive strategy.
- Encrypted object-storage versioned backups.
- Configuration and secret recovery documented separately.
- Restore tests occur in isolated environments.
- Tenant export and deletion runs are auditable.

## Objectives

RPO/RTO are release-profile decisions, not global estimates. Default SaaS targets require owner approval after workload and cost review.

## Recovery priorities

1. Identity and tenant membership.
2. Database operational state.
3. Private object metadata and files.
4. Async integrations and queues.
5. Public CMS content.

## Destructive recovery

- No restore may overwrite tenant records silently.
- Preserve audit evidence and operator approval.
- Verify data checksums and cross-tenant counts.
