import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { getCatalogueItem, MENU_CATALOGUE } from "../../lib/catalogue.mjs";

test("authoritative catalogue contains unique entries with valid names and integer ETB prices", () => {
  const ids = MENU_CATALOGUE.map((entry) => entry.id);
  assert.ok(ids.length > 0);
  assert.equal(new Set(ids).size, ids.length);
  for (const entry of MENU_CATALOGUE) {
    assert.match(entry.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(entry.name.trim());
    assert.ok(entry.nameAmharic.trim());
    assert.ok(Number.isSafeInteger(entry.price) && entry.price > 0);
  }
});

test("catalogue lookup supplies the authoritative base and size-variant prices", () => {
  assert.deepEqual(getCatalogueItem("food-non-fasting-tibs"), {
    id: "food-non-fasting-tibs", name: "Tibs", nameAmharic: "ጥብስ", price: 500,
  });
  assert.equal(getCatalogueItem("mary-taylor-wine-3l").price, 5500);
  assert.equal(getCatalogueItem("mary-taylor-wine-5l").price, 8500);
  assert.throws(() => getCatalogueItem("unknown-menu-item"), /missing from the authoritative catalogue/);
});

test("server order validation and customer menus use the shared catalogue without duplicate UI prices", async () => {
  const [orders, adapter, food, drinks] = await Promise.all([
    readFile(new URL("../../api/orders.ts", import.meta.url), "utf8"),
    readFile(new URL("../../src/catalogue.ts", import.meta.url), "utf8"),
    readFile(new URL("../../src/components/FoodMenu.tsx", import.meta.url), "utf8"),
    readFile(new URL("../../src/components/DrinksMenu.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(orders, /import\s+\{\s*MENU_CATALOGUE\s*\}\s+from\s+"\.\.\/lib\/catalogue\.mjs"/);
  assert.match(adapter, /export\s+\{\s*getCatalogueItem\s*\}\s+from\s+"\.\.\/lib\/catalogue\.mjs"/);
  assert.match(food, /getCatalogueItem\(itemId\)\.price/);
  assert.match(drinks, /getCatalogueItem\(variant \? `\$\{item\.id\}-\$\{variant\.id\}` : item\.id\)\.price/);
  assert.doesNotMatch(food, /price:\s*"[0-9,]+"/);
  assert.doesNotMatch(drinks, /price:\s*[0-9]+,/);
});
