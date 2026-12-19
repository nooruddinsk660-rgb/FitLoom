import { FIT_RATING } from "@/domain/orders/feedback";
import { fitConsensus, type ReviewSummary } from "@/domain/reviews/model";
import type { PublicReview } from "@/server/reviews-read";
import { ReviewList } from "./ReviewList";
import { StarRating } from "./StarRating";

export function ReviewSummaryBars({ summary }: { summary: ReviewSummary }) {
  if (summary.count === 0) return null;
  const consensus = summary.fit ? fitConsensus(summary.fit) : null;
  return (
    <div className="grid gap-6 sm:grid-cols-[10rem_1fr] sm:items-center">
      <div>
        <p className="font-serif text-5xl leading-none">{summary.average}</p>
        <StarRating value={summary.average ?? 0} className="mt-2 block text-xl" />
        <p className="mt-1 text-sm text-muted">{summary.count} verified {summary.count === 1 ? "review" : "reviews"}</p>
      </div>
      <div>
        <ul aria-label="Rating breakdown" className="space-y-1 text-sm">
          {([5, 4, 3, 2, 1] as const).map((s) => (
            <li key={s} className="flex items-center gap-3">
              <span className="w-12 text-muted">{s} stars</span>
              <span className="h-2 flex-1 bg-line"><span className="block h-2 bg-claret" style={{ width: `${(summary.distribution[s] / summary.count) * 100}%` }} /></span>
              <span className="w-6 text-right text-muted">{summary.distribution[s]}</span>
            </li>
          ))}
        </ul>
        {(consensus || summary.wouldBuyAgainPct !== null) && (
          <p className="mt-4 text-sm">
            {consensus && <span>{consensus.share}% of {consensus.n} reviewers say it {FIT_RATING[consensus.key].toLowerCase()}. </span>}
            {summary.wouldBuyAgainPct !== null && <span>{summary.wouldBuyAgainPct}% would buy it again.</span>}
          </p>
        )}
      </div>
    </div>
  );
}

export function ReviewsSection({ slug, summary, initial, signedIn }: { slug: string; summary: ReviewSummary; initial: { reviews: PublicReview[]; total: number; page: number; pages: number }; signedIn: boolean }) {
  return (
    <section id="reviews" aria-labelledby="reviews-h" className="mt-24">
      <h2 id="reviews-h" className="text-3xl">Verified reviews</h2>
      <p className="mt-2 max-w-prose text-sm text-muted">Every review here comes from someone who bought this product. Reviews are checked before they appear.</p>
      <div className="mt-8"><ReviewSummaryBars summary={summary} /></div>
      <div className="mt-10"><ReviewList slug={slug} initial={initial} signedIn={signedIn} /></div>
    </section>
  );
}
