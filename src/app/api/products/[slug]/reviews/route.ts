import { ReviewListQuery } from "@/domain/reviews/model";
import { getProductBySlug } from "@/server/catalogue";
import { apiError, jsonError } from "@/server/http";
import { getReviewSummary, listReviews } from "@/server/reviews-read";

export async function GET(req: Request, { params }: { params: { slug: string } }) {
  try {
    const q = ReviewListQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
    const p = await getProductBySlug(params.slug);
    if (!p) return jsonError(404, "Product not found");
    const [summary, list] = await Promise.all([getReviewSummary(p.id), listReviews(p.id, q.sort, q.page)]);
    return Response.json({ summary, ...list }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } });
  } catch (e) { return apiError(e); }
}
