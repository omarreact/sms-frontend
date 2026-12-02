# 23 — Payment Architecture

## Supported categories

Cash, bank, bKash, Nagad and future approved gateways. Provider status and exact API availability are unverified.

## Transaction rules

- Create pending provider transaction.
- Return redirect/QR payload.
- Verify callback signature.
- Apply callback exactly once.
- Match provider amount/currency/reference.
- Create receipt and ledger postings atomically.
- Reconcile settlements separately.
- Refund through approval and reversal workflow.
