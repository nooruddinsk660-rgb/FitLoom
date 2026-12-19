import { db } from "@/lib/db";
import { canChangeRole } from "@/domain/admin/orders";
import { jsonError } from "./http";

const PAGE = 25;
export async function listCustomers(q: { sort: "recent" | "spend"; q?: string; page: number }) {
  const search = q.q ? { OR: [{ email: { contains: q.q, mode: "insensitive" as const } }, { name: { contains: q.q, mode: "insensitive" as const } }] } : undefined;
  let users: { id: string; email: string; name: string | null; role: string; createdAt: Date }[]; let total: number;
  const spend = new Map<string, { paise: number; orders: number }>();
  if (q.sort === "spend") {
    const ids = search ? (await db.user.findMany({ where: search, select: { id: true }, take: 500 })).map((u) => u.id) : undefined;
    const where = { status: "PAID", ...(ids && { userId: { in: ids } }) };
    const [groups, all] = await Promise.all([
      db.order.groupBy({ by: ["userId"], where, _sum: { totalPaise: true }, _count: true, orderBy: { _sum: { totalPaise: "desc" } }, skip: (q.page - 1) * PAGE, take: PAGE }),
      db.order.groupBy({ by: ["userId"], where }),
    ]);
    groups.forEach((g) => spend.set(g.userId, { paise: g._sum.totalPaise ?? 0, orders: g._count }));
    const found = await db.user.findMany({ where: { id: { in: groups.map((g) => g.userId) } }, select: { id: true, email: true, name: true, role: true, createdAt: true } });
    users = groups.map((g) => found.find((u) => u.id === g.userId)!).filter(Boolean); total = all.length;
  } else {
    [total, users] = await Promise.all([db.user.count({ where: search }), db.user.findMany({ where: search, orderBy: { createdAt: "desc" }, skip: (q.page - 1) * PAGE, take: PAGE, select: { id: true, email: true, name: true, role: true, createdAt: true } })]);
    (await db.order.groupBy({ by: ["userId"], where: { status: "PAID", userId: { in: users.map((u) => u.id) } }, _sum: { totalPaise: true }, _count: true }))
      .forEach((g) => spend.set(g.userId, { paise: g._sum.totalPaise ?? 0, orders: g._count }));
  }
  return { total, page: q.page, pages: Math.max(1, Math.ceil(total / PAGE)),
    items: users.map((u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, joined: u.createdAt.toISOString(), orders: spend.get(u.id)?.orders ?? 0, spendPaise: spend.get(u.id)?.paise ?? 0 })) };
}

/** Deliberately narrow: contact basics and orders. Fit Passport, measurements and memory are never shown to admins. */
export async function getCustomer(id: string) {
  const u = await db.user.findUnique({ where: { id }, select: { id: true, email: true, name: true, role: true, createdAt: true } });
  if (!u) return null;
  const [orders, reviews] = await Promise.all([
    db.order.findMany({ where: { userId: id, status: { in: ["PAID", "PENDING_PAYMENT", "REFUND_REQUIRED", "REFUNDED"] } }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, status: true, fulfilmentStatus: true, totalPaise: true, createdAt: true } }),
    db.review.count({ where: { userId: id } }),
  ]);
  return { ...u, joined: u.createdAt.toISOString(), reviews, spendPaise: orders.filter((o) => o.status === "PAID").reduce((n, o) => n + o.totalPaise, 0),
    orders: orders.map((o) => ({ id: o.id, status: o.status, fulfilment: o.fulfilmentStatus, totalPaise: o.totalPaise, createdAt: o.createdAt.toISOString() })) };
}

export async function changeRole(actorId: string, targetId: string, to: "CUSTOMER" | "ADMIN") {
  const target = await db.user.findUnique({ where: { id: targetId }, select: { role: true } });
  if (!target) throw jsonError(404, "Customer not found.");
  const check = canChangeRole({ actorId, targetId, from: target.role, to, adminCount: await db.user.count({ where: { role: "ADMIN" } }) });
  if (!check.ok) throw jsonError(check.status, check.message);
  await db.user.update({ where: { id: targetId }, data: { role: to } });
}
