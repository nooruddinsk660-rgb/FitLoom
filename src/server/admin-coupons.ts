import { db } from "@/lib/db";
import { CouponInput, couponStatus, describeCoupon } from "@/domain/coupons/model";
import { toCouponRecord } from "./coupons";
import { jsonError } from "./http";

const isDuplicate = (e: unknown) => (e as { code?: string } | null)?.code === "P2002";

export async function listAdminCoupons(now = new Date()) {
  const rows = await db.coupon.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  const live = await db.couponRedemption.groupBy({ by: ["couponId"], where: { releasedAt: null }, _count: { _all: true } });
  const ever = await db.couponRedemption.groupBy({ by: ["couponId"], _count: { _all: true } });
  const used = new Map(live.map((g) => [g.couponId, g._count._all]));
  const touched = new Set(ever.map((g) => g.couponId));
  return rows.map((r) => {
    const rec = toCouponRecord(r), n = used.get(r.id) ?? 0;
    return { id: r.id, code: r.code, kind: r.kind as "PERCENT" | "FLAT", value: r.value, maxDiscountPaise: r.maxDiscountPaise, minSubtotalPaise: r.minSubtotalPaise,
      startsAt: r.startsAt?.toISOString() ?? null, endsAt: r.endsAt?.toISOString() ?? null, usageLimit: r.usageLimit, perUserLimit: r.perUserLimit, active: r.active,
      status: couponStatus(rec, now, n), summary: describeCoupon(rec), used: n, locked: touched.has(r.id) };
  });
}
export type AdminCoupon = Awaited<ReturnType<typeof listAdminCoupons>>[number];

export async function createCoupon(raw: unknown) {
  const d = CouponInput.parse(raw);
  try { return await db.coupon.create({ data: d }); }
  catch (e) { if (isDuplicate(e)) throw jsonError(409, "A coupon with that code already exists."); throw e; }
}

/** Once a coupon has been used its terms are history: code and discount are frozen, limits and dates stay editable. */
export async function updateCoupon(id: string, raw: unknown) {
  const d = CouponInput.parse(raw);
  const cur = await db.coupon.findUnique({ where: { id } });
  if (!cur) throw jsonError(404, "Coupon not found.");
  const touched = (await db.couponRedemption.count({ where: { couponId: id } })) > 0;
  if (touched && (d.code !== cur.code || d.kind !== cur.kind || d.value !== cur.value || d.maxDiscountPaise !== cur.maxDiscountPaise))
    throw jsonError(409, "This coupon has been used, so its code and discount can't change. Pause it and create a new one instead.");
  try { await db.coupon.update({ where: { id }, data: d }); return d; }
  catch (e) { if (isDuplicate(e)) throw jsonError(409, "A coupon with that code already exists."); throw e; }
}

export async function deleteCoupon(id: string) {
  const cur = await db.coupon.findUnique({ where: { id } });
  if (!cur) throw jsonError(404, "Coupon not found.");
  if ((await db.couponRedemption.count({ where: { couponId: id } })) > 0) throw jsonError(409, "This coupon has been used, so it can't be deleted. Pause it instead.");
  await db.coupon.delete({ where: { id } });
  return cur.code;
}
