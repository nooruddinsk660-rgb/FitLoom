import { describe, expect, it } from "vitest";
import { planViewer, type DeviceSignals } from "./tier";

const base: DeviceSignals = { webgl: true, saveData: false, deviceMemoryGb: 4, cores: 6, reducedMotion: false, coarsePointer: true };

describe("planViewer", () => {
  it("gives no 3D at all without WebGL", () => expect(planViewer({ ...base, webgl: false })).toMatchObject({ tier: "none", autoLoad: false }));
  it("treats data saver, low memory and few cores as low, and never loads 3D by itself", () => {
    for (const weak of [{ saveData: true }, { deviceMemoryGb: 2 }, { cores: 2 }, { deviceMemoryGb: 1 }]) {
      const p = planViewer({ ...base, ...weak });
      expect(p).toMatchObject({ tier: "low", autoLoad: false, maxPixelRatio: 1, antialias: false });
    }
  });
  it("a typical phone is mid: a button, not an automatic download", () => expect(planViewer(base)).toMatchObject({ tier: "mid", autoLoad: false, maxPixelRatio: 1.5 }));
  it("only a strong, non-touch device loads 3D by itself", () => {
    expect(planViewer({ ...base, deviceMemoryGb: 8, cores: 8, coarsePointer: false })).toMatchObject({ tier: "high", autoLoad: true, maxPixelRatio: 2 });
    expect(planViewer({ ...base, deviceMemoryGb: 8, cores: 8, coarsePointer: true }).tier).toBe("mid");
  });
  it("data saver beats a strong device", () => expect(planViewer({ ...base, deviceMemoryGb: 16, cores: 16, coarsePointer: false, saveData: true }).autoLoad).toBe(false));
  it("reduced motion turns animation off in every tier", () => {
    for (const s of [base, { ...base, webgl: false }, { ...base, saveData: true }]) expect(planViewer({ ...s, reducedMotion: true }).animate).toBe(false);
    expect(planViewer(base).animate).toBe(true);
  });
  it("unknown signals are treated as mid, not as weak", () => expect(planViewer({ webgl: true, saveData: false, reducedMotion: false, coarsePointer: false }).tier).toBe("mid"));
});
