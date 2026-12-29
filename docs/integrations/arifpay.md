# ArifPay Integration — Cloud L

## Status

Preparation only. No live payment requests are enabled and no production credentials are stored in this repository.

## Existing application constraints

- Customer checkout creates an order request; it does not authorize payment.
- Cloud L staff must confirm item availability and the final amount, including any delivery fee, before an ArifPay checkout session is created.
- Order totals are calculated server-side from the menu catalogue and staff-approved delivery amount. Never accept a payment amount from the browser.
- Existing order tracking and order event history must remain intact.
- Cash and manual transfer remain available independently of ArifPay.

## Confirmed current ArifPay documentation

- Authentication header documented as `x-arifpay-key`.
- Production API response envelope documented as `{ error, msg, data }`.
- Merchant `notifyUrl` webhooks are raw JSON, not wrapped in the standard response envelope.
- The current documentation describes hosted checkout, payment verification by session or transaction ID, and asynchronous transaction lifecycle handling.
- The sandbox collection uses `https://gateway.arifpay.org` and the fixed sandbox key `arif-sandbox-portal-key`. Never send a production key to the sandbox.
- The production collection is distinct from the sandbox collection.

## Production facts still requiring confirmation

1. Cloud L's assigned production base URL.
2. Current production create-session endpoint and exact JSON schema.
3. Current production session/transaction verification endpoint and exact response schema.
4. Current webhook authenticity mechanism (signature, shared secret, source validation, or documented alternative).
5. Whether Cloud L's production merchant approval and API scope permit live checkout.
6. Beneficiary/settlement account and supported payment-method values.
7. Whether server egress IP whitelisting is required and the configured IP.

Legacy/staging documentation is not authoritative for production paths or field names. Do not copy its endpoint paths into production code without confirmation from the current production collection.

## Target payment lifecycle

1. Customer submits an order request.
2. Staff confirms availability and final total.
3. Backend creates one ArifPay session using a unique, persisted merchant reference.
4. Customer is redirected to the hosted payment URL.
5. ArifPay notification is authenticated and recorded idempotently.
6. Backend independently verifies the session/transaction with ArifPay.
7. Backend compares merchant reference, session, order, currency and exact amount against the staff-approved order total.
8. Only a verified successful transaction may transition the order to paid.
9. Duplicate, delayed, replayed, mismatched, failed, cancelled and expired events are handled without duplicate fulfilment or duplicate payment records.

## Security requirements

- Store API credentials only in encrypted server-side environment variables (Vercel); never in frontend bundles, Git, logs, client responses or issue comments.
- Separate sandbox and production credentials/configuration.
- Never treat the browser success redirect as proof of payment.
- Never mark an order paid solely because a webhook says SUCCESS; authenticate the notification and independently verify with ArifPay.
- Use idempotency constraints for session creation and notification processing.
- Persist payment attempts and raw provider event metadata with sensitive fields redacted.
- Do not permit payment before staff confirmation of the final amount.
- Do not change the existing order paid constraint without designing a safe, auditable provider-verification path.

## Database observations (active Neon main branch, read-only inspection)

- `orders.payment_status` currently permits: `unpaid`, `awaiting_transfer`, `submitted`, `paid`, `rejected`, `refunded`.
- A database constraint requires `staff_payment_verified_at` to be non-null whenever `payment_status = 'paid'`.
- `payment_methods` currently permits only `cash` and `manual_transfer`; its constraints must be deliberately migrated before adding ArifPay as a method.
- `order_events` supports an auditable event stream, but its current event-type constraint may need a migration for provider events.
- No database schema changes have been made.

## Release gates

Do not enable or deploy live ArifPay payments until the production collection contract, production base URL, merchant approval/scope, beneficiary settlement configuration, webhook authentication and active production database migration have been verified. Test the complete lifecycle in sandbox first.
