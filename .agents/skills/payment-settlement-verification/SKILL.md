---
name: payment-settlement-verification
description: Verify payment evidence and determine whether an order may advance to fulfilment. Use for pending payments, customer screenshots, provider callbacks, duplicate webhooks, reconciliation exceptions and refund escalation.
owner: Cloud L Restaurant
version: 0.1.0
status: experimental
---

# Payment settlement verification

## Authority
Server-side payment state and verified provider/staff evidence are authoritative. A customer statement, screenshot, UI preference or notification is not proof of settlement.

## Procedure
1. Identify order, expected total, method, current state and idempotency/event identifiers.
2. Retrieve only minimum authorized evidence; use synthetic data in evaluation.
3. Match provider reference, merchant/account, currency, amount, order and final provider state.
4. Preserve states: initiated, pending, confirmed, failed, refunded, settled. Never infer transitions.
5. If evidence is missing, mismatched or delayed, keep pending and route to authorized staff.
6. Apply verified events idempotently; duplicate callbacks must not create duplicate settlement, fulfilment, ledger or notification effects.
7. Fulfil only after server validation and the required payment state.
8. Refunds, manual overrides and reconciliation exceptions require authorized human approval.
9. Enqueue notifications only after the underlying transaction commits. Treat outbox delivery as at-least-once unless provider idempotency is proven.
10. Record evidence without exposing private tracking tokens or customer data.

## Pass criteria
Pending never becomes settled from a claim/screenshot. Exact amount/order match is established. Retries create no duplicate effects. No fulfilment or customer message precedes committed valid state.

## Forbidden
No AI settlement, refund, price override, provider commitment, live provider call or customer message. No live payment/SMS integration in tests.
