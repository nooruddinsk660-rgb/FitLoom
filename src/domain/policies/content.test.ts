import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { POLICIES, contactPolicy, shippingPolicy, FOOTER_POLICY_PATHS, type Policy } from "./content";

const all = (): Policy[] => [...Object.values(POLICIES), shippingPolicy({ flatPaise: 0, freeAbovePaise: null }), contactPolicy()];
const text = (p: Policy) => p.sections.flatMap((s) => [s.heading, ...(s.paragraphs ?? []), ...(s.bullets ?? [])]).join(" ");

describe("policy content", () => {
  it("has substantive content on every page and no placeholder text", () => {
    for (const p of all()) {
      expect(p.sections.length).toBeGreaterThanOrEqual(2);
      expect(text(p)).not.toMatch(/lorem|todo|tbd|xxx|\[.*\]/i);
      for (const s of p.sections) expect((s.paragraphs?.length ?? 0) + (s.bullets?.length ?? 0)).toBeGreaterThan(0);
    }
  });
  it("describes shipping exactly as configured", () => {
    const t = (c: Parameters<typeof shippingPolicy>[0]) => text(shippingPolicy(c));
    expect(t({ flatPaise: 0, freeAbovePaise: null })).toContain("currently free on every order");
    expect(t({ flatPaise: 4900, freeAbovePaise: null })).toContain("flat ₹49 per order");
    expect(t({ flatPaise: 4900, freeAbovePaise: 99900 })).toContain("free when the items in your bag come to ₹999 or more after any discount code");
  });
  it("never invents a contact address", () => {
    expect(text(contactPolicy())).toContain("has not been set");
    expect(text(contactPolicy())).not.toMatch(/@/);
    expect(text(contactPolicy("help@fitloom.example"))).toContain("help@fitloom.example");
  });
  it("keeps the privacy promises the product keeps", () => {
    const t = text(POLICIES["privacy-policy"]);
    for (const k of ["never sent to memory", "do not scan bodies", "never as text", "Orders are kept for accounting", "not sent"]) expect(t).toContain(k);
  });
});

describe("no dead links", () => {
  const routeExists = (href: string) => existsSync(`src/app${href.split("?")[0]}/page.tsx`);
  it("every footer link points at a real page", () => {
    const src = readFileSync("src/components/layout/Footer.tsx", "utf8");
    const hrefs = [...src.matchAll(/"(\/[a-z0-9\-/]*(?:\?[^"]*)?)"/g)].map((m) => m[1]);
    expect(hrefs.length).toBeGreaterThan(8);
    expect(hrefs.filter((h) => !routeExists(h))).toEqual([]);
  });
  it("the policy paths the footer uses are all covered", () => { for (const p of FOOTER_POLICY_PATHS) expect(routeExists(p)).toBe(true); });
});
