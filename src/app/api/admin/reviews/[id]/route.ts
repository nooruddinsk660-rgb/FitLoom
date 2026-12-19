import { requireAdmin } from "@/server/auth";
import { recordAdminAction } from "@/server/admin-audit";
import { apiError, assertSameOrigin } from "@/server/http";
import { moderateReview } from "@/server/reviews-core";
import { reviewDeps } from "@/server/reviews-deps";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    assertSameOrigin(req);
    const admin = await requireAdmin(req);
    const r = await moderateReview(await reviewDeps(), params.id, await req.json().catch(() => ({})));
    await recordAdminAction(admin.sub, `review.${r.status.toLowerCase()}`, "review", params.id, `Review ${r.status.toLowerCase()}`);
    return Response.json(r);
  } catch (e) { return apiError(e); }
}
