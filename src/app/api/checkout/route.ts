import { z } from "zod";
import { AddressInput } from "@/domain/checkout/address";
import { requireUserId } from "@/server/auth";
import { startCheckout } from "@/server/checkout";
import { checkoutDeps, paymentError } from "@/server/checkout-deps";
import { apiError, assertSameOrigin, rateLimit } from "@/server/http";
import { getSession } from "@/server/session";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const userId = await requireUserId(req);
    rateLimit(`checkout:${userId}`, 10, 60_000);
    const body = await req.json().catch(() => ({}));
    const address = AddressInput.parse(body);
    const expectedTotalPaise = z.number().int().min(0).optional().parse(body?.expectedTotalPaise);
    const s = await getSession();
    return Response.json(await startCheckout(await checkoutDeps(), { id: userId, name: s?.name, email: s?.email ?? "" }, address, expectedTotalPaise), { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (e) { return paymentError(e) ?? apiError(e); }
}
