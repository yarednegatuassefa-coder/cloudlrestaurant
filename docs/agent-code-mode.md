# Agent Code-Mode Architecture — Cloud L Restaurant

Status: architecture target; no claim that a general-purpose code-mode agent runtime is already deployed.

## Workflow boundary
Use the Home portfolio [Code-Mode Agent Engineering Standard](https://github.com/yarednegatuassefa-coder/home/blob/main/standards/code-mode-agent-engineering.md). Preserve the existing Vite/Node API, PostgreSQL model, staff authorization, Railway OSRM gateway and current deployment boundaries.

## Apply the pattern
- Keep order validation, price calculation, menu availability, delivery-zone matching, fee calculation, idempotency, routing and payment-state transitions in deterministic server code.
- For an agentic operations workflow, discover only the relevant tools (orders, menu, delivery routing, reporting); do not preload every API schema.
- Aggregate order/delivery analytics server-side and return only bounded counts, trends and redacted samples.
- Poll route/deployment/order workflows in bounded code loops with deadlines, backoff, cancellation and correlation IDs.
- Reusable skills may explain approved operational workflows but must not become an alternate path around the API.

## Privacy and safety
- Customer phone numbers, addresses, order notes, private tracking tokens and payment details are restricted data.
- Never expose raw customer addresses or tracking tokens to a model. Use a protected location token or approved coarse geography for analysis.
- The server remains authoritative for price, order state, delivery fees and staff permissions.
- A submitted order is not proof of confirmed payment. Staff confirmation gates remain unchanged.

## Verification
Test unauthorized tool denial, delivery-zone boundary cases, idempotent order creation, private tracking-token handling, redaction, bounded output and retry safety. Do not use production customer/order data for tests.


## First implementation slice — staff read-only tool registry

**Status:** Code, contract tests and CI verification passed. This is not a deployed LLM, agent runtime, or autonomous team.

The authenticated \`/api/admin/agent-tools\` endpoint now supports progressive discovery and explicit invocation of a small allowlist:

- \`menu.unavailable_items\` — bounded menu item IDs only.
- \`orders.queue_summary\` — 14-day order counts by status and fulfillment.
- \`reservations.upcoming_summary\` — 30-day upcoming reservation counts by status.
- \`delivery.coverage_summary\` — 14-day delivery counts by status and whether a pin was selected, without returning addresses or coordinates.

The three new operational tools execute fixed aggregate SQL and return bounded counts. They do not accept arbitrary SQL, filters, row identifiers or tool arguments. The endpoint requires the existing staff session for both discovery and invocation. Every tool is read-only; no customer messaging, order transition, payment verification, reservation update, stock change or financial action is available.

This provides a narrow, auditable tool surface for future specialist agents. A model provider, orchestration runtime, staff UI, scheduled run, external data transfer and autonomous action are deliberately not connected. CI evidence: 106/106 API tests, production build, Android bundle/typecheck, 31 Playwright E2E tests, migration smoke test, PWA smoke test, architecture and governance checks all passed on PR #77 commit `fb888194133d291e79e79b6ecc564bcd29334c19`. Confidential aggregate metrics remain staff-only.
