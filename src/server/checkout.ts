import type { CartView } from "@/domain/cart/pricing";
import type { AddressInput } from "@/domain/checkout/address";
import { verifyPaymentSignature, verifyWebhookSignature } from "@/domain/checkout/signatures";
import { computeTotals, type ShippingConfig } from "@/domain/checkout/totals";
import { inr } from "@/lib/cn";
import { jsonError } from "./http";
import { cancelPending, CouponError, placeOrder, releaseExpired, releaseOrder, settlePayment, StockError, type SettleResult, type Store } from "./orders-core";

export interface CheckoutDeps {
  store: Store;
  getCart(userId: string): Promise<CartView>;
  payments: { keyId: string; keySecret: string; webhookSecret?: string; createOrder(a: { amountPaise: number; receipt: string }): Promise<string>; refund(paymentId: string): Promise<void> };
  shipping: ShippingConfig;
  now(): Date;
  ttlMs: number;
}
export const MIN_ORDER_PAISE = 100; // Razorpay minimum is one rupee

/**
 * `expectedTotalPaise` is the total the shopper was shown. If prices, a coupon, stock rules or shipping changed since,
 * we stop and say so instead of charging a different amount from the one on screen.
 */
export async function startCheckout(d: CheckoutDeps, user: { id: string; name?: string; email: string }, address: AddressInput, expectedTotalPaise?: number) {
  await releaseExpired(d.store, d.now()); // lazy cleanup: abandoned reservations never block stock for long
  // One live checkout per shopper: a new attempt replaces the previous one and frees its stock.
  for (const o of await d.store.listPendingForUser(user.id)) await releaseOrder(d.store, o.id, "CANCELLED");

  const cart = await d.getCart(user.id);
  if (cart.lines.length === 0) throw jsonError(409, "Your bag is empty.");
  if (!cart.canCheckout) throw jsonError(409, "Some items in your bag need attention. Review your bag and try again.");
  const totals = computeTotals(cart, d.shipping);
  if (totals.totalPaise < MIN_ORDER_PAISE)
    throw jsonError(400, totals.discountPaise > 0 ? "After your code the total is below the ₹1 minimum we can charge. Remove the code or add an item." : "The order total is too low to process.");
  if (expectedTotalPaise != null && expectedTotalPaise !== totals.totalPaise)
    throw jsonError(409, `The total changed from ${inr(expectedTotalPaise)} to ${inr(totals.totalPaise)}${cart.couponNote ? `. ${cart.couponNote}` : ""}. Please review it and try again.`);
  const coupon = cart.coupon && totals.discountPaise > 0 ? { id: cart.coupon.id, code: cart.coupon.code } : null;

  let order;
  try {
    order = await placeOrder(d.store, { userId: user.id, subtotalPaise: totals.subtotalPaise, taxPaise: totals.taxPaise, shippingPaise: totals.shippingPaise, totalPaise: totals.totalPaise,
      discountPaise: totals.discountPaise, coupon, shippingAddress: address, expiresAt: new Date(d.now().getTime() + d.ttlMs),
      items: cart.lines.map((l) => ({ variantId: l.variantId, productName: l.name, brand: l.brand, slug: l.slug, size: l.size, colour: l.colour, qty: l.qty, unitPricePaise: l.unitPricePaise, taxPercent: l.taxPercent })) }, d.now());
  } catch (e) {
    if (e instanceof CouponError) throw jsonError(409, e.userMessage);
    if (e instanceof StockError) throw jsonError(409, `${e.itemName} just sold out or has less stock than your bag needs. Review your bag.`);
    throw e;
  }
  try {
    const razorpayOrderId = await d.payments.createOrder({ amountPaise: order.totalPaise, receipt: order.id });
    await d.store.setRazorpayOrderId(order.id, razorpayOrderId);
    return { orderId: order.id, razorpayOrderId, amountPaise: order.totalPaise, currency: "INR" as const, keyId: d.payments.keyId,
      prefill: { name: address.fullName, email: user.email, contact: address.phone }, expiresAt: order.expiresAt?.toISOString() ?? null };
  } catch (e) {
    await releaseOrder(d.store, order.id, "CANCELLED"); // never hold stock for a payment that could not start
    throw e;
  }
}

async function refundIfNeeded(d: CheckoutDeps, r: SettleResult) {
  if (r.result !== "refund_required") return;
  try { await d.payments.refund(r.paymentId); await d.store.transition(r.orderId, ["REFUND_REQUIRED"], "REFUNDED"); }
  catch (e) { console.error("auto refund failed; order stays REFUND_REQUIRED for manual action", r.orderId, e); }
}

export interface PaymentCallback { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }

/** Browser callback after the Razorpay modal. The signature proves this payment belongs to this order. */
export async function confirmPayment(d: CheckoutDeps, userId: string, cb: PaymentCallback) {
  if (!verifyPaymentSignature(cb.razorpay_order_id, cb.razorpay_payment_id, cb.razorpay_signature, d.payments.keySecret)) throw jsonError(400, "Payment could not be verified.");
  const order = await d.store.getOrderByRazorpayId(cb.razorpay_order_id);
  if (!order || order.userId !== userId) throw jsonError(404, "Order not found.");
  const r = await settlePayment(d.store, { razorpayOrderId: cb.razorpay_order_id, paymentId: cb.razorpay_payment_id, amountPaise: order.totalPaise, currency: "INR", now: d.now() });
  await refundIfNeeded(d, r);
  return { orderId: order.id, outcome: r.result };
}

export async function handleWebhook(d: CheckoutDeps, rawBody: string, signature: string | null) {
  if (!d.payments.webhookSecret) return { status: 503, body: { error: "Webhook secret not configured" } };
  if (!verifyWebhookSignature(rawBody, signature, d.payments.webhookSecret)) return { status: 401, body: { error: "Invalid signature" } };
  let evt: any;
  try { evt = JSON.parse(rawBody); } catch { return { status: 400, body: { error: "Invalid JSON" } }; }
  const p = evt?.payload?.payment?.entity;
  if (!["payment.captured", "order.paid"].includes(evt?.event) || !p?.id || !p?.order_id) return { status: 200, body: { ignored: true } };
  const r = await settlePayment(d.store, { razorpayOrderId: p.order_id, paymentId: p.id, amountPaise: Number(p.amount), currency: String(p.currency), now: d.now() });
  await refundIfNeeded(d, r);
  if (r.result === "mismatch") console.error("webhook amount/currency mismatch", p.order_id, p.id);
  return { status: 200, body: { result: r.result } };
}

export const cancelCheckout = (d: CheckoutDeps, userId: string, orderId: string) => cancelPending(d.store, userId, orderId);
export const releaseAllExpired = (d: CheckoutDeps) => releaseExpired(d.store, d.now());
