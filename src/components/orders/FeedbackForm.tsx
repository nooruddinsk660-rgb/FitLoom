"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { COMFORT, FABRIC, FIT_RATING, SHOULDER, SLEEVE, describeFeedback, type FeedbackDTO } from "@/domain/orders/feedback";

function Choice({ name, legend, options, value }: { name: string; legend: string; options: Record<string, string>; value?: string }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {Object.entries(options).map(([k, label]) => (
          <label key={k} className="cursor-pointer">
            <input type="radio" name={name} value={k} defaultChecked={value === k} className="peer sr-only" />
            <span className="inline-block border border-line bg-paper px-3 py-2 text-sm peer-checked:border-claret peer-checked:bg-claret peer-checked:text-paper peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-claret">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function FeedbackForm({ orderId, itemId, initial }: { orderId: string; itemId: string; initial?: FeedbackDTO }) {
  const [saved, setSaved] = useState<FeedbackDTO | undefined>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true); setMsg(null);
    const f = new FormData(e.currentTarget);
    const pick = (k: string) => (f.get(k) ? String(f.get(k)) : undefined);
    const again = pick("wouldBuyAgain");
    const body = { fitRating: pick("fitRating"), comfort: pick("comfort"), shoulder: pick("shoulder"), sleeve: pick("sleeve"), fabric: pick("fabric"),
      wouldBuyAgain: again === undefined ? undefined : again === "yes", note: pick("note") };
    try {
      const res = await fetch(`/api/orders/${orderId}/items/${itemId}/feedback`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setMsg({ ok: false, text: data?.error ?? "Could not save your feedback." }); return; }
      setSaved(data.feedback);
      setMsg({ ok: true, text: data.memory === "failed" ? "Saved, and your size suggestions will use it. We could not update your shopping memory this time." : "Saved. Your size suggestions will use this." });
    } catch { setMsg({ ok: false, text: "Network error. Try again." }); } finally { setPending(false); }
  }

  return (
    <details className="mt-3 border border-line bg-paper">
      <summary className="cursor-pointer p-3 text-sm font-medium">{saved ? "Your feedback (edit)" : "How did it fit? Tell us after you have tried it on."}</summary>
      {saved && <p className="px-3 text-sm text-muted">{describeFeedback(saved)}{saved.note ? `. ${saved.note}` : ""}</p>}
      <form onSubmit={submit} className="space-y-5 p-3">
        <Choice name="fitRating" legend="Overall fit" options={FIT_RATING} value={saved?.fitRating} />
        <Choice name="comfort" legend="Comfort" options={COMFORT} value={saved?.comfort} />
        <Choice name="shoulder" legend="Shoulders" options={SHOULDER} value={saved?.shoulder} />
        <Choice name="sleeve" legend="Sleeve length" options={SLEEVE} value={saved?.sleeve} />
        <Choice name="fabric" legend="Fabric" options={FABRIC} value={saved?.fabric} />
        <Choice name="wouldBuyAgain" legend="Would you buy it again?" options={{ yes: "Yes", no: "No" }} value={saved?.wouldBuyAgain === undefined ? undefined : saved.wouldBuyAgain ? "yes" : "no"} />
        <label className="block text-sm">Note (optional)<input name="note" maxLength={200} defaultValue={saved?.note ?? ""} className="mt-1 h-11 w-full border border-line bg-paper px-3 outline-none focus:border-ink" /></label>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="secondary" disabled={pending}>{pending ? "Saving" : "Save feedback"}</Button>
          <p role="status" className={msg && !msg.ok ? "text-sm text-danger" : "text-sm text-muted"}>{msg?.text}</p>
        </div>
      </form>
    </details>
  );
}
