import { db } from "@/lib/db";
import type { AuditAction } from "@/domain/memory-controls/model";
import type { ControlsStore } from "./memory-controls";

export class PrismaControlsStore implements ControlsStore {
  async getConsent(userId: string) { return (await db.user.findUnique({ where: { id: userId }, select: { personalisationConsent: true } }))?.personalisationConsent ?? false; }
  listAudit(userId: string, limit: number) { return db.memoryAuditLog.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: limit, select: { action: true, summary: true, createdAt: true } }); }
  async addAudit(userId: string, action: AuditAction, summary: string) { await db.memoryAuditLog.create({ data: { userId, action, summary } }); }
  async clearAudit(userId: string) { await db.memoryAuditLog.deleteMany({ where: { userId } }); }
  async eraseUserData(userId: string) {
    await db.$transaction([
      db.reviewReport.deleteMany({ where: { userId } }), db.review.deleteMany({ where: { userId } }), // public reviews are personal data too
      db.fitFeedback.deleteMany({ where: { userId } }), db.fitProfile.deleteMany({ where: { userId } }), db.wishlistItem.deleteMany({ where: { userId } }),
      db.cartItem.deleteMany({ where: { cart: { userId } } }), db.cart.deleteMany({ where: { userId } }), db.memoryAuditLog.deleteMany({ where: { userId } }),
      db.user.update({ where: { id: userId }, data: { personalisationConsent: false } }),
    ]);
  }
  async loadExport(userId: string) {
    const [user, fitProfile, fitFeedback, wishlist, orders, activity, reviews] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true, email: true, name: true, createdAt: true, personalisationConsent: true } }),
      db.fitProfile.findUnique({ where: { userId } }), db.fitFeedback.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
      db.wishlistItem.findMany({ where: { userId }, include: { product: { select: { name: true, slug: true } } } }),
      db.order.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, include: { items: true } }),
      db.memoryAuditLog.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, take: 1000 }),
      db.review.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, include: { product: { select: { name: true } } } }),
    ]);
    const strip = <T extends Record<string, any>>(r: T | null) => { if (!r) return null; const { id, userId: _u, orderItemId: _o, ...rest } = r; return rest as Record<string, unknown>; };
    return { user, fitProfile: strip(fitProfile), fitFeedback: fitFeedback.map((f) => strip(f)!),
      wishlist: wishlist.map((w) => ({ productName: w.product.name, slug: w.product.slug, savedAt: w.createdAt })),
      orders: orders.map((o) => ({ id: o.id, status: o.status, createdAt: o.createdAt, subtotalPaise: o.subtotalPaise, taxPaise: o.taxPaise, shippingPaise: o.shippingPaise,
        totalPaise: o.totalPaise, shippingAddress: o.shippingAddress, items: o.items.map((i) => ({ productName: i.productName, brand: i.brand, size: i.size, colour: i.colour, qty: i.qty, unitPricePaise: i.unitPricePaise })) })),
      activity, reviews: reviews.map((r) => ({ product: r.product.name, rating: r.rating, title: r.title, body: r.body, size: r.size, status: r.status, displayName: r.displayName, writtenAt: r.createdAt })) };
  }
}
