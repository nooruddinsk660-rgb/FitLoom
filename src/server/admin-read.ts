import { db } from "@/lib/db";
import { getLowStockThreshold } from "./settings";

const ago = (now: Date, days: number) => new Date(now.getTime() - days * 86_400_000);

export async function getDashboard(now = new Date()) {
  const paid = (days: number) => db.order.aggregate({ where: { status: "PAID", paidAt: { gte: ago(now, days) } }, _sum: { totalPaise: true }, _count: true });
  const activeVariant = { status: "ACTIVE", product: { status: "ACTIVE" } };
  const LOW_STOCK = await getLowStockThreshold();
  const [p7, p30, toShip, awaiting, refunds, low, out, pendingReviews, customers, newCustomers, refundOrders, lowItems] = await Promise.all([
    paid(7), paid(30),
    db.order.count({ where: { status: "PAID", fulfilmentStatus: "PROCESSING" } }),
    db.order.count({ where: { status: "PENDING_PAYMENT", expiresAt: { gt: now } } }),
    db.order.count({ where: { status: "REFUND_REQUIRED" } }),
    db.variant.count({ where: { ...activeVariant, stock: { gt: 0, lte: LOW_STOCK } } }),
    db.variant.count({ where: { ...activeVariant, stock: 0 } }),
    db.review.count({ where: { status: "PENDING" } }),
    db.user.count({ where: { role: "CUSTOMER" } }),
    db.user.count({ where: { role: "CUSTOMER", createdAt: { gte: ago(now, 7) } } }),
    db.order.findMany({ where: { status: "REFUND_REQUIRED" }, orderBy: { createdAt: "asc" }, take: 5, select: { id: true, totalPaise: true, createdAt: true } }),
    db.variant.findMany({ where: { ...activeVariant, stock: { gt: 0, lte: LOW_STOCK } }, orderBy: { stock: "asc" }, take: 5, select: { id: true, sku: true, size: true, colour: true, stock: true, product: { select: { name: true } } } }),
  ]);
  return {
    sales7: { revenuePaise: p7._sum.totalPaise ?? 0, orders: p7._count }, sales30: { revenuePaise: p30._sum.totalPaise ?? 0, orders: p30._count },
    toShip, awaitingPayment: awaiting, refundsNeeded: refunds, lowStock: low, outOfStock: out, pendingReviews, customers, newCustomers, refundOrders, lowItems,
  };
}
export type Dashboard = Awaited<ReturnType<typeof getDashboard>>;

const PAGE = 25;
export async function listAdminProducts(q: { status: string; q?: string; page: number }) {
  const where = { ...(q.status !== "all" && { status: q.status }), ...(q.q && { OR: [{ name: { contains: q.q, mode: "insensitive" as const } }, { brand: { contains: q.q, mode: "insensitive" as const } }, { slug: { contains: q.q.toLowerCase() } }] }) };
  const [total, rows] = await db.$transaction([
    db.product.count({ where }),
    db.product.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (q.page - 1) * PAGE, take: PAGE, select: { id: true, name: true, brand: true, slug: true, status: true, pricePaise: true, isDemo: true, category: true, variants: { select: { stock: true, status: true } } } }),
  ]);
  return { total, pages: Math.max(1, Math.ceil(total / PAGE)), page: q.page,
    items: rows.map(({ variants, ...r }) => ({ ...r, stock: variants.filter((v) => v.status === "ACTIVE").reduce((n, v) => n + v.stock, 0), variantCount: variants.filter((v) => v.status === "ACTIVE").length })) };
}

/** The product in the shape the form edits: rupees, not paise; archived variants are hidden but reported. */
export async function getAdminProduct(id: string) {
  const p = await db.product.findUnique({ where: { id }, include: { variants: { orderBy: [{ sizeOrder: "asc" }, { colour: "asc" }] } } });
  if (!p) return null;
  const active = p.variants.filter((v) => v.status === "ACTIVE");
  return { id: p.id, isDemo: p.isDemo, archivedVariants: p.variants.length - active.length, values: {
    name: p.name, slug: p.slug, brand: p.brand, category: p.category, subcategory: p.subcategory ?? "", description: p.description, fabric: p.fabric, cut: p.cut, care: p.care, stretch: p.stretch,
    mrp: p.mrpPaise / 100, price: p.pricePaise / 100, taxPercent: p.taxPercent, images: p.images, status: p.status, sellerId: p.sellerId ?? "",
    variants: active.map((v) => ({ id: v.id, sku: v.sku, size: v.size, sizeOrder: v.sizeOrder, colour: v.colour, stock: v.stock, priceOverride: v.priceOverridePaise == null ? "" : v.priceOverridePaise / 100,
      chestCm: v.chestCm ?? "", shoulderCm: v.shoulderCm ?? "", lengthCm: v.lengthCm ?? "", sleeveCm: v.sleeveCm ?? "", status: v.status })) } };
}
export type AdminProductForm = NonNullable<Awaited<ReturnType<typeof getAdminProduct>>>["values"];
export const listSellers = () => db.seller.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, verified: true } });

export async function listInventory(q: { filter: "all" | "low" | "out"; q?: string; page: number }) {
  const LOW_STOCK = await getLowStockThreshold();
  const stock = q.filter === "low" ? { gt: 0, lte: LOW_STOCK } : q.filter === "out" ? { equals: 0 } : undefined;
  const where = { status: "ACTIVE", ...(stock && { stock }), ...(q.q && { OR: [{ sku: { contains: q.q, mode: "insensitive" as const } }, { product: { name: { contains: q.q, mode: "insensitive" as const } } }] }) };
  const [total, rows] = await db.$transaction([
    db.variant.count({ where }),
    db.variant.findMany({ where, orderBy: [{ stock: "asc" }, { sku: "asc" }], skip: (q.page - 1) * 50, take: 50, select: { id: true, sku: true, size: true, colour: true, stock: true, product: { select: { id: true, name: true, brand: true, status: true } } } }),
  ]);
  return { total, pages: Math.max(1, Math.ceil(total / 50)), page: q.page, items: rows };
}
