import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/menu-availability", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ soldOutItemIds: [] }) });
  });
});

test("food menu category filters expose selected state and update the result count", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const allFilter = page.getByRole("button", { name: /All dishes/ });
  const fastingFilter = page.locator(".fm__tabs button").filter({ hasText: "Fasting Foods" });
  const americanFilter = page.locator(".fm__tabs button").filter({ hasText: "American Foods" });

  await expect(allFilter).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".fm__result-count")).toHaveText("43 dishes shown");

  await fastingFilter.click();
  await expect(fastingFilter).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".fm__sections .fm__category")).toHaveCount(1);
  await expect(page.locator(".fm__sections")).toContainText("Beyaynetu");
  await expect(page.locator(".fm__result-count")).toHaveText("19 dishes shown");

  await page.locator(".fm__search").fill("Beyaynetu");
  await expect(page.locator(".fm__result-count")).toHaveText("1 dishes shown");
  await expect(page.locator(".fm__sections")).toContainText("Beyaynetu");

  await americanFilter.click();
  await expect(americanFilter).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".fm__result-count")).toHaveText("0 dishes shown");
  await expect(page.locator(".fm__empty")).toContainText("No dishes found.");

  await allFilter.click();
  await expect(allFilter).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".fm__result-count")).toHaveText("1 dishes shown");
});

test("food menu category filters remain keyboard-operable and wrap on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");

  const nonFasting = page.locator(".fm__tabs button").filter({ hasText: "Non-Fasting Foods" });
  await nonFasting.focus();
  await page.keyboard.press("Enter");
  await expect(nonFasting).toHaveAttribute("aria-pressed", "true");

  const metrics = await page.locator(".fm__tabs").evaluate((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
    height: element.getBoundingClientRect().height,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
  expect(metrics.height).toBeGreaterThan(35);
});
