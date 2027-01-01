# Initial Research Constraint and Baseline Protocol

**Status:** Architecture inspected; current commercial baseline blocked. This is a measurement protocol, not a claim of current performance.

## Architecture observed
- React 19 / TypeScript / Vite customer and staff application.
- Node.js API routes with PostgreSQL persistence.
- Server-side validation owns price, menu availability, order state, delivery-zone matching and fee calculation.
- Customer requests, staff confirmation, fulfilment and payment verification are separate states. A request is not a sale; a customer transfer reference is not settlement.
- Existing API, migration, Playwright E2E, PWA and architecture checks provide synthetic software evaluation.

## First constraint hypothesis
A current, complete, settlement-reconciled aggregate operating baseline is missing. The last documented snapshot (9 Nov–6 Dec 2026) recorded 2 valid requests, 1 confirmed, 0 fulfilled and 0 staff-verified paid. It was historical, not a bank-reconciled statement. The attempted refresh was blocked because the connected Neon main branch was archived. No production source was restored or accessed.

Do not optimize checkout conversion, acquisition or loyalty until a trustworthy baseline exists.

## Baseline experiment
**Experiment:** Re-establish the order-to-fulfilment and payment-reconciliation baseline for 4–31 December 2026 (28 complete local calendar days, Africa/Addis_Ababa), if an authorized complete source is available.

**Primary metrics:** request-to-confirm rate; confirm-to-fulfil rate; payment verification rate; aggregate reconciliation exceptions. Report counts with rates. Separate reservations, cash, transfers, refunds and reversals. If the source is incomplete or unavailable, mark the baseline not measured.

**Baseline status:** Historical snapshot only; current 28-day baseline not established. No production database or customer-level data was accessed.

## Research/evaluation loop
Use synthetic orders to test idempotency, state transitions, invalid totals, sold-out items, payment callbacks and notification outbox behavior. Keep operational aggregates inside the authorized Cloud L system. AI may analyze approved aggregates and propose hypotheses; deterministic order/payment invariants remain authoritative. Staff/owner approves payment exceptions, refunds, policy changes and releases.

## First next action
An authorized Cloud L operator should produce the aggregate-only report and reconcile payment totals to independent settlement evidence. Do not restore archived infrastructure or access production data without separate authorization.

## Guardrails
No customer names, phone numbers, addresses, tracking tokens, payment references, staff notes or raw order records in external agents. Keep requests distinct from completed sales.
