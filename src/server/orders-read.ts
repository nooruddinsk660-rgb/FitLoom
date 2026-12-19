import { db } from "@/lib/db";
import { AddressInput } from "@/domain/checkout/address";

/** Owner-only read for the confirmation page. */
export async function getOrderView(userId: string, id: string) {
  const o = await db.order.findFirst({ where: { id, userId }, include: { items: true, events: { where: { visible: true }, orderBy: { createdAt: "asc" } } } });
  if (!o) return null;
  const address = AddressInput.safeParse(o.shippingAddress);
  return { id: o.id, status: o.status, fulfilmentStatus: o.fulfilmentStatus, carrier: o.carrier, trackingNumber: o.trackingNumber, trackingUrl: o.trackingUrl,
    events: o.events.map((e) => ({ id: e.id, note: e.note, at: e.createdAt.toISOString() })), createdAt: o.createdAt.toISOString(), subtotalPaise: o.subtotalPaise, taxPaise: o.taxPaise, shippingPaise: o.shippingPaise, discountPaise: o.discountPaise, couponCode: o.couponCode, totalPaise: o.totalPaise,
    address: address.success ? address.data : null,
    items: o.items.map((i) => ({ id: i.id, name: i.productName, brand: i.brand, slug: i.slug, size: i.size, colour: i.colour, qty: i.qty, unitPricePaise: i.unitPricePaise })) };
}
export async function getLastAddress(userId: string) {
  const o = await db.order.findFirst({ where: { userId, shippingAddress: { not: undefined } }, orderBy: { createdAt: "desc" }, select: { shippingAddress: true } });
  const p = AddressInput.safeParse(o?.shippingAddress);
  return p.success ? p.data : null;
}

/** Orders worth listing. Attempts that never completed (expired or cancelled) stay reachable by link but are not listed. */
export async function listOrders(userId: string) {
  const rows = await db.order.findMany({ where: { userId, status: { in: ["PAID", "PENDING_PAYMENT", "REFUND_REQUIRED", "REFUNDED"] } },
    orderBy: { createdAt: "desc" }, take: 50, include: { items: { select: { productName: true, qty: true } } } });
  return rows.map((o) => ({ id: o.id, status: o.status, fulfilmentStatus: o.fulfilmentStatus, createdAt: o.createdAt.toISOString(), totalPaise: o.totalPaise, items: o.items }));
}
