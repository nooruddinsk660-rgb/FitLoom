import { safeEqual } from "@/domain/checkout/signatures";
import { releaseAllExpired } from "@/server/checkout";
import { checkoutDeps, paymentError } from "@/server/checkout-deps";
import { apiError, jsonError } from "@/server/http";

/** For a scheduler (cron). Send `Authorization: Bearer $CRON_SECRET`. Checkout also releases expired holds lazily. */
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    const given = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
    if (!secret || !safeEqual(given, secret)) return jsonError(401, "Unauthorized");
    return Response.json({ released: await releaseAllExpired(await checkoutDeps()) });
  } catch (e) { return paymentError(e) ?? apiError(e); }
}
