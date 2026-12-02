# 22 — Integration Architecture

## Integration classes

- Identity/SSO
- SMS and email
- Payment gateway
- LMS/Moodle
- Attendance hardware
- Government reporting exports
- Storage/CDN
- OCR/document providers

## Rules

- Provider credentials use secret storage.
- Inbound webhooks verify signatures and replay protection.
- Jobs use outbox/event delivery and provider idempotency.
- API schemas isolate provider-specific details.
- Integration status is observable and retryable.
- No integration activates before official/vendor approval.
