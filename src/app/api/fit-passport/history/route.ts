import { HistoryInput } from "@/domain/fit-passport/model";
import { addHistory } from "@/server/fit-passport";
import { requireUserId } from "@/server/auth";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`fph:${userId}`, 30, 60_000);
    return Response.json(await addHistory(userId, HistoryInput.parse(await req.json())), { status: 201 });
  } catch (e) { return apiError(e); }
}
