import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildCatalogue } from "../../../prisma/seed-data";
import { toPublicProduct, type ProductRow } from "@/domain/catalogue/mappers";
import { parseListParams } from "@/domain/catalogue/query";
import { withParams, toSearchParams } from "@/lib/url";
import { FilterPanel } from "./FilterPanel";
import { ProductCard } from "./ProductCard";
import { VariantPicker } from "./VariantPicker";

const pub = (slug: string) => {
  const p = buildCatalogue().find((x) => x.slug === slug)!;
  return toPublicProduct({ ...p, id: "p1", seller: null, variants: p.variants.map((v, i) => ({ ...v, id: `v${i}`, status: "ACTIVE", priceOverridePaise: null })) } as ProductRow);
};

describe("url helpers", () => {
  it("keeps, replaces and removes params", () => {
    const sp = toSearchParams({ q: "linen", size: ["M", "L"], page: "3" });
    expect(sp.getAll("size")).toEqual(["M", "L"]);
    expect(withParams("/shop", sp, { page: undefined, sort: "price_asc" })).toBe("/shop?q=linen&size=M&size=L&sort=price_asc");
    expect(withParams("/shop", new URLSearchParams(), { page: undefined })).toBe("/shop");
  });
});

describe("ProductCard", () => {
  it("shows price, discount and demo flag", () => {
    const out = html(<ProductCard p={pub("oxford-formal-shirt")} />);
    expect(out).toContain("₹1,299");
    expect(out).toContain("28% off");
    expect(out).toContain("Demo product");
    expect(out).toContain('href="/product/oxford-formal-shirt"');
  });
});

describe("VariantPicker", () => {
  it("disables exactly the sold-out sizes for the default colour", () => {
    const p = pub("oxford-formal-shirt");
    const colour = [...new Set(p.variants.map((v) => v.colour))].find((c) => p.variants.some((v) => v.colour === c && v.inStock))!;
    const soldOut = p.variants.filter((v) => v.colour === colour && !v.inStock).length;
    const out = html(<VariantPicker product={p} />);
    expect(out.match(/disabled=""/g)?.length ?? 0).toBe(soldOut);
    expect(out).toContain("Select a size.");
  });
  it("is explicit when a product has no measurements", () => {
    const p = pub("pleated-chinos");
    const bare = { ...p, variants: p.variants.map((v) => ({ ...v, chestCm: null, shoulderCm: null, lengthCm: null })) };
    expect(html(<VariantPicker product={bare} />)).toContain("No measurements");
  });
  it("shows a dash for missing chest and shoulder data", () => {
    expect(html(<VariantPicker product={pub("pleated-chinos")} />)).toContain("<td class=\"pr-4\">–</td>");
  });
});

describe("FilterPanel", () => {
  it("reflects current filters", () => {
    const params = parseListParams(new URLSearchParams("brand=Tantu&minPrice=500"));
    const out = html(<FilterPanel basePath="/shop" params={params} showCategories facets={{ brands: ["Tantu", "Kora"], sizes: ["M"], colours: [] }} />);
    expect(out).toMatch(/value="Tantu"[^>]*checked|checked[^>]*value="Tantu"/);
    expect(out).toContain('value="500"');
  });
});
