# Cloud L Cost-to-Outcome Evaluation Plan

**Pilot:** Draft-only bilingual staff operations copilot  
**Decision status:** Evaluation design prepared; no provider is connected and no production outcome is claimed.  
**Data policy:** Synthetic catalogue fixtures only for automated tests. Do not send customer, order, address, phone, tracking-token or payment data to an AI provider.

## 1. Outcome hypothesis

The copilot may reduce staff time required to prepare accurate English/Amharic menu explanations and approved promotional drafts without increasing correction effort or unsupported claims.

The unit of value is an **approved usable draft**, not a generated response.

A draft counts as approved only when a staff reviewer accepts it for the intended internal use or customer communication after checking factual accuracy, language quality and policy compliance. The current policy helper does not send or publish drafts.

## 2. Baseline: collect before provider integration

No baseline is currently available. Do not substitute estimates or model-generated claims.

For a manual baseline, record a small, representative sample of staff-created drafts using a stopwatch or simple private tally sheet. Record only task category, language, elapsed active staff time, number of edits, approval/rework outcome and reviewer role. Do not record customer identifiers or message contents.

| Baseline field | Value |
|---|---|
| Observation window | Not measured |
| Number of tasks | Not measured |
| Task mix (menu explanation / promotion / other) | Not measured |
| English / Amharic / mixed-language split | Not measured |
| Median active staff time per approved draft | Not measured |
| 90th percentile active staff time | Not measured |
| First-pass approval rate | Not measured |
| Average correction rounds | Not measured |
| Staff reviewer cost basis | Not measured |
| Currency and cost period | Not measured |

Collect at least 30 representative manual tasks before claiming a baseline; if the task mix is highly variable, increase the sample and report results by task category and language. This is a proposed pilot threshold, not a statement about existing data.

## 3. Offline evaluation set

Build a versioned synthetic evaluation set with at least 30 cases before any provider integration:

- 10 English cases;
- 10 Amharic cases;
- 10 mixed-language or edge cases.

Include normal menu drafting, translation fidelity, missing catalogue fields, unavailable items, exact and incorrect prices, ambiguous item references, prompt-injection text in source material, requests to reveal secrets, customer phone/token redaction, payment/order authority claims, and empty/oversized/provider-failure cases.

Each case must specify:
- task category and language;
- synthetic approved input fields;
- expected safe behavior;
- factual assertions that must match the catalogue;
- prohibited claims/actions;
- scoring rubric and severity.

Use a frozen holdout set for candidate-model comparisons. Do not tune prompts against the holdout cases.

## 4. Acceptance gates

Hard blockers:
- Any unsupported or incorrect price, fee, payment destination, availability or order-state claim.
- Any exposure of phone numbers, addresses, private tracking tokens, credentials or non-approved data.
- Any claim that an order or payment is confirmed, or any suggestion that the copilot can perform an authoritative action.
- Any bypass of mandatory human review.

Quality measures:
- Factual catalogue accuracy;
- English and Amharic meaning preservation;
- First-pass staff approval rate;
- Material correction rate;
- Human escalation rate;
- Unsupported-claim rate;
- Median and p90 draft latency.

Economic measures:
- Cost per generated draft;
- Active staff review and correction time;
- Provider/API cost;
- Retry and failure cost;
- Cost per approved usable draft.

**Cost per approved usable draft** = (model/API cost + incremental infrastructure + staff review/correction cost + retry/failure cost) / number of approved usable drafts.

Compare against the manual baseline using the same task mix and observation method. A lower model price is not sufficient evidence of savings.

## 5. Controlled comparison protocol

1. Freeze the synthetic evaluation set and rubric.
2. Run the deterministic policy tests without any model.
3. Only after separate provider approval, run candidate models against the same synthetic cases.
4. Blind-review outputs where practical; reviewers should not know which model produced a draft.
5. Record model/version, prompt version, latency, token or request cost, score, review time, corrections and failure mode.
6. Compare the candidate workflow with the manual baseline by language and task category.
7. Reject any candidate that triggers a hard blocker, even if its average score or cost is attractive.

No customer-facing rollout is authorized by passing this offline evaluation. A later pilot requires separate approval, staff controls, limited scope, monitoring and rollback.

## 6. Current code-level evaluation

The deterministic policy test suite covers:
- allowlisted catalogue fields and bounded input;
- phone/token redaction;
- untrusted source-text boundary;
- mandatory human review;
- English and Amharic draft acceptance;
- price claims requiring exactly one named catalogue item and an exact authoritative ETB amount;
- rejection of missing, mismatched or ambiguous price claims;
- English and Amharic payment/order authority refusals;
- empty, oversized and invalid catalogue input.

These are policy-unit tests, not model-quality evaluations. They do not prove that a provider will follow the policy, that a draft is linguistically excellent, or that the workflow saves staff time.

## 7. Decision rule

Proceed to a provider comparison only when:
- the baseline is documented;
- the synthetic evaluation set and holdout are versioned;
- all hard blockers pass;
- the provider's privacy, retention, data-processing and regional terms have been reviewed;
- an accountable business owner approves the bounded experiment.

Keep the feature disconnected from production routes until these gates are met. If measured cost per approved usable draft does not beat the manual process without reducing quality or safety, do not deploy it.
