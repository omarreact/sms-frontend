# `sms-frontend-master` — Full Forensic Audit & Product-Level AI Studio Prompt

---

## Part 1: Full Forensic Audit of `sms-frontend-master` (`164 Files` • `1.07 MB`)

An architectural inspection of every directory, file size, lockfile, test suite, and module contract in `sms-frontend-master` reveals **8 critical findings** standing between the current build and a commercial-grade SaaS product for Bangladesh:

| # | Severity | Area & Affected Files | Forensic Finding | Required Product Fix |
| :- | :--- | :--- | :--- | :--- |
| **1** | **CRITICAL** | **Build & Vercel Routing**<br>`package-lock.json` (`136.9 KB`), `bun.lock` (`110.4 KB`), missing `vercel.json` | `package.json` (`845 B`) was updated by AI Studio alongside `bun.lock`, while `package-lock.json` is stale from Commit 1. No `vercel.json` exists, causing `404` on direct refreshes of `/university`, `/school`, or `/college`. | Sync `package-lock.json` with `package.json`, ensure `vite.config.js` sets `base: '/'`, and add `vercel.json` SPA rewrites. |
| **2** | **HIGH** | **Unverified Core Engines**<br>`academicEngine.js`, `accountingEngine.js`, `examGatekeeper.js`, `obeEngine.js` | Unit tests exist for `tenantScope`, `portalConfig`, and `i18n`, **but zero unit tests cover the 4 financial, grading, gatekeeper, and OBE engines**. | Add full `.test.ts` suites verifying UGC `4.00`, NCTB `5.00`, HSC 4th-subject bonus, `75%` + dues gate, and double-entry balances. |
| **3** | **HIGH** | **Monolithic Bundle Weight**<br>`ERPStoreContext.jsx` (`58.5 KB`), `seedData.js` (`56.4 KB`), `StudentDashboard.jsx` (`50.8 KB`) | Over `165 KB` of state, seed data, and student UI loads eagerly in a single bundle—slowing initial render on Bangladeshi mobile networks. | Split `ERPStoreContext` into clean domain hooks/slices and lazy-load (`React.lazy`) the 5 dashboards and print modals. |
| **4** | **HIGH** | **Missing Real Institution Setup**<br>`GatewayHome.jsx`, `AdminDashboard.jsx` | Institutions can switch between pre-seeded demo tenants, **but a real Principal/VC cannot onboard their own institution** (`EIIN`, `Board/UGC`, `Shifts`, `Logo`) or export/restore backups. | Add an **Institution Onboarding Wizard** on Gateway Home + **Settings & JSON Backup/Restore** inside Admin. |
| **5** | **HIGH** | **No Bulk CSV Import/Export**<br>`UserList.jsx`, `TeacherDashboard.jsx`, `AccountsDashboard.jsx` | Real schools/colleges have 500–3,000+ students. Manual one-by-one entry blocks real-world adoption. | Add downloadable CSV templates and bulk import/export for **Students**, **Marks**, **Tabulation Sheets**, and **Financial Ledgers**. |
| **6** | **MEDIUM** | **Partial Bilingual (`বাং`) Coverage**<br>`i18n.js` (`9.5 KB`) vs. `167 KB` of Dashboards | At `9.5 KB`, `i18n.js` only covers navigation/header labels while table headers, alerts, forms, and print templates remain largely English-only. | Expand `i18n.js` across all portals, status badges, and official A4 documents (`Admit Card`, `Report Card`, `Money Receipt`). |
| **7** | **MEDIUM** | **Missing Daily Institutional Workflows**<br>`TeacherDashboard.jsx`, `AdminDashboard.jsx`, `AccountsDashboard.jsx` | Missing a **Saturday–Thursday Class Routine conflict detector**, **Leave Approval workflow** (linked to attendance), **Notice Board**, and **Income/Expense Cashbook**. | Build conflict-checked weekly routines, student/staff leave approvals, role-targeted notices, and Principal cashbook reports. |
| **8** | **MEDIUM** | **Firebase Offline Fallback Hardening**<br>`firebaseConfig.js`, `firestoreSync.js` (`12.7 KB`) | If Firebase credentials are missing or Firestore rules reject unauthenticated reads on `pin-ims.vercel.app`, sync listeners must never block UI actions. | Enforce automatic fallback to local persistent mode with a visible status badge (`Cloud Synced` vs. `Local Workspace`). |

---

## Part 2: Copy-Paste Product-Level Prompt for Google AI Studio

Open your `sms-frontend` project in **Google AI Studio**, paste the prompt below verbatim, and let it upgrade the entire codebase into a release-ready commercial product:

```text
You are a Principal Full-Stack Software Architect, Lead Product Designer, and Bangladesh Education Domain Specialist.

Audit the entire existing `sms-frontend` codebase, fix every technical, routing, state, and UI/UX issue, and upgrade the application into a **true commercial, product-level SaaS platform** usable in real daily operations by **any School, College, or University in Bangladesh**.

Do NOT rewrite working engines from scratch—preserve and strengthen our existing architecture (`GatewayHome`, `ERPShell`, `ERPStoreContext`, `academicEngine`, `accountingEngine`, `examGatekeeper`, `obeEngine`, `portalConfig`, `tenantScope`, `i18n`, `PrintableDocuments`) while closing every product, UX, and deployment gap below.

---

### PHASE 1: FULL CODEBASE AUDIT, BUG FIXES & VERCEL HARDENING

1. **Deployment & Routing Safety (`pin-ims.vercel.app`):**
   - Audit `vite.config.js` and ensure `base: '/'` is configured so assets load cleanly on Vercel without `404`s.
   - Add `vercel.json` at the root with SPA fallback rewrites (`"source": "/(.*)", "destination": "/index.html"`).
   - Audit `package.json` to ensure all imported packages (`lucide-react`, `recharts`, `react-router-dom` if used, etc.) are explicitly listed with compatible versions.
   - Ensure browser navigation across `/` (Gateway Home), `/university`, `/school`, and `/college` stays synchronized with URL paths, browser Back/Forward buttons, and hard page refreshes.

2. **Code-Splitting, Performance & Error Resilience:**
   - Lazy-load (`React.lazy` + `Suspense` with clean skeleton loaders) the 5 role dashboards (`AdminDashboard`, `TeacherDashboard`, `StudentDashboard`, `AccountsDashboard`, `IQACDashboard`) and `PrintableDocuments` so initial load on mobile networks is fast.
   - Audit `firestoreSync.js`, `firebaseConfig.js`, and `AuthContext.jsx` so missing Firebase keys or unauthenticated sessions gracefully operate in **Local Institution Mode** (persisted in `localStorage`) with a subtle status indicator in the top bar—never freezing or throwing unhandled rejections.

3. **Zero Dead Buttons & Complete Unit Test Coverage:**
   - Audit every button, tab, table action, modal, command palette shortcut (`Cmd/Ctrl + K`), notification bell, and filter across all 3 portals and 5 roles. Every interactive element must perform a real, stateful action.
   - Write comprehensive unit tests (`academicEngine.test.ts`, `accountingEngine.test.ts`, `examGatekeeper.test.ts`, `obeEngine.test.ts`) alongside existing tests and verify 100% pass.

---

### PHASE 2: PRODUCT-LEVEL FEATURES FOR ALL BANGLADESHI SCHOOLS, COLLEGES & UNIVERSITIES

Upgrade the product so a real Bangladeshi Principal, Vice-Chancellor, Registrar, Teacher, Accounts Officer, Student, or Guardian can onboard their institution and run daily academic and financial operations:

#### 1. Real Institution Onboarding & Data Portability
- **Create / Customize Institution Wizard:**
  - Add a **"+ Register New Institution"** button on `GatewayHome` and an **"Institution Profile & Settings"** tab inside `AdminDashboard`.
  - Allow configuring: Institution Type (`University`, `School`, `College`), Official English Name, Official Bangla Name (`প্রতিষ্ঠানের নাম`), **6-digit EIIN Number**, Board / UGC Affiliation (`Dhaka`, `Rajshahi`, `Chattogram`, `Cumilla`, `Jashore`, `Sylhet`, `Barishal`, `Dinajpur`, `Mymensingh`, `Madrasah Board`, `Technical Board`, `National University`, `UGC`), District/Upazila, Academic Session (`2026` / `Fall 2026`), Shifts (`Morning`, `Day`, `Evening`), Minimum Attendance % (default `75%`), and Institution Crest/Monogram.
- **Database Backup, Restore & Bulk CSV Engine:**
  - Add **"Download Full Backup (.json)"** and **"Restore Backup (.json)"** in Institution Settings so institutions never lose data.
  - Add **Bulk CSV Import** (with 1-click downloadable sample CSV templates and row validation preview) for **Students** and **Exam Marks**, plus **1-click CSV Export** on Student Lists, Tabulation Sheets, Attendance Registers, and Financial Ledgers.

#### 2. Complete Academic Engines Tailored to Each Bangladeshi Institution Type

- **A. School Management System (`/school` — Class 1 to 10, Bangla & English Version):**
  - Organize students by **Class (`Class 1`–`Class 10`)**, **Shift (`Morning` / `Day`)**, **Section (`A`, `B`, `C`)**, and **Class Roll**.
  - Support NCTB mark breakdown (**`CQ` Creative + `MCQ` + `Practical`**) and **NCTB `5.00` GPA** rules (`80–100: A+ (5.00)`, `70–79: A (4.00)`, `60–69: A- (3.50)`, `50–59: B (3.00)`, `40–49: C (2.00)`, `33–39: D (1.00)`, `<33: F (0.00)`), automatically marking overall GPA as `0.00 (Fail)` if any compulsory subject is failed.
  - Generate **Class-Wise Tabulation Sheets** with auto-calculated **Merit Rank (`1st`, `2nd`, `3rd`...)** and printable **Student Progress Report Cards** with Class Teacher, Headmaster/Principal, and Guardian signature lines.

- **B. College Management System (`/college` — HSC Class XI–XII & Degree/Honours):**
  - Organize students by **Year (`HSC 1st Year`, `HSC 2nd Year`, `Honours 1st–4th Year`)** and **Academic Group (`Science`, `Business Studies`, `Humanities`)**.
  - Implement the authentic **NCTB HSC 4th Subject (Optional Subject) GPA Bonus Rule**: if a student achieves `GP > 2.00` in their designated 4th subject (e.g., Higher Math, Biology, Statistics, Agriculture), add `(GP - 2.00)` to their compulsory subjects' grade point sum, capped at `5.00` GPA.
  - Support **SSC GPA-based Online Admission Merit Scoring**, Practical Lab mark entry, and **HSC Board Form Fill-up Clearance** (checking attendance + test exam pass + fee clearance).

- **C. University Management System (`/university` — Public & Private Universities, UGC Standard):**
  - Organize by **Faculties, Departments (`CSE`, `EEE`, `BBA`, `English`, `Law`, `Pharmacy`)**, **Programs**, **Batches**, and **Semesters (`Spring`, `Summer`, `Fall`)**.
  - Implement full **UGC `4.00` CGPA** rules (`80+: 4.00` down to `40–44: 2.00`, `<40: F`), **Course Prerequisite enforcement**, **Retake / Grade Improvement calculation** (replacing the prior lower grade point when retaken), and **`W` (Withdrawn) / `I` (Incomplete)** status handling.
  - Complete **OBE (`CO1–CO4` to `PO1–PO12`) & IQAC Accreditation Analytics** + **Exam Seat Plan & Gated Admit Card**.

#### 3. Daily Operational Modules for Real Institutions
- **Conflict-Free Weekly Routine Builder (`Saturday`–`Thursday`):**
  - Build a visual weekly schedule manager respecting Bangladesh's **Saturday–Thursday** academic week. Automatically detect and block scheduling conflicts if the same **Teacher**, **Classroom/Lab**, or **Class-Section/Batch** is double-booked in the same period.
- **Full Accounts, Fee Heads & Institutional Cashbook:**
  - Support configurable Fee Heads (`Admission`, `Monthly Tuition / Per-Credit`, `Session`, `Lab`, `Library`, `Exam`, `Transport/Hostel`, `Late Fine`) and Merit/Need **Scholarships & Waivers**.
  - Support **bKash, Nagad, Rocket, SSLCommerz, Bank Challan, and Cash Counter** payments with sequential **Dual-Copy Money Receipts** (`Student Copy` + `Accounts Copy`) and a Principal/Accounts **Daily Income & Expense Cashbook** summary.
- **Notice Board & Leave Management Workflow:**
  - Role-targeted **Digital Notice Board** (`All`, `Students`, `Teachers`, `Guardians`) with urgent pinned announcements.
  - **Leave Application Center** where Students and Teachers submit leave requests and Admins approve/reject them (automatically excusing approved leave days in attendance calculations).
- **Complete Bilingual Experience (`English` & `বাংলা`):**
  - Expand `i18n.js` so toggling `EN | বাং` translates navigation, KPI cards, table headers, status badges, and official printable documents seamlessly using `Noto Sans Bengali` / `Hind Siliguri`.

---

### PHASE 3: FINAL SELF-VERIFICATION GATE
Before finishing:
1. Run all unit tests and verify 100% pass.
2. Run `npm run build` and verify zero TypeScript/Vite build warnings or errors.
3. Verify responsive mobile layouts (`375px`), `@media print` A4 document isolation, and end-to-end workflows across all 3 portals (`University`, `School`, `College`).
```