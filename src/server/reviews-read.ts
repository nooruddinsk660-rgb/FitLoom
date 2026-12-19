import { db } from "@/lib/db";
import { aggregateReviews, type ReviewStatus, type ReviewSummary } from "@/domain/reviews/model";

export const REVIEWS_PAGE = 10;
export type ReviewSort = "recent" | "highest" | "lowest";
const ORDER = { recent: [{ createdAt: "desc" as const }, { id: "desc" as const }], highest: [{ rating: "desc" as const }, { createdAt: "desc" as const }], lowest: [{ rating: "asc" as const }, { createdAt: "desc" as const }] };

export interface PublicReview {
  id: string; rating: number; title: string | null; body: string | null; colourAccuracy: string | null; displayName: string; size: string; createdAt: string;
  fit: { fitRating: string | null; comfort: string | null; shoulder: string | null; sleeve: string | null; fabric: string | null; wouldBuyAgain: boolean | null } | null;
}

/** Only approved reviews count anywhere on the storefront. */
export async function getReviewSummary(productId: string): Promise<ReviewSummary> {
  const rows = await db.review.findMany({ where: { productId, status: "APPROVED" }, take: 5000,
    select: { rating: true, orderItem: { select: { feedback: { select: { fitRating: true, wouldBuyAgain: true } } } } } });
  return aggregateReviews(rows.map((r) => ({ rating: r.rating, fitRating: r.orderItem.feedback?.fitRating, wouldBuyAgain: r.orderItem.feedback?.wouldBuyAgain })));
}

export async function listReviews(productId: string, sort: ReviewSort, page: number) {
  const where = { productId, status: "APPROVED" };
  const [total, rows] = await db.$transaction([
    db.review.count({ where }),
    db.review.findMany({ where, orderBy: ORDER[sort], skip: (page - 1) * REVIEWS_PAGE, take: REVIEWS_PAGE, include: { orderItem: { select: { feedback: true } } } }),
  ]);
  const reviews: PublicReview[] = rows.map((r) => {
    const f = r.orderItem.feedback;
    return { id: r.id, rating: r.rating, title: r.title, body: r.body, colourAccuracy: r.colourAccuracy, displayName: r.displayName, size: r.size, createdAt: r.createdAt.toISOString(),
      fit: f ? { fitRating: f.fitRating, comfort: f.comfort, shoulder: f.shoulder, sleeve: f.sleeve, fabric: f.fabric, wouldBuyAgain: f.wouldBuyAgain } : null };
  });
  return { reviews, total, page, pages: Math.max(1, Math.ceil(total / REVIEWS_PAGE)) };
}

export async function getRatingMap(productIds: string[]): Promise<Record<string, { average: number; count: number }>> {
  if (productIds.length === 0) return {};
  const rows = await db.review.groupBy({ by: ["productId"], where: { productId: { in: productIds }, status: "APPROVED" }, _avg: { rating: true }, _count: { rating: true } });
  return Object.fromEntries(rows.map((r) => [r.productId, { average: Math.round((r._avg.rating ?? 0) * 10) / 10, count: r._count.rating }]));
}

export type MyReview = { rating: number; title: string | null; body: string | null; colourAccuracy: string | null; displayName: string; status: ReviewStatus };
export async function getMyReviews(userId: string, orderId: string): Promise<Record<string, MyReview>> {
  const rows = await db.review.findMany({ where: { userId, orderItem: { orderId } } });
  return Object.fromEntries(rows.map((r) => [r.orderItemId, { rating: r.rating, title: r.title, body: r.body, colourAccuracy: r.colourAccuracy, displayName: r.displayName, status: r.status as ReviewStatus }]));
}

/** For the admin queue. Includes why a review was held and how often it was reported. */
export async function listForModeration(status: ReviewStatus, page: number) {
  const rows = await db.review.findMany({ where: { status }, orderBy: { createdAt: "asc" }, skip: (page - 1) * 25, take: 25, include: { _count: { select: { reports: true } }, product: { select: { name: true, slug: true } } } });
  return rows.map((r) => ({ id: r.id, product: r.product, rating: r.rating, title: r.title, body: r.body, displayName: r.displayName, flags: r.flags, reports: r._count.reports, createdAt: r.createdAt.toISOString() }));
}
