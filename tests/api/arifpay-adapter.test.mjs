import assert from "node:assert/strict";
import test from "node:test";
import { buildVerifySessionPath, buildWebhookEventKey, classifyVerificationAttempt, createNonce, extractVerificationFields, isVerifiedSuccess, resolveArifPayGatewayConfig, resolveArifPayWebhookHeaderName, redactArifPaySensitiveData, safeHttpsUrl } from "../../lib/server/arifpay.mjs";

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
  assert.equal(isVerifiedSuccess({ ...good, currency: "" }, expected), true);
  assert.equal(isVerifiedSuccess({ ...good, currency: "USD" }, expected), false);
  assert.equal(isVerifiedSuccess({ ...good, status: "PENDING" }, expected), false);
  assert.equal(isVerifiedSuccess({ ...good, apiError: true }, expected), false);
});

test("ArifPay terminal states release an attempt for a new session", () => {
  assert.equal(classifyVerificationAttempt({ status: "FAILED" }, false), "failed");
  assert.equal(classifyVerificationAttempt({ status: "EXPIRED" }, false), "expired");
  assert.equal(classifyVerificationAttempt({ status: "CANCELLED" }, false), "cancelled");
  assert.equal(classifyVerificationAttempt({ status: "PENDING" }, false), "pending");
  assert.equal(classifyVerificationAttempt({ status: "SUCCESS" }, false), "verification_pending");
  assert.equal(classifyVerificationAttempt({ status: "SUCCESS" }, true), "paid");
});

test("ArifPay hosted URLs must use HTTPS and cannot contain embedded credentials", () => {
  assert.equal(safeHttpsUrl("https://checkout.example/pay/123"), "https://checkout.example/pay/123");
  assert.equal(safeHttpsUrl("http://checkout.example/pay/123"), null);
  assert.equal(safeHttpsUrl("https://user:pass@checkout.example/pay/123"), null);
  assert.equal(safeHttpsUrl("not-a-url"), null);
});

test("sandbox gateway is pinned to the published sandbox origin", () => {
  assert.equal(resolveArifPayGatewayConfig({
    baseUrl: "https://gateway.arifpay.org", apiKey: "arif-sandbox-portal-key",
    environment: "sandbox",
  }).baseUrl, "https://gateway.arifpay.org");
  assert.throws(() => resolveArifPayGatewayConfig({
    baseUrl: "https://gateway.arifpay.net", apiKey: "arif-sandbox-portal-key",
    environment: "sandbox",
  }), /Sandbox must use/);
});

test("production gateway must be explicitly allowlisted from the provider-issued host", () => {
  const input = {
    baseUrl: "https://gateway.arifpay.net", apiKey: "production-key-value",
    environment: "production",
  };
  assert.throws(() => resolveArifPayGatewayConfig(input), /ARIFPAY_ALLOWED_HOSTS/);
  assert.equal(resolveArifPayGatewayConfig({
    ...input, allowedHosts: ["gateway.arifpay.net"],
  }).baseUrl, input.baseUrl);
  assert.throws(() => resolveArifPayGatewayConfig({
    ...input, baseUrl: "https://gateway.arifpay.org", allowedHosts: ["gateway.arifpay.org"],
  }), /ArifPay-confirmed/);
  assert.throws(() => resolveArifPayGatewayConfig({
    ...input, baseUrl: "https://other-gateway.example", allowedHosts: ["other-gateway.example"],
  }), /ArifPay-confirmed/);
  assert.throws(() => resolveArifPayGatewayConfig({
    ...input, baseUrl: "http://gateway.arifpay.net", allowedHosts: ["gateway.arifpay.net"],
  }), /clean HTTPS/);
});

test("ArifPay session verification may omit currency but rejects an explicit non-ETB currency", () => {
  const expected = { sessionId: "session-123", nonce: "cl_nonce", amount: 275 };
  const verified = {
    apiError: false, sessionId: "session-123", nonce: "cl_nonce",
    transactionId: "tx-123", status: "SUCCESS", amount: 275, currency: "",
  };
  assert.equal(isVerifiedSuccess(verified, expected), true);
  assert.equal(isVerifiedSuccess({ ...verified, currency: "USD" }, expected), false);
});

test("ArifPay canonical checkout-session response verifies without an undocumented currency field", () => {
  const payload = {
    error: false,
    msg: "Success",
    data: {
      uuid: "session-123",
      nonce: "cl_nonce",
      totalAmount: 275,
      transaction: {
        transactionId: "tx-123",
        transactionStatus: "SUCCESS",
        paymentType: "TELEBIRR_USSD",
      },
    },
  };
  const fields = extractVerificationFields(payload);
  assert.equal(isVerifiedSuccess(fields, {
    sessionId: "session-123", nonce: "cl_nonce", amount: 275,
  }), true);
});

test("ArifPay session verification uses the production collection's GET query route", () => {
  assert.equal(buildVerifySessionPath("session-123"), "/api/verify/transaction?uuid=session-123");
  assert.equal(buildVerifySessionPath("session/id + 1"), "/api/verify/transaction?uuid=session%2Fid%20%2B%201");
  assert.throws(() => buildVerifySessionPath(""), /session ID is required/);
});

test("ArifPay gateway rejects IPv4 and IPv6 literal hosts", () => {
  const base = { apiKey: "test-api-key-long-enough", environment: "sandbox" };
  assert.throws(() => resolveArifPayGatewayConfig({
    ...base, baseUrl: "https://127.0.0.1",
  }), /clean HTTPS gateway origin/);
  assert.throws(() => resolveArifPayGatewayConfig({
    ...base, baseUrl: "https://[::1]",
  }), /clean HTTPS gateway origin/);
});

test("ArifPay webhook event keys deduplicate semantically identical callbacks", () => {
  const first = {
    sessionId: "session-123", nonce: "cl_nonce", transactionStatus: "SUCCESS",
    transaction: { transactionId: "tx-123" },
  };
  const reordered = {
    transaction: { transactionId: "tx-123" }, transactionStatus: "SUCCESS",
    nonce: "cl_nonce", sessionId: "session-123",
  };
  assert.equal(buildWebhookEventKey(first), buildWebhookEventKey(reordered));
  assert.notEqual(buildWebhookEventKey(first), buildWebhookEventKey({ ...first, transactionStatus: "PENDING" }));
  assert.notEqual(buildWebhookEventKey(first), buildWebhookEventKey({ ...first, transaction: { transactionId: "tx-456" } }));
});

test("ArifPay webhook authentication header name is configurable and validated", () => {
  assert.equal(resolveArifPayWebhookHeaderName("X-CloudL-ArifPay-Token"), "x-cloudl-arifpay-token");
  assert.equal(resolveArifPayWebhookHeaderName(" X-Custom-Key "), "x-custom-key");
  assert.equal(resolveArifPayWebhookHeaderName(""), null);
  assert.equal(resolveArifPayWebhookHeaderName("bad header"), null);
  assert.equal(resolveArifPayWebhookHeaderName("x-test\\r\\nInjected: yes"), null);
});

test("ArifPay audit data redacts customer and credential fields recursively", () => {
  const redacted = redactArifPaySensitiveData({
    transactionStatus: "SUCCESS",
    transaction: { transactionId: "tx-123", customerPhone: "+251900000000", email: "buyer@example.com" },
    metadata: [{ accountNumber: "123456", amount: 50, secret: "private" }],
  });
  assert.deepEqual(redacted, {
    transactionStatus: "SUCCESS",
    transaction: { transactionId: "tx-123", customerPhone: "[REDACTED]", email: "[REDACTED]" },
    metadata: [{ accountNumber: "[REDACTED]", amount: 50, secret: "[REDACTED]" }],
  });
});


test("ArifPay cannot confirm payment for cancelled or declined orders", async () => {
  const { isOrderEligibleForPaymentConfirmation, requiresArifPayRefundReview } = await import("../../lib/server/arifpay.mjs");
  const base = { payment_method: "arifpay_checkout", status: "confirmed", total_etb: 275 };
  assert.equal(isOrderEligibleForPaymentConfirmation(base, 275), true);
  assert.equal(isOrderEligibleForPaymentConfirmation({ ...base, status: "cancelled" }, 275), true);
  assert.equal(isOrderEligibleForPaymentConfirmation({ ...base, status: "declined" }, 275), true);
  assert.equal(requiresArifPayRefundReview("cancelled"), true);
  assert.equal(requiresArifPayRefundReview("declined"), true);
  assert.equal(requiresArifPayRefundReview("confirmed"), false);
  assert.equal(isOrderEligibleForPaymentConfirmation({ ...base, payment_method: "cash" }, 275), false);
  assert.equal(isOrderEligibleForPaymentConfirmation(base, 276), false);
});
