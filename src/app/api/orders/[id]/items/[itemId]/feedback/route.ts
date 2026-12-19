import { FeedbackInput } from "@/domain/orders/feedback";
import { requireUserId } from "@/server/auth";
import { saveItemFeedback } from "@/server/feedback";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

export async function PUT(req: Request, { params }: { params: { id: string; itemId: string } }) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`feedback:${userId}`, 30, 60_000);
    return Response.json(await saveItemFeedback(userId, params.id, params.itemId, FeedbackInput.parse(await req.json())));
  } catch (e) { return apiError(e); }
}
