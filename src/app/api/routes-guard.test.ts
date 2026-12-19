import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Walks src/app/api and checks, from the source, the promises made in docs/SECURITY.md. */
const root = "src/app/api";
const routes: { file: string; path: string; src: string; methods: string[] }[] = [];
(function walk(dir: string) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (name === "route.ts") {
      const src = readFileSync(full, "utf8");
      const methods = [...src.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]);
      routes.push({ file: full, path: "/" + full.slice(root.length - 3, -"/route.ts".length).replace(/\\/g, "/"), src, methods });
    }
  }
})(root);

/** Routes that are deliberately not protected by a browser same-origin check, with the reason. */
const NOT_SAME_ORIGIN = new Map([["/api/webhooks/razorpay", "called by Razorpay, protected by an HMAC signature"]]);

/** Split a route file into its exported handlers so each method is judged on its own code. */
const handler = (src: string, method: string) => {
  const start = src.search(new RegExp(`export\\s+(?:async\\s+)?function\\s+${method}\\b`));
  const next = src.slice(start + 1).search(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/);
  return src.slice(start, next === -1 ? undefined : start + 1 + next);
};

describe("API route guards", () => {
  it("found the routes", () => expect(routes.length).toBeGreaterThan(30));

  it("every state-changing handler checks the request came from our own site", () => {
    const missing = routes.flatMap((r) => r.methods.filter((m) => m !== "GET")
      .filter((m) => !NOT_SAME_ORIGIN.has(r.path) && !/assertSameOrigin\(/.test(handler(r.src, m))).map((m) => `${m} ${r.path}`));
    expect(missing).toEqual([]);
  });

  it("the unprotected exceptions are really signature-checked", () => {
    for (const path of NOT_SAME_ORIGIN.keys()) expect(routes.find((r) => r.path === path)!.src).toMatch(/signature/i);
  });

  it("every admin route asks for an admin", () => {
    const missing = routes.filter((r) => r.path.startsWith("/api/admin")).flatMap((r) => r.methods.filter((m) => !/requireAdmin\(/.test(handler(r.src, m))).map((m) => `${m} ${r.path}`));
    expect(missing).toEqual([]);
  });

  it("no route under /api/admin or /api/internal is readable without credentials", () => {
    const open = routes.filter((r) => /^\/api\/(admin|internal)/.test(r.path)).flatMap((r) => r.methods.filter((m) => !/requireAdmin\(|CRON_SECRET/.test(handler(r.src, m))).map((m) => `${m} ${r.path}`));
    expect(open).toEqual([]);
  });

  it("every user-scoped route identifies the user on the server", () => {
    const userRoutes = routes.filter((r) => /^\/api\/(cart|wishlist|fit-passport|memory|orders|checkout|concierge|reviews)/.test(r.path));
    const unidentified = userRoutes.flatMap((r) => r.methods.filter((m) => !/requireUserId\(|requireUser\(|getSession\(|requireAdmin\(/.test(handler(r.src, m))).map((m) => `${m} ${r.path}`));
    expect(unidentified).toEqual([]);
  });
});
