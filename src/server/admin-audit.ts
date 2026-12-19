import { db } from "@/lib/db";

/** Accountability for every admin change. A failed audit write is logged loudly but does not undo the change. */
export async function recordAdminAction(adminId: string, action: string, entity: string, entityId: string, summary: string) {
  try { await db.adminAudit.create({ data: { adminId, action, entity, entityId, summary: summary.slice(0, 300) } }); }
  catch (e) { console.error("ADMIN AUDIT WRITE FAILED", { adminId, action, entity, entityId }, e); }
}
export async function listAdminActions(limit = 15) {
  const rows = await db.adminAudit.findMany({ orderBy: { createdAt: "desc" }, take: limit });
  const users = await db.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.adminId))] } }, select: { id: true, email: true } });
  const email = new Map(users.map((u) => [u.id, u.email]));
  return rows.map((r) => ({ id: r.id, who: email.get(r.adminId) ?? "Former admin", action: r.action, entity: r.entity, entityId: r.entityId, summary: r.summary, at: r.createdAt.toISOString() }));
}
