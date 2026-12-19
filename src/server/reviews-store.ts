import { db } from "@/lib/db";
import type { ReviewStatus } from "@/domain/reviews/model";
import type { ReviewStore, UpsertReview } from "./reviews-core";

export class PrismaReviewStore implements ReviewStore {
  async getPurchasedItem(userId: string, orderId: string, itemId: string) {
    const item = await db.orderItem.findFirst({ where: { id: itemId, orderId, order: { userId } }, select: { size: true, slug: true, variantId: true, order: { select: { status: true, fulfilmentStatus: true } } } });
    if (!item) return null;
    const productId = (await db.variant.findUnique({ where: { id: item.variantId }, select: { productId: true } }))?.productId
      ?? (await db.product.findUnique({ where: { slug: item.slug }, select: { id: true } }))?.id;
    return productId ? { productId, size: item.size, eligible: item.order.status === "PAID" && item.order.fulfilmentStatus === "DELIVERED" } : null;
  }
  async upsertReview(r: UpsertReview) {
    const { orderItemId, productId, userId, size, ...rest } = r;
    return db.review.upsert({ where: { orderItemId }, create: { orderItemId, productId, userId, size, ...rest }, update: rest, select: { id: true } });
  }
  async deleteReview(userId: string, orderItemId: string) { return (await db.review.deleteMany({ where: { userId, orderItemId } })).count === 1; }
  getReview(id: string) { return db.review.findUnique({ where: { id }, select: { id: true, userId: true, productId: true, status: true } }) as Promise<{ id: string; userId: string; productId: string; status: ReviewStatus } | null>; }
  async addReport(reviewId: string, userId: string, reason: string) { return (await db.reviewReport.createMany({ data: [{ reviewId, userId, reason }], skipDuplicates: true })).count === 1; }
  countReports(reviewId: string) { return db.reviewReport.count({ where: { reviewId } }); }
  async setStatus(id: string, status: ReviewStatus, flags?: string[]) { return (await db.review.updateMany({ where: { id }, data: { status, ...(flags && { flags }) } })).count === 1; }
}
