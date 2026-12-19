import { apiError, assertSameOrigin } from "@/server/http";
import { endSession } from "@/server/session";
export async function POST(req: Request) {
  try { assertSameOrigin(req); endSession(); return Response.json({ ok: true }); } catch (e) { return apiError(e); }
}
