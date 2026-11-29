# Cloud L Restaurant — Deployment Strategy

**Status:** Proposed release policy; does not authorize a production deployment.

## Release model

Use pull-request CI and preview deployment, followed by browser/API smoke and Playwright end-to-end tests, human approval, then controlled promotion of the immutable build. Use rolling releases only if the runtime actually runs multiple compatible instances. Blue-green/canary traffic shifting is optional and must rely on capabilities the selected host really provides. Do not add Kubernetes or a service mesh just to implement a pattern.

## Critical pre-deploy gates

- Run lint, typecheck, unit/integration tests, production build, API contract tests and Playwright tests for ordering, tracking, staff actions, reservations and payment-state transitions.
- Validate the exact deployment commit and artifact.
- Verify required database migrations are applied in the correct order before deploying code that depends on them. The existing order-idempotency release gate requires migration 008 and confirmation of its schema-migrations record before the corresponding order endpoint is deployed.
- Migration filenames currently include repeated numeric prefixes; use the repository's migration runner/ledger as the authority and resolve ordering explicitly rather than relying on lexical assumptions.
- Use expand/contract migrations; do not drop or rename live fields in the same release that removes old application compatibility.

## Orders, payments and external effects

- Treat customer orders as requests until staff confirms availability and final amount.
- Payment-provider and webhook changes require explicit human approval and test-mode verification. Never represent a payment as settled solely because a browser redirect succeeded.
- Enforce idempotency for order creation and payment/webhook processing. Verify duplicate delivery, retry, timeout, and out-of-order event behavior.
- Shadow tests must not create orders, charge payments, send SMS/WhatsApp messages, or trigger reservations. Mirror only safe read-only requests with side effects suppressed.
- Feature flags may gate new payment or ordering functionality, but default sensitive payment features off until approved and verified.
- Do not expose private tracking tokens, customer contact details, delivery directions or precise location data in logs or analytics.

## Health and recovery

Define readiness for API availability and required database connectivity. Smoke-test menu retrieval, guest order submission in a non-production environment, staff order review, tracking access, reservation request handling, and payment status reconciliation. Monitor 5xx rate, latency, database errors, failed order creation, webhook retries, and notification outbox backlog.

For rollback, first stop rollout and disable the affected feature. Application rollback is safe only while the database remains backward-compatible. If an order/payment has already been recorded, do not delete or rewrite financial/order history; use an auditable compensating action and human review.

## Release checklist

- [ ] Exact-SHA CI, build, API and Playwright checks pass
- [ ] Required migration applied and recorded before dependent code
- [ ] Backward compatibility and backup/restore plan reviewed
- [ ] Order/payment/webhook idempotency and retry tests pass
- [ ] No duplicate side effects in shadow/test paths
- [ ] Preview smoke tests pass
- [ ] Secrets and webhook verification configured securely
- [ ] Health, logs, latency, errors and outbox monitoring verified
- [ ] Rollback/forward-fix plan accounts for persisted orders/payments
- [ ] Human approval recorded before production promotion

No automatic merge, live payment activation, or autonomous production deployment is authorized.
