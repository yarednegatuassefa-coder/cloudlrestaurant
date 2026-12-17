import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("native checkout uses the existing server-authoritative order API", async () => {
  const [client, checkout, backend] = await Promise.all([
    read("../../apps/mobile/src/api/cloudl.ts"),
    read("../../apps/mobile/app/checkout.tsx"),
    read("../../api/orders.ts"),
  ]);
  assert.match(client, /"\/api\/orders"/);
  assert.match(client, /action: "create"/);
  assert.match(checkout, /createOrder\(/);
  assert.match(checkout, /submittingRef\.current/);
  assert.match(checkout, /previous checkout attempt may have reached Cloud L/);
  assert.match(checkout, /orderRequestStarted/);
  assert.match(checkout, /cause\.status >= 400 && cause\.status < 500/);
  assert.match(checkout, /cause\.code !== "idempotency_key_reused"/);
  assert.match(client, /readonly code\?: string/);
  assert.match(backend, /code: "idempotency_key_reused"/);
  assert.match(checkout, /getMenuAvailability\(\)/);
  assert.match(backend, /isValidTrackingToken\(trackingToken\)/);
  assert.match(backend, /catalog\.get\(String\(selection\.id/);
  assert.match(backend, /payment_methods p WHERE p\.id=\$1 AND p\.is_enabled=true/);
});

test("checkout token is generated with native crypto and matches server format", async () => {
  const [token, backend] = await Promise.all([
    read("../../apps/mobile/src/security/tracking-token.ts"),
    read("../../lib/server/order-idempotency.mjs"),
  ]);
  assert.match(token, /getRandomBytesAsync\(32\)/);
  assert.match(token, /output\.length !== 43/);
  assert.match(backend, /\^\[A-Za-z0-9_-\]\{43\}\$/);
});

test("private tracking and manual payment reference require the private token", async () => {
  const [client, tracking, backend] = await Promise.all([
    read("../../apps/mobile/src/api/cloudl.ts"),
    read("../../apps/mobile/app/tracking.tsx"),
    read("../../api/orders.ts"),
  ]);
  assert.match(client, /JSON\.stringify\(\{ action: "track", token \}\)/);
  assert.match(tracking, /SecureStore\.getItemAsync/);
  assert.match(tracking, /submitPaymentReference\(token/);
  assert.match(backend, /action === "payment-reference"/);
  assert.match(backend, /\["awaiting_transfer", "submitted"\]\.includes/);
  assert.match(backend, /paymentStatus: "submitted"/);
});

test("native checkout never treats client payment selection as paid", async () => {
  const [checkout, tracking] = await Promise.all([
    read("../../apps/mobile/app/checkout.tsx"),
    read("../../apps/mobile/app/tracking.tsx"),
  ]);
  assert.doesNotMatch(checkout, /paymentStatus\s*:\s*["']paid["']/);
  assert.match(checkout, /does not authorize payment/);
  assert.match(tracking, /does not confirm payment/);
});
