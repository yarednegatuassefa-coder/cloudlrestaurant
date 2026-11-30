# Agent decision and evidence report

## Intent and outcome
- Original hypothesis / task brief:
- Actual problem addressed:
- Definition of done:
- Outcome: met / partial / not met

## Decisions and assumptions
| Decision | Alternatives | Evidence / rationale | Human confirmation? |
|---|---|---|---|

## Change inventory
- Commit SHA:
- Files changed and why:
- Data/API/schema/permission changes:
- User-visible behavior:

## Verification evidence
| Check / command | Exit status | Artifact / log / screenshot | What it proves | What it does not prove |
|---|---:|---|---|---|

Distinguish unit, integration, E2E, property/invariant, differential, accessibility and manual checks. Call a test E2E only if it exercised a real user journey against a running test instance.

## Independent review
- Fresh context separate from authoring: yes / no
- Trusted REVIEW.md base commit SHA:
- Findings with severity and reproducible evidence:
- Disposition:

## Blind spots and residual risk
- Untested paths / skipped checks:
- Remaining uncertainty:
- Rollback / recovery:

## Owner comprehension check
1. Most consequential behavior/invariant changed?
2. Most plausible failure not covered by green checks?
3. First evidence to inspect after regression?

## Human decision record
- Required domain approvals and approver:
- Merge approval:
- Production release approval:

A report is not approval. A passing check proves only the assertions executed.


## Base-branch refresh rule
When the target branch advances, record the exact new base commit and re-run the trusted-policy, diff-hygiene, and project verification workflows before merging. A previously passing check against an older base does not validate the updated merge candidate.
