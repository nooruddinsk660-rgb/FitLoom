import { handleWebhook } from "@/server/checkout";
import { checkoutDeps, paymentError } from "@/server/checkout-deps";
import { jsonError } from "@/server/http";

// No session or origin check: authenticity comes from the HMAC signature over the raw body.
export async function POST(req: Request) {
  try {
    const raw = await req.text();
    const r = await handleWebhook(await checkoutDeps(), raw, req.headers.get("x-razorpay-signature"));
    return Response.json(r.body, { status: r.status });
  } catch (e) {
    console.error("webhook failed", e);
    return paymentError(e) ?? jsonError(500, "Webhook processing failed"); // non-2xx makes Razorpay retry
  }
}
