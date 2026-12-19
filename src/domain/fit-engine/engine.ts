import type { FitInput, FitPref, FitResult, SizeRow } from "./types";

/** Documented, configurable assumptions (garment ease over body, cm). Not clinical data. */
export const CHEST_EASE: Record<FitPref, [number, number]> = { slim: [4, 8], regular: [8, 14], relaxed: [14, 22] };
export const SHOULDER_EASE: [number, number] = [0, 2];
const TOL = { chest: 6, shoulder: 2.5 };
/** Base weights; renormalised over whichever components have data. */
export const WEIGHTS = { measurement: 0.6, history: 0.25, preference: 0.15 };
const FIT_ORDER: FitPref[] = ["slim", "regular", "relaxed"];

const clamp = (n: number) => Math.max(0, Math.min(1, n));
function rangeScore(value: number, [lo, hi]: [number, number], tol: number) {
  if (value >= lo && value <= hi) return 1;
  return clamp(1 - (value < lo ? lo - value : value - hi) / tol);
}

function measurementScore(i: FitInput, s: SizeRow): number | null {
  const stretchWiden = 1 + i.product.stretch * 0.5; // stretchier fabric tolerates more ease error
  const parts: [number, number][] = [];
  if (i.body.chestCm && s.chestCm) {
    const pref = i.preferredFit ?? i.product.cut;
    parts.push([0.6, rangeScore(s.chestCm - i.body.chestCm, CHEST_EASE[pref], TOL.chest * stretchWiden)]);
  }
  if (i.body.shoulderCm && s.shoulderCm)
    parts.push([0.4, rangeScore(s.shoulderCm - i.body.shoulderCm, SHOULDER_EASE, TOL.shoulder * stretchWiden)]);
  if (!parts.length) return null;
  const w = parts.reduce((a, [x]) => a + x, 0);
  return parts.reduce((a, [x, v]) => a + x * v, 0) / w;
}

function historyScore(i: FitInput, s: SizeRow): number | null {
  const rel = i.history.filter((h) => h.brand.toLowerCase() === i.product.brand.toLowerCase());
  if (!rel.length) return null;
  const vals = rel.map((h) =>
    h.outcome === "kept" ? clamp(1 - 0.4 * Math.abs(s.order - h.sizeOrder))
    : h.outcome === "too_tight" ? (s.order > h.sizeOrder ? 1 : 0)
    : s.order < h.sizeOrder ? 1 : 0);
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function preferenceScore(i: FitInput): number | null {
  if (!i.preferredFit) return null;
  const d = Math.abs(FIT_ORDER.indexOf(i.preferredFit) - FIT_ORDER.indexOf(i.product.cut));
  return d === 0 ? 1 : d === 1 ? 0.5 : 0;
}

export function recommendSize(i: FitInput): FitResult {
  const missing: string[] = [];
  const hasBody = !!(i.body.chestCm || i.body.shoulderCm);
  if (!hasBody) missing.push("Chest or shoulder measurement (optional)");
  if (!i.history.some((h) => h.brand.toLowerCase() === i.product.brand.toLowerCase()))
    missing.push(`Past purchase from ${i.product.brand}`);
  if (!i.product.sizes.some((s) => s.chestCm || s.shoulderCm)) missing.push("Seller size chart for this product");

  const pref = preferenceScore(i);
  const scored = i.product.sizes.filter((s) => s.inStock).map((s) => {
    const parts: [number, number | null][] = [
      [WEIGHTS.measurement, measurementScore(i, s)],
      [WEIGHTS.history, historyScore(i, s)],
      [WEIGHTS.preference, pref],
    ];
    const used = parts.filter(([, v]) => v !== null) as [number, number][];
    const weight = used.reduce((a, [w]) => a + w, 0);
    const score = weight ? used.reduce((a, [w, v]) => a + w * v, 0) / weight : 0;
    return { s, score, weight, hasMeasure: parts[0][1] !== null };
  });

  const evidence = scored[0]?.weight ?? 0;
  // Preference alone is not evidence enough to name a size.
  if (!scored.length || evidence <= WEIGHTS.preference)
    return { status: "insufficient_data", confidence: "none", factors: [], missing,
      explanation: "Not enough information to suggest a size. Compare the size chart or add an optional measurement." };

  scored.sort((a, b) => b.score - a.score || a.s.order - b.s.order);
  const [best, alt] = scored;
  const coverage = evidence / (WEIGHTS.measurement + WEIGHTS.history + WEIGHTS.preference);
  const confidence = best.hasMeasure && coverage >= 0.85 ? "high" : best.hasMeasure || coverage >= 0.4 ? "medium" : "low";
  const factors: string[] = [];
  if (best.hasMeasure) factors.push("Your measurements against this product's size chart");
  if (historyScore(i, best.s) !== null) factors.push(`Your past ${i.product.brand} purchase outcomes`);
  if (pref !== null) factors.push(`Your ${i.preferredFit} fit preference vs this ${i.product.cut} cut`);
  return {
    status: "ok", recommendedSize: best.s.size, alternativeSize: alt?.s.size,
    score: Math.round(best.score * 100) / 100, confidence, factors, missing,
    explanation: `Suggested starting size ${best.s.size} (${confidence} confidence), not a guaranteed fit. Based on: ${factors.join("; ")}.`,
  };
}
