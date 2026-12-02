# AGENTS.md

## Repository purpose

PINCODE Education ERP will become a modular, multi-tenant education operating system for Bangladesh. This repository is still an established React/Firebase prototype and must be converted only after the approved blueprint.

## Engineering conventions

- Functional React components and arrow functions.
- Feature-based organization.
- Explicit handlers such as `handleSubmit`, `handleLogin`, `handleDelete`.
- Explicit fetch functions such as `fetchStudents`, `fetchCourses`.
- English comments only when code needs clarification.
- Default exports for route-level components.
- Async/await with accessible error and loading states.

## Security invariants

- Authentication identity, personal profile and institution membership are separate.
- Every tenant-owned record carries or derives a tenant scope.
- Every mutation checks permission and tenant scope server-side.
- Financial postings and official academic records cannot be silently overwritten.
- Children and guardian data require explicit purpose, role and field-level restrictions.
- Logs exclude passwords, secrets and unnecessary personal data.

## Agent behavior

- Do not make license, vendor, payment or production decisions without owner approval.
- Do not access private credentials or modify production infrastructure.
- Do not fabricate regulatory findings.
- Update `PROGRESS.md` after completed research milestones.
- Validate cross-document identifiers and machine-readable artifacts.
