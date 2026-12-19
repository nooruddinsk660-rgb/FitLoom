import type { Metadata } from "next";
import Link from "next/link";
import { CustomerListQuery } from "@/domain/admin/orders";
import { money } from "@/domain/admin/product";
import { formatOrderDate } from "@/domain/orders/feedback";
import { listCustomers } from "@/server/admin-customers";
import { toSearchParams, withParams, type RawParams } from "@/lib/url";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

export const metadata: Metadata = { title: "Customers" };

export default async function AdminCustomers({ searchParams }: { searchParams: RawParams }) {
  const sp = toSearchParams(searchParams);
  const parsed = CustomerListQuery.safeParse(Object.fromEntries(sp));
  const q = parsed.success ? parsed.data : CustomerListQuery.parse({});
  const data = await listCustomers(q);
  return (
    <div className="max-w-5xl">
      <h1 className="text-4xl">Customers</h1>
      <p className="mt-2 max-w-prose text-sm text-muted">Contact details and orders only. Fit Passports, measurements and shopping memory are private to each customer and are never shown here.</p>
      <div className="mt-6 flex flex-wrap items-center gap-6 text-sm">
        <nav aria-label="Sort" className="flex gap-4">{([["recent", "Newest"], ["spend", "Top spenders"]] as const).map(([v, l]) => <Link key={v} href={withParams("/admin/customers", sp, { sort: v === "recent" ? undefined : v, page: undefined })} aria-current={q.sort === v ? "true" : undefined} className={q.sort === v ? "font-semibold underline underline-offset-4" : "hover:underline"}>{l}</Link>)}</nav>
        <form action="/admin/customers" method="get" role="search" className="flex gap-2">
          {q.sort !== "recent" && <input type="hidden" name="sort" value={q.sort} />}
          <input name="q" defaultValue={q.q} type="search" aria-label="Search customers" placeholder="Name or email" className="h-10 w-56 border border-line bg-paper px-3" />
          <button className="h-10 border border-ink px-4 hover:bg-ink hover:text-paper">Search</button>
        </form>
      </div>
      <p className="mt-4 text-sm text-muted" aria-live="polite">{data.total} {data.total === 1 ? "customer" : "customers"}</p>
      <ScrollRegion label="Customers" className="mt-2"><table className="w-full min-w-[36rem] text-left text-sm"><caption className="sr-only">Customers</caption>
        <thead><tr className="border-b border-ink text-muted"><th className="py-2 pr-4 font-normal">Customer</th><th className="pr-4 font-normal">Joined</th><th className="pr-4 font-normal">Paid orders</th><th className="font-normal">Spent</th></tr></thead>
        <tbody className="divide-y divide-line">
          {data.items.map((c) => <tr key={c.id}><td className="py-3 pr-4"><Link href={`/admin/customers/${c.id}`} className="underline underline-offset-4">{c.name ?? c.email}</Link>{c.role === "ADMIN" && <span className="ml-2 text-xs text-claret">Admin</span>}<br /><span className="text-xs text-muted">{c.email}</span></td><td className="pr-4">{formatOrderDate(c.joined)}</td><td className="pr-4">{c.orders}</td><td>{money(c.spendPaise)}</td></tr>)}
          {data.items.length === 0 && <tr><td colSpan={4} className="py-8 text-muted">No customers match.</td></tr>}
        </tbody></table></ScrollRegion>
      {data.pages > 1 && <nav aria-label="Pagination" className="mt-6 flex justify-between text-sm">{data.page > 1 ? <Link className="underline underline-offset-4" href={withParams("/admin/customers", sp, { page: String(data.page - 1) })}>Previous</Link> : <span />}<span className="text-muted">Page {data.page} of {data.pages}</span>{data.page < data.pages ? <Link className="underline underline-offset-4" href={withParams("/admin/customers", sp, { page: String(data.page + 1) })}>Next</Link> : <span />}</nav>}
    </div>
  );
}
