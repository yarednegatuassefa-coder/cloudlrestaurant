# Project Tech Credit Register

This register records material work deliberately deferred because a future model, agent or tool may make it materially cheaper or better. The portfolio standard is authoritative: [Tech Credit Standard](https://github.com/yarednegatuassefa-coder/home/blob/main/standards/tech-credit.md).

A deferral is not approved merely because a capability is difficult or unfinished. Record the minimum useful work delivered now, the cost of waiting, a fallback, and an evidence-based reassessment trigger. Never use this register to defer security, financial correctness, safety, legal obligations or essential customer learning.

## CL-TC-001 — General-purpose staff operations agent runtime

- **ID / date:** CL-TC-001 / 2026-12-18
- **Capability deferred and scope boundary:** Defer connecting a general-purpose model/provider and deploying a multi-step staff operations agent. This does not defer the verified staff-authenticated, read-only aggregate tool registry or staff operational workflows.
- **Why it is safe to defer:** The existing tool registry exposes bounded fixed-SQL aggregates only and is not connected to a model runtime. Current operations can continue through the existing staff interface; no model is required for order, reservation or delivery integrity.
- **Expected model/tool improvement and the specific work it simplifies:** Better tool selection, planning, recovery and structured reasoning may lower orchestration and supervision costs for multi-step staff tasks. This must be demonstrated, not presumed.
- **Thin slice delivered now:** Retain the authenticated allowlist and aggregate-only tools: order queue summary, upcoming reservation summary, delivery coverage summary and unavailable menu items. No write tools or customer-level fields.
- **Dependencies and essential data to capture now:** Synthetic task scenarios, expected outputs, authorization boundaries, tool-call traces, failure cases and human-review time. Continue minimizing customer data; no names, phone numbers, addresses, notes, tracking tokens, payment references or exact coordinates in agent tool output.
- **Cost of waiting:** Low while staff can use existing workflows and read-only summaries. Potential loss is limited to automation efficiency; customer service, revenue workflows and data capture remain available.
- **Risk rating and fallback:** Medium-high if expanded carelessly. Fallback is the current staff UI and read-only tools. No agent may confirm orders, settle payments, issue refunds, message customers or change operational records without explicit authorized workflow controls.
- **Owner:** Cloud L product owner / authorized operations lead.
- **Reassessment date or measurable trigger:** 2027-03-18, after a synthetic-only multi-step operations evaluation measures task success, unauthorized-action resistance, recovery, latency and human verification burden.
- **Decision:** Defer provider/runtime integration; build the evaluation and preserve the bounded tool surface now.
- **Evidence and assumptions:** `harness/progress.md` entry CLOUDL-AGENT-TOOLS-001 VERIFIED (2026-12-17) records seven passing workflows, API tests 106/106 and Playwright 31 tests. It explicitly states no model/agent runtime is deployed, no provider is connected and no production staff workflow has invoked the tools.

## Build-now boundaries

- Preserve order-state integrity, payment verification/settlement, customer privacy, staff authorization, idempotency and reliable customer-facing ordering/reservation flows. A model must never be treated as payment confirmation or as authority to mutate business records.
- Physical Android tablet QA, signed Android build, publisher identity confirmation and store-readiness review remain release gates; they are not model-dependent deferrals.

## Entry template

- **ID / date:**
- **Capability deferred and scope boundary:**
- **Why it is safe to defer:**
- **Expected model/tool improvement and the specific work it simplifies:**
- **Thin slice delivered now:**
- **Dependencies and essential data to capture now:**
- **Cost of waiting:** revenue / customers / learning / reliability / security / compliance / maintenance
- **Risk rating and fallback:**
- **Owner:**
- **Reassessment date or measurable trigger:**
- **Decision:** defer / build now / thin-slice / cancel
- **Evidence and assumptions:**

## Reassessment

Record actual model/tool performance on a representative task, quality, autonomy, human verification burden, failure recovery and total cost. Re-decide: build now, continue with fresh evidence and a new date, thin-slice, or cancel. Do not roll forward without new evidence.
