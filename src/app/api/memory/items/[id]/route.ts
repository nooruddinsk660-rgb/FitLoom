import { parseMemoryId } from "@/domain/memory-controls/model";
import { requireUserId } from "@/server/auth";
import { assertSameOrigin, jsonError, rateLimit } from "@/server/http";
import { correctMemory, forgetMemory, getMemoryDetail } from "@/server/memory-controls";
import { memoryDeps, memoryRouteError } from "@/server/memory-deps";

type Ctx = { params: { id: string } };
const idOf = (c: Ctx) => { const id = parseMemoryId(c.params.id); if (id === null) throw jsonError(400, "Invalid memory id."); return id; };

/** Where a memory came from: the sentence it was learned from and its earlier values. */
export async function GET(req: Request, c: Ctx) {
  try { return Response.json(await getMemoryDetail(memoryDeps(), await requireUserId(req), idOf(c)), { headers: { "Cache-Control": "private, no-store" } }); }
  catch (e) { return memoryRouteError(e); }
}
export async function PATCH(req: Request, c: Ctx) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`memw:${userId}`, 30, 60_000);
    await correctMemory(memoryDeps(), userId, idOf(c), await req.json().catch(() => ({})));
    return Response.json({ ok: true });
  } catch (e) { return memoryRouteError(e); }
}
export async function DELETE(req: Request, c: Ctx) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`memw:${userId}`, 30, 60_000);
    await forgetMemory(memoryDeps(), userId, idOf(c));
    return Response.json({ ok: true });
  } catch (e) { return memoryRouteError(e); }
}
