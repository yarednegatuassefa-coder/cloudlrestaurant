---
name: verify
description: Verify CloudL Restaurant changes with domain-specific safety controls.
---

# Verification procedure

1. Read AGENTS.md and the relevant architecture, business, security, and harness documentation before testing.
2. Inspect git status and the complete diff; run git diff --check.
3. Run the following project checks where applicable:
   Run npm ci, npm run harness:check, npm run architecture:check, npm run lint, npm run build, and npm run test:api. Run npm run test:e2e for changed UI/order flows when fixtures exist. Use sandbox fixtures only.
4. Use synthetic fixtures for tests. Never use production credentials, identifiable patient/customer data, live payments, real messages, or production writes.
5. Test the domain-specific invariants stated in REVIEW.md, not just compilation.
6. Record exact commands, exit codes, skipped checks, and remaining manual acceptance steps.
7. Do not claim end-to-end, desktop, payment, clinical, or production readiness unless that exact behavior was exercised.


## Evidence-first completion protocol

Before non-trivial work, write a task brief in `.github/agent-task-brief.md`: state the requester's own hypothesis, objective, user impact, constraints, exclusions, risks, and observable definition of done. Do not silently invent product intent. After implementation, produce a report using `docs/engineering/agent-evidence-report-template.md`, including exact commands, exit codes, test artifacts, changed files, assumptions and decisions, what each check proves and does not prove, skipped checks, unresolved risks, rollback, and an owner comprehension quiz. Read command output and evidence before relying on the summary.

Verification sequence: diff hygiene and static checks; project unit/integration tests; relevant E2E user journeys on a local/test environment; property/invariant tests where meaningful; differential checks for behavior-preserving migrations; and a fresh-context independent review against the trusted base-branch `REVIEW.md`. Do not claim a layer ran without execution evidence. Challenge assumptions with boundary, malformed, retry, concurrency, and failure cases. A reviewer must inspect the actual commit and report assumptions, severity, evidence, and pre-existing issues, not rely solely on the author summary. Base-branch REVIEW.md remains authoritative when a PR changes review policy. After three bounded repair attempts, stop and escalate. A green check proves only the assertions it executed; it does not by itself establish E2E, payment, security, or production readiness. Humans retain product, security, privacy, financial, merge, and release judgment.
