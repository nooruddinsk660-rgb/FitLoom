"use client";
import Link from "next/link";
import { useState } from "react";
import { COMFORT, FABRIC, FIT_RATING, SHOULDER, SLEEVE, formatOrderDate } from "@/domain/orders/feedback";
import { COLOUR_ACCURACY, REPORT_REASONS } from "@/domain/reviews/model";
import type { PublicReview } from "@/server/reviews-read";
import { StarRating } from "./StarRating";

type Page = { reviews: PublicReview[]; total: number; page: number; pages: number };
const SORTS = [["recent", "Most recent"], ["highest", "Highest rated"], ["lowest", "Lowest rated"]] as const;
const label = <T extends Record<string, string>>(m: T, k: string | null) => (k && k in m ? m[k].toLowerCase() : null);

function fitLine(f: NonNullable<PublicReview["fit"]>) {
  const parts = [label(FIT_RATING, f.fitRating) && `fit: ${label(FIT_RATING, f.fitRating)}`, label(COMFORT, f.comfort) && `comfort: ${label(COMFORT, f.comfort)}`,
    label(SHOULDER, f.shoulder) && `shoulders: ${label(SHOULDER, f.shoulder)}`, label(SLEEVE, f.sleeve) && `sleeves: ${label(SLEEVE, f.sleeve)}`,
    label(FABRIC, f.fabric) && `fabric: ${label(FABRIC, f.fabric)}`, typeof f.wouldBuyAgain === "boolean" ? `would buy again: ${f.wouldBuyAgain ? "yes" : "no"}` : null].filter(Boolean);
  return parts.length ? parts.join(", ").replace(/^./, (c) => c.toUpperCase()) : null;
}

export function ReviewList({ slug, initial, signedIn }: { slug: string; initial: Page; signedIn: boolean }) {
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>("recent");
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [reporting, setReporting] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function load(s: typeof sort, page: number, append: boolean) {
    setLoading(true); setErr(null);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(slug)}/reviews?sort=${s}&page=${page}`);
      const d = await res.json().catch(() => null);
      if (!res.ok) { setErr(d?.error ?? "Could not load reviews."); return; }
      setSort(s); setData((p) => (append ? { ...d, reviews: [...p.reviews, ...d.reviews] } : d));
    } catch { setErr("Network error. Try again."); } finally { setLoading(false); }
  }

  async function report(id: string, reason: string) {
    const res = await fetch(`/api/reviews/${id}/report`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }) }).catch(() => null);
    const d = await res?.json().catch(() => null);
    setReporting(null); setNote(res?.ok ? "Thanks. We will take a look." : d?.error ?? "Could not send your report.");
  }

  if (data.total === 0)
    return <p className="border border-line bg-paper p-6 text-sm text-muted">No reviews yet. Reviews come from people who bought this product. Bought it? <Link href="/orders" className="underline underline-offset-4">Review it from your orders.</Link></p>;

  return (
    <div>
      <nav aria-label="Sort reviews" className="flex flex-wrap gap-4 text-sm">
        {SORTS.map(([v, l]) => <button key={v} type="button" onClick={() => load(v, 1, false)} aria-pressed={sort === v} className={sort === v ? "font-semibold underline underline-offset-4" : "hover:underline"}>{l}</button>)}
      </nav>
      <p role="status" className="mt-3 text-sm text-muted">{note}</p>
      <p role="alert" className="text-sm text-danger">{err}</p>
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {data.reviews.map((r) => {
          const fit = r.fit && fitLine(r.fit);
          return (
            <li key={r.id} className="py-6">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><StarRating value={r.rating} /><span className="text-xs text-ok">Verified purchase</span></div>
              {r.title && <h3 className="mt-2 font-serif text-xl">{r.title}</h3>}
              {r.body && <p className="mt-2 max-w-prose whitespace-pre-line">{r.body}</p>}
              <p className="mt-3 text-sm text-muted">Bought size {r.size}{r.colourAccuracy && r.colourAccuracy in COLOUR_ACCURACY ? `. Colour: ${COLOUR_ACCURACY[r.colourAccuracy as keyof typeof COLOUR_ACCURACY].toLowerCase()}` : ""}{fit ? `. ${fit}` : ""}.</p>
              <p className="mt-1 text-xs text-muted">{r.displayName}, {formatOrderDate(r.createdAt)}</p>
              {signedIn && (reporting === r.id ? (
                <div className="mt-2 flex flex-wrap gap-2 text-sm" role="group" aria-label="Reason for reporting">
                  {Object.entries(REPORT_REASONS).map(([k, v]) => <button key={k} type="button" onClick={() => report(r.id, k)} className="border border-line px-2 py-1 hover:border-ink">{v}</button>)}
                  <button type="button" onClick={() => setReporting(null)} className="underline underline-offset-4">Cancel</button>
                </div>
              ) : <button type="button" onClick={() => setReporting(r.id)} className="mt-2 text-xs underline underline-offset-4">Report this review</button>)}
            </li>
          );
        })}
      </ul>
      {data.page < data.pages && <button type="button" disabled={loading} onClick={() => load(sort, data.page + 1, true)} className="mt-6 h-11 border border-ink px-6 hover:bg-ink hover:text-paper">{loading ? "Loading" : "Show more reviews"}</button>}
    </div>
  );
}
