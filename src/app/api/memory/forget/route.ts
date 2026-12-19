import { ConfirmInput } from "@/domain/memory-controls/model";
import { requireUserId } from "@/server/auth";
import { assertSameOrigin, rateLimit } from "@/server/http";
import { forgetAllMemory } from "@/server/memory-controls";
import { memoryDeps, memoryRouteError } from "@/server/memory-deps";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`memforget:${userId}`, 5, 60_000);
    const { confirm } = ConfirmInput.parse(await req.json().catch(() => ({})));
    await forgetAllMemory(memoryDeps(), userId, confirm);
    return Response.json({ ok: true });
  } catch (e) { return memoryRouteError(e); }
}
