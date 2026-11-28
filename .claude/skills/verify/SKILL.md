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
