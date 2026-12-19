import { z } from "zod";
import { CATEGORIES } from "@/domain/catalogue/categories";
import type { BodyMeasurements, FitPref, Outcome } from "@/domain/fit-engine/types";

export const STYLES = ["Minimal", "Formal", "Smart casual", "Casual", "Streetwear", "Festive", "Everyday"] as const;
export const FABRICS = ["Cotton", "Linen", "Cotton blend", "Stretch", "Wool", "Silk"] as const;
export const DISLIKES = ["Tight shoulders", "Long sleeves", "Short length", "Stiff fabric", "Itchy fabric", "Thin fabric", "Heavy fabric", "Clingy fit"] as const;
export const COLOUR_OPTIONS = ["White", "Off White", "Black", "Charcoal", "Light Grey", "Navy", "Indigo", "Sky Blue", "Sand", "Khaki", "Olive", "Forest", "Maroon"] as const;
export const MEASURES = [
  ["heightCm", "Height", 100, 230], ["chestCm", "Chest", 60, 200], ["shoulderCm", "Shoulder width", 25, 80],
  ["waistCm", "Waist", 40, 200], ["sleeveCm", "Sleeve length", 30, 100], ["hipCm", "Hip", 60, 200], ["inseamCm", "Inseam", 40, 120],
] as const;
/** Fields the fit engine uses today. The rest are stored for future categories. */
export const USED_BY_ENGINE = ["chestCm", "shoulderCm"];

const blankToNull = (v: unknown) => (v === "" || v === undefined ? null : v);
const measure = (min: number, max: number) => z.preprocess(blankToNull, z.coerce.number().min(min).max(max).nullable());
const rupees = z.preprocess(blankToNull, z.coerce.number().int().min(0).max(1_000_000).nullable());
const slugs = CATEGORIES.map((c) => c.slug) as string[];

export const ProfileInput = z.object({
  preferredFit: z.enum(["slim", "regular", "relaxed"]).nullable().default(null),
  styles: z.array(z.enum(STYLES)).max(12).default([]),
  fabrics: z.array(z.enum(FABRICS)).max(12).default([]),
  colours: z.array(z.enum(COLOUR_OPTIONS)).max(16).default([]),
  categories: z.array(z.string().refine((s) => slugs.includes(s), "Unknown category")).max(8).default([]),
  brands: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  dislikes: z.array(z.enum(DISLIKES)).max(12).default([]),
  budgetMin: rupees.default(null), budgetMax: rupees.default(null),
  heightCm: measure(100, 230).default(null), chestCm: measure(60, 200).default(null), shoulderCm: measure(25, 80).default(null),
  waistCm: measure(40, 200).default(null), sleeveCm: measure(30, 100).default(null), hipCm: measure(60, 200).default(null), inseamCm: measure(40, 120).default(null),
}).refine((p) => p.budgetMin == null || p.budgetMax == null || p.budgetMin <= p.budgetMax, { message: "Minimum budget cannot exceed maximum.", path: ["budgetMax"] });
export type ProfileInput = z.infer<typeof ProfileInput>;
export type ProfileDTO = ProfileInput;

export const emptyProfile = (): ProfileDTO => ProfileInput.parse({});

/** Standard letter sizes, aligned with catalogue sizeOrder (S = 0). */
const SIZE_ORDER: Record<string, number> = { XS: -1, S: 0, M: 1, L: 2, XL: 3, XXL: 4, "3XL": 5 };
export const sizeOrderOf = (size: string): number | null => SIZE_ORDER[size.trim().toUpperCase()] ?? null;

export const HistoryInput = z.object({
  brand: z.string().trim().min(1, "Enter the brand.").max(40),
  size: z.string().trim().min(1, "Enter the size.").max(4).transform((s) => s.toUpperCase())
    .refine((s) => sizeOrderOf(s) !== null, "Use a letter size from XS to 3XL."),
  outcome: z.enum(["kept", "too_tight", "too_loose"]),
  note: z.string().trim().max(200).optional().transform((s) => s || null),
});
export type HistoryInput = z.infer<typeof HistoryInput>;
export const OUTCOME_LABEL: Record<Outcome, string> = { kept: "Fit well", too_tight: "Too tight", too_loose: "Too loose" };

export const profileToBody = (p: Pick<ProfileDTO, "chestCm" | "shoulderCm">): BodyMeasurements =>
  ({ chestCm: p.chestCm ?? undefined, shoulderCm: p.shoulderCm ?? undefined });
export const profileFit = (p: Pick<ProfileDTO, "preferredFit">): FitPref | undefined => p.preferredFit ?? undefined;

/** Text written to Geniffy. Body measurements are deliberately excluded: they stay in the database. */
export function profileMemoryText(p: ProfileDTO, today = new Date().toISOString().slice(0, 10)): string | null {
  const parts: string[] = [];
  if (p.preferredFit) parts.push(`prefers ${p.preferredFit} fit`);
  if (p.styles.length) parts.push(`likes ${p.styles.join(", ").toLowerCase()} styles`);
  if (p.fabrics.length) parts.push(`prefers ${p.fabrics.join(", ").toLowerCase()} fabrics`);
  if (p.colours.length) parts.push(`favourite colours: ${p.colours.join(", ").toLowerCase()}`);
  if (p.categories.length) parts.push(`shops for ${p.categories.join(", ")}`);
  if (p.brands.length) parts.push(`preferred brands: ${p.brands.join(", ")}`);
  if (p.dislikes.length) parts.push(`dislikes: ${p.dislikes.join(", ").toLowerCase()}`);
  if (p.budgetMin != null || p.budgetMax != null)
    parts.push(`budget ${p.budgetMin != null ? `from Rs ${p.budgetMin}` : ""}${p.budgetMin != null && p.budgetMax != null ? " " : ""}${p.budgetMax != null ? `up to Rs ${p.budgetMax}` : ""}`.trim());
  return parts.length ? `As of ${today}, the shopper's Fit Passport says: ${parts.join("; ")}.` : null;
}

export function historyMemoryText(h: { brand: string; size: string; outcome: Outcome; note: string | null }): string {
  const o = { kept: "fit well", too_tight: "was too tight", too_loose: "was too loose" }[h.outcome];
  return `The shopper reported that size ${h.size} from ${h.brand} ${o}.${h.note ? ` Their note: ${h.note}` : ""}`;
}
