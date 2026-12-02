# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants

1. **Strict Tenant Isolation**: Every document under `/tenants/{tenantId}/...` MUST carry `tenantId == tenantId` (matching the path segment), and no user belonging to tenant A may read or mutate documents in tenant B (except the verified bootstrapped platform admin).
2. **Master Gate Membership**: Access to any subcollection under `/tenants/{tenantId}/...` requires an active membership document at `/tenants/{tenantId}/users/{request.auth.uid}` (or verified bootstrapped admin email), and revoked/suspended users (`status == "Suspended"`) immediately lose subcollection access.
3. **No Self-Assigned Privilege Escalation**: A newly registering user cannot self-assign `admin`, `accounts`, `teacher`, or `iqac` roles during `/tenants/{tenantId}/users/{userId}` creation unless created by an existing tenant admin or bootstrapped admin; self-registration is strictly constrained to `role == "student"` and `status == "Active"` with `uid == request.auth.uid`.
4. **PII Isolation**: Contact PII (`email`, `phone`) is stored in `/tenants/{tenantId}/users/{userId}/private/contact` and is readable/writable ONLY by the owning user (`uid == request.auth.uid`), tenant admin, or bootstrapped admin.
5. **Financial & Audit Immutability**:
   - Audit logs (`/tenants/{tenantId}/audit_logs/{logId}`) are append-only (`update` and `delete` are forbidden).
   - Invoices (`/tenants/{tenantId}/invoices/{invoiceId}`) cannot be silently overwritten or deleted once posted.
   - Transactions (`/tenants/{tenantId}/transactions/{transactionId}`) may only be created by the owning student or accounts/admin staff with `amount > 0`, and only `accounts` or `admin` can flip `reconciled` from `false` to `true` via `affectedKeys().hasOnly(['reconciled', 'updatedAt'])`.
6. **Terminal State Locking**: Once an admission record reaches `stage == "Approved & Enrolled"`, non-admin updates are blocked.
7. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string has explicit `.size()` bounds, and timestamps (`createdAt`, `updatedAt`) match `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)

1. **Cross-Tenant Read/Write**: Authenticated user in `dmu` tries to read `/tenants/umsc/courses/umsc-phy-101` or write to `/tenants/umsc/enrollments/...` -> `PERMISSION_DENIED`.
2. **Self-Privilege Escalation on Registration**: Self-registering user writes `{ role: "admin", uid: auth.uid, tenantId: "dmu" }` to `/tenants/dmu/users/{uid}` -> `PERMISSION_DENIED`.
3. **Ghost / Shadow Field Injection**: Write to `/tenants/dmu/courses/c1` including an extra undeclared field `{ isVerified: true }` -> `PERMISSION_DENIED`.
4. **Email Spoofing (Unverified Email)**: Request with `token.email == "farukkhanone@gmail.com"` and `token.email_verified == false` tries admin write -> `PERMISSION_DENIED`.
5. **PII Blanket Scrape**: Student A attempts `get` or `list` on `/tenants/dmu/users/stuB/private/contact` -> `PERMISSION_DENIED`.
6. **Query Trust Bypass**: Student A issues unfiltered `list` on `/tenants/dmu/transactions` without `where("studentUid", "==", auth.uid)` -> `PERMISSION_DENIED`.
7. **ID Poisoning / Resource Exhaustion**: Write to `/tenants/dmu/courses/` with a 1500-char ID or invalid characters `../admin` -> `PERMISSION_DENIED`.
8. **Silent Financial Overwrite**: Student attempts `update` or `delete` on `/tenants/dmu/invoices/inv-1` or modifies `amount` on `/tenants/dmu/transactions/tx-1` -> `PERMISSION_DENIED`.
9. **Unauthorized Transaction Reconciliation**: Student attempts to update `{ reconciled: true }` on their own pending Bank Challan transaction -> `PERMISSION_DENIED`.
10. **Grade Tampering by Student**: Student attempts `update` on `/tenants/dmu/enrollments/enr-1` changing `marks.final` -> `PERMISSION_DENIED`.
11. **Terminal State Shortcut / Reopen**: Non-admin attempts to update an `Approved & Enrolled` admission record -> `PERMISSION_DENIED`.
12. **Audit Log Tampering & Timestamp Spoofing**: User attempts `update`/`delete` on `/tenants/dmu/audit_logs/aud-1` or supplies a backdated `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
