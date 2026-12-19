import { describe, expect, it } from "vitest";
import { analyzeFitLens, classifyEase } from "./model";

describe("classifyEase", () => {
  it("classifies below, inside and above target bands accurately", () => {
    expect(classifyEase(6, [8, 14])).toBe("tight");
    expect(classifyEase(8, [8, 14])).toBe("target");
    expect(classifyEase(11, [8, 14])).toBe("target");
    expect(classifyEase(14, [8, 14])).toBe("target");
    expect(classifyEase(16, [8, 14])).toBe("loose");
  });
});

describe("analyzeFitLens", () => {
  it("returns null when neither chest nor shoulder body measurement is provided", () => {
    expect(analyzeFitLens({ body: {}, garment: { chestCm: 106, shoulderCm: 44 }, cut: "regular" })).toBeNull();
  });

  it("matches fit-engine ease bands for preferredFit and cut fallback", () => {
    const out = analyzeFitLens({
      body: { chestCm: 97, shoulderCm: 43 },
      garment: { chestCm: 106, shoulderCm: 44 },
      cut: "slim",
      preferredFit: "regular",
    })!;
    expect(out.fitBand).toBe("regular");
    expect(out.missingBody).toEqual([]);
    const chest = out.zones.find((z) => z.zone === "chest")!;
    const shoulder = out.zones.find((z) => z.zone === "shoulder")!;
    expect(chest.easeCm).toBe(9);
    expect(chest.target).toEqual([8, 14]);
    expect(chest.status).toBe("target");
    expect(chest.summary).toContain("+9 cm, target 8 to 14 cm (on target)");
    expect(shoulder.easeCm).toBe(1);
    expect(shoulder.target).toEqual([0, 2]);
    expect(shoulder.status).toBe("target");
  });

  it("flags tight chest and loose shoulder clearly", () => {
    const out = analyzeFitLens({
      body: { chestCm: 102, shoulderCm: 40 },
      garment: { chestCm: 106, shoulderCm: 44 },
      cut: "regular",
    })!;
    expect(out.zones.find((z) => z.zone === "chest")?.status).toBe("tight");
    expect(out.zones.find((z) => z.zone === "shoulder")?.status).toBe("loose");
  });

  it("works honestly with only one measurement entered", () => {
    const out = analyzeFitLens({
      body: { chestCm: 96 },
      garment: { chestCm: 106, shoulderCm: 44 },
      cut: "regular",
    })!;
    expect(out.zones).toHaveLength(1);
    expect(out.zones[0].zone).toBe("chest");
    expect(out.missingBody).toEqual(["shoulder"]);
    expect(out.torsoPath).toMatch(/^M /);
    expect(out.garmentPath).toMatch(/^M /);
  });
});
