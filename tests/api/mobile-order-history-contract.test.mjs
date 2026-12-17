import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("orders placed in checkout are saved with device-local secure tracking keys", async () => {
  const [history, checkout, orders, tracking] = await Promise.all([
    read("../../apps/mobile/src/security/order-history.ts"),
    read("../../apps/mobile/app/checkout.tsx"),
    read("../../apps/mobile/app/orders.tsx"),
    read("../../apps/mobile/app/tracking.tsx"),
  ]);
  assert.match(history, /expo-secure-store/);
  assert.match(history, /cloudl\.order\.history\.v1/);
  assert.match(history, /cloudl\.order\.tracking\./);
  assert.match(history, /MAX_HISTORY = 20/);
  assert.match(history, /getItemAsync/);
  assert.match(history, /setItemAsync/);
  assert.match(checkout, /rememberOrder\(result\.reference, pending\.token\)/);
  assert.match(orders, /getSavedOrders\(\)/);
  assert.match(orders, /router\.push\(\{ pathname: "\/tracking"/);
  assert.match(tracking, /cloudl\.order\.tracking\./);
  assert.doesNotMatch(orders, /trackingToken|token\s*:/);
});

test("mobile app metadata uses official Cloud L icon artwork", async () => {
  const config = JSON.parse(await read("../../apps/mobile/app.json"));
  assert.equal(config.expo.icon, "../../public/icons/cloudl-icon-512.png");
  assert.equal(config.expo.android.adaptiveIcon.foregroundImage, "../../public/icons/cloudl-maskable-512.png");
  assert.equal(config.expo.android.adaptiveIcon.backgroundColor, "#0B3D2E");
});


test("completed orders can safely restore currently available items into a new basket", async () => {
  const [tracking, home, api] = await Promise.all([
    read("../../apps/mobile/app/tracking.tsx"),
    read("../../apps/mobile/app/index.tsx"),
    read("../../apps/mobile/src/api/cloudl.ts"),
  ]);
  assert.match(tracking, /\["delivered", "completed"\]\.includes\(order\.status\)/);
  assert.match(tracking, /pathname: "\/", params: \{ reorder:/);
  assert.match(tracking, /order\.reorderItems\?\.map/);
  assert.match(home, /routeParams\.reorder/);
  assert.match(home, /soldOutIds\.includes\(line\.id\)/);
  assert.match(home, /SecureStore\.setItemAsync\(CART_KEY, JSON\.stringify\(next\)\)/);
  assert.match(api, /reorderItems\?: Array/);
});
