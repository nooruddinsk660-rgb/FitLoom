import type { Metadata } from "next";
import Link from "next/link";
import { ProductListQuery, money } from "@/domain/admin/product";
import { listAdminProducts } from "@/server/admin-read";
import { withParams, toSearchParams, type RawParams } from "@/lib/url";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

export const metadata: Metadata = { title: "Products" };
const TABS = [["all", "All"], ["ACTIVE", "Active"], ["DRAFT", "Drafts"], ["ARCHIVED", "Archived"]] as const;

export default async function AdminProducts({ searchParams }: { searchParams: RawParams }) {
  const sp = toSearchParams(searchParams);
  const parsed = ProductListQuery.safeParse(Object.fromEntries(sp));
  const q = parsed.success ? parsed.data : ProductListQuery.parse({});
  const data = await listAdminProducts(q);
  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-4xl">Products</h1><Link href="/admin/products/new" className="inline-flex h-11 items-center bg-claret px-6 font-medium text-paper hover:bg-claret-dark">New product</Link></div>
      <div className="mt-6 flex flex-wrap items-center gap-6">
        <nav aria-label="Status" className="flex gap-4 text-sm">{TABS.map(([v, l]) => <Link key={v} href={withParams("/admin/products", sp, { status: v === "all" ? undefined : v, page: undefined })} aria-current={q.status === v ? "true" : undefined} className={q.status === v ? "font-semibold underline underline-offset-4" : "hover:underline"}>{l}</Link>)}</nav>
        <form action="/admin/products" method="get" role="search" className="flex gap-2">
          {q.status !== "all" && <input type="hidden" name="status" value={q.status} />}
          <input name="q" defaultValue={q.q} type="search" aria-label="Search products" placeholder="Name, brand or address" className="h-10 w-56 border border-line bg-paper px-3" />
          <button className="h-10 border border-ink px-4 text-sm hover:bg-ink hover:text-paper">Search</button>
        </form>
      </div>
      <ScrollRegion label="Products" className="mt-6">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Products</caption>
          <thead><tr className="border-b border-ink text-muted"><th className="py-2 pr-4 font-normal">Product</th><th className="pr-4 font-normal">Status</th><th className="pr-4 font-normal">Price</th><th className="pr-4 font-normal">Variants</th><th className="pr-4 font-normal">In stock</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody className="divide-y divide-line">
            {data.items.map((p) => (
              <tr key={p.id}>
                <td className="py-3 pr-4"><span className="font-medium">{p.name}</span>{p.isDemo && <span className="ml-2 text-xs text-muted">Demo</span>}<br /><span className="text-xs text-muted">{p.brand}, /{p.slug}</span></td>
                <td className="pr-4">{p.status.charAt(0) + p.status.slice(1).toLowerCase()}</td><td className="pr-4">{money(p.pricePaise)}</td><td className="pr-4">{p.variantCount}</td>
                <td className={`pr-4 ${p.stock === 0 ? "text-danger" : ""}`}>{p.stock}</td><td className="text-right"><Link href={`/admin/products/${p.id}`} className="underline underline-offset-4">Edit</Link></td>
              </tr>
            ))}
            {data.items.length === 0 && <tr><td colSpan={6} className="py-8 text-muted">No products match.</td></tr>}
          </tbody>
        </table>
      </ScrollRegion>
      {data.pages > 1 && <nav aria-label="Pagination" className="mt-6 flex justify-between text-sm">{data.page > 1 ? <Link className="underline underline-offset-4" href={withParams("/admin/products", sp, { page: String(data.page - 1) })}>Previous</Link> : <span />}<span className="text-muted">Page {data.page} of {data.pages}</span>{data.page < data.pages ? <Link className="underline underline-offset-4" href={withParams("/admin/products", sp, { page: String(data.page + 1) })}>Next</Link> : <span />}</nav>}
    </div>
  );
}
