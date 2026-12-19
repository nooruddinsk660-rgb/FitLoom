import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderActions } from "@/components/admin/OrderActions";
import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { allowedActions } from "@/domain/admin/orders";
import { money } from "@/domain/admin/product";
import { orderHeadline } from "@/domain/checkout/status";
import { formatWhen } from "@/domain/memory-controls/model";
import { getAdminOrder } from "@/server/admin-orders-read";

export const metadata: Metadata = { title: "Order" };

export default async function AdminOrder({ params }: { params: { id: string } }) {
  const o = await getAdminOrder(params.id);
  if (!o) notFound();
  const allowed = allowedActions({ status: o.status, fulfilment: o.fulfilment, hasPayment: o.payments.length > 0 });
  return (
    <div className="max-w-4xl">
      <Link href="/admin/orders" className="text-sm underline underline-offset-4">All orders</Link>
      <p className="mt-4 font-mono text-xs text-muted">{o.id}</p>
      <h1 className="mt-1 text-4xl">{orderHeadline(o.status, o.fulfilment)}</h1>
      <p className="mt-2 text-sm text-muted">Placed {formatWhen(o.createdAt)}{o.paidAt ? `, paid ${formatWhen(o.paidAt)}` : ""}. Payment status {o.status.toLowerCase().replace(/_/g, " ")}.</p>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <section aria-labelledby="cust-h"><h2 id="cust-h" className="text-xl">Customer</h2>
          <p className="mt-2 text-sm"><Link href={`/admin/customers/${o.customer.id}`} className="underline underline-offset-4">{o.customer.name ?? o.customer.email}</Link><br /><span className="text-muted">{o.customer.email}</span></p>
        </section>
        {o.address && <section aria-labelledby="addr-h"><h2 id="addr-h" className="text-xl">Delivery address</h2>
          <address className="mt-2 text-sm not-italic text-muted">{o.address.fullName}<br />{o.address.line1}{o.address.line2 ? `, ${o.address.line2}` : ""}<br />{o.address.city}, {o.address.state} {o.address.pincode}<br />{o.address.phone}</address></section>}
      </div>

      <ul className="mt-8 divide-y divide-line border-y border-line text-sm">
        {o.items.map((i) => <li key={i.id} className="flex justify-between gap-4 py-3"><span>{i.name}<br /><span className="text-muted">{i.brand}, {i.colour}, size {i.size}, quantity {i.qty}</span></span><span>{money(i.unitPricePaise * i.qty)}</span></li>)}
      </ul>
      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex justify-between text-muted"><dt>Tax included</dt><dd>{money(o.taxPaise)}</dd></div>
        {o.discountPaise > 0 && <div className="flex justify-between text-ok"><dt>Discount{o.couponCode ? ` (${o.couponCode})` : ""}</dt><dd>−{money(o.discountPaise)}</dd></div>}
        <div className="flex justify-between"><dt>Shipping</dt><dd>{o.shippingPaise === 0 ? "No charge" : money(o.shippingPaise)}</dd></div>
        <div className="flex justify-between border-t border-ink pt-2 text-base font-semibold"><dt>Total</dt><dd>{money(o.totalPaise)}</dd></div>
      </dl>

      {o.payments.length > 0 && <section className="mt-8" aria-labelledby="pay-h"><h2 id="pay-h" className="text-xl">Payments</h2>
        <ul className="mt-2 text-sm text-muted">{o.payments.map((p) => <li key={p.id}><span className="font-mono">{p.id}</span>, {money(p.amountPaise)}, {formatWhen(p.at)}</li>)}</ul></section>}
      {o.trackingNumber && <p className="mt-6 text-sm">Courier {o.carrier}, tracking <span className="font-mono">{o.trackingNumber}</span>{o.trackingUrl && <>. <a href={o.trackingUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Open tracking</a></>}</p>}

      <div className="mt-8"><OrderActions orderId={o.id} allowed={allowed} /></div>
      <section className="mt-8" aria-labelledby="hist-h"><h2 id="hist-h" className="text-xl">History</h2><OrderTimeline events={o.events} showInternal />{o.events.length === 0 && <p className="mt-2 text-sm text-muted">No events yet.</p>}</section>
    </div>
  );
}
