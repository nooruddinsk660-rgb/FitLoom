import { ListQuery } from "@/domain/memory-controls/model";
import { requireUserId } from "@/server/auth";
import { rateLimit } from "@/server/http";
import { listMemories } from "@/server/memory-controls";
import { memoryDeps, memoryRouteError } from "@/server/memory-deps";

export async function GET(req: Request) {
  try {
    const userId = await requireUserId(req);
    rateLimit(`mem:${userId}`, 120, 60_000);
    const q = ListQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
    return Response.json(await listMemories(memoryDeps(), userId, q.kind, q.cursor), { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) { return memoryRouteError(e); }
}
