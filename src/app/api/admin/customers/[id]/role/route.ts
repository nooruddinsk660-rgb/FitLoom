import { RoleInput } from "@/domain/admin/orders";
import { requireAdmin } from "@/server/auth";
import { recordAdminAction } from "@/server/admin-audit";
import { changeRole } from "@/server/admin-customers";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    assertSameOrigin(req);
    const admin = await requireAdmin(req);
    rateLimit(`admin-role:${admin.sub}`, 10, 60_000);
    const { role } = RoleInput.parse(await req.json().catch(() => ({})));
    await changeRole(admin.sub, params.id, role);
    await recordAdminAction(admin.sub, "customer.role", "user", params.id, `Role changed to ${role}`);
    return Response.json({ role });
  } catch (e) { return apiError(e); }
}
