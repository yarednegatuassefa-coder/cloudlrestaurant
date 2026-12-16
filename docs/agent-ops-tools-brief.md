# Cloud L — Read-only operational agent tools

## Requester's hypothesis
A bounded, staff-authenticated tool gateway with aggregate-only operations data can provide useful context to future specialist agents without exposing customer records or granting operational write authority.

## Objective and affected users
Prepare Cloud L's existing code-mode tool gateway for future staff operations research and reporting. The first users are authenticated Cloud L managers/staff and, later, a separately approved internal agent runtime.

## Observable definition of done
- Tool discovery lists only explicitly approved read-only tools.
- Existing unavailable-menu tool remains available.
- New tools provide bounded aggregate summaries for order queue, upcoming reservations, and delivery-coordinate coverage.
- No tool returns customer names, phone numbers, addresses, order items, tracking tokens, payment references, exact delivery coordinates, or staff notes.
- SQL is fixed and parameter-free; output size and time windows are bounded.
- Automated tests verify authentication gates, registry allowlisting, aggregate-only SQL, and absence of sensitive fields.
- Documentation clearly states this is tool infrastructure, not a deployed LLM or autonomous agent team.

## Constraints
- Existing staff session authorization remains mandatory.
- Use deterministic SQL aggregation and fixed queries; no user-controlled SQL or dynamic table/column selection.
- Read-only only. No order status changes, payment verification, customer contact, reservation updates, stock changes, or staff actions.
- No external model/provider, paid API, telemetry, production database access, production data export, migration, deployment, or new dependency.
- Use the existing PostgreSQL pool and current server architecture.
- Keep each returned result bounded and aggregate-only.

## Explicitly out of scope
- Connecting Claude, OpenAI, Anthropic, Gemini, Nemotron, or any external model.
- Adding a general-purpose agent runtime, autonomous task loops, schedules, or model-to-tool calls.
- Exposing row-level orders, reservations, customer details, payment records, addresses, coordinates, or internal notes.
- Changing staff authentication/RBAC or production data schemas.
- Customer-facing AI or automatic customer messaging.

## Risks and unknowns
- Aggregate query performance against production data is not measured here; indexes and fixed time windows must remain explicit.
- Existing staff authentication is a shared session model, not a granular per-role permission system.
- An aggregate-only response still contains confidential business metrics and must remain staff-authenticated.
- Future model integration would require separate data-flow, privacy, provider, evaluation, and owner approval.

## Human decision gates
- Any external model/provider connection, model cost, raw customer/order data access, staff write permission, production access, telemetry, deployment, or publication requires separate explicit approval.
- Human owner retains all operational, financial and release authority.

## Rollback / recovery
Remove the added registry entries and tool modules; existing `menu.unavailable_items` behavior remains unchanged. No schema migration or persisted state is introduced.
