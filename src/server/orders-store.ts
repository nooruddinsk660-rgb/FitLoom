import type { Prisma, PrismaClient } from "@prisma/client";
import { db } from "@/lib/db";
import type { OrderStatus } from "@/domain/checkout/status";
import type { CouponRecord } from "@/domain/coupons/model";
import type { CouponState, NewOrder, OrderRecord, Store } from "./orders-core";

type Client = PrismaClient | Prisma.TransactionClient;
const include = { items: true } as const;
const toRecord = (o: any): OrderRecord => ({ id: o.id, userId: o.userId, status: o.status, subtotalPaise: o.subtotalPaise, taxPaise: o.taxPaise,
  shippingPaise: o.shippingPaise, totalPaise: o.totalPaise, discountPaise: o.discountPaise ?? 0, couponCode: o.couponCode ?? null, razorpayOrderId: o.razorpayOrderId, expiresAt: o.expiresAt,
  items: o.items.map((i: any) => ({ variantId: i.variantId, productName: i.productName, brand: i.brand, slug: i.slug, size: i.size, colour: i.colour, qty: i.qty, unitPricePaise: i.unitPricePaise, taxPercent: i.taxPercent })) });

export class PrismaStore implements Store {
  constructor(private c: Client = db, private inTx = false) {}
  transaction<T>(fn: (s: Store) => Promise<T>): Promise<T> {
    if (this.inTx) return fn(this);
    return (this.c as PrismaClient).$transaction((tx) => fn(new PrismaStore(tx, true)), { timeout: 15_000 });
  }
  async decrementStock(variantId: string, qty: number) {
    const r = await this.c.variant.updateMany({ where: { id: variantId, status: "ACTIVE", product: { status: "ACTIVE" }, stock: { gte: qty } }, data: { stock: { decrement: qty } } });
    return r.count === 1;
  }
  async incrementStock(variantId: string, qty: number) { await this.c.variant.update({ where: { id: variantId }, data: { stock: { increment: qty } } }); }
  async createOrder(o: NewOrder) {
    const { items, coupon, discountPaise, ...rest } = o;
    return toRecord(await this.c.order.create({ data: { ...rest, discountPaise: discountPaise ?? 0, couponCode: coupon?.code ?? null, status: "PENDING_PAYMENT", shippingAddress: rest.shippingAddress as Prisma.InputJsonValue, items: { create: items } }, include }));
  }
  async getOrder(id: string) { const o = await this.c.order.findUnique({ where: { id }, include }); return o ? toRecord(o) : null; }
  async getOrderByRazorpayId(id: string) { const o = await this.c.order.findUnique({ where: { razorpayOrderId: id }, include }); return o ? toRecord(o) : null; }
  async setRazorpayOrderId(id: string, razorpayOrderId: string) { await this.c.order.update({ where: { id }, data: { razorpayOrderId } }); }
  async transition(id: string, from: OrderStatus[], to: OrderStatus, patch?: { paidAt?: Date }) {
    return (await this.c.order.updateMany({ where: { id, status: { in: from } }, data: { status: to, ...patch } })).count === 1;
  }
  async recordPayment(p: { orderId: string; razorpayPaymentId: string; amountPaise: number }) {
    await this.c.payment.upsert({ where: { razorpayPaymentId: p.razorpayPaymentId }, create: p, update: {} });
  }
  async clearCartLines(userId: string, variantIds: string[]) {
    await this.c.cartItem.deleteMany({ where: { cart: { userId }, variantId: { in: variantIds } } });
    // An empty bag starts fresh: the code that was just used must not follow the shopper into their next visit.
    if ((await this.c.cartItem.count({ where: { cart: { userId } } })) === 0) await this.c.cart.updateMany({ where: { userId }, data: { couponCode: null } });
  }
  async listExpired(now: Date, limit: number) { return (await this.c.order.findMany({ where: { status: "PENDING_PAYMENT", expiresAt: { lt: now } }, take: limit, include })).map(toRecord); }
  async listPendingForUser(userId: string) { return (await this.c.order.findMany({ where: { userId, status: "PENDING_PAYMENT" }, include })).map(toRecord); }

  async lockCoupon(couponId: string, userId: string): Promise<CouponState | null> {
    const locked = await this.c.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Coupon" WHERE "id" = ${couponId} FOR UPDATE`;
    if (locked.length === 0) return null;
    const row = await this.c.coupon.findUnique({ where: { id: couponId } });
    if (!row) return null;
    const totalRedemptions = await this.c.couponRedemption.count({ where: { couponId, releasedAt: null } });
    const userRedemptions = await this.c.couponRedemption.count({ where: { couponId, userId, releasedAt: null } });
    return { coupon: row as unknown as CouponRecord, totalRedemptions, userRedemptions };
  }
  async recordRedemption(r: { couponId: string; orderId: string; userId: string; discountPaise: number }) { await this.c.couponRedemption.create({ data: r }); }
  async releaseRedemption(orderId: string) { await this.c.couponRedemption.updateMany({ where: { orderId, releasedAt: null }, data: { releasedAt: new Date() } }); }
  async reinstateRedemption(orderId: string) { await this.c.couponRedemption.updateMany({ where: { orderId }, data: { releasedAt: null } }); }
}
