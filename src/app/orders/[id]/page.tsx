import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FeedbackForm } from "@/components/orders/FeedbackForm";
import { Container } from "@/components/ui/Container";
import { fulfilmentCopy, orderHeadline, statusCopy } from "@/domain/checkout/status";
import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { canGiveFeedback, formatOrderDate } from "@/domain/orders/feedback";
import { inr } from "@/lib/cn";
import { getFeedbackByItem } from "@/server/feedback";
import { ReviewForm } from "@/components/reviews/ReviewForm";
import { defaultDisplayName } from "@/domain/reviews/model";
import { getMyReviews } from "@/server/reviews-read";
import { getOrderView } from "@/server/orders-read";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Order" };
export const dynamic = "force-dynamic";

export default async function OrderPage({ params }: { params: { id: string } }) {
  const session = await getSession(); // middleware guarantees a session
  const o = await getOrderView(session!.sub, params.id);
  if (!o) notFound();
  const feedback = canGiveFeedback(o.status, o.fulfilmentStatus) ? await getFeedbackByItem(session!.sub, o.id) : {};
  const reviews = canGiveFeedback(o.status, o.fulfilmentStatus) ? await getMyReviews(session!.sub, o.id) : {};
  const copy = statusCopy(o.status);
  return (
    <Container className="max-w-2xl py-12 md:py-16">
      <Link href="/orders" className="text-sm underline underline-offset-4">All orders</Link>
      <p className="mt-6 text-sm text-muted">Order {o.id}, placed {formatOrderDate(o.createdAt)}</p>
      <h1 className="mt-2 text-4xl md:text-5xl">{orderHeadline(o.status, o.fulfilmentStatus)}</h1>
      <p className="mt-3 max-w-prose text-muted">{o.status === "PAID" ? fulfilmentCopy(o.fulfilmentStatus) : copy.body}</p>
      {o.trackingNumber && (
        <p className="mt-4 text-sm">Courier: {o.carrier}. Tracking number: <span className="font-mono">{o.trackingNumber}</span>{o.trackingUrl && <>. <a href={o.trackingUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Track your parcel</a></>}</p>
      )}
      <OrderTimeline events={o.events} />
      <ul className="mt-10 divide-y divide-line border-y border-line">
        {o.items.map((i) => (
          <li key={i.id} className="py-4">
            <div className="flex justify-between gap-4 text-sm">
              <span><Link className="font-serif text-xl hover:underline" href={`/product/${i.slug}`}>{i.name}</Link><br /><span className="text-muted">{i.brand}, {i.colour}, size {i.size}, quantity {i.qty}</span></span>
              <span className="font-medium">{inr(i.unitPricePaise * i.qty)}</span>
            </div>
            {canGiveFeedback(o.status, o.fulfilmentStatus) && <FeedbackForm orderId={o.id} itemId={i.id} initial={feedback[i.id]} />}
            {canGiveFeedback(o.status, o.fulfilmentStatus) && <ReviewForm orderId={o.id} itemId={i.id} initial={reviews[i.id] ?? null} defaultName={defaultDisplayName(session!.name)} />}
          </li>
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
    </Container>
  );
}
