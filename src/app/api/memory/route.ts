import { getOverview } from "@/server/memory-controls";
import { memoryDeps, memoryRouteError } from "@/server/memory-deps";
import { requireUserId } from "@/server/auth";

/** Overview: consent, the first page of memories and the activity log. */
export async function GET(req: Request) {
  try { return Response.json(await getOverview(memoryDeps(), await requireUserId(req)), { headers: { "Cache-Control": "private, no-store" } }); }
  catch (e) { return memoryRouteError(e); }
}
