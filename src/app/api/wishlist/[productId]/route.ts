import { addWishlist, removeWishlist } from "@/server/cart";
import { requireUserId } from "@/server/auth";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

export async function PUT(req: Request, { params }: { params: { productId: string } }) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`wish:${userId}`, 60, 60_000);
    await addWishlist(userId, params.productId);
    return Response.json({ ok: true });
  } catch (e) { return apiError(e); }
}

export async function DELETE(req: Request, { params }: { params: { productId: string } }) {
  try {
    assertSameOrigin(req);
    await removeWishlist(await requireUserId(req), params.productId);
    return Response.json({ ok: true });
  } catch (e) { return apiError(e); }
}
