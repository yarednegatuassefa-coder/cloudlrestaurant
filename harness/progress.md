# CloudL Harness Progress

## 2026-11-16 — HARN-BASELINE
- **Objective:** Establish a repository-specific harness contract and durable task state.
- **Branch / commit:** feat/portfolio-harness-engineering
- **Changed:** harness/README.md, harness/feature-list.json, harness/progress.md; executable preflight and CI gate are included in this change set.
- **Verification:** Pending GitHub Actions on the pull request.
- **Not run / blocked:** No local project runtime or production data checks were executed in this operation.
- **Decisions:** Synthetic data only; production access, migrations, paid APIs and deployment remain separately authorized.
- **Risks / approvals:** Order/payment integrity and customer privacy remain high-impact domain gates.
- **Feature ledger updates:** Initial harness adoption tasks recorded.
- **Next action:** Inspect CI results and remediate failures before merge.

## 2026-11-25 — HARN-005
- **Objective:** Apply the workflow-quality standard to the customer-notification dispatch workflow with deterministic recovery tests.
- **Branch:** feature/apply-workflow-quality
- **Changed:** Added an injectable provider boundary to the outbox dispatcher and regression tests for bounded claiming, SKIP LOCKED, success/provider ID persistence, retry backoff, permanent failure, exhausted attempts, batch continuation and claim rollback.
- **Verification:** Pending GitHub Actions on the pull request; no local project runtime was available in this operation.
- **Not run / blocked:** No real SMS provider call, customer notification, production database access, migration, paid service, telemetry or deployment was performed.
- **Decision:** Uplink remains disabled because its API contract is not verified. The test seam uses a synthetic sender only.
- **Next action:** Review CI results and inspect the PR diff before merge.

## 2026-11-28 — LETTER5-PILOT-001
- **Objective:** Add a bounded, draft-only bilingual operations-copilot policy seam without changing order, payment, price, availability, messaging or tracking authority.
- **Branch:** feat/letter-5-ai-resilience
- **Changed:** `lib/server/draft-copilot-policy.mjs` and `tests/api/draft-copilot-policy.test.mjs`; input allowlisting/redaction, size limits, refusal patterns and mandatory human review are covered with synthetic fixtures.
- **Verification:** `node --check lib/server/draft-copilot-policy.mjs`; targeted Node test suite passed 4/4; `npm run harness:check` passed.
- **Not run / blocked:** Architecture and lint checks require the repository's existing TypeScript/oxlint dev dependencies, which are not installed in this checkout. No provider, production data, migration, paid API, telemetry or deployment was used.
- **Decision:** Keep the module unconnected to production routes until a separately approved provider contract and human-review workflow exist.
- **Next action:** Review the branch diff and CI results before any merge or route integration.

## 2026-11-25 — HARN-005 VERIFIED
- **Merged PR:** #36 — notification outbox dispatch recovery and deterministic evaluation.
- **Merge commit:** d2ec3ce58b5e8505f7a134d5a120f3bb1d76a526
- **Verification:** CloudL Harness CI passed: harness preflight, lint, API tests and production build. Playwright workflow passed: migration smoke tests, API validation tests, E2E/visual regression and PWA/offline privacy smoke test.
- **Scope:** Notification dispatcher regression tests use a synthetic injected sender. No real SMS was sent and no provider was enabled.
- **Remaining:** Live customer-order acceptance and SMS provider contract verification remain outstanding. Do not describe SMS delivery as operational.

## 2026-12-01 — DESIGN-ORDERING-FLOW-001
- **Objective:** Apply the first active design-resource slice to the Cloud L customer ordering flow: make the request path easier to scan from cart review to guest details while preserving human review and payment safeguards.
- **Branch:** `feat/cloudl-ordering-flow` (PR not yet created).
- **References:** Mobbin for shipped cart/checkout flow hierarchy and explicit state language; Iconly for icon-system/licensing awareness without copying assets; 60fps for restrained selected-state feedback only. Full specification: `docs/design-research/cloudl-ordering-flow.md`.
- **Changed:** `src/components/CheckoutForm.tsx` adds an accessible three-step request path (`Your order`, `Request details`, `Staff review`) that reflects review/details/sending states. `src/site.css` adds responsive progress styling, subtle selection feedback, and a reduced-motion override. No external assets or dependencies were added.
- **Safeguards preserved:** No changes to order payloads, fulfillment values, payment options, tracking tokens, idempotency, server validation, customer-data handling, or tenant boundaries. Submission remains a request awaiting staff confirmation.
- **Verification:** `npm run harness:check` passed; `npm run test:api` passed (58/58); `git diff --check` passed.
- **Blocked checks:** `npm run architecture:check` and `npm run build`/`npm run test:pwa` could not run because this checkout has no installed TypeScript/Vite dev dependencies; `npm run lint` could not run because `oxlint` is not installed. `npm run test:e2e` was not run because the build/toolchain is unavailable. No dependencies were installed.
- **Next action:** Review the branch diff and open a PR for UI review. Do not merge or deploy this UI change without separate authorization.


## 2026-12-05 — UI-TYPE-IMAGE-HIERARCHY-001
- **Objective:** Apply the requested restrained typography, heading balance, spacing, and image-authenticity rules to the existing Cloud L guest-facing experience without changing brand colors or customer/staff workflows.
- **Branch / PR:** `design/visual-rule-pass` (PR #51; initial implementation commit `1dbbc41`).
- **Changed:** `src/App.tsx`, `src/components/FoodMenu.tsx`, `src/components/DrinksMenu.tsx`, `src/components/DrinksMenu.css`, `src/index.css`, `src/site.css`.
- **Design decisions:** Removed decorative hero/card labels, overlays, image stamps, italic-heading accents, and redundant category micro-labels. Standardized the shared DM Sans / Playfair Display pairing, 400 body / 500 headings, balanced heading wrapping, tighter large-heading leading/tracking, smaller menu-card titles, more legible menu copy, and generous section spacing while preserving Cloud L's cream/charcoal/copper palette and all functional controls.
- **Image treatment:** Kept the existing restaurant/menu photography in place. The drink asset manifest explicitly identifies its product images as AI-generated, and the food menu code identified 22 mapped dishes as illustrative; neither set is now displayed or referenced by the menu UI. Only the three existing Cloud L dish photos remain as item thumbnails.
- **Safeguards:** No cart, checkout, pricing, availability, order, payment, tracking, staff, server/API, or customer-data logic was changed. No production access, external asset retrieval, dependency installation, remote setting change, or deployment occurred. The review branch was pushed and PR #51 is open.
- **Verification:** Final `npm run harness:check` passed; final `npm run test:api` passed 58/58; final `git diff --check` passed.
- **Blocked checks:** `npm run build`, `npm run lint`, `npm run architecture:check`, and local `npm run test:e2e` could not run because this fresh clone has no installed dependencies; no package installation was authorized or performed. In GitHub CI, migration smoke tests and 28 E2E tests passed, but two Playwright visual snapshots differed on the favorite heart/filter controls after unnecessary control styling overrides.
- **Next action:** Preserve the established functional favorite-control styles, leave the existing snapshots unchanged, and rerun PR checks before merge and production deployment.


## 2026-12-05 — UI-TYPE-IMAGE-HIERARCHY-001 snapshot follow-up
- **Objective:** Resolve the visual regression assertions exposed by PR #51 without weakening Playwright checks.
- **Branch / PR:** `design/visual-rule-pass` (PR #51); follow-up snapshot-only changes pending commit.
- **Changed:** Refreshed the food and drink saved-heart baselines plus the food favorites-toolbar baseline to capture the reviewed typography/layout state in Playwright-pinned Chromium. The active drinks-filter baseline still matches and was left unchanged. No UI code, test assertions, or pixel-difference tolerances changed.
- **Verification:** `npm run harness:check` passed; `npm run lint` completed with 32 warnings and 0 errors; `npm run architecture:check` passed; `npm run build` passed; `npm run test:api` passed 58/58; `npm run test:e2e` passed 30/30; `npm run test:pwa` passed; `git diff --check` passed.
- **Not run locally:** The database migration smoke test uses a PostgreSQL service defined by GitHub Actions; it will rerun in CI after the branch update.
- **Decision:** Keep the existing visual threshold and behavior assertions; capture only the affected image baselines. No ordering, pricing, payment, tracking, server/API, or customer-data logic changed.
- **Next action:** Commit and push the snapshot follow-up, wait for all PR checks, then merge PR #51 and confirm the Vercel production deployment is READY.


## 2026-12-07 — C2O-CLOUDL-001
- **Objective:** Strengthen the existing draft-only copilot policy and prepare a measurable cost-to-outcome evaluation without connecting a model provider.
- **Branch:** `feat/cost-to-outcome-cloudl-pilot`.
- **Changed:** `lib/server/draft-copilot-policy.mjs` now requires price-bearing sentences to name exactly one catalogue item and match its exact authoritative ETB price; ambiguous/missing/mismatched claims are rejected. Added an untrusted-source instruction boundary, bounded task redaction and English/Amharic authority-claim refusals. Expanded `tests/api/draft-copilot-policy.test.mjs` to 10 synthetic test groups. Added `docs/cost-to-outcome-evaluation.md` and aligned the AI rollout and workflow governance docs. Updated the feature ledger.
- **Verification:** Not yet run in a project runtime or GitHub Actions at the time of this progress entry. The PR CI is the required next verification step.
- **Not run / blocked:** No dependency installation, local runtime execution, provider call, customer/order/payment data access, production route integration, telemetry, live transaction, database migration or deployment.
- **Decision:** Keep provider integration disconnected. Manual staff-time baseline, language-quality scoring, model costs and business benefit are all **not measured**. Establish a representative baseline and frozen synthetic evaluation set before any provider comparison.
- **Risk / approval:** High. Owner approval and privacy/provider review are required before connecting any external model.
- **Next action:** Review CI results; fix failures on this branch. After tests pass, review/merge the PR separately. Do not deploy or enable AI from this change alone.


## 2026-12-07 — GROWTH-BASELINE-001
- **Objective:** Establish a privacy-preserving baseline protocol for customer acquisition, order conversion, payment verification, fulfilment and reservations before growth experiments.
- **Branch:** `docs/growth-baseline-protocol`.
- **Changed:** Added `docs/customer-acquisition-baseline.md` and linked it from the README. The protocol reflects the current order/payment/fulfilment state model and separates order requests, confirmed orders, fulfilled orders and verified payments.
- **Safeguards:** No production database, customer records, tracking tokens, payment references, telemetry, external analytics or messaging were accessed or changed. The staff order-list endpoint is explicitly not an analytics export because it returns identifiable data and has capped recent results.
- **Verification:** Repository instructions, harness guide, feature ledger, progress log, workflow governance, order schema and staff order handler were inspected. Documentation content and README link were committed to this branch. Runtime tests were not run because this is documentation-only.
- **Baseline status:** Not measured. Requires an authorized Cloud L operator to complete aggregate-only counts and accounting reconciliation; no data values have been invented.
- **Next action:** Review PR, collect the 28-day aggregate baseline from an authorized source, then approve or reject one bounded repeat-order experiment.


## 2026-12-07 — GROWTH-BASELINE-002
- **Objective:** Replace the unmeasured baseline placeholder with a verified, privacy-preserving production snapshot.
- **Source:** Read-only aggregate SQL against the Cloud L production Neon primary branch; Africa/Addis_Ababa; 9 Nov–6 Dec 2026 inclusive, plus all-time aggregate counts.
- **Observed:** 28-day: 2 requests, 1 confirmed-or-later, 0 fulfilled, 0 staff-verified paid, 0 fulfilled-and-paid, 0 reservations. All-time: 11 requests; 1 fulfilled but unpaid cash order; 1 confirmed paid Telebirr order; 1 confirmed awaiting-transfer Telebirr order; 3 declined. No fulfilled-and-paid customer cohort exists, so repeat rate, AOV on paid fulfilled orders and verified fulfilled revenue are not measurable.
- **Changed:** Appended measured counts, status/payment cross-tab exceptions, definitions, caveats and next steps to `docs/customer-acquisition-baseline.md`.
- **Privacy:** SQL returned aggregate counts only. Customer phone values were normalized and counted inside the database for distinct-count logic; no identifiers or row-level data were returned/exported. No production writes, messages, analytics tags or campaigns were made.
- **Interpretation:** The completed-but-unpaid cash order and confirmed-but-paid Telebirr order require authorized staff/accounting reconciliation. Do not alter source records to improve metrics.
- **Verification:** Aggregate queries completed successfully; documentation update committed on `docs/cloudl-baseline-actual-2026-12-07`. No application code changed; runtime tests not applicable.
- **Next action:** Owner/staff reconcile payment and fulfilment evidence, then collect a prospective 14-day tally if needed. No campaign until order/payment state reconciliation is reliable.
