"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { colourHex } from "@/lib/colours";
import { inr } from "@/lib/cn";
import { MAX_QTY_PER_LINE, type CartLineView, type CartView, type LineStatus } from "@/domain/cart/pricing";

const NOTE: Record<LineStatus, (l: CartLineView) => string | null> = {
  ok: () => null, out_of_stock: () => "This size is sold out. Remove it to continue.", unavailable: () => "This item is no longer available. Remove it to continue.",
  insufficient: (l) => `Only ${l.available} left in this size. Lower the quantity to continue.`,
};

export function CartContents({ initial }: { initial: CartView }) {
  const router = useRouter();
  const [cart, setCart] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [codeMsg, setCodeMsg] = useState<string | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);

  async function call(id: string, init: RequestInit) {
    setBusy(id); setError(null);
    try {
      const res = await fetch(`/api/cart/items/${id}`, { ...init, headers: { "Content-Type": "application/json" } });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setError(data?.error ?? "Could not update your bag."); return; }
      setCart(data); router.refresh();
    } catch { setError("Network error. Try again."); } finally { setBusy(null); }
  }

  async function codeCall(method: "POST" | "DELETE") {
    setCodeBusy(true); setCodeMsg(null);
    try {
      const res = await fetch("/api/cart/coupon", { method, headers: { "Content-Type": "application/json" }, ...(method === "POST" && { body: JSON.stringify({ code }) }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setCodeMsg(data?.error ?? "Could not apply that code."); return; }
      setCart(data); setCode(""); router.refresh();
    } catch { setCodeMsg("Network error. Try again."); } finally { setCodeBusy(false); }
  }

  if (cart.lines.length === 0)
    return (
      <div className="border border-line bg-paper p-8">
        <p className="font-serif text-3xl">Your bag is empty.</p>
        <Link href="/shop" className="mt-4 inline-block underline underline-offset-4">Continue shopping</Link>
      </div>
    );

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_20rem]">
      <section aria-label="Items in your bag">
        <p role="alert" className="mb-4 text-sm text-danger">{error}</p>
        <ul className="divide-y divide-line border-y border-line">
          {cart.lines.map((l) => (
            <li key={l.id} className="flex gap-4 py-5" aria-busy={busy === l.id}>
              <Link href={`/product/${l.slug}`} className="block h-28 w-24 shrink-0" aria-label={l.name}>
                {l.image ? <img src={l.image} alt="" className="h-28 w-24 object-cover" /> : <div aria-hidden style={{ backgroundColor: colourHex(l.colour) }} className="h-28 w-24" />}
              </Link>
              <div className="flex-1 text-sm">
                <p className="text-muted">{l.brand}</p>
                <Link href={`/product/${l.slug}`} className="font-serif text-xl hover:underline">{l.name}</Link>
                <p className="mt-1 text-muted">{l.colour}, size {l.size}</p>
                {NOTE[l.status](l) && <p role="status" className="mt-2 text-danger">{NOTE[l.status](l)}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2">
                    <span className="text-muted">Qty</span>
                    <select value={l.qty} disabled={busy === l.id || l.status === "out_of_stock" || l.status === "unavailable"} aria-label={`Quantity for ${l.name}`}
                      onChange={(e) => call(l.id, { method: "PATCH", body: JSON.stringify({ qty: Number(e.target.value) }) })} className="h-9 border border-line bg-paper px-2">
                      {Array.from({ length: MAX_QTY_PER_LINE }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                  <button type="button" disabled={busy === l.id} onClick={() => call(l.id, { method: "DELETE" })} className="underline underline-offset-4" aria-label={`Remove ${l.name} from bag`}>Remove</button>
                </div>
              </div>
              <p className="text-sm font-medium">{inr(l.lineTotalPaise)}</p>
            </li>
          ))}
        </ul>
      </section>

      <aside aria-label="Order summary" className="h-fit border border-ink bg-paper p-5">
        <h2 className="text-2xl">Summary</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between"><dt>Subtotal, inclusive of tax</dt><dd className="font-medium">{inr(cart.subtotalPaise)}</dd></div>
          <div className="flex justify-between text-muted"><dt>Tax included</dt><dd>{inr(cart.taxIncludedPaise)}</dd></div>
          {cart.savingsPaise > 0 && <div className="flex justify-between text-ok"><dt>You save against MRP</dt><dd>{inr(cart.savingsPaise)}</dd></div>}
          {cart.coupon && <div className="flex justify-between text-ok"><dt>Discount ({cart.coupon.code})</dt><dd>−{inr(cart.coupon.discountPaise)}</dd></div>}
          {cart.coupon && <div className="flex justify-between border-t border-line pt-2 font-medium"><dt>Items after discount</dt><dd>{inr(cart.subtotalPaise - cart.coupon.discountPaise)}</dd></div>}
        </dl>
        <div className="mt-4 border-t border-line pt-4">
          {cart.coupon ? (
            <p className="flex items-center justify-between text-sm"><span>Code <strong>{cart.coupon.code}</strong> applied</span>
              <button type="button" onClick={() => codeCall("DELETE")} disabled={codeBusy} className="underline underline-offset-4 disabled:opacity-50">Remove</button></p>
          ) : (
            <div>
              <label htmlFor="coupon-code" className="block text-sm">Discount code</label>
              <div className="mt-1 flex gap-2">
                <input id="coupon-code" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && code.trim() && !codeBusy) { e.preventDefault(); void codeCall("POST"); } }}
                  autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={24} className="h-10 min-w-0 flex-1 border border-line bg-paper px-2 uppercase outline-none focus:border-ink" />
                <button type="button" onClick={() => codeCall("POST")} disabled={codeBusy || !code.trim()} className="h-10 border border-ink px-4 text-sm hover:bg-ink hover:text-paper disabled:pointer-events-none disabled:opacity-50">{codeBusy ? "Checking" : "Apply"}</button>
              </div>
            </div>
          )}
          <p role="status" aria-live="polite" className={`mt-2 text-xs ${codeMsg ? "text-danger" : "text-muted"}`}>{codeMsg ?? cart.couponNote ?? ""}</p>
        </div>
        <p className="mt-3 text-xs text-muted">Delivery and any shipping charge are confirmed at checkout. Prices and stock are checked again when you pay.</p>
        {cart.canCheckout
          ? <Link href="/checkout" className="mt-5 flex h-12 items-center justify-center bg-claret font-medium text-paper hover:bg-claret-dark">Proceed to checkout</Link>
          : <><button type="button" disabled className="mt-5 h-12 w-full bg-claret font-medium text-paper opacity-50">Proceed to checkout</button>
              <p className="mt-2 text-xs text-danger">Fix the items marked above to continue.</p></>}
      </aside>
    </div>
  );
}
