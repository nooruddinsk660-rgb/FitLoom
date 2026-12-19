import { recommendSize } from "@/domain/fit-engine/engine";
import { toProductFit, toPublicProduct, type ProductRow } from "@/domain/catalogue/mappers";
import { compareProducts, type CompareInput } from "@/domain/compare/engine";
import { fitConsensus } from "@/domain/reviews/model";
import { getProductRow } from "./catalogue";
import { loadFitContext } from "./fit-passport";
import { getReviewSummary } from "./reviews-read";

/** Everything the comparison page shows, from live data. Personal fit is computed only for a signed-in shopper. */
export async function buildComparison(slugs: string[], userId: string | null) {
  const found = await Promise.all(slugs.map((s) => getProductRow(s)));
  const rows = found.filter((r): r is ProductRow => !!r);
  const missing = slugs.filter((s) => !rows.some((r) => r.slug === s));
  const [ctx, summaries] = await Promise.all([userId ? loadFitContext(userId) : null, Promise.all(rows.map((r) => getReviewSummary(r.id)))]);
  const products = rows.map(toPublicProduct);
  const inputs: CompareInput[] = rows.map((r, i) => ({
    slug: r.slug, name: r.name, brand: r.brand, pricePaise: products[i].pricePaise, inStock: products[i].inStock, seller: products[i].seller,
    fit: ctx ? recommendSize({ ...ctx, product: toProductFit(r) }) : null, rating: { average: summaries[i].average, count: summaries[i].count },
  }));
  const consensus = summaries.map((s) => (s.fit ? fitConsensus(s.fit) : null));
  return { products, inputs, summaries, consensus, missing, signedIn: !!ctx, result: compareProducts(inputs) };
}
export type Comparison = Awaited<ReturnType<typeof buildComparison>>;
