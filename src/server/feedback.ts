import { db } from "@/lib/db";
import { deriveOutcome, canGiveFeedback, feedbackMemoryText, type FeedbackDTO, type FeedbackInput } from "@/domain/orders/feedback";
import { sizeOrderOf } from "@/domain/fit-passport/model";
import { remember } from "./fit-passport";
import { jsonError } from "./http";

const toDTO = (f: any): FeedbackDTO => ({ fitRating: f.fitRating ?? undefined, comfort: f.comfort ?? undefined, shoulder: f.shoulder ?? undefined,
  sleeve: f.sleeve ?? undefined, fabric: f.fabric ?? undefined, wouldBuyAgain: f.wouldBuyAgain ?? undefined, note: f.note ?? null });

/** One feedback per order item, editable. It feeds the size engine (via the derived outcome) and the shopper's memory. */
export async function saveItemFeedback(userId: string, orderId: string, itemId: string, input: FeedbackInput) {
  const order = await db.order.findFirst({ where: { id: orderId, userId }, include: { items: true } }); // ownership is part of the query
  if (!order) throw jsonError(404, "Order not found.");
  if (!canGiveFeedback(order.status, order.fulfilmentStatus)) throw jsonError(409, "You can share feedback once your order is delivered.");
  const item = order.items.find((i) => i.id === itemId);
  if (!item) throw jsonError(404, "Item not found.");
  const variant = await db.variant.findUnique({ where: { id: item.variantId }, select: { sizeOrder: true } });
  const sizeOrder = variant?.sizeOrder ?? sizeOrderOf(item.size);
  if (sizeOrder == null) throw jsonError(409, "We could not match this size to the size chart yet.");

  const outcome = deriveOutcome(input);
  const data = { userId, brand: item.brand, size: item.size, sizeOrder, outcome, note: input.note, source: "order", productSlug: item.slug,
    fitRating: input.fitRating ?? null, comfort: input.comfort ?? null, shoulder: input.shoulder ?? null, sleeve: input.sleeve ?? null,
    fabric: input.fabric ?? null, wouldBuyAgain: input.wouldBuyAgain ?? null };
  const existing = await db.fitFeedback.findUnique({ where: { orderItemId: itemId }, select: { id: true } });
  const row = await db.fitFeedback.upsert({ where: { orderItemId: itemId }, create: { ...data, orderItemId: itemId }, update: data });
  const memory = await remember(userId, feedbackMemoryText({ productName: item.productName, brand: item.brand, size: item.size, feedback: input, updated: !!existing }),
    `Fit feedback: ${item.productName} ${item.size}`);
  return { feedback: toDTO(row), outcome, memory };
}

export async function getFeedbackByItem(userId: string, orderId: string): Promise<Record<string, FeedbackDTO>> {
  const rows = await db.fitFeedback.findMany({ where: { userId, orderItem: { orderId } } });
  return Object.fromEntries(rows.filter((r) => r.orderItemId).map((r) => [r.orderItemId as string, toDTO(r)]));
}
