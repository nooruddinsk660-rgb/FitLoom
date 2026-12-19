import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { adminPage, expect, signUpThroughTheForm, test } from "./helpers";

/** WCAG 2.2 AA, as promised in the product principles. Fails on any violation axe can find. */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]; // best-practice adds heading order, landmarks and a single h1

async function scan(page: Page, report: Record<string, string[]>, label: string) {
  await page.waitForLoadState("networkidle");
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  if (violations.length) report[label] = violations.map((v) => `${v.id} [${v.impact}] x${v.nodes.length}: ${v.help} (e.g. ${v.nodes[0].target.join(" ")})`);
}
const visit = async (page: Page, report: Record<string, string[]>, path: string) => { await page.goto(path); await scan(page, report, path); };

test.describe("accessibility: axe, WCAG 2.2 AA", () => {
  test("public pages", async ({ page }) => {
    const report: Record<string, string[]> = {};
    for (const path of ["/", "/shop", "/category/tshirts", "/search?q=polo", "/compare?p=pique-polo,oversized-tee,cotton-crew-tee", "/login", "/signup",
      "/shipping-policy", "/return-policy", "/privacy-policy", "/terms", "/about", "/contact"]) await visit(page, report, path);
    await page.goto("/product/pique-polo");
    await page.getByRole("button", { name: "M", exact: true }).click();
    await scan(page, report, "/product/pique-polo (size chosen)");
    expect(report).toEqual({});
  });

  test("the product page with the size viewer, flat and in 3D", async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(navigator, "deviceMemory", { get: () => 4 }); });
    const report: Record<string, string[]> = {};
    await page.goto("/product/oxford-formal-shirt");
    await page.getByRole("button", { name: "M", exact: true }).click();
    await scan(page, report, "/product/oxford-formal-shirt (flat picture)");
    await page.getByRole("button", { name: "View in 3D" }).click();
    await expect(page.locator("section[data-viewer-state]")).toHaveAttribute("data-viewer-state", "ready", { timeout: 20_000 });
    await scan(page, report, "/product/oxford-formal-shirt (3D ready)");
    await page.getByRole("button", { name: /^1\. Chest: / }).click();
    await scan(page, report, "/product/oxford-formal-shirt (3D, a measurement explained)");
    expect(report).toEqual({});
  });

  test("signed-in shopper pages", async ({ page }) => {
    const report: Record<string, string[]> = {};
    await signUpThroughTheForm(page);
    await page.goto("/product/pique-polo");
    await page.getByRole("button", { name: "M", exact: true }).click();
    await page.getByRole("button", { name: /Add to bag/ }).click();
    await expect(page.getByRole("link", { name: /Bag, 1 items?/ })).toBeVisible();
    for (const path of ["/fit-passport", "/cart", "/checkout", "/orders", "/wishlist", "/account/memory", "/concierge"]) await visit(page, report, path);
    await page.goto("/cart");
    await page.getByLabel("Discount code").fill("NOPE12345");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("That code isn't valid.")).toBeVisible();
    await scan(page, report, "/cart (with an error message)");
    expect(report).toEqual({});
  });

  test("admin pages", async ({ browser, baseURL }, info) => {
    const { context, page } = await adminPage(browser, baseURL!, info.project.use);
    const report: Record<string, string[]> = {};
    for (const path of ["/admin", "/admin/products", "/admin/inventory", "/admin/orders", "/admin/reviews", "/admin/customers", "/admin/coupons", "/admin/settings"]) await visit(page, report, path);
    await page.goto("/admin/coupons");
    await page.getByRole("button", { name: "New coupon" }).click();
    await scan(page, report, "/admin/coupons (form open)");
    expect(report).toEqual({});
    await context.close();
  });
});
