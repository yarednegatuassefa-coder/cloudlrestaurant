# ArifPay sandbox C2B test

This collection-backed test uses the sandbox simulator only. It does not use the Cloud L production API key, does not call the production gateway, and cannot mark a Cloud L order paid.

## Confirmed simulator contract

- Base URL: `https://gateway.arifpay.org`
- Sandbox key: `arif-sandbox-portal-key` (simulator key only)
- Session creation: `POST /api/sandbox/c2b/session`
- Session-based M-Pesa transfer: `POST /api/sandbox/c2b/mpesa/transfer`
- Required headers: `Content-Type: application/json`, `x-arifpay-key`, `x-arifpay-sim-mode`, and `x-arifpay-fee-source`
- Simulator modes: `SUCCESS` and `FAIL`
- Fee source in the supplied collection: `MERCHANT`
- Test phones in the supplied collection: success `251700000000`; failure `251711111111`
- Test amount: ETB 10
- OTP simulator code for supported OTP flows: `123456`

The collection's session-create request includes cancelUrl, phone, email, nonce, errorUrl, notifyUrl, successUrl, expireDate, amount, items, and lang. Its Postman test script extracts session ID from `data.sessionId`, `data.uuid`, or top-level `sessionId`. The M-Pesa session transfer then submits sessionId and phoneNumber.

## Run the smoke test

Node.js 20 or newer:

```sh
ARIFPAY_SIM_MODE=SUCCESS node scripts/arifpay-sandbox-smoke.mjs
ARIFPAY_SIM_MODE=FAIL node scripts/arifpay-sandbox-smoke.mjs
```

The script defaults to the published simulator key. If ArifPay issues a different sandbox simulator key, supply it as `ARIFPAY_SANDBOX_API_KEY`. Never set that variable to a production merchant key.

## Important boundary

The supplied sandbox collection demonstrates simulator session creation and rail-specific transfer calls. It does not, by itself, prove that the sandbox session response contains a hosted checkout URL or that the production C2B webhook contract is identical. Therefore this smoke test deliberately captures the raw provider responses instead of treating a browser redirect or simulator response as production payment verification.

Cloud L's production checkout remains on `POST /api/checkout/session` with the production merchant key. The sandbox route must not be substituted into the live adapter. The production webhook and server-to-server verification gates remain unchanged.
