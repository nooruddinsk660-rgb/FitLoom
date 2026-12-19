import type { Metadata } from "next";
import Link from "next/link";
import { ReviewQueue } from "@/components/admin/ReviewQueue";
import { ReviewQueueQuery } from "@/domain/admin/product";
import { listForModeration } from "@/server/reviews-read";
import { toSearchParams, type RawParams } from "@/lib/url";

export const metadata: Metadata = { title: "Reviews" };
const TABS = [["PENDING", "Waiting"], ["APPROVED", "Published"], ["REJECTED", "Rejected"]] as const;

export default async function AdminReviews({ searchParams }: { searchParams: RawParams }) {
  const parsed = ReviewQueueQuery.safeParse(Object.fromEntries(toSearchParams(searchParams)));
  const q = parsed.success ? parsed.data : ReviewQueueQuery.parse({});
  const items = await listForModeration(q.status, q.page);
  return (
    <div className="max-w-4xl">
      <h1 className="text-4xl">Reviews</h1>
      <p className="mt-2 max-w-prose text-sm text-muted">Every review comes from a paid order. Reviews with links or contact details, and reviews reported by several shoppers, wait here before appearing.</p>
      <nav aria-label="Status" className="mt-6 flex gap-4 text-sm">{TABS.map(([v, l]) => <Link key={v} href={`/admin/reviews?status=${v}`} aria-current={q.status === v ? "true" : undefined} className={q.status === v ? "font-semibold underline underline-offset-4" : "hover:underline"}>{l}</Link>)}</nav>
      <div className="mt-6"><ReviewQueue status={q.status} items={items} /></div>
      {items.length === 25 && <p className="mt-4 text-sm text-muted"><Link className="underline underline-offset-4" href={`/admin/reviews?status=${q.status}&page=${q.page + 1}`}>Next page</Link></p>}
    </div>
  );
}
