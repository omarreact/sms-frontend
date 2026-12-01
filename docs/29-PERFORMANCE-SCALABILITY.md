# 29 — Performance and Scalability

## Workload assumptions

The baseline SaaS profile assumes low-traffic normal operation with periodic bulk attendance, fees and result traffic. Examination traffic and provider callbacks require load testing by tenant count and release profile.

## Controls

- Cursor pagination and bounded list endpoints.
- Indexed tenant/campus/period foreign keys.
- Read replicas only for verified read-only workloads.
- Redis cache with invalidation and no authoritative academic state.
- BullMQ workers for exports, OCR, PDFs and integrations.
- Bulk operation chunking and concurrency limits.
- CDN caching for public CMS content.
- Database connection limits and query budgets.
