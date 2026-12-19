import type { FitPref, ProductFit, SizeRow } from "@/domain/fit-engine/types";

export const LOW_STOCK_AT = 3;
export interface VariantRow { id: string; sku: string; size: string; sizeOrder: number; colour: string; stock: number; status: string;
  priceOverridePaise: number | null; chestCm: number | null; shoulderCm: number | null; lengthCm: number | null; sleeveCm?: number | null }
export interface ProductRow { id: string; slug: string; name: string; brand: string; category: string; subcategory: string | null;
  description: string; cut: string; fabric: string; care: string; stretch: number; mrpPaise: number; pricePaise: number;
  taxPercent: number; images: string[]; isDemo: boolean; variants: VariantRow[]; seller?: { name: string; verified: boolean } | null }

export const discountPercent = (mrp: number, price: number) => (mrp > price && mrp > 0 ? Math.round((1 - price / mrp) * 100) : 0);
export const effectivePricePaise = (p: { pricePaise: number }, v: { priceOverridePaise: number | null }) => v.priceOverridePaise ?? p.pricePaise;
const sellable = (v: VariantRow) => v.status === "ACTIVE" && v.stock > 0;

/** Public shape: exact stock counts are never exposed, only in/low/out. */
export function toPublicProduct(p: ProductRow, lowStockAt: number = LOW_STOCK_AT) {
  const prices = p.variants.map((v) => effectivePricePaise(p, v));
  return {
    id: p.id, slug: p.slug, name: p.name, brand: p.brand, category: p.category, subcategory: p.subcategory,
    description: p.description, cut: p.cut, fabric: p.fabric, care: p.care, stretch: p.stretch, images: p.images, isDemo: p.isDemo,
    mrpPaise: p.mrpPaise, pricePaise: p.pricePaise, fromPricePaise: prices.length ? Math.min(...prices) : p.pricePaise,
    discountPercent: discountPercent(p.mrpPaise, p.pricePaise), taxPercent: p.taxPercent,
    inStock: p.variants.some(sellable),
    seller: p.seller ? { name: p.seller.name, verified: p.seller.verified } : null,
    variants: p.variants.filter((v) => v.status === "ACTIVE").map((v) => ({
      id: v.id, sku: v.sku, size: v.size, order: v.sizeOrder, colour: v.colour, pricePaise: effectivePricePaise(p, v),
      inStock: v.stock > 0, lowStock: v.stock > 0 && v.stock <= lowStockAt,
      chestCm: v.chestCm, shoulderCm: v.shoulderCm, lengthCm: v.lengthCm, sleeveCm: v.sleeveCm ?? null })),
  };
}
export type PublicProduct = ReturnType<typeof toPublicProduct>;

/** Adapter for the fit engine. One row per size; pass a colour to use that colour's stock. */
export function toProductFit(p: ProductRow, colour?: string): ProductFit {
  const bySize = new Map<string, SizeRow>();
  for (const v of p.variants.filter((x) => x.status === "ACTIVE" && (!colour || x.colour === colour))) {
    const row = bySize.get(v.size) ?? { size: v.size, order: v.sizeOrder, inStock: false };
    row.inStock ||= v.stock > 0;
    row.chestCm ??= v.chestCm ?? undefined;
    row.shoulderCm ??= v.shoulderCm ?? undefined;
    bySize.set(v.size, row);
  }
  return { cut: p.cut as FitPref, stretch: p.stretch, brand: p.brand, sizes: [...bySize.values()].sort((a, b) => a.order - b.order) };
}
