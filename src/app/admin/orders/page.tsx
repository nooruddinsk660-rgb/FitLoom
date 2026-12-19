import type { Metadata } from "next";
import Link from "next/link";
import { FULFILMENT, FULFILMENT_LABEL, ORDER_FILTERS, ORDER_FILTER_LABEL, OrderListQuery } from "@/domain/admin/orders";
import { money } from "@/domain/admin/product";
import { formatOrderDate } from "@/domain/orders/feedback";
import { orderHeadline } from "@/domain/checkout/status";
import { listAdminOrders } from "@/server/admin-orders-read";
import { toSearchParams, withParams, type RawParams } from "@/lib/url";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

export const metadata: Metadata = { title: "Orders" };

export default async function AdminOrders({ searchParams }: { searchParams: RawParams }) {
  const sp = toSearchParams(searchParams);
  const parsed = OrderListQuery.safeParse(Object.fromEntries(sp));
  const q = parsed.success ? parsed.data : OrderListQuery.parse({});
  const data = await listAdminOrders(q);
  const tab = (k: string, v: string, label: string, on: boolean) => <Link key={v} href={withParams("/admin/orders", sp, { [k]: v === "all" ? undefined : v, page: undefined })} aria-current={on ? "true" : undefined} className={on ? "font-semibold underline underline-offset-4" : "hover:underline"}>{label}</Link>;
  return (
    <div className="max-w-6xl">
      <h1 className="text-4xl">Orders</h1>
      <div className="mt-6 space-y-3 text-sm">
        <nav aria-label="Payment status" className="flex flex-wrap gap-4"><span className="text-muted">Status</span>{ORDER_FILTERS.map((s) => tab("status", s, ORDER_FILTER_LABEL[s], q.status === s))}</nav>
        <nav aria-label="Fulfilment" className="flex flex-wrap gap-4"><span className="text-muted">Fulfilment</span>{tab("fulfilment", "all", "All", q.fulfilment === "all")}{FULFILMENT.map((f) => tab("fulfilment", f, FULFILMENT_LABEL[f], q.fulfilment === f))}</nav>
        <form action="/admin/orders" method="get" role="search" className="flex gap-2 pt-1">
          {q.status !== "all" && <input type="hidden" name="status" value={q.status} />}{q.fulfilment !== "all" && <input type="hidden" name="fulfilment" value={q.fulfilment} />}
          <input name="q" defaultValue={q.q} type="search" aria-label="Search orders" placeholder="Order number, name or email" className="h-10 w-64 border border-line bg-paper px-3" />
          <button className="h-10 border border-ink px-4 hover:bg-ink hover:text-paper">Search</button>
        </form>
      </div>
      <p className="mt-4 text-sm text-muted" aria-live="polite">{data.total} orders</p>
      <ScrollRegion label="Orders" className="mt-2">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Orders</caption>
          <thead><tr className="border-b border-ink text-muted"><th className="py-2 pr-4 font-normal">Order</th><th className="pr-4 font-normal">Placed</th><th className="pr-4 font-normal">Customer</th><th className="pr-4 font-normal">Items</th><th className="pr-4 font-normal">Total</th><th className="font-normal">Status</th></tr></thead>
          <tbody className="divide-y divide-line">
            {data.items.map((o) => (
              <tr key={o.id}>
                <td className="py-3 pr-4"><Link href={`/admin/orders/${o.id}`} className="font-mono text-xs underline underline-offset-4">{o.id}</Link></td>
                <td className="pr-4">{formatOrderDate(o.createdAt)}</td><td className="pr-4">{o.customer}</td><td className="pr-4">{o.units}</td><td className="pr-4">{money(o.totalPaise)}</td>
                <td className={o.status === "REFUND_REQUIRED" ? "font-medium text-danger" : ""}>{orderHeadline(o.status, o.fulfilment)}</td>
              </tr>
            ))}
            {data.items.length === 0 && <tr><td colSpan={6} className="py-8 text-muted">No orders match.</td></tr>}
          </tbody>
        </table>
      </ScrollRegion>
      {data.pages > 1 && <nav aria-label="Pagination" className="mt-6 flex justify-between text-sm">{data.page > 1 ? <Link className="underline underline-offset-4" href={withParams("/admin/orders", sp, { page: String(data.page - 1) })}>Previous</Link> : <span />}<span className="text-muted">Page {data.page} of {data.pages}</span>{data.page < data.pages ? <Link className="underline underline-offset-4" href={withParams("/admin/orders", sp, { page: String(data.page + 1) })}>Next</Link> : <span />}</nav>}
    </div>
  );
}
