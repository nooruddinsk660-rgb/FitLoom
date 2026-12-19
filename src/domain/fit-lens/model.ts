import { CHEST_EASE, SHOULDER_EASE } from "@/domain/fit-engine/engine";
import type { BodyMeasurements, FitPref } from "@/domain/fit-engine/types";

export type EaseStatus = "tight" | "target" | "loose";

export interface ZoneEase {
  zone: "chest" | "shoulder";
  label: string;
  bodyCm: number;
  garmentCm: number;
  easeCm: number; // garment - body
  target: [number, number];
  status: EaseStatus;
  summary: string;
}

export interface FitLensAnalysis {
  fitBand: FitPref;
  zones: ZoneEase[];
  missingBody: Array<"chest" | "shoulder">;
  /** Parametric tailor's dress-form outline scaled from chest & shoulder (no face, gender, or skin tone). */
  torsoPath: string;
  garmentPath: string;
  shoulderLineY: number;
  chestLineY: number;
  torsoHalfW: number;
  shoulderHalfW: number;
  garmentChestHalfW: number;
  garmentShoulderHalfW: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const fmt = (n: number) => (n > 0 ? `+${r1(n)}` : String(r1(n)));

export function classifyEase(easeCm: number, [lo, hi]: [number, number]): EaseStatus {
  if (easeCm < lo) return "tight";
  if (easeCm > hi) return "loose";
  return "target";
}

const STATUS_WORD: Record<EaseStatus, string> = {
  tight: "tight",
  target: "on target",
  loose: "loose",
};

/**
 * Pure Fit Lens calculation (S2).
 * Uses the exact same ease bands as `src/domain/fit-engine/engine.ts` (single source of truth).
 * Chest and shoulder only — nothing else is drawn or implied.
 */
export function analyzeFitLens(input: {
  body: BodyMeasurements;
  garment: { chestCm?: number | null; shoulderCm?: number | null };
  cut: FitPref;
  preferredFit?: FitPref | null;
}): FitLensAnalysis | null {
  const fitBand: FitPref = input.preferredFit ?? input.cut;
  const zones: ZoneEase[] = [];
  const missingBody: Array<"chest" | "shoulder"> = [];

  if (input.garment.chestCm != null) {
    if (input.body.chestCm != null && input.body.chestCm > 0) {
      const easeCm = r1(input.garment.chestCm - input.body.chestCm);
      const target = CHEST_EASE[fitBand];
      const status = classifyEase(easeCm, target);
      zones.push({
        zone: "chest",
        label: "Chest",
        bodyCm: r1(input.body.chestCm),
        garmentCm: r1(input.garment.chestCm),
        easeCm,
        target,
        status,
        summary: `Chest ${fmt(easeCm)} cm, target ${target[0]} to ${target[1]} cm (${STATUS_WORD[status]})`,
      });
    } else {
      missingBody.push("chest");
    }
  }

  if (input.garment.shoulderCm != null) {
    if (input.body.shoulderCm != null && input.body.shoulderCm > 0) {
      const easeCm = r1(input.garment.shoulderCm - input.body.shoulderCm);
      const target = SHOULDER_EASE;
      const status = classifyEase(easeCm, target);
      zones.push({
        zone: "shoulder",
        label: "Shoulder",
        bodyCm: r1(input.body.shoulderCm),
        garmentCm: r1(input.garment.shoulderCm),
        easeCm,
        target,
        status,
        summary: `Shoulder ${fmt(easeCm)} cm, target ${target[0]} to ${target[1]} cm (${STATUS_WORD[status]})`,
      });
    } else {
      missingBody.push("shoulder");
    }
  }

  if (zones.length === 0) return null;

  // Map centimetres to an abstract SVG coordinate space (320x210, centered at x=160).
  // Scale uses 1 cm = 2.6 px for flat shoulder width and circumference / pi -> width estimate for chest.
  const cx = 160;
  const shoulderLineY = 58;
  const chestLineY = 114;
  const waistY = 178;
  const neckHalf = 19;
  const neckY = 36;

  const bodyShoulderCm = input.body.shoulderCm ?? ((input.garment.shoulderCm ?? 44) - 1);
  const garmentShoulderCm = input.garment.shoulderCm ?? bodyShoulderCm + 1;
  const bodyChestCm = input.body.chestCm ?? ((input.garment.chestCm ?? 104) - 10);
  const garmentChestCm = input.garment.chestCm ?? bodyChestCm + 10;

  // Keep forms visually proportional and always neatly inside 320px width.
  const pxPerCm = 2.55;
  const shoulderHalfW = r1(Math.min(76, Math.max(40, (bodyShoulderCm / 2) * pxPerCm)));
  const garmentShoulderHalfW = r1(Math.min(92, Math.max(38, (garmentShoulderCm / 2) * pxPerCm)));
  const torsoHalfW = r1(Math.min(70, Math.max(36, (bodyChestCm / Math.PI) * 0.5 * pxPerCm * 1.32)));
  const garmentChestHalfW = r1(Math.min(90, Math.max(34, (garmentChestCm / Math.PI) * 0.5 * pxPerCm * 1.32)));

  const buildOutline = (sh: number, ch: number, yShift = 0) => {
    const sy = shoulderLineY + yShift;
    const cy = chestLineY + yShift;
    const hy = waistY;
    const wBottom = r1(ch * 0.88);
    return [
      `M ${r1(cx - neckHalf)} ${neckY}`,
      `L ${r1(cx - sh)} ${sy}`,
      `L ${r1(cx - ch)} ${cy}`,
      `L ${r1(cx - wBottom)} ${hy}`,
      `L ${r1(cx + wBottom)} ${hy}`,
      `L ${r1(cx + ch)} ${cy}`,
      `L ${r1(cx + sh)} ${sy}`,
      `L ${r1(cx + neckHalf)} ${neckY}`,
      `Q ${cx} ${r1(neckY + 9)} ${r1(cx - neckHalf)} ${neckY}`,
      "Z",
    ].join(" ");
  };

  return {
    fitBand,
    zones,
    missingBody,
    torsoPath: buildOutline(shoulderHalfW, torsoHalfW, 0),
    garmentPath: buildOutline(garmentShoulderHalfW, garmentChestHalfW, -3),
    shoulderLineY,
    chestLineY,
    torsoHalfW,
    shoulderHalfW,
    garmentChestHalfW,
    garmentShoulderHalfW,
  };
}
