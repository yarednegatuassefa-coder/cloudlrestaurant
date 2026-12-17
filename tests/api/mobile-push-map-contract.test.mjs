import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("delivery checkout requires a selected map pin and sends coordinates to the existing order API", async () => {
  const [checkout, picker, backend] = await Promise.all([
    read("../../apps/mobile/app/checkout.tsx"),
    read("../../apps/mobile/src/components/DeliveryMapPicker.tsx"),
    read("../../api/orders.ts"),
  ]);
  assert.match(checkout, /DeliveryMapPicker/);
  assert.match(checkout, /deliveryLatitude === null \|\| deliveryLongitude === null/);
  assert.match(checkout, /deliveryLatitude: fulfillment === "delivery" \? deliveryLatitude : null/);
  assert.match(checkout, /deliveryLongitude: fulfillment === "delivery" \? deliveryLongitude : null/);
  assert.match(picker, /tile\.openstreetmap\.org/);
  assert.match(picker, /onMessage/);
  assert.match(picker, /Number\.isFinite/);
  assert.match(backend, /parseDeliveryCoordinates\(body\.deliveryLatitude, body\.deliveryLongitude, fulfillment\)/);
  assert.match(backend, /delivery_latitude/);
});

test("push notifications require explicit opt-in and a private tracking token", async () => {
  const [checkout, push, client, backend, staff, migration] = await Promise.all([
    read("../../apps/mobile/app/checkout.tsx"),
    read("../../apps/mobile/src/notifications/push.ts"),
    read("../../apps/mobile/src/api/cloudl.ts"),
    read("../../api/orders.ts"),
    read("../../api/admin/orders/[id].ts"),
    read("../../db/migrations/011_customer_push_notifications.sql"),
  ]);
  assert.match(checkout, /wantsPushUpdates/);
  assert.match(checkout, /if \(wantsPushUpdates\)/);
  assert.match(checkout, /enableOrderPush\(pending\.token\)/);
  assert.match(push, /requestPermissionsAsync/);
  assert.match(push, /getExpoPushTokenAsync/);
  assert.match(push, /registerPushToken\(token, result\.data\)/);
  assert.match(client, /action: "push-register"/);
  assert.match(backend, /action === "push-register"/);
  assert.match(backend, /tracking_token_hash=\$1/);
  assert.match(backend, /ExpoPushToken/);
  assert.match(staff, /dispatchExpoOrderUpdate\(pool, orderId, order\.public_reference, next, message\)/);
  assert.match(migration, /customer_push_tokens/);
  assert.match(migration, /consented_at timestamptz/);
  assert.match(migration, /is_active boolean NOT NULL DEFAULT true/);
});

test("push registration is best-effort and never changes order/payment authority", async () => {
  const [checkout, staff, push] = await Promise.all([
    read("../../apps/mobile/app/checkout.tsx"),
    read("../../api/admin/orders/[id].ts"),
    read("../../lib/server/expo-push.mjs"),
  ]);
  assert.match(checkout, /Order creation is authoritative; push setup can be retried later/);
  assert.match(staff, /expo_push_dispatch_failed/);
  assert.match(push, /https:\/\/exp\.host\/--\/api\/v2\/push\/send/);
  assert.doesNotMatch(push, /DATABASE_URL|payment_status\s*=|UPDATE public\.orders/);
});
