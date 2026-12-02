# 02 — Open-Source Audit

## Evaluation method

Repository metadata and supplied URLs were used where source access was available. License claims must be verified against actual license files and upstream terms before reuse.

| Component | Verification | Classification | Recommended use |
|---|---|---|---|
| OpenEduCat | Maintained repository; license metadata reports “Other/NOASSERTION” | Unverified / architectural reference only | Do not merge; inspect source and license separately before any reuse |
| Frappe Education | Active repository; license metadata not verified | Unverified / integration candidate | Evaluate ERP boundary, but not as initial custom stack |
| ERPNext | Listed in research scope | Unverified | Accounting reference only until license/runtime study |
| Frappe HRMS | Listed in research scope | Unverified | Payroll integration or architectural reference |
| Odoo | Listed in research scope | Unverified | Architectural reference only |
| GibbonEdu/core | GPL-3.0 metadata | Architectural reference / license conflict risk | Do not copy into proprietary/unknown-license implementation |
| openSIS Classic | Active metadata; license text unverified | Unverified | Not suitable until legal and technical review |
| Moodle | GPL-3.0; active ecosystem | API integration candidate | Evaluate LTI/Web services for LMS integration |
| Keycloak | Apache-2.0; highly active | Directly reusable | Identity and SSO self-hosted candidate |
| Supabase | Listed in research scope | Unverified | Evaluate managed PostgreSQL/Auth components; do not replace server authorization |
| Refine | MIT metadata; active | Reusable with modifications | Administrative UI pattern, not a backend |

## Existing Bangladesh repositories

Repository availability could not be fully verified for all supplied entries. The planning baseline does not permit code reuse until license, maintenance, dependencies and source quality are verified individually.

## Architecture decision

PINCODE should use a custom TypeScript modular monolith for the initial release. Existing open-source education platforms are architectural references or integration candidates. They should not be fused into the codebase merely to accelerate UI delivery.
