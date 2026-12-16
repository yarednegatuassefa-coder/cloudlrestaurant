import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("native tracking actions are backed by the order API", async () => {
  const [client, tracking, backend] = await Promise.all([
    read("../../apps/mobile/src/api/cloudl.ts"),
    read("../../apps/mobile/app/tracking.tsx"),
    read("../../api/orders.ts"),
  ]);

  for (const action of ["track", "edit", "payment-reference", "sms-preferences", "feedback"]) {
    assert.ok(backend.includes(`action === "${action}"`), `missing backend action: ${action}`);
  }
  assert.match(client, /action: "edit"/);
  assert.match(client, /action: "sms-preferences"/);
  assert.match(client, /action: "feedback"/);
  assert.match(tracking, /editOrderItems\(token, items\)/);
  assert.match(tracking, /saveSmsPreferences\(token, wantsSmsUpdates, wantsSmsMarketing\)/);
  assert.match(tracking, /submitOrderFeedback\(token, feedbackRating, feedbackComment\.trim\(\)\)/);
});

test("customer order editing is feature-gated and server-authoritative", async () => {
  const backend = await read("../../api/orders.ts");
  assert.match(backend, /customerEditingEnabled\(req\)/);
  assert.match(backend, /\["received", "needs_clarification"\]\.includes\(order\.status\)/);
  assert.match(backend, /order\.payment_status === "unpaid"/);
  assert.match(backend, /catalog\.get\(itemId\)/);
  assert.match(backend, /Number\.isInteger\(quantity\)/);
  assert.match(backend, /MENU_AVAILABILITY_LOCK_SQL/);
  assert.match(backend, /is_sold_out=true FOR SHARE/);
  assert.match(backend, /UPDATE public\.orders SET subtotal_etb=\$2, total_etb=\$2/);
  assert.match(backend, /code: "order_not_editable"/);
  assert.match(backend, /Choose a supported order or reservation action/);
});

test("SMS order updates and marketing preferences are separate explicit choices", async () => {
  const [backend, tracking] = await Promise.all([
    read("../../api/orders.ts"),
    read("../../apps/mobile/app/tracking.tsx"),
  ]);
  assert.match(backend, /typeof body\.wantsSmsUpdates !== "boolean"/);
  assert.match(backend, /typeof body\.wantsSmsMarketing !== "boolean"/);
  assert.match(backend, /'transactional'/);
  assert.match(backend, /'marketing'/);
  assert.match(backend, /body\.wantsSmsUpdates \? "granted" : "revoked"/);
  assert.match(backend, /body\.wantsSmsMarketing \? "granted" : "revoked"/);
  assert.match(tracking, /SMS updates about this order/);
  assert.match(tracking, /Occasional offers and marketing by SMS/);
});

test("feedback is restricted to completed or delivered orders and validated server-side", async () => {
  const [backend, tracking] = await Promise.all([
    read("../../api/orders.ts"),
    read("../../apps/mobile/app/tracking.tsx"),
  ]);
  assert.match(backend, /Number\.isInteger\(rating\) \|\| rating < 1 \|\| rating > 5/);
  assert.match(backend, /!\["delivered", "completed"\]\.includes\(order\.status\)/);
  assert.match(backend, /ON CONFLICT \(order_id\) DO UPDATE/);
  assert.match(tracking, /\["delivered", "completed"\]\.includes\(order\.status\)/);
});


test("native menu categories are derived from stable catalogue IDs and bilingual", async () => {
  const home = await read("../../apps/mobile/app/index.tsx");
  assert.match(home, /item\.id\.startsWith\("food-non-fasting-"\)/);
  assert.match(home, /item\.id\.startsWith\("food-fasting-"\)/);
  assert.match(home, /item\.id\.startsWith\("food-american-"\)/);
  assert.match(home, /return "Drinks"/);
  assert.match(home, /setSelectedCategory\(category\)/);
  assert.match(home, /ሁሉም/);
  assert.match(home, /የፍስክ/);
  assert.match(home, /የጾም/);
});
