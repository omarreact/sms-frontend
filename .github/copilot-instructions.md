# Copilot Instructions — PINCODE Education ERP

## Scope

This repository is currently a planning and modernization target. Do not begin production implementation until the architecture and security blueprints are reviewed and approved.

## Permanent conventions

- Use React functional components and arrow-function declarations.
- Use TypeScript for new implementation surfaces; migrate JavaScript only through scoped phases.
- Use descriptive camelCase identifiers and PascalCase component names.
- Prefer React hooks, Context API only for appropriate cross-cutting state, async/await and explicit try/catch handling.
- Preserve feature-based folders and role-aware dashboards.
- Use server-side authorization for every protected operation. Route protection is never sufficient.
- Add Zod validation at API boundaries and React Hook Form for accessible typed forms.
- Use PostgreSQL plus Prisma or Drizzle; tenant identity is mandatory in tenant-owned relationships.
- Use PostgreSQL transactions for course registration, results publication, fee posting, reversals and payroll posting.
- Posted finance and official academic records are append-only; corrections use reversal or revision workflows.
- Use synthetic data only in source, fixtures and tests.
- Never commit credentials, private keys, database URLs or real student information.
- Create no repository copy of external source code unless license review and a written dependency decision permit it.
- Keep Bangla and English behavior, accessibility and print output in scope for every screen.

## Working rules

- Read existing source before editing.
- Keep planning work on the planning branch.
- Preserve existing work and unrelated changes.
- Add or update tests for behavior changes.
- Run the smallest relevant build or test command.
- Record assumptions and unknown official requirements explicitly.
