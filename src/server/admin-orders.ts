import { AdminOrderAction, allowedActions, type Fulfilment } from "@/domain/admin/orders";
import { jsonError } from "./http";

export interface OrderForAdmin { id: string; userId: string; status: string; fulfilment: Fulfilment | string; items: { variantId: string; qty: number; productName: string }[]; paymentIds: string[] }
export interface OrderEventInput { type: string; note: string; visible: boolean; actorId: string }
export interface FulfilmentStore {
  getOrder(id: string): Promise<OrderForAdmin | null>;
  /** Each of these is an atomic compare-and-set on the current state and returns false if the order was not in the expected one. */
  ship(id: string, d: { carrier: string; trackingNumber: string; trackingUrl: string | null; at: Date }): Promise<boolean>;
  deliver(id: string, at: Date): Promise<boolean>;
  /** PAID and not yet shipped becomes REFUND_REQUIRED and CANCELLED, and the stock goes back, in one transaction. */
  cancelAndRestock(id: string): Promise<boolean>;
  markRefunded(id: string): Promise<boolean>;
  addEvent(orderId: string, e: OrderEventInput): Promise<void>;
}
export interface FulfilmentDeps { store: FulfilmentStore; refund(paymentId: string): Promise<void>; now(): Date }

const stale = () => jsonError(409, "This order was changed by someone else. Reload and try again.");

async function refundAndClose(d: FulfilmentDeps, o: OrderForAdmin, actorId: string): Promise<"done" | "failed" | "no_payment"> {
  const paymentId = o.paymentIds[0];
  if (!paymentId) { await d.store.addEvent(o.id, { type: "REFUND_FAILED", note: "No payment is recorded for this order, so there is nothing to refund automatically.", visible: false, actorId }); return "no_payment"; }
  try {
    await d.refund(paymentId);
    await d.store.markRefunded(o.id);
    await d.store.addEvent(o.id, { type: "REFUNDED", note: "Refund sent to your original payment method.", visible: true, actorId });
    return "done";
  } catch (e) {
    console.error("refund failed", o.id, e);
    await d.store.addEvent(o.id, { type: "REFUND_FAILED", note: "The refund request failed. Retry it from the order page.", visible: false, actorId });
    return "failed";
  }
}

/** One entry point for every admin change to an order. Every transition is checked against the order's real state. */
export async function handleOrderAction(d: FulfilmentDeps, actorId: string, orderId: string, raw: unknown) {
  const input = AdminOrderAction.parse(raw);
  const o = await d.store.getOrder(orderId);
  if (!o) throw jsonError(404, "Order not found.");
  const can = allowedActions({ status: o.status, fulfilment: o.fulfilment, hasPayment: o.paymentIds.length > 0 });

  switch (input.action) {
    case "ship":
      if (!can.ship) throw jsonError(409, "Only a paid order that is still being prepared can be shipped.");
      if (!(await d.store.ship(orderId, { carrier: input.carrier, trackingNumber: input.trackingNumber, trackingUrl: input.trackingUrl, at: d.now() }))) throw stale();
      await d.store.addEvent(orderId, { type: "SHIPPED", note: `Shipped with ${input.carrier}, tracking ${input.trackingNumber}.`, visible: true, actorId });
      return { message: "Marked as shipped." };
    case "deliver":
      if (!can.deliver) throw jsonError(409, "Only a shipped order can be marked delivered.");
      if (!(await d.store.deliver(orderId, d.now()))) throw stale();
      await d.store.addEvent(orderId, { type: "DELIVERED", note: "Marked as delivered.", visible: true, actorId });
      return { message: "Marked as delivered." };
    case "cancel": {
      if (!can.cancel) throw jsonError(409, "Only a paid order that has not shipped can be cancelled. For a shipped order, arrange a return.");
      if (!(await d.store.cancelAndRestock(orderId))) throw stale();
      await d.store.addEvent(orderId, { type: "CANCELLED", note: "This order was cancelled by FitLoom.", visible: true, actorId });
      await d.store.addEvent(orderId, { type: "NOTE", note: `Cancel reason: ${input.reason}`, visible: false, actorId });
      const refund = await refundAndClose(d, o, actorId);
      return { message: refund === "done" ? "Cancelled, restocked and refunded." : "Cancelled and restocked. The refund needs attention.", refund };
    }
    case "retry_refund": {
      if (!can.retryRefund) throw jsonError(409, "Only an order marked as needing a refund, with a recorded payment, can be retried.");
      const refund = await refundAndClose(d, o, actorId);
      return { message: refund === "done" ? "Refund sent." : "The refund failed again. Check the payment in Razorpay.", refund };
    }
    case "mark_refunded":
      if (!can.markRefunded) throw jsonError(409, "Only an order marked as needing a refund can be marked refunded.");
      if (!(await d.store.markRefunded(orderId))) throw stale();
      await d.store.addEvent(orderId, { type: "REFUNDED", note: "Refund sent to your original payment method.", visible: true, actorId });
      await d.store.addEvent(orderId, { type: "NOTE", note: "Marked refunded manually by an admin.", visible: false, actorId });
      return { message: "Marked as refunded." };
  }
}
