import { requireUserId } from "@/server/auth";
import { rateLimit } from "@/server/http";
import { summarise } from "@/server/memory-controls";
import { memoryDeps, memoryRouteError } from "@/server/memory-deps";

/** "What do you remember about me?" A model call, so it is rate limited harder. */
export async function GET(req: Request) {
  try {
    const userId = await requireUserId(req);
    rateLimit(`memsum:${userId}`, 10, 60_000);
    return Response.json({ summary: await summarise(memoryDeps(), userId) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) { return memoryRouteError(e); }
}
