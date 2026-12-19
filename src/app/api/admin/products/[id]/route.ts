import { requireAdmin } from "@/server/auth";
import { recordAdminAction } from "@/server/admin-audit";
import { saveProduct } from "@/server/admin-catalog";
import { PrismaCatalogStore } from "@/server/admin-catalog-store";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  try {
    assertSameOrigin(req);
    const admin = await requireAdmin(req);
    rateLimit(`admin:${admin.sub}`, 60, 60_000);
    const r = await saveProduct(new PrismaCatalogStore(), params.id, await req.json().catch(() => ({})));
    await recordAdminAction(admin.sub, "product.update", "product", params.id, r.archived ? `Product updated, ${r.archived} variant(s) archived` : "Product updated");
    return Response.json({ id: r.id, archived: r.archived });
  } catch (e) { return apiError(e); }
}
