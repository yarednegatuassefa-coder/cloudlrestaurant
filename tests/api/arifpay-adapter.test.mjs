import assert from "node:assert/strict";
import test from "node:test";
import { createNonce, extractVerificationFields, isVerifiedSuccess } from "../../lib/server/arifpay.mjs";

test("ArifPay nonce is unique, opaque, and URL-safe", () => {
  const first = createNonce();
  const second = createNonce();
  assert.match(first, /^cl_[a-f0-9]{48}$/);
  assert.notEqual(first, second);
});

test("ArifPay verification parser reads the documented envelope and nested transaction", () => {
  const fields = extractVerificationFields({
    error: false,
    data: {
      sessionId: "session-123",
      nonce: "cl_nonce",
      totalAmount: 275,
      currency: "ETB",
      transaction: { transactionId: "tx-123", transactionStatus: "SUCCESS" },
    },
  });
  assert.deepEqual(fields, {
    apiError: false,
    sessionId: "session-123",
    nonce: "cl_nonce",
    transactionId: "tx-123",
    status: "SUCCESS",
    amount: 275,
    currency: "ETB",
  });
});

test("ArifPay payment is not accepted without every independent verification match", () => {
  const expected = { sessionId: "session-123", nonce: "cl_nonce", amount: 275 };
  const good = {
    apiError: false, sessionId: "session-123", nonce: "cl_nonce",
    transactionId: "tx-123", status: "SUCCESS", amount: 275, currency: "ETB",
  };
  assert.equal(isVerifiedSuccess(good, expected), true);
  assert.equal(isVerifiedSuccess({ ...good, amount: 276 }, expected), false);
  assert.equal(isVerifiedSuccess({ ...good, nonce: null }, expected), false);
  assert.equal(isVerifiedSuccess({ ...good, currency: "" }, expected), false);
  assert.equal(isVerifiedSuccess({ ...good, status: "PENDING" }, expected), false);
  assert.equal(isVerifiedSuccess({ ...good, apiError: true }, expected), false);
});
