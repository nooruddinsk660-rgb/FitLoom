import { describe, expect, it } from "vitest";
import { buildCatalogue } from "../../../prisma/seed-data";
import { buildOrderBy, buildWhere, parseListParams } from "./query";
import { discountPercent, toProductFit, toPublicProduct, type ProductRow } from "./mappers";
import { recommendSize } from "../fit-engine/engine";

const params = (q: string) => parseListParams(new URLSearchParams(q));
const rows = (): ProductRow[] => buildCatalogue().map((p, i) => ({ ...p, id: `p${i}`, subcategory: p.subcategory, seller: null,
  variants: p.variants.map((v, j) => ({ ...v, id: `v${i}-${j}`, status: "ACTIVE", priceOverridePaise: null })) }));

describe("list params", () => {
  it("applies defaults and ignores empty values", () => {
    const p = params("q=&minPrice=");
    expect(p).toMatchObject({ sort: "new", page: 1, pageSize: 12, size: [] });
    expect(p.q).toBeUndefined();
    expect(p.minPrice).toBeUndefined();
  });
  it("merges repeated checkbox keys", () => expect(params("brand=Tantu&brand=Kora&size=M").brand).toEqual(["Tantu", "Kora"]));
  it("rejects bad input", () => {
    expect(() => params("pageSize=500")).toThrow();
    expect(() => params("sort=random")).toThrow();
    expect(() => params("minPrice=900&maxPrice=100")).toThrow();
    expect(() => params("category=Shirts;DROP")).toThrow();
  });
});

describe("where and order", () => {
  it("converts rupees to paise and requires in-stock matching variant", () => {
    const w = buildWhere(params("minPrice=500&maxPrice=1500&size=M,L&colour=White")) as any;
    expect(w.pricePaise).toEqual({ gte: 50000, lte: 150000 });
    expect(w.variants.some).toMatchObject({ stock: { gt: 0 }, size: { in: ["M", "L"] }, colour: { in: ["White"] } });
    expect(w.status).toBe("ACTIVE");
  });
  it("supports a zero minimum price", () => expect((buildWhere(params("minPrice=0")) as any).pricePaise).toEqual({ gte: 0 }));
  it("orders deterministically", () => {
    expect(buildOrderBy("price_asc")).toEqual([{ pricePaise: "asc" }, { id: "asc" }]);
    expect(buildOrderBy("new")[0]).toEqual({ createdAt: "desc" });
  });
});

describe("seed data", () => {
  const cat = buildCatalogue();
  it("has unique slugs and SKUs", () => {
    expect(new Set(cat.map((p) => p.slug)).size).toBe(cat.length);
    const skus = cat.flatMap((p) => p.variants.map((v) => v.sku));
    expect(new Set(skus).size).toBe(skus.length);
  });
  it("has sane prices, demo flags and a mix of stock", () => {
    for (const p of cat) { expect(p.mrpPaise).toBeGreaterThanOrEqual(p.pricePaise); expect(p.isDemo).toBe(true); }
    const stocks = cat.flatMap((p) => p.variants.map((v) => v.stock));
    expect(stocks.some((s) => s === 0)).toBe(true);
    expect(stocks.some((s) => s > 0)).toBe(true);
  });
});

describe("mappers", () => {
  it("computes discounts", () => { expect(discountPercent(1799, 1299)).toBe(28); expect(discountPercent(100, 100)).toBe(0); });
  it("never exposes exact stock", () => {
    const pub = toPublicProduct(rows()[0]);
    expect(JSON.stringify(pub)).not.toMatch(/"stock"/);
    expect(pub.variants[0]).toHaveProperty("inStock");
  });
  it("feeds the fit engine end to end", () => {
    const oxford = rows().find((r) => r.slug === "oxford-formal-shirt")!;
    const r = recommendSize({ body: { chestCm: 94, shoulderCm: 42 }, preferredFit: "regular", history: [], product: toProductFit(oxford) });
    expect(r.status).toBe("ok");
    const fit = toProductFit(oxford);
    expect(fit.sizes.map((s) => s.size)).toEqual(["S", "M", "L", "XL", "XXL"]);
  });
  it("gives trousers no chest data so the engine asks for more", () => {
    const chinos = rows().find((r) => r.slug === "pleated-chinos")!;
    expect(recommendSize({ body: { chestCm: 94 }, history: [], product: toProductFit(chinos) }).status).toBe("insufficient_data");
  });
});
