# Chapa Hosted Checkout v2

Cloud L implements Chapa Hosted Checkout as an optional second online payment provider. It is disabled by default. ArifPay remains separate and unchanged.

## Official contract

- Initialize: \`POST https://api.chapa.global/v2/payments/hosted\`
- Verify: \`GET https://api.chapa.global/v2/payments/{paymentReference}/verify\`
- Authentication: \`Authorization: Bearer <private key>\`
- Payment initialization requires an \`Idempotency-Key\`.
- ETB amounts are sent in cents: ETB 100.00 is \`10000\`.
- The hosted checkout response's \`data.checkout_url\` is used directly.
- Chapa v2 webhook signature: lowercase hexadecimal HMAC-SHA256 over the exact raw HTTP body, supplied in \`x-chapa-signature\`.
- A webhook is a signal only. Cloud L independently calls the verification endpoint and matches \`SUCCESS\`, merchant reference, amount in cents, and ETB currency before marking an order paid.
- The v2 hosted-checkout documentation says \`callback_url\` is accepted but Chapa does not call it; configure payment webhooks instead.

References:
- https://docs.chapa.global/docs/v2/getting-started
- https://docs.chapa.global/docs/v2/integrations/accept-payment
- https://docs.chapa.global/docs/v2/integrations/verify-payment
- https://docs.chapa.global/docs/v2/integrations/webhooks
- https://docs.chapa.global/docs/v2/security/security-guide

## Environment

Set only in the Vercel server environment or another trusted server secret store:

- \`CHAPA_ENABLED=false\` — must remain false until all go-live gates pass.
- \`CHAPA_ENV=test\` — use \`test\` for test credentials; \`live\` for live credentials.
- \`CHAPA_PRIVATE_KEY\` — private key; never expose to browser code.
- \`CHAPA_WEBHOOK_SECRET\` — high-entropy secret configured for Chapa Signature webhook authentication.
- \`CHAPA_PUBLIC_ORIGIN=https://www.cloudlrestaurant.com\`

Never commit real credentials or webhook secrets. Do not put private keys in Vite-prefixed variables.

## Database and order flow

Migration \`013_chapa_hosted_checkout.sql\` extends the isolated payment-attempt ledger with provider \`chapa\` and seeds \`chapa_checkout\` disabled. It does not enable customer checkout.

The staff checkout endpoint creates a unique merchant reference (20 characters maximum), stores the attempt before contacting Chapa, and uses the attempt UUID as the Chapa idempotency key. An ambiguous network result is held as \`create_unknown\`; staff must reconcile before retrying.

The webhook endpoint:
1. Reads the unmodified raw request body (body parser disabled).
2. Validates \`x-chapa-signature\` using constant-time HMAC comparison before parsing the JSON.
3. Deduplicates by SHA-256 of the authenticated raw body.
4. Matches the payment attempt by merchant or Chapa reference.
5. Calls Chapa verification server-side.
6. Confirms the exact ETB amount and merchant reference before marking paid.
7. Records cancelled/declined-order successes for refund review without changing the order's fulfilment status.

Staff reconciliation is available through \`POST /api/admin/chapa-reconcile\`.

## Required release gates

- Chapa merchant account is approved for Cloud L Trading PLC.
- Test and live keys are issued for the correct merchant/environment.
- Chapa confirms the actual dynamic-egress IP policy for the Cloud L Vercel project in writing; the developer-community reply is encouraging but not a contractual production guarantee.
- Chapa Signature webhook is configured to \`https://www.cloudlrestaurant.com/api/webhooks/chapa\` with a secret of at least 32 characters.
- Test initialization, hosted redirect, successful/failed/pending states, webhook signature, duplicate delivery, amount mismatch, wrong merchant reference, cancellation, and reconciliation are validated.
- Fees, settlement timing, refunds, and supported customer payment methods are confirmed in writing.
- Live keys and webhook secret are stored in Vercel server environment.
- Enable \`CHAPA_ENABLED=true\` and the customer payment method only after the above are approved.

No production credentials, database migration, payment request, or customer-facing activation is performed by this implementation commit.
