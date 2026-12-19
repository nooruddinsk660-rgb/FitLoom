import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FitLens } from "./FitLens";

describe("FitLens", () => {
  it("renders honest tailor's form with text ease numbers and legend", () => {
    const out = html(
      <FitLens
        body={{ chestCm: 97, shoulderCm: 43 }}
        garment={{ size: "M", chestCm: 106, shoulderCm: 44 }}
        cut="regular"
      />
    );
    expect(out).toContain("Fit Lens — size M");
    expect(out).toContain("Chest +9 cm, target 8 to 14 cm (on target)");
    expect(out).toContain("Shoulder +1 cm, target 0 to 2 cm (on target)");
    expect(out).toContain("Tight (below target, diagonal hatch)");
    expect(out).toContain("never a body scan or cloth simulation");
  });

  it("prompts for optional measurements when none exist", () => {
    const out = html(
      <FitLens
        body={{}}
        garment={{ size: "L", chestCm: 112, shoulderCm: 46 }}
        cut="regular"
      />
    );
    expect(out).toContain("Fit Passport");
    expect(out).toContain("compare size L");
  });
});
