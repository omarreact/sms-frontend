# 13 — Data Dictionary

## Key conventions

- UUID primary keys by default.
- `tenant_id` on tenant-owned records.
- `created_at`, `updated_at`, `created_by`, `updated_by` for editable records.
- `effective_at`, `status`, `version` for controlled records.
- `deleted_at` only for reversible soft deletion; official records remain append-only.
- Money values use integer minor units plus an explicit currency code.
- Dates use `date`; timestamps use `timestamptz`.
- Bangla and English names use separate nullable fields unless the UI stores structured i18n text.

## Authoritative entities

| Entity | Source of truth |
|---|---|
| Identity | Identity provider/OIDC subject plus membership mapping |
| Personal profile | Server profile service |
| Membership | PostgreSQL membership table |
| Tenant/campus | Tenant service |
| Student | Student/enrollment aggregate |
| Guardian relation | Verified relationship aggregate |
| Academic record | Versioned academic tables |
| Result | Official result/revision aggregate |
| Invoice/receipt | Finance transaction aggregate |
| Ledger posting | Double-entry journal/ledger aggregate |
| Document issue | Document service with signed bytes |
| Audit event | Append-only audit store |
