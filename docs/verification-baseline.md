# Cloud L Verification Baseline

**Baseline date:** 2027-01-01  
**Status:** Initial documentation baseline; current pass rates and timings are not measured.  
**Authority:** Cloud L AGENTS.md, payment/order safeguards, database migrations and staff verification remain controlling.

Shared method: [Portfolio Agent Verification Loop](https://github.com/yarednegatuassefa-coder/home/blob/agent-verification-loop-2027/standards/agent-verification-loop.md), proposed in Home PR #73 and not yet merged.

## Critical workflows and invariants

| Priority | Workflow | Required invariant | Evidence |
|---|---|---|---|
| P0 | Order lifecycle | Only valid transitions occur; customer submission is not proof of staff confirmation or payment | API contract/integration and browser E2E |
| P0 | Payment status | Confirmation is server/provider-verified; retries cannot duplicate charges or mark unpaid orders paid | Idempotency, webhook/replay, failure and reconciliation tests |
| P0 | Authorization | Customers/staff access only permitted records/actions; tracking tokens remain private and scoped | Negative API tests and isolated account E2E |
| P1 | Delivery fee/zone | Matching and fee calculation are server-side and correct at boundaries | Deterministic boundary/property tests |
| P1 | Fulfillment/notifications | Failed/retried notifications do not corrupt order state or falsely imply fulfillment | Integration tests with controlled provider fakes |
| P1 | Customer experience | Menu, cart, checkout, tracking, loading, empty and error states work on mobile/desktop | Playwright E2E, screenshots and accessibility checks |

## Existing verification surface

The package metadata declares:
- npm run harness:check
- npm run lint (Oxlint)
- npm run build (TypeScript project build, Vite build and prerender)
- npm run test:api (Node test runner)
- npm run test:e2e (Playwright)
- npm run test:pwa
- npm run architecture:check
- npm run check:brand-assets

There is no npm test aggregate script in the inspected package metadata. Playwright browser installation is required for test:e2e; test:pwa invokes a production build. These declarations are not proof of a current pass.

## Test strategy and QA

API tests should cover authorization failures, invalid transitions, duplicate/replayed requests, partial provider failure, timeout/retry and concurrent updates. Payment tests must distinguish initiated, pending, confirmed, failed and refunded states as supported by the implementation. Never use real payment credentials or funds.

E2E tests use synthetic fixtures, request interception or sandbox services. They must not create real orders, contact customers, send live SMS or execute live payments. Property tests should target delivery fee/zone calculations, idempotency and legal state transitions. Preserve minimized counterexamples as regression cases. State explicitly which providers are mocked.

Use isolated preview/staging, synthetic customer/staff accounts and sandbox payment integrations. QA agents may navigate and report defects but must not send external messages, move funds, merge or deploy. Staff verification remains authoritative for order/payment confirmation.

## Performance and PR evidence

Measure cold/warm harness, Oxlint, TypeScript/Vite build, API tests, Playwright and PWA durations. Record runner class, cache state and browser-install status. Optimize duplicate work/caching before replacing the current stack; do not reduce payment/order coverage to improve CI time.

Report exact commit, invariants, commands/exit codes, fixtures, provider mocks/sandbox status, Playwright flows/screenshots, property generators/seeds/bounds, skipped checks, independent review and residual risks. A screenshot or successful build is not proof of payment correctness.

## Initial status

- Commands: declared, not run for this documentation-only PR.
- CI timing, flake rate and pass rate: not measured here.
- Existing Playwright coverage: not audited in this change.
- Live staging QA: not performed.
- Property/model-check coverage: not audited; begin with idempotency and order/payment state invariants.
- Human approval remains mandatory for payment behavior, production data, migrations, merge and deployment.
