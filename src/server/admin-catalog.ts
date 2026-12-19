import { ProductInput, variantKey, type ProductData, type VariantData } from "@/domain/admin/product";
import { jsonError } from "./http";

export interface StoredProduct { id: string; variants: { id: string; size: string; colour: string; status: string }[] }
export type VariantPlan = VariantData & { id?: string };
export interface CatalogStore {
  slugOwner(slug: string): Promise<string | null>;
  skuOwners(skus: string[]): Promise<{ sku: string; productId: string }[]>;
  getProduct(id: string): Promise<StoredProduct | null>;
  createProduct(p: ProductData, variants: VariantData[]): Promise<string>;
  updateProduct(id: string, p: ProductData, variants: VariantPlan[], archiveIds: string[]): Promise<void>;
}

/**
 * Create or update a product with its variants. Variants are never hard-deleted: one removed from the form is archived
 * (orders and bags may still point at it), and re-adding the same size and colour brings the archived one back instead of
 * tripping the unique constraint.
 */
export async function saveProduct(store: CatalogStore, id: string | null, raw: unknown) {
  const { product, variants } = ProductInput.parse(raw);
  const existing = id === null ? null : await store.getProduct(id);
  if (id !== null && !existing) throw jsonError(404, "Product not found."); // a missing product is reported before any conflict
  const owner = await store.slugOwner(product.slug);
  if (owner && owner !== id) throw jsonError(409, `The address "${product.slug}" is already used by another product.`);
  const clashes = (await store.skuOwners(variants.map((v) => v.sku))).filter((o) => o.productId !== id);
  if (clashes.length) throw jsonError(409, `These SKUs belong to another product: ${clashes.map((c) => c.sku).join(", ")}.`);

  if (id === null) return { id: await store.createProduct(product, variants.map(({ id: _drop, ...v }) => v)), created: true as const, archived: 0 };

  const byId = new Map(existing!.variants.map((v) => [v.id, v]));
  const byKey = new Map(existing!.variants.map((v) => [variantKey(v.size, v.colour), v]));
  const plan: VariantPlan[] = variants.map((v) => {
    if (v.id && !byId.has(v.id)) throw jsonError(400, "A variant does not belong to this product.");
    return { ...v, id: v.id ?? byKey.get(variantKey(v.size, v.colour))?.id };
  });
  const keep = new Set(plan.map((p) => p.id).filter(Boolean));
  const archiveIds = existing!.variants.filter((v) => v.status === "ACTIVE" && !keep.has(v.id)).map((v) => v.id);
  await store.updateProduct(id, product, plan, archiveIds);
  return { id, created: false as const, archived: archiveIds.length };
}
