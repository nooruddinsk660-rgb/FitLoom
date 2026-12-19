import { z } from "zod";
import { removeItem, setQuantity } from "@/server/cart";
import { requireUserId } from "@/server/auth";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

const Body = z.object({ qty: z.number().int().min(1).max(10) });

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`cart:${userId}`, 60, 60_000);
    return Response.json(await setQuantity(userId, params.id, Body.parse(await req.json()).qty));
  } catch (e) { return apiError(e); }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  try {
    assertSameOrigin(req);
    return Response.json(await removeItem(await requireUserId(req), params.id));
  } catch (e) { return apiError(e); }
}
