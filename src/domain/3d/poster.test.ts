import { describe, expect, it } from "vitest";
import { shirtPositions } from "./shirt";
import { shirtPoster } from "./poster";

const m = { chestCm: 108, shoulderCm: 44, lengthCm: 72, sleeveCm: 63.5 };
describe("shirtPoster", () => {
  const p = shirtPoster(shirtPositions(m));
  it("produces closed shapes with finite numbers", () => {
    for (const d of [p.body, ...p.sleeves]) { expect(d.startsWith("M")).toBe(true); expect(d.endsWith("Z")).toBe(true); expect(d).not.toMatch(/NaN|Infinity/); }
    expect(p.sleeves).toHaveLength(2);
  });
  it("fits a view box that holds the whole garment, in centimetres", () => {
    const [x, , w, h] = p.viewBox.split(" ").map(Number);
    expect(w).toBeGreaterThan(80); expect(h).toBeGreaterThan(72);
    expect(x).toBeLessThan(-40);
    expect(p.scaleBar.length).toBe(10);
  });
  it("a bigger size draws a bigger poster at the same scale", () => {
    const big = shirtPoster(shirtPositions({ chestCm: 124, shoulderCm: 50, lengthCm: 76, sleeveCm: 67 }));
    expect(big.width).toBeGreaterThan(p.width); expect(big.height).toBeGreaterThan(p.height);
  });
});
