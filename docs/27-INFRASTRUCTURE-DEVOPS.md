# 27 — Infrastructure and DevOps

## Deployment profiles

| Profile | Runtime |
|---|---|
| Local | Docker Compose, PostgreSQL, Redis, MinIO, Next.js, NestJS |
| Staging | Same containers as production, isolated data/domain |
| SaaS production | Managed PostgreSQL and Redis; container orchestration; private object storage |
| Dedicated | Customer-owned or PINCODE-managed dedicated cluster |
| On-premise | Docker/VM deployment package, encrypted backup and support bundle |

## Pipeline

- Locked dependency install.
- Secret and dependency scan.
- Unit, integration and tenant-isolation tests.
- OpenAPI and database migration validation.
- Playwright smoke tests.
- Container build and provenance.
- Staged migration and health check.
- Approval for production promotion.

## Operations

- Metrics: availability, latency, queue lag, failed jobs and provider errors.
- Logs: structured, tenant-tagged and redacted.
- Tracing: request and worker correlation IDs.
- Alerting: database capacity, queue delay, backup failure and auth anomaly.
