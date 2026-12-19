import { getWishlist } from "@/server/cart";
import { requireUserId } from "@/server/auth";
import { apiError } from "@/server/http";

export async function GET(req: Request) {
  try { return Response.json(await getWishlist(await requireUserId(req)), { headers: { "Cache-Control": "private, no-store" } }); }
  catch (e) { return apiError(e); }
}
