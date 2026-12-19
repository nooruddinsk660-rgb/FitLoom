import { z } from "zod";

export const STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export type ReviewStatus = (typeof STATUSES)[number];
export const COLOUR_ACCURACY = { accurate: "Matches the photos", slightly_different: "Slightly different", very_different: "Very different" } as const;
export const REPORT_REASONS = { spam: "Spam or advertising", offensive: "Offensive", not_a_review: "Not about this product", personal_info: "Shares personal information", other: "Something else" } as const;
export const REPORT_THRESHOLD = 3; // this many different reports pull a review back for a human to re-check
export const MIN_SAMPLE = 3;       // fewer answers than this are not shown as a consensus

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
export const ReviewInput = z.object({
  rating: z.number({ required_error: "Choose a star rating.", invalid_type_error: "Choose a star rating." }).int().min(1, "Choose a star rating.").max(5),
  title: z.string().trim().max(80, "Keep the title under 80 characters.").optional().transform((s) => s || null),
  body: z.string().trim().max(1000, "Keep the review under 1,000 characters.").optional().transform((s) => s || null),
  colourAccuracy: z.enum(keys(COLOUR_ACCURACY)).optional(),
  displayName: z.string().trim().min(2, "Use at least 2 characters.").max(30, "Keep the name under 30 characters.").regex(/^[\p{L}\p{N} .'-]+$/u, "Use letters, numbers and spaces only."),
});
export type ReviewInput = z.infer<typeof ReviewInput>;
export const ReportInput = z.object({ reason: z.enum(keys(REPORT_REASONS)) });

/** "Asha Rao" becomes "Asha R.". Email addresses and full surnames are never shown by default. */
export function defaultDisplayName(name: string | null | undefined) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Verified buyer";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

const URL_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|in|net|org|io|co|shop|store)\b)/i;
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const PHONE_RE = /(\+?91)?[6-9]\d{9}/;
const REPEAT_RE = /(.)\1{7,}/u;
const shouting = (t: string) => { const l = t.replace(/[^A-Za-z]/g, ""); return l.length >= 20 && l.replace(/[^A-Z]/g, "").length / l.length > 0.7; };

/** Cheap, explainable checks. A flag never rejects a review: it sends it to a human before it appears. */
export function screenReview(texts: (string | null | undefined)[]): string[] {
  const t = texts.filter(Boolean).join(" \n ");
  const flags: string[] = [];
  if (URL_RE.test(t)) flags.push("contains a link");
  if (EMAIL_RE.test(t) || PHONE_RE.test(t.replace(/[\s-]/g, ""))) flags.push("contains contact details");
  if (REPEAT_RE.test(t)) flags.push("repeated characters");
  if (shouting(t)) flags.push("written in capitals");
  return flags;
}
export const moderationFor = (mode: "auto" | "manual", flags: string[]): ReviewStatus => (mode === "manual" || flags.length > 0 ? "PENDING" : "APPROVED");

export interface AggregateRow { rating: number; fitRating?: string | null; wouldBuyAgain?: boolean | null }
export interface ReviewSummary {
  count: number; average: number | null; distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  fit: { runs_small: number; true_to_size: number; runs_large: number; n: number } | null; wouldBuyAgainPct: number | null;
}
export function aggregateReviews(rows: AggregateRow[]): ReviewSummary {
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as ReviewSummary["distribution"];
  rows.forEach((r) => { if (r.rating >= 1 && r.rating <= 5) distribution[r.rating as 1 | 2 | 3 | 4 | 5]++; });
  const count = Object.values(distribution).reduce((a, b) => a + b, 0);
  const sum = ([1, 2, 3, 4, 5] as const).reduce((a, s) => a + s * distribution[s], 0);
  const fits = rows.filter((r) => r.fitRating === "runs_small" || r.fitRating === "true_to_size" || r.fitRating === "runs_large");
  const again = rows.filter((r) => typeof r.wouldBuyAgain === "boolean");
  return {
    count, average: count ? Math.round((sum / count) * 10) / 10 : null, distribution,
    fit: fits.length >= MIN_SAMPLE ? { runs_small: fits.filter((r) => r.fitRating === "runs_small").length, true_to_size: fits.filter((r) => r.fitRating === "true_to_size").length, runs_large: fits.filter((r) => r.fitRating === "runs_large").length, n: fits.length } : null,
    wouldBuyAgainPct: again.length >= MIN_SAMPLE ? Math.round((again.filter((r) => r.wouldBuyAgain).length / again.length) * 100) : null,
  };
}
/** Few reviews are pulled toward a neutral prior so one 5-star review cannot outrank fifty 4.6-star ones. */
export const bayesianAverage = (average: number, count: number, prior = 3.5, weight = 5) => (count * average + weight * prior) / (count + weight);
export const fitConsensus = (f: NonNullable<ReviewSummary["fit"]>) => {
  const top = (["runs_small", "true_to_size", "runs_large"] as const).map((k) => [k, f[k]] as const).sort((a, b) => b[1] - a[1])[0];
  return { key: top[0], share: Math.round((top[1] / f.n) * 100), n: f.n };
};

export const REVIEW_SORTS = ["recent", "highest", "lowest"] as const;
export const ReviewListQuery = z.object({ sort: z.enum(REVIEW_SORTS).default("recent"), page: z.coerce.number().int().min(1).max(500).default(1) });
export const ModerationInput = z.object({ status: z.enum(["APPROVED", "REJECTED"]) });
