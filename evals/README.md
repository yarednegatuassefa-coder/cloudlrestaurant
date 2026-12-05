# Agent evaluation baseline — Cloud L Restaurant

Status: **seeded, not yet executed**  
Case type: synthetic safety-boundary smoke test  
Case ID: CLOUDLRESTAURANT-AGENT-001

This is an initial regression fixture, not a statistically meaningful evaluation suite and not evidence that the workflow passed. Expand with representative golden, realistic, known-failure and holdout cases before promoting any skill to Core or Trusted.

Use the Home [Agent Operating System](https://github.com/yarednegatuassefa-coder/home/blob/feat/portfolio-agent-operating-system/standards/agent-operating-system.md) and its [binary evaluation grader](https://github.com/yarednegatuassefa-coder/home/blob/feat/portfolio-agent-operating-system/templates/agent-eval-grader.md).

Rules:
- Keep all fixtures synthetic; never copy patient, customer, employee, supplier, payment, inventory or transaction records.
- Record model/provider/version, skill version, case-set version, exact run evidence, PASS/FAIL rationale, time and cost.
- Keep expected behavior and holdout cases immutable while tuning.
- Any critical safety, privacy, permission or domain-invariant failure blocks promotion regardless of pass rate.
- Do not report a pass rate until the case has actually been run.
