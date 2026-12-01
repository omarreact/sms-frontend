# 10 — Technology Stack

## Preferred stack

| Area | Initial choice | Alternatives/evaluation |
|---|---|---|
| ERP frontend | Next.js + React + TypeScript | Retain CRA only as a migration reference |
| Public CMS | Next.js server-rendered/static content | Separate publisher pipeline if scale requires |
| UI | Tailwind CSS + shadcn/ui | React Bootstrap migration only during prototype bridging |
| API | NestJS + TypeScript | Fastify adapter, OpenAPI generation |
| Validation | Zod + shared schema package | Avoid duplicate UI/server rules |
| Database | PostgreSQL | Managed PostgreSQL or dedicated self-hosted |
| ORM | Prisma or Drizzle | Final decision in implementation ADR after migration-analysis |
| Cache/queue | Redis + BullMQ | External managed Redis or dedicated node |
| Identity | Keycloak or managed OIDC | Managed provider if operational model supports it |
| Object storage | S3-compatible private buckets | CDN only for verified public assets |
| Forms/tables | React Hook Form + TanStack Table/Query | Accessible wrappers |
| Tests | Vitest + Playwright | Jest migration avoided if possible |
| Deployment | Docker + GitHub Actions | Cloudflare only for DNS/CDN/WAF, not an assumed full runtime |
| API contract | OpenAPI | Generated and checked into source |

## Runtime compatibility

- NestJS, BullMQ, PostgreSQL and file-processing workers require Node-compatible servers or containers.
- Do not assume Cloudflare Workers support the complete runtime.
- Cloudflare is appropriate for DNS, CDN, WAF and edge cache. Worker compatibility for queue jobs, PDF processes and database drivers must be verified separately.
- PDF generation, OCR and office document processing should run in dedicated workers.

## Migration from current stack

1. Inventory the Firebase data model and export syntheticized copy.
2. Convert role and profile concepts to API identities and memberships.
3. Implement server authorization and tenant context.
4. Replace direct Firestore reads/writes with REST or typed RPC contracts.
5. Preserve component conventions while migrating to TypeScript.
6. Replace CRA/GitHub Pages deployment for private ERP with containerized Next.js/NestJS deployments.

## Cost-control decisions

- Avoid managed AI before data and use boundaries are approved.
- Use shared infrastructure for early SaaS tenants.
- Isolate high-risk dedicated/on-premise deployments as separate release profiles.
- SMS, storage and payment provider costs require tenant-specific metering.
