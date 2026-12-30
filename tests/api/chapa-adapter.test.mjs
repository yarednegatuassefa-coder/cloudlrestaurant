import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  buildWebhookEventKey,
  createMerchantReference,
  extractPaymentFields,
  isVerifiedPaymentSuccess,
  resolveChapaConfig,
  redactChapaSensitiveData,
  verifyWebhookSignature,
  webhookModeMatches,
} from "../../lib/server/chapa.mjs";

test("Chapa merchant references are unique, opaque, and within the 20-character limit", () => {
  const first = createMerchantReference();
  const second = createMerchantReference();
  assert.match(first, /^CL[A-F0-9]{18}$/);
  assert.equal(first.length, 20);
  assert.notEqual(first, second);
});

test("Chapa configuration fails closed unless explicitly enabled with a valid environment and key", () => {
  assert.throws(() => resolveChapaConfig({ enabled: false, environment: "test", privateKey: "CHAPA_TEST_123456789", webhookSecret: "" }));
  assert.throws(() => resolveChapaConfig({ enabled: true, environment: "production", privateKey: "CHAPA_LIVE_123456789", webhookSecret: "short" }));
  assert.throws(() => resolveChapaConfig({ enabled: true, environment: "test", privateKey: "short", webhookSecret: "" }));
  assert.equal(resolveChapaConfig({ enabled: true, environment: "test", privateKey: "CHAPA_TEST_123456789", webhookSecret: "" }).environment, "test");
  assert.equal(resolveChapaConfig({ enabled: true, environment: "live", privateKey: "CHAPA_LIVE_123456789", webhookSecret: "a".repeat(40) }).environment, "live");
});

test("Chapa verification parses cents and only confirms exact merchant, amount, currency and reference matches", () => {
  const fields = extractPaymentFields({
    status: "success",
    data: {
      chapa_reference: "CHAPA123",
      merchant_reference: "CL0123456789ABCDEF01",
      processor_reference: "TB123",
      amount: 12500,
      currency: "ETB",
      status: "SUCCESS",
      service_fee: 350,
    },
  });
  const expected = { merchantReference: "CL0123456789ABCDEF01", amountEtb: 125, paymentReference: "CHAPA123" };
  assert.equal(isVerifiedPaymentSuccess(fields, expected), true);
  assert.equal(isVerifiedPaymentSuccess({ ...fields, amountCents: 12501 }, expected), false);
  assert.equal(isVerifiedPaymentSuccess({ ...fields, currency: "USD" }, expected), false);
  assert.equal(isVerifiedPaymentSuccess({ ...fields, merchantReference: "OTHER" }, expected), false);
  assert.equal(isVerifiedPaymentSuccess({ ...fields, paymentStatus: "PENDING" }, expected), false);
  assert.equal(isVerifiedPaymentSuccess({ ...fields, operationSuccess: false }, expected), false);
});

test("Chapa webhook signature authenticates the exact raw request bytes", () => {
  const raw = Buffer.from('{"webhook_type":"payment","event":"payment.success"}', "utf8");
  const secret = "webhook-secret-value-that-is-at-least-32-bytes";
  const signature = createHmac("sha256", secret).update(raw).digest("hex");
  assert.equal(verifyWebhookSignature(raw, signature, secret), true);
  assert.equal(verifyWebhookSignature(Buffer.from(raw.toString() + " "), signature, secret), false);
  assert.equal(verifyWebhookSignature(raw, "bad", secret), false);
});

test("Chapa webhook event key is deterministic and payload-specific", () => {
  const first = Buffer.from('{"event":"payment.success","chapa_reference":"A"}');
  const same = Buffer.from('{"event":"payment.success","chapa_reference":"A"}');
  const other = Buffer.from('{"event":"payment.success","chapa_reference":"B"}');
  assert.equal(buildWebhookEventKey(first), buildWebhookEventKey(same));
  assert.notEqual(buildWebhookEventKey(first), buildWebhookEventKey(other));
});

test("Chapa webhook mode must match the configured environment when supplied", () => {
  assert.equal(webhookModeMatches({ mode: "test" }, "test"), true);
  assert.equal(webhookModeMatches({ mode: "live" }, "test"), false);
  assert.equal(webhookModeMatches({}, "live"), true);
});

test("Chapa audit payload redaction removes customer and credential fields recursively", () => {
  assert.deepEqual(redactChapaSensitiveData({
    status: "success",
    data: {
      customer: { phone_number: "251911000000", email: "customer@example.com" },
      merchant_reference: "CL0123456789ABCDEF01",
      metadata: [{ authorization: "bearer-secret", amount: 10000 }],
    },
  }), {
    status: "success",
    data: {
      customer: "[REDACTED]",
      merchant_reference: "CL0123456789ABCDEF01",
      metadata: [{ authorization: "[REDACTED]", amount: 10000 }],
    },
  });
});
