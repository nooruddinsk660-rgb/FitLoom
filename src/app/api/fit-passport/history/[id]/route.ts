import { deleteHistory } from "@/server/fit-passport";
import { requireUserId } from "@/server/auth";
import { apiError, assertSameOrigin, jsonError } from "@/server/http";

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    return (await deleteHistory(userId, params.id)) ? Response.json({ ok: true }) : jsonError(404, "Entry not found.");
  } catch (e) { return apiError(e); }
}
