import { adminPage, expect, signUpThroughTheForm, test, uid, watch } from "./helpers";

test.describe.configure({ mode: "serial" });
let couponCode = "";

test("public pages render cleanly, with no browser errors and no CSP violations", async ({ page }) => {
  const problems = watch(page);
  for (const path of ["/", "/shop", "/category/tshirts", "/search?q=polo", "/login", "/signup", "/shipping-policy", "/return-policy", "/privacy-policy", "/terms", "/about", "/contact"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await expect(page.locator("h1").first(), path).toBeVisible();
  }
  expect(problems).toEqual([]);
});

test("the footer links to real policy pages, each with an honest prototype notice", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  for (const href of ["/shipping-policy", "/return-policy", "/privacy-policy", "/terms", "/about", "/contact"]) {
    await expect(footer.locator(`a[href="${href}"]`), href).toBeVisible();
    await page.goto(href);
    await expect(page.getByRole("note")).toContainText("prototype");
  }
});

test("signed-out visitors are sent to sign in, and come back to where they were going", async ({ page }) => {
  await page.goto("/cart");
  await expect(page).toHaveURL(/\/login\?next=%2Fcart/);
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
});

test("a new shopper gets a real size suggestion from a typed measurement, with its evidence", async ({ page }) => {
  const problems = watch(page);
  await signUpThroughTheForm(page);

  await page.goto("/product/pique-polo");
  await page.getByRole("button", { name: "M", exact: true }).click();
  await expect(page.getByText("We cannot suggest a size yet")).toBeVisible(); // honest before any data

  await page.goto("/fit-passport");
  await page.getByLabel(/^Chest/).fill("98");
  await page.getByLabel(/^Shoulder width/).fill("44");
  const saved = page.waitForResponse((r) => r.url().includes("/api/fit-passport") && r.request().method() === "PUT");
  await page.getByRole("button", { name: "Save Fit Passport" }).click();
  expect((await saved).status()).toBe(200);

  await page.goto("/product/pique-polo");
  await page.getByRole("button", { name: "M", exact: true }).click();
  await expect(page.getByText("We cannot suggest a size yet")).toHaveCount(0);
  await expect(page.locator("main")).toContainText(/chest/i); // the evidence is shown, not just a size

  await page.getByRole("button", { name: /Add to bag/ }).click();
  await expect(page.getByRole("link", { name: /Bag, 1 items?/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test("an admin creates a coupon and changes a setting in the real admin screens", async ({ browser, baseURL }, info) => {
  const { context, page } = await adminPage(browser, baseURL!, info.project.use);
  const problems = watch(page);
  couponCode = `E2E${uid()}`.toUpperCase().slice(0, 20);

  await page.goto("/admin/coupons");
  await page.getByRole("button", { name: "New coupon" }).click();
  await page.getByLabel("Code", { exact: true }).fill(couponCode);
  await page.getByLabel(/^Percent off/).fill("10");
  await page.getByRole("button", { name: "Create coupon" }).click();
  await expect(page.getByText("Coupon created.")).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(couponCode) })).toContainText("10% off");

  await page.goto("/admin/settings");
  await page.getByLabel(/^Low-stock warning/).fill("4");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText(/^Saved\./)).toBeVisible();

  await page.goto("/admin");
  await expect(page.locator("h1").first()).toBeVisible();
  expect(problems).toEqual([]);
  await context.close();
});

test("the bag applies a real coupon, refuses a bad one, and checkout shows the discounted total", async ({ page }) => {
  const problems = watch(page);
  await signUpThroughTheForm(page);
  await page.goto("/product/pique-polo");
  await page.getByRole("button", { name: "M", exact: true }).click();
  await page.getByRole("button", { name: /Add to bag/ }).click();
  await expect(page.getByRole("link", { name: /Bag, 1 items?/ })).toBeVisible();

  await page.goto("/cart");
  await page.getByLabel("Discount code").fill("NOPE12345");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("That code isn't valid.")).toBeVisible();

  await page.getByLabel("Discount code").fill(couponCode.toLowerCase()); // case does not matter
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText(`Discount (${couponCode})`)).toBeVisible();
  await expect(page.getByText("Items after discount")).toBeVisible();

  await page.reload(); // the discount comes from the server, so it survives a reload
  await expect(page.getByText(`Discount (${couponCode})`)).toBeVisible();

  await page.goto("/checkout");
  await expect(page.getByText(`Discount (${couponCode})`)).toBeVisible();
  expect(problems).toEqual([]);
});

test("checkout validates the address, and fails gracefully when payments are unavailable", async ({ page }) => {
  await signUpThroughTheForm(page);
  await page.goto("/product/pique-polo");
  await page.getByRole("button", { name: "L", exact: true }).click();
  await page.getByRole("button", { name: /Add to bag/ }).click();
  await expect(page.getByRole("link", { name: /Bag, 1 items?/ })).toBeVisible();
  await page.goto("/checkout");

  await page.getByRole("button", { name: /^Pay/ }).click(); // empty form
  await expect(page.locator(":invalid, [aria-invalid=true], [role=alert]").first()).toBeVisible();
  await expect(page).toHaveURL(/\/checkout/);

  await page.getByLabel("Full name").fill("E2E Shopper");
  await page.getByLabel("Mobile number").fill("9123702916");
  await page.getByLabel("Pincode").fill("700001");
  await page.getByLabel("Address", { exact: true }).fill("1 Test Road");
  await page.getByLabel("City").fill("Kolkata");
  await page.getByLabel("State").selectOption("West Bengal");
  await page.getByRole("button", { name: /^Pay/ }).click();
  // With live Razorpay keys the payment window opens (a frame from razorpay.com). Without them, the shopper gets a clear message and keeps their bag.
  // (Locators from different frames cannot be combined with .or(), so poll for either outcome.)
  const message = page.getByRole("alert").filter({ hasText: /payment service|not set up|unchanged/i }); // Next also keeps an empty route-announcer alert on every page
  await expect.poll(async () => (await message.count()) + (await page.locator('iframe[src*="razorpay.com"]').count()), { timeout: 20_000 }).toBeGreaterThan(0);
  await expect(page).toHaveURL(/\/checkout/);
  await page.goto("/cart");
  await expect(page.getByText("Pique Polo")).toBeVisible();
});

test("a customer cannot reach the admin area, and the memory page explains itself", async ({ page }) => {
  const problems = watch(page);
  await signUpThroughTheForm(page);
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin/);
  await page.goto("/account/memory");
  await expect(page.locator("h1").first()).toBeVisible();
  expect(problems).toEqual([]);
});
