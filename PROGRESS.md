# PINCODE Education ERP — Planning Progress

- Status: IN_PROGRESS
- Planning branch: `planning/pincode-erp-blueprint`
- Baseline commit: `672c10c`
- Research date: 2026-12-01

## Completed

| Deliverable | Status | Commit |
|---|---|---|
| `.github/copilot-instructions.md` | DRAFT | pending |
| `AGENTS.md` | DRAFT | pending |
| `docs/03-EXISTING-CODEBASE-AUDIT.md` | DRAFT | pending |
| `docs/01-COMPETITOR-ANALYSIS.md` | DRAFT | pending |
| `docs/02-OPEN-SOURCE-AUDIT.md` | DRAFT | pending |
| `docs/07-BANGLADESH-ACADEMIC-RULES.md` | DRAFT | pending |
| `docs/09-SYSTEM-ARCHITECTURE.md` | DRAFT | pending |
| `docs/10-TECHNOLOGY-STACK.md` | DRAFT | pending |
| All numbered planning documents `00`-`44` | DRAFT | this milestone |
| Planning machine-readable CSV/YAML/SQL/Mermaid artifacts | DRAFT | this milestone |

## Validation

- JSON manifests: PASS.
- Required planning document inventory: PASS (45 numbered documents).
- CSV consistency: PASS (7 CSV files).
- JSON manifest syntax: PASS.
- `git diff --check`: PASS.
- Mermaid/YAML/SQL parsers: NOT RUN (dedicated parsers unavailable).
- Existing prototype build: BLOCKED because dependency restoration did not complete within the planning environment and `node_modules` remains absent.

## Research limitations

- Direct website fetching was blocked for Bangladesh and commercial websites because the fetch service rejected resolved network addresses.
- GitHub repository metadata was available and used for open-source evaluation.
- Official regulatory statements, current fee schedules, API availability and vendor-specific terms remain unverified until authoritative pages can be reviewed.

## Baseline findings

- Repository is a Create React App frontend using React 19, React Router 7, Firebase Authentication/Firestore/Storage and Bootstrap.
- The repository is clean and currently on `master`; the planning branch is isolated.
- A real Firebase web configuration is present in source. It is treated as a public identifier, but repository exposure of project configuration and weak client authorization rules must be addressed.
- Existing role checks are duplicated in components and route rendering rather than enforced by server-side authorization.
- Existing Firestore collections appear to be global, without institution or tenant identifiers.
- Existing exam, attendance and assignment writes are not versioned or immutable.
- `npm ci` was required because `node_modules` was initially absent. Baseline build validation is in progress.

## Continuation instruction

Resume by finishing dependency restoration and baseline build validation. Complete the remaining required planning documents in dependency order, beginning with the master blueprint and product requirements. Validate CSV, YAML, Mermaid and SQL syntax after machine-readable artifacts are created. Never merge planning work into `master` until the owner approves the blueprint.
