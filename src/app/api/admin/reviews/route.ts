import { z } from "zod";
import { STATUSES } from "@/domain/reviews/model";
import { requireAdmin } from "@/server/auth";
import { apiError } from "@/server/http";
import { listForModeration } from "@/server/reviews-read";

const Q = z.object({ status: z.enum(STATUSES).default("PENDING"), page: z.coerce.number().int().min(1).default(1) });

/** The moderation queue. The admin screen for it arrives with the admin workspace. */
export async function GET(req: Request) {
  try {
    await requireAdmin(req);
    const q = Q.parse(Object.fromEntries(new URL(req.url).searchParams));
    return Response.json(await listForModeration(q.status, q.page), { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) { return apiError(e); }
}
