import { expect, test as base, type APIRequestContext, type Browser, type Page } from "@playwright/test";

export { expect };

/**
 * The app rate-limits sign-ups and sign-ins per client address, and the suite makes dozens of accounts from one machine.
 * Each test therefore presents its own address through x-forwarded-for, exactly as separate visitors behind a proxy would.
 * (This works because the limiter trusts that header. See "Known gaps" in docs/SECURITY.md.)
 */
const fakeClient = () => `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}`;
export const test = base.extend({
  extraHTTPHeaders: async ({}, use) => { await use({ "x-forwarded-for": fakeClient() }); },
});

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const PASSWORD = "longenough123";
export const ADMIN = { name: "Admin", email: "admin@example.com", password: PASSWORD };

/** Everything the browser itself complains about: CSP violations, uncaught errors. Expected 4xx from the API are not problems. */
export function watch(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    const t = m.text();
    if (/Content Security Policy|Refused to/i.test(t)) problems.push(`csp: ${t}`);
    else if (m.type() === "error" && !/Failed to load resource/.test(t)) problems.push(`console: ${t}`);
  });
  return problems;
}

export async function signUpThroughTheForm(page: Page, email = `e2e-${uid()}@test.com`) {
  await page.goto("/signup");
  await page.getByLabel("Name").fill("E2E Shopper");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByLabel(/Remember my shopping/).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/signup"));
  return email;
}

export async function adminPage(browser: Browser, baseURL: string, project: object) {
  const context = await browser.newContext({ ...project, baseURL, extraHTTPHeaders: { "x-forwarded-for": fakeClient() } });
  const origin = { Origin: new URL(baseURL).origin };
  const api: APIRequestContext = context.request;
  let res = await api.post("/api/auth/signup", { data: ADMIN, headers: origin });
  if (res.status() === 409) res = await api.post("/api/auth/login", { data: { email: ADMIN.email, password: ADMIN.password }, headers: origin });
  expect(res.ok(), `admin sign-in failed with ${res.status()}. Is ADMIN_EMAILS=admin@example.com set?`).toBe(true);
  return { context, page: await context.newPage() };
}

