import type { Page } from "@playwright/test";
import { expect, test, watch } from "./helpers";

const SHIRT = "/product/oxford-formal-shirt";
const viewer = (page: Page) => page.locator("section[data-viewer-state]");
/** A phone-like device: 3D is offered with a button, never downloaded on its own. */
const asMidTier = (page: Page) => page.addInitScript(() => { Object.defineProperty(navigator, "deviceMemory", { get: () => 4 }); });
/** Records every script that contains three.js, so we can say exactly when 3D was downloaded. */
function watchThree(page: Page) {
  const seen: string[] = [];
  page.on("response", async (r) => { if (r.request().resourceType() === "script") { try { if ((await r.text()).includes("WebGLRenderer")) seen.push(r.url()); } catch { /* not readable, not three */ } } });
  return seen;
}
async function pickSize(page: Page, size: string) { await page.getByRole("button", { name: size, exact: true }).click(); }
async function openViewer(page: Page) {
  await viewer(page).scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "View in 3D" }).click();
  await expect(viewer(page)).toHaveAttribute("data-viewer-state", "ready", { timeout: 20_000 });
}

test.describe("size viewer", () => {
  test("starts as a flat picture, downloads no 3D until asked, and then draws a real picture", async ({ page }) => {
    await asMidTier(page);
    const three = watchThree(page);
    const problems = watch(page); // no CSP violation and no console error, flat or in 3D
    await page.goto(SHIRT);
    await pickSize(page, "M");
    await expect(page.getByTestId("poster")).toBeVisible();
    await expect(viewer(page)).toHaveAttribute("data-viewer-state", "poster");
    await page.waitForLoadState("networkidle");
    expect(three, "three.js must not be downloaded before the shopper asks").toEqual([]);

    await openViewer(page);
    expect(three.length).toBeGreaterThan(0);
    const canvas = viewer(page).locator("canvas");
    await expect(canvas).toBeVisible();
    expect((await canvas.screenshot()).length, "the canvas must not be blank").toBeGreaterThan(8_000);
    expect(problems).toEqual([]);
  });

  test("pages without a 3D viewer never download three.js", async ({ page }) => {
    const three = watchThree(page);
    for (const path of ["/", "/shop", "/category/kurtas", "/product/cotton-kurta", "/cart"]) { await page.goto(path); await page.waitForLoadState("networkidle"); }
    await expect(page.locator("section[data-viewer-state]")).toHaveCount(0); // no viewer on a kurta
    expect(three).toEqual([]);
  });

  test("switching size changes the picture, says so, and keeps the table as the text version", async ({ page }) => {
    await asMidTier(page);
    await page.goto(SHIRT);
    await pickSize(page, "M");
    await openViewer(page);
    const before = await viewer(page).locator("canvas").screenshot();
    await pickSize(page, "XXL");
    await expect(viewer(page)).toHaveAttribute("data-size", "XXL");
    await expect(viewer(page).getByText(/Size XXL, .*: chest 124 cm, shoulder 50 cm, length 76 cm, sleeve 67 cm\./)).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: /Showing size XXL/ })).toHaveCount(1);
    await expect.poll(async () => (await viewer(page).locator("canvas").screenshot()).equals(before)).toBe(false);
    const row = page.getByRole("row", { name: /^XXL/ });
    await expect(row).toContainText("124");
    await expect(row).toContainText("67"); // sleeve column
  });

  test("works from the keyboard alone", async ({ page }) => {
    await asMidTier(page);
    await page.goto(SHIRT);
    await pickSize(page, "M");
    await openViewer(page);
    const stage = viewer(page).getByRole("group", { name: /Use the arrow keys/ });
    await stage.focus();
    await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight");
    await expect(viewer(page)).toHaveAttribute("data-yaw", "30");
    await page.keyboard.press("ArrowLeft");
    await expect(viewer(page)).toHaveAttribute("data-yaw", "15");
    await page.keyboard.press("Home");
    await expect(viewer(page)).toHaveAttribute("data-yaw", "0");
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(viewer(page)).toHaveAttribute("data-yaw", "180");
    await expect(page.getByRole("status").filter({ hasText: /Viewing the back/ })).toHaveCount(1, { timeout: 5_000 });
    await page.getByRole("button", { name: "Close 3D" }).click();
    await expect(viewer(page)).toHaveAttribute("data-viewer-state", "poster");
    await expect(viewer(page).locator("canvas")).toHaveCount(0);
  });

  test("a measurement point explains itself and points at the table", async ({ page }) => {
    await asMidTier(page);
    await page.goto(SHIRT);
    await pickSize(page, "M");
    await openViewer(page);
    await viewer(page).getByRole("button", { name: /^1\. Chest: 106 cm around the garment/ }).click();
    await expect(viewer(page).getByRole("status").filter({ hasText: "Chest: 106 cm around the garment at the underarm line." })).toBeVisible();
    await viewer(page).getByRole("link", { name: "See the table" }).click();
    await expect(page).toHaveURL(/#garment-measurements$/);
    await expect(page.getByRole("heading", { name: "Garment measurements" })).toBeVisible();
  });

  test("respects reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await asMidTier(page);
    await page.goto(SHIRT);
    await pickSize(page, "M");
    await openViewer(page);
    await pickSize(page, "L");
    await expect(viewer(page)).toHaveAttribute("data-size", "L");
    await page.getByRole("button", { name: "Side", exact: true }).click();
    await expect(viewer(page)).toHaveAttribute("data-yaw", "90");
    expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
  });

  test("without WebGL, asking for 3D gives a clear message, the flat picture and the table", async ({ page }) => {
    await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = (() => null) as never; });
    await page.goto(SHIRT);
    await pickSize(page, "M");
    await page.getByRole("button", { name: "View in 3D" }).click(); // WebGL is only probed when 3D is asked for, so page load stays light
    await expect(viewer(page)).toHaveAttribute("data-viewer-state", "unsupported");
    await expect(viewer(page).getByText("3D is not available in this browser.")).toBeVisible();
    await expect(page.getByTestId("poster")).toBeVisible();
    await expect(page.getByRole("row", { name: /^M/ })).toContainText("106");
  });

  test("recovers when the graphics context is lost", async ({ page }) => {
    await asMidTier(page);
    await page.goto(SHIRT);
    await pickSize(page, "M");
    await openViewer(page);
    await page.evaluate(() => { const c = document.querySelector("canvas")!; (c.getContext("webgl2") || c.getContext("webgl"))!.getExtension("WEBGL_lose_context")!.loseContext(); });
    await expect(viewer(page)).toHaveAttribute("data-viewer-state", "lost");
    await expect(page.getByTestId("poster")).toBeVisible(); // the flat picture is back, nothing is empty
    await page.getByRole("button", { name: "Restore 3D" }).click();
    await expect(viewer(page)).toHaveAttribute("data-viewer-state", "ready", { timeout: 20_000 });
  });

  test("a strong desktop loads 3D by itself when the viewer scrolls into view", async ({ page, isMobile }) => {
    test.skip(isMobile, "phones always get a button");
    await page.addInitScript(() => { Object.defineProperty(navigator, "deviceMemory", { get: () => 8 }); Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 8 }); });
    await page.goto(SHIRT);
    await pickSize(page, "M");
    await viewer(page).scrollIntoViewIfNeeded();
    await expect(viewer(page)).toHaveAttribute("data-viewer-state", "ready", { timeout: 20_000 });
    await expect(viewer(page)).toHaveAttribute("data-tier", "high");
  });

  test("a shirt whose chart is incomplete gets no viewer rather than a guess", async ({ page }) => {
    await page.goto("/product/cotton-kurta");
    await expect(page.getByRole("heading", { name: "Garment measurements" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Size viewer" })).toHaveCount(0);
  });
});
