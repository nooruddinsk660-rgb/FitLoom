import { requireAdmin } from "@/server/auth";
import { recordAdminAction } from "@/server/admin-audit";
import { createCoupon } from "@/server/admin-coupons";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const admin = await requireAdmin(req);
    rateLimit(`admin:${admin.sub}`, 60, 60_000);
    const c = await createCoupon(await req.json().catch(() => ({})));
    await recordAdminAction(admin.sub, "coupon.create", "coupon", c.id, `Coupon ${c.code} created`);
    return Response.json({ id: c.id }, { status: 201 });
  } catch (e) { return apiError(e); }
}
