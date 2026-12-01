# 07 — Bangladesh Academic Rules

## Verification status

This document records verified design constraints and explicitly unverified official requirements. It does not assert an official GPA formula or reporting schema where primary authority has not been reviewed.

## Core institutional identifiers

- EIIN is institution-specific and should be a tenant configuration, not a global primary key.
- Institution type, affiliation, education board, recognition status and academic authority require institution-level records.
- Institution types include school, college, university, madrasah, technical/vocational and medical education.
- Academic authority, curriculum owner and reporting authority must be separate from institution ownership.

## Configurable academic entities

The system must support:

- Academic years and named sessions.
- Classes or degree levels.
- Sections, shifts and campuses.
- Boards and university affiliations.
- Curriculum versions and effective periods.
- Subject and course catalogs.
- Group, faculty, department and program structures.
- Continuous assessment and summative examination components.
- Semester, trimester and annual calendars.
- GPA/CGPA, credit systems and pass rules.

## Rules requiring authoritative review

| Topic | Status | Required review |
|---|---|---|
| EIIN registration and verification | UNVERIFIED | BANBEIS/DSHE or relevant authority |
| Education-board structure and reporting | UNVERIFIED | Relevant education board |
| National curriculum versions | UNVERIFIED | NCTB |
| Bangla/English curriculum differences | UNVERIFIED | Institution and board records |
| Madrasah curriculum and board workflows | UNVERIFIED | BMEB and institution authority |
| Technical/vocational curriculum | UNVERIFIED | BTEB |
| SSC/HSC GPA and fourth-subject formula | UNVERIFIED | Relevant board rules by year |
| Subject-specific pass requirements | UNVERIFIED | Board and exam-year policy |
| School promotion and transfer rules | UNVERIFIED | Institution/board policy |
| College registration and migration | UNVERIFIED | Board and institution procedures |
| National University credit/semester rules | UNVERIFIED | National University current regulations |
| University OBE/IQAC requirements | UNVERIFIED | UGC/accreditation body/current institution |
| MPO and employee reporting | UNVERIFIED | DSHE/MPO authority |
| EMIS/BANBEIS submission formats | UNVERIFIED | Official portals and current exports |

## Configurable grading engine

No universal formula is permitted. A grading policy record must include:

- Policy identifier and academic-period scope.
- Institution and education authority scope.
- Curriculum and subject applicability.
- Numeric, letter and grade-point mappings.
- Assessment-component weights.
- Subject pass thresholds.
- Optional practical/viva thresholds.
- Fourth-subject/elective behavior.
- Retake, improvement and supplementary behavior.
- Effective date and approval history.
- Simulation and immutability checks.

Results must reference the exact policy version and curriculum version used at publication.

## Government reporting

The initial design uses authorized data export, not invented APIs:

- CSV exports.
- Excel workbooks.
- XML files only for a verified schema.
- PDF statement/report packages.
- Manual submission manifests and file checksums.
- Institution acknowledgment and submission-history fields.

No external integration may be enabled until API ownership, terms and technical documentation are approved.
