import type { Page } from "@playwright/test";
import { expect, signUpThroughTheForm, test } from "./helpers";

/** What a keyboard or zoom user experiences. WCAG 2.4.1, 2.4.7, 2.1.1, 3.3.1 and 1.4.10. */

const focusIndicator = (page: Page) => page.evaluate(() => {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el === document.body) return null;
  const s = getComputedStyle(el);
  const outline = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0;
  const shadow = s.boxShadow !== "none";
  const label = `${el.tagName.toLowerCase()}${el.getAttribute("href") ? `[href=${el.getAttribute("href")}]` : ""} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30)}"`;
  return { ok: outline || shadow, label };
});

test.describe("keyboard and focus", () => {
  test("the skip link is first, shows when focused, and moves focus into the page", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
    await page.keyboard.press("Tab");
    await expect(page.locator("#main :focus")).toHaveCount(1); // the next stop is in the content, not back in the header
  });

  test("every stop on the way through the home page has a visible focus indicator", async ({ page }) => {
    await page.goto("/");
    const missing: string[] = [];
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("Tab");
      const f = await focusIndicator(page);
      if (f && !f.ok) missing.push(f.label);
    }
    expect(missing).toEqual([]);
  });

  test("the size picker is operable with the keyboard alone", async ({ page }) => {
    await signUpThroughTheForm(page); // the bag is for signed-in shoppers
    await page.goto("/product/pique-polo");
    const m = page.getByRole("button", { name: "M", exact: true });
    await m.focus();
    await page.keyboard.press("Enter");
    await expect(m).toHaveAttribute("aria-pressed", "true");
    const add = page.getByRole("button", { name: /Add to bag/ });
    await expect(add).toBeEnabled();
    await add.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("link", { name: /Bag, 1 items?/ })).toBeVisible();
  });

  test("the mobile menu opens, and Escape closes it and puts focus back", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the menu button only exists on small screens");
    await page.goto("/");
    const open = page.getByRole("button", { name: "Open menu" });
    await open.click();
    const nav = page.getByRole("dialog").or(page.getByRole("navigation", { name: /mobile|menu|main/i })).first();
    await expect(nav).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(nav).toBeHidden();
    await expect(page.getByRole("button", { name: /Open menu/ })).toBeFocused();
  });

  test("a failed checkout submit puts focus on the problem", async ({ page }) => {
    await signUpThroughTheForm(page);
    await page.goto("/product/pique-polo");
    await page.getByRole("button", { name: "M", exact: true }).click();
    await page.getByRole("button", { name: /Add to bag/ }).click();
    await expect(page.getByRole("link", { name: /Bag, 1 items?/ })).toBeVisible();
    await page.goto("/checkout");
    await page.getByRole("button", { name: /^Pay/ }).click();
    await expect(page.getByLabel("Full name")).toBeFocused(); // the first field that needs attention
  });

  test("pages reflow at 320px wide with no sideways scrolling (WCAG 1.4.10)", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    const wide: string[] = [];
    for (const path of ["/", "/shop", "/product/pique-polo", "/compare?p=pique-polo,oversized-tee,cotton-crew-tee", "/login", "/signup", "/return-policy", "/privacy-policy"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 1) wide.push(`${path} overflows by ${over}px`);
    }
    expect(wide).toEqual([]);
  });
});
