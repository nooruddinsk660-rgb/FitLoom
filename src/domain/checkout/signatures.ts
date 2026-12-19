import { createHmac, timingSafeEqual } from "node:crypto";

export const hmacHex = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("hex");
export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
/** Razorpay Checkout callback: HMAC-SHA256 of "order_id|payment_id" with the key secret. */
export const verifyPaymentSignature = (orderId: string, paymentId: string, signature: string | null | undefined, secret: string) =>
  !!signature && safeEqual(hmacHex(secret, `${orderId}|${paymentId}`), signature);
/** Webhook: HMAC-SHA256 of the exact raw request body with the webhook secret. */
export const verifyWebhookSignature = (rawBody: string, signature: string | null | undefined, secret: string) =>
  !!signature && safeEqual(hmacHex(secret, rawBody), signature);
