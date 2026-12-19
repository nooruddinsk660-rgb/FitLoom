import { describe, expect, it } from "vitest";
import { buildCatalogue } from "../../../prisma/seed-data";
import { boundsOf, drawableShirt, lerpPositions, measureShirt, shirtOutline, shirtPositions, sleeveLeftCm, SHIRT_TOPOLOGY, SPOTS, type ShirtMeasurements } from "./shirt";

const within = (got: number, want: number, pct = 1) => Math.abs(got - want) / want <= pct / 100;
const sample: ShirtMeasurements = { chestCm: 108, shoulderCm: 44, lengthCm: 72, sleeveCm: 63.5 };

describe("the drawn shirt matches the size chart", () => {
  it("reproduces chest, shoulder, length and sleeve from the mesh, within 1 percent", () => {
    const m = measureShirt(shirtPositions(sample));
    expect(within(m.chestCm, sample.chestCm)).toBe(true);
    expect(within(m.shoulderCm, sample.shoulderCm)).toBe(true);
    expect(within(m.lengthCm, sample.lengthCm)).toBe(true);
    expect(within(m.sleeveCm, sample.sleeveCm)).toBe(true);
  });
  it("does so for every size of every shirt in the demo catalogue", () => {
    const shirts = buildCatalogue().filter((p) => p.category === "shirts");
    expect(shirts.length).toBeGreaterThan(0);
    let checked = 0;
    for (const p of shirts) for (const v of p.variants) {
      const chart = drawableShirt(v); expect(chart, `${p.slug} ${v.size}`).not.toBeNull();
      const got = measureShirt(shirtPositions(chart!));
      for (const k of ["chestCm", "shoulderCm", "lengthCm", "sleeveCm"] as const) expect(within(got[k], chart![k]), `${p.slug} ${v.size} ${k}: ${got[k]} vs ${chart![k]}`).toBe(true);
      checked++;
    }
    expect(checked).toBeGreaterThan(30);
  });
  it("holds at the edges of the allowed range", () => {
    for (const m of [{ chestCm: 60, shoulderCm: 25, lengthCm: 30, sleeveCm: 10 }, { chestCm: 200, shoulderCm: 80, lengthCm: 120, sleeveCm: 100 }]) {
      const got = measureShirt(shirtPositions(m));
      for (const k of Object.keys(m) as (keyof ShirtMeasurements)[]) expect(within(got[k], m[k]), `${k}`).toBe(true);
    }
  });
  it("draws both sleeves the same length", () => expect(within(sleeveLeftCm(shirtPositions(sample)), sample.sleeveCm, 0.01)).toBe(true));
  it("is left-right symmetric", () => {
    const b = boundsOf(shirtPositions(sample));
    expect(b.maxX + b.minX).toBeCloseTo(0, 4);
  });
});

describe("sizes grow in the right direction", () => {
  it("a bigger chart gives a bigger shirt in every dimension", () => {
    const s = measureShirt(shirtPositions({ chestCm: 100, shoulderCm: 42, lengthCm: 68, sleeveCm: 61 }));
    const xl = measureShirt(shirtPositions({ chestCm: 112, shoulderCm: 46, lengthCm: 74, sleeveCm: 65 }));
    for (const k of ["chestCm", "shoulderCm", "lengthCm", "sleeveCm"] as const) expect(xl[k]).toBeGreaterThan(s[k]);
  });
  it("all numbers are finite", () => expect([...shirtPositions(sample)].every(Number.isFinite)).toBe(true));
});

describe("topology and morphing", () => {
  const a = shirtPositions({ chestCm: 100, shoulderCm: 42, lengthCm: 68, sleeveCm: 61 });
  const b = shirtPositions({ chestCm: 124, shoulderCm: 50, lengthCm: 76, sleeveCm: 67 });
  it("is the same number of vertices for every size, so sizes can be blended", () => expect(a.length).toBe(b.length));
  it("every index points at a real vertex", () => {
    const max = SHIRT_TOPOLOGY.vertexCount;
    expect([...SHIRT_TOPOLOGY.index].every((i) => i < max)).toBe(true);
    expect([...SHIRT_TOPOLOGY.seamIndex].every((i) => i < max)).toBe(true);
    expect(SHIRT_TOPOLOGY.index.length % 3).toBe(0);
    expect(SHIRT_TOPOLOGY.seamIndex.length % 2).toBe(0);
    expect(a.length).toBe(max * 3);
    for (const s of SPOTS) { expect(SHIRT_TOPOLOGY.spots[s].anchor).toBeLessThan(max); expect(SHIRT_TOPOLOGY.spots[s].line.every((i) => i < max)).toBe(true); }
  });
  it("blends exactly at the ends and in between", () => {
    const out = new Float32Array(a.length);
    expect([...lerpPositions(out, a, b, 0)]).toEqual([...a]);
    expect([...lerpPositions(out, a, b, 1)]).toEqual([...b]);
    const mid = measureShirt(lerpPositions(out, a, b, 0.5));
    expect(mid.shoulderCm).toBeCloseTo(46, 3); // shoulders blend linearly
    expect(mid.lengthCm).toBeCloseTo(72, 3);
  });
  it("can blend in place", () => {
    const c = Float32Array.from(a); lerpPositions(c, c, b, 1);
    expect([...c]).toEqual([...b]);
  });
});

describe("drawableShirt", () => {
  it("accepts a complete, sensible chart row", () => expect(drawableShirt({ ...sample, chestCm: 108 })).toEqual(sample));
  it("refuses anything incomplete or absurd instead of guessing", () => {
    expect(drawableShirt({ ...sample, sleeveCm: null })).toBeNull();
    expect(drawableShirt({ ...sample, chestCm: undefined })).toBeNull();
    expect(drawableShirt({ ...sample, shoulderCm: 12 })).toBeNull();
    expect(drawableShirt({ ...sample, lengthCm: NaN })).toBeNull();
    expect(drawableShirt({ ...sample, chestCm: 500 })).toBeNull();
  });
});

describe("outline for the poster", () => {
  it("comes from the same vertices", () => {
    const o = shirtOutline(shirtPositions(sample));
    expect(o.body.length).toBeGreaterThan(20);
    expect(o.sleeves).toHaveLength(2);
    expect(o.neck.right[0] - o.neck.left[0]).toBeCloseTo(17, 4);
    const xs = o.body.map((p) => p[0]);
    expect(Math.max(...xs)).toBeGreaterThan(sample.chestCm * 0.2); // a hanging shirt is about 0.4 of its chest measure wide
  });
});
