import { ModerationInput, ReportInput, REPORT_THRESHOLD, ReviewInput, moderationFor, screenReview, type ReviewStatus } from "@/domain/reviews/model";
import { jsonError } from "./http";

export interface PurchasedItem { productId: string; size: string; eligible: boolean }
export interface ReviewRecord { id: string; userId: string; productId: string; status: ReviewStatus }
export interface UpsertReview { orderItemId: string; productId: string; userId: string; size: string; rating: number; title: string | null; body: string | null;
  colourAccuracy: string | null; displayName: string; status: ReviewStatus; flags: string[] }
export interface ReviewStore {
  /** Ownership is part of the lookup: only the buyer's own order item is ever returned. */
  getPurchasedItem(userId: string, orderId: string, itemId: string): Promise<PurchasedItem | null>;
  upsertReview(r: UpsertReview): Promise<{ id: string }>;
  deleteReview(userId: string, orderItemId: string): Promise<boolean>;
  getReview(id: string): Promise<ReviewRecord | null>;
  addReport(reviewId: string, userId: string, reason: string): Promise<boolean>;
  countReports(reviewId: string): Promise<number>;
  setStatus(id: string, status: ReviewStatus, flags?: string[]): Promise<boolean>;
}
export interface ReviewDeps { store: ReviewStore; moderation: "auto" | "manual" }

/** A review can only come from a delivered, paid order the shopper owns. That link is what "verified purchase" means. */
export async function submitReview(d: ReviewDeps, userId: string, orderId: string, itemId: string, raw: unknown) {
  const input = ReviewInput.parse(raw);
  const item = await d.store.getPurchasedItem(userId, orderId, itemId);
  if (!item) throw jsonError(404, "Order item not found.");
  if (!item.eligible) throw jsonError(409, "You can review a product once your order is delivered.");
  const flags = screenReview([input.title, input.body, input.displayName]);
  const status = moderationFor(d.moderation, flags);
  await d.store.upsertReview({ orderItemId: itemId, productId: item.productId, userId, size: item.size, rating: input.rating, title: input.title, body: input.body,
    colourAccuracy: input.colourAccuracy ?? null, displayName: input.displayName, status, flags });
  return { status, live: status === "APPROVED" };
}

export async function withdrawReview(d: ReviewDeps, userId: string, orderItemId: string) {
  if (!(await d.store.deleteReview(userId, orderItemId))) throw jsonError(404, "You have not reviewed this item.");
}

/** Shoppers can flag a review. Enough separate reports pull it back for a human to look at; nobody is silently censored. */
export async function reportReview(d: ReviewDeps, userId: string, reviewId: string, raw: unknown) {
  const { reason } = ReportInput.parse(raw);
  const review = await d.store.getReview(reviewId);
  if (!review || review.status !== "APPROVED") throw jsonError(404, "Review not found.");
  if (review.userId === userId) throw jsonError(400, "You cannot report your own review.");
  if (!(await d.store.addReport(reviewId, userId, reason))) return { reported: true, alreadyReported: true, hidden: false };
  const hidden = (await d.store.countReports(reviewId)) >= REPORT_THRESHOLD;
  if (hidden) await d.store.setStatus(reviewId, "PENDING", ["reported by shoppers"]);
  return { reported: true, alreadyReported: false, hidden };
}

export async function moderateReview(d: ReviewDeps, reviewId: string, raw: unknown) {
  const { status } = ModerationInput.parse(raw);
  if (!(await d.store.setStatus(reviewId, status, []))) throw jsonError(404, "Review not found.");
  return { status };
}
