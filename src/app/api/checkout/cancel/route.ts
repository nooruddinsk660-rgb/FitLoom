import { z } from "zod";
import { requireUserId } from "@/server/auth";
import { cancelCheckout } from "@/server/checkout";
import { checkoutDeps, paymentError } from "@/server/checkout-deps";
import { apiError, assertSameOrigin } from "@/server/http";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    const { orderId } = z.object({ orderId: z.string().min(1).max(40) }).parse(await req.json());
    return Response.json({ cancelled: await cancelCheckout(await checkoutDeps(), userId, orderId) });
  } catch (e) { return paymentError(e) ?? apiError(e); }
}
