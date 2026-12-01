# 15 — Security Architecture

## Controls

- OIDC, MFA, passkeys and managed sessions.
- Server-side RBAC/ABAC, resource scope and RLS.
- Zod/API validation and parameterized SQL.
- CSRF protection for cookie sessions, CSP and secure headers.
- XSS-safe rendering and sanitized rich text.
- SSRF allowlists for webhooks and remote document fetches.
- Signed object upload/download URLs with tenant and expiry constraints.
- Malware and MIME validation for uploads.
- Secrets in a managed secret store.
- WAF/rate limiting and credential-breach monitoring.
- Encrypted transport and storage.
- Immutable audit events and export logs.

## Children and sensitive records

- Minimize collection and expose only necessary fields.
- Guardian identity and relationship require verification.
- Separate result, finance and health consent/purpose metadata.
- Restrict bulk exports and audit every download.
- Revoke document links and sessions promptly.
