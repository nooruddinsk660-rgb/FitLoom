import { z } from "zod";
import type { Outcome } from "@/domain/fit-engine/types";

export const FIT_RATING = { runs_small: "Runs small", true_to_size: "True to size", runs_large: "Runs large" } as const;
export const COMFORT = { comfortable: "Comfortable", restrictive: "Restrictive" } as const;
export const SHOULDER = { comfortable: "Comfortable", tight: "Too tight", loose: "Too loose" } as const;
export const SLEEVE = { short: "Too short", right: "About right", long: "Too long" } as const;
export const FABRIC = { good: "Good quality", poor: "Not what I expected" } as const;

const key = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
export const FeedbackInput = z.object({
  fitRating: z.enum(key(FIT_RATING)).optional(), comfort: z.enum(key(COMFORT)).optional(), shoulder: z.enum(key(SHOULDER)).optional(),
  sleeve: z.enum(key(SLEEVE)).optional(), fabric: z.enum(key(FABRIC)).optional(), wouldBuyAgain: z.boolean().optional(),
  note: z.string().trim().max(200).optional().transform((s) => s || null),
}).refine((v) => [v.fitRating, v.comfort, v.shoulder, v.sleeve, v.fabric, v.wouldBuyAgain].some((x) => x !== undefined), { message: "Answer at least one question." });
export type FeedbackInput = z.infer<typeof FeedbackInput>;
export type FeedbackDTO = FeedbackInput;

/**
 * The size engine understands three outcomes. Tight signals: runs small, restrictive, tight shoulders.
 * Loose signals: runs large, loose shoulders. More tight than loose means too_tight, and the reverse means too_loose.
 * A tie falls back to the overall fit answer, and no signals at all means the size worked.
 */
export function deriveOutcome(f: Pick<FeedbackInput, "fitRating" | "comfort" | "shoulder">): Outcome {
  const tight = [f.fitRating === "runs_small", f.comfort === "restrictive", f.shoulder === "tight"].filter(Boolean).length;
  const loose = [f.fitRating === "runs_large", f.shoulder === "loose"].filter(Boolean).length;
  if (tight > loose) return "too_tight";
  if (loose > tight) return "too_loose";
  if (tight === 0) return "kept";
  return f.fitRating === "runs_small" ? "too_tight" : f.fitRating === "runs_large" ? "too_loose" : "kept";
}

/** Feedback and reviews are for things that arrived: the order is paid and marked delivered. */
export const canGiveFeedback = (status: string, fulfilment: string) => status === "PAID" && fulfilment === "DELIVERED";

const lc = (s: string) => s.toLowerCase();
export function feedbackParts(f: FeedbackDTO): string[] {
  const parts: string[] = [];
  if (f.fitRating) parts.push(`fit: ${lc(FIT_RATING[f.fitRating])}`);
  if (f.comfort) parts.push(`comfort: ${lc(COMFORT[f.comfort])}`);
  if (f.shoulder) parts.push(`shoulders: ${lc(SHOULDER[f.shoulder])}`);
  if (f.sleeve) parts.push(`sleeves: ${lc(SLEEVE[f.sleeve])}`);
  if (f.fabric) parts.push(`fabric: ${lc(FABRIC[f.fabric])}`);
  if (f.wouldBuyAgain !== undefined) parts.push(`would buy again: ${f.wouldBuyAgain ? "yes" : "no"}`);
  return parts;
}
export const describeFeedback = (f: FeedbackDTO) => feedbackParts(f).join(", ").replace(/^./, (c) => c.toUpperCase());

/** Text written to Geniffy so future sessions can use what actually worked. */
export function feedbackMemoryText(p: { productName: string; brand: string; size: string; feedback: FeedbackDTO; updated: boolean }): string {
  const note = p.feedback.note ? ` Their note: ${p.feedback.note}` : "";
  return `The shopper ${p.updated ? "updated their feedback on" : "gave feedback on"} ${p.productName} by ${p.brand} in size ${p.size}. ${describeFeedback(p.feedback)}.${note}`;
}

export const summariseOrder = (items: { productName: string; qty: number }[]) =>
  items.length === 0 ? "No items" : items.length === 1 ? items[0].productName : `${items[0].productName} and ${items.length - 1} more`;
export const formatOrderDate = (iso: string) => new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(iso));
