import type { Metadata } from "next";
import Link from "next/link";
import { InventoryTable } from "@/components/admin/InventoryTable";
import { INVENTORY_FILTERS, InventoryQuery } from "@/domain/admin/product";
import { getLowStockThreshold } from "@/server/settings";
import { listInventory } from "@/server/admin-read";
import { toSearchParams, withParams, type RawParams } from "@/lib/url";

export const metadata: Metadata = { title: "Inventory" };

export default async function AdminInventory({ searchParams }: { searchParams: RawParams }) {
  const sp = toSearchParams(searchParams);
  const parsed = InventoryQuery.safeParse(Object.fromEntries(sp));
  const q = parsed.success ? parsed.data : InventoryQuery.parse({});
  const [data, lowAt] = await Promise.all([listInventory(q), getLowStockThreshold()]);
  const LABEL = { all: "All variants", low: `Low (${lowAt} or fewer)`, out: "Out of stock" } as const;
  return (
    <div className="max-w-5xl">
      <h1 className="text-4xl">Inventory</h1>
      <p className="mt-2 max-w-prose text-sm text-muted">Stock shown is what can be sold right now. Items held by a shopper who is paying are already taken out of it.</p>
      <div className="mt-6 flex flex-wrap items-center gap-6">
        <nav aria-label="Filter" className="flex gap-4 text-sm">{INVENTORY_FILTERS.map((f) => <Link key={f} href={withParams("/admin/inventory", sp, { filter: f === "all" ? undefined : f, page: undefined })} aria-current={q.filter === f ? "true" : undefined} className={q.filter === f ? "font-semibold underline underline-offset-4" : "hover:underline"}>{LABEL[f]}</Link>)}</nav>
        <form action="/admin/inventory" method="get" role="search" className="flex gap-2">
          {q.filter !== "all" && <input type="hidden" name="filter" value={q.filter} />}
          <input name="q" defaultValue={q.q} type="search" aria-label="Search inventory" placeholder="SKU or product" className="h-10 w-48 border border-line bg-paper px-3" />
          <button className="h-10 border border-ink px-4 text-sm hover:bg-ink hover:text-paper">Search</button>
        </form>
      </div>
      <p className="mt-4 text-sm text-muted" aria-live="polite">{data.total} variants</p>
      <div className="mt-2"><InventoryTable items={data.items} lowAt={lowAt} /></div>
      {data.pages > 1 && <nav aria-label="Pagination" className="mt-6 flex justify-between text-sm">{data.page > 1 ? <Link className="underline underline-offset-4" href={withParams("/admin/inventory", sp, { page: String(data.page - 1) })}>Previous</Link> : <span />}<span className="text-muted">Page {data.page} of {data.pages}</span>{data.page < data.pages ? <Link className="underline underline-offset-4" href={withParams("/admin/inventory", sp, { page: String(data.page + 1) })}>Next</Link> : <span />}</nav>}
    </div>
  );
}
