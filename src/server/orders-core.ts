import type { OrderStatus } from "@/domain/checkout/status";
import { evaluateCoupon, type CouponRecord } from "@/domain/coupons/model";

export interface OrderItemRecord { variantId: string; productName: string; brand: string; slug: string; size: string; colour: string; qty: number; unitPricePaise: number; taxPercent: number }
export interface OrderRecord { id: string; userId: string; status: OrderStatus; subtotalPaise: number; taxPaise: number; shippingPaise: number; totalPaise: number; discountPaise: number; couponCode: string | null; razorpayOrderId: string | null; expiresAt: Date | null; items: OrderItemRecord[] }
export interface NewOrder { userId: string; subtotalPaise: number; taxPaise: number; shippingPaise: number; totalPaise: number; discountPaise?: number; coupon?: { id: string; code: string } | null; shippingAddress: unknown; expiresAt: Date; items: OrderItemRecord[] }
export interface CouponState { coupon: CouponRecord; totalRedemptions: number; userRedemptions: number }

/** Everything the order lifecycle needs from storage. Postgres implements it; tests use an in-memory copy. */
export interface Store {
  transaction<T>(fn: (s: Store) => Promise<T>): Promise<T>;
  /** Atomic: succeeds only if enough stock exists right now. */
  decrementStock(variantId: string, qty: number): Promise<boolean>;
  incrementStock(variantId: string, qty: number): Promise<void>;
  createOrder(o: NewOrder): Promise<OrderRecord>;
  getOrder(id: string): Promise<OrderRecord | null>;
  getOrderByRazorpayId(id: string): Promise<OrderRecord | null>;
  setRazorpayOrderId(id: string, razorpayOrderId: string): Promise<void>;
  /** Atomic compare-and-set on status. Returns false if the order was not in one of `from`. */
  transition(id: string, from: OrderStatus[], to: OrderStatus, patch?: { paidAt?: Date }): Promise<boolean>;
  recordPayment(p: { orderId: string; razorpayPaymentId: string; amountPaise: number }): Promise<void>;
  clearCartLines(userId: string, variantIds: string[]): Promise<void>;
  listExpired(now: Date, limit: number): Promise<OrderRecord[]>;
  listPendingForUser(userId: string): Promise<OrderRecord[]>;
  /** Locks the coupon row until the transaction ends, so limit checks and the redemption are one atomic step. Counts ignore released redemptions. */
  lockCoupon(couponId: string, userId: string): Promise<CouponState | null>;
  recordRedemption(r: { couponId: string; orderId: string; userId: string; discountPaise: number }): Promise<void>;
  /** The order's hold was given back: the code is usable again. */
  releaseRedemption(orderId: string): Promise<void>;
  /** A late payment re-took the order: the redemption counts again. */
  reinstateRedemption(orderId: string): Promise<void>;
}

export class StockError extends Error { constructor(public itemName: string) { super(`Not enough stock: ${itemName}`); } }
class LateStockError extends Error {}
export class CouponError extends Error { constructor(public reason: string, public userMessage: string) { super(`Coupon rejected: ${reason}`); } }
// Always touch variants in the same order so concurrent checkouts cannot deadlock.
const ordered = (items: OrderItemRecord[]) => [...items].sort((a, b) => a.variantId.localeCompare(b.variantId));

/**
 * Reserve stock, check the coupon and create the order in one transaction. Any shortfall rolls everything back.
 * The coupon is re-checked here with its row locked: this, not the bag preview, is what enforces the limits.
 */
export function placeOrder(store: Store, input: NewOrder, now: Date = new Date()) {
  return store.transaction(async (tx) => {
    for (const it of ordered(input.items)) if (!(await tx.decrementStock(it.variantId, it.qty))) throw new StockError(it.productName);
    if (input.coupon) {
      const st = await tx.lockCoupon(input.coupon.id, input.userId);
      const v = evaluateCoupon(st?.coupon ?? null, { subtotalPaise: input.subtotalPaise, now, totalRedemptions: st?.totalRedemptions ?? 0, userRedemptions: st?.userRedemptions ?? 0 });
      if (!v.ok) throw new CouponError(v.reason, v.message);
      if (v.discountPaise !== (input.discountPaise ?? 0)) throw new CouponError("changed", "That offer changed while you were checking out. Review your bag and try again.");
    }
    const order = await tx.createOrder(input);
    if (input.coupon) await tx.recordRedemption({ couponId: input.coupon.id, orderId: order.id, userId: input.userId, discountPaise: input.discountPaise ?? 0 });
    return order;
  });
}

/** Give reserved stock back. The status compare-and-set makes this safe to call twice: stock is restored once. */
export function releaseOrder(store: Store, orderId: string, to: "EXPIRED" | "CANCELLED") {
  return store.transaction(async (tx) => {
    const o = await tx.getOrder(orderId);
    if (!o || !(await tx.transition(orderId, ["PENDING_PAYMENT"], to))) return false;
    for (const it of ordered(o.items)) await tx.incrementStock(it.variantId, it.qty);
    await tx.releaseRedemption(orderId);
    return true;
  });
}

export async function releaseExpired(store: Store, now: Date) {
  let released = 0;
  for (const o of await store.listExpired(now, 50)) if (await releaseOrder(store, o.id, "EXPIRED")) released++;
  return released;
}

export async function cancelPending(store: Store, userId: string, orderId: string) {
  const o = await store.getOrder(orderId);
  return !!o && o.userId === userId && releaseOrder(store, orderId, "CANCELLED");
}

export type SettleResult =
  | { result: "paid" | "paid_late" | "already_paid" | "mismatch" | "unknown_order" | "not_payable" }
  | { result: "refund_required"; orderId: string; paymentId: string };

/**
 * Turn a verified payment into a paid order. Idempotent: the browser callback and the webhook may both call it, in any order.
 * Money is never accepted for a different amount or currency than the order.
 */
export async function settlePayment(store: Store, p: { razorpayOrderId: string; paymentId: string; amountPaise: number; currency: string; now: Date }): Promise<SettleResult> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const order = await store.getOrderByRazorpayId(p.razorpayOrderId);
    if (!order) return { result: "unknown_order" };
    if (p.currency !== "INR" || p.amountPaise !== order.totalPaise) return { result: "mismatch" };
    const pay = { orderId: order.id, razorpayPaymentId: p.paymentId, amountPaise: p.amountPaise };
    const lines = order.items.map((i) => i.variantId);

    if (order.status === "PAID") { await store.recordPayment(pay); return { result: "already_paid" }; }

    if (order.status === "PENDING_PAYMENT") {
      const done = await store.transaction(async (tx) => {
        if (!(await tx.transition(order.id, ["PENDING_PAYMENT"], "PAID", { paidAt: p.now }))) return false;
        await tx.recordPayment(pay); await tx.clearCartLines(order.userId, lines);
        return true;
      });
      if (done) return { result: "paid" };
      continue; // someone else moved it; look again
    }

    if (order.status === "EXPIRED" || order.status === "CANCELLED") {
      // Customer paid after we released the stock. Try to take it back; if we cannot, refund.
      const outcome = await store.transaction(async (tx) => {
        if (!(await tx.transition(order.id, ["EXPIRED", "CANCELLED"], "PAID", { paidAt: p.now }))) return "retry" as const;
        for (const it of ordered(order.items)) if (!(await tx.decrementStock(it.variantId, it.qty))) throw new LateStockError();
        await tx.reinstateRedemption(order.id);
        await tx.recordPayment(pay); await tx.clearCartLines(order.userId, lines);
        return "paid_late" as const;
      }).catch((e) => { if (e instanceof LateStockError) return "no_stock" as const; throw e; });
      if (outcome === "paid_late") return { result: "paid_late" };
      if (outcome === "no_stock") {
        await store.transition(order.id, ["EXPIRED", "CANCELLED"], "REFUND_REQUIRED");
        await store.recordPayment(pay);
        return { result: "refund_required", orderId: order.id, paymentId: p.paymentId };
      }
      continue;
    }
    return { result: "not_payable" };
  }
  return { result: "not_payable" };
}
