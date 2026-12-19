import { db } from "@/lib/db";
import { AddressInput } from "@/domain/checkout/address";

const PAGE = 25;
export async function listAdminOrders(q: { status: string; fulfilment: string; q?: string; page: number }) {
  const status = q.status === "all" ? undefined : q.status === "CLOSED" ? { in: ["EXPIRED", "CANCELLED"] } : q.status;
  const where = { ...(status && { status }), ...(q.fulfilment !== "all" && { fulfilmentStatus: q.fulfilment }),
    ...(q.q && { OR: [{ id: { contains: q.q } }, { user: { email: { contains: q.q, mode: "insensitive" as const } } }, { user: { name: { contains: q.q, mode: "insensitive" as const } } }] }) };
  const [total, rows] = await db.$transaction([
    db.order.count({ where }),
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (q.page - 1) * PAGE, take: PAGE, select: { id: true, status: true, fulfilmentStatus: true, totalPaise: true, createdAt: true, user: { select: { email: true, name: true } }, items: { select: { qty: true } } } }),
  ]);
  return { total, page: q.page, pages: Math.max(1, Math.ceil(total / PAGE)),
    items: rows.map((o) => ({ id: o.id, status: o.status, fulfilment: o.fulfilmentStatus, totalPaise: o.totalPaise, createdAt: o.createdAt.toISOString(), customer: o.user.name ?? o.user.email, email: o.user.email, units: o.items.reduce((n, i) => n + i.qty, 0) })) };
}

export async function getAdminOrder(id: string) {
  const o = await db.order.findUnique({ where: { id }, include: { user: { select: { id: true, email: true, name: true } }, items: true, payments: { orderBy: { createdAt: "asc" } }, events: { orderBy: { createdAt: "asc" } } } });
  if (!o) return null;
  const address = AddressInput.safeParse(o.shippingAddress);
  return { id: o.id, status: o.status, fulfilment: o.fulfilmentStatus, createdAt: o.createdAt.toISOString(), paidAt: o.paidAt?.toISOString() ?? null, customer: o.user,
    subtotalPaise: o.subtotalPaise, taxPaise: o.taxPaise, shippingPaise: o.shippingPaise, discountPaise: o.discountPaise, couponCode: o.couponCode, totalPaise: o.totalPaise, address: address.success ? address.data : null,
    carrier: o.carrier, trackingNumber: o.trackingNumber, trackingUrl: o.trackingUrl,
    items: o.items.map((i) => ({ id: i.id, name: i.productName, brand: i.brand, size: i.size, colour: i.colour, qty: i.qty, unitPricePaise: i.unitPricePaise })),
    payments: o.payments.map((p) => ({ id: p.razorpayPaymentId, amountPaise: p.amountPaise, at: p.createdAt.toISOString() })),
    events: o.events.map((e) => ({ id: e.id, type: e.type, note: e.note, visible: e.visible, at: e.createdAt.toISOString() })) };
}
export type AdminOrder = NonNullable<Awaited<ReturnType<typeof getAdminOrder>>>;
