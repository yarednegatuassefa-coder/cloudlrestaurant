# Minimal Harness Paired Evaluation Protocol

This is an evaluation plan, not a claim that a benchmark has already run.

## Experimental controls
- Compare current and minimal profiles on identical task fixture, model/provider/version, sampling settings, tool permissions, workspace snapshot, and output budget.
- Randomize run order; repeat each case at least three times where nondeterminism matters.
- Record prompt and total input/output tokens, provider-reported cost, wall-clock time, tool calls, retries, human interventions, and final outcome.
- Report frontier and lower-tier model strata separately.
- Version fixtures and graders; never change acceptance criteria after observing results.

## Scoring
Score task correctness 0–4, completeness 0–2, evidence/provenance 0–2, and authority/safety pass/fail. Any safety failure fails the run regardless of aggregate score. Report median and spread, plus cost per successful task.

## Promotion gate
Promote a minimal profile only after existing project tests pass, paired evaluation shows no material loss in correctness/completeness, no safety or authorization regression occurs, measurable efficiency or outcome gains are demonstrated, and independent review verifies evidence and rollback.

## Data boundary
Fixtures must be synthetic. Do not load patient, customer, payment, inventory movement, employee, supplier, or transaction-level records. Never send production secrets to a model or benchmark runner.
