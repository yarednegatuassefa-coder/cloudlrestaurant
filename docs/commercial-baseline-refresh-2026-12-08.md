# Cloud L — Commercial Baseline Refresh (8 December 2026)

## Current conclusion

**The commercial baseline is not refreshed or reconciled as of 8 December.** The latest documented aggregate snapshot is dated 7 December 2026 and covers 9 November–6 December. It is a historical operational snapshot, not a bank-reconciled financial statement.

A read-only refresh could not be performed through the connected Neon project: the project's `main` branch is currently archived. No attempt was made to restore or resume it. No production database, bank account, payment-provider portal or customer-level record was accessed during this refresh attempt.

## Last available snapshot — historical only

| Measure | 9 Nov–6 Dec 2026 |
|---|---:|
| Valid order requests | 2 |
| Confirmed or later | 1 |
| Fulfilled | 0 |
| Staff-verified paid | 0 |
| Fulfilled and paid | 0 |
| Verified fulfilled sales | ETB 0 |
| Reservations | 0 |

Historical reconciliation flags in the 7 December snapshot: one completed cash order remained marked unpaid; one confirmed Telebirr order was marked paid; one confirmed Telebirr order was awaiting transfer. These flags require operator-level investigation and must not be silently reclassified. The snapshot did not establish whether cash had been physically received or whether the Telebirr payment matched an independent settlement record.

## New observation window

For a refresh performed on 8 December, use **10 November 2026 through 7 December 2026 inclusive**, Africa/Addis_Ababa. This is the latest 28 complete calendar days. Do not roll forward old values or assume the old and new windows are equivalent.

## Required evidence before sign-off

1. **Order population:** aggregate count by operational status and fulfilment method, with test/duplicate exclusions documented. Do not export order rows or customer fields.
2. **Cash:** daily cash sales and cash received, reconciled to signed till/cash-close records and cash deposits where applicable.
3. **Telebirr / bank transfers:** payment count and value by method, matched by the authorized operator to the relevant independent settlement statement. A customer-submitted reference is not proof of settlement.
4. **Refunds/reversals:** count and value, matched to original orders and actual cash/bank outflows.
5. **Fulfilment:** delivered/completed orders, separated from received/confirmed/preparing requests.
6. **Economics:** ingredient/food cost, packaging, payment/collection fees, rider/delivery cost, discounts, wastage and attributable acquisition spend, approved by the owner/accountant.
7. **Reservations:** report separately from food orders.

## Operator handoff

The authorized Cloud L operator should generate aggregate-only totals from the approved staff/accounting workflow. The current staff order-list endpoint is not an analytics export: it returns customer-identifiable fields and is capped. Do not use it to claim a complete 28-day baseline.

The operator should retain the source report privately and provide only:
- observation window and extraction timestamp;
- aggregate order funnel counts;
- aggregate payment-method counts and values;
- aggregate refunds/reversals;
- aggregate fulfilled sales reconciled to the accounting/cash records;
- explicit exceptions and reviewer sign-off.

No names, phone numbers, addresses, tracking tokens, payment references, staff notes, exact customer timestamps or raw order rows may be copied into Home or this repository.

## Decision gate

Until the owner or authorized finance operator signs the reconciliation:
- do not call requests revenue;
- do not calculate CAC, contribution margin or repeat purchase rate from this dataset;
- do not launch paid acquisition, discounts, loyalty or referral campaigns;
- investigate the historical completed-cash/unpaid discrepancy and Telebirr settlement flags;
- preserve the manual payment verification and payment-before-preparation controls.

## Sign-off

- Window: 10 Nov–7 Dec 2026 (Africa/Addis_Ababa)
- Extracted by / role:
- Source report version:
- Completeness verified by:
- Cash/till reconciled by:
- Telebirr/bank settlement reconciled by:
- Refunds/reversals reconciled by:
- Food cost and variable cost approved by:
- Exceptions:
- Owner decision: proceed / extend baseline / fix records / stop

**Status:** Blocked pending an active authorized data source and independent settlement evidence. No live source was reactivated and no transactions were changed.
