import { z } from "zod";
import { requireUserId } from "@/server/auth";
import { confirmPayment } from "@/server/checkout";
import { checkoutDeps, paymentError } from "@/server/checkout-deps";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

const Body = z.object({ razorpay_order_id: z.string().min(1).max(60), razorpay_payment_id: z.string().min(1).max(60), razorpay_signature: z.string().min(1).max(200) });

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`verify:${userId}`, 20, 60_000);
    return Response.json(await confirmPayment(await checkoutDeps(), userId, Body.parse(await req.json())));
  } catch (e) { return paymentError(e) ?? apiError(e); }
}
