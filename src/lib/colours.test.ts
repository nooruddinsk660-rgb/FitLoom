import { describe, expect, it } from "vitest";
import { colourHex, contrastRatio, HEX, INK, PAPER, readableOn } from "./colours";

describe("contrast", () => {
  it("matches the published WCAG values", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 2);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBe(1);
  });
  it("picks the better of paper and ink", () => {
    expect(readableOn("#1F2A44")).toBe("paper");
    expect(readableOn("#EDE8DC")).toBe("ink");
  });
  it("gives every product tile colour, and the fallback, text that passes AA for small text", () => {
    const bgs = [...Object.values(HEX), colourHex("a colour we have never heard of")];
    const failing = bgs.filter((bg) => contrastRatio(bg, readableOn(bg) === "paper" ? PAPER : INK) < 4.5);
    expect(failing).toEqual([]);
  });
});
