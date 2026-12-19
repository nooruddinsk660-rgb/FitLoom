import { z } from "zod";
import { addToCart } from "@/server/cart";
import { requireUserId } from "@/server/auth";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

const Body = z.object({ variantId: z.string().min(1).max(40), qty: z.number().int().min(1).max(10).default(1) });

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`cart:${userId}`, 60, 60_000);
    const { variantId, qty } = Body.parse(await req.json());
    return Response.json(await addToCart(userId, variantId, qty), { status: 201 });
  } catch (e) { return apiError(e); }
}
