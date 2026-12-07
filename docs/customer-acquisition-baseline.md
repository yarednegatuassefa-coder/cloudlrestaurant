# Cloud L Customer Acquisition & Order Economics Baseline

**Status:** Measurement protocol with initial production baseline captured 7 December 2026  
**Scope:** Existing Cloud L ordering, payment-verification, reservation and fulfilment workflows  
**Purpose:** Establish a trustworthy baseline before running referral, loyalty, direct-order or corporate-account experiments.

## 1. What the current application actually records

The current application is an order-request system with staff-controlled confirmation and payment verification. Do not treat a checkout submission as a confirmed order, payment or completed sale.

The order schema and staff workflow distinguish:
- Request created: `orders.created_at`, initial status `received`.
- Operational order status: `received`, `confirmed`, `preparing`, `ready_for_pickup`, `out_for_delivery`, `delivered`, `completed`, `declined`, `cancelled` (plus any later documented statuses such as clarification).
- Payment status: `unpaid`, `awaiting_transfer`, `submitted`, `paid`, `rejected`, `refunded`.
- Fulfilment mode: `pickup`, `delivery`, `dine_in`.
- ETB order amounts: subtotal, delivery fee and total.
- Customer communication preferences and order event history.
- Reservation requests have a separate lifecycle and must be reported separately from food orders.

**Authority rule:** a request is not a sale. A customer-submitted transfer reference is not settlement. Only staff verification (or a separately verified provider settlement integration) supports the `paid` state. Keep order and payment funnels separate.

## 2. Data access and privacy

- Do not paste customer names, phone numbers, delivery addresses, coordinates, special instructions, tracking tokens, payment references, staff notes or raw order rows into Home, ChatGPT prompts, analytics vendors or spreadsheets shared across the portfolio.
- Do not use the staff order-list endpoint as an analytics export: it returns customer-identifiable fields and is intentionally operational.
- The first baseline must be produced by an authorized Cloud L operator using a read-only, aggregate-only report or a manual tally from the staff interface. Do not query production or change telemetry as part of this documentation task.
- If a database report is later approved, use aggregate counts and sums only; no row-level data, free-text fields, identifiers or exact customer-level timestamps. Limit access, retain the report privately, and record the query/version and date range.
- Do not add tracking pixels, external analytics, marketing automation, CRM integrations or new customer data collection without separate review and approval.
- Use a minimum cohort threshold of 5 before reporting segmented metrics; suppress smaller cells or combine categories to prevent re-identification.

## 3. Baseline observation window

Start with the most recent **28 complete calendar days** in Africa/Addis_Ababa time. If reliable historical aggregates are unavailable, begin a prospective 14-day manual tally and label it as a new baseline. Do not silently mix historical and prospective data.

Record:
- Window start/end and timezone.
- Data source and extraction date.
- Whether counts are complete or capped by a UI/API limit.
- Exclusions (test orders, duplicates, staff-created tests, cancelled requests).
- Missing fields and known instrumentation gaps.

The staff endpoint currently returns a limited recent operational view (orders up to 14 days / 100 records; reservations up to 30 days / 100 records). It is not sufficient to claim a complete 28-day baseline unless the operator verifies completeness from an approved aggregate source.

## 4. Required baseline metrics

| Funnel / metric | Definition | Source / caveat |
|---|---|---|
| Order requests | Count of distinct valid order requests created in window | Exclude synthetic/test traffic and idempotent retries |
| Staff-confirmed orders | Count of requests reaching confirmed or a later valid fulfilment state | Define how declined/cancelled orders are excluded |
| Fulfilled orders | Count reaching delivered/completed, reported separately by pickup/delivery/dine-in | Validate status semantics with operations |
| Verified paid orders | Count with payment status `paid` and staff verification evidence | Do not infer from customer transfer claims |
| Pending payment | Count awaiting transfer/submission/verification | Operational queue, not revenue |
| Request-to-confirm rate | Confirmed orders / valid order requests | Same request cohort; report counts |
| Confirm-to-fulfil rate | Fulfilled orders / confirmed orders | Same cohort and mature enough to fulfil |
| Payment verification rate | Verified paid orders / orders requiring payment verification | Separate cash handling from transfer flows |
| Average order value | Net completed-order sales / completed orders | Use accounting-approved net amount; exclude cancelled/refunded |
| Contribution per order | Net sales less food/product cost, packaging, payment fees, delivery/fulfilment variable cost and discounts | Cannot be calculated reliably until cost inputs are approved |
| Repeat customer rate | Eligible customers with a second completed order / eligible first-order cohort | Compute inside authorized system; never export identities |
| Cancellation / decline rate | Declined or cancelled valid requests / valid requests | Report reasons only as coarse categories |
| Reservation requests | Count of valid reservation requests | Separate from order requests |
| Reservation confirmation rate | Confirmed reservations / valid reservation requests | Separate reservation funnel |
| Complaint / feedback rate | Count of complaints or feedback events / fulfilled orders | Avoid exposing free-text feedback |

Do not publish revenue or margin estimates from order requests. Use verified completed transactions and the business's accounting source of truth.

## 5. Daily operator tally

Use one row per day. Record totals only.

| Date (local) | Valid requests | Confirmed | Fulfilled | Verified paid | Cancelled / declined | Reservation requests | Reservations confirmed | Complaints | Notes on data gaps |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| | | | | | | | | | |

At the end of the window, add totals and calculate rates. If a number is unavailable, enter **Not measured** rather than estimate it.

## 6. Economics worksheet

The owner/accountant should validate these inputs before a growth test:
- Net amount received per fulfilled order, reconciled to cash/bank/payment records.
- Ingredient/product cost by item or defensible weighted average.
- Packaging cost.
- Payment processing or transfer fees, if any.
- Delivery rider/transport cost and who bears it.
- Discounts, refunds, wastage and complimentary items.
- Incremental labor/marketing spend attributable to the test.

**Contribution per order** = net collected sales − direct product cost − packaging − payment/collection fees − variable delivery/fulfilment cost − discount/refund cost.

**CAC** = approved attributable acquisition spend ÷ new customers with a first completed order. Count staff/agency cost where material. Do not divide by leads or requests.

**Repeat rate** = customers in a mature first-order cohort with a subsequent completed order within the stated period ÷ eligible customers in that cohort. Calculate inside the authorized system and export only aggregate results.

Do not scale a campaign on gross sales, request count, likes, views or AOV alone. The growth test must improve contribution or create a credible path to profitable retention without increasing cancellations, late fulfilment or complaints.

## 7. First Cloud L growth experiment: direct repeat-order path

**Do not launch until baseline and operational capacity are reviewed.**

Hypothesis: a clear, opt-in direct reorder reminder or loyalty benefit can increase completed repeat orders without excessive discounting or service deterioration.

Preparation:
1. Identify an eligible customer cohort inside Cloud L's authorized system; exclude anyone without appropriate consent.
2. Define one test group and a comparable holdout if sample size permits. If not, use a transparent before/after pilot and label confounders.
3. Approve the exact message, offer, duration, cost ceiling and opt-out mechanism.
4. Calculate contribution impact of the offer before launch.
5. Assign staff capacity for order confirmation and fulfilment.
6. Measure completed repeat orders, contribution, cancellations, complaints and opt-outs.
7. Stop if consent is unclear, payment/order confusion rises, service quality deteriorates, or contribution is negative beyond the approved test ceiling.

No messages, discounts, paid ads, customer contact or campaign activation are authorized by this plan.

## 8. Corporate/group-order discovery

Interview a small number of nearby offices and organizations before offering standing service. Ask:
- What occasions generate group food orders?
- Typical group size and ordering frequency?
- Preferred ordering lead time?
- Pickup or delivery requirements?
- Required invoice/payment process?
- What causes supplier switching?
- What reliability/service standard matters most?

Do not promise credit, fixed delivery windows, special pricing or recurring capacity until operations and finance approve the terms.

## 9. Baseline sign-off

- Observation window:
- Data source / report owner:
- Completeness verified by:
- Orders included:
- Test/duplicate exclusions:
- Verified paid total reconciled by:
- Accounting contribution inputs approved by:
- Data gaps:
- Operational bottleneck:
- Owner decision: proceed / extend baseline / fix instrumentation / stop
- Approved next experiment and spend ceiling:

**Current status:** No production data was accessed for this plan. All baseline values remain **Not measured** until an authorized Cloud L operator completes and signs off this worksheet.


## 11. Measured production baseline — 7 December 2026

**Source:** read-only aggregate SQL against the Cloud L production Neon PostgreSQL primary branch. No row-level customer, contact, address, tracking-token, payment-reference or free-text data was returned or exported. Timezone: Africa/Addis_Ababa. The 28-day window is 9 November 2026 through 6 December 2026 inclusive.

### Last 28 complete days

| Metric | Observed |
|---|---:|
| Order requests | 2 |
| Confirmed or later | 1 |
| Fulfilled (delivered/completed) | 0 |
| Staff-verified paid, any order status | 0 |
| Fulfilled and staff-verified paid | 0 |
| Declined/cancelled | 0 |
| Verified fulfilled sales | ETB 0 |
| Reservation requests | 0 |

Both requests were recorded on 23 November 2026. The dataset is too small to set a reliable conversion target, calculate CAC, or infer demand trends.

### All-time database baseline at extraction

| Metric | Observed |
|---|---:|
| Order requests | 11 |
| First request | 21 October 2026 |
| Latest request | 23 November 2026 |
| Confirmed or later | 4 |
| Fulfilled (delivered/completed) | 1 |
| Staff-verified paid, any order status | 1 |
| Fulfilled and staff-verified paid | 0 |
| Declined | 3 |
| Reservations | 0 |

### Status/payment reconciliation exception

Aggregate status/payment cross-tab shows:
- 1 `completed` order with payment status `unpaid` and payment method `cash`.
- 1 `confirmed` order with payment status `paid` and payment method `telebirr_manual`.
- 1 `confirmed` order with payment status `awaiting_transfer` and payment method `telebirr_manual`.
- The remaining requests are unpaid and in received, preparing or declined states.

This is an **owner/staff reconciliation queue**, not permission to change records. Verify the cash collection and the Telebirr settlement evidence against the source records. Do not manually mark a payment paid without the required verification, and do not edit the order history to force the dashboard to look cleaner.

### Repeat-order and acquisition conclusions

- **Repeat purchase rate:** not measurable. There are zero orders that are both fulfilled and staff-verified paid in the observed database snapshot, so there is no valid completed-customer cohort for this metric.
- **CAC:** not measurable. Attributable acquisition spend and channel attribution were not available in the production order database.
- **AOV / verified revenue:** not meaningful for the 28-day window because there were no fulfilled-and-paid orders. The all-time paid confirmed order is not fulfilled revenue.
- **Contribution margin:** not measurable from the order database alone; ingredient/product cost, packaging, delivery and variable fulfilment costs are not contained in this order ledger.
- **Reservations:** no reservation records exist in the queried table at extraction.

### Next actions — no production writes authorized

1. Authorized Cloud L operator reviews the two confirmed orders and the completed-cash/unpaid exception in the staff system.
2. Reconcile payment and fulfilment against cash/settlement evidence and accounting records; preserve original audit events.
3. Begin a prospective 14-day daily aggregate tally if the current 28-day sample is too small for operational diagnosis.
4. Record acquisition source and approved spend outside customer-level exports, using aggregate channel totals.
5. Do not launch discounts, paid acquisition or repeat-order campaigns until fulfilment and verified payment states reconcile reliably.

**Extraction note:** all-time database totals are a snapshot at 7 December 2026, not an audited financial statement. The 28-day figures are order-event counts, not unique people. Phone keys were normalized only inside the database for aggregate distinct-count calculation; no phone value or customer identity was returned. The database snapshot had no fulfilled-and-paid customer cohort, so no repeat-customer estimate is reported.
