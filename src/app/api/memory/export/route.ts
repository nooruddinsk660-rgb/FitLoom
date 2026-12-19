import { requireUserId } from "@/server/auth";
import { rateLimit } from "@/server/http";
import { exportData } from "@/server/memory-controls";
import { memoryDeps, memoryRouteError } from "@/server/memory-deps";

export async function GET(req: Request) {
  try {
    const userId = await requireUserId(req);
    rateLimit(`memexp:${userId}`, 5, 60_000);
    const { filename, body } = await exportData(memoryDeps(), userId);
    return new Response(JSON.stringify(body, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store" } });
  } catch (e) { return memoryRouteError(e); }
}
