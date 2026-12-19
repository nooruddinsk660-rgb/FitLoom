"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { inr } from "@/lib/cn";
import { STATES, type AddressInput } from "@/domain/checkout/address";
import type { CartView } from "@/domain/cart/pricing";
import type { Totals } from "@/domain/checkout/totals";

const input = "mt-1 h-11 w-full border border-line bg-paper px-3 outline-none focus:border-ink";
declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => { open(): void; on(e: string, cb: (r: any) => void): void } } }

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.async = true;
    s.onload = () => resolve(true); s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}
const post = (url: string, body: unknown) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export function CheckoutForm({ cart, totals, defaults }: { cart: CartView; totals: Totals; defaults: AddressInput | null }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const settled = useRef(false);

  async function pay(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg(null); setPending(true); settled.current = false;
    const f = new FormData(e.currentTarget);
    const address = Object.fromEntries(["fullName", "phone", "line1", "line2", "city", "state", "pincode"].map((k) => [k, String(f.get(k) ?? "")]));
    try {
      const res = await post("/api/checkout", { ...address, expectedTotalPaise: totals.totalPaise });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setMsg(data?.error ?? "Could not start checkout."); setPending(false);
        if (res.status === 409) router.refresh(); // the bag, a code or the total changed: show what is true now
        return;
      }
      if (!(await loadRazorpay()) || !window.Razorpay) {
        await post("/api/checkout/cancel", { orderId: data.orderId });
        setMsg("Could not load the payment window. Check your connection and try again."); setPending(false); return;
      }
      const rzp = new window.Razorpay({
        key: data.keyId, amount: data.amountPaise, currency: data.currency, order_id: data.razorpayOrderId, name: "FitLoom", description: "Your FitLoom order",
        prefill: data.prefill, theme: { color: "#5E1A2B" },
        handler: async (r: Record<string, string>) => {
          settled.current = true;
          const v = await post("/api/checkout/verify", { razorpay_order_id: r.razorpay_order_id, razorpay_payment_id: r.razorpay_payment_id, razorpay_signature: r.razorpay_signature }).catch(() => null);
          if (!v?.ok) sessionStorage.setItem("fl_verify_pending", "1"); // the webhook will still confirm it
          router.push(`/order-confirmation/${data.orderId}`);
        },
        modal: { ondismiss: async () => {
          if (settled.current) return;
          await post("/api/checkout/cancel", { orderId: data.orderId }).catch(() => null);
          setMsg("Payment was cancelled. Your bag is unchanged."); setPending(false);
        } },
      });
      rzp.on("payment.failed", (r) => setMsg(r?.error?.description ?? "The payment failed. You can try again in the payment window."));
      rzp.open();
    } catch { setMsg("Network error. Check your connection and try again."); setPending(false); }
  }

  return (
    <form onSubmit={pay} className="grid gap-12 lg:grid-cols-[1fr_22rem]">
      <section aria-labelledby="ship-h">
        <h2 id="ship-h" className="text-3xl">Delivery address</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <label className="block text-sm sm:col-span-2">Full name<input name="fullName" required autoComplete="name" defaultValue={defaults?.fullName} className={input} /></label>
          <label className="block text-sm">Mobile number<input name="phone" required inputMode="tel" autoComplete="tel" defaultValue={defaults?.phone} className={input} /></label>
          <label className="block text-sm">Pincode<input name="pincode" required inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} autoComplete="postal-code" defaultValue={defaults?.pincode} className={input} /></label>
          <label className="block text-sm sm:col-span-2">Address<input name="line1" required autoComplete="address-line1" defaultValue={defaults?.line1} className={input} /></label>
          <label className="block text-sm sm:col-span-2">Apartment, landmark (optional)<input name="line2" autoComplete="address-line2" defaultValue={defaults?.line2 ?? ""} className={input} /></label>
          <label className="block text-sm">City<input name="city" required autoComplete="address-level2" defaultValue={defaults?.city} className={input} /></label>
          <label className="block text-sm">State
            <select name="state" required defaultValue={defaults?.state ?? ""} className={input}><option value="" disabled>Choose</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select>
          </label>
        </div>
      </section>

      <aside aria-label="Order summary" className="h-fit border border-ink bg-paper p-5">
        <h2 className="text-2xl">Your order</h2>
        <ul className="mt-4 divide-y divide-line text-sm">
          {cart.lines.map((l) => <li key={l.id} className="flex justify-between gap-3 py-2"><span>{l.name}, {l.size}, {l.colour} x {l.qty}</span><span>{inr(l.lineTotalPaise)}</span></li>)}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal, inclusive of tax</dt><dd>{inr(totals.subtotalPaise)}</dd></div>
          {totals.discountPaise > 0 && <div className="flex justify-between text-ok"><dt>Discount{totals.couponCode ? ` (${totals.couponCode})` : ""}</dt><dd>−{inr(totals.discountPaise)}</dd></div>}
          <div className="flex justify-between text-muted"><dt>Tax included</dt><dd>{inr(totals.taxPaise)}</dd></div>
          <div className="flex justify-between"><dt>Shipping</dt><dd>{totals.shippingPaise === 0 ? "No charge" : inr(totals.shippingPaise)}</dd></div>
          <div className="flex justify-between border-t border-ink pt-2 text-base font-semibold"><dt>Total</dt><dd>{inr(totals.totalPaise)}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-muted">Items are held for 15 minutes while you pay. Prices and stock are confirmed on our server.</p>
        <Button type="submit" disabled={pending} className="mt-5 w-full">{pending ? "Opening payment" : `Pay ${inr(totals.totalPaise)}`}</Button>
        <p role="alert" className="mt-3 text-sm text-danger">{msg}</p>
      </aside>
    </form>
  );
}
