---
"@udawgorg/contracts": minor
---

I added `contracts:proposal:sign` and `contracts:proposal:broadcast`. Sign builds a proposal's transactions once and serves a 127.0.0.1 page where the TronLink extension signs them with the chosen permission. Broadcast sends them once they reach the threshold, waits for receipts, and records the migration. `contracts:deploy` is the same as `migrate:propose`.
