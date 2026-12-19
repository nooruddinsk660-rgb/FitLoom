import { describe, expect, it } from "vitest";
import { computeTotals } from "./totals";

const ship = { flatPaise: 4900, freeAbovePaise: 100_000 };
const cart = (subtotalPaise: number, taxIncludedPaise: number, discountPaise = 0) =>
  ({ subtotalPaise, taxIncludedPaise, coupon: discountPaise ? { code: "SAVE", discountPaise } : null });

describe("computeTotals with a coupon", () => {
  it("is unchanged without a coupon", () =>
    expect(computeTotals(cart(120_000, 5_714), ship)).toEqual({ subtotalPaise: 120_000, discountPaise: 0, couponCode: null, taxPaise: 5_714, shippingPaise: 0, totalPaise: 120_000 }));
  it("reduces the tax inside the goods in proportion", () => {
    const t = computeTotals(cart(100_000, 4_762, 10_000), ship);
    expect(t.taxPaise).toBe(4_762 - Math.round(476.2));
    expect(t.totalPaise).toBe(90_000 + 4_900); // 90,000 is below the free-shipping line
  });
  it("judges free shipping on what is actually paid for the goods", () => {
    expect(computeTotals(cart(105_000, 0), ship).shippingPaise).toBe(0);
    expect(computeTotals(cart(105_000, 0, 10_000), ship).shippingPaise).toBe(4_900);
  });
  it("a 100% coupon leaves only shipping to pay", () => {
    const t = computeTotals(cart(50_000, 2_381, 50_000), ship);
    expect(t).toMatchObject({ discountPaise: 50_000, taxPaise: 0, totalPaise: 4_900 });
  });
  it("clamps a stale discount larger than the subtotal", () => expect(computeTotals(cart(30_000, 1_429, 99_999), { flatPaise: 0, freeAbovePaise: null })).toMatchObject({ discountPaise: 30_000, totalPaise: 0, taxPaise: 0 }));
  it("never reports a coupon code when nothing was discounted", () => expect(computeTotals({ subtotalPaise: 0, taxIncludedPaise: 0, coupon: { code: "X", discountPaise: 0 } }, ship).couponCode).toBeNull());
  it("keeps total = subtotal - discount + shipping across many combinations", () => {
    for (let s = 0; s <= 400_000; s += 9_973) for (const pct of [0, 1, 7, 33, 50, 99, 100]) {
      const discount = Math.floor((s * pct) / 100), tax = Math.round((s * 5) / 105);
      const t = computeTotals(cart(s, tax, discount), ship);
      expect(t.totalPaise).toBe(t.subtotalPaise - t.discountPaise + t.shippingPaise);
      expect(t.discountPaise).toBeLessThanOrEqual(t.subtotalPaise);
      expect(t.taxPaise).toBeGreaterThanOrEqual(0);
      expect(t.taxPaise).toBeLessThanOrEqual(tax);
    }
  });
});
