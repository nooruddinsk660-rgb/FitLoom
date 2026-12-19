import { requireAdmin } from "@/server/auth";
import { recordAdminAction } from "@/server/admin-audit";
import { saveProduct } from "@/server/admin-catalog";
import { PrismaCatalogStore } from "@/server/admin-catalog-store";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const admin = await requireAdmin(req);
    rateLimit(`admin:${admin.sub}`, 60, 60_000);
    const r = await saveProduct(new PrismaCatalogStore(), null, await req.json().catch(() => ({})));
    await recordAdminAction(admin.sub, "product.create", "product", r.id, "Product created");
    return Response.json({ id: r.id }, { status: 201 });
  } catch (e) { return apiError(e); }
}
