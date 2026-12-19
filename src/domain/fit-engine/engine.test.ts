import { describe, expect, it } from "vitest";
import { recommendSize } from "./engine";
import type { FitInput } from "./types";

const sizes = [
  { size: "M", order: 1, inStock: true, chestCm: 104, shoulderCm: 44 },
  { size: "L", order: 2, inStock: true, chestCm: 110, shoulderCm: 46 },
  { size: "XL", order: 3, inStock: true, chestCm: 116, shoulderCm: 48 },
];
const base: FitInput = { body: {}, history: [], product: { cut: "regular", stretch: 0, brand: "Acme", sizes } };

describe("fit engine", () => {
  it("returns insufficient data with no evidence", () => {
    const r = recommendSize(base);
    expect(r.status).toBe("insufficient_data");
    expect(r.missing.length).toBeGreaterThan(0);
  });
  it("uses measurements", () => {
    const r = recommendSize({ ...base, body: { chestCm: 94, shoulderCm: 42 }, preferredFit: "regular" });
    expect(r.recommendedSize).toBe("M");
    expect(r.confidence).toBe("medium");
  });
  it("history shifts size up after a too-tight outcome", () => {
    const r = recommendSize({ ...base, history: [{ brand: "Acme", sizeOrder: 1, outcome: "too_tight" }] });
    expect(["L", "XL"]).toContain(r.recommendedSize);
  });
  it("never recommends out-of-stock sizes", () => {
    const p = { ...base.product, sizes: sizes.map((s) => (s.size === "M" ? { ...s, inStock: false } : s)) };
    const r = recommendSize({ ...base, product: p, body: { chestCm: 98 } });
    expect(r.recommendedSize).not.toBe("M");
  });
});
