import Link from "next/link";
import { money } from "@/domain/admin/product";
import { formatWhen } from "@/domain/memory-controls/model";
import { listAdminActions } from "@/server/admin-audit";
import { getDashboard } from "@/server/admin-read";

const Tile = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <div className="bg-paper p-4"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 font-serif text-3xl">{value}</dd>{sub && <dd className="text-xs text-muted">{sub}</dd>}</div>
);

export default async function AdminDashboard() {
  const [d, actions] = await Promise.all([getDashboard(), listAdminActions(12)]);
  const attention = [
    d.toShip > 0 && { text: `${d.toShip} paid order${d.toShip === 1 ? "" : "s"} waiting to be shipped.`, href: "/admin/orders?status=PAID&fulfilment=PROCESSING" },
    d.refundsNeeded > 0 && { text: `${d.refundsNeeded} order${d.refundsNeeded === 1 ? "" : "s"} need a refund.`, href: "/admin/orders?status=REFUND_REQUIRED" },
    d.pendingReviews > 0 && { text: `${d.pendingReviews} review${d.pendingReviews === 1 ? "" : "s"} waiting for approval.`, href: "/admin/reviews" },
    d.outOfStock > 0 && { text: `${d.outOfStock} active variant${d.outOfStock === 1 ? " is" : "s are"} out of stock.`, href: "/admin/inventory?filter=out" },
    d.lowStock > 0 && { text: `${d.lowStock} active variant${d.lowStock === 1 ? " is" : "s are"} running low.`, href: "/admin/inventory?filter=low" },
  ].filter(Boolean) as { text: string; href: string | null }[];
  return (
    <div className="max-w-5xl">
      <h1 className="text-4xl">Dashboard</h1>
      <dl className="mt-8 grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
        <Tile label="Revenue, last 7 days" value={money(d.sales7.revenuePaise)} sub={`${d.sales7.orders} paid orders`} />
        <Tile label="Revenue, last 30 days" value={money(d.sales30.revenuePaise)} sub={`${d.sales30.orders} paid orders`} />
        <Tile label="Customers" value={String(d.customers)} sub={`${d.newCustomers} new this week`} />
        <Tile label="Awaiting payment" value={String(d.awaitingPayment)} sub="stock held for 15 minutes" />
      </dl>
      <section aria-labelledby="att" className="mt-12">
        <h2 id="att" className="text-2xl">Needs attention</h2>
        {attention.length === 0 ? <p className="mt-3 text-sm text-muted">Nothing needs attention.</p> : (
          <ul className="mt-3 divide-y divide-line border-y border-line text-sm">
            {attention.map((a) => <li key={a.text} className="py-3">{a.href ? <Link href={a.href} className="underline underline-offset-4">{a.text}</Link> : a.text}</li>)}
          </ul>
        )}
        {d.refundOrders.length > 0 && <p className="mt-3 text-xs text-muted">Refund needed: {d.refundOrders.map((o) => `${o.id} (${money(o.totalPaise)})`).join(", ")}</p>}
        {d.lowItems.length > 0 && <ul className="mt-3 text-xs text-muted">{d.lowItems.map((i) => <li key={i.id}>{i.product.name}, {i.size}, {i.colour}: {i.stock} left</li>)}</ul>}
      </section>
      <section aria-labelledby="act" className="mt-12">
        <h2 id="act" className="text-2xl">Recent admin activity</h2>
        {actions.length === 0 ? <p className="mt-3 text-sm text-muted">No changes yet.</p> : (
          <ol className="mt-3 divide-y divide-line border-y border-line text-sm">
            {actions.map((a) => <li key={a.id} className="flex flex-wrap justify-between gap-2 py-3"><span><span className="font-medium">{a.action}</span> {a.summary}<span className="text-muted"> by {a.who}</span></span><time dateTime={a.at} className="text-muted">{formatWhen(a.at)}</time></li>)}
          </ol>
        )}
      </section>
    </div>
  );
}
