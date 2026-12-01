# 16 — Threat Model

## Assets

Identity providers, memberships, student records, guardians, marks, receipts, exams, credentials and audit evidence.

## Trust boundaries

Browser, API gateway, application, database, object storage, queue, provider and super-admin plane.

## Principal threats

| Threat | Control | Test |
|---|---|---|
| Cross-tenant read/write | Context derivation, RLS, composite keys | 2-tenant negative matrix |
| IDOR/BOLA | Server resource ownership checks | Enumerated object IDs |
| Privilege escalation | Signed grants, server role resolution | Role/permission matrix |
| XSS | CSP, escaped rendering, rich-text policy | Payload suite |
| CSRF | Origin + anti-CSRF + secure cookies | Cross-origin suite |
| SQL injection | ORM/parameterization and schema validation | Injection suite |
| SSRF | URL allowlists and network isolation | Private-address probes |
| Upload compromise | MIME, size, AV and isolated processing | Malicious fixtures |
| Result tampering | Immutable revision, approval and audit | Transaction tests |
| Finance tampering | Reversal workflow and ledger reconciliation | Negative posting tests |
| Payment replay | Idempotency and provider signature | Replay/callback tests |
| Secret leak | Managed secret scan | Pipeline secret scan |

## Residual risk process

Document owner, likelihood, impact, control, test and review date. Critical unresolved risks block production.
