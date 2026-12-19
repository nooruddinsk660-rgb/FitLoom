import { db } from "@/lib/db";
import type { ProductData, VariantData } from "@/domain/admin/product";
import type { CatalogStore, VariantPlan } from "./admin-catalog";

export class PrismaCatalogStore implements CatalogStore {
  async slugOwner(slug: string) { return (await db.product.findUnique({ where: { slug }, select: { id: true } }))?.id ?? null; }
  async skuOwners(skus: string[]) { return (await db.variant.findMany({ where: { sku: { in: skus } }, select: { sku: true, productId: true } })); }
  async getProduct(id: string) { return db.product.findUnique({ where: { id }, select: { id: true, variants: { select: { id: true, size: true, colour: true, status: true } } } }); }
  async createProduct(p: ProductData, variants: VariantData[]) { return (await db.product.create({ data: { ...p, variants: { create: variants } }, select: { id: true } })).id; }
  async updateProduct(id: string, p: ProductData, variants: VariantPlan[], archiveIds: string[]) {
    await db.$transaction(async (tx) => {
      await tx.product.update({ where: { id }, data: p });
      for (const { id: vid, ...v } of variants) { if (vid) await tx.variant.update({ where: { id: vid }, data: v }); else await tx.variant.create({ data: { ...v, productId: id } }); }
      if (archiveIds.length) await tx.variant.updateMany({ where: { id: { in: archiveIds } }, data: { status: "ARCHIVED" } });
    }, { timeout: 20_000 });
  }
}
