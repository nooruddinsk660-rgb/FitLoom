import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { orderHeadline } from "@/domain/checkout/status";
import { formatOrderDate, summariseOrder } from "@/domain/orders/feedback";
import { inr } from "@/lib/cn";
import { listOrders } from "@/server/orders-read";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Your orders" };
export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const session = await getSession(); // middleware guarantees a session
  const orders = await listOrders(session!.sub);
  return (
    <Container className="max-w-3xl py-12 md:py-16">
      <h1 className="mb-10 text-4xl md:text-5xl">Your orders</h1>
      {orders.length === 0 ? (
        <div className="border border-line bg-paper p-8">
          <p className="font-serif text-3xl">No orders yet.</p>
          <Link href="/shop" className="mt-4 inline-block underline underline-offset-4">Browse the collection</Link>
        </div>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="flex items-start justify-between gap-4 py-5 hover:bg-ink/5">
                <div>
                  <p className="font-serif text-xl">{summariseOrder(o.items)}</p>
                  <p className="mt-1 text-sm text-muted">{formatOrderDate(o.createdAt)}, {orderHeadline(o.status, o.fulfilmentStatus)}</p>
                </div>
                <p className="text-sm font-medium">{inr(o.totalPaise)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
