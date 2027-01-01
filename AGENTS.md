# CloudLrestaurant Agent Instructions

## Shared skills and portfolio standards
Home is the portfolio coordination repository, not a source-code monorepo. Its shared skills and standards are available at:
- [Home repository guide](https://github.com/yarednegatuassefa-coder/home/blob/main/README.md)
- [Home agent instructions](https://github.com/yarednegatuassefa-coder/home/blob/main/AGENTS.md)
- [Shared skill catalog and routing](https://github.com/yarednegatuassefa-coder/home/blob/main/skills/README.md)
- [Portfolio map and instruction precedence](https://github.com/yarednegatuassefa-coder/home/blob/main/architecture/portfolio-map.md)
- [Portfolio Brand Visual Production Standard](https://github.com/yarednegatuassefa-coder/home/blob/main/standards/brand-visual-production.md)
- [Cloud L brand visual production guide](docs/brand-visual-production.md)

For public-facing flyers, campaign graphics, social media creatives and promotional material, follow the two brand-visual documents above. Preserve the official Cloud L logo and use verified menu/catalogue details. AI-generated food imagery must not be presented as actual menu photography.

Before a task that matches a specialized workflow, consult the Home skill catalog and read the relevant skill and integration guidance. Examples: substantial UI/UX work or demos → portfolio design research and the matching design/demo skill; schema, data-model, or migration work → portfolio database architecture; an explicitly requested security audit → portfolio security-audit guidance and its upstream audit workflow; SEO/GEO → portfolio SEO; maps or delivery-zone analysis → portfolio geospatial; documentation/code review/project planning/social content → the matching Home skill; research-led media or video → Research-to-Video, Animated Shorts, or Motion Studio only when that deliverable is requested. The Home catalog is the source of truth for the full, current collection.

Use only the skill or skills relevant to the requested deliverable; do not chain or execute every skill just because it is available. CloudLrestaurant's own instructions and requirements take precedence over Home guidance when project-specific details differ.

## Harness lifecycle
Before substantial work, read `harness/README.md`, `harness/feature-list.json` and the latest `harness/progress.md` entry. Run `npm run harness:check` before project tests. Record acceptance evidence and handoff state before closing a task.

## CloudLrestaurant safeguards
Preserve authentication, server-side authorization, database permissions, tenant isolation, order-state integrity, payment handling, customer privacy, and idempotency. Treat orders, payments, customer records, and operational data as sensitive. Never treat a customer order request as confirmed payment or a confirmed order without the required staff-side verification. Do not use production data or apply live migrations as part of a skill workflow without explicit authorization.

Skill availability does not authorize tool/dependency installation, paid API or model use, external account connections, production access, migrations, deployment, or publication. Obtain separate explicit authorization before any such cost-incurring or externally consequential action. Do not copy the Home skill collection into this repository; follow its catalog and load only relevant workflows when needed.


## Workflow quality and evaluation
Follow the portfolio [Workflow Quality and Evaluation Standard](https://github.com/yarednegatuassefa-coder/home/blob/main/standards/workflow-quality.md) and this repository's [workflow governance plan](docs/workflow-governance.md) when creating or changing repeated/agent-assisted workflows. Require order/payment invariants, trajectory and outcome tests, idempotency, safe recovery, and human approval at consequential boundaries. Do not enable telemetry or expose customer/order/payment data without separate approval.

## Code-mode agent architecture
For any AI/tool orchestration task, consult the portfolio [Code-Mode Agent Engineering Standard](https://github.com/yarednegatuassefa-coder/home/blob/main/standards/code-mode-agent-engineering.md), [Portfolio Code-Mode skill](https://github.com/yarednegatuassefa-coder/home/blob/main/skills/portfolio-code-mode/SKILL.md), and this repository's `docs/agent-code-mode.md`. This guidance does not grant production access, external model use, patient/customer data transfer, writes, deployment or other approvals. Project-specific safeguards above remain authoritative.


## Emil Kowalski design-engineering skills

For interface and interaction work, use the upstream [Emil Kowalski skills](https://github.com/emilkowalski/skills) through the shared Home skill installation. The Home catalog is the portfolio routing reference: https://github.com/yarednegatuassefa-coder/home/blob/main/skills/README.md.

Apply only the skill that matches the task; do not invoke the entire collection by default. This is a customer ordering and staff-operations web app. Prioritize fast menu discovery, cart/checkout clarity, order-state comprehension, mobile touch ergonomics, and resilient loading/error states. Keep ordering, payment status, and staff actions unambiguous; motion must never imply payment or order confirmation that the server has not established.

- **Design baseline:** consult `emil-design-eng` for relevant UI/animation decisions; preserve the product's existing design tokens and component conventions.
- **Build motion:** use `animate` for requested motion, `choreograph` for coordinated sequences, and `gestures` / `animate-expo` only when the product actually has gesture or Expo-native interactions.
- **Audit and repair:** use `review-animations` for changed motion, `improve-animations` for a codebase-wide motion audit and plans, `animation-performance` for dropped frames, and `remove-animations` when motion is unnecessary.
- **Responsive/mobile QA:** use `mobile-native` for mobile-web behavior and `break-ui` for worst-case content and layout stress tests.
- **Architecture and exploration:** use `pick-ui-library` before adding a UI dependency; use `prototype` when comparing interaction concepts; use `apple-design` only when its platform principles fit the product.
- **Learning and routing:** use `ask-emil` when the right design skill or sequence is unclear; use `learn-taste` at the end of a design session to capture approved corrections as durable project rules. Use `ask-sonner` only if this project uses Sonner.

**Quality gates:** motion must have a user-facing purpose, respect frequency and performance budgets, support `prefers-reduced-motion`, and avoid animating high-frequency or information-dense workflows. Prefer no animation over decorative motion. Keep keyboard and primary operational flows immediate. Reuse existing tokens and dependencies; do not add a library or alter the visual system without task scope and approval. Validate desktop/mobile, keyboard/focus, reduced-motion, loading/empty/error states, and long/unusual content as applicable.

These skills do not override this repository's domain, security, privacy, accessibility, financial, clinical, or release safeguards. Skill availability is not authorization to install dependencies, call paid services, access production data, publish, or deploy.


## Portfolio Tech Credit
Apply the portfolio [Tech Credit Standard](https://github.com/yarednegatuassefa-coder/home/blob/main/standards/tech-credit.md) and maintain this project's [Tech Credit register](docs/tech-credit-register.md) for material deferrals. Do not defer ordering/payment integrity, tenant isolation, customer privacy, reliability, essential transaction/event capture or customer validation. Defer only optional complexity with an owner, cost-of-waiting assessment, fallback and reassessment trigger.

## Architecture quality
Follow the portfolio [Architecture Quality Standard](https://github.com/yarednegatuassefa-coder/home/blob/main/standards/architecture-quality.md) and [Portfolio Architecture Quality skill](https://github.com/yarednegatuassefa-coder/home/blob/main/skills/portfolio-architecture-quality/SKILL.md). Run `npm run architecture:check` for JavaScript/TypeScript changes. Review touched interfaces for leaked fields and shallow/pass-through modules; the static checker cannot decide those semantic questions. Structural fixes must explain the evidence, design decision, rejected alternative, compatibility impact and verification. Do not suppress findings with blanket exclusions or arbitrary allowlists. Use `deslop-please` only in actual Rust/Cargo repositories.


## Portfolio agent operating system

- Apply the portfolio [Agent-Team Operating Model](https://github.com/yarednegatuassefa-coder/home/blob/agent-team-portfolio-operating-model/architecture/portfolio-agent-team-operating-model.md) for bounded parallel work and independent verification. Cloud L's specialist lanes are customer journey, restaurant operations, commerce/payment architecture, reliability/security and English/Amharic QA. Keep order/payment authority, customer privacy, tenant isolation and staff approvals local to this project.
- Apply the portfolio [Agent Operating System](https://github.com/yarednegatuassefa-coder/home/blob/main/standards/agent-operating-system.md) to substantial and repeated agent workflows, alongside this repository's domain rules and [Workflow Governance](docs/workflow-governance.md).
- Use the Home task-brief, skill, evaluation-grader and session-handoff templates. Read this repository's authoritative requirements and current harness/progress state before acting; do not create duplicate memory or override project source-of-truth documents.
- Convert repeated, corrected workflows into narrow skills. Keep synthetic evaluation fixtures labelled and separate from real outcomes. Do not claim evaluation success until the cases are actually run and independently reviewed.
- Use isolated branches/worktrees for independent parallel tasks. No agent may bypass this repository's privacy, financial, clinical, learning-integrity, workspace-isolation, release or human-approval boundaries.
- Record decisions, verification evidence, unresolved gaps and next actions in the repository's existing durable project records.


## Experimental workflow skill
- Use .agents/skills/payment-settlement-verification/SKILL.md for payment verification and fulfilment-state questions. This skill is experimental and adds no permissions.
- Its synthetic evaluation baseline is in evals/skills/payment-settlement-verification; cases 006–010 are held out and not yet executed.
- Payment state, server authority, idempotency and staff approval remain mandatory.

## C++ 3D Styles video workflow

For an explicitly requested cinematic brand film, procedural 3D scene or C++-generated video, follow [the Cloud L C++ 3D Styles integration guide](docs/cpp-3d-styles-integration.md). Read the upstream [630-style repository](https://github.com/petergpt/cpp-3d-styles), especially its `AGENTS.md` and `skills/code-to-video-cpp/SKILL.md`, plus the portfolio [C++ visual production standard](https://github.com/yarednegatuassefa-coder/home/blob/feat/portfolio-cpp-visual-engine-standard/standards/portfolio-code-driven-visual-production.md).

This workflow is for videos and moving scenes only. It does not replace authentic food photography, approved menu assets, the protected Cloud L logo, or the normal web UI stack. All existing brand, catalogue, payment, order-state, privacy, owner-approval and release safeguards remain controlling. No production or publication action is authorized by the availability of this workflow.


## Portfolio constraint-driven operating model
Follow the shared [Portfolio Constraint-Driven Operating Model](https://github.com/yarednegatuassefa-coder/home/blob/main/standards/constraint-driven-operating-model.md). Apply constraint-driven prioritization across ordering, payment, settlement, and fulfillment. Preserve payment/order invariants, idempotency, customer privacy, tenant isolation, and staff verification. Treat reliability as a hypothesis to measure, not an assumed diagnosis. Before substantial work, state the outcome, evidenced constraint, exploration/exploitation mode, smallest next action, success criteria, and required approvals. Record evidence and unresolved risks in this repository's existing durable project records. This standard supplements and never overrides the safeguards above.

## Portfolio research and recursive improvement
Follow the shared [Portfolio Research and Recursive Improvement Engineering Standard](https://github.com/yarednegatuassefa-coder/home/blob/main/standards/recursive-research-engineering.md) and use the [research experiment record](https://github.com/yarednegatuassefa-coder/home/blob/main/templates/research-experiment.md). Prioritize measurable checkout completion, order-state reliability, payment reconciliation, menu availability and fulfillment. Define denominators and cohorts before optimizing conversion or latency. Use synthetic fixtures and approved aggregate metrics only; never send customer/order/payment records, addresses, private tracking tokens or secrets to external agents. Preserve idempotency, payment/order invariants, tenant isolation and staff verification.


## Design engineering
Follow the portfolio [Design Engineering Standard](https://github.com/yarednegatuassefa-coder/home/blob/main/standards/portfolio-design-engineering.md) and this project's [design engineering contract](docs/design-engineering.md). Use the shared [Portfolio Design Engineering skill](https://github.com/yarednegatuassefa-coder/home/blob/main/skills/portfolio-design-engineering/SKILL.md) for substantial interface work. Audit the actual UI first, use existing components/design tokens, choose upstream skills selectively, and verify browser/device behavior, accessibility, reduced motion, failure states and performance. Do not install every listed tool or add runtime dependencies without a demonstrated need and license/performance review. Project-specific privacy, financial, payment, clinical, scientific, security and release rules remain controlling.
