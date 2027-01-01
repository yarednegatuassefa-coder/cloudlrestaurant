# ArifPay sandbox C2B test

This is a Postman-collection-backed simulator test. It uses only ArifPay's sandbox host and simulator key; it does not use Cloud L's production API key or production gateway.

## Confirmed sandbox contract

- Base URL: `https://gateway.arifpay.org`
- Simulator key: `arif-sandbox-portal-key`
- Fee header: `x-arifpay-fee-source: MERCHANT`
- Session creation: `POST /api/sandbox/c2b/session`
- M-Pesa session transfer: `POST /api/sandbox/c2b/mpesa/transfer`
- Session creation and successful transfer use `x-arifpay-sim-mode: SUCCESS`.
- The collection's failure case uses the M-Pesa failure test phone `251711111111` without a simulator-mode header.
- M-Pesa success phone: `251700000000`; generic session-creation phone: `251911000000`.
- Test amount: ETB 10.
- Session-create body includes cancelUrl, phone, email, nonce, errorUrl, notifyUrl, successUrl, expireDate, amount, items and lang.
- The collection extracts the session ID from `data.sessionId`, `data.uuid`, or top-level `sessionId`.

The simulator's top-level collection description documents SUCCESS/FAIL modes and the test phone numbers. The session-create item documents the dedicated session route; the M-Pesa item documents the session-transfer route and request body.

## Run

Node.js 20 or newer:

```sh
ARIFPAY_SIM_MODE=SUCCESS node scripts/arifpay-sandbox-smoke.mjs
ARIFPAY_SIM_MODE=FAIL node scripts/arifpay-sandbox-smoke.mjs
```

The script defaults to the published simulator key. If ArifPay supplies a different sandbox key, use `ARIFPAY_SANDBOX_API_KEY`. Never put a production merchant key in this variable.

## Boundaries

The sandbox collection also includes dedicated notification probes at `/api/sandbox/c2b/notify/success` and `/api/sandbox/c2b/notify/failed`. Those are simulator probes, not evidence that the production C2B webhook uses the same authentication or payload contract. The collection's default notify URL is a local Postman inbox (`http://localhost:3000/api/sandbox/webhook-inbox`), not Cloud L's production webhook. The smoke script uses the same local-inbox convention and does not send test callbacks to Cloud L's production endpoint.

The simulator's raw responses must be inspected before claiming the integration passes. This test does not mark any Cloud L order paid, alter the live adapter, or authorize production activation. The production adapter remains on the separate production hosted-checkout route and is not replaced with sandbox paths.
