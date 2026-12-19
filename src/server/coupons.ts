import { db } from "@/lib/db";
import type { CartView } from "@/domain/cart/pricing";
import { evaluateCoupon, normaliseCode, type CouponRecord } from "@/domain/coupons/model";
import { jsonError } from "./http";

export const toCouponRecord = (r: any): CouponRecord => ({ id: r.id, code: r.code, kind: r.kind, value: r.value, maxDiscountPaise: r.maxDiscountPaise,
  minSubtotalPaise: r.minSubtotalPaise, startsAt: r.startsAt, endsAt: r.endsAt, usageLimit: r.usageLimit, perUserLimit: r.perUserLimit, active: r.active });

/**
 * Preview counts. The shopper's own unpaid checkout is left out: it is replaced the next time they start checkout,
 * so it must not make their own code look used up. The order transaction does the authoritative, locked check.
 */
async function check(userId: string, rawCode: string, subtotalPaise: number, now: Date) {
  const row = await db.coupon.findUnique({ where: { code: normaliseCode(rawCode) } });
  if (!row) return { row: null, verdict: evaluateCoupon(null, { subtotalPaise, now, totalRedemptions: 0, userRedemptions: 0 }) };
  const ownUnpaid = { userId, order: { status: "PENDING_PAYMENT" } };
  const totalRedemptions = await db.couponRedemption.count({ where: { couponId: row.id, releasedAt: null, NOT: ownUnpaid } });
  const userRedemptions = await db.couponRedemption.count({ where: { couponId: row.id, userId, releasedAt: null, NOT: ownUnpaid } });
  return { row, verdict: evaluateCoupon(toCouponRecord(row), { subtotalPaise, now, totalRedemptions, userRedemptions }) };
}

/** Adds the discount to a priced bag, or explains why the saved code no longer applies. */
export async function withCoupon(userId: string, code: string, view: CartView, now = new Date()): Promise<CartView> {
  const { row, verdict } = await check(userId, code, view.subtotalPaise, now);
  if (verdict.ok && row) return { ...view, coupon: { id: row.id, code: row.code, discountPaise: verdict.discountPaise } };
  return { ...view, couponNote: view.subtotalPaise > 0 && !verdict.ok ? `${normaliseCode(code)} isn't applied. ${verdict.message}` : null };
}

export async function applyCouponCode(userId: string, rawCode: string, subtotalPaise: number, now = new Date()) {
  const code = normaliseCode(rawCode);
  if (!code) throw jsonError(400, "Enter a code.");
  const { row, verdict } = await check(userId, code, subtotalPaise, now);
  if (!verdict.ok || !row) throw jsonError(400, verdict.ok ? "That code isn't valid." : verdict.message);
  await db.cart.upsert({ where: { userId }, create: { userId, couponCode: row.code }, update: { couponCode: row.code } });
}
export const removeCouponCode = (userId: string) => db.cart.updateMany({ where: { userId }, data: { couponCode: null } });
