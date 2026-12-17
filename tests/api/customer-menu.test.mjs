import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { getCustomerMenu } from "../../lib/customer-menu.mjs";
import { MENU_CATALOGUE } from "../../lib/catalogue.mjs";

test("customer menu exposes the authoritative catalogue in ETB without internal fields", () => {
  const menu = getCustomerMenu();
  assert.equal(menu.currency, "ETB");
  assert.equal(menu.items.length, MENU_CATALOGUE.length);

  for (const [index, item] of menu.items.entries()) {
    const source = MENU_CATALOGUE[index];
    assert.deepEqual(item, {
      id: source.id,
      name: source.name,
      nameAmharic: source.nameAmharic,
      priceEtb: source.price,
      category: source.id.startsWith("food-non-fasting-") ? "Non-fasting" : source.id.startsWith("food-fasting-") ? "Fasting" : source.id.startsWith("food-american-") ? "American" : "Drinks",
      categoryAmharic: source.id.startsWith("food-non-fasting-") ? "የፍስክ ምግቦች" : source.id.startsWith("food-fasting-") ? "የጾም ምግቦች" : source.id.startsWith("food-american-") ? "አሜሪካን" : "መጠጦች",
      ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
      ...(source.size ? { size: source.size } : {}),
    });
    assert.equal(Number.isSafeInteger(item.priceEtb), true);
    assert.ok(item.priceEtb > 0);
  }
});

test("customer menu does not expose database or payment configuration", () => {
  const serialized = JSON.stringify(getCustomerMenu());
  assert.doesNotMatch(serialized, /account_number|merchant_id|qr_code|DATABASE_URL|payment_destination/i);
});

test("GET /api/menu is read-only and safely cacheable", async () => {
  const source = await readFile(new URL("../../api/menu.ts", import.meta.url), "utf8");
  assert.match(source, /req\.method !== "GET"/);
  assert.match(source, /res\.setHeader\("Allow", "GET"\)/);
  assert.match(source, /public, max-age=60, s-maxage=60, stale-while-revalidate=300/);
  assert.match(source, /getCustomerMenu\(\)/);
  assert.doesNotMatch(source, /pool\.query|DATABASE_URL|payment/i);
});


test("customer menu attaches only explicit, item-matched restaurant photography", () => {
  const items = new Map(getCustomerMenu().items.map((item) => [item.id, item]));
  assert.ok(items.get("food-non-fasting-dulet").imageUrl.endsWith("/assets/restaurant/dishes/dulet-240.webp"));
  assert.ok(items.get("food-fasting-beyaynetu").imageUrl.endsWith("/assets/restaurant/dish-beyaynetu-240.webp"));
  assert.ok(items.get("food-american-special-pizza").imageUrl.endsWith("/assets/restaurant/dish-special-pizza-240.webp"));
  assert.ok(items.get("coffee").imageUrl.endsWith("/assets/drinks/coffee-240.webp"));
  assert.equal(items.get("food-non-fasting-pasta-with-meat").imageUrl, undefined);
  assert.equal(items.get("food-american-special-burger").imageUrl, undefined);
});


test("every published customer image URL points to an existing optimized WebP asset", async () => {
  const items = getCustomerMenu().items.filter((item) => item.imageUrl);
  assert.ok(items.length >= 30);
  for (const item of items) {
    const url = new URL(item.imageUrl);
    assert.equal(url.origin, "https://www.cloudlrestaurant.com");
    assert.ok(url.pathname.endsWith("-240.webp"));
    const localPath = `../../public${url.pathname}`;
    const bytes = await readFile(new URL(localPath, import.meta.url));
    assert.ok(bytes.byteLength > 1000, `image asset missing or unexpectedly small: ${item.id}`);
  }
});
