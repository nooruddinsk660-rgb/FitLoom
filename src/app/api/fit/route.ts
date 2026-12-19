import { z } from "zod";
import { getProductRow } from "@/server/catalogue";
import { getFitReport } from "@/server/fit-passport";
import { requireUserId } from "@/server/auth";
import { apiError, jsonError, rateLimit } from "@/server/http";

const Q = z.object({ slug: z.string().regex(/^[a-z0-9-]+$/), colour: z.string().max(30).optional() });

/** Size suggestion for the signed-in shopper, computed by the deterministic engine. */
export async function GET(req: Request) {
  try {
    const userId = await requireUserId(req);
    rateLimit(`fit:${userId}`, 120, 60_000);
    const q = Q.parse(Object.fromEntries(new URL(req.url).searchParams));
    const product = await getProductRow(q.slug);
    if (!product) return jsonError(404, "Product not found");
    return Response.json(await getFitReport(userId, product, q.colour), { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) { return apiError(e); }
}
