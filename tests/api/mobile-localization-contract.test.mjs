import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("customer language choice persists across all customer screens", async () => {
  const [i18n, home, checkout, tracking, orders, reservation] = await Promise.all([
    read("../../apps/mobile/src/i18n.ts"),
    read("../../apps/mobile/app/index.tsx"),
    read("../../apps/mobile/app/checkout.tsx"),
    read("../../apps/mobile/app/tracking.tsx"),
    read("../../apps/mobile/app/orders.tsx"),
    read("../../apps/mobile/app/reservation.tsx"),
  ]);

  assert.match(i18n, /cloudl\.language\.v1/);
  assert.match(i18n, /SecureStore\.getItemAsync/);
  assert.match(i18n, /SecureStore\.setItemAsync/);
  assert.match(home, /useCustomerLanguage\(\)/);
  assert.match(checkout, /useCustomerLanguage\(\)/);
  assert.match(tracking, /useCustomerLanguage\(\)/);
  assert.match(orders, /useCustomerLanguage/);
  assert.match(reservation, /useCustomerLanguage/);
  for (const screen of [checkout, tracking]) {
    assert.match(screen, /setLanguage\("en"\)/);
    assert.match(screen, /setLanguage\("am"\)/);
    assert.match(screen, /languageSwitch/);
  }
});

test("checkout presents bilingual fulfillment, consent and safety guidance", async () => {
  const checkout = await read("../../apps/mobile/app/checkout.tsx");
  assert.match(checkout, /በራስ መውሰድ/);
  assert.match(checkout, /የማድረሻ አድራሻ/);
  assert.match(checkout, /በምግብ ቤቱ መመገብ/);
  assert.match(checkout, /የSMS ክፍያ/);
  assert.match(checkout, /የመጨረሻውን ድምር/);
  assert.match(checkout, /line\.nameAmharic/);
});

test("tracking localizes statuses, fulfillment, payment and post-order actions", async () => {
  const [tracking, i18n] = await Promise.all([
    read("../../apps/mobile/app/tracking.tsx"),
    read("../../apps/mobile/src/i18n.ts"),
  ]);
  assert.match(tracking, /localizedStatus\(order\.status, language\)/);
  assert.match(tracking, /localizedStatus\(order\.payment_status, language\)/);
  assert.match(tracking, /AppState\.currentState === "active"/);
  assert.match(tracking, /AppState\.addEventListener\("change"/);
  assert.match(tracking, /requestVersion\.current/);
  assert.match(tracking, /requestId !== requestVersion\.current/);
  assert.match(tracking, /setNotice\(localizedMessage\(result\.message, languageRef\.current\)\)/);
  assert.match(tracking, /setInterval\(\(\) =>/);
  assert.match(tracking, /nameAmharic/);
  assert.match(tracking, /am-ET/);
  assert.match(tracking, /የትዕዛዝ ማጠቃለያ/);
  assert.match(tracking, /የክፍያ መመሪያ/);
  assert.match(tracking, /አስተያየት ይላኩ/);
  assert.match(i18n, /needs_clarification/);
  assert.match(i18n, /awaiting_transfer/);
});


test("customer-facing translations cover every staff-managed order status", async () => {
  const [i18n, staffTransitions] = await Promise.all([
    read("../../apps/mobile/src/i18n.ts"),
    read("../../api/admin/orders/[id].ts"),
  ]);
  for (const status of [
    "received", "confirmed", "needs_clarification", "declined", "cancelled",
    "preparing", "ready_for_pickup", "out_for_delivery", "delivered", "completed",
  ]) {
    assert.match(staffTransitions, new RegExp(status));
    assert.match(i18n, new RegExp(status));
  }
});
