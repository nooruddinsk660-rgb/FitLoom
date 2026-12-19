import { requireAdmin } from "@/server/auth";
import { recordAdminAction } from "@/server/admin-audit";
import { handleOrderAction } from "@/server/admin-orders";
import { PrismaFulfilmentStore } from "@/server/admin-orders-store";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";
import { PaymentsNotConfigured, refundRazorpayPayment } from "@/server/razorpay";
import { jsonError } from "@/server/http";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    assertSameOrigin(req);
    const admin = await requireAdmin(req);
    rateLimit(`admin:${admin.sub}`, 60, 60_000);
    const body = await req.json().catch(() => ({}));
    const r = await handleOrderAction({ store: new PrismaFulfilmentStore(), refund: refundRazorpayPayment, now: () => new Date() }, admin.sub, params.id, body);
    await recordAdminAction(admin.sub, `order.${String((body as { action?: string }).action)}`, "order", params.id, r.message);
    return Response.json(r);
  } catch (e) { return e instanceof PaymentsNotConfigured ? jsonError(503, "Payments are not set up on this server.") : apiError(e); }
}
