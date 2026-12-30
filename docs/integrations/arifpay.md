# ArifPay Integration — Cloud L

## Status

Provider-contract audit completed from the uploaded **ArifPay Gateway — Production (C2B / B2C / External W2B)** Postman collection and the current ArifPay Developer Portal. This is still preparation only: no live payment requests have been sent, no production credentials are stored in this repository, and no database or runtime changes have been made.

## Cloud L application constraints

- Customer checkout creates an order request; it does not authorize payment.
- Cloud L staff must confirm item availability and the final amount, including any delivery fee, before an ArifPay checkout session is created.
- Order totals are calculated server-side from the menu catalogue and staff-approved delivery amount. Never accept a payment amount from the browser.
- Existing order tracking and order event history must remain intact.
- Cash and manual transfer remain available independently of ArifPay.
- Payment status must remain distinct from fulfilment status.

## Production API contract extracted from the collection

### Environment and authentication

- Production collection variable `baseUrl` is set to `https://gateway.arifpay.net`.
- The collection description labels this as an example and says to confirm the exact host with ArifPay / Prerequisites. Treat it as the documented production-host candidate, not as proof that Cloud L's merchant key is authorized against it.
- Sandbox is separate: `https://gateway.arifpay.org`, with sandbox key `arif-sandbox-portal-key`. Never send the live key to sandbox or the sandbox key to production.
- Merchant routes use `x-arifpay-key`.
- B2C additionally uses `x-arifpay-secret-key`; this is not required by the documented C2B checkout requests.
- Requests use `Content-Type: application/json`.
- Generate a fresh, unique `nonce` for each create/direct request. The collection uses a timestamp plus random suffix; production implementation should use a cryptographically secure unique value and enforce uniqueness in the database.

### Hosted checkout — Cloud L's primary integration

Create a hosted checkout session:

`POST /api/checkout/session`

Required collection request shape:

```json
{
  "cancelUrl": "https://merchant.example/cancel",
  "phone": "2519XXXXXXXX",
  "email": "customer@example.com",
  "nonce": "unique-merchant-reference",
  "errorUrl": "https://merchant.example/error",
  "notifyUrl": "https://merchant.example/api/webhooks/arifpay",
  "successUrl": "https://merchant.example/success",
  "expireDate": "2027-12-31T23:59:00",
  "items": [
    {
      "name": "Order item",
      "quantity": 1,
      "price": 100,
      "description": "Order description"
    }
  ],
  "lang": "EN"
}
```

- `items` contains the priced line items. The collection says to omit `paymentMethods` and `beneficiaries`; the gateway fills them from the merchant account.
- The collection uses `lang: "EN"`.
- Parse the create response using the collection's candidate fields: session ID from `data.sessionId`, `data.SessionId`, `data.uuid`, or top-level `sessionId`; hosted URL from `data.paymentUrl` or `data.approvalUrl`. These are collection parser fallbacks, not a formally guaranteed response schema.
- Redirect the customer to the returned hosted `paymentUrl`.
- Verify a created checkout session by its session ID:
  `GET /api/verify/transaction?uuid={sessionId}`.
  This exact method and path are taken from the production Postman collection's **Verify by Session ID** request.
- The create request includes `successUrl`, `errorUrl`, `cancelUrl`, and `notifyUrl`. Browser redirects are navigation only and must never be treated as payment proof.

### C2B payment rails present in the production collection

The collection contains these production request patterns:

| Rail | Production request path / sequence |
|---|---|
| Hosted checkout (merchant account's configured methods) | `POST /api/checkout/session` |
| Telebirr USSD direct | `POST /api/checkout/telebirr-ussd/transfer/direct` |
| M-Pesa direct | `POST /api/checkout/mpesa/transfer/direct` |
| CBE | Create session, then `POST /api/checkout/cbe/transfer`; also `/api/checkout/cbe/direct/transfer` and V2 `/api/checkout/v2/cbe/direct/transfer` |
| Bank of Abyssinia (BOA) | Create session, then `POST /api/checkout/boa/direct/transfer` |
| Awash | `POST /api/checkout/awash/direct/transfer` |
| Yaya | Create session + `POST /api/checkout/yaya/transfer`, or `/api/checkout/yaya/direct/transfer` |
| Zamzam | Create session + `POST /api/checkout/zamzam/transfer`; OTP verification at `/api/checkout/zamzam/verify/otp`; direct route `/api/checkout/zamzam/direct/transfer` |
| Kacha | Create session + `POST /api/checkout/kacha/transfer` or `/api/checkout/kacha/direct/transfer` |
| Ebirr variants | Kaafi: `/api/checkout/kaafi-ebirr/transfer`; Coopay: `/api/checkout/coopay-ebirr/transfer`; Wegagen: `/api/checkout/wegagen-ebirr/transfer`; Nib: `/api/checkout/nib-ebirr/transfer`; Ahadu: `/api/checkout/ahadu-ebirr/transfer` (session then transfer) |
| Binget OTP | Create session, `POST /api/checkout/binget/initiate`, then `POST /api/checkout/binget/verify-otp` |

The collection's top-level taxonomy calls out Telebirr, M-Pesa, CBE, BOA, Awash, Yaya, Zamzam, Kacha and Ebirr variants for C2B direct, and Binget for C2B OTP. It specifically says Ahadu OTP is not on the production master-test controllers. The Ahadu Ebirr session/transfer sequence is a separate entry in the collection; do not conflate it with Ahadu OTP.

Common transfer DTOs documented by the collection:
- `PaymentWalletRequest`: `sessionId` + `phoneNumber`.
- `ThirdPartyPaymentRequest`: `sessionId`; some rails also accept/use `phoneNumber`.
- Zamzam `BankPaymentsRequest`: `sessionId` + `accountNumber`.
- Binget initiate: `sessionId`; OTP verification: `sessionId` + `otp`.
- BOA transfer may return raw HTML/string rather than JSON.

For Cloud L's first release, prefer the hosted checkout session flow rather than implementing each provider-specific direct-transfer flow separately. The merchant's configured payment methods are populated by ArifPay.

### Verification routes

All are present in the production collection and use `x-arifpay-key`:

- By session ID (primary independent verification route used by Cloud L):
  `GET /api/verify/transaction?uuid={sessionId}`.
  This exact method and path are taken from the production collection's **Verify by Session ID** request.
- By nonce:
  `GET /api/checkout/getSessionByNonce/{nonce}`
- By transaction ID:
  `POST /api/checkout/getSessionByTransactionId`

  Body:
  ```json
  {
    "transactionId": "provider-transaction-id",
    "paymentType": "TELEBIRR_USSD"
  }
  ```

The collection labels the transaction-ID request DTO `SessionStatusByTransactionIdDto`. Store the payment type/provider value returned by the actual flow; do not guess it or hard-code one payment type for every rail.

### Response and error handling

The production API error reference documents the normal response envelope as:

```json
{ "error": false, "msg": "…", "data": {} }
```

Merchant `notifyUrl` webhook requests are raw JSON, not wrapped in that envelope. BOA transfer is an explicit exception and may return raw HTML/string.

Documented production errors include:
- API key not found, not approved for production, invalid credentials, API not found, API inactive.
- Duplicate nonce, session expired, session not found, checkout already successful, checkout already failed, transaction not found.
- Request field validation / required session ID.
- Amount above the merchant-configured maximum (error code `03`).
- Invalid or expired OTP (error code `00`).

Do not rely only on HTTP status. ArifPay's Wallet-to-Bank page gives an example of HTTP 200 with `error: true` for an already-successful checkout. Check the response envelope's `error` and `msg` before treating an API call as accepted. The exact status enum list published on that Wallet-to-Bank page is W2B-specific documentation and must not automatically be assumed to be the complete C2B status contract.

## Webhooks and notification security

What the published materials establish:
- The production collection's checkout create payload includes `notifyUrl`.
- The API Errors page says merchant `notifyUrl` webhooks are raw JSON (not the normal `{ error, msg, data }` response envelope).
- ArifPay's Wallet-to-Bank documentation gives an example raw JSON notification containing `sessionId`, `nonce`, `totalAmount`, `transactionStatus`, `paymentMethod`, and nested `transaction.transactionId` / `transaction.transactionStatus`. It says to respond HTTP 200 and deduplicate using nonce or transaction ID. This payload example is documented on the W2B page; it is a useful reference but is not, by itself, proof that every C2B rail sends the identical schema.
- The uploaded C2B production collection does not specify a webhook signature algorithm, signing header, shared-secret header, timestamp, or replay-verification scheme.
- Feven clarified on 30 December 2026 that the webhook authentication header name and value must follow the API Key configuration in the ArifPay dashboard. Configure the header name and secret value under webhook security settings, and validate that exact header server-side. The header name is configurable through `ARIFPAY_WEBHOOK_HEADER_NAME`; do not assume a fixed provider header name.
- A prior dashboard view displayed a warning that sample settings were not connected to gateway delivery. Feven's written clarification is not itself proof that live C2B delivery is enabled; verify a real authenticated production callback before setting the live-webhook readiness gate.

Implementation consequence:
- Do not treat the browser redirect or an unverified notification as proof of payment.
- The webhook endpoint validates the raw callback, durably records a recursively redacted audit copy, deduplicates it, and triggers server-to-server verification using the documented verification route before payment is marked successful. Customer contact, account, wallet, card, PIN, token, secret, and authorization fields are redacted from persisted callback/provider audit data.
- Do not invent a signature scheme. Configure the exact custom header name/value in the dashboard as Feven instructed, then verify actual C2B delivery before setting the live-webhook readiness gate.
- The endpoint must tolerate retries and delayed notifications. Return HTTP 200 only after durable receipt/queueing; do not process the same provider event twice.
- Confirm C2B-specific notification field names and whether any live authentication mechanism is enabled by testing the actual production contract before enabling automatic paid transitions.

## Production host and IP allowlisting — precise interpretation

- Feven confirmed in the ArifPay technical WhatsApp group on 30 December 2026 that Cloud L's production hosted C2B gateway is `https://gateway.arifpay.net`.
- Feven explicitly instructed Cloud L to provide its server's public static outbound IP address(es) from the company's official email to `daniel@arifpay.net` and `sina@arifpay.net` for production deposit-service IP whitelisting.
- This is now a provider-specific instruction for Cloud L's production integration; do not generalize it to sandbox. The sandbox 403 investigation remains with ArifPay.
- Configure production with `ARIFPAY_BASE_URL=https://gateway.arifpay.net` and `ARIFPAY_ALLOWED_HOSTS=gateway.arifpay.net`. Sandbox remains pinned to `https://gateway.arifpay.org`.
- Feven supplied the session-ID verification documentation at `https://developer.arifpay.net/docs/verify/session-id`. The production Postman collection independently specifies the exact request as `GET /api/verify/transaction?uuid={sessionId}`; Cloud L's adapter uses that explicit collection route.
- Cloud L's dashboard API record is Active and lists Create-session, Cancel-session and Transaction-session permissions, with expiry 29 April 2027. This confirms dashboard state, not a successful live transaction or complete C2B approval.
- Do not configure or submit a guessed/dynamic egress IP. Feven has instructed Cloud L to submit all static outbound IPs for production whitelisting; obtain them from the actual server egress network.

## Runtime configuration

- Keep `ARIFPAY_ENABLED=false` until sandbox C2B success/failure, production endpoint, webhook authentication, and settlement are verified.
- Sandbox: `ARIFPAY_ENV=sandbox`, `ARIFPAY_BASE_URL=https://gateway.arifpay.org`, and the sandbox key only.
- Production: set `ARIFPAY_ENV=production`, `ARIFPAY_BASE_URL=https://gateway.arifpay.net`, and `ARIFPAY_ALLOWED_HOSTS=gateway.arifpay.net`.
- Production additionally requires a high-entropy `ARIFPAY_WEBHOOK_TOKEN`, `ARIFPAY_LIVE_WEBHOOK_CONFIRMED=true`, and `ARIFPAY_SETTLEMENT_CONFIRMED=true`. Do not set these readiness gates until the corresponding provider facts are established.
- Never place production credentials in source control, client-side variables, or the sandbox smoke-test environment.

## Dashboard observations — 2026-12-29

Cloud L's dashboard shows API `Cloud L Restaurant – Production`, merchant Cloud L Trading PLC, status Active, permissions Create-session, Cancel-session and Transaction-session, and key expiry 29 April 2027.

The Secure your webhook screen offers None, API key, and Login token verification modes. API key mode exposes a custom header name/value and describes adding that header to notifications. The same screen displayed: `Sample settings only; gateway delivery is not connected.` Feven subsequently clarified that the API Key configuration is the source of truth for the webhook header name/value. Therefore:
- Configure API key mode with the exact header name `x-cloudl-arifpay-token` and a new high-entropy secret; use the same secret as server-side `ARIFPAY_WEBHOOK_TOKEN`.
- Do not select None for production.
- Do not reuse the merchant API key as the webhook secret.
- Verify a real C2B notification arrives with the configured header before setting `ARIFPAY_LIVE_WEBHOOK_CONFIRMED=true`.
- Do not regenerate or rotate the active merchant production API key as part of this integration.

## Cloud L database observations (active Neon main branch; read-only inspection)

- `orders.payment_status` currently permits: `unpaid`, `awaiting_transfer`, `submitted`, `paid`, `rejected`, `refunded`.
- A database constraint requires `staff_payment_verified_at` to be non-null whenever `payment_status = 'paid'`.
- `payment_methods` currently permits only `cash` and `manual_transfer`; its constraints must be deliberately migrated before adding ArifPay as a method.
- `order_events` supports an auditable event stream, but its current event-type constraint may need a migration for provider events.
- No database schema changes have been made.

## Target Cloud L payment lifecycle

1. Customer submits an order request.
2. Staff confirms availability and the final total, including delivery.
3. Backend creates one ArifPay checkout session using a unique, persisted merchant nonce.
4. Persist the returned session ID, expected integer ETB amount, order ID, nonce, payment method (if known), state and timestamps.
5. Customer is redirected to ArifPay's hosted payment URL.
6. ArifPay posts a raw JSON notification to the configured `notifyUrl`; the backend durably records it and deduplicates it.
7. Backend independently fetches/verifies the session or transaction using ArifPay's server API.
8. Backend compares session ID, nonce, order, merchant, amount and currency against the staff-approved order/payment attempt. Reject mismatches and ambiguous states.
9. Only a provider-verified successful transaction can transition the payment attempt/order to paid.
10. Duplicate, delayed, replayed, mismatched, pending, failed, cancelled and expired events must not trigger duplicate payment records or fulfilment.

## Security and accounting requirements

- Store API credentials only in encrypted server-side environment variables; never in frontend bundles, Git, logs, client responses or issue comments.
- Keep sandbox and production credentials/configuration separate.
- Never treat the browser success redirect as proof of payment.
- Never mark an order paid solely because a callback says SUCCESS; independently verify against ArifPay.
- Use database uniqueness for nonce/session/transaction IDs and idempotent event processing.
- Persist payment attempts and provider event metadata with sensitive fields redacted.
- Do not permit payment before staff confirmation of the final amount.
- Keep payment state separate from fulfilment state.
- Preserve the paid-order audit constraint; provider verification should be recorded in an auditable server-side verification field/event, not misrepresented as staff manually checking a transfer.

## Implementation sequence

1. Build provider-neutral payment-attempt and event persistence design; do not alter production DB yet.
2. Add an authenticated staff action to confirm availability and set the final integer ETB total.
3. Add a separate staff-authorized action to create one ArifPay checkout attempt for that confirmed total.
4. Implement the hosted checkout API call server-side with strict schema validation, timeout handling, unique nonce and safe response parsing.
5. Add the public `notifyUrl` endpoint with strict body-size/type validation, durable receipt, deduplication and asynchronous verification.
6. Implement server-side verification by session ID as the primary check; support transaction-ID/nonce lookup for reconciliation.
7. Add reconciliation for abandoned sessions and delayed/missed notifications.
8. Test sandbox success, failure, pending, timeout, duplicate nonce, duplicate callback, delayed callback, mismatched amount/session, expired session, and provider-unavailable cases.
9. Only then validate live C2B host, account scope, settlement/payment-method configuration and webhook behavior with a controlled low-value transaction.
10. Enable customer-facing ArifPay only after production migration, monitoring and rollback are ready.

## Remaining validation gates (narrow and evidence-based)

These are not generic requests for more documentation; they are live-environment facts that cannot be established from the static collection alone:

1. Obtain Cloud L's production server's static outbound IP address(es), then submit the official company-email whitelisting request to ArifPay and wait for confirmation.
2. Confirm the actual C2B create-session response and verification response using a controlled test; the Postman test script contains candidate response field fallbacks but not a formal JSON schema.
3. Confirm the exact C2B notification payload and whether a production callback-authentication header is active. Public docs establish raw JSON but do not define a C2B signature algorithm or header contract.
4. Confirm that ArifPay has whitelisted every submitted Cloud L production egress IP and that the production C2B gateway accepts requests from the deployed application.
5. Confirm Cloud L's settlement account and which payment methods are enabled on its merchant account; checkout collection says the gateway populates payment methods from the merchant account.

No need to ask for the endpoint paths, create-session body fields, auth header, or verification paths again: these are now extracted above.

## Release gates

Do not enable live customer payments until the five validation gates above are satisfied, the full sandbox lifecycle passes, the active production database migration is reviewed, and rollback/monitoring are in place. No production payment request, database migration, Vercel environment change, webhook-dashboard save, key rotation, merge or deployment is authorized by this documentation update.


## Implementation prepared on `feat/arifpay-integration-prep`

The first runtime implementation slice is now present in the draft PR. It remains disabled by default.

### Added components

- `lib/server/arifpay.mjs`: server-only gateway adapter, strict HTTPS host/environment allowlist, `x-arifpay-key`, unique cryptographic nonce, hosted session creation, session verification, nonce lookup, and fail-closed verification-field matching.
- `api/admin/arifpay-checkout.ts`: staff-session-protected checkout creation. Requires a confirmed order, `arifpay_checkout` method, `awaiting_transfer` status, and server-calculated confirmed ETB total. Persists a payment attempt before calling the gateway. Reuses an existing session rather than blindly creating duplicates; ambiguous create outcomes are held as `create_unknown`.
- `api/webhooks/arifpay.ts`: public notification receiver that durably stores a deduplicated event and then independently verifies the stored session with ArifPay. It never trusts the browser redirect or callback status by itself.
- `api/admin/arifpay-reconcile.ts`: staff-authenticated reconciliation by session ID or nonce for missed callbacks / ambiguous create outcomes.
- `db/migrations/012_arifpay_payment_attempts.sql`: payment attempt/event ledger, ArifPay payment-method identity (disabled by default), provider verification timestamp, and audit constraints.
- Staff payment settings expose a deliberate ArifPay enable/disable gate. Customer checkout only offers the method when enabled. The private tracking page displays the active hosted payment link. Staff can create/reuse a session and manually reconcile an attempt.

### Environment variables

Required on the server only:
- `ARIFPAY_ENABLED=true` — explicit feature flag; otherwise adapter calls are rejected.
- `ARIFPAY_ENV=sandbox` with `ARIFPAY_BASE_URL=https://gateway.arifpay.org` for sandbox, or `ARIFPAY_ENV=production` with `ARIFPAY_BASE_URL=https://gateway.arifpay.net` for production.
- `ARIFPAY_API_KEY` — server-only merchant key. Never use the dashboard key in frontend code or commit it.
- `ARIFPAY_CONTACT_EMAIL` — optional override; current default is Cloud L's published merchant contact mailbox `admin@cloudlrestaurant.com`.
- `CLOUDL_PUBLIC_ORIGIN` — optional; restricted to `https://www.cloudlrestaurant.com` or `https://cloudlrestaurant.com`.

The adapter rejects unknown hosts, non-HTTPS URLs, and sandbox/production host mismatches. Do not set `ARIFPAY_ENABLED=true` on production until validation gates pass.

### Fail-closed payment confirmation

The webhook/reconciliation logic marks an order paid only when the provider verification response contains all of the following matching facts:
- a recognized successful terminal status;
- exact stored session ID;
- exact stored merchant nonce;
- exact expected integer amount;
- if the provider includes a currency field, it must be `ETB` (the current ArifPay checkout-session schema may omit currency because the gateway is ETB-only);
- non-empty provider transaction ID.

If the session ID, nonce, amount, successful status, or transaction ID is missing or mismatched, the payment remains unconfirmed and is visible for reconciliation. Currency is checked when supplied, but is not mandatory because ArifPay's published checkout-session schema does not expose a currency field. Update the parser only against actual ArifPay responses, not assumptions.

### Current safety state

- `arifpay_checkout` is inserted disabled in the migration.
- `ARIFPAY_ENABLED` is an explicit server-side feature flag and defaults off.
- No ArifPay credentials are committed.
- No database migration has been applied.
- No Vercel environment variables have been changed.
- No live or sandbox payment request has been sent from this application.
- No customer payment method has been enabled.
- The branch remains a draft PR; do not merge/deploy until CI, migration review, sandbox contract tests, and production readiness checks pass.

### Pre-merge validation still required

1. Run TypeScript/build/lint/API tests and review the Playwright workflow.
2. Apply migration 012 only to an isolated test database first; inspect the generated check constraints and role grants.
3. Configure sandbox-only credentials in a non-production Vercel preview environment and run create → redirect → callback → independent verification → reconciliation.
4. Capture actual create-session, verify-session, nonce-lookup, and C2B notification payloads. Confirm the parser fields and success status against those responses.
5. Confirm the callback URL is reachable by ArifPay and whether C2B notifications can be authenticated with the dashboard's live custom-header option. The implementation does not trust callbacks without independent provider verification.
6. Confirm production settlement account/payment-method configuration and source-IP requirements.
7. Only after all tests pass, enable the ArifPay payment method for customer checkout and run a controlled low-value production transaction.


- Production webhook requests are additionally required to carry the configured `x-cloudl-arifpay-token` header. Store the matching high-entropy value only as server-side `ARIFPAY_WEBHOOK_TOKEN` and in ArifPay's live notification-header configuration after the provider confirms that the dashboard control is connected to C2B notifications. Sandbox does not require this header. If the live dashboard does not deliver the configured header, callbacks will be rejected; staff reconciliation remains available through server-to-server verification.
- Staff reconciliation uses the collection's documented `GET /api/checkout/getSessionByNonce/{nonce}` when session creation returned an ambiguous result, then verifies the recovered session ID independently.

Production activation guardrails added after the initial implementation:
- `ARIFPAY_WEBHOOK_TOKEN` must contain at least 32 characters and match the custom header configured for live notifications.
- `ARIFPAY_LIVE_WEBHOOK_CONFIRMED=true` is a deliberate operator attestation that ArifPay's live C2B notification delivery and header authentication have actually been tested.
- `ARIFPAY_SETTLEMENT_CONFIRMED=true` is a deliberate operator attestation that Cloud L's settlement configuration has been checked.
- Staff cannot enable the customer-facing ArifPay method unless the server is configured for the production gateway and all these readiness gates pass. Sandbox cannot be exposed as a customer payment method.
- Failed, cancelled and expired provider states release the attempt for a new session; ambiguous states remain blocked until reconciliation. A second independently verified payment on an already-paid order creates a non-customer-visible duplicate-settlement audit event.
- Hosted payment URLs are accepted only when they are valid HTTPS URLs without embedded credentials.

## Sandbox connectivity test — 29 December 2026

The documented fixed sandbox key `arif-sandbox-portal-key` and host `https://gateway.arifpay.org` were used for a non-production hosted-checkout request (ETB 10 test item, synthetic contact details, unique nonce, and callback URL at example.com). The request was sent from an isolated Vercel Sandbox with outbound access restricted to `gateway.arifpay.org`.

The gateway edge returned **HTTP 403** with a Cloudflare HTML “Attention Required” challenge instead of the documented JSON API envelope. Cloudflare Ray ID: `a71bbd0a8fec3a46-BOM`. No checkout session was created, no hosted payment URL was issued, and no payment was attempted. This is an edge-access block; it does **not** establish that the sandbox key or request body is invalid.

The isolated test sandbox has been stopped. No Cloud L production resources or credentials were touched.

**Unblocking requirement:** ArifPay must enable API access from the automated test egress or provide an approved sandbox testing route / allowlisting procedure. Once access is restored, repeat checkout creation, session retrieval, payment completion, callback delivery, and independent verification. Do not weaken Cloudflare protections, spoof browser traffic, or switch to production credentials to bypass this block.


## Provider clarification received — 30 December 2026

Feven confirmed:
- Production gateway: `https://gateway.arifpay.net`.
- Session creation: use the production Create Checkout Session documentation.
- Session verification: use the Verify Session ID documentation with the session ID.
- Merchant authentication: `x-arifpay-key`.
- Production IP whitelist: Cloud L must send all server public static outbound IPs from its official company email to `daniel@arifpay.net` and `sina@arifpay.net`.
- Webhook authentication: configure the header name and secret value under API Key in the ArifPay dashboard; the Cloud L webhook must validate the configured header.

Operational constraints:
- Cloud L currently deploys on Vercel Hobby, which does not provide fixed outbound IPs. Do not send a dynamic Vercel IP to ArifPay.
- User has explicitly required a zero-additional-cost approach. Do not enable Vercel Static IPs (Pro/Enterprise feature) or Railway Static Outbound IPs (Pro-only feature), and do not deploy a paid egress service. Vercel Hobby uses dynamic outbound IPs and does not publish a fixed allowlist range. Railway Free provides $5/month compute credit but does not include Static Outbound IPs. Cloudflare dedicated egress IPs are Enterprise add-ons. Therefore, no verified free managed-hosting option currently satisfies ArifPay's static-IP requirement.
- Do not change the active production API key, enable ArifPay for customers, apply the migration to production, or deploy a live integration until IP allowlisting and webhook delivery are verified.


## Zero-additional-cost deployment constraint

Cloud L has directed that this integration use free options only, with no paid hosting or networking upgrades.
- Keep the current Vercel deployment and existing free resources; do not upgrade plans or create paid services.
- Vercel Hobby outbound addresses are dynamic and Vercel does not publish a fixed range suitable for ArifPay allowlisting.
- Railway Free includes $5/month usage credit, but Static Outbound IPs are restricted to Pro customers.
- Cloudflare dedicated egress IPs require an Enterprise add-on.
- Do not submit a local device IP, transient Vercel/Railway IP, generic shared cloud range, or fabricated address as a static server IP.
- Ask ArifPay whether they can approve hosted C2B production access without source-IP allowlisting when merchant API-key authentication and the configured webhook secret are enforced, or whether they can provide a free provider-managed alternative / accept another documented control.
- If ArifPay confirms static IP is non-negotiable, production hosted C2B remains blocked until Cloud L has a genuinely static IP from an existing no-additional-cost server/network. Do not represent dynamic egress as static.
