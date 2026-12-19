import type { BodyMeasurements, FitPref, FitResult } from "@/domain/fit-engine/types";

export interface FitReport {
  result: FitResult;
  basedOn: { profileUpdatedAt: string | null; purchases: number; hasMeasurements: boolean };
  lens?: { body: BodyMeasurements; preferredFit: FitPref | null };
}

/** Plain-language meaning of each confidence level. Mirrors the engine: high needs a measurement match and at least 85% of the evidence weight; medium needs a measurement match or 40%; otherwise low. */
export const CONFIDENCE_COPY = {
  high: "Your measurements, preferences and history all contributed.",
  medium: "Some of your details were available, but not all.",
  low: "Little data was available, so treat this as a rough starting point.",
  none: "",
} as const;

const date = (iso: string) => new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(iso));

export function describeBasis(b: FitReport["basedOn"]): string {
  const parts: string[] = [];
  if (b.profileUpdatedAt) parts.push(`your Fit Passport (updated ${date(b.profileUpdatedAt)})`);
  if (b.purchases > 0) parts.push(`${b.purchases} recorded purchase${b.purchases === 1 ? "" : "s"}`);
  return parts.length ? `Based on ${parts.join(" and ")}.` : "Based on this product's size chart only.";
}

/** Only offer the Fit Passport link when something the shopper can add is missing (a seller's chart is not theirs to add). */
export const canImproveInPassport = (missing: string[]) => missing.some((m) => !m.startsWith("Seller size chart"));
