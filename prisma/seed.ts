import { PrismaClient } from "@prisma/client";
import { buildCatalogue } from "./seed-data";

const db = new PrismaClient();
async function main() {
  const seller = await db.seller.upsert({ where: { id: "demo-seller" }, update: {}, create: { id: "demo-seller", name: "FitLoom Demo Seller", verified: false } });
  for (const { variants, ...p } of buildCatalogue()) {
    const product = await db.product.upsert({ where: { slug: p.slug }, create: { ...p, sellerId: seller.id }, update: { ...p, sellerId: seller.id } });
    for (const v of variants)
      await db.variant.upsert({ where: { sku: v.sku }, create: { ...v, productId: product.id }, update: { ...v, productId: product.id } });
  }
  console.log("Seeded demo catalogue.");
}
main().finally(() => db.$disconnect());
