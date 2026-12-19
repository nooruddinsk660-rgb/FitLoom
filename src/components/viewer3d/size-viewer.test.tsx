import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SizeViewer, type SizeRow } from "./SizeViewer";

const rows: SizeRow[] = [
  { size: "S", m: { chestCm: 100, shoulderCm: 42, lengthCm: 68, sleeveCm: 61 } },
  { size: "M", m: { chestCm: 106, shoulderCm: 44, lengthCm: 70, sleeveCm: 62.5 } },
  { size: "L", m: { chestCm: 112, shoulderCm: 46, lengthCm: 72, sleeveCm: 64 } },
];
const html = (size: string | null) => renderToStaticMarkup(<SizeViewer colourName="Sky Blue" colourHex="#8FB3D9" rows={rows} size={size} />);

describe("SizeViewer, as the server renders it (before any script runs)", () => {
  it("is honest about what it is", () => {
    const h = html("M");
    expect(h).toContain("Illustration of the garment measurements");
    expect(h).toContain("not how the cloth drapes");
    expect(h).toContain("illustrative");
  });
  it("shows a flat picture and no 3D at all", () => {
    const h = html("M");
    expect(h).toContain('data-testid="poster"');
    expect(h).toContain('data-viewer-state="poster"');
    expect(h).not.toContain("<canvas");
    expect(h).not.toContain("View in 3D"); // offered only once the device is known to support it
  });
  it("states the measurements in words, next to the picture", () => {
    expect(html("M")).toContain("Size M, Sky Blue: chest 106 cm, shoulder 44 cm, length 70 cm, sleeve 62.5 cm.");
    expect(html("L")).toContain("chest 112 cm");
  });
  it("shows the middle size until one is chosen, and says which", () => {
    expect(html(null)).toContain("Size M, Sky Blue");
    expect(html(null)).toContain("Front view of the shirt in size M, drawn to scale.");
  });
  it("has a scale bar and a named, labelled group", () => {
    const h = html("S");
    expect(h).toContain("10 cm");
    expect(h).toContain('role="group"');
    expect(h).toContain("Flat picture of the shirt.");
  });
});
