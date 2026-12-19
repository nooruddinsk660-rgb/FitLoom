"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { COLOUR_ACCURACY } from "@/domain/reviews/model";
import type { MyReview } from "@/server/reviews-read";

const STATUS_NOTE = { APPROVED: "Published on the product page.", PENDING: "Waiting for approval. It will appear once checked.", REJECTED: "Not published." } as const;
const input = "mt-1 h-11 w-full border border-line bg-paper px-3 outline-none focus:border-ink";

export function ReviewForm({ orderId, itemId, initial, defaultName }: { orderId: string; itemId: string; initial: MyReview | null; defaultName: string }) {
  const [mine, setMine] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const url = `/api/orders/${orderId}/items/${itemId}/review`;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true); setMsg(null);
    const f = new FormData(e.currentTarget);
    const body = { rating: f.get("rating") ? Number(f.get("rating")) : undefined, title: String(f.get("title") ?? ""), body: String(f.get("body") ?? ""),
      colourAccuracy: f.get("colourAccuracy") ? String(f.get("colourAccuracy")) : undefined, displayName: String(f.get("displayName") ?? "") };
    try {
      const res = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setMsg({ ok: false, text: data?.error ?? "Could not save your review." }); return; }
      setMine({ rating: body.rating!, title: body.title || null, body: body.body || null, colourAccuracy: body.colourAccuracy ?? null, displayName: body.displayName, status: data.status });
      setMsg({ ok: true, text: data.live ? "Your review is live on the product page." : "Thanks. Your review is being checked and will appear once approved." });
    } catch { setMsg({ ok: false, text: "Network error. Try again." }); } finally { setPending(false); }
  }

  async function withdraw() {
    if (!window.confirm("Remove your review?")) return;
    const res = await fetch(url, { method: "DELETE" }).catch(() => null);
    if (res?.ok) { setMine(null); setMsg({ ok: true, text: "Your review was removed." }); } else setMsg({ ok: false, text: "Could not remove your review." });
  }

  return (
    <details className="mt-3 border border-line bg-paper">
      <summary className="cursor-pointer p-3 text-sm font-medium">{mine ? `Your review: ${mine.rating} out of 5 (edit)` : "Write a public review"}</summary>
      {mine && <p className="px-3 text-sm text-muted">{STATUS_NOTE[mine.status]}</p>}
      <form onSubmit={submit} className="space-y-5 p-3">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Overall rating</legend>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="cursor-pointer">
                <input type="radio" name="rating" value={n} defaultChecked={mine?.rating === n} required className="peer sr-only" />
                <span aria-label={`${n} ${n === 1 ? "star" : "stars"}`} className="inline-block h-11 w-11 border border-line bg-paper text-center leading-[2.75rem] peer-checked:border-claret peer-checked:bg-claret peer-checked:text-paper peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-claret">{n}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm">Title (optional)<input name="title" maxLength={80} defaultValue={mine?.title ?? ""} className={input} /></label>
        <label className="block text-sm">Your review (optional)<textarea name="body" maxLength={1000} rows={4} defaultValue={mine?.body ?? ""} className="mt-1 w-full border border-line bg-paper p-3 outline-none focus:border-ink" /></label>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Does the colour match the photos?</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(COLOUR_ACCURACY).map(([k, l]) => (
              <label key={k} className="cursor-pointer"><input type="radio" name="colourAccuracy" value={k} defaultChecked={mine?.colourAccuracy === k} className="peer sr-only" />
                <span className="inline-block border border-line bg-paper px-3 py-2 text-sm peer-checked:border-claret peer-checked:bg-claret peer-checked:text-paper peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-claret">{l}</span></label>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm">Name shown with your review<input name="displayName" required minLength={2} maxLength={30} defaultValue={mine?.displayName ?? defaultName} className={input} /></label>
        <p className="max-w-prose text-xs text-muted">Publishing shows your rating, text, this name, the size you bought and any fit answers you gave for this order. Your email is never shown. Reviews with links or contact details are checked by a person first. You can edit or remove it at any time.</p>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="secondary" disabled={pending}>{pending ? "Saving" : mine ? "Update review" : "Publish review"}</Button>
          {mine && <button type="button" onClick={withdraw} className="text-sm underline underline-offset-4">Remove my review</button>}
          <p role="status" className={msg && !msg.ok ? "text-sm text-danger" : "text-sm text-muted"}>{msg?.text}</p>
        </div>
      </form>
    </details>
  );
}
