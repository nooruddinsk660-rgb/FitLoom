import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { statusCopy } from "@/domain/checkout/status";
import { inr } from "@/lib/cn";
import { getOrderView } from "@/server/orders-read";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Order confirmation" };
export const dynamic = "force-dynamic";

export default async function OrderConfirmation({ params }: { params: { id: string } }) {
  const session = await getSession(); // middleware guarantees a session
  const o = await getOrderView(session!.sub, params.id);
  if (!o) notFound();
  const copy = statusCopy(o.status);
  return (
    <Container className="max-w-2xl py-12 md:py-16">
      <p className="text-sm text-muted">Order {o.id}</p>
      <h1 className="mt-2 text-4xl md:text-5xl">{copy.title}</h1>
      <p className="mt-4 max-w-prose text-muted" role="status">{copy.body}</p>
      <ul className="mt-10 divide-y divide-line border-y border-line text-sm">
        {o.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-4 py-3"><span><Link className="hover:underline" href={`/product/${i.slug}`}>{i.name}</Link>, {i.colour}, size {i.size} x {i.qty}</span><span>{inr(i.unitPricePaise * i.qty)}</span></li>
        ))}
      </ul>
      <dl className="mt-4 space-y-1 text-sm">
        <div className="flex justify-between text-muted"><dt>Tax included</dt><dd>{inr(o.taxPaise)}</dd></div>
        {o.discountPaise > 0 && <div className="flex justify-between text-ok"><dt>Discount{o.couponCode ? ` (${o.couponCode})` : ""}</dt><dd>−{inr(o.discountPaise)}</dd></div>}
        <div className="flex justify-between"><dt>Shipping</dt><dd>{o.shippingPaise === 0 ? "No charge" : inr(o.shippingPaise)}</dd></div>
        <div className="flex justify-between border-t border-ink pt-2 text-base font-semibold"><dt>Total</dt><dd>{inr(o.totalPaise)}</dd></div>
      </dl>
      {o.address && (
        <section className="mt-10 text-sm" aria-label="Delivery address">
          <h2 className="text-xl">Delivering to</h2>
          <address className="mt-2 not-italic text-muted">{o.address.fullName}<br />{o.address.line1}{o.address.line2 ? `, ${o.address.line2}` : ""}<br />{o.address.city}, {o.address.state} {o.address.pincode}<br />{o.address.phone}</address>
        </section>
      )}
      <p className="mt-10 flex flex-wrap gap-6 text-sm"><Link href={`/orders/${o.id}`} className="underline underline-offset-4">View order</Link><Link href="/shop" className="underline underline-offset-4">Continue shopping</Link></p>
    </Container>
  );
}
