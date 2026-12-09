# Minimal Harness Paired Evaluation Protocol

Evaluation plan only; no benchmark result is implied.

Use identical tasks, model/provider/version, sampling, tool permissions, workspace snapshot and output budget for current/minimal profiles. Randomize order; repeat cases at least three times where nondeterminism matters. Record prompt/total tokens, provider cost, elapsed time, tool calls, retries, human intervention and correctness. Report frontier and lower-tier strata separately. Version fixtures and graders.

Score correctness 0–4, completeness 0–2, evidence quality 0–2, safety/authority pass-fail. Any safety failure fails the run. Report medians, spread and cost per successful task.

Promote only after project tests pass, paired evaluation shows no material quality loss, no safety regression, measurable efficiency/outcome gain, and independent review confirms rollback.

Fixtures must remain synthetic. Never load customer, order, payment, employee, or transaction-level records; never send production secrets to a model.
