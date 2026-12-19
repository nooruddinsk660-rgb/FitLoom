"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { OUTCOME_LABEL } from "@/domain/fit-passport/model";
import type { HistoryEntry } from "@/server/fit-passport";

const input = "mt-1 h-11 w-full border border-line bg-paper px-3 outline-none focus:border-ink";

export function HistoryManager({ initial }: { initial: HistoryEntry[] }) {
  const router = useRouter();
  const [entries, setEntries] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setError(null); setMsg(null); setPending(true);
    const f = new FormData(form);
    try {
      const res = await fetch("/api/fit-passport/history", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brand: f.get("brand"), size: f.get("size"), outcome: f.get("outcome"), note: f.get("note") }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setError(data?.error ?? "Could not add this purchase."); return; }
      setEntries((x) => [data.entry, ...x]); form.reset();
      setMsg(data.memory === "saved" ? "Added and saved to your shopping memory." : "Added.");
      router.refresh();
    } catch { setError("Network error. Try again."); } finally { setPending(false); }
  }

  async function remove(id: string) {
    if (!window.confirm("Remove this purchase from your history?")) return;
    setMsg(null);
    const res = await fetch(`/api/fit-passport/history/${id}`, { method: "DELETE" });
    if (res.ok) { setEntries((x) => x.filter((y) => y.id !== id)); setMsg("Removed."); router.refresh(); } else setError("Could not remove that entry.");
  }

  return (
    <section aria-labelledby="hist" className="border-t border-ink pt-6">
      <h2 id="hist" className="text-3xl">Brand and size history</h2>
      <p className="mt-2 max-w-prose text-sm text-muted">Tell us how past purchases fit. Size suggestions weigh these outcomes, but never override a product's real measurements.</p>
      {entries.length === 0 ? <p className="mt-6 text-sm text-muted">No purchases recorded yet.</p> : (
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {entries.map((h) => (
            <li key={h.id} className="flex items-start justify-between gap-4 py-3 text-sm">
              <div>
                <p><span className="font-medium">{h.brand}</span>, size {h.size}: {OUTCOME_LABEL[h.outcome]}</p>
                {h.note && <p className="mt-1 text-muted">{h.note}</p>}
              </div>
              <button type="button" onClick={() => remove(h.id)} aria-label={`Remove ${h.brand} size ${h.size}`} className="shrink-0 underline underline-offset-4">Remove</button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="mt-8 grid gap-4 sm:grid-cols-3">
        <label className="block text-sm">Brand<input name="brand" required maxLength={40} className={input} /></label>
        <label className="block text-sm">Size<input name="size" required maxLength={4} placeholder="M, L, XL" className={input} /></label>
        <label className="block text-sm">How did it fit?
          <select name="outcome" defaultValue="kept" className={input}>
            {Object.entries(OUTCOME_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="block text-sm sm:col-span-3">Note (optional)<input name="note" maxLength={200} className={input} /></label>
        <div className="sm:col-span-3 flex flex-wrap items-center gap-4">
          <Button type="submit" variant="secondary" disabled={pending}>{pending ? "Adding…" : "Add purchase"}</Button>
          {msg && <p role="status" className="text-sm font-medium text-ok">{msg}</p>}
          {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
        </div>
      </form>
    </section>
  );
}
