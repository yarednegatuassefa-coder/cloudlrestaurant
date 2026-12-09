import { expect, test } from "@playwright/test";

const trackingToken = "order-dialog-e2e-token-0123456789abcdefghijklmno";

async function addMenuItemAndOpenCart(page: import("@playwright/test").Page) {
  await page.route("**/api/menu-availability", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ soldOutItemIds: [] }) });
  });
  await page.goto("/");
  await page.locator(".fm__item").filter({ hasText: "Beyaynetu" }).getByRole("button", { name: "Add Beyaynetu to order" }).click();
  return page.getByRole("dialog");
}

test("order dialog sets initial focus, traps keyboard focus, and restores focus after Escape", async ({ page }) => {
  const dialog = await addMenuItemAndOpenCart(page);
  const addButton = page.locator(".fm__item").filter({ hasText: "Beyaynetu" }).getByRole("button", { name: "Add Beyaynetu to order" });
  const close = dialog.getByRole("button", { name: "Close order panel" });
  const whatsapp = dialog.getByRole("link", { name: /Continue with WhatsApp/ });

  await expect(close).toBeFocused();
  await whatsapp.focus();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(whatsapp).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(addButton).toBeFocused();
});

test("network retry reuses the same tracking/idempotency token", async ({ page }) => {
  const payloads: Array<{ trackingToken?: string }> = [];
  let attempts = 0;
  await page.route("**/api/menu-availability", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ soldOutItemIds: [] }) });
  });
  await page.route("**/api/payment-methods", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ methods: [{ id: "cash", label: "Cash", payment_type: "cash" }] }),
    });
  });
  await page.route("**/api/orders", async (route) => {
    attempts += 1;
    payloads.push(route.request().postDataJSON());
    if (attempts === 1) {
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Temporary network failure." }) });
      return;
    }
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        reference: "CL-IDEMPOTENCY-RETRY",
        trackingUrl: "https://www.cloudlrestaurant.com/#track/" + trackingToken,
        status: "received",
        subtotalEtb: 450,
        currency: "ETB",
      }),
    });
  });

  const dialog = await addMenuItemAndOpenCart(page);
  await dialog.getByRole("button", { name: /Continue to checkout/ }).click();
  await dialog.getByLabel("Your name").fill("Test Customer");
  await dialog.getByLabel("Mobile number").fill("+251 911 234 567");
  await dialog.getByRole("button", { name: /Place order request/ }).click();
  await expect(dialog.getByRole("alert")).toContainText("Temporary network failure");
  await dialog.getByRole("button", { name: /Place order request/ }).click();
  await expect(dialog.getByRole("heading", { name: "Request received" })).toBeVisible();

  expect(attempts).toBe(2);
  expect(payloads[0].trackingToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(payloads[1].trackingToken).toBe(payloads[0].trackingToken);
});

test("checkout reuses its idempotency key after a committed request loses its response and the drawer is reopened", async ({ page }) => {
  const requests: Array<{ trackingToken?: string }> = [];
  const committedOrders = new Map<string, { reference: string; trackingUrl: string }>();
  await page.route("**/api/menu-availability", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ soldOutItemIds: [] }) });
  });
  await page.route("**/api/payment-methods", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ methods: [{ id: "cash", label: "Cash", payment_type: "cash" }] }),
    });
  });
  await page.route("**/api/orders", async (route) => {
    const payload = route.request().postDataJSON() as { trackingToken?: string };
    requests.push(payload);
    const token = payload.trackingToken ?? "";
    let committed = committedOrders.get(token);
    if (!committed) {
      committed = {
        reference: "CL-IDEMPOTENCY-RECOVERED",
        trackingUrl: "https://www.cloudlrestaurant.com/#track/" + token,
      };
      committedOrders.set(token, committed);
    }
    if (requests.length === 1) {
      // Simulate the server committing the order before the response is lost.
      await route.abort("failed");
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        reference: committed.reference,
        trackingUrl: committed.trackingUrl,
        status: "received",
        subtotalEtb: 450,
        currency: "ETB",
      }),
    });
  });

  const dialog = await addMenuItemAndOpenCart(page);
  await dialog.getByRole("button", { name: /Continue to checkout/ }).click();
  await dialog.getByLabel("Your name").fill("Test Customer");
  await dialog.getByLabel("Mobile number").fill("+251 911 234 567");
  await dialog.getByRole("button", { name: /Place order request/ }).click();
  await expect(dialog.getByRole("alert")).toContainText(/Failed to fetch|network|connection/i);

  await dialog.getByRole("button", { name: "Close order panel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.locator(".order-cart-trigger").click();

  const reopenedDialog = page.getByRole("dialog");
  await reopenedDialog.getByRole("button", { name: /Continue to checkout/ }).click();
  await reopenedDialog.getByLabel("Your name").fill("Test Customer");
  await reopenedDialog.getByLabel("Mobile number").fill("+251 911 234 567");
  await reopenedDialog.getByRole("button", { name: /Place order request/ }).click();
  await expect(reopenedDialog.getByRole("heading", { name: "Request received" })).toBeVisible();

  expect(requests).toHaveLength(2);
  expect(requests[0]?.trackingToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(requests[1]?.trackingToken).toBe(requests[0]?.trackingToken);
  expect(committedOrders.size).toBe(1);
});

test("rapid repeated checkout submits create only one order request", async ({ page }) => {
  let createRequests = 0;
  await page.route("**/api/menu-availability", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ soldOutItemIds: [] }) });
  });
  await page.route("**/api/payment-methods", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ methods: [{ id: "cash", label: "Cash", payment_type: "cash" }] }),
    });
  });
  await page.route("**/api/orders", async (route) => {
    createRequests += 1;
    await new Promise((resolve) => setTimeout(resolve, 200));
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        reference: "CL-DOUBLE-SUBMIT-E2E",
        trackingUrl: `https://www.cloudlrestaurant.com/#track/${trackingToken}`,
        status: "received",
        subtotalEtb: 450,
        currency: "ETB",
      }),
    });
  });

  const dialog = await addMenuItemAndOpenCart(page);
  await dialog.getByRole("button", { name: /Continue to checkout/ }).click();
  await dialog.getByLabel("Your name").fill("Test Customer");
  await dialog.getByLabel("Mobile number").fill("+251 911 234 567");
  await expect(dialog.getByRole("button", { name: /Place order request/ })).toBeEnabled();

  await dialog.locator("form").evaluate((form: HTMLFormElement) => {
    form.requestSubmit();
    form.requestSubmit();
  });

  await expect(dialog.getByRole("heading", { name: "Request received" })).toBeVisible();
  expect(createRequests).toBe(1);
});

test("checkout cannot be dismissed while an order request is in flight", async ({ page }) => {
  let finishRequest!: () => void;
  const requestFinished = new Promise<void>((resolve) => { finishRequest = resolve; });
  await page.route("**/api/menu-availability", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ soldOutItemIds: [] }) });
  });
  await page.route("**/api/payment-methods", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ methods: [{ id: "cash", label: "Cash", payment_type: "cash" }] }),
    });
  });
  await page.route("**/api/orders", async (route) => {
    await requestFinished;
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        reference: "CL-CHECKOUT-DISMISS-GUARD",
        trackingUrl: "https://www.cloudlrestaurant.com/#track/" + trackingToken,
        status: "received",
        subtotalEtb: 450,
        currency: "ETB",
      }),
    });
  });

  const dialog = await addMenuItemAndOpenCart(page);
  await dialog.getByRole("button", { name: /Continue to checkout/ }).click();
  await dialog.getByLabel("Your name").fill("Test Customer");
  await dialog.getByLabel("Mobile number").fill("+251 911 234 567");
  const close = dialog.getByRole("button", { name: "Close order panel" });
  await dialog.getByRole("button", { name: /Place order request/ }).click();
  await expect(close).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  finishRequest();
  await expect(dialog.getByRole("heading", { name: "Request received" })).toBeVisible();
});
