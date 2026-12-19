import { requireUserId } from "@/server/auth";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";
import { reportReview } from "@/server/reviews-core";
import { reviewDeps } from "@/server/reviews-deps";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`report:${userId}`, 10, 60_000);
    return Response.json(await reportReview(await reviewDeps(), userId, params.id, await req.json().catch(() => ({}))));
  } catch (e) { return apiError(e); }
}
