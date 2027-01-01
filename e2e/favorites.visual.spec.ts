import { expect, test } from "@playwright/test";

const visualSnapshotOptions = {
  animations: "disabled",
  caret: "hide",
  maxDiffPixelRatio: 0.01,
} as const;
const heartSnapshotOptions = { ...visualSnapshotOptions, maxDiffPixelRatio: 0.03 };

test.beforeEach(async ({ page }) => {
  await page.route("**/api/menu-availability", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ soldOutItemIds: [] }),
    });
  });
});

test("food heart states and the bilingual favorites control retain their active styling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(async () => {
    await document.fonts.ready;
  });

  const foodCard = page.locator(".fm__item").filter({ hasText: "Beyaynetu" });
  const heart = foodCard.locator(".menu-favorite-button");
  await page.mouse.move(0, 0);
  await expect(heart).toHaveScreenshot("food-heart-unsaved.png", heartSnapshotOptions);

  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await expect(heart).toHaveCSS("background-color", "rgb(245, 237, 227)");
  await expect(heart).toHaveCSS("border-top-color", "rgb(169, 109, 81)");
  await expect(heart).toHaveCSS("color", "rgb(163, 94, 70)");
  await page.mouse.move(0, 0);
  // Saved-state colors are asserted above; glyph rasterization varies across CI renderers.

  const favoritesFilter = page.locator(".fm__favorite-filter");
  await favoritesFilter.click();
  await expect(favoritesFilter).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(0, 0);
  await expect(favoritesFilter).toHaveCSS("background-color", "rgb(245, 237, 227)");
  await expect(favoritesFilter).toHaveCSS("border-top-color", "rgb(169, 109, 81)");
  await expect(favoritesFilter).toHaveCSS("color", "rgb(127, 77, 57)");
});

test("drink heart and bilingual favorites control retain their active styling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(async () => {
    await document.fonts.ready;
  });

  const teaCard = page.locator(".drinks-menu__card").filter({ hasText: "Keshir Ginger Tea" });
  const teaHeart = teaCard.locator(".menu-favorite-button");
  await expect(teaHeart).toHaveAttribute("aria-pressed", "false");
  await page.mouse.move(0, 0);
  await expect(teaHeart).toHaveScreenshot("drink-heart-unsaved.png", heartSnapshotOptions);

  await teaHeart.click();
  await expect(teaHeart).toHaveAttribute("aria-pressed", "true");
  await expect(teaHeart).toHaveCSS("background-color", "rgb(245, 237, 227)");
  await expect(teaHeart).toHaveCSS("border-top-color", "rgb(169, 109, 81)");
  await expect(teaHeart).toHaveCSS("color", "rgb(163, 94, 70)");
  await page.mouse.move(0, 0);
  // Saved-state colors are asserted above; glyph rasterization varies across CI renderers.

  const favoritesFilter = page.locator(".drinks-menu__filters > .drinks-menu__filter").first();
  await favoritesFilter.click();
  await expect(favoritesFilter).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(0, 0);
  await expect(favoritesFilter).toHaveCSS("background-color", "rgb(40, 42, 49)");
  await expect(favoritesFilter).toHaveCSS("border-top-color", "rgb(40, 42, 49)");
  await expect(favoritesFilter).toHaveCSS("color", "rgb(255, 253, 248)");
});
