"use client";
import Link from "next/link";
import { useState } from "react";
import { StarRating } from "@/components/reviews/StarRating";
import { formatOrderDate } from "@/domain/orders/feedback";

interface Item { id: string; product: { name: string; slug: string }; rating: number; title: string | null; body: string | null; displayName: string; flags: string[]; reports: number; createdAt: string }

export function ReviewQueue({ status, items }: { status: "PENDING" | "APPROVED" | "REJECTED"; items: Item[] }) {
  const [rows, setRows] = useState(items);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function decide(id: string, next: "APPROVED" | "REJECTED") {
    setBusy(id); setErr(null);
    const res = await fetch(`/api/admin/reviews/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next }) }).catch(() => null);
    if (res?.ok) setRows((r) => r.filter((x) => x.id !== id)); else setErr((await res?.json().catch(() => null))?.error ?? "Could not update that review.");
    setBusy(null);
  }

  if (rows.length === 0) return <p className="border border-line bg-paper p-6 text-sm text-muted">{status === "PENDING" ? "Nothing is waiting for approval." : "Nothing here."}</p>;
  return (
    <div>
      <p role="alert" className="mb-3 text-sm text-danger">{err}</p>
      <ul className="divide-y divide-line border-y border-line">
        {rows.map((r) => (
          <li key={r.id} className="py-5" aria-busy={busy === r.id}>
            <div className="flex flex-wrap items-center gap-3"><StarRating value={r.rating} /><Link href={`/product/${r.product.slug}`} className="text-sm underline underline-offset-4">{r.product.name}</Link></div>
            {r.title && <p className="mt-2 font-serif text-xl">{r.title}</p>}
            {r.body && <p className="mt-1 max-w-prose whitespace-pre-line text-sm">{r.body}</p>}
            <p className="mt-2 text-xs text-muted">{r.displayName}, {formatOrderDate(r.createdAt)}</p>
            {(r.flags.length > 0 || r.reports > 0) && <p className="mt-2 text-xs text-warn">{r.flags.length > 0 && `Held because it ${r.flags.join(", ")}. `}{r.reports > 0 && `${r.reports} shopper report${r.reports === 1 ? "" : "s"}.`}</p>}
            <div className="mt-3 flex gap-3 text-sm">
              {status !== "APPROVED" && <button type="button" disabled={busy === r.id} onClick={() => decide(r.id, "APPROVED")} className="h-9 bg-claret px-4 text-paper hover:bg-claret-dark disabled:opacity-50">Approve</button>}
              {status !== "REJECTED" && <button type="button" disabled={busy === r.id} onClick={() => decide(r.id, "REJECTED")} className="h-9 border border-ink px-4 hover:bg-ink hover:text-paper disabled:opacity-50">{status === "APPROVED" ? "Unpublish" : "Reject"}</button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
