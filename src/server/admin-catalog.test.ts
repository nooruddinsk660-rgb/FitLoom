import { beforeEach, describe, expect, it } from "vitest";
import { InventoryQuery, ProductInput, ProductListQuery, slugify, variantKey } from "@/domain/admin/product";
import { saveProduct, type CatalogStore, type StoredProduct, type VariantPlan } from "./admin-catalog";
import type { ProductData, VariantData } from "@/domain/admin/product";

const v = (o: Record<string, unknown> = {}) => ({ sku: "TAN-OXF-W-M", size: "M", sizeOrder: 1, colour: "White", stock: 5, chestCm: 106, shoulderCm: 44, lengthCm: 72, ...o });
const valid = (o: Record<string, unknown> = {}) => ({ name: "Oxford Shirt", slug: "oxford-shirt", brand: "Tantu", category: "shirts", fabric: "Cotton", cut: "regular", stretch: 0, mrp: 1799, price: 1299.5, taxPercent: 5,
  images: ["https://cdn.example.com/a.jpg"], status: "ACTIVE", variants: [v(), v({ sku: "TAN-OXF-W-L", size: "L", sizeOrder: 2 })], ...o });
const issues = (raw: unknown) => { const r = ProductInput.safeParse(raw); return r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`); };

describe("ProductInput", () => {
  it("accepts a valid product and converts rupees to paise", () => {
    const { product, variants } = ProductInput.parse(valid());
    expect(product).toMatchObject({ mrpPaise: 179900, pricePaise: 129950, subcategory: null, sellerId: null }); expect(variants[0]).toMatchObject({ priceOverridePaise: null, status: "ACTIVE" });
  });
  it("treats blank form fields as null, not zero", () => {
    const { variants } = ProductInput.parse(valid({ variants: [v({ chestCm: "", shoulderCm: "", priceOverride: "" })] }));
    expect(variants[0]).toMatchObject({ chestCm: null, shoulderCm: null, priceOverridePaise: null });
  });
  it.each([
    [{ price: 2000 }, "price: Selling price cannot be higher"], [{ price: 12.345 }, "price: Use at most two decimals"], [{ slug: "Bad Slug" }, "slug:"], [{ category: "hats" }, "category: Choose a category"],
    [{ taxPercent: 7 }, "taxPercent: Choose a tax rate"], [{ images: ["http://x.com/a.jpg"] }, "images.0: Image links must start with https"], [{ images: ["javascript:alert(1)"] }, "images.0"],
    [{ cut: "baggy" }, "cut"], [{ variants: [] }, "variants: Add at least one variant"], [{ stretch: 2 }, "stretch"],
  ])("rejects %j", (o, msg) => expect(issues(valid(o)).join("|")).toContain(msg));
  it("rejects duplicate SKUs and duplicate size and colour, case-insensitively", () => {
    expect(issues(valid({ variants: [v(), v({ sku: "tan-oxf-w-m", size: "L" })] })).join("|")).toContain("is used twice");
    expect(issues(valid({ variants: [v(), v({ sku: "OTHER-1", size: "m", colour: "white" })] })).join("|")).toContain("is listed twice");
  });
  it("needs an active variant for an active product, and caps variant prices at the MRP", () => {
    expect(issues(valid({ variants: [v({ status: "ARCHIVED" })] })).join("|")).toContain("at least one active variant"); expect(issues(valid({ status: "DRAFT", variants: [v({ status: "ARCHIVED" })] }))).toEqual([]);
    expect(issues(valid({ variants: [v({ priceOverride: 5000 })] })).join("|")).toContain("cannot exceed the MRP");
  });
  it("validates variant fields", () => {
    for (const bad of [{ stock: -1 }, { stock: 1.5 }, { sku: "a b" }, { sku: "ab" }, { chestCm: 5 }, { shoulderCm: 99 }, { sizeOrder: 99 }]) expect(issues(valid({ variants: [v(bad)] })).length).toBeGreaterThan(0);
  });
  it("slugifies names and builds stable variant keys", () => {
    expect(slugify("  Linen Casual Shirt (Men's)! ")).toBe("linen-casual-shirt-men-s"); expect(slugify("Crème Brûlée")).toBe("creme-brulee"); expect(variantKey(" M ", "White")).toBe(variantKey("m", " white "));
  });
  it("validates list queries", () => {
    expect(InventoryQuery.parse({})).toEqual({ filter: "all", page: 1 }); expect(() => InventoryQuery.parse({ filter: "x" })).toThrow(); expect(ProductListQuery.parse({ status: "DRAFT" }).status).toBe("DRAFT");
  });
});

class FakeCatalog implements CatalogStore {
  products = new Map<string, { data: ProductData; variants: (VariantData & { id: string })[] }>(); seq = 0;
  async slugOwner(slug: string) { return [...this.products].find(([, p]) => p.data.slug === slug)?.[0] ?? null; }
  async skuOwners(skus: string[]) { return [...this.products].flatMap(([id, p]) => p.variants.filter((x) => skus.includes(x.sku)).map((x) => ({ sku: x.sku, productId: id }))); }
  async getProduct(id: string): Promise<StoredProduct | null> { const p = this.products.get(id); return p ? { id, variants: p.variants.map(({ id, size, colour, status }) => ({ id, size, colour, status })) } : null; }
  async createProduct(data: ProductData, variants: VariantData[]) { const id = `p${++this.seq}`; this.products.set(id, { data, variants: variants.map((x) => ({ ...x, id: `v${++this.seq}` })) }); return id; }
  async updateProduct(id: string, data: ProductData, plan: VariantPlan[], archiveIds: string[]) {
    const p = this.products.get(id)!; p.data = data;
    for (const { id: vid, ...x } of plan) { if (vid) Object.assign(p.variants.find((y) => y.id === vid)!, x); else p.variants.push({ ...x, id: `v${++this.seq}` }); }
    p.variants.forEach((y) => { if (archiveIds.includes(y.id)) y.status = "ARCHIVED"; });
  }
}
let store: FakeCatalog;
const code = async (p: Promise<unknown>) => ((await p.catch((e) => e)) as Response).status;
beforeEach(() => { store = new FakeCatalog(); });

describe("saveProduct", () => {
  it("creates a product with its variants", async () => {
    const r = await saveProduct(store, null, valid()); expect(r.created).toBe(true); expect(store.products.get(r.id)!.variants).toHaveLength(2);
  });
  it("refuses a taken address, and a SKU that belongs to another product", async () => {
    await saveProduct(store, null, valid());
    expect(await code(saveProduct(store, null, valid({ variants: [v({ sku: "NEW-1" })] })))).toBe(409);
    expect(await code(saveProduct(store, null, valid({ slug: "other", variants: [v()] })))).toBe(409);
    expect(store.products.size).toBe(1);
  });
  it("lets a product keep its own slug and SKUs when edited", async () => {
    const { id } = await saveProduct(store, null, valid());
    const stored = await store.getProduct(id); const [a, b] = stored!.variants;
    const r = await saveProduct(store, id, valid({ name: "Oxford Shirt v2", variants: [v({ id: a.id }), v({ id: b.id, sku: "TAN-OXF-W-L", size: "L", sizeOrder: 2 })] }));
    expect(r).toMatchObject({ created: false, archived: 0 }); expect(store.products.get(id)!.data.name).toBe("Oxford Shirt v2");
  });
  it("archives variants removed from the form instead of deleting them", async () => {
    const { id } = await saveProduct(store, null, valid());
    const [a] = (await store.getProduct(id))!.variants;
    const r = await saveProduct(store, id, valid({ variants: [v({ id: a.id })] }));
    expect(r.archived).toBe(1); expect(store.products.get(id)!.variants.map((x) => x.status)).toEqual(["ACTIVE", "ARCHIVED"]);
  });
  it("brings an archived size and colour back instead of creating a duplicate", async () => {
    const { id } = await saveProduct(store, null, valid());
    const [a] = (await store.getProduct(id))!.variants;
    await saveProduct(store, id, valid({ variants: [v({ id: a.id })] }));
    await saveProduct(store, id, valid({ variants: [v({ id: a.id }), v({ sku: "TAN-OXF-W-L", size: "L", sizeOrder: 2, stock: 9 })] }));
    const vs = store.products.get(id)!.variants; expect(vs).toHaveLength(2); expect(vs.find((x) => x.size === "L")).toMatchObject({ status: "ACTIVE", stock: 9 });
  });
  it("rejects variant ids from another product and unknown products", async () => {
    const a = await saveProduct(store, null, valid()); const b = await saveProduct(store, null, valid({ slug: "b", variants: [v({ sku: "B-1" })] }));
    const foreign = (await store.getProduct(b.id))!.variants[0].id;
    expect(await code(saveProduct(store, a.id, valid({ variants: [v({ id: foreign })] })))).toBe(400);
    expect(await code(saveProduct(store, "ghost", valid()))).toBe(404);
  });
  it("validates before touching storage", async () => {
    await expect(saveProduct(store, null, valid({ price: 99999 }))).rejects.toThrow(); expect(store.products.size).toBe(0);
  });
});
