import type { FitResult } from "@/domain/fit-engine/types";
import { bayesianAverage } from "@/domain/reviews/model";

export const MAX_COMPARE = 3;
export interface CompareInput {
  slug: string; name: string; brand: string; pricePaise: number; inStock: boolean;
  fit: FitResult | null; rating: { average: number | null; count: number }; seller: { name: string; verified: boolean } | null;
}
export type CriterionId = "fit" | "reviews" | "price" | "seller";
/** Documented weights. They are a stated judgement, not a measured truth, and the page says so. */
export const CRITERIA: { id: CriterionId; label: string; weight: number }[] = [
  { id: "fit", label: "Fit for you", weight: 0.35 }, { id: "reviews", label: "Verified reviews", weight: 0.25 },
  { id: "price", label: "Price", weight: 0.25 }, { id: "seller", label: "Seller verification", weight: 0.15 },
];

export function parseCompare(p: string | undefined, add?: string): string[] {
  const out: string[] = [];
  for (const s of [...(p ?? "").split(","), ...(add ? [add] : [])].map((x) => x.trim())) if (/^[a-z0-9-]{1,80}$/.test(s) && !out.includes(s)) out.push(s);
  return out.slice(0, MAX_COMPARE);
}
export const compareHref = (slugs: string[]) => (slugs.length ? `/compare?p=${slugs.join(",")}` : "/compare");

function rawScores(items: CompareInput[]): Record<CriterionId, (number | null)[]> {
  const prices = items.map((i) => i.pricePaise), lo = Math.min(...prices), hi = Math.max(...prices);
  return {
    price: items.map((i) => (hi === lo ? 1 : 1 - (i.pricePaise - lo) / (hi - lo))),
    fit: items.map((i) => (i.fit?.status === "ok" && typeof i.fit.score === "number" ? i.fit.score : null)),
    reviews: items.map((i) => (i.rating.count > 0 && i.rating.average != null ? (bayesianAverage(i.rating.average, i.rating.count) - 1) / 4 : null)),
    seller: items.map((i) => (i.seller ? (i.seller.verified ? 1 : 0) : null)),
  };
}

/**
 * Fair by construction: a criterion counts only if it is known for every product AND the products differ on it.
 * Otherwise a product with more data would be punished or rewarded for having data. Sold-out products are shown but never named best.
 */
export function compareProducts(items: CompareInput[]) {
  const raw = rawScores(items);
  const used: typeof CRITERIA = [], skipped: { id: CriterionId; label: string; reason: string }[] = [];
  for (const c of CRITERIA) {
    const col = raw[c.id];
    if (col.some((v) => v === null)) skipped.push({ id: c.id, label: c.label, reason: "not available for every product" });
    else if (new Set(col.map((v) => Math.round((v as number) * 1000))).size === 1) skipped.push({ id: c.id, label: c.label, reason: "the same for every product" });
    else used.push(c);
  }
  const wsum = used.reduce((a, c) => a + c.weight, 0);
  const overall = items.map((_, i) => (used.length ? used.reduce((a, c) => a + c.weight * (raw[c.id][i] as number), 0) / wsum : null));
  const bestIdx = (col: (number | null)[], eligible?: (i: number) => boolean) => {
    let best = -1;
    col.forEach((v, i) => { if (v !== null && (eligible?.(i) ?? true) && (best < 0 || v > (col[best] as number))) best = i; });
    return best < 0 || col.filter((v) => v === col[best]).length > 1 ? null : items[best].slug;
  };
  const bestBy = { price: bestIdx(raw.price), reviews: bestIdx(raw.reviews), fit: bestIdx(raw.fit) };

  let winner: string | null = null, explanation: string;
  const eligible = items.map((_, i) => i).filter((i) => items[i].inStock);
  if (items.length < 2) explanation = "Add another product to compare.";
  else if (eligible.length === 0) explanation = "Every product here is sold out, so none can be recommended.";
  else if (used.length < 2) explanation = "These products do not differ on enough shared information to name a best choice. Compare the rows below.";
  else {
    const w = eligible.sort((a, b) => (overall[b] as number) - (overall[a] as number) || items[a].pricePaise - items[b].pricePaise || items[a].name.localeCompare(items[b].name))[0];
    winner = items[w].slug;
    const leads = used.filter((c) => (raw[c.id][w] as number) === Math.max(...(raw[c.id] as number[]))).map((c) => c.label.toLowerCase());
    explanation = `${items[w].name} is best supported on ${used.map((c) => c.label.toLowerCase()).join(", ")}${leads.length ? `, leading on ${leads.join(" and ")}` : ""}.`;
  }
  return { overall: Object.fromEntries(items.map((it, i) => [it.slug, overall[i]])) as Record<string, number | null>, used, skipped, winner, explanation, bestBy };
}
