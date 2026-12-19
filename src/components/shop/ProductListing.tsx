import Link from "next/link";
import { parseListParams, type ListParams } from "@/domain/catalogue/query";
import { getFacets, listProducts } from "@/server/catalogue";
import { getRatingMap } from "@/server/reviews-read";
import { toSearchParams, withParams, type RawParams } from "@/lib/url";
import { FilterPanel } from "./FilterPanel";
import { Pagination } from "./Pagination";
import { ProductCard } from "./ProductCard";

const SORTS = [["new", "Newest"], ["price_asc", "Price, low to high"], ["price_desc", "Price, high to low"]] as const;

export async function ProductListing({ basePath, searchParams, fixedCategory }: { basePath: string; searchParams: RawParams; fixedCategory?: string }) {
  const sp = toSearchParams(searchParams);
  if (fixedCategory) sp.set("category", fixedCategory);
  let params: ListParams;
  try { params = parseListParams(sp); } catch { params = parseListParams(new URLSearchParams(fixedCategory ? { category: fixedCategory } : {})); }
  const [data, facets] = await Promise.all([listProducts(params), getFacets()]);
  const ratings = await getRatingMap(data.items.map((p) => p.id)).catch(() => ({} as Record<string, { average: number; count: number }>)); // reviews failing must not break browsing

  return (
    <div className="grid gap-10 md:grid-cols-[14rem_1fr]">
      <aside><FilterPanel basePath={basePath} params={params} facets={facets} showCategories={!fixedCategory} /></aside>
      <section aria-label="Products">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
          <p className="text-sm text-muted" aria-live="polite">{data.total} {data.total === 1 ? "product" : "products"}</p>
          <nav aria-label="Sort" className="flex flex-wrap gap-4 text-sm">
            {SORTS.map(([v, label]) => (
              <Link key={v} href={withParams(basePath, sp, { sort: v === "new" ? undefined : v, page: undefined })}
                aria-current={params.sort === v ? "true" : undefined} className={params.sort === v ? "font-semibold underline underline-offset-4" : "hover:underline"}>{label}</Link>
            ))}
          </nav>
        </div>
        {data.items.length === 0 ? (
          <div className="border border-line bg-paper p-8">
            <p className="font-serif text-2xl">Nothing matches these filters.</p>
            <Link href={basePath} className="mt-3 inline-block underline underline-offset-4">Clear all filters</Link>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3">
            {data.items.map((p) => <li key={p.id}><ProductCard p={p} rating={ratings[p.id]} heading="h2" /></li>)}
          </ul>
        )}
        <Pagination basePath={basePath} sp={sp} page={data.page} totalPages={data.totalPages} />
      </section>
    </div>
  );
}
