import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RoleControl } from "@/components/admin/RoleControl";
import { money } from "@/domain/admin/product";
import { orderHeadline } from "@/domain/checkout/status";
import { formatOrderDate } from "@/domain/orders/feedback";
import { requireAdminPage } from "@/server/admin-guard";
import { getCustomer } from "@/server/admin-customers";

export const metadata: Metadata = { title: "Customer" };

export default async function AdminCustomer({ params }: { params: { id: string } }) {
  const [me, c] = await Promise.all([requireAdminPage(), getCustomer(params.id)]);
  if (!c) notFound();
  return (
    <div className="max-w-4xl">
      <Link href="/admin/customers" className="text-sm underline underline-offset-4">All customers</Link>
      <h1 className="mt-4 text-4xl">{c.name ?? c.email}</h1>
      <p className="mt-2 text-sm text-muted">{c.email}, joined {formatOrderDate(c.joined)}</p>
      <dl className="mt-8 grid grid-cols-3 gap-px border border-line bg-line">
        <div className="bg-paper p-4"><dt className="text-xs text-muted">Lifetime spend</dt><dd className="mt-1 font-serif text-2xl">{money(c.spendPaise)}</dd></div>
        <div className="bg-paper p-4"><dt className="text-xs text-muted">Orders</dt><dd className="mt-1 font-serif text-2xl">{c.orders.length}</dd></div>
        <div className="bg-paper p-4"><dt className="text-xs text-muted">Reviews written</dt><dd className="mt-1 font-serif text-2xl">{c.reviews}</dd></div>
      </dl>
      <section className="mt-8" aria-labelledby="role-h"><h2 id="role-h" className="mb-3 text-xl">Access</h2><RoleControl userId={c.id} role={c.role} isSelf={me.id === c.id} /></section>
      <section className="mt-10" aria-labelledby="ord-h"><h2 id="ord-h" className="text-xl">Orders</h2>
        {c.orders.length === 0 ? <p className="mt-2 text-sm text-muted">No orders yet.</p> : (
          <ul className="mt-2 divide-y divide-line border-y border-line text-sm">{c.orders.map((o) => <li key={o.id} className="flex justify-between gap-4 py-3"><Link href={`/admin/orders/${o.id}`} className="underline underline-offset-4">{formatOrderDate(o.createdAt)}, {orderHeadline(o.status, o.fulfilment)}</Link><span>{money(o.totalPaise)}</span></li>)}</ul>
        )}
      </section>
      <p className="mt-10 max-w-prose text-xs text-muted">Fit Passport, measurements and shopping memory belong to the customer and are not visible to admins.</p>
    </div>
  );
}
