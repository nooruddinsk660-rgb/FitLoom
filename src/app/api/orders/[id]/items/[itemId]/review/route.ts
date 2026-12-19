import { requireUserId } from "@/server/auth";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";
import { submitReview, withdrawReview } from "@/server/reviews-core";
import { reviewDeps } from "@/server/reviews-deps";

type Ctx = { params: { id: string; itemId: string } };

export async function PUT(req: Request, { params }: Ctx) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`review:${userId}`, 20, 60_000);
    return Response.json(await submitReview(await reviewDeps(), userId, params.id, params.itemId, await req.json().catch(() => ({}))));
  } catch (e) { return apiError(e); }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    assertSameOrigin(req);
    await withdrawReview(await reviewDeps(), await requireUserId(req), params.itemId);
    return Response.json({ ok: true });
  } catch (e) { return apiError(e); }
}
