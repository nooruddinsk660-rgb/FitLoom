"use client";
import Link from "next/link";
import { useState } from "react";
import { LOW_STOCK } from "@/domain/admin/product";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

interface Item { id: string; sku: string; size: string; colour: string; stock: number; product: { id: string; name: string; brand: string; status: string } }
type Change = { mode: "set"; value: number } | { mode: "adjust"; value: number };

export function InventoryTable({ items, lowAt = LOW_STOCK }: { items: Item[]; lowAt?: number }) {
  const [rows, setRows] = useState(items);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string | undefined>>({});

  async function apply(id: string, change: Change) {
    setBusy(id); setErr((e) => ({ ...e, [id]: undefined }));
    try {
      const res = await fetch(`/api/admin/variants/${id}/stock`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setErr((e) => ({ ...e, [id]: data?.error ?? "Could not change stock." })); return; }
      setRows((r) => r.map((x) => (x.id === id ? { ...x, stock: change.mode === "set" ? change.value : x.stock + change.value } : x)));
      setDraft((d) => { const { [id]: _drop, ...rest } = d; return rest; });
    } catch { setErr((e) => ({ ...e, [id]: "Network error." })); } finally { setBusy(null); }
  }

  if (rows.length === 0) return <p className="border border-line bg-paper p-6 text-sm text-muted">No variants match.</p>;
  return (
    <ScrollRegion label="Inventory">
      <table className="w-full min-w-[42rem] text-left text-sm">
        <caption className="sr-only">Inventory</caption>
        <thead><tr className="border-b border-ink text-muted"><th className="py-2 pr-4 font-normal">Product</th><th className="pr-4 font-normal">Variant</th><th className="pr-4 font-normal">SKU</th><th className="pr-4 font-normal">Stock</th><th className="font-normal">Change</th></tr></thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => {
            const n = draft[r.id];
            return (
              <tr key={r.id} aria-busy={busy === r.id}>
                <td className="py-3 pr-4"><Link href={`/admin/products/${r.product.id}`} className="hover:underline">{r.product.name}</Link><br /><span className="text-xs text-muted">{r.product.brand}{r.product.status !== "ACTIVE" ? `, ${r.product.status.toLowerCase()}` : ""}</span></td>
                <td className="pr-4">{r.size}, {r.colour}</td><td className="pr-4 font-mono text-xs">{r.sku}</td>
                <td className="pr-4"><span className={r.stock === 0 ? "font-medium text-danger" : r.stock <= lowAt ? "font-medium text-warn" : ""}>{r.stock}</span>{r.stock === 0 && <span className="ml-2 text-xs text-danger">Out</span>}{r.stock > 0 && r.stock <= LOW_STOCK && <span className="ml-2 text-xs text-warn">Low</span>}</td>
                <td>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" aria-label={`Remove one from ${r.sku}`} disabled={busy === r.id || r.stock === 0} onClick={() => apply(r.id, { mode: "adjust", value: -1 })} className="h-9 w-9 border border-line hover:border-ink disabled:opacity-40">-</button>
                    <button type="button" aria-label={`Add one to ${r.sku}`} disabled={busy === r.id} onClick={() => apply(r.id, { mode: "adjust", value: 1 })} className="h-9 w-9 border border-line hover:border-ink disabled:opacity-40">+</button>
                    <input type="number" min={0} aria-label={`Set stock for ${r.sku}`} value={n ?? ""} placeholder="Set" onChange={(e) => setDraft((d) => ({ ...d, [r.id]: e.target.value }))} className="h-9 w-20 border border-line bg-paper px-2" />
                    <button type="button" disabled={busy === r.id || n === undefined || n === "" || !Number.isInteger(Number(n)) || Number(n) < 0} onClick={() => apply(r.id, { mode: "set", value: Number(n) })} className="h-9 border border-ink px-3 hover:bg-ink hover:text-paper disabled:opacity-40">Set</button>
                  </div>
                  {err[r.id] && <p role="alert" className="mt-1 text-xs text-danger">{err[r.id]}</p>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </ScrollRegion>
  );
}
