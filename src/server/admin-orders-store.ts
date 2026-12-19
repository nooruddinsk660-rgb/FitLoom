import { db } from "@/lib/db";
import type { FulfilmentStore, OrderEventInput } from "./admin-orders";

export class PrismaFulfilmentStore implements FulfilmentStore {
  async getOrder(id: string) {
    const o = await db.order.findUnique({ where: { id }, include: { items: { select: { variantId: true, qty: true, productName: true } }, payments: { select: { razorpayPaymentId: true }, orderBy: { createdAt: "asc" } } } });
    return o ? { id: o.id, userId: o.userId, status: o.status, fulfilment: o.fulfilmentStatus, items: o.items, paymentIds: o.payments.map((p) => p.razorpayPaymentId) } : null;
  }
  async ship(id: string, d: { carrier: string; trackingNumber: string; trackingUrl: string | null; at: Date }) {
    return (await db.order.updateMany({ where: { id, status: "PAID", fulfilmentStatus: "PROCESSING" }, data: { fulfilmentStatus: "SHIPPED", shippedAt: d.at, carrier: d.carrier, trackingNumber: d.trackingNumber, trackingUrl: d.trackingUrl } })).count === 1;
  }
  async deliver(id: string, at: Date) { return (await db.order.updateMany({ where: { id, status: "PAID", fulfilmentStatus: "SHIPPED" }, data: { fulfilmentStatus: "DELIVERED", deliveredAt: at } })).count === 1; }
  async cancelAndRestock(id: string) {
    return db.$transaction(async (tx) => {
      if ((await tx.order.updateMany({ where: { id, status: "PAID", fulfilmentStatus: "PROCESSING" }, data: { status: "REFUND_REQUIRED", fulfilmentStatus: "CANCELLED" } })).count !== 1) return false;
      const items = await tx.orderItem.findMany({ where: { orderId: id }, select: { variantId: true, qty: true } });
      for (const it of [...items].sort((a, b) => a.variantId.localeCompare(b.variantId))) await tx.variant.updateMany({ where: { id: it.variantId }, data: { stock: { increment: it.qty } } });
      return true;
    }, { timeout: 15_000 });
  }
  async markRefunded(id: string) { return (await db.order.updateMany({ where: { id, status: "REFUND_REQUIRED" }, data: { status: "REFUNDED" } })).count === 1; }
  async addEvent(orderId: string, e: OrderEventInput) { await db.orderEvent.create({ data: { orderId, type: e.type, note: e.note, visible: e.visible, actorId: e.actorId } }); }
}
