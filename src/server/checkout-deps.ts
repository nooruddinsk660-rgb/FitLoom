import { getCart } from "./cart";
import type { CheckoutDeps } from "./checkout";
import { jsonError } from "./http";
import { PrismaStore } from "./orders-store";
import { PaymentsNotConfigured, PaymentsUpstreamError, createRazorpayOrder, razorpayConfig, refundRazorpayPayment } from "./razorpay";
import { getShippingConfig } from "./settings";

/** Real wiring (Postgres, Razorpay). Throws PaymentsNotConfigured when keys are missing: no pretend payments. */
export async function checkoutDeps(): Promise<CheckoutDeps> {
  const cfg = razorpayConfig();
  return { store: new PrismaStore(), getCart, shipping: await getShippingConfig(), now: () => new Date(), ttlMs: 15 * 60_000,
    payments: { ...cfg, createOrder: createRazorpayOrder, refund: refundRazorpayPayment } };
}
export function paymentError(e: unknown): Response | null {
  if (e instanceof PaymentsNotConfigured) return jsonError(503, "Payments are not set up on this server yet. Your bag is unchanged.");
  if (e instanceof PaymentsUpstreamError) return jsonError(502, "The payment service is unavailable. Please try again in a moment.");
  return null;
}
