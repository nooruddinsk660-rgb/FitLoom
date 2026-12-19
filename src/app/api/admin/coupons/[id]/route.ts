import { requireAdmin } from "@/server/auth";
import { recordAdminAction } from "@/server/admin-audit";
import { deleteCoupon, updateCoupon } from "@/server/admin-coupons";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  try {
    assertSameOrigin(req);
    const admin = await requireAdmin(req);
    rateLimit(`admin:${admin.sub}`, 60, 60_000);
    const d = await updateCoupon(params.id, await req.json().catch(() => ({})));
    await recordAdminAction(admin.sub, "coupon.update", "coupon", params.id, `Coupon ${d.code} updated${d.active ? "" : " (paused)"}`);
    return Response.json({ ok: true });
  } catch (e) { return apiError(e); }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  try {
    assertSameOrigin(req);
    const admin = await requireAdmin(req);
    rateLimit(`admin:${admin.sub}`, 60, 60_000);
    const code = await deleteCoupon(params.id);
    await recordAdminAction(admin.sub, "coupon.delete", "coupon", params.id, `Coupon ${code} deleted`);
    return Response.json({ ok: true });
  } catch (e) { return apiError(e); }
}
