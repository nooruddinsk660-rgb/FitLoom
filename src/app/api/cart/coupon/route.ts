import { z } from "zod";
import { getCart } from "@/server/cart";
import { applyCouponCode, removeCouponCode } from "@/server/coupons";
import { requireUserId } from "@/server/auth";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

const Body = z.object({ code: z.string().max(40) });

/** Apply a code to the bag. Rate limited so codes cannot be guessed. The discount itself is always recomputed on the server. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`coupon:${userId}`, 12, 60_000);
    const { code } = Body.parse(await req.json().catch(() => ({})));
    const cart = await getCart(userId);
    await applyCouponCode(userId, code, cart.subtotalPaise);
    return Response.json(await getCart(userId));
  } catch (e) { return apiError(e); }
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`coupon:${userId}`, 12, 60_000);
    await removeCouponCode(userId);
    return Response.json(await getCart(userId));
  } catch (e) { return apiError(e); }
}
