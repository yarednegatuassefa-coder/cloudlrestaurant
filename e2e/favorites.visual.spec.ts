import { expect, test, type Locator, type Page } from "@playwright/test";

const visualSnapshotOptions = {
  animations: "disabled",
  caret: "hide",
  maxDiffPixelRatio: 0.01,
} as const;
const heartSnapshotOptions = { ...visualSnapshotOptions, maxDiffPixelRatio: 0.03 };

async function alignScreenshotTarget(page: Page, locator: Locator) {
  await locator.evaluate((element) => {
    document.documentElement.style.scrollBehavior = "auto";
    element.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    const top = element.getBoundingClientRect().top;
    window.scrollBy({ top: top - Math.round(top), behavior: "instant" });
  });
}

test.beforeEach(async ({ page }) => {
  await page.route("**/api/menu-availability", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ soldOutItemIds: [] }),
    });
  });
});

test("food heart states and the bilingual favorites bar match visual baselines", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(async () => {
    await document.fonts.ready;
  });

  const foodCard = page.locator(".fm__item").filter({ hasText: "Beyaynetu" });
  const heart = foodCard.locator(".menu-favorite-button");
  await page.mouse.move(0, 0);
  await alignScreenshotTarget(page, heart);
  await expect(heart).toHaveScreenshot("food-heart-unsaved.png", heartSnapshotOptions);

  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(0, 0);
  await alignScreenshotTarget(page, heart);
  await expect(heart).toHaveScreenshot("food-heart-saved.png", heartSnapshotOptions);

  const favoritesFilter = page.locator(".fm__favorite-filter");
  await favoritesFilter.click();
  await expect(favoritesFilter).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(0, 0);
  const foodFavoritesTools = page.locator(".fm__favorite-tools");
  await alignScreenshotTarget(page, foodFavoritesTools);
  await expect(foodFavoritesTools).toHaveScreenshot("food-favorites-filter-active.png", visualSnapshotOptions);
});

test("drink heart and bilingual favorites filter match visual baselines", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(async () => {
    await document.fonts.ready;
  });

  const teaCard = page.locator(".drinks-menu__card").filter({ hasText: "Keshir Ginger Tea" });
  const teaHeart = teaCard.locator(".menu-favorite-button");
  await expect(teaHeart).toHaveAttribute("aria-pressed", "false");
  await page.mouse.move(0, 0);
  await alignScreenshotTarget(page, teaHeart);
  await expect(teaHeart).toHaveScreenshot("drink-heart-unsaved.png", heartSnapshotOptions);

  await teaHeart.click();
  await expect(teaHeart).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(0, 0);
  await alignScreenshotTarget(page, teaHeart);
  await expect(teaHeart).toHaveScreenshot("drink-heart-saved.png", heartSnapshotOptions);

  const favoritesFilter = page.locator(".drinks-menu__filters > .drinks-menu__filter").first();
  await favoritesFilter.click();
  await expect(favoritesFilter).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(0, 0);
  const drinksFavoritesFilter = page.locator(".drinks-menu__filters");
  await alignScreenshotTarget(page, drinksFavoritesFilter);
  await expect(drinksFavoritesFilter).toHaveScreenshot("drinks-favorites-filter-active.png", visualSnapshotOptions);
});
