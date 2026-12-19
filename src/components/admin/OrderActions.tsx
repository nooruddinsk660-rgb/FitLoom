"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import type { allowedActions } from "@/domain/admin/orders";

const input = "mt-1 h-10 w-full border border-line bg-paper px-2 outline-none focus:border-ink";
const COURIERS = ["Delhivery", "Blue Dart", "DTDC", "India Post", "Ecom Express", "XpressBees"];

export function OrderActions({ orderId, allowed }: { orderId: string; allowed: ReturnType<typeof allowedActions> }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const none = !Object.values(allowed).some(Boolean);

  async function run(body: Record<string, unknown>) {
    setPending(true); setMsg(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setMsg({ ok: false, text: data?.error ?? "That did not work. Nothing was changed." }); return; }
      setMsg({ ok: data.refund !== "failed" && data.refund !== "no_payment", text: data.message }); setConfirmed(false); router.refresh();
    } catch { setMsg({ ok: false, text: "Network error. Nothing was changed." }); } finally { setPending(false); }
  }
  const field = (f: FormData, k: string) => String(f.get(k) ?? "");
  const ship = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); void run({ action: "ship", carrier: field(f, "carrier"), trackingNumber: field(f, "trackingNumber"), trackingUrl: field(f, "trackingUrl") }); };
  const cancel = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void run({ action: "cancel", reason: field(new FormData(e.currentTarget), "reason") }); };

  return (
    <section aria-labelledby="act-h" className="border border-ink bg-paper p-5">
      <h2 id="act-h" className="text-2xl">Actions</h2>
      {none && <p className="mt-3 text-sm text-muted">Nothing can be done to this order in its current state.</p>}
      {allowed.ship && (
        <form onSubmit={ship} className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="block text-sm">Courier<input name="carrier" required list="couriers" className={input} /><datalist id="couriers">{COURIERS.map((c) => <option key={c} value={c} />)}</datalist></label>
          <label className="block text-sm">Tracking number<input name="trackingNumber" required className={input} /></label>
          <label className="block text-sm">Tracking link (optional)<input name="trackingUrl" type="url" placeholder="https://" className={input} /></label>
          <div className="sm:col-span-3"><Button type="submit" disabled={pending}>Mark as shipped</Button></div>
        </form>
      )}
      {allowed.deliver && <div className="mt-4"><Button type="button" disabled={pending} onClick={() => run({ action: "deliver" })}>Mark as delivered</Button><p className="mt-2 text-xs text-muted">Delivered orders unlock fit feedback and reviews for the customer.</p></div>}
      {allowed.cancel && (
        <form onSubmit={cancel} className="mt-6 border-t border-line pt-4">
          <h3 className="font-serif text-xl">Cancel and refund</h3>
          <label className="mt-2 block text-sm">Reason, kept internally<textarea name="reason" required minLength={3} maxLength={200} rows={2} className="mt-1 w-full border border-line bg-paper p-2" /></label>
          <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1 h-4 w-4 accent-[#A32222]" /><span>I understand this puts the items back in stock and refunds the full amount to the customer.</span></label>
          <button type="submit" disabled={!confirmed || pending} className="mt-3 h-11 bg-danger px-6 font-medium text-paper disabled:opacity-40">Cancel order and refund</button>
        </form>
      )}
      {(allowed.retryRefund || allowed.markRefunded) && (
        <div className="mt-6 border-t border-line pt-4">
          <h3 className="font-serif text-xl">Refund</h3>
          <div className="mt-3 flex flex-wrap gap-3">
            {allowed.retryRefund && <Button type="button" disabled={pending} onClick={() => run({ action: "retry_refund" })}>Send refund through Razorpay</Button>}
            {allowed.markRefunded && <Button type="button" variant="secondary" disabled={pending} onClick={() => { if (window.confirm("Only do this if you already refunded the customer outside FitLoom.")) void run({ action: "mark_refunded" }); }}>I refunded this manually</Button>}
          </div>
        </div>
      )}
      <p role="status" className={`mt-4 text-sm ${msg && !msg.ok ? "text-danger" : "text-muted"}`}>{msg?.text}</p>
    </section>
  );
}
