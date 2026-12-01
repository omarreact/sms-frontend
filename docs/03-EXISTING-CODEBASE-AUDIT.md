# 03 — Existing Codebase Audit

## Audit summary

The current repository is a small Create React App school-management prototype. It demonstrates role dashboards and basic CRUD, but it is not a tenant-safe ERP and is unsuitable for production institutional records without a substantial backend replacement.

## Repository state

| Item | Finding |
|---|---|
| Repository | `omarreact/sms-frontend` |
| Baseline commit | `672c10c` |
| Planning branch | `planning/pincode-erp-blueprint` |
| Stack | React 19, CRA 5, React Router 7, Firebase 11, React Bootstrap 2.10, Bootstrap 5.3 |
| Existing deployment | GitHub Pages via `.github/workflows/deploy-pages.yml` |
| Backend | Direct browser access to Firebase Authentication, Firestore and Storage |

## Implemented surfaces

### Authentication

- Email/password login through Firebase Auth.
- ID-number login by querying Firestore for `idNumber`, then authenticating by the profile email.
- Profile role read from `users/{uid}`.
- Registration creates an Auth user and writes a Firestore profile.
- Registration is route-visible only under some UI conditions, but the role is selected by the registrant UI.

### Roles

The prototype defines `student`, `teacher`, `admin` and `accounts`.

### Admin

- Lists and searches users.
- Edits and deletes user documents.
- Creates, edits, searches and deletes courses.
- Assigns courses to users.

### Teacher

- Reads assigned courses and users.
- Filters students by class and course.
- Writes attendance and exam marks.
- Renders no server-side moderation or approval workflow.

### Student

- Static links for admission, courses, routine, results and fees.

## Data model observed

| Collection/document | Observed fields |
|---|---|
| `users/{uid}` | `userId`, `registrationNumber`, `firstName`, `lastName`, `email`, `phoneNumber`, `role`, optional `assignedCourses`, optional `class`, optional `photoURL` |
| `courses/{id}` | `courseName`, `courseCode`, `class`, `section` |
| `attendance/{compositeId}` | arbitrary student boolean values |
| `examResults/{compositeId}` | arbitrary student score values |

## Security findings

1. No institution tenant identifier exists in user, course, attendance or result records.
2. Firestore security rules are not stored in the repository.
3. A browser caller can attempt direct collection reads and writes unless remote rules prohibit them.
4. Role assignment is not a server-controlled provisioning operation.
5. User deletion deletes a Firestore document but does not provide confirmed Auth deletion or audit history.
6. ID login depends on an unrestricted profile lookup and exposes a lookup-by-ID path.
7. The dashboard trusts role values read from user documents.
8. Attendance and results overwrite mutable documents keyed by class/course/semester strings.
9. Course assignments are embedded arrays on users, creating denormalized history and no assignment periods.
10. The upload field creates a local object URL and does not persist or validate a secure profile image.
11. No password recovery, MFA, passkeys, device sessions or guardian verification exists.
12. Error messages can reveal sign-in and account details.
13. No dependency, secret, CSP or data-loss controls exist in the existing application.

## Architectural findings

- `AuthProvider` and the top-level `App` independently observe authentication.
- Login routes differ from dashboard routes; navigation targets contain role-specific paths not registered as routes.
- Hash routing is not suitable for public institution pages, SEO or server-side route authorization.
- Firebase is embedded in UI components instead of behind an application API.
- React state is the source of multiple CRUD workflows, with no transaction or optimistic-concurrency strategy.
- There is no pagination, server sorting or stable query contract.
- There is no centralized logging or audit trail.
- The build deploys directly to GitHub Pages, which is inappropriate for server-side tenant isolation or private APIs.

## Reuse classification

| Area | Classification |
|---|---|
| Functional component conventions | Reusable with modifications |
| Dashboard role structure | Reusable with modifications |
| Login and registration UI | Reusable with security redesign |
| Firebase configuration pattern | Replace |
| Course assignment embedded array | Not suitable |
| Global Firestore data model | Not suitable |
| Direct client CRUD | Not suitable |
| GitHub Pages static build pipeline | Suitable only for public marketing or planning; not ERP data plane |

## Immediate migration actions

1. Remove public/credential metadata and real project identifiers from new configuration examples.
2. Preserve synthetic user and course concepts as migration fixtures.
3. Add server identity-to-profile and server tenant-membership resolution.
4. Replace global collections with tenant-aware PostgreSQL entities.
5. Rebuild authentication behind Next.js/NestJS API boundaries.
6. Treat existing Firebase data as an extraction source only until export, review and consent are complete.
7. Preserve the coding style while migrating to TypeScript and tested API workflows.
