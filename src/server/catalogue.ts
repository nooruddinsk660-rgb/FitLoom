import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { buildOrderBy, buildWhere, type ListParams } from "@/domain/catalogue/query";
import { toPublicProduct, type ProductRow } from "@/domain/catalogue/mappers";
import { getLowStockThreshold } from "./settings";

const include = {
  variants: { where: { status: "ACTIVE" }, orderBy: [{ sizeOrder: "asc" }, { colour: "asc" }] },
  seller: true,
} satisfies Prisma.ProductInclude;

export async function listProducts(p: ListParams) {
  const where = buildWhere(p) as Prisma.ProductWhereInput;
  const lowAt = await getLowStockThreshold();
  const [total, rows] = await db.$transaction([
    db.product.count({ where }),
    db.product.findMany({ where, include, orderBy: buildOrderBy(p.sort) as Prisma.ProductOrderByWithRelationInput[],
      skip: (p.page - 1) * p.pageSize, take: p.pageSize }),
  ]);
  return { items: rows.map((r) => toPublicProduct(r as ProductRow, lowAt)), total, page: p.page, pageSize: p.pageSize,
    totalPages: Math.max(1, Math.ceil(total / p.pageSize)) };
}

export async function getProductBySlug(slug: string) {
  const row = await db.product.findFirst({ where: { slug, status: "ACTIVE" }, include });
  return row ? toPublicProduct(row as ProductRow, await getLowStockThreshold()) : null;
}

/** Raw row (with exact stock) for server-side logic such as the fit engine. Never send this to the browser. */
export async function getProductRow(slug: string) {
  return (await db.product.findFirst({ where: { slug, status: "ACTIVE" }, include })) as ProductRow | null;
}

export async function getFacets() {
  const [brands, sizes, colours, price] = await Promise.all([
    db.product.findMany({ where: { status: "ACTIVE" }, distinct: ["brand"], select: { brand: true }, orderBy: { brand: "asc" } }),
    db.variant.findMany({ where: { status: "ACTIVE" }, distinct: ["size"], select: { size: true, sizeOrder: true }, orderBy: { sizeOrder: "asc" } }),
    db.variant.findMany({ where: { status: "ACTIVE" }, distinct: ["colour"], select: { colour: true }, orderBy: { colour: "asc" } }),
    db.product.aggregate({ where: { status: "ACTIVE" }, _min: { pricePaise: true }, _max: { pricePaise: true } }),
  ]);
  return { brands: brands.map((b) => b.brand), sizes: sizes.map((s) => s.size), colours: colours.map((c) => c.colour),
    minPricePaise: price._min.pricePaise ?? 0, maxPricePaise: price._max.pricePaise ?? 0 };
}

/** Live stock check (cart and checkout use the same source of truth). */
export async function getStockStatus(ids: string[]) {
  const [rows, lowAt] = await Promise.all([db.variant.findMany({ where: { id: { in: ids } }, select: { id: true, stock: true, status: true } }), getLowStockThreshold()]);
  return rows.map((r) => ({ id: r.id, inStock: r.status === "ACTIVE" && r.stock > 0, lowStock: r.stock > 0 && r.stock <= lowAt }));
}

/** Atomic stock change: a decrement can never push stock below zero, even under concurrent requests. */
export async function changeStock(variantId: string, change: { mode: "set"; value: number } | { mode: "adjust"; value: number }) {
  if (change.mode === "set") {
    const r = await db.variant.updateMany({ where: { id: variantId }, data: { stock: change.value } });
    return r.count === 1;
  }
  const r = await db.variant.updateMany({
    where: { id: variantId, ...(change.value < 0 && { stock: { gte: -change.value } }) },
    data: { stock: { increment: change.value } } });
  return r.count === 1;
}
