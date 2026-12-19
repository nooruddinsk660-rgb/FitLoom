import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildCatalogue } from "../../../prisma/seed-data";
import { toPublicProduct, toProductFit, type ProductRow } from "@/domain/catalogue/mappers";
import { recommendSize } from "@/domain/fit-engine/engine";
import { canImproveInPassport, describeBasis, type FitReport } from "@/domain/fit-passport/report";
import { FitPanel } from "./FitPanel";
import { VariantPicker } from "./VariantPicker";

const noop = () => {};
const row = (slug: string): ProductRow => {
  const p = buildCatalogue().find((x) => x.slug === slug)!;
  return { ...p, id: "p", seller: null, variants: p.variants.map((v, i) => ({ ...v, id: `v${i}`, status: "ACTIVE", priceOverridePaise: null })) } as ProductRow;
};
const report = (over: Partial<FitReport["result"]> = {}): FitReport => ({
  result: { status: "ok", recommendedSize: "L", alternativeSize: "M", score: 0.9, confidence: "medium", factors: ["Your measurements against this product's size chart"],
    missing: ["Past purchase from Tantu"], explanation: "x", ...over },
  basedOn: { profileUpdatedAt: "2026-12-11T10:00:00Z", purchases: 2, hasMeasurements: true },
});
const panel = (state: Parameters<typeof FitPanel>[0]["state"], canPick = () => true) =>
  html(<FitPanel state={state} slug="oxford-formal-shirt" onRetry={noop} onPick={noop} canPick={canPick} />);

describe("report helpers", () => {
  it("describes the evidence", () => {
    expect(describeBasis({ profileUpdatedAt: "2026-12-11T10:00:00Z", purchases: 1, hasMeasurements: true })).toMatch(/Fit Passport \(updated .*Dec 2026\) and 1 recorded purchase\./);
    expect(describeBasis({ profileUpdatedAt: null, purchases: 0, hasMeasurements: false })).toBe("Based on this product's size chart only.");
  });
  it("offers the Passport link only for things the shopper can add", () => {
    expect(canImproveInPassport(["Seller size chart for this product"])).toBe(false);
    expect(canImproveInPassport(["Past purchase from Tantu"])).toBe(true);
  });
});

describe("evidence rules", () => {
  it("history cannot overturn a clear measurement mismatch", () => {
    const product = toProductFit(row("oxford-formal-shirt"));
    // Chest 94 suits S/M for a regular cut. History says L was fine, but L is far too big on measurements.
    const r = recommendSize({ body: { chestCm: 90, shoulderCm: 40 }, preferredFit: "regular", history: [{ brand: "Tantu", sizeOrder: 2, outcome: "kept" }], product });
    expect(["S", "M"]).toContain(r.recommendedSize);
  });
});

describe("FitPanel states", () => {
  it("signed out prompts to sign in with a return path", () => {
    const out = panel({ status: "signed_out" });
    expect(out).toContain("/login?next=%2Fproduct%2Foxford-formal-shirt"); expect(out).toContain("/signup");
  });
  it("loading is announced as busy", () => expect(panel({ status: "loading" })).toContain('aria-busy="true"'));
  it("error offers retry", () => expect(panel({ status: "error" })).toContain("Try again"));
  it("ok shows size, reasons, gaps, basis and honest wording", () => {
    const out = panel({ status: "ready", data: report() });
    expect(out).toContain(">L<"); expect(out).toContain("Alternative: M"); expect(out).toContain("medium confidence");
    expect(out).toContain("Why this size"); expect(out).toContain("Past purchase from Tantu"); expect(out).toContain("/fit-passport");
    expect(out).toContain("Select size L"); expect(out).toContain("not a guaranteed fit");
  });
  it("disables picking an unavailable size", () => expect(panel({ status: "ready", data: report() }, () => false).match(/disabled=""/g)?.length).toBe(2));
  it("insufficient data says so and points to the size chart", () => {
    const out = panel({ status: "ready", data: report({ status: "insufficient_data", recommendedSize: undefined, alternativeSize: undefined, confidence: "none", factors: [], explanation: "Not enough information." }) });
    expect(out).toContain("We cannot suggest a size yet."); expect(out).not.toContain("Select size");
  });
});

describe("VariantPicker integration", () => {
  const pub = toPublicProduct(row("oxford-formal-shirt"));
  it("shows the sign-in prompt when signed out", () => expect(html(<VariantPicker product={pub} />)).toContain("Sign in and add your measurements"));
  it("shows the loading state when signed in", () => expect(html(<VariantPicker product={pub} signedIn />)).toContain("Checking your fit."));
});
