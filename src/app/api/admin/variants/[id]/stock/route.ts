import { z } from "zod";
import { changeStock } from "@/server/catalogue";
import { apiError, assertSameOrigin, jsonError } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { recordAdminAction } from "@/server/admin-audit";

const Body = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("set"), value: z.number().int().min(0).max(100000) }),
  z.object({ mode: z.literal("adjust"), value: z.number().int().min(-100000).max(100000).refine((v) => v !== 0, "Change cannot be 0") }),
]);

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    assertSameOrigin(req);
    const admin = await requireAdmin(req);
    const change = Body.parse(await req.json());
    const ok = await changeStock(params.id, change);
    if (ok) await recordAdminAction(admin.sub, `stock.${change.mode}`, "variant", params.id, change.mode === "set" ? `Stock set to ${change.value}` : `Stock changed by ${change.value > 0 ? "+" : ""}${change.value}`);
    return ok ? Response.json({ ok: true }) : jsonError(409, "Variant not found, or not enough stock for this change.");
  } catch (e) { return apiError(e); }
}
